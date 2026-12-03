// 住店与疗伤：客栈安睡 / 医馆回血。
// 从 logic.js 按动作分组拆出。
import { effectiveMaxHp } from "../../domain/data/kungfu/qucuoKungfu.js";
import { invalidAmountResult, noOpResult, isPositiveAmount } from "./helpers.js";
import { clinicCare } from "./factionClinic.js";
import { worldLensForState } from "./worldLens.js";
import { serviceQuote, INN_SERVICE_CAT } from "../../domain/rules/livingWorld/buildingRules/inn.js";

// 结算当下重算局势价：base 为原价，district 缺省取当前据点。
function worldServiceCost(state, base, cat, district) {
  if (!Number.isFinite(base) || base <= 0) return base;
  const lens = worldLensForState(state, district);
  return serviceQuote(base, lens, cat);
}

export function restAtInn(state, { cost: baseCost, roomType, buildingName, district }) {
  if (!isPositiveAmount(baseCost)) return invalidAmountResult();
  const cost = worldServiceCost(state, baseCost, INN_SERVICE_CAT.rest, district);
  if ((state.char.money || 0) < cost) return noOpResult();

  return {
    changes: {
      char: {
        ...state.char,
        money: state.char.money - cost,
        hp: [effectiveMaxHp(state.char.hp[1], state.skills), state.char.hp[1]],
      },
      time: state.time + 23,
    },
    logs: [{ t: "stat", text: "  气血回满 · 安睡一日" }],
    settle: `在${buildingName}住下${roomType}，花费${cost}两`,
  };
}

// 医馆报价按有效气血上限（含内功被动）算，界面和结算共用。
export function hospitalQuote(state, healPerLiang = 3) {
  const maxHp = effectiveMaxHp(state.char.hp[1], state.skills);
  const missing = Math.max(0, maxHp - state.char.hp[0]);
  return { maxHp, missing, cost: Math.ceil(missing / healPerLiang) };
}

export function healAtHospital(state, { cost: quoted, healAmt, healPerLiang, buildingName, buildingId, district }) {
  const care = clinicCare(state.varTree, buildingId);
  if (care === "refuse") return noOpResult();
  // 结算权威价全内部现算：原价由 hospitalQuote 按当前气血缺口重算、倍率按当下局势，
  // 不信界面传入的任何报价（旧价、乱传价一律不生效）；缺 healPerLiang 时退回兼容口径。
  const base = Number.isFinite(healPerLiang) ? hospitalQuote(state, healPerLiang).cost : quoted;
  const cost = care === "free" ? 0 : worldServiceCost(state, base, INN_SERVICE_CAT.heal, district);
  if ((care !== "free" && !isPositiveAmount(cost)) || !isPositiveAmount(healAmt)) return invalidAmountResult();
  if ((state.char.money || 0) < cost) return noOpResult();

  return {
    changes: {
      char: {
        ...state.char,
        money: state.char.money - cost,
        hp: [Math.min(state.char.hp[0] + healAmt, effectiveMaxHp(state.char.hp[1], state.skills)), state.char.hp[1]],
      },
    },
    logs: [],
    settle: `在${buildingName}求医问药，${cost ? `花费${cost}两` : "免收诊金"}，恢复了${healAmt}点气血`,
  };
}
