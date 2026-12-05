// 回合批语（夜色精修 §三/§四）：只由 varTree/状态切片前后真实差值与判官 verdict 等
// 真实数据生成，格式「类名 + 事实/数值（前→后）」。不写成品叙事句、不调模型；
// 无变化不出条。随档走但有上限——只保留最近 ROUND_NOTES_CAP 回合，存档不无界增长。

import { getTimeStr } from "../../../utils/mudHelpers.js";

export const ROUND_NOTES_CAP = 60;

// 略批七类：好感/心账/数值/队友/事实诞生/威望与声誉/起居
// 详批加八类：旧账/知晓者明细/听意/定案/授信/体感/活人/日终总结
export const BRIEF_CLASSES = ["好感", "心账", "数值", "队友", "事实", "威望", "起居"];

const isNum = (v) => typeof v === "number" && Number.isFinite(v);
const fmtDelta = (from, to) => `${from}→${to}`;

// 收集 varTree.角色 下每人数值叶（好感度/心账/威望/声誉等），depth 受限防深扫。
function charLeaves(tree) {
  const out = {};
  const chars = tree?.角色;
  if (!chars || typeof chars !== "object") return out;
  for (const [name, rec] of Object.entries(chars)) {
    if (!rec || typeof rec !== "object") continue;
    for (const [k, v] of Object.entries(rec)) {
      if (isNum(v)) out[`${name}.${k}`] = v;
    }
  }
  return out;
}

function classifyLeaf(leafKey) {
  if (leafKey.endsWith(".好感度")) return "好感";
  if (leafKey.includes("心账")) return "心账";
  if (leafKey.includes("威望") || leafKey.includes("声誉")) return "威望";
  return "数值";
}

// 通用数值叶 diff：old/new 两扁平表 → 注条数组
function diffLeaves(beforeFlat, afterFlat, clsOf) {
  const notes = [];
  for (const key of Object.keys(afterFlat)) {
    const a = beforeFlat[key];
    const b = afterFlat[key];
    if (!isNum(b) || a === b) continue;
    if (!isNum(a) && b === 0) continue;
    notes.push({ cls: clsOf(key), label: key, from: isNum(a) ? a : 0, to: b, text: `${key.split(".").pop()} ${fmtDelta(isNum(a) ? a : 0, b)}` });
  }
  return notes;
}

function companionDiff(before = {}, after = {}) {
  const notes = [];
  for (const [key, c] of Object.entries(after || {})) {
    const prev = before?.[key];
    const label = c?.label || c?.data?.name || key;
    if (c?.unlocked && !prev?.unlocked) notes.push({ cls: "队友", label, text: `${label} 入队` });
    else if (!c?.unlocked && prev?.unlocked) notes.push({ cls: "队友", label, text: `${label} 离队` });
    else if (c?.unlocked && c?.stationed && !prev?.stationed) notes.push({ cls: "队友", label, text: `${label} 留守` });
    else if (c?.unlocked && !c?.stationed && prev?.stationed) notes.push({ cls: "队友", label, text: `${label} 随行` });
  }
  return notes;
}

// 数值类：经验/潜能/银两/气血等玩家账本（char/exp/pot 切片真实差值）
function playerStatDiff(before, after) {
  const rows = [
    ["经验", before?.exp, after?.exp],
    ["潜能", before?.pot, after?.pot],
    ["银两", before?.char?.money, after?.char?.money],
    // char.hp 真实形态是 [当前, 上限] 数组（presets/qucuo.js），内力无此字段不入账。
    ["气血", before?.char?.hp?.[0], after?.char?.hp?.[0]],
  ];
  const notes = [];
  for (const [label, a, b] of rows) {
    if (!isNum(a) || !isNum(b) || a === b) continue;
    notes.push({ cls: "数值", label, from: a, to: b, text: `${label} ${fmtDelta(a, b)}` });
  }
  return notes;
}

// 事实诞生：判官签发的 facts 按事实码（op）译成人话——「物件易手 霜牙短刀 → 才旦」，
// 认不出的事实码不出条（原先落成「事实 F42_1」「事实 事实」这类毫无意义的占位）。
const FACT_OP_LABEL = {
  TRANSFER_ITEM: "物件易手", GRANT_ITEM: "得物", CHANGE_VITALS_SILVER: "银两气血", MUTATE_SOCIAL: "人情",
  APPLY_CONDITION: "状态", PROGRESS_CULTIVATION: "修为", BESTOW_SKILL: "传艺", ADVANCE_QUEST: "任务",
  ALTER_WORLD_SCENE: "场景", COLLAPSE_CONTAINER: "开箱", BIND_OR_SETTLE_PACT: "约定",
};
function factNotes(facts) {
  return (facts || []).slice(0, 6).map((f) => {
    const label = FACT_OP_LABEL[f?.op || f?.kind];
    if (!label) return null;
    const what = f.itemName || f.skillName || f.npc || f.target || f.who || "";
    const to = f.to && f.to !== "player" ? ` → ${f.to}` : f.to === "player" ? " → 你" : "";
    return { cls: "事实", label, text: `${label}${what ? ` ${what}` : ""}${to}` };
  }).filter(Boolean);
}

// 起居：时辰跨段（作息/就寝等系统账若写进 flags/varTree 此处只读真实差值）——
// 目前真实数据源是时辰本身推进，单列一条「时辰 前→后」。
function timeNote(beforeTime, afterTime) {
  if (!isNum(beforeTime) || !isNum(afterTime) || beforeTime === afterTime) return null;
  // 显示真实时辰（第8日·寅时→卯时），不再露游戏内部的时辰计数（170→171）
  const clock = (t) => getTimeStr(t).split("·").slice(0, 2).join("·");
  return { cls: "起居", label: "时辰", text: `${clock(beforeTime)} → ${clock(afterTime)}` };
}

function trimIntake(intake) {
  if (!intake) return null;
  const actions = (intake.actions || []).slice(0, 8).map((a) => ({
    kind: a?.kind, target: a?.target, result: a?.result ?? a?.outcome ?? null,
    intimate: a?.intimate === true,
  })).filter((a) => a.kind);
  return {
    actions,
    stance: intake.stance ?? null,
    proposalsCount: Array.isArray(intake.proposals) ? intake.proposals.length : 0,
  };
}

function trimVerdict(verdict) {
  if (!verdict) return null;
  return {
    causalTier: verdict.causalTier ?? null,
    facts: (verdict.facts || []).slice(0, 6).map((f) => ({
      id: f?.id, kind: f?.kind, target: f?.target ?? f?.who ?? null,
      amount: isNum(f?.amount) ? f.amount : null,
      witnesses: Array.isArray(f?.witnesses) ? f.witnesses.slice(0, 5) : [],
    })),
    warrantsCount: Array.isArray(verdict.warrants) ? verdict.warrants.length : 0,
    notes: (verdict.notes || []).slice(0, 4).map((n) => String(n).slice(0, 80)),
  };
}

function trimBudget(budget) {
  if (!budget || typeof budget !== "object") return null;
  const out = {};
  for (const [k, v] of Object.entries(budget)) {
    if (isNum(v) || typeof v === "string" || typeof v === "boolean") out[k] = v;
  }
  return Object.keys(out).length ? out : null;
}

// 体感：真实数据（气血/穿戴/囊中/时辰），不着一字成品句。
function diegeticSnapshot(after) {
  const char = after?.char || {};
  const inv = Array.isArray(after?.inv) ? after.inv : [];
  const attire = inv.filter((it) => it?.equipped || it?.worn).map((it) => it?.name || it?.label).filter(Boolean).slice(0, 4);
  const hpArr = Array.isArray(char.hp) ? char.hp : [];
  return {
    hp: isNum(hpArr[0]) ? hpArr[0] : null,
    maxHp: isNum(hpArr[1]) ? hpArr[1] : null,
    money: isNum(char.money) ? char.money : null,
    attire,
    time: isNum(after?.time) ? after.time : null,
  };
}

// 活人：此刻在场者与其好感真实值（varTree.角色 实账），cap 6。
function soulsSnapshot(after, visibleNames) {
  const chars = after?.varTree?.角色 || {};
  const names = Array.isArray(visibleNames) && visibleNames.length
    ? visibleNames
    : Object.keys(chars).slice(0, 6);
  return names.slice(0, 6).map((name) => ({
    name,
    favor: isNum(chars?.[name]?.好感度) ? chars[name].好感度 : null,
  })).filter((s) => s.name);
}

// 主入口：before/after 为游戏状态切片引用（store 不可变即快照），src 为判官/听意摘要。
// 返回 null = 本回合无任何可批处（无变化不出条）。
export function buildRoundNote({ before, after, src = {}, isTalk = false }) {
  const brief = [
    ...diffLeaves(charLeaves(before?.varTree), charLeaves(after?.varTree), classifyLeaf),
    ...playerStatDiff(before, after),
    ...companionDiff(before?.companionState, after?.companionState),
    ...factNotes(src?.verdict?.facts),
  ];
  const tNote = timeNote(before?.time, after?.time);
  if (tNote && !isTalk) brief.push(tNote);

  const detail = {};
  const intake = trimIntake(src?.intake);
  if (intake && intake.actions.length) detail["听意"] = intake;
  const verdict = trimVerdict(src?.verdict);
  if (verdict) detail["定案"] = verdict;
  const budget = trimBudget(src?.budget);
  if (budget) detail["授信"] = budget;
  detail["体感"] = diegeticSnapshot(after);
  const souls = soulsSnapshot(after, src?.visibleNpcNames);
  if (souls.length) detail["活人"] = souls;
  // 知晓者明细：facts 的 witnesses 是真实记账
  const witnessRows = (src?.verdict?.facts || []).filter((f) => Array.isArray(f?.witnesses) && f.witnesses.length)
    .slice(0, 4).map((f) => ({ fact: f.id || f.kind, witnesses: f.witnesses.slice(0, 5) }));
  if (witnessRows.length) detail["知晓"] = witnessRows;
  if (!Object.keys(detail).length && !brief.length) return null;
  if (!brief.length && !witnessRows.length && !intake?.actions?.length && !verdict) return null;
  return { brief, detail };
}

// 单回合批语条数上限：同一时辰免费动作（搭话/端详）可连打多轮，
// 合并也不能让一回合的批语无界膨胀。
export const ROUND_NOTE_ROWS_CAP = 24;

function mergeDetail(base = {}, add = {}) {
  const out = { ...base };
  for (const [k, v] of Object.entries(add || {})) {
    if (k === "听意" && out[k]?.actions && v?.actions) {
      out[k] = { ...v, actions: [...out[k].actions, ...v.actions].slice(-12) };
    } else if (k === "知晓" && Array.isArray(out[k]) && Array.isArray(v)) {
      out[k] = [...out[k], ...v].slice(-8);
    } else if (k === "定案" && out[k] && v) {
      // 同时辰多笔定案：facts/warrants 是事件账必须拼接（否则早前的facts被顶没），
      // causalTier/notes 取最新——它们是当回合判定口径而非累加账。
      out[k] = {
        ...v,
        facts: [...(out[k].facts || []), ...(v.facts || [])].slice(-10),
        warrantsCount: (out[k].warrantsCount || 0) + (v.warrantsCount || 0),
      };
    } else {
      out[k] = v;
    }
  }
  return out;
}

function mergeNote(base, add) {
  return {
    brief: [...(base?.brief || []), ...(add?.brief || [])].slice(-ROUND_NOTE_ROWS_CAP),
    detail: mergeDetail(base?.detail, add?.detail),
  };
}

// 追加一回合批语并按 ROUND_NOTES_CAP 裁剪最旧（turn 键序数值升序）。
// 同时辰多回合（免费搭话不耗时）合并进同键而不是覆盖——否则先打的那条批语被顶没。
export function appendRoundNote(prev, turn, note) {
  if (!note || !Number.isFinite(turn)) return prev || {};
  const merged = prev?.[turn] ? mergeNote(prev[turn], note) : note;
  const next = { ...(prev || {}), [turn]: merged };
  const keys = Object.keys(next).map(Number).sort((a, b) => a - b);
  if (keys.length <= ROUND_NOTES_CAP) return next;
  const drop = keys.slice(0, keys.length - ROUND_NOTES_CAP);
  for (const k of drop) delete next[k];
  return next;
}
