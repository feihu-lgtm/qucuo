// 当铺「鉴宝 / 淘绝当」（K5，设计稿第二节）：买绝当盲盒、请朝奉鉴定未鉴定物。
// 鉴定结果由 domain/rules/economy/appraisal.js 的纯函数定，这里只做闸与落账；说书人照事实行写朝奉的话。
import { withPractice } from "../../domain/rules/combat/lifePractice.js";
import { APPRAISAL_FEE, QUALITY, appraiseItem, duoduoCovets, hasTrueEye, pawnBlindBoxes } from "../../domain/rules/economy/appraisal.js";
import { adjustTrust } from "../../domain/rules/companion/coreCompanions.js";
import { add, applyWrite } from "../../domain/rules/state/applyWrite.js";
import { seededRand } from "../../utils/seededRandom.js";

const DUODUO = "元朵朵";
// 看上了的那件先挂在 varTree.世界.朵朵心动 上，等玩家在当铺页签里二选一（稿 2.4：绝不强抢）
export const covetPendingOf = (state) => state?.varTree?.世界?.朵朵心动 || null;
const withCovet = (varTree, covet) => ({ ...(varTree || {}), 世界: { ...(varTree?.世界 || {}), 朵朵心动: covet } });
import { discountedBuyPrice } from "../../domain/rules/economy/equipment.js";
import { selectEffectiveStats } from "../stats/logic.js";
import { worldLensForState } from "../buildings/worldLens.js";
import { pawnRedeemMod } from "../../domain/rules/livingWorld/buildingRules/finance.js";
import { itemTier } from "../../domain/data/items/tierNames.js";

const noOp = (text) => ({ logs: text ? [{ t: "sys", text: `  ${text}` }] : [] });
const boughtFlag = (id) => `pawn_blind_bought:${id}`;
const dayOf = (time) => Math.floor((Number(time) || 0) / 24);
// 议价与鉴定都按生效七维（装备、增益都算），与势力铺买货同一口径（Devin Review，PR 1003）
export const effectiveSpecialOf = (state) => {
  try { return selectEffectiveStats(state)?.effectiveSpecialNow || state?.char?.special || {}; } catch { return state?.char?.special || {}; }
};

/** 此刻这家当铺摆着的绝当盲盒（已买走的不再摆），价钱带智谋议价 */
// 银根紧时绝当跟着赎当价一起涨一成（finance.js 的 TIGHT_SITUATIONS，与赎当同一倍率）；界面已有局势透镜时直接传 priceMul
export function blindPriceMul(state, district) {
  try { return pawnRedeemMod(worldLensForState(state, district)); } catch { return 1; }
}

export function pawnBlindShelf(state, district, { special = null, priceMul = null } = {}) {
  const flags = state?.flags || [];
  const wit = (special || effectiveSpecialOf(state))?.智谋 ?? 5;
  return pawnBlindBoxes(district, dayOf(state?.time), { priceMul: priceMul ?? blindPriceMul(state, district) })
    .filter((b) => !flags.includes(boughtFlag(b.id)))
    .map((b) => ({ ...b, buyPrice: discountedBuyPrice(b.buyPrice, wit) }));
}

/** 背包里还没鉴定的东西 */
export const unidentifiedIn = (inv = []) => (inv || []).filter((it) => it && typeof it === "object" && it.unidentified);

export function buyBlindBox(state, boxId, { district } = {}) {
  const box = pawnBlindShelf(state, district).find((b) => b.id === boxId);
  if (!box) return noOp("这件绝当已经被人买走了。");
  const money = Number(state?.char?.money) || 0;
  if (money < box.buyPrice) return noOp(`银两不够——这件要 ${box.buyPrice} 两。`);
  const { buyPrice: _p, ...item } = box;
  return {
    changes: {
      char: { ...state.char, money: money - box.buyPrice },
      inv: [...(state.inv || []), { ...item, equipped: false }],
      flags: [...(state.flags || []), boughtFlag(box.id)],
    },
    settle: `在${district || "当铺"}花 ${box.buyPrice} 两买下一件绝当「${box.name}」，还没鉴定`,
  };
}

// PR D1：鉴宝练眼功 +0.5，鉴出蓝品以上（识破好货）再 +0.5
export function appraiseAtPawn(state, itemId) {
  const res = appraiseAtPawnRaw(state, itemId);
  return withPractice(res, state, "鉴宝", { bonus: (res?.result?.tier ?? 0) >= 2 });
}

function appraiseAtPawnRaw(state, itemId) {
  const at = (state?.inv || []).findIndex((it) => it?.id === itemId && it?.unidentified);
  if (at < 0) return noOp("包里没有这件未鉴定的东西。");
  const money = Number(state?.char?.money) || 0;
  if (money < APPRAISAL_FEE) return noOp(`鉴定要 ${APPRAISAL_FEE} 两茶水钱。`);
  const raw = state.inv[at];
  const trueEye = hasTrueEye(state);
  const res = appraiseItem(raw, effectiveSpecialOf(state), { trueEye });
  if (!res) return noOp("这件东西朝奉也看不出门道。");
  const inv = [...state.inv.slice(0, at), res.item, ...state.inv.slice(at + 1)];
  const covets = duoduoCovets(raw, res.tier, { trueEye });
  // 让给她时铁伯照市价的 1.4~1.6 倍掏银票：倍数按物品 id 定，读档重来也一样
  const price = Math.max(1, Math.round((Number(res.item.buyPrice) || Number(res.item.sellPrice) * 2 || 10) * (1.4 + seededRand(0, `朵朵银票·${raw.id}`)() * 0.2)));
  return {
    changes: {
      char: { ...state.char, money: money - APPRAISAL_FEE }, inv,
      ...(covets ? { varTree: withCovet(state.varTree, { itemId: res.item.id, itemName: res.item.name, quality: res.item.quality, price }) } : {}),
    },
    settle: `请朝奉鉴定「${raw.name}」，鉴出是${QUALITY[res.tier]}品「${res.item.name}」${trueEye ? "，元朵朵在旁边一眼看出了门道" : ""}${covets ? "，她盯着它不肯撒手，想要这一件" : ""}；付茶水钱 ${APPRAISAL_FEE} 两`,
    // 真眼在队：给说书人的写法提示，写她一句老掌柜式的真话短评（稿 2.4 第 1 条）；只预制提示，不预制她的话。
    // narrationContext 由后台补写交给说书人（main 的 settleBackfill 已支持；未合入的分支上按普通结算写）
    ...(trueEye ? { settleOptions: { narrationContext: `元朵朵在一旁看着。写她一句一针见血的真话短评：点出「${res.item.name}」的工艺与来历，估个市价大约 ${Number(res.item.buyPrice) || "若干"} 两；平时装傻的她此刻像老掌柜一样毫不含糊，台词用「」直接包住，只写这一句和她当时的神情。` } } : {}),
    result: { ...res, covets },
  };
}

/** 笑着让给她：东西进她的私藏，铁伯照市价 1.4~1.6 倍掏银票，她好感 +8、信任 +5（稿 2.4 选项 A） */
export function giveToDuoduo(state) {
  const c = covetPendingOf(state);
  if (!c) return noOp("");
  const at = (state.inv || []).findIndex((it) => it?.id === c.itemId);
  if (at < 0) return { changes: { varTree: withCovet(state.varTree, null) }, logs: [{ t: "sys", text: "  那件东西已经不在包里了。" }] };
  const inv = [...state.inv.slice(0, at), ...state.inv.slice(at + 1)];
  let varTree = withCovet(state.varTree, null);
  varTree = { ...varTree, 世界: { ...varTree.世界, 朵朵私藏: [...(varTree.世界.朵朵私藏 || []), c.itemName] } };
  varTree = applyWrite({ ...state, varTree }, add(["角色", DUODUO, "好感度"], 8)).state.varTree;
  return {
    changes: { inv, varTree, char: { ...state.char, money: (Number(state.char?.money) || 0) + c.price }, companionState: adjustTrust(state.companionState || {}, DUODUO, 5) },
    settle: `把「${c.itemName}」（${itemTier({ category: c.category, quality: c.quality }).name}）笑着让给了${DUODUO}，铁伯掏出一张 ${c.price} 两的银票；${DUODUO}好感 +8、信任 +5`,
  };
}

/** 护住不给，哄她下次再找：东西留下，她哼一声，好感 -1（稿 2.4 选项 B） */
export function keepFromDuoduo(state) {
  const c = covetPendingOf(state);
  if (!c) return noOp("");
  const varTree = applyWrite({ ...state, varTree: withCovet(state.varTree, null) }, add(["角色", DUODUO, "好感度"], -1)).state.varTree;
  return { changes: { varTree }, settle: `护住了「${c.itemName}」，哄${DUODUO}下回再给她找；${DUODUO}哼了一声，好感 -1` };
}

// 当铺界面要用的几样只读口径，从这里转出去：界面层不直接引领域规则（JSX 引 domain/rules 的文件数只减不增）
export { APPRAISAL_FEE, appraisalParams, hasTrueEye } from "../../domain/rules/economy/appraisal.js";
export { pawnRedeemMod } from "../../domain/rules/livingWorld/buildingRules/finance.js";
