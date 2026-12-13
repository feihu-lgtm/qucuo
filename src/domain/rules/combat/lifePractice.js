// 六维十一路大一统 PR D1（设计稿 3.1）：生活玩法练功。各玩法在自己的结算处显式调用，不做通用尾钩。
// withPractice 把一次 applyPractice 并进玩法原本的结算结果：char 用练功后的（叠在玩法自己的 char 变化之上），
// varTree 只追写练功日志，事实行接在玩法日志之后。开关关或角色不是 v2 十七功时原样返回结果。
import { martialV2On, isV2Dims } from "./martialScale.js";
import { applyPractice } from "./martialPractice.js";
import { DIM_KEYS } from "./martialDims.js";
import { applyBattlePractice } from "./martialBattlePractice.js";

// 各玩法的练功量（设计稿 3.1；bonus 为「得手 / 识破 / 未惊动」时再加的一份）
export const LIFE_PRACTICE = Object.freeze({
  打坐: { gain: { 内功: 1, 耳功: 0.25 }, session: "打坐" },
  寒榻: { gain: { 内功: 1.5, 硬功: 1 } },
  酒窖: { gain: { 内功: 0.5, 毒术: 0.5 } },
  鉴宝: { gain: { 眼功: 0.5 }, bonus: { 眼功: 0.5 } },
  听墙角: { gain: { 耳功: 0.5 }, bonus: { 耳功: 0.5 } },
  行窃: { gain: { 轻功: 0.5, 指爪: 0.25 }, bonus: { 轻功: 0.25, 指爪: 0.25 } },
  赛马: { gain: { 轻功: 1, 腿法: 0.5 } },
  射箭: { gain: { 眼功: 1, 暗器: 0.5 } },
  // 日常小练：端详人物、听人回话、走路穿行、与人亲近（亲近按层级乘：亲吻 1、爱抚 2、交合 3）
  端详: { gain: { 眼功: 0.25 } },
  听言: { gain: { 耳功: 0.25 } },
  行路: { gain: { 轻功: 0.25 } },
  亲密: { gain: { 软功: 0.25 } },
});

export const lifePracticeOn = (state) => martialV2On() && isV2Dims(state?.char?.martialDims);

function split(gain) {
  const dims = {};
  const arts = {};
  for (const [k, v] of Object.entries(gain || {})) (DIM_KEYS.includes(k) ? dims : arts)[k] = (Number(v) || 0);
  return { dims, arts };
}
function addGain(a, b) {
  const out = { ...(a || {}) };
  for (const [k, v] of Object.entries(b || {})) out[k] = (out[k] || 0) + v;
  return out;
}

// 把一次练功并进结算结果（practiceOf 收练功前状态，返回 applyPractice 的结果）
function mergePractice(result, state, practiceOf) {
  if (!result || result.refuse || !lifePracticeOn(state)) return result;
  if (!result.changes || !Object.keys(result.changes).length) return result; // 没结算成（闸没过、零变化）不练
  const changes = { ...result.changes };
  const baseChar = typeof changes.char === "function" ? changes.char(state.char) : (changes.char ?? state.char);
  const practiced = practiceOf({ ...state, char: baseChar });
  if (!practiced || !Object.keys(practiced.applied).length) return result;
  changes.char = practiced.char;
  const ledger = practiced.varTree?.世界?.练功日志;
  if (ledger) {
    const inner = changes.varTree;
    changes.varTree = (prev) => {
      const vt = typeof inner === "function" ? inner(prev) : inner ?? prev;
      return { ...(vt || {}), 世界: { ...(vt?.世界 || {}), 练功日志: ledger } };
    };
  }
  if (practiced.skills !== state.skills) changes.skills = practiced.skills;
  return { ...result, changes, logs: [...(result.logs || []), ...practiced.logs] };
}

// kind：LIFE_PRACTICE 的键；bonus 为真时多加一份 bonus
export function withPractice(result, state, kind, { bonus = false } = {}) {
  const spec = LIFE_PRACTICE[kind];
  if (!spec) return result;
  const gain = bonus ? addGain(spec.gain, spec.bonus) : spec.gain;
  return mergePractice(result, state, (st) => applyPractice(st, { ...split(gain), source: kind, feature: kind, session: spec.session }));
}

// 没有现成结算结果可并的场合（端详、回合收尾）：直接给出一份练功结果 { changes, logs }，times 为倍数
export function practiceResult(state, kind, times = 1) {
  const spec = LIFE_PRACTICE[kind];
  if (!spec || !lifePracticeOn(state)) return null;
  const gain = Object.fromEntries(Object.entries(spec.gain).map(([k, v]) => [k, v * times]));
  const done = mergePractice({ changes: { char: state.char } }, state,
    (st) => applyPractice(st, { ...split(gain), source: kind, feature: kind }));
  return done.changes.char === state.char ? null : done;
}

// 不经 settleNpcDuel 的自动战斗（子夜之变、宴席车轮战）：按本场战报统计一次
export function withBattlePractice(result, state, battleLog, outcome) {
  return mergePractice(result, state, (st) => applyBattlePractice(st, battleLog, { outcome, fallbackMoves: state?.char?.moveset }));
}

// 插件（地宫）只经本模块接十七功：潜能显示名在此转出
export { potWord } from "./martialScale.js";
