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
import { readLivelihood, promoteLivelihood, recordDish, recordHelpedSession, LIVELIHOOD_PATH } from "./livelihood.js";
import { readRenownLedger } from "./renown.js";
import { readCulinaryArts, MASTER_CHEFS, APPRENTICE_FAVOR_MIN } from "../kitchen/culinaryArts.js";
import { cookLedgerOf } from "../economy/cookArt.js";

// 五处拜师灶的真实灶房（房间名经 innerMap 核验——测试锁）。
// 大娘家灶房的灶间在 content 里实名「大娘家」（鱼定村内房表无「大娘家·灶房」）。
export const MASTER_KITCHEN_ROOMS = Object.freeze({
  "鱼定村": ["老孙饭馆·灶房", "大娘家"],
  "雅江": ["青衣楼·灶房"],
  "天都镇": ["行脚楼·灶房"],
  "锦官城": ["醉仙楼·后厨"],
});

const isMasterKitchenDish = (dish) =>
  (MASTER_KITCHEN_ROOMS[dish?.district] || []).includes(dish?.inner);

// 折叠出菜流水：返回新营生账（含 lastDishSeq 推进）。纯增量、幂等——seq 单调只增，
// 折过的序不再折；FIFO 挤位不影响（dishSeq 全账单调）。
export function foldDishesIntoLivelihood(ledger, dishes) {
  let next = { ...ledger, lastDishSeq: Number.isFinite(ledger.lastDishSeq) ? ledger.lastDishSeq : 0 };
  const apprentice = next.stage === "学徒";
  for (const dish of dishes || []) {
    if (!Number.isFinite(dish?.seq) || dish.seq <= next.lastDishSeq) continue;
    if (apprentice && isMasterKitchenDish(dish)) next = recordHelpedSession(next, 1);
    else next = recordDish(next, dish.score);
    next.lastDishSeq = dish.seq;
  }
  return next;
}

// 折叠外部认可与斗厨事实：幂等置位（已 true 不重写）。
export function foldRecognition(ledger, { favorOf = {}, questProgress = {} } = {}) {
  let next = ledger;
  if (!next.masterApproval) {
    const approved = MASTER_CHEFS.some((m) => m.master && (Number(favorOf(m.master)) || 0) >= APPRENTICE_FAVOR_MIN);
    if (approved) next = { ...next, masterApproval: true };
  }
  if (!next.contestWin) {
    const won = Object.entries(questProgress || {}).some(([id, p]) =>
      (id.startsWith("duel_") || id.startsWith("rduel_")) && p?.status === "completed");
    if (won) next = { ...next, contestWin: true };
  }
  return next;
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
    ledger.lastDishSeq = Number.isFinite(varTree?.世界?.人生?.营生?.lastDishSeq) ? varTree.世界.人生.营生.lastDishSeq : 0;
    const beforeKey = JSON.stringify(ledger);
    ledger = foldDishesIntoLivelihood(ledger, stove.dishes);
    ledger = foldRecognition(ledger, { favorOf: favorReader(varTree), questProgress: state?.questProgress || {} });
    const facts = { arts: readCulinaryArts(varTree), renown: readRenownLedger(varTree)["厨名"] || 0 };
    const { ledger: promoted, promotions } = promoteChain(ledger, facts);
    ledger = promoted;
    if (JSON.stringify(ledger) === beforeKey) return null; // 幂等：无任何折叠/晋升零写入
    const logs = promotions.map((p) => ({ t: "sys", text: `  ✦ 营生晋阶：${p.from}→${p.to}。` }));
    return {
      changes: {
        varTree: (prev) => {
          const life = prev?.世界?.人生 || {};
          return { ...prev, 世界: { ...prev.世界, 人生: { ...life, 营生: ledger } } };
        },
      },
      ...(logs.length ? { logs } : {}),
    };
  },
};

// LIVELIHOOD_PATH 直出（调用方不另拼路径）
export { LIVELIHOOD_PATH };
