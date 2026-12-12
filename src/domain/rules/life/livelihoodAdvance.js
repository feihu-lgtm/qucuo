// LIFE-1 营生晋升生产接线（设计稿 §2.3）：promoteLivelihood 的真实落账链。
// 纯函数折叠 + 世界规则写入——真实做菜（灶艺出菜流水 seq 单调闸）、名厨认可（师傅好感实账）、
// 斗厨胜利（duel_/rduel_ 任务完成账）、厨名（renown 实账）四源确定性折叠，
// 幂等（lastDishSeq/事实源不变则零写入），经 applyResult 落 varTree.世界.人生.营生。
//
// 折叠口径（注释即契约）：
//   帮厨席次   学徒阶段在五处拜师灶的真实灶房出的菜——师傅灶上打下手，一席一道；
//   独立出菜   其余一切真实出菜（含学徒期非师傅灶、晋阶后全部）——道数与评分累计进均分；
//   名厨认可   任一实名师傅（MASTER_CHEFS.master）好感达 APPRENTICE_FAVOR_MIN（交好线）；
//   斗厨胜利   任一 duel_/rduel_ 踢馆任务 completed（踢馆链=野灶斗厨，设计稿 §4.2）。
import { culinaryArtsView } from "../kitchen/kitchenMartial.js";
import { readLivelihood, promoteLivelihood, recordDish, recordHelpedSession, LIVELIHOOD_PATH } from "./livelihood.js";
import { readRenownLedger, addRenown } from "./renown.js";
import { MASTER_CHEFS, APPRENTICE_FAVOR_MIN } from "../kitchen/culinaryArts.js";
import { cookLedgerOf } from "../economy/cookArt.js";
import { hasLearnedCulinaryArt, learnCulinaryArt, manualOf } from "../kitchen/culinaryManuals.js";

// 拜师灶的真实灶房（房间名经 innerMap 核验——测试锁）。
// 大娘家灶房不报：content 里「大娘家」是 privateHome 无 KITCHEN 灶间，玩家在该处
// 做不了菜、挣不到席次——不虚指（Review 0003），待内容批次补灶后再挂。
export const MASTER_KITCHEN_ROOMS = Object.freeze({
  "鱼定村": ["老孙饭馆·灶房"],
  "雅江": ["青衣楼·灶房"],
  "天都镇": ["行脚楼·灶房"],
  "锦官城": ["醉仙楼·后厨"],
});

// 厨名事实（设计稿 §2.2 厨名独立累计）：独立出菜按档加分、斗厨胜利场场有名。
// 帮厨席不加分（打下手不出名）；全部经 addRenown 走名号既有通道，1000 硬顶防通胀。
export const RENOWN_PER_DISH = Object.freeze([[95, 3], [80, 2], [60, 1]]); // 分数线降序
export const RENOWN_PER_DUEL_WIN = 15;

export function dishRenownOf(score) {
  for (const [floor, gain] of RENOWN_PER_DISH) if ((Number(score) || 0) >= floor) return gain;
  return 0;
}

const isMasterKitchenDish = (dish) =>
  (MASTER_KITCHEN_ROOMS[dish?.district] || []).includes(dish?.inner);

// 折叠出菜流水：返回新营生账（含 lastDishSeq 推进）。纯增量、幂等——seq 单调只增，
// 折过的序不再折；FIFO 挤位不影响（dishSeq 全账单调）。
export function foldDishesIntoLivelihood(ledger, dishes, { baselineSeq = null } = {}) {
  // 旧档基线（Review 必修）：lastDishSeq 缺失而 dishes>0——venue 时代已直写计过数，
  // 回折历史流水会全额重复计数；以当前 dishSeq 为基线，只折今后新菜。
  // dishes=0 的新档反之：历史流水从未入过任何账，回折才是唯一正解。
  const seed = baselineSeq ?? (Number.isFinite(ledger.lastDishSeq) ? ledger.lastDishSeq : 0);
  let next = { ...ledger, lastDishSeq: seed };
  let renownGain = 0;
  const apprentice = next.stage === "学徒";
  for (const dish of dishes || []) {
    if (!Number.isFinite(dish?.seq) || dish.seq <= next.lastDishSeq) continue;
    if (apprentice && isMasterKitchenDish(dish)) {
      next = recordHelpedSession(next, 1);
      // COOK-12：按据点记帮厨席（「老孙饭馆学徒满 10 席」类功法领悟的判据）
      next.helpedAt = { ...(next.helpedAt || {}), [dish.district]: (Number(next.helpedAt?.[dish.district]) || 0) + 1 };
    }
    else {
      next = recordDish(next, dish.score);
      renownGain += dishRenownOf(dish.score);
    }
    next.lastDishSeq = dish.seq;
  }
  return { ledger: next, renownGain };
}

// 折叠外部认可与斗厨事实：幂等置位（已 true 不重写）。
export function foldRecognition(ledger, { favorOf = {}, questProgress = {} } = {}) {
  let next = ledger;
  if (!next.masterApproval) {
    const approved = MASTER_CHEFS.some((m) => m.master && (Number(favorOf(m.master)) || 0) >= APPRENTICE_FAVOR_MIN);
    if (approved) next = { ...next, masterApproval: true };
  }
  const wonIds = Object.entries(questProgress || {})
    .filter(([id, p]) => (id.startsWith("duel_") || id.startsWith("rduel_")) && p?.status === "completed")
    .map(([id]) => id);
  if (!next.contestWin && wonIds.length) next = { ...next, contestWin: true };
  // 厨名场账：已出名的场记进 renownDuels，任务状态只增不回——幂等不重复出名
  const famed = new Set(next.renownDuels || []);
  const newWins = wonIds.filter((id) => !famed.has(id));
  if (newWins.length) next = { ...next, renownDuels: [...(next.renownDuels || []), ...newWins] };
  return { ledger: next, newWins };
}

// 好感读取：varTree.角色[name].好感度（系统好感账本真实落账处）。
const favorReader = (varTree) => (name) => varTree?.角色?.[name]?.好感度;

// 晋升循环：条件够几级升几级（与 effectiveLivelihoodRank 同口径——接通后账面 stage 即是真阶）。
export function promoteChain(ledger, facts) {
  const promotions = [];
  let next = ledger;
  for (let i = 0; i < 5; i++) {
    const promoted = promoteLivelihood(next, facts);
    if (promoted === next) break;
    promotions.push({ from: next.stage, to: promoted.stage });
    next = promoted;
  }
  return { ledger: next, promotions };
}

// COOK-12 生计里程碑功法（非任务获取路径；其余任务奖励留给 COOK-13）：
//   ART-11 灶门养火呼吸法 —— 在任一真实拜师灶房帮厨满 1 席（入灶即赠）；
//   ART-01 鱼定快切手     —— 在鱼定村老孙饭馆灶房帮厨满 10 席。
export const LIVELIHOOD_MANUAL_MILESTONES = Object.freeze([
  { id: "ART-11", test: (ledger) => (Number(ledger.helped) || 0) >= 1, text: "入灶帮厨" },
  { id: "ART-01", test: (ledger) => (Number(ledger.helpedAt?.["鱼定村"]) || 0) >= 10, text: "在老孙饭馆帮厨满十席" },
]);
export function livelihoodManualGrants(ledger, varTree) {
  return LIVELIHOOD_MANUAL_MILESTONES.filter((m) => m.test(ledger) && !hasLearnedCulinaryArt(varTree, m.id));
}

// ── 世界规则：deps 变才跑，无变化返 null 零写入 ──
export const livelihoodAdvanceRule = {
  id: "life.livelihood-advance",
  deps: (state) => [
    state?.varTree?.世界?.灶艺?.dishSeq ?? 0,
    state?.questProgress,
    state?.varTree?.角色,
  ],
  run(state) {
    const varTree = state?.varTree;
    const stove = cookLedgerOf({ varTree });
    let ledger = readLivelihood(varTree);
    // 扩展键透传（readLivelihood 只白名单骨架字段）：renownDuels/lastDishSeq 丢钥匙则每轮重写永不幂等
    const rawLife = varTree?.世界?.人生?.营生 || {};
    ledger.renownDuels = Array.isArray(rawLife.renownDuels) ? rawLife.renownDuels : [];
    ledger.helpedAt = rawLife.helpedAt && typeof rawLife.helpedAt === "object" ? rawLife.helpedAt : {};
    const rawSeq = rawLife.lastDishSeq;
    const hasHistory = ledger.dishes > 0;
    const baselinePersisted = Number.isFinite(rawSeq);
    if (baselinePersisted) ledger.lastDishSeq = rawSeq;
    else if (hasHistory) ledger.lastDishSeq = stove.dishSeq || 0; // venue 时代旧档基线，不回折
    else ledger.lastDishSeq = 0;
    const beforeKey = JSON.stringify(ledger);
    const folded = foldDishesIntoLivelihood(ledger, stove.dishes);
    ledger = folded.ledger;
    const recog = foldRecognition(ledger, { favorOf: favorReader(varTree), questProgress: state?.questProgress || {} });
    ledger = recog.ledger;
    // 厨名事实：新独立出菜按档 + 新胜场按场，经 addRenown 名号通道（1000 硬顶）
    const renownDelta = folded.renownGain + recog.newWins.length * RENOWN_PER_DUEL_WIN;
    // PR C1：十八功开启后营生晋升的刀法门槛读十八功
    const facts = { arts: culinaryArtsView(state), renown: (readRenownLedger(varTree)["厨名"] || 0) + renownDelta };
    const { ledger: promoted, promotions } = promoteChain(ledger, facts);
    ledger = promoted;
    // 幂等：无任何折叠/晋升/出名零写入。但基线未持久化且有历史时必须落账一次——
    // 否则每轮重算基线，新到的菜变成新基线被永久跳过（Review：旧档新菜不计）。
    const grants = livelihoodManualGrants(ledger, varTree);
    if (JSON.stringify(ledger) === beforeKey && renownDelta === 0 && !grants.length && (baselinePersisted || !hasHistory)) return null;
    const logs = promotions.map((p) => ({ t: "sys", text: `  ✦ 营生晋阶：${p.from}→${p.to}。` }));
    for (const g of grants) logs.push({ t: "sys", text: `  ✦ ${g.text}，领悟厨艺功法「${manualOf(g.id).name}」。` });
    if (renownDelta > 0) logs.unshift({ t: "sys", text: `  ✦ 厨名+${renownDelta}。` });
    return {
      changes: {
        varTree: (prev) => {
          const life = prev?.世界?.人生 || {};
          const renown = renownDelta > 0 ? addRenown(life.名号 || {}, "厨名", renownDelta) : (life.名号 || {});
          const out = { ...prev, 世界: { ...prev.世界, 人生: { ...life, 营生: ledger, 名号: renown } } };
          return grants.reduce((vt, g) => learnCulinaryArt(vt, g.id).varTree, out);
        },
      },
      ...(logs.length ? { logs } : {}),
    };
  },
};

// LIVELIHOOD_PATH 直出（调用方不另拼路径）
export { LIVELIHOOD_PATH };
