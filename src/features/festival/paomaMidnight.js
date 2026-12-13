// PAOMA-5b 子夜之变·玩家主动化解（世界规则只钉签，化解只在此由玩家本人发起）：
// talk 文解（口才/魅力取高者达 dc）、pay 赔银（照数真扣不为负）、fight 武解（gauntlet 车轮战真打）。
// 三路同闸：正日子时、本人在后山平台、当届已钉签未了结；落账走 midnightOutcomeChange 当届防重。
// 骑手横死：武解落败 → 骑手死讯落既有生死簿（riderDeathChange 同链）。
import { withBattlePractice } from "../../domain/rules/combat/lifePractice.js";
import { MIDNIGHT_RESOLVE, PAOMA_VENUE } from "../../domain/data/festival/festivalData.js";
import { OUTLAW_BY_ID } from "../../domain/data/livingWorld/outlawGroups.js";
import { createGauntlet, autoRunGauntlet, gauntletBattleFacts } from "../../domain/rules/combat/gauntlet.js";
import { buildPlayerUnit, buildEnemyUnit } from "../../domain/rules/combat/teamUnits.js";
import { ensureNpcCombatData } from "../../domain/rules/npc/npcGeneration.js";
import { makeTransientOutlaw } from "../../domain/rules/livingWorld/streetCrime.js";
import { checkSeed } from "../../domain/rules/checks/attributeCheck.js";
import { legacyDcToNegotiationDc, resolveNegotiation } from "../../domain/rules/checks/negotiation.js";
import { slainNames } from "../../domain/rules/combat/lethal.js";
import { resolveCombatBuff } from "../../utils/buffSystem.js";
import { createRng, getRngState, setRngState, setSeed } from "../../utils/rng.js";
import { probeMidnightChoice, pendingMidnightEvent, midnightOutcomeChange, riderDeathChange, midnightQuestChanges } from "./logic.js";

export const MIDNIGHT_MODES = Object.freeze(["talk", "pay", "fight"]);
const MODE_LABEL = { talk: "出面说和", pay: "赔银了事", fight: "动手镇场" };
const REFUSE = (refuse) => ({ pass: false, refuse });
const hpCur = (char) => (Array.isArray(char?.hp) ? char.hp[0] : Number(char?.hp) || 0);
// NEGOT-1：已废除悬空 special.口才，文解统一走 resolveNegotiation（旧 dc → 30 + (dc - 5) * 3）

// 武解敌队：暗流路取该帮真生成徒众两名，定员路照 MIDNIGHT_RESOLVE。战斗数据按届种子固化
// （gauntlet.conflictWaves 同律，跑完恢复共享 RNG）——叙事预裁与落账重裁同一战况。
export function midnightFoes(eventId, { monthIndex = 0, time = 0 } = {}) {
  const spec = MIDNIGHT_RESOLVE[eventId];
  if (!spec) return [];
  const seed = checkSeed(`midnightFoes|${eventId}|${monthIndex}|${time}`);
  const previous = getRngState();
  setSeed(seed);
  try {
    let base = (spec.foes || []).map((f, i) => ({ id: `ziye_${eventId}_${i}`, ...f, carry: [] }));
    if (spec.group) {
      const group = OUTLAW_BY_ID[spec.group];
      if (!group) return [];
      const rng = createRng(seed).random;
      const taken = new Set();
      base = [];
      for (let i = 0; i < 2; i += 1) {
        const o = makeTransientOutlaw(group, { rng, district: PAOMA_VENUE.district, time: time + i, taken });
        if (o) { taken.add(o.name); base.push(o); }
      }
    }
    return base.map((f) => ensureNpcCombatData({ ...f, hostile: true }, { levelCap: f.levelCap || 2 }));
  } finally {
    setRngState(previous);
  }
}

export function probeMidnightResolve(state, { mode } = {}) {
  if (!MIDNIGHT_MODES.includes(mode)) return REFUSE("不知道你要怎么了这桩事。");
  const base = probeMidnightChoice(state);
  if (!base.pass) return base;
  if (state?.room?.name !== PAOMA_VENUE.district) return REFUSE("人不在跑马会场，这桩变故轮不到你出面。");
  const event = pendingMidnightEvent(state);
  const spec = MIDNIGHT_RESOLVE[event?.id];
  if (!spec) return REFUSE("变故已经了过。");
  if (event.rider && slainNames(state.varTree).has(event.rider.name)) return REFUSE(`${event.rider.name}已经不在了。`);
  if (mode === "talk") {
    const negot = resolveNegotiation({
      char: state.char,
      varTree: state.varTree,
      dc: legacyDcToNegotiationDc(spec.talk),
      level: "L0",
      tacticFit: "neutral",
      sceneId: `paoma_midnight_${event.id}`,
      day: Math.floor(state.time || 0),
      npcId: event.id,
    });
    if (!negot.success) return REFUSE(`说服分 ${negot.score}/${negot.dc} 未达标（需魅力达${spec.talk}或补足口才）`);
  }
  if (mode === "pay") {
    if (spec.pay == null) return REFUSE("这桩事不是银子能了的。");
    if ((Number(state.char?.money) || 0) < spec.pay) return REFUSE(`赔银需${spec.pay}两，银两不足`);
  }
  if (mode === "fight" && (!(hpCur(state.char) > 1) || !state.char?.moveset?.length)) return REFUSE("须有可用招式和气血才能动手");
  return { pass: true, monthIndex: base.monthIndex, event, spec };
}

function runMidnightGauntlet(state, foes, seedNum) {
  const { char, inv, skills } = state;
  const player = buildPlayerUnit({
    playerChar: char, playerInv: inv || [], playerMoveset: char?.moveset || [],
    combatBuff: resolveCombatBuff(char?.pendingCombatBuff), playerSkills: skills || [],
    varTree: state.varTree, // COOK-12 厨艺功法战斗加成（Review 修：子夜车轮战原先漏传，加成丢失）
  });
  const enemies = foes.map((npc, i) => buildEnemyUnit(ensureNpcCombatData(npc, { levelCap: npc.levelCap || 2 }), i));
  const { state: fin, log } = autoRunGauntlet(createGauntlet({ allies: [player], enemies, carryHp: true }), { seed: seedNum >>> 0 });
  const ally = [...fin.allyField, ...fin.allyQueue].find((u) => u.id === "player");
  // 审计补链（BATTLE-2）：逐回合真实交锋过交叉矩阵，去数事实喂说书人；子夜变故按敌对交锋
  return { outcome: fin.outcome, ratio: ally ? Math.max(0, ally.hp[0] / ally.hp[1]) : 0, rounds: fin.round, battleFacts: gauntletBattleFacts(log, { fightKind: "hostile", playerId: player.id }), battleLog: log };
}

export function settleMidnightResolve(state, { mode } = {}) {
  const probe = probeMidnightResolve(state, { mode });
  if (!probe.pass) return { changes: {}, logs: probe.refuse ? [{ t: "err", text: `  ${probe.refuse}` }] : [] };
  const { event, spec, monthIndex } = probe;
  const time = Math.floor(state.time || 0);
  const changes = {};
  const facts = [`事件：跑马大会子夜之变·${event.title}`, `引子（提示词素材，不得照抄）：${event.intro}`];
  if (event.rider) facts.push(`系统事实：被盯上的骑手是${event.rider.name}。`);
  let outcomeKey = "defended";
  let fought = null; // PR D1：动手时记下战报，收尾练功
  if (mode === "talk") {
    changes.time = time + 1;
    facts.push(`系统事实：玩家${MODE_LABEL.talk}，好言把事压了下去。`);
  } else if (mode === "pay") {
    outcomeKey = "paid";
    changes.time = time + 1;
    changes.char = { ...(state.char || {}), money: Math.max(0, (Number(state.char?.money) || 0) - spec.pay) };
    facts.push(`系统事实：玩家照数赔出${spec.pay}两银子，事情了了。`);
  } else {
    const foes = midnightFoes(event.id, { monthIndex, time });
    const { outcome, ratio, rounds, battleFacts, battleLog } = runMidnightGauntlet(state, foes, checkSeed(`midnightFight|${event.id}|${monthIndex}|${time}`));
    fought = { battleLog, outcome };
    const max = Array.isArray(state.char?.hp) ? state.char.hp[1] : (state.char?.maxHp ?? 100);
    changes.char = { ...(state.char || {}), hp: [Math.max(1, Math.round(max * ratio)), max] };
    changes.time = time + 2;
    outcomeKey = outcome === "win" ? "defended" : "lost";
    facts.push(`系统事实：玩家与${foes.map((f) => f.name).join("、")}车轮战${rounds}回合，${outcome === "win" ? "打赢了，变故当场平息" : "没打过，变故没能压住"}，气血照实损耗。`);
    facts.push("战斗性质：交锋。敌对恶战，败者重伤退避或倒地不起，不写抱拳致意，也不讲交情。", ...(battleFacts.length ? ["逐回合交锋（照此写成描写，主谓宾写清，不许报气血与伤害点数）：", ...battleFacts] : []));
  }
  const out = midnightOutcomeChange(state, event.id, outcomeKey);
  if (!out) return { changes: {}, logs: [{ t: "err", text: "  变故已经了过。" }] };
  changes.paomaFestival = out.paomaFestival;
  if (event.rider && outcomeKey === "lost") {
    changes.varTree = riderDeathChange(state, event.rider);
    facts.push(`系统事实：${event.rider.name}没能救下，死在了马厩后帐。`);
  }
  // 首届化解推 paoma_ziye：平了推本路成功分支，打输与避让同口径推 yield。
  midnightQuestChanges(state, outcomeKey === "lost" ? "paoma_ziye_yield" : `paoma_ziye_${event.id}`, changes);
  facts.push(`土司权威 ${out.delta > 0 ? "+" : ""}${out.delta}`);
  const settled = {
    changes,
    logs: [{ t: "sys", text: `  【子夜之变】${MODE_LABEL[mode]}：土司权威 ${out.delta > 0 ? "+" : ""}${out.delta}（现 ${out.authorityScore}）。` }],
    facts: facts.join("\n"),
  };
  return fought ? withBattlePractice(settled, state, fought.battleLog, fought.outcome) : settled;
}
