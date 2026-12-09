// 当铺「鉴宝 / 淘绝当」（K5，设计稿第二节）：买绝当盲盒、请朝奉鉴定未鉴定物。
// 鉴定结果由 domain/rules/economy/appraisal.js 的纯函数定，这里只做闸与落账；说书人照事实行写朝奉的话。
import { APPRAISAL_FEE, QUALITY, appraiseItem, hasTrueEye, pawnBlindBoxes } from "../../domain/rules/economy/appraisal.js";
import { discountedBuyPrice } from "../../domain/rules/economy/equipment.js";
import { selectEffectiveStats } from "../stats/logic.js";

const noOp = (text) => ({ logs: text ? [{ t: "sys", text: `  ${text}` }] : [] });
const boughtFlag = (id) => `pawn_blind_bought:${id}`;
const dayOf = (time) => Math.floor((Number(time) || 0) / 24);
// 议价与鉴定都按生效七维（装备、增益都算），与势力铺买货同一口径（Devin Review，PR 1003）
export const effectiveSpecialOf = (state) => {
  try { return selectEffectiveStats(state)?.effectiveSpecialNow || state?.char?.special || {}; } catch { return state?.char?.special || {}; }
};

/** 此刻这家当铺摆着的绝当盲盒（已买走的不再摆），价钱带智谋议价 */
export function pawnBlindShelf(state, district, { special = null } = {}) {
  const flags = state?.flags || [];
  const wit = (special || effectiveSpecialOf(state))?.智谋 ?? 5;
  return pawnBlindBoxes(district, dayOf(state?.time))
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

export function appraiseAtPawn(state, itemId) {
  const at = (state?.inv || []).findIndex((it) => it?.id === itemId && it?.unidentified);
  if (at < 0) return noOp("包里没有这件未鉴定的东西。");
  const money = Number(state?.char?.money) || 0;
  if (money < APPRAISAL_FEE) return noOp(`鉴定要 ${APPRAISAL_FEE} 两茶水钱。`);
  const raw = state.inv[at];
  const trueEye = hasTrueEye(state);
  const res = appraiseItem(raw, effectiveSpecialOf(state), { trueEye });
  if (!res) return noOp("这件东西朝奉也看不出门道。");
  const inv = [...state.inv.slice(0, at), res.item, ...state.inv.slice(at + 1)];
  return {
    changes: { char: { ...state.char, money: money - APPRAISAL_FEE }, inv },
    settle: `请朝奉鉴定「${raw.name}」，鉴出是${QUALITY[res.tier]}品「${res.item.name}」${trueEye ? "，元朵朵在旁边一眼看出了门道" : ""}；付茶水钱 ${APPRAISAL_FEE} 两`,
    result: res,
  };
}
