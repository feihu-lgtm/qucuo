// FEAST-2 PR-B 红事变体 · probe/settle 结算桥（纯函数，零 AI、零 UI）。
// 与成亲同口径：仪程/压轴文解武解/擂台全部是玩家主动行动——probe 纯探闸，
// settle 重验闸后落账；AI 只写叙事，失败/空输出零状态变化。
// 武解与比武招亲擂台不另写战斗——直接跑 gauntlet 车轮战引擎（createGauntlet
// + autoRunGauntlet），单位走 teamUnits 真实装配（玩家 buildPlayerUnit 与
// DuelScreen 同口径，敌方 buildEnemyUnit 经 ensureNpcCombatData 真数据）。

import {
  buildVariantConfig, variantRiteBlock, playerAtVariant, VARIANT_LABELS,
} from "../../domain/rules/dungeon/feastVariants.js";
import { buildFuneralConfig, FUNERAL_KIND } from "../../domain/rules/dungeon/funeralVariants.js";
import { buildWeddingConfig } from "../../domain/rules/dungeon/weddingFeast.js";
import {
  climaxTalkBlock, climaxTalkOutcome, climaxDemandSilver,
} from "../../domain/rules/dungeon/feastClimax.js";
import { completeRite, applyCeremonyMeter, currentStage } from "../../domain/rules/dungeon/ceremony.js";
import { hpCurOf, weddingDrinkHpCost } from "../../domain/rules/dungeon/weddingFeast.js";
import { readFavorLedger, PLAYER_ID } from "../../domain/rules/life/favorLedger.js";
import { createGauntlet, autoRunGauntlet } from "../../domain/rules/combat/gauntlet.js";
import { buildPlayerUnit, buildEnemyUnit } from "../../domain/rules/combat/teamUnits.js";
import { ensureNpcCombatData } from "../../domain/rules/npc/npcGeneration.js";
import { makeTransientOutlaw } from "../../domain/rules/livingWorld/streetCrime.js";
import { OUTLAW_BY_ID } from "../../domain/data/livingWorld/outlawGroups.js";
import { resolveCombatBuff } from "../../utils/buffSystem.js";
import { createRng } from "../../utils/rng.js";
import { packForCast, customsSeedFacts } from "./customsWiring.js";

const readCeremony = (varTree, id) => varTree?.世界?.盛事?.[id] || null;

// 红事/白事同引擎：config 按 cast.kind 分发，白事走 funeralVariants 独立模块。
export const configOfKind = (kind, args) => (kind === FUNERAL_KIND ? buildFuneralConfig(args) : buildVariantConfig(kind, args));

const hashOf = (s) => {
  let h = 2166136261;
  for (const ch of String(s)) { h ^= ch.codePointAt(0); h = Math.imul(h, 16777619); }
  return h >>> 0;
};

function ceremonyChange(id, step) {
  return {
    varTree: (prev) => {
      const cur = readCeremony(prev, id);
      const next = step(cur);
      if (!next || next === cur) return prev;
      const world = prev?.世界 || {};
      return { ...prev, 世界: { ...world, 盛事: { ...(world.盛事 || {}), [id]: next } } };
    },
  };
}

const REFUSE = (text) => Object.freeze({ pass: false, refuse: text });
const PASS = Object.freeze({ pass: true });

// ── 仪程（一次行动只办一件；settle 落 time+1 真实耗时）────────────────

export function probeVariantRite(state, { id, riteId } = {}) {
  const cur = readCeremony(state.varTree, id);
  if (!cur || cur.status !== "running") return REFUSE(cur?.cast?.kind === "funeral" ? "白事不在办" : "喜事不在办");
  const kind = cur.cast?.kind;
  const config = configOfKind(kind, { id, district: cur.cast?.district || "" });
  const stage = currentStage(config, cur);
  if (!stage?.rites?.includes(riteId)) return REFUSE("眼下不是办这件仪程的时候");
  if (cur.doneRites.includes(riteId)) return REFUSE("这件仪程已经办过了");
  const block = variantRiteBlock(state, kind, riteId, { cast: cur.cast, ceremonyStartSeq: cur.cast?.dishSeqMark ?? 0 });
  if (block) return REFUSE(block.reason);
  return PASS;
}

export function settleVariantRite(state, { id, riteId } = {}) {
  const probe = probeVariantRite(state, { id, riteId });
  if (!probe.pass) return { changes: {}, logs: probe.refuse ? [{ t: "sys", text: `  ${probe.refuse}` }] : [] };
  const cur = readCeremony(state.varTree, id);
  const kind = cur.cast?.kind;
  const config = configOfKind(kind, { id, district: cur.cast?.district || "" });
  const stage = currentStage(config, cur);
  const changes = {
    ...ceremonyChange(id, (latest) => (latest ? completeRite(config, latest, riteId) : latest)),
    time: (state.time || 0) + 1,
  };
  // 酒类仪程真扣气血（玩家选择才扣，保底留 1；hp 元组正形）。
  if (["壮行酒"].includes(riteId)) {
    const cost = weddingDrinkHpCost(state?.char?.special?.["体魄"] ?? 0);
    const curHp = hpCurOf(state?.char);
    const max = Array.isArray(state?.char?.hp) ? state.char.hp[1] : (state?.char?.maxHp ?? 100);
    changes.char = { ...(state.char || {}), hp: [Math.max(1, curHp - cost), max] };
  }
  const facts = [
    `场景：${cur.cast?.district}喜事·${VARIANT_LABELS[kind] || ""}（${stage?.label || ""}阶段）`,
    `主角：${cur.cast?.protagonist || (cur.cast?.coupleNames || []).join("、")}`,
    `系统事实：玩家办成了「${riteId}」这件仪程。`,
    ...customsSeedFacts(packForCast(cur.cast), cur.cast?.kind),
  ].join("\n");
  return { changes, facts };
}

// ── 压轴·文解（还债实扣银/口才魅力说退，一次行动只解一场）──────────────

export function probeClimaxTalk(state, { id } = {}) {
  const cur = readCeremony(state.varTree, id);
  if (!cur || cur.status !== "running") return REFUSE(cur?.cast?.kind === "funeral" ? "白事不在办" : "喜事不在办");
  const climax = cur.cast?.climax;
  if (!climax) return REFUSE("这场喜事没有压轴冲突");
  if (climax.resolved) return REFUSE("压轴已经化解了");
  if (!playerAtVariant(state, cur.cast)) return REFUSE("人不在喜事现场，压轴轮不到你圆场");
  const block = climaxTalkBlock(state, climax);
  if (block) return REFUSE(block.reason);
  return PASS;
}

export function settleClimaxTalk(state, { id } = {}) {
  const probe = probeClimaxTalk(state, { id });
  if (!probe.pass) return { changes: {}, logs: probe.refuse ? [{ t: "sys", text: `  ${probe.refuse}` }] : [] };
  const cur = readCeremony(state.varTree, id);
  const kind = cur.cast?.kind;
  const climax = cur.cast.climax;
  const config = buildVariantConfig(kind, { id, district: cur.cast?.district || "" });
  const outcome = climaxTalkOutcome(climax);
  const changes = {
    time: (state.time || 0) + 1,
    varTree: (prev) => {
      const world = prev?.世界 || {};
      let out = prev;
      const latest = readCeremony(out, id);
      if (!latest || latest.status !== "running" || !latest.cast?.climax || latest.cast?.climax?.resolved) return prev;
      // 化解落账：climax.resolved + 礼数挽回（圆了场，主家脸上有光）
      const metered = applyCeremonyMeter(config, latest, "礼数", 10, { reason: "压轴化解" });
      const next = { ...metered, cast: { ...metered.cast, climax: { ...metered.cast.climax, resolved: true, resolve: "talk" } } };
      out = { ...out, 世界: { ...world, 盛事: { ...(world.盛事 || {}), [id]: next } } };
      // 还债型：对应人情账借银条结清（from=债主 to=玩家 kind=loan 未还条目）
      if (outcome.settleLoanFrom) {
        // 主审错账修：只结 climax 溯源那一笔（from+day 精确），同 NPC 别的债条不动。
        const ledger = readFavorLedger(out).map((e) =>
          (e.kind === "loan" && !e.settled && e.from === outcome.settleLoanFrom && e.to === PLAYER_ID
            && (climax.loanDay == null || e.day === climax.loanDay))
            ? { ...e, settled: true } : e);
        out = { ...out, 世界: { ...out.世界, 人情: ledger } };
      }
      return out;
    },
  };
  // 还债实扣银（单一 char 写入边界，不为负——probe 已闸银足）
  if (outcome.silver > 0) {
    changes.char = { ...(state.char || {}), money: Math.max(0, (state.char?.money ?? 0) - outcome.silver) };
  }
  const facts = [
    `场景：${cur.cast?.district}喜事·${VARIANT_LABELS[kind] || ""}`,
    `系统事实：玩家出面化解了压轴冲突（${climax.type === "debt" ? `照数还银${outcome.silver}两了结${climax.npc}的债` : climax.type === "assassin" ? `好言说退了寻仇的${climax.npc}` : `好言保住了礼金箱，${climax.label}没得手`}）。`,
    ...customsSeedFacts(packForCast(cur.cast), cur.cast?.kind),
  ].join("\n");
  return { changes, facts };
}

// ── 车轮战引擎实跑（武解与擂台共用，不另写战斗）────────────────────────
// 返回 { outcome, playerHpRatio, rounds }。敌队经 ensureNpcCombatData 真数据装配。
export function runFeastGauntlet(state, foes, seedNum) {
  const { char, inv, skills } = state;
  const combatBuff = resolveCombatBuff(char?.pendingCombatBuff);
  const player = buildPlayerUnit({
    playerChar: char, playerInv: inv || [], playerMoveset: char?.moveset || [],
    combatBuff, playerSkills: skills || [],
  });
  const enemyUnits = foes.map((npc, i) => buildEnemyUnit(ensureNpcCombatData(npc, { levelCap: npc.levelCap || 2 }), i));
  const g = createGauntlet({ allies: [player], enemies: enemyUnits, carryHp: true });
  const { state: fin } = autoRunGauntlet(g, { seed: seedNum >>> 0 });
  const ally = [...fin.allyField, ...fin.allyQueue].find((u) => u.id === "player");
  const ratio = ally ? Math.max(0, ally.hp[0] / ally.hp[1]) : 0;
  return { outcome: fin.outcome, playerHpRatio: ratio, rounds: fin.round };
}

// 打一场车轮战的真实耗时（时辰）：战果落地与比武招亲登台判门共用这一个数。
export const FEAST_BATTLE_HOURS = 2;

// 战果落地：按车轮战末态折算玩家真实气血（保底留 1），time+FEAST_BATTLE_HOURS（打一场真耗时）。
function battleChanges(state, ratio) {
  const max = Array.isArray(state?.char?.hp) ? state.char.hp[1] : (state?.char?.maxHp ?? 100);
  return {
    char: { ...(state.char || {}), hp: [Math.max(1, Math.round(max * ratio)), max] },
    time: (state.time || 0) + FEAST_BATTLE_HOURS,
  };
}

// 压轴敌队溯源：assassin 仇家本人+一名随行；heist 暗流两名真生成徒众。
export function climaxFoes(climax, { district, time } = {}) {
  if (climax?.type === "assassin") {
    return [
      { id: `climax_${climax.npc}`, name: climax.npc, levelCap: Math.min(5, (climax.tier || 1) + 2), hostile: true, faction: climax.faction },
      { id: `climax_hench_${climax.npc}`, name: `${climax.npc}的随行`, levelCap: 1, hostile: true },
    ];
  }
  if (climax?.type === "heist") {
    const group = OUTLAW_BY_ID[climax.group];
    const rng = createRng(hashOf(`heist|${climax.group}|${district}|${time}`)).random;
    const taken = new Set();
    const a = makeTransientOutlaw(group, { rng, district, time, taken });
    if (a) taken.add(a.name);
    const b = makeTransientOutlaw(group, { rng, district, time: time + 1, taken });
    return [a, b].filter(Boolean).map((o) => ({ ...o, hostile: true }));
  }
  return [];
}

// 伏击/黑钱额外敌队（probe/settle 同口径共用）：撤空设伏→宿敌潜入（排除已在敌队同名），
// 黑钱权重→在册暗流徒众。取不到来源不出。
function climaxExtras(state, id, cur, baseFoes) {
  const foes = [];
  const notes = [];
  const backend = organizerBackendOf(state.varTree, id);
  if (backend?.config?.安保 === "撤空设伏") {
    const ambusher = hongmenAmbushOf(state.varTree, { eventId: id, exclude: baseFoes.map((f) => f.name) });
    if (ambusher) { foes.push(ambusher); notes.push(`系统事实：安保撤空，宿敌${ambusher.name}潜入鸿门宴动手。`); }
  }
  const rw = cur.招商?.riskWeights || {};
  const darkFoes = darkStreamFoesOf(state.varTree, { district: cur.cast?.district, eventId: id, riskWeights: rw });
  if (darkFoes.length) { foes.push(...darkFoes); notes.push(`系统事实：黑钱进账招来了${darkFoes.map((f) => f.name).join("、")}劫账。`); }
  return { foes, notes };
}

export function probeClimaxFight(state, { id } = {}) {
  const cur = readCeremony(state.varTree, id);
  if (!cur || cur.status !== "running") return REFUSE(cur?.cast?.kind === "funeral" ? "白事不在办" : "喜事不在办");
  const climax = cur.cast?.climax;
  if (climax?.resolved) return REFUSE("压轴已经化解了");
  if (!playerAtVariant(state, cur.cast)) return REFUSE("人不在喜事现场，压轴轮不到你出手");
  if (!(hpCurOf(state?.char) > 1) || !state?.char?.moveset?.length) return REFUSE("须有可用招式和气血才能动手");
  const time0 = Math.floor(state.time || 0);
  const baseFoes = climax ? climaxFoes(climax, { district: cur.cast?.district, time: time0 }) : [];
  const extras = climaxExtras(state, id, cur, baseFoes);
  const extrasLive = extras.foes.length > 0 && !cur.cast?.ambush?.resolved;
  if (extras.foes.length > 0 && !extrasLive && !(climax && baseFoes.length)) return REFUSE("伏击已经化解了");
  // 基础压轴（刺/抢）之外：撤空设伏伏击手、黑钱暗流徒众也构成可打之敌——无压轴的场子一样遭伏击
  if (!baseFoes.length && !extrasLive) return REFUSE(climax ? "压轴对手不在场" : "这场喜事没有压轴冲突");
  return PASS;
}

export function settleClimaxFight(state, { id } = {}) {
  const probe = probeClimaxFight(state, { id });
  if (!probe.pass) return { changes: {}, logs: probe.refuse ? [{ t: "sys", text: `  ${probe.refuse}` }] : [] };
  const cur = readCeremony(state.varTree, id);
  const kind = cur.cast?.kind;
  const climax = cur.cast.climax;
  const time = Math.floor(state.time || 0);
  const foes = [...climaxFoes(climax, { district: cur.cast?.district, time })];
  // 鸿门宴：安保撤空设伏 → 宿敌仇家潜入动手（取不到仇家不出）；黑钱 → 暗流徒众劫账（在册才出）。
  const extras = climaxExtras(state, id, cur, foes);
  const extrasLive = extras.foes.length > 0 && !cur.cast?.ambush?.resolved;
  if (extrasLive) foes.push(...extras.foes);
  const ambushNotes = extrasLive ? extras.notes : [];
  const seedNum = hashOf(`climaxfight|${id}|${time}`);
  const { outcome, playerHpRatio, rounds } = runFeastGauntlet(state, foes, seedNum);
  const win = outcome === "win";
  const config = buildVariantConfig(kind, { id, district: cur.cast?.district || "" });
  const changes = { ...battleChanges(state, playerHpRatio) };
  if (win) {
    changes.varTree = (prev) => {
      const world = prev?.世界 || {};
      const latest = readCeremony(prev, id);
      if (!latest || latest.status !== "running") return prev;
      const hasClimax = !!latest.cast?.climax && !latest.cast.climax.resolved;
      if (!hasClimax && !extrasLive) return prev;
      const metered = applyCeremonyMeter(config, latest, "礼数", 6, { reason: "压轴武解" });
      const cast = { ...metered.cast };
      if (hasClimax) cast.climax = { ...cast.climax, resolved: true, resolve: "fight" };
      if (extrasLive) cast.ambush = { resolved: true, resolve: "fight", day: Math.floor(Number(state?.time || 0) / 24) };
      const next = { ...metered, cast };
      return { ...prev, 世界: { ...world, 盛事: { ...(world.盛事 || {}), [id]: next } } };
    };
  }
  const facts = [
    `场景：${cur.cast?.district}喜事·${VARIANT_LABELS[kind] || ""}`,
    ...ambushNotes,
    `系统事实：玩家与${foes.map((f) => f.name).join("、")}动了手，车轮战${rounds}回合${win ? "打赢了，压轴冲突当场化解" : "没打过，压轴还在那里摆着"}，气血照实损耗。`,
    ...customsSeedFacts(packForCast(cur.cast), cur.cast?.kind),
  ].join("\n");
  return { changes, facts };
}

// ── 比武招亲擂台（接 gauntlet 2v2 车轮战，赢才落 cast.gauntletWon）──────
// 挑战者溯源：该场 cast.guests 里的真实男宾客前 4 名分两队上（真名真姓在场人物）。
export function biwuChallengers(cur) {
  return (cur.cast?.guests || []).slice(0, 4).map((name, i) => ({
    id: `biwu_${cur.cast?.district}_${name}`, name, levelCap: 2 + (i % 2), hostile: false,
  }));
}

export function probeBiwuChallenge(state, { id } = {}) {
  const cur = readCeremony(state.varTree, id);
  if (!cur || cur.status !== "running") return REFUSE(cur?.cast?.kind === "funeral" ? "白事不在办" : "喜事不在办");
  if (cur.cast?.kind !== "biwu") return REFUSE("这场喜事没有擂台");
  if (!playerAtVariant(state, cur.cast)) return REFUSE("人不在擂台现场");
  if (cur.cast?.gauntletWon) return REFUSE("擂台魁首已出");
  const config = buildVariantConfig("biwu", { id, district: cur.cast?.district || "" });
  const stage = currentStage(config, cur);
  if (stage?.id !== "wu") return REFUSE("眼下还没到比武阶段");
  // 车轮战要打 FEAST_BATTLE_HOURS；比武段余时不多于此，打完就过了段界，赢了也来不及办「擂台」仪程、
  // 反被按未办仪程扣礼数——余时不够直接不让登台（Review 修）。
  const stageLeft = cur.clock.stageStartHour + stage.hours - Math.floor(Number(cur.clock.hour) || 0);
  if (stageLeft <= FEAST_BATTLE_HOURS) {
    return REFUSE(`比武段只剩 ${Math.max(0, stageLeft)} 个时辰，车轮战要打 ${FEAST_BATTLE_HOURS} 个时辰——打完已过擂台时辰`);
  }
  if (!(hpCurOf(state?.char) > 1) || !state?.char?.moveset?.length) return REFUSE("须有可用招式和气血才能登台");
  if (biwuChallengers(cur).length < 2) return REFUSE("擂台上没有挑战者");
  return PASS;
}

export function settleBiwuChallenge(state, { id } = {}) {
  const probe = probeBiwuChallenge(state, { id });
  if (!probe.pass) return { changes: {}, logs: probe.refuse ? [{ t: "sys", text: `  ${probe.refuse}` }] : [] };
  const cur = readCeremony(state.varTree, id);
  const time = Math.floor(state.time || 0);
  const foes = biwuChallengers(cur);
  const seedNum = hashOf(`biwu|${id}|${time}`);
  const { outcome, playerHpRatio, rounds } = runFeastGauntlet(state, foes, seedNum);
  const win = outcome === "win";
  const changes = { ...battleChanges(state, playerHpRatio) };
  if (win) {
    changes.varTree = (prev) => {
      const world = prev?.世界 || {};
      const latest = readCeremony(prev, id);
      if (!latest || latest.status !== "running" || latest.cast?.gauntletWon) return prev;
      const next = { ...latest, cast: { ...latest.cast, gauntletWon: true } };
      return { ...prev, 世界: { ...world, 盛事: { ...(world.盛事 || {}), [id]: next } } };
    };
  }
  const facts = [
    `场景：${cur.cast?.district}喜事·比武招亲`,
    `系统事实：玩家登台与${foes.map((f) => f.name).join("、")}车轮战${rounds}回合，${win ? "连胜夺魁，擂主之名落定" : "败下阵来，擂台魁首未定"}，气血照实损耗。`,
    ...customsSeedFacts(packForCast(cur.cast), cur.cast?.kind),
  ].join("\n");
  return { changes, facts };
}

// ── 事实查询 ─────────────────────────────────────────────────────────
export function variantAtPlayerDistrict(state) {
  const all = state.varTree?.世界?.盛事 || {};
  for (const [id, c] of Object.entries(all)) {
    if (c?.status === "running" && c.cast?.kind && c.cast.district === state.room?.name) return id;
  }
  return null;
}

export { climaxDemandSilver };

// ── FEAST-4 组织者后台：礼账台设定（真实到场+耗时辰+垫付真扣）与招商结算 ────────
// 后台只由玩家本人主动设定——无任何世界规则代配；银两守恒不为负，账目全落 ai:false 盛事账。
import {
  validateOrganizerConfig, organizerCostOf, settleBudget, organizerBackendOf, hostGrantOf, ORGANIZER_SETUP_HOURS,
} from "../../domain/rules/dungeon/organizerBackend.js";
import { rollBuyers } from "../../domain/rules/dungeon/rollBuyers.js";
import { hongmenAmbushOf, darkStreamFoesOf } from "../../domain/rules/dungeon/feastClimax.js";
import { getResidentNpcs } from "../../domain/data/npc/residentNpcs.js";
import { npcWealthTier } from "../../domain/rules/dungeon/rollBuyers.js";

// 认购人选的真实名册（结算与切片 2 认购簿预演同一口径）
export const ceremonyResidents = (district) => (getResidentNpcs(district) || []).filter((n) => n && n.name);

// 盛事到散席还剩几个时辰：以仪程钟为准——当前段起点 + 本段及其后各段时长 − 仪程钟当前时辰。
export function ceremonyHoursLeft(cur) {
  const args = { id: cur?.id, district: cur?.cast?.district || "" };
  const kind = cur?.cast?.kind;
  const config = kind ? configOfKind(kind, args) : buildWeddingConfig(args);
  if (!config || !cur?.clock) return Infinity;
  const end = cur.clock.stageStartHour + config.floors.slice(cur.clock.stageIndex).reduce((acc, f) => acc + (f.hours || 0), 0);
  return Math.max(0, end - Math.floor(Number(cur.clock.hour) || 0));
}

export function probeOrganizerSetup(state, { id, config } = {}) {
  const cur = readCeremony(state.varTree, id);
  if (!cur || cur.status !== "running") return REFUSE("盛事不在办");
  if (!playerAtVariant(state, cur.cast)) return REFUSE("人不在现场，够不着礼账台");
  if (organizerBackendOf(state.varTree, id)?.configured) return REFUSE("后台已经定过了——一言既出，驷马难追");
  // 定后台耗 ORGANIZER_SETUP_HOURS：余时不够就会在定章程期间散席，垫付再无招商唱账可结（切片 2 Review 修）
  const left = ceremonyHoursLeft(cur);
  if (left <= ORGANIZER_SETUP_HOURS) return REFUSE(`盛事只剩 ${left} 个时辰，定后台要耗 ${ORGANIZER_SETUP_HOURS} 个时辰——定完已散席，垫付无从结算`);
  const errors = validateOrganizerConfig(config);
  if (errors.length) return REFUSE(`配置不合：${errors[0]}`);
  const advance = config.预算?.垫付 || 0;
  if ((state.char?.money ?? 0) < advance) return REFUSE("垫付银两不够——腰包掏不出这个数");
  return PASS;
}

export function settleOrganizerSetup(state, { id, config } = {}) {
  const probe = probeOrganizerSetup(state, { id, config });
  if (!probe.pass) return { changes: {}, logs: probe.refuse ? [{ t: "sys", text: `  ${probe.refuse}` }] : [] };
  const cur = readCeremony(state.varTree, id);
  const advance = config.预算?.垫付 || 0;
  const cost = organizerCostOf(config);
  // 主家拨银确定性推导：主家 NPC 财力档×规格档查表（取不到主家按寻常档），
  // 玩家配置里的拨银字段校验层已拒收——绝无自填刷钱路径。
  const hostNpc = ceremonyResidents(cur.cast?.district).find((n) => n.name === cur.cast?.protagonist);
  const grant = hostGrantOf(npcWealthTier(hostNpc || {}), config.规格);
  const backend = {
    configured: true, config: JSON.parse(JSON.stringify(config)),
    hostGrant: grant, cost, day: Math.floor(Number(state?.time || 0) / 24),
  };
  const changes = {
    ...ceremonyChange(id, (latest) => (latest ? { ...latest, 后台: backend } : latest)),
    time: (state.time || 0) + ORGANIZER_SETUP_HOURS,
  };
  if (advance > 0) {
    changes.char = { ...(state.char || {}), money: (state.char?.money ?? 0) - advance };
  }
  const facts = [
    `场景：${cur.cast?.district}盛事·礼账台`,
    `系统事实：玩家定下组织者后台——规格${config.规格}、席面${config.席面}、安保${config.安保}，硬开支${cost}两，垫付${advance}两已扣，耗时${ORGANIZER_SETUP_HOURS}时辰。`,
    config.安保 === "撤空设伏" ? "系统事实：安保被故意撤空——这是一场鸿门宴。" : "",
  ].filter(Boolean).join("\n");
  return { changes, facts };
}

// 开场前一日确定性招商：rollBuyers 全量认购+暗流权衡，总账落 ai:false。
export function probeOrganizerVendors(state, { id } = {}) {
  const cur = readCeremony(state.varTree, id);
  if (!cur || cur.status !== "running") return REFUSE("盛事不在办");
  if (!playerAtVariant(state, cur.cast)) return REFUSE("人不在现场");
  if (!organizerBackendOf(state.varTree, id)?.configured) return REFUSE("后台未定，招商无从谈起");
  if (cur.招商?.settled) return REFUSE("招商已结算过——认购清单一出不再反悔");
  return PASS;
}

export function settleOrganizerVendors(state, { id } = {}) {
  const probe = probeOrganizerVendors(state, { id });
  if (!probe.pass) return { changes: {}, logs: probe.refuse ? [{ t: "sys", text: `  ${probe.refuse}` }] : [] };
  const cur = readCeremony(state.varTree, id);
  const backend = organizerBackendOf(state.varTree, id);
  const district = cur.cast?.district || "";
  const day = Math.floor(Number(state?.time || 0) / 24);
  const offers = backend.config?.招商外售 || [];
  const result = rollBuyers({
    eventId: id, day, district, offers,
    config: backend.config, residents: ceremonyResidents(district), state,
  });
  // 认购进账归预算池；暗流风险权重落账（压轴生成时 feastClimax 读取）。
  const budget = settleBudget({
    allocated: (backend.hostGrant || 0) + (backend.config?.预算?.垫付 || 0),
    spent: (backend.cost || 0) + (backend.spent || 0), revenue: result.revenue,
  });
  const vendoring = {
    settled: true, day, buyers: result.buyers, revenue: result.revenue,
    darkMoney: result.darkMoney, riskWeights: result.riskWeights, budget,
    entries: result.ledgerEntries,
  };
  // 结余/超支确定性回账：net>0 玩家（组织者）收进账结余，net<0 超支自掏腰包，
  // Math.max(0) 银两不为负；settled 幂等闸保证同一盛事只结一次。
  const moneyNow = state.char?.money ?? 0;
  const changes = {
    ...ceremonyChange(id, (latest) => (latest ? { ...latest, 招商: vendoring } : latest)),
    char: { ...(state.char || {}), money: Math.max(0, moneyNow + budget.net) },
  };
  const darkNote = result.darkMoney > 0 ? `；其中暗流黑钱${result.darkMoney}两，劫账/下毒/火并风险如实入账` : "";
  const facts = [
    `场景：${district}盛事·礼账台`,
    `系统事实：招商外售确定性结算——认购${result.buyers.length}笔共${result.revenue}两进账${darkNote}；预算净额${budget.net}两（${budget.overrun ? `超支${budget.overrun}两自掏腰包` : `结余${budget.surplus}两`}）已落到玩家腰包。`,
    "请写礼账台认购唱账的场面，只叙事不改账。",
  ].join("\n");
  return { changes, facts };
}
