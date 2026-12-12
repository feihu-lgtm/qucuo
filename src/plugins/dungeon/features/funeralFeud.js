// FEAST-5b 白事修罗场与分家争产 features 结算桥（probe/settle 同 feastVariant 口径）。
// 全玩家主动：吊唁/宣读遗嘱都是本人到场行动；识破/继承全确定性，AI 只叙事失败零状态。
import { withBattlePractice } from "../../../domain/rules/combat/lifePractice.js";
import { recognitionRoll, estateOf, inheritancePlan, isViolentDeath, deathEntryOf } from "../rules/funeralFeud.js";
import { packForCast, customsSeedFacts } from "./customsWiring.js";
import { recordLethalOutcome, lethalVerdict } from "../../../domain/rules/combat/lethal.js";
import { playerAtVariant } from "../rules/feastVariants.js";
import { applyCeremonyMeter } from "../rules/ceremony.js";
import { FUNERAL_KIND } from "../rules/funeralVariants.js";
import { takeFromNpcChanges, deliverItemChanges, mergeChangeSets, locateRecipient } from "../../../domain/rules/npc/itemDelivery.js";

const REFUSE = (text) => Object.freeze({ pass: false, refuse: text });
const PASS = Object.freeze({ pass: true });
const readCeremony = (varTree, id) => varTree?.世界?.盛事?.[id] || null;
const funeralOf = (varTree, id) => {
  const cur = readCeremony(varTree, id);
  return cur?.cast?.kind === FUNERAL_KIND ? cur : null;
};

// ── 吊唁（修罗场闸）：横死+玩家是凶手 → 识破判定；非凶手/寿终 → 平静致哀 ──
export function probeFuneralMourn(state, { id } = {}) {
  const cur = funeralOf(state.varTree, id);
  if (!cur || cur.status !== "running") return REFUSE("白事不在办");
  if (!playerAtVariant(state, cur.cast)) return REFUSE("人不在现场，吊唁须亲自到场");
  if (cur.cast?.mourned) return REFUSE("已经吊唁过了——礼数到了就好，再哭就假了");
  return PASS;
}

export function settleFuneralMourn(state, { id } = {}) {
  const probe = probeFuneralMourn(state, { id });
  if (!probe.pass) return { changes: {}, logs: probe.refuse ? [{ t: "sys", text: `  ${probe.refuse}` }] : [] };
  const cur = funeralOf(state.varTree, id);
  const cast = cur.cast;
  const violent = cast.violent || isViolentDeath(deathEntryOf(state.varTree, cast.deceased));
  const isKiller = cast.killer === "玩家";
  const day = Math.floor(Number(state?.time || 0) / 24);
  const violentNow = violent;
  const killerNow = isKiller;
  const stateRef = state;
  const castRef = cast;
  const changes = {
    varTree: (prev) => {
      const world = prev?.世界 || {};
      const latest = readCeremony(prev, id);
      if (!latest || latest.cast?.mourned) return prev;
      const metered = applyCeremonyMeter(funeralConfigOf(latest), latest, "哀荣", 4, { reason: "吊唁" });
      const sparked = violentNow && killerNow && recognitionRoll(stateRef, { eventId: id, deceased: castRef.deceased }).recognized;
      const next = { ...metered, cast: { ...metered.cast, mourned: true, ...(sparked ? { feudSparked: true } : {}) } };
      return { ...prev, 世界: { ...world, 盛事: { ...(world.盛事 || {}), [id]: next } } };
    },
    time: (state.time || 0) + 1,
  };
  const facts = [`场景：${cast.district}白事·守灵`, `系统事实：玩家到场吊唁${cast.deceased}，耗时1时辰。`];
  // 修罗场：横死+玩家是凶手 → 识破判定（deterministic，结果交调用方走 gauntlet/lethal 通道）
  let feud = null;
  if (violent && isKiller) {
    const roll = recognitionRoll(state, { eventId: id, deceased: cast.deceased });
    feud = { ...roll, mourner: cast.mourner, guests: cast.guests || [] };
    facts.push(`系统事实：${cast.deceased}死于非命，凶手正是玩家本人。`);
    facts.push(recognitionFact(roll, cast.mourner));
  } else if (violent) {
    facts.push(`系统事实：${cast.deceased}死于非命，灵堂之上杀气暗涌，但没人把账算到玩家头上。`);
  }
  facts.push(...customsSeedFacts(packForCast(cast), FUNERAL_KIND));
  return { changes, facts: facts.join("\n"), feud };
}
const recognitionFact = (roll, mourner) => roll.recognized
  ? `系统事实：${mourner}死死盯着玩家——杀亲的仇人被当场认出来了（骰${roll.roll}+眼功${roll.spot}破身法${roll.mask}）。`
  : `系统事实：玩家藏在吊客里蒙混过关（身法${roll.mask}掩过了这双眼）。`;
// config 兜底：meter 更新需要 config——从 funeralVariants 重建（确定性同 seed 无差）
import { buildFuneralConfig } from "../rules/funeralVariants.js";
function funeralConfigOf(cur) { return buildFuneralConfig({ id: cur?.id || "f", district: cur?.cast?.district || "" }); }

// ── 宣读遗嘱（分家争产）：遗产只来自死者真实持有，全归主丧，守恒不凭空 ──
export function probeInheritance(state, { id } = {}) {
  const cur = funeralOf(state.varTree, id);
  if (!cur || cur.status !== "running") return REFUSE("白事不在办");
  if (!playerAtVariant(state, cur.cast)) return REFUSE("人不在现场");
  if (cur.cast?.estateSettled) return REFUSE("遗产已经分过了——白纸黑字，没有第二遍");
  return PASS;
}

export function settleInheritance(state, { id } = {}) {
  const probe = probeInheritance(state, { id });
  if (!probe.pass) return { changes: {}, logs: probe.refuse ? [{ t: "sys", text: `  ${probe.refuse}` }] : [] };
  const cur = funeralOf(state.varTree, id);
  const cast = cur.cast;
  const estate = estateOf(state, cast.deceased);
  const plan = inheritancePlan(estate, { mourner: cast.mourner });
  // 守恒锁：take/deliver 两端都能真实落账才转移并计数；任一端定位不了（死者未实例化
  // 走名册兜底、主丧不在场/随行/房缓存/游走）该件留原处、事实如实写「未能清点」，绝不蒸发虚报。
  // 名册 carry 兜底项若死者无实例则不转移（只作事实提示）。
  const lines = [];
  const unclaimed = [];
  let moved = 0;
  let changes = {};
  for (const gift of plan) {
    const fromWhere = locateRecipient(state, cast.deceased);
    const toWhere = locateRecipient(state, gift.to);
    const bothLand = ["room", "companion", "roomCache", "wander"].includes(fromWhere.kind)
      && ["room", "companion", "roomCache", "wander"].includes(toWhere.kind);
    if (!bothLand) { unclaimed.push(gift.entry.name); continue; }
    const out = takeFromNpcChanges(state, cast.deceased, gift.entry.name);
    const into = deliverItemChanges(state, gift.to, { ...gift.entry, inheritedFrom: cast.deceased });
    if (!out || !Object.keys(out).length || !into?.changes) { unclaimed.push(gift.entry.name); continue; }
    changes = mergeChangeSets(changes, out);
    changes = mergeChangeSets(changes, into.changes);
    moved += 1;
    lines.push(`${gift.entry.name}归${gift.to}`);
  }
  const movedCount = moved;
  const settleChange = {
    varTree: (prev) => {
      const world = prev?.世界 || {};
      const latest = readCeremony(prev, id);
      if (!latest || latest.cast?.estateSettled) return prev;
      const next = { ...latest, cast: { ...latest.cast, estateSettled: { day: Math.floor(Number(state?.time || 0) / 24), count: movedCount } } };
      return { ...prev, 世界: { ...world, 盛事: { ...(world.盛事 || {}), [id]: next } } };
    },
    time: (state.time || 0) + 1,
  };
  changes = mergeChangeSets(settleChange, changes);
  const factLine = movedCount > 0
    ? `系统事实：宣读遗嘱——${cast.deceased}遗物${movedCount}件归主丧${cast.mourner}（${lines.join("、")}），一件不多一件不少。`
    : plan.length
      ? `系统事实：宣读遗嘱——${cast.deceased}名下虽有遗物${plan.length}件，但人货两处未能当面清点，暂留原处一件未动。`
      : `系统事实：宣读遗嘱——${cast.deceased}两袖清风，没有遗物可分，实话实说。`;
  const facts = [
    `场景：${cast.district}白事·分家`,
    factLine,
    ...(unclaimed.length && movedCount > 0 ? [`系统事实：另有${unclaimed.length}件（${unclaimed.join("、")}）未能清点交接，如实记档。`] : []),
    ...customsSeedFacts(packForCast(cast), FUNERAL_KIND),
  ].join("\n");
  return { changes, facts };
}

// ── 血债血偿生死战：识破后升格 lethal——走既有 gauntlet 通道，主丧+吊客群起拼命 ──
//  foes 真实生成：主丧家属带队+两名在场吊客；战斗性质锁 hostile 起算、主家喊血债即 lethal 语义入账。
import { feastBattleFactLines, runFeastGauntlet } from "./feastGauntlet.js";

export function probeFuneralFeudFight(state, { id } = {}) {
  const cur = funeralOf(state.varTree, id);
  if (!cur || cur.status !== "running") return REFUSE("白事不在办");
  if (!playerAtVariant(state, cur.cast)) return REFUSE("人不在现场");
  if (!cur.cast?.feudSparked) return REFUSE("没人认出你——这场仗还没点着");
  if (cur.cast?.feudResolved) return REFUSE("血债已经了结");
  const hp = Array.isArray(state?.char?.hp) ? state.char.hp[0] : 0;
  if (!(hp > 1) || !state?.char?.moveset?.length) return REFUSE("须有可用招式和气血才能动手");
  return PASS;
}

export function feudFoesOf(cast) {
  const out = [];
  if (cast?.mourner) out.push({ id: `feud_${cast.mourner}`, name: cast.mourner, levelCap: 3, hostile: true, lethal: true });
  for (const g of (cast?.guests || []).slice(0, 2)) {
    out.push({ id: `feud_g_${g}`, name: g, levelCap: 2, hostile: true });
  }
  return out;
}

export function settleFuneralFeudFight(state, { id } = {}) {
  const probe = probeFuneralFeudFight(state, { id });
  if (!probe.pass) return { changes: {}, logs: probe.refuse ? [{ t: "sys", text: `  ${probe.refuse}` }] : [] };
  const cur = funeralOf(state.varTree, id);
  const foes = feudFoesOf(cur.cast);
  const time = Math.floor(state.time || 0);
  const seedNum = (hashStr(`feudfight|${id}|${time}`));
  // 设计稿 §6.2 性质锁：主家喊出「血债血偿」即升格生死相搏（走到这里必已识破点火）
  // 死亡措辞跟结算走（Review 0002）：赢了只有主丧落生死簿，吊客倒下是重伤倒地；输了谁都没死
  const fight = runFeastGauntlet(state, foes, seedNum, { fightKind: "lethal", deadNamesFor: (o) => (o === "win" && cur.cast?.mourner ? [cur.cast.mourner] : []) });
  const { outcome, playerHpRatio, rounds } = fight;
  const win = outcome === "win";
  const max = Array.isArray(state?.char?.hp) ? state.char.hp[1] : 100;
  const changes = {
    char: { ...(state.char || {}), hp: [Math.max(1, Math.round(max * playerHpRatio)), max] },
    time: time + 2,
  };
  if (win) {
    changes.varTree = (prev) => {
      const world = prev?.世界 || {};
      const latest = readCeremony(prev, id);
      if (!latest || latest.cast?.feudResolved) return prev;
      const next = { ...latest, cast: { ...latest.cast, feudResolved: { resolve: "fight", day: Math.floor(time / 24) } } };
      // 生死相搏真致死（主审裁定 a）：主丧落生死簿 killer=玩家——叙事与账一致，
      // 幂等不重复记（recordLethalOutcome 同 turn 重入 null）；吊客不敌对至死、不落簿。
      const bookNow = world.生死 || {};
      const verdict = lethalVerdict({ outcome: "win", lethal: true, spare: false, nemesisActive: false });
      const bookNext = recordLethalOutcome(bookNow, { name: latest.cast?.mourner }, verdict, { turn: time, place: latest.cast?.district || "", killer: "玩家" });
      const worldNext = bookNext ? { ...world, 生死: bookNext } : world;
      return { ...prev, 世界: { ...worldNext, 盛事: { ...(worldNext.盛事 || {}), [id]: next } } };
    };
  }
  const facts = [
    `场景：${cur.cast?.district}白事·血债血偿`,
    `系统事实：主家认出杀亲仇人当场拼命——玩家与${foes.map((f) => f.name).join("、")}生死相搏${rounds}回合，${win ? `主丧${cur.cast?.mourner}当场毙命入账生死簿，玩家杀出灵堂` : "倒在灵前，恩怨未了"}，气血照实损耗。`,
    ...feastBattleFactLines(fight),
    ...customsSeedFacts(packForCast(cur.cast), FUNERAL_KIND),
  ].join("\n");
  return withBattlePractice({ changes, facts }, state, fight.battleLog, outcome); // PR D1 战斗收尾练功
}
function hashStr(s) {
  let h = 2166136261;
  for (const ch of String(s)) { h ^= ch.codePointAt(0); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
