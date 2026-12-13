// A4 练功总线（设计稿 3.1）：十七功一切成长的唯一落账口。各玩法显式调用 applyPractice，不做通用尾钩。
// 单一日硬顶：单项基本功每日 6、单项外功每日 8、打坐每日 3 次；milestone（拜师赠艺、剧情加点、潜能折算）不计上限。
// 增量按 0.25 步长进小数桶 carry，攒满 1 进位，只在真实进位时出事实行；满 100 清零小数桶。
// 潜能退场后武学境界不再花潜能突破：已学武学的出招熟练度 P 达到门槛即自动晋阶，只升不降。
// 纯函数，零 AI；返回 { char, varTree, skills, applied, promotedSpecial, logs }，落账由调用方经 changes 写。
import { DIM_KEYS, ART_KEYS } from "./martialDims.js";
import { calendarOf } from "../time/calendar.js";
import {
  isV2Dims, derivePostnatalSpecial, syncDerivedCharStats, SCORE_THRESHOLDS,
  POSTNATAL_RECIPE, POSTNATAL_KEYS, INNATE_KEYS, clamp10,
} from "./martialScale.js";
import { proficiencyOf } from "../../data/kungfu/martialMapping.js";
import { STAGES } from "../../../utils/mudHelpers.js";
import { isSkillBreakthroughLocked } from "../economy/skillUnlock.js";
import { SKILL_CATALOG } from "../../data/kungfu/catalog/index.js";

const ALL_SKILLS = Object.values(SKILL_CATALOG).flat();
// 默认叛门锁定判定：叛出门派后，该派高阶武学不再随熟练度晋阶（与旧突破口径一致）
export const defaultSkillLock = (state) => (skill) => isSkillBreakthroughLocked(state || {}, skill, ALL_SKILLS).locked;

export const DAILY_CAP_DIM = 6;
export const DAILY_CAP_ART = 8;
export const DAILY_SESSION_CAPS = Object.freeze({ 打坐: 3 });
// 武学境界门槛（出招熟练度 P）：小成 23 / 大成 41 / 圆满 59 / 登峰造极 77，与七维四至七档同一把尺子
export const STAGE_THRESHOLDS = Object.freeze({ 小成: 23, 大成: 41, 圆满: 59, 登峰造极: 77 });
export const PRACTICE_LEDGER_KEY = "练功日志";

const q = (v) => Math.floor((Number(v) || 0) * 4) / 4; // 0.25 步长，向下取
const isObj = (v) => !!v && typeof v === "object" && !Array.isArray(v);

function readLedger(varTree, day) {
  const raw = varTree?.世界?.[PRACTICE_LEDGER_KEY];
  if (!isObj(raw) || raw.day !== day) return { day, used: {}, sessions: {} };
  return { day, used: isObj(raw.used) ? { ...raw.used } : {}, sessions: isObj(raw.sessions) ? { ...raw.sessions } : {} };
}

// 已学武学按熟练度自动晋阶（skill.fixed 授业绝学与 upgradable === false 的不动；locked 回调判叛门锁定）
export function advanceSkillStages(skills, md, { locked } = {}) {
  if (!Array.isArray(skills)) return { skills, logs: [] };
  const logs = [];
  let changed = false;
  const next = skills.map((skill) => {
    if (!skill || skill.fixed || skill.upgradable === false) return skill;
    const from = STAGES.indexOf(skill.stage);
    if (from < 0 || from >= STAGES.length - 1) return skill;
    if (locked?.(skill)) return skill;
    const p = proficiencyOf(md, skill);
    let to = from;
    while (to < STAGES.length - 1 && p >= STAGE_THRESHOLDS[STAGES[to + 1]]) to += 1;
    if (to === from) return skill;
    changed = true;
    logs.push({ t: "stat", text: `  ${skill.name} ${skill.stage}→${STAGES[to]}` });
    return { ...skill, stage: STAGES[to] };
  });
  return { skills: changed ? next : skills, logs };
}

/**
 * @param {object} state  { char, varTree, time, skills }
 * @param {object} opts   { dims, arts, source, feature, day, milestone, session, lockedSkill }
 */
export function applyPractice(state, { dims = {}, arts = {}, source = "", feature = "", day, milestone = false, session, lockedSkill } = {}) {
  const char = state?.char;
  const empty = { char, varTree: state?.varTree, skills: state?.skills, applied: {}, promotedSpecial: {}, logs: [] };
  if (!char || !isV2Dims(char.martialDims)) return empty;
  const today = Number.isFinite(day) ? day : calendarOf(state?.time).day;
  const ledger = milestone ? null : readLedger(state?.varTree, today);

  if (ledger && session && DAILY_SESSION_CAPS[session]) {
    const count = Number(ledger.sessions[session]) || 0;
    if (count >= DAILY_SESSION_CAPS[session]) return empty;
    ledger.sessions[session] = count + 1;
  }

  const prevMd = char.martialDims;
  const md = { version: prevMd.version, dims: { ...prevMd.dims }, arts: { ...prevMd.arts }, carry: { ...(prevMd.carry || {}) } };
  const applied = {};
  const logs = [];
  const entries = [
    ...Object.entries(isObj(dims) ? dims : {}).filter(([k]) => DIM_KEYS.includes(k)).map(([k, v]) => [k, v, "dims", DAILY_CAP_DIM]),
    ...Object.entries(isObj(arts) ? arts : {}).filter(([k]) => ART_KEYS.includes(k)).map(([k, v]) => [k, v, "arts", DAILY_CAP_ART]),
  ];
  for (const [key, raw, bucket, cap] of entries) {
    let amount = q(raw);
    if (amount <= 0) continue;
    if (ledger) {
      const used = Number(ledger.used[key]) || 0;
      amount = Math.min(amount, q(cap - used));
      if (amount <= 0) continue;
      ledger.used[key] = used + amount;
    }
    const cur = Number(md[bucket][key]) || 0;
    if (cur >= 100) { delete md.carry[key]; continue; }
    const total = (Number(md.carry[key]) || 0) + amount;
    const whole = Math.floor(total);
    const nextVal = Math.min(100, cur + whole);
    md[bucket][key] = nextVal;
    if (nextVal >= 100 || total - whole <= 0) delete md.carry[key];
    else md.carry[key] = total - whole;
    applied[key] = amount;
    if (nextVal > cur) logs.push({ t: "stat", text: `  ${key} ${cur}→${nextVal}` });
  }

  const before = derivePostnatalSpecial(prevMd);
  let nextChar = syncDerivedCharStats({ ...char, martialDims: md }, prevMd);
  const after = derivePostnatalSpecial(md);
  const promotedSpecial = {};
  for (const k of Object.keys(after)) {
    if (after[k] !== before[k]) {
      promotedSpecial[k] = after[k] - before[k];
      logs.push({ t: "stat", text: `  ${k} ${before[k]}→${after[k]}` });
    }
  }
  const staged = advanceSkillStages(state?.skills, md, { locked: lockedSkill || defaultSkillLock(state) });
  logs.push(...staged.logs);

  let varTree = state?.varTree;
  if (ledger && Object.keys(applied).length + (session ? 1 : 0) > 0) {
    varTree = { ...(varTree || {}), 世界: { ...(varTree?.世界 || {}), [PRACTICE_LEDGER_KEY]: ledger } };
  }
  if (!Object.keys(applied).length) nextChar = char;
  void source; void feature;
  return { char: nextChar, varTree, skills: staged.skills, applied, promotedSpecial, logs };
}

// A5 潜能折算：按旧兑换率 4 + floor(内功 / 10) 把进账潜能化为总点数，向上取到 0.5 且保底 0.5，
// 内功与十一路当前最高一路各得一半，走 milestone 进账（不计日上限、不写练功日志）。
export function potToPractice(char, delta) {
  if (!(delta > 0) || !isV2Dims(char?.martialDims)) return null;
  const md = char.martialDims;
  const neigong = Number(md.dims.内功) || 0;
  const points = delta / (4 + Math.floor(neigong / 10));
  const total = Math.max(0.5, Math.ceil(points * 2) / 2);
  const half = total / 2;
  let top = ART_KEYS[0];
  for (const k of ART_KEYS) if ((Number(md.arts[k]) || 0) > (Number(md.arts[top]) || 0)) top = k;
  return { dims: { 内功: half }, arts: { [top]: half } };
}

export function applyPotSink(state, delta, opts = {}) {
  const plan = potToPractice(state?.char, delta);
  if (!plan) return null;
  return applyPractice(state, { ...plan, source: "潜能折算", milestone: true, ...opts });
}

// A5 剧情七维加减点：先天三项直接加减并钳 0–10；后天四项只抬/降主基本功到目标档门槛，绝不倒扣外功。
// 走 milestone 口径同步派生，返回 { char, cur, next }。
export function shiftSpecialV2(char, attr, delta) {
  const cur = clamp10(char?.special?.[attr]);
  const target = Math.max(0, Math.min(10, cur + (Number(delta) || 0)));
  if (INNATE_KEYS.includes(attr) || !POSTNATAL_KEYS.includes(attr) || !isV2Dims(char?.martialDims)) {
    return { char: { ...char, special: { ...(char?.special || {}), [attr]: target } }, cur, next: target };
  }
  const prevMd = char.martialDims;
  const dims = { ...prevMd.dims };
  const gate = SCORE_THRESHOLDS[target];
  for (const k of POSTNATAL_RECIPE[attr].mainKeys) {
    dims[k] = delta > 0 ? Math.max(dims[k], gate) : Math.min(dims[k], gate);
  }
  const nextChar = syncDerivedCharStats({ ...char, martialDims: { ...prevMd, dims } }, prevMd);
  return { char: nextChar, cur, next: nextChar.special[attr] };
}

// 剧情直接加减内外功（PROGRESS_CULTIVATION 的 neigongDelta / waigongDelta）：十七功里内功直加，
// 外功加在十一路当前最高一路；增量走 milestone，减量直接扣并派生同步。返回 { char, logs }。
export function shiftCompatV2(char, { neigong = 0, waigong = 0 } = {}) {
  if (!isV2Dims(char?.martialDims)) return { char, logs: [] };
  const md = char.martialDims;
  let top = ART_KEYS[0];
  for (const k of ART_KEYS) if ((Number(md.arts[k]) || 0) > (Number(md.arts[top]) || 0)) top = k;
  const up = { dims: {}, arts: {} };
  const down = { dims: { ...md.dims }, arts: { ...md.arts } };
  let lowered = false;
  if (neigong > 0) up.dims.内功 = neigong; else if (neigong < 0) { down.dims.内功 = Math.max(0, down.dims.内功 + neigong); lowered = true; }
  if (waigong > 0) up.arts[top] = waigong; else if (waigong < 0) { down.arts[top] = Math.max(0, down.arts[top] + waigong); lowered = true; }
  let next = char;
  const logs = [];
  if (lowered) {
    next = syncDerivedCharStats({ ...char, martialDims: { ...md, dims: down.dims, arts: down.arts } }, md);
    if (neigong < 0) logs.push({ t: "stat", text: `  内功 ${md.dims.内功}→${down.dims.内功}` });
    if (waigong < 0) logs.push({ t: "stat", text: `  ${top} ${md.arts[top]}→${down.arts[top]}` });
  }
  if (Object.keys(up.dims).length || Object.keys(up.arts).length) {
    const r = applyPractice({ char: next }, { ...up, source: "剧情", milestone: true });
    next = r.char;
    logs.push(...r.logs);
  }
  return { char: next, logs };
}
