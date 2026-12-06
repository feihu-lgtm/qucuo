// 切片 5·跑马大会 2.0 四段策略赛：给会期界面的策略板读预估——UI 不直连 features/domain，经 store 转一手。
// 预估与正式结算共用 features/festival/logic.js 的同一份入参装配（race4Inputs）与同一结算函数。
import { previewRace4 } from "../features/festival/logic.js";
import { RACE4_SEGMENTS, RACE4_TACTICS, RACE4_EXHAUSTED, RACE4_SPRINT_MIN } from "../domain/rules/festival/paomaEvents.js";

export { previewRace4, RACE4_EXHAUSTED, RACE4_SPRINT_MIN };

export const RACE4_TACTIC_IDS = Object.freeze(Object.keys(RACE4_TACTICS));
export const RACE4_SEGMENT_NAMES = RACE4_SEGMENTS;
// 策略板逐项说明：打法名、靠哪一维、体力增减、是否对抗（对抗段才可能被使绊子）、护马不怕撒瓦。
export const RACE4_TACTIC_INFO = Object.freeze(Object.fromEntries(Object.entries(RACE4_TACTICS).map(([id, t]) => [id, {
  id, label: t.label, stat: t.stat, stamina: t.stamina, gain: t.gain, fail: t.fail, contact: Boolean(t.contact), guard: Boolean(t.guard),
}])));
export const RACE4_DEFAULT = Object.freeze(["genfeng", "huma", "genfeng", "chongci"]);
