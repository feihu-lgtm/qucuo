// BATTLE-2 交叉动作矩阵：单挑与团战共用。每一次交锋按双方招式归成五类（攻击 ATK、防御 DEF、
// 状态 STA、回气疗伤蓄势 HEAL、无暇招架 IDLE），查矩阵写出两份：
//   placeholder —— 带精确点数，AI 落笔前先给玩家看（谁打谁多少点、余多少）；
//   promptFact  —— 去掉一切点数，换成打击力度与剩余体态档位，喂给说书人。
// 四条铁律：每个分句都有主语；玩家恒称「你」；谁倒下紧跟在致命那一下后面；不吞出手人与招式。
import { MOVE_TYPE } from "./moveTypes.js";
import { isQuietMove } from "./moveVerb.js";
import { damageSeverity, fallenWord, healMagnitude, vitalityState } from "./vitalityScale.js";

export function moveKind(move) {
  if (!move?.name) return "IDLE";
  if (move.type === MOVE_TYPE.DEFENSE) return "DEF";
  if (isQuietMove(move)) return "HEAL";
  return move.type === MOVE_TYPE.STATUS ? "STA" : "ATK";
}

const ACTIVE = new Set(["ATK", "STA"]);
const hpOf = (side) => Math.max(0, Number(Array.isArray(side?.hp) ? side.hp[0] : side?.hp) || 0);
const maxOf = (side) => Number(Array.isArray(side?.hp) ? side.hp[1] : side?.maxHp) || 0;
const statusName = (s) => (typeof s === "string" ? s : s?.name) || "";

function renderer(mode, fightKind) {
  // 你和同伴倒下都写「重伤倒地」，只有敌方才按性质写气绝/认输
  const opts = (side) => ({ isPlayer: side.isPlayer || side.isAlly, fightKind });
  const vit = (side) => vitalityState(hpOf(side), maxOf(side), opts(side));
  const tail = (side, x) => (mode === "ph"
    ? `${side.name}受创${x}点（余${hpOf(side)}/${maxOf(side)}）`
    : hpOf(side) === 0 && maxOf(side) > 0 ? `${side.name}吃了这一记，属「${damageSeverity(x, maxOf(side), { killed: true })}」`
      : `${side.name}吃了这一记，属「${damageSeverity(x, maxOf(side))}」，此刻${vit(side)}`);
  const heal = (side) => (side.heal > 0 ? (mode === "ph" ? `回了${side.heal}点气血` : healMagnitude(side.heal, maxOf(side))) : "");
  const fall = (side) => (hpOf(side) === 0 && maxOf(side) > 0 ? `${side.name}${fallenWord(opts(side))}。` : "");
  const dot = (side) => (side.dot > 0 ? (mode === "ph" ? `${side.name}又受状态伤${side.dot}点。` : `${side.name}又受余伤侵体，此刻${vit(side)}。`) : "");
  return { vit, tail, heal, fall, dot };
}

// 一方独自起守或调息（对面没对他动手）
function passiveLine(side, r, mode) {
  const kind = moveKind(side.move);
  if (kind === "IDLE") return "";
  const how = kind === "HEAL" ? `调息${r.heal(side) ? `，${r.heal(side)}` : ""}` : "摆出守势";
  return `${side.name}运起「${side.move.name}」${how}${mode === "pf" ? `（${side.name}此刻${r.vit(side)}）` : ""}。`;
}

// 攻方 x 对守方 y：按守方应对的类别查矩阵
function attackLine(x, y, d, r) {
  const ky = moveKind(y.move);
  const mx = `「${x.move.name}」`;
  let line;
  if (ky === "HEAL") {
    line = `${y.name}正运起「${y.move.name}」调息，${x.name}趁隙以${mx}突袭${y.name}，${d.toY > 0 ? r.tail(y, d.toY) : `被${y.name}闪开了`}`;
  } else if (ky === "DEF") {
    line = `${x.name}以${mx}攻向${y.name}，${y.name}运起「${y.move.name}」护身招架，${d.toY > 0 ? `仍被破防，${r.tail(y, d.toY)}` : "稳稳架住了这一击"}`;
    if (d.toX > 0) line += `，反震之下${r.tail(x, d.toX)}`;
  } else if (ky === "IDLE") {
    line = `${x.name}以${mx}攻向${y.name}，${y.name}无暇招架，${d.toY > 0 ? r.tail(y, d.toY) : "险险避开，这一击落了空"}`;
  } else {
    line = `${x.name}以${mx}攻向${y.name}，${y.name}以「${y.move.name}」${ky === "STA" ? "反制" : "迎击"}，`;
    if (d.toY > 0 && d.toX > 0) line += `两人互有损伤，${r.tail(y, d.toY)}，${r.tail(x, d.toX)}`;
    else if (d.toY > 0) line += `${x.name}压过${y.name}，${r.tail(y, d.toY)}`;
    else if (d.toX > 0) line += `${y.name}反压${x.name}，${r.tail(x, d.toX)}`;
    else line += "劲力相抵，谁也没伤着谁";
  }
  if (d.stY) line += `，${y.name}中了「${d.stY}」`;
  else if (moveKind(x.move) === "STA" && !(d.toY > 0)) line += `，${x.name}的手段落了空`;
  if (d.stX) line += `，${x.name}中了「${d.stX}」`;
  return `${line}。`;
}

function render(ev, mode, fightKind) {
  const r = renderer(mode, fightKind);
  if (ev.skipped) return `${ev.a.name}这一击落了空。`;
  let { a, b } = ev;
  let d = { toX: num(ev.dmgToA), toY: num(ev.dmgToB), stX: statusName(ev.statusToA), stY: statusName(ev.statusToB) };
  const ka = moveKind(a.move), kb = moveKind(b?.move);
  // 出手的是被动一方、动手的是对面：换成对面当攻方写（「云无月正运起回气调息，你趁隙……」）
  if (!ACTIVE.has(ka) && b && ACTIVE.has(kb)) {
    [a, b] = [b, a];
    d = { toX: d.toY, toY: d.toX, stX: d.stY, stY: d.stX };
  }
  let text;
  if (ACTIVE.has(moveKind(a.move)) && b) {
    text = `${ev.redirected ? `原定目标已倒，${a.name}顺势转攻${b.name}，` : ""}${attackLine(a, b, d, r)}`;
  } else {
    text = `${passiveLine(a, r, mode)}${b ? passiveLine(b, r, mode) : ""}` || `${a.name}按兵不动。`;
    if (d.toX > 0 && !ACTIVE.has(moveKind(b?.move))) text += `${r.tail(a, d.toX)}。`;
  }
  // 倒下紧跟在这一下后面；余毒流血另起一句
  const sides = b ? [b, a] : [a];
  return text + sides.map(r.fall).join("") + sides.map(r.dot).join("");
}

const num = (v) => Math.max(0, Number(v) || 0);

/** 一次交锋 → { placeholder（带数）, promptFact（去数留档位）, fallen（这一下倒下的人） } */
export function formatClashFact(ev, { fightKind = "spar" } = {}) {
  const fallen = [ev.a, ev.b].filter((s) => s && hpOf(s) === 0 && maxOf(s) > 0).map((s) => s.name);
  return { placeholder: render(ev, "ph", fightKind), promptFact: render(ev, "pf", fightKind), fallen };
}

// 团战一击（teamBattleEngine 的 turnLog 条目）→ 交锋；isPlayer(unit) 判断是不是玩家，isAlly(unit) 是不是你这边的
export function teamEventToClash(e, isPlayer, isAlly = () => false) {
  const who = (u) => (isPlayer(u) ? "你" : u?.name || "对手");
  if (e.skipped) return { skipped: true, a: { name: who(e.actor) } };
  const res = e.result || {};
  return {
    a: { name: who(e.actor), isPlayer: isPlayer(e.actor), isAlly: isAlly(e.actor), move: e.actor.move, hp: res.hpAfterA, heal: num(res.hpRestoreA), dot: num(res.statusDamageA) },
    b: { name: who(e.target), isPlayer: isPlayer(e.target), isAlly: isAlly(e.target), move: e.target?.move || null, hp: res.hpAfterB, heal: num(res.hpRestoreB), dot: num(res.statusDamageB) },
    dmgToA: res.damageToA, dmgToB: res.damageToB, statusToA: res.statusAppliedToA, statusToB: res.statusAppliedToB,
    redirected: !!e.targetRedirected,
  };
}

// 单挑一回合（DuelScreen 的 battleLog 条目）→ 交锋：A 恒为你
export function duelRoundToClash(round) {
  const res = round?.result || {};
  return {
    a: { name: "你", isPlayer: true, move: round?.playerMove || (res.moveNameA ? { name: res.moveNameA } : null), hp: res.hpAfterA, heal: num(res.hpRestoreA), dot: num(res.statusDamageA) },
    b: { name: res.nameB || "对手", isPlayer: false, move: round?.npcMove || (res.moveNameB ? { name: res.moveNameB } : null), hp: res.hpAfterB, heal: num(res.hpRestoreB), dot: num(res.statusDamageB) },
    dmgToA: res.damageToA, dmgToB: res.damageToB, statusToA: res.statusAppliedToA, statusToB: res.statusAppliedToB,
  };
}
