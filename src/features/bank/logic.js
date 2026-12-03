import { add, applyWrite, set } from "../../domain/rules/state/applyWrite.js";
import { questPropNeededByProgress } from "../../domain/rules/quests/legworkGate.js";
import { renderPromptTemplate } from "../../domain/rules/prompt/promptRefs.js";
import { worldLensForState } from "../buildings/worldLens.js";
import { bankRateMult, pawnPledgeQuote, pawnRedeemQuote } from "../../domain/rules/livingWorld/buildingRules/finance.js";

// rateMult：局势利率微调（≤±10%，见 buildingRules/finance.js），缺省 1 与改前一致。
// 结算路径不传——withdraw 内部以当下局势重算，界面显示也只作预览。
export function withdrawalSummary(state, { rateMult = 1 } = {}) {
  const elapsed = state.depositedAt != null
    ? Math.floor((state.time - state.depositedAt) / 24)
    : 0;
  const interest = state.deposit > 0
    ? Math.floor(state.deposit * (Math.pow(1 + 0.02 * rateMult, elapsed) - 1))
    : 0;
  return { elapsed, interest, total: state.deposit + interest };
}

function invalidAmountResult() {
  return { logs: [{ t: "err", text: "  数额无效" }] };
}

export function deposit(state, amount) {
  if (!Number.isFinite(amount) || amount <= 0) return invalidAmountResult();
  if ((state.char.money || 0) < amount) return { logs: [] };
  const changes = {
    char: applyWrite(state, add("char.money", -amount)).state.char,
    deposit: state.deposit + amount,
    depositedAt: state.time,
  };
  return {
    changes,
    logs: [],
    settle: renderPromptTemplate(
      "钱庄存款已完成：本次存入@amount两，已从随身银两扣除并入账，存款余额@deposit两，随身银两剩余@char.money两。利息由系统按每24时间单位2%自动计算，无需选择存期或利率。只描写掌柜收讫入账后的反应，不得再询问存期、利率或要求确认存款，也不得重复扣款或入账。",
      { ...changes, amount },
    ).text,
  };
}

export function withdraw(state, { district } = {}) {
  // 结算当下重算利率倍率，不信任界面传入的旧报价
  const rateMult = bankRateMult(worldLensForState(state, district));
  const { total } = withdrawalSummary(state, { rateMult });
  return {
    changes: {
      deposit: 0,
      depositedAt: null,
      char: applyWrite(state, add("char.money", total)).state.char,
    },
    logs: [],
    settle: `在钱庄取出银两${total}两（含利息）`,
  };
}

export function pledge(state, itemId, pledgeValue, { district } = {}) {
  const item = (state.inv || []).find((entry) => (
    typeof entry === "object" && entry?.id === itemId
  ));
  if (!item) return { logs: [] };
  // 不可变卖物（通行信物/任务证物）拒当——与卖货闸同口径
  if (item.unsellable) {
    return { logs: [{ t: "sys", text: `  「${item.name}」是不能见光的要紧物什，朝奉摆手不收。` }] };
  }
  // 任务要件拒当——当了出包采集点会再刷一件，反复质押是无限银（与卖货闸同口径）
  if (questPropNeededByProgress(state?.questProgress, item.name)) {
    return { logs: [{ t: "sys", text: `  「${item.name}」是任务还要用的东西，朝奉摆手不收——先紧着任务用。` }] };
  }

  // 收当价以当下局势重算（质押价 = 卖价 × 0.8 × 收当倍率），不信任界面传入的旧价
  pledgeValue = pawnPledgeQuote(item, worldLensForState(state, district));
  if (!Number.isFinite(pledgeValue) || pledgeValue <= 0) return invalidAmountResult();

  return {
    changes: {
      inv: applyWrite(state, set("inv", state.inv.filter((entry) => (typeof entry === "object" ? entry.id : entry) !== item.id))).state.inv,
      pledgedItems: [...(state.pledgedItems || []), { item, pledgeValue }],
      char: applyWrite(state, add("char.money", pledgeValue)).state.char,
    },
    logs: [],
    settle: `把「${item.name}」质押给当铺，得${pledgeValue}两`,
  };
}

export function redeem(state, index, redeemCost, { district } = {}) {
  const pledged = state.pledgedItems?.[index];
  if (!pledged) return { logs: [] };
  // 赎金以当下局势重算，不信任界面传入的旧价
  redeemCost = pawnRedeemQuote(pledged.pledgeValue, worldLensForState(state, district));
  if (!Number.isFinite(redeemCost) || redeemCost <= 0) return invalidAmountResult();
  if ((state.char.money || 0) < redeemCost) return { logs: [] };

  return {
    changes: {
      char: applyWrite(state, add("char.money", -redeemCost)).state.char,
      pledgedItems: state.pledgedItems.filter((_, entryIndex) => entryIndex !== index),
      inv: applyWrite(state, set("inv", [...state.inv, { ...pledged.item, equipped: false }])).state.inv,
    },
    logs: [],
    settle: `从当铺赎回「${pledged.item?.name}」，花费${redeemCost}两`,
  };
}
