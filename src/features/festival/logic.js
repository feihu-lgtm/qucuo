// 跑马大会·玩法动作。全部返回 {changes, logs, settle?} 由 applyResult 落盘。
// 比武与子夜打斗不走这里——走任务 pendingQuestBranch + buildQuestFoe 的切磋链路，
// 打赢后 settleNpcDuel 自动推进任务发奖，与现有分支战一致。
import { culinaryArtsView } from "../../domain/rules/kitchen/kitchenMartial.js";
import { withPractice } from "../../domain/rules/combat/lifePractice.js";
import { add, applyWrite } from "../../domain/rules/state/applyWrite.js";
import { QUCUO_QUESTS } from "../../domain/data/quests/qucuoQuests.js";
import { forceAdvanceQuest } from "../quest/logic.js";
import {
  contestFlag,
  companionFlag,
  nightDoneFlag,
  FESTIVAL_CONTESTS,
  FESTIVAL_COMPANIONS,
  FESTIVAL_COMPANION_FAVOR,
  MIDNIGHT_FLAG,
  MIDNIGHT_EVENTS,
  PAOMA_VENUE,
  RACE_FIELD,
  PAOMA_COOK_JUDGES,
  WUBI_ENTRANTS,
  PAOMA_INTEL_ROOMS,
} from "../../domain/data/festival/festivalData.js";
import { BOOK_CONTESTS, HOUSE_EDGE, oddsTable, bookWinner, wagerPayout, nextIntel } from "../../domain/rules/festival/paomaBook.js";
import {
  HORSE_RACE_INJURY_MAX, RACE4_TACTICS, SHICAI_PACES, WRESTLE_MOVES, SONG_KINDS, DRINK_TACTICS, DISH_STYLES, WUBI_STANCES,
  isRace4Tactics, raceStartStamina, tripChance, RACE4_SCATTER_CHANCE, RACE4_SEGMENTS, RACE4_EXHAUSTED, resolveShicai, resolveWrestling, resolveDuige, resolveDrinking, resolveCookOff, cookArtsOf, resolveWubiBracket,
} from "../../domain/rules/festival/paomaEvents.js";
import {
  contestResult,
  resolveHorseRace,
  resolveArcheryRound,
  ARCHERY_MODES,
  isContestOpen,
  resolveBet,
  isNightTalkHour,
  isMidnightHour,
  pickMidnightEvent,
  isContestOver,
} from "../../domain/rules/festival/rules.js";
import { NIGHT_SCENE_PROMPTS } from "../../domain/data/festival/nightScenes.js";
import { getPaomaCycleInfo } from "../../domain/rules/festival/paomaSchedule.js";
import { slainNames, recordLethalOutcome } from "../../domain/rules/combat/lethal.js";
// U10 转口：UI 不直引 domain/rules（层红线的棘轮只减不增）。
export { INN_FEED_COST, INN_BATH_COST, INN_FEED_ITEM, innEventFlag, horseFedFlag } from "../../domain/rules/festival/paomaInn.js";
export { getPaomaCycleInfo } from "../../domain/rules/festival/paomaSchedule.js";
import { seededRand } from "../../utils/seededRandom.js";
import {
  HORSE_SOURCES, STABLE_ROOMS, readStable, expireLoans, activeHorse, buyHorse, tameWildHorse, borrowHorse,
  grantPrizeHorse, setActiveHorse, feedHorse, restHorse, recordTrip, spookCheck, mountRaceBonus,
} from "../../domain/rules/festival/horseStable.js";
import { questPropNeededByProgress } from "../../domain/rules/quests/legworkGate.js";
import { fieldStates, seasonOf, seasonStandings, LEAGUE_EDITIONS, PLAYER_KEY } from "../../domain/rules/festival/paomaLeague.js";
import { buildingLens } from "../../domain/rules/livingWorld/buildingLens.js";
import { festivalBetCap, festivalOddsMult } from "../../domain/rules/livingWorld/buildingRules/festival.js";
import { buildDefaultRegistry } from "../../domain/data/livingWorld/index.js";

const FESTIVAL_LENS_REGISTRY = buildDefaultRegistry();

// 月度相位门禁（设计稿 1.1）：只在正日（active）开闸——赛事/下注/同游/夜话/子夜都一样。
// 不满足返回系统提示文案；满足返回 null。idle 报整天数，prep 点明筹备周。
export function paomaPhaseRefuse(state) {
  const info = getPaomaCycleInfo(state?.time);
  if (info.phase === "active") return null;
  return info.phase === "prep"
    ? `跑马大会还有 ${info.daysLeft} 天开场——眼下正是筹备周，台上还没开张。`
    : `跑马大会还有 ${info.daysLeft} 天，眼下会场还没支起来。`;
}

const noOp = () => ({ logs: [] });
const err = (text) => ({ logs: [{ t: "err", text: `  ${text}` }] });

// forceAdvanceQuest 的 changes 全是函数式更新；与本特性自己的 changes 逐键合并。
export function mergeChange(changes, key, update) {
  const prev = changes[key];
  changes[key] = prev === undefined
    ? update
    : (value) => (typeof update === "function" ? update(typeof prev === "function" ? prev(value) : prev) : update);
}

function mergeChanges(changes, more) {
  for (const [key, update] of Object.entries(more || {})) mergeChange(changes, key, update);
}

// 好感度变更：走 applyWrite 拿 0-100 截断与最终值，写进 varTree 更新函数。

// —— npcId 名册解析（U9 Review）：按 ID 锁定人物，重名（梅朵三处）不错账 ——
import { resolveNpcById } from "../../domain/rules/npc/resolveNpcById.js";
import { intimacyGate } from "../../domain/rules/npc/intimacy.js";

export const resolveFestivalNpc = resolveNpcById;

function favorChange(state, changes, name, delta) {
  const patched = applyWrite({ ...state, varTree: state.varTree }, add(["角色", name, "好感度"], delta));
  const finalValue = patched.finalValue;
  mergeChange(changes, "varTree", (prev) =>
    applyWrite({ ...state, varTree: prev }, add(["角色", name, "好感度"], delta)).state.varTree);
  return finalValue;
}

// 按 npcId 读写好感：解析名册规范名后走 favorChange——重名人物各归各账。
export function favorChangeByNpcId(state, changes, npcId, delta) {
  const hit = resolveFestivalNpc(npcId);
  if (!hit) return null;
  return { finalValue: favorChange(state, changes, hit.name, delta), canonName: hit.name, npc: hit.npc };
}

function favorOf(state, name) {
  return Number(state.varTree?.角色?.[name]?.好感度) || 0;
}

const dayOf = (state, dayIdx) => (dayIdx ?? Math.floor((state.time || 0) / 24));
const hourOf = (state) => (state.time || 0) % 24;

// —— 赛事参赛（跑马/射箭，比分线制；比武走 combat 不在这） ——
// —— 参赛（#752 U9 叙事先行重构）：probe 纯探闸、settle 纯落账，facts 只作 AI 提示词。
// 落账顺序倒置：先 AI 写比赛经过（segments 结构化数据进提示词）→ 成功才按最新状态
// 重裁落账；AI 失败/空正文不写参赛 flag、不推进任务、不发奖（narrateFestivalBeat 编排）。
export function probeEnterContest(state, contestId, dayIdx, { tactics } = {}) {
  const contest = FESTIVAL_CONTESTS[contestId];
  if (!contest || !contest.statLine) return { pass: false, refuse: "这项赛事今年没开。" };
  const refuse = paomaPhaseRefuse(state);
  if (refuse) return { pass: false, refuse };
  const venueRefuse = paomaVenueRefuse(state, contest.title);
  if (venueRefuse) return { pass: false, refuse: venueRefuse };
  const day = dayOf(state, dayIdx);
  const flag = contestFlag(contestId, "enter", day);
  if ((state.flags || []).includes(flag)) return { pass: false, refuse: `今日${contest.title}已比过，明日再来。` };
  if ((state.flags || []).includes(contestFlag(contestId, "bet", day))) return { pass: false, refuse: `今日已押了${contest.title}的注，按赛规不得再下场。` };
  if ((state.flags || []).includes(contestFlag(contestId, "bank", day))) return { pass: false, refuse: `今日你坐了${contest.title}的庄，按赛规不得下场。` };
  if (!isContestOpen(contest, hourOf(state))) return { pass: false, refuse: `${contest.title}未开场，候着时辰再来。` };
  // PAOMA-3：马背赛事（拾彩、四段跑马）只认马厩里真实的出赛马，伤病过重不得上场。
  if (contest.needsHorse || (contestId === "saima" && isRace4Tactics(tactics))) {
    const horse = activeHorse(readStable(state.varTree), state.time || 0);
    if (!horse) return { pass: false, refuse: `${contest.title}得骑自家马厩里的马上场——眼下没有出赛的马。` };
    if (horse.伤病 > HORSE_RACE_INJURY_MAX) return { pass: false, refuse: `${horse.label}伤病未愈，上不了${contest.title}。` };
  }
  return { pass: true, day, flag, contest };
}

// PAOMA-3：参赛须本人在后山平台·跑马场。
export function paomaVenueRefuse(state, title) {
  if (state?.room?.name === PAOMA_VENUE.district && state?.innerRoomName === PAOMA_VENUE.room) return null;
  return `${title}在${PAOMA_VENUE.district}·${PAOMA_VENUE.room}比，得本人到场。`;
}

// 四段跑马的结算入参（judgeContest 与切片 5 策略板预估共用一处装配，口径一致）。
export function race4Inputs(state) {
  const { monthIndex } = getPaomaCycleInfo(state.time);
  const horse = activeHorse(readStable(state.varTree), state.time || 0);
  return {
    monthIndex, horse, mountBonus: mountRaceBonus(horse), field: raceFieldOf(state, monthIndex),
    meiduoPrepDone: (state.flags || []).includes("paoma_prep_meiduo_done"),
    horseFed: (state.flags || []).includes(`paoma_horse_fed_${monthIndex}`),
  };
}

// 切片 5 策略板预估（只算不写）：同一入参、同一结算函数；随机序列固定在「无意外」一端
// （不撒瓦、不被绊），于是逐段的成功率阈值与体力走向就是按所选策略的确定值。
// 意外另列：河滩不护马的撒瓦几率、对抗段被同场骑手使绊子的几率。
export function previewRace4(state, tactics) {
  if (!isRace4Tactics(tactics)) return null;
  const inp = race4Inputs(state);
  const special = state.char?.special;
  const r = resolveHorseRace({
    special, tactics, horse: inp.horse, mountBonus: inp.mountBonus, field: inp.field, seedKey: inp.monthIndex,
    meiduoPrepDone: inp.meiduoPrepDone, horseFed: inp.horseFed, rng: () => 0.999,
  });
  const trippers = inp.field.filter((f) => f.dirty).map((f) => f.name);
  const trip = tripChance(special, inp.horse);
  // 条件告警（Review 修）：前序对抗段若真被使绊子（体力 -10），后段会不会因此跌破冲刺门槛 / 体力见底。
  // 做法：同一结算函数重跑一遍，只在第 i 段的「被绊」随机落点上放行（每段固定抽 okRoll/hazardRoll/tripRoll 三次）。
  const base = { special, tactics, horse: inp.horse, mountBonus: inp.mountBonus, field: inp.field, seedKey: inp.monthIndex,
    meiduoPrepDone: inp.meiduoPrepDone, horseFed: inp.horseFed };
  const tripWarnings = RACE4_SEGMENTS.map(() => []);
  if (trippers.length) {
    tactics.forEach((tacticId, i) => {
      if (!RACE4_TACTICS[tacticId].contact) return;
      let call = 0;
      const tripped = resolveHorseRace({ ...base, rng: () => (call++ === i * 3 + 2 ? 0 : 0.999) });
      const last = tripped.segments.length - 1;
      tripped.segments.forEach((seg, j) => {
        // 吃绊当段（j === i）也要判：体力当场 -10 可能就此跌破力竭线，影响下一段（Review 修）
        if (j < i) return;
        const was = r.segments[j];
        if (seg.forcedFail && !was.forcedFail) tripWarnings[j].push({ from: RACE4_SEGMENTS[i], chance: trip, kind: "sprintFail" });
        // 力竭只影响「下一段」判定：末段跑完即到终点，不报（Review 修）
        else if (j < last && seg.stamina < RACE4_EXHAUSTED && was.stamina >= RACE4_EXHAUSTED) tripWarnings[j].push({ from: RACE4_SEGMENTS[i], chance: trip, kind: "exhausted" });
      });
    });
  }
  return {
    horse: horseBrief(inp.horse, inp.mountBonus, !!r.spook),
    startStamina: raceStartStamina(inp.horse),
    horseFed: inp.horseFed, meiduoPrepDone: inp.meiduoPrepDone,
    field: inp.field.map((f) => f.name), trippers, spook: r.spook ? r.spook.rider : null,
    championScore: FESTIVAL_CONTESTS.saima?.champion?.score ?? 100,
    segments: r.segments.map((seg, i) => ({
      name: RACE4_SEGMENTS[i], tactic: seg.tactic, rate: seg.forcedFail ? 0 : seg.rate, forcedFail: seg.forcedFail,
      staminaAfter: seg.stamina,
      scatterRisk: RACE4_SEGMENTS[i] === "河滩" && !RACE4_TACTICS[seg.tactic].guard ? RACE4_SCATTER_CHANCE : 0,
      tripRisk: RACE4_TACTICS[seg.tactic].contact && trippers.length ? trip : 0,
      tripWarnings: tripWarnings[i],
    })),
    estimate: "无绊估算",
  };
}

const horseBrief = (horse, bonus = 0, spooked = false) =>
  (horse ? { id: horse.id, label: horse.label, bonus, spooked } : null);

// 结构化裁决事实：赛马走三段（种子化重裁稳定）；其余赛事单滚。tactics 由 UI 三段策略选择传入。
export function judgeContest(state, contestId, { tactics, mode, choices } = {}) {
  const contest = FESTIVAL_CONTESTS[contestId];
  const special = state.char?.special;
  const monthIndex = getPaomaCycleInfo(state.time).monthIndex;
  const seed = (tag) => seededRand(0, `paoma${tag}|${monthIndex}`);
  const picks = Array.isArray(choices) ? choices : [];
  const championScore = contest?.champion?.score ?? 100;
  if (contestId === "saima" && isRace4Tactics(tactics)) {
    // PAOMA-3 四段跑马：同场 7 骑真实人物，使绊子落 trips 由 settle 记进马厩仇账。
    const { horse, mountBonus: bonus, field, meiduoPrepDone, horseFed } = race4Inputs(state);
    const r = resolveHorseRace({
      special, tactics, horse, mountBonus: bonus, field, seedKey: monthIndex, meiduoPrepDone, horseFed,
      rng: seed("Race4"),
    });
    return {
      score: r.finalScore, win: r.won, mode: "four", segments: r.segments, trips: r.trips, spook: r.spook,
      tactics: [...tactics], mount: horseBrief(horse, bonus, !!r.spook), field: field.map((f) => f.name),
    };
  }
  if (contestId === "shicai") {
    const horse = activeHorse(readStable(state.varTree), state.time || 0);
    const r = resolveShicai({ special, horse, paces: picks, championScore, rng: seed("Shicai") });
    return { score: r.finalScore, win: r.won, segments: null, passes: r.passes, mount: horseBrief(horse) };
  }
  if (contestId === "shuaijiao") {
    const r = resolveWrestling({ special, moves: picks, rng: seed("Wrestle") });
    return { score: r.finalScore, win: r.won, segments: null, bouts: r.bouts };
  }
  if (contestId === "duige") {
    const r = resolveDuige({ special, songs: picks, rng: seed("Duige") });
    return { score: r.finalScore, win: r.won, segments: null, songRounds: r.rounds };
  }
  if (contestId === "doujiu") {
    const r = resolveDrinking({ special, tactics: picks, rng: seed("Doujiu") });
    return { score: r.finalScore, win: r.won, segments: null, drinkRounds: r.rounds };
  }
  if (contestId === "douchu") {
    const r = resolveCookOff({
      // PR D4：有十八功时厨艺按十八功折算
      arts: state.char?.martialDims?.version === 2 ? culinaryArtsView(state) : cookArtsOf(state.varTree, special),
      styles: picks, judges: PAOMA_COOK_JUDGES, championScore, rng: seed("Douchu"),
    });
    return { score: r.finalScore, win: r.won, segments: null, courses: r.courses, variety: r.variety };
  }
  if (contestId === "shejian") {
    // 射箭三箭风向（设计稿 3.2）：种子化重裁稳定——预裁与落账同一份成绩不重摇。
    const r = resolveArcheryRound({
      special: state.char?.special,
      mode: ARCHERY_MODES[mode] ? mode : "read",
      rng: seededRand(0, `paomaArchery|${getPaomaCycleInfo(state.time).monthIndex}`),
    });
    return { score: r.finalScore, win: r.won, segments: null, arrows: r.arrows, mode: r.mode };
  }
  if (contestId === "saima") {
    // PAOMA-2：出赛坐骑加成 ±15；坐骑记恨魁首骑手时种子化判惊马。
    const horse = activeHorse(readStable(state.varTree), state.time || 0);
    const spook = spookCheck(horse, contest.champion?.name, getPaomaCycleInfo(state.time).monthIndex);
    const bonus = mountRaceBonus(horse);
    const r = resolveHorseRace({
      special: state.char?.special,
      tactics,
      mountBonus: bonus + spook.delta,
      meiduoPrepDone: (state.flags || []).includes("paoma_prep_meiduo_done"),
      // 只认本届（Review #1）：跨届喂过不算——往届旗是别的 monthIndex。
      horseFed: (state.flags || []).includes(`paoma_horse_fed_${getPaomaCycleInfo(state.time).monthIndex}`),
      rng: seededRand(0, `paomaRace|${getPaomaCycleInfo(state.time).monthIndex}`),
    });
    const mount = horse ? { id: horse.id, label: horse.label, bonus, spooked: spook.spooked } : null;
    return { score: r.finalScore, win: r.won, segments: r.segments, tactics: tactics || ["steady", "inner", "sprint"], mount };
  }
  const { score, win } = contestResult(state.char, contest);
  return { score, win, segments: null };
}

// 落账（重裁同源）：flags/任务推进/赏金。3.4 奖励口径——首次夺魁只发 onReach（任务内），
// 以后各届夺魁只发 purse 银两，两者不叠加、不双发。
// PR D1：赛马练轻功 +1、腿法 +0.5；射箭练眼功 +1、暗器投掷 +0.5（比武走战斗收尾练功）
const CONTEST_PRACTICE = { saima: "赛马", shejian: "射箭" };
export function settleEnterContest(state, contestId, opts = {}) {
  const res = settleEnterContestRaw(state, contestId, opts);
  return CONTEST_PRACTICE[contestId] ? withPractice(res, state, CONTEST_PRACTICE[contestId]) : res;
}

function settleEnterContestRaw(state, contestId, { tactics, mode, choices, dayIdx, judged: judgedOverride } = {}) {
  const probe = probeEnterContest(state, contestId, dayIdx, { tactics });
  if (!probe.pass) return { changes: {}, logs: probe.refuse ? [{ t: "err", text: `  ${probe.refuse}` }] : [] };
  const { contest, day, flag } = probe;
  // 重裁只重验闸、不重摇骰：adjudicate 阶段裁定的成绩/胜负原样落账，
  // 否则非种子项目（射箭）预裁与落账各摇一次，正文报赢账上记输（Review 实证）。
  const judged = judgedOverride || judgeContest(state, contestId, { tactics, mode, choices });
  const { score, win } = judged;
  const flags = state.flags || [];
  const changes = { flags: [...flags, flag], time: (state.time || 0) + 1 };
  const logs = [{
    t: "sys",
    text: `  【跑马大会·${contest.title}】你拿了 ${score} 分，魁首${contest.champion?.name || "擂主"} ${contest.champion?.score ?? "—"} 分${win ? "——夺魁！" : "。"}`,
  }];
  const { monthIndex } = getPaomaCycleInfo(state.time);
  mergeChange(changes, "varTree", recordWrite(monthIndex, contestId, { day, score, win }));
  // PAOMA-3：四段跑马被使绊子——经 recordTrip 记进马厩仇账（伤病 +1、心情 −10、记仇封顶 3）。
  if (judged.mount && judged.trips?.length) {
    for (const trip of judged.trips) {
      mergeChange(changes, "varTree", stableWrite(state.time, (st) => recordTrip(st, judged.mount.id, trip.rider)));
      logs.push({ t: "sys", text: `  【马厩】${judged.mount.label}在${RACE_SEGMENT_NAME(trip.segment)}被${trip.rider}使绊子：伤病 +1，心情 −10，记下这笔仇。` });
    }
  }
  const facts = [contestFactsText(contest, contestId, judged, state), leagueFactLine(state)].filter(Boolean).join("\n");
  // 预制成品句（winSettle/loseSettle）已废——事实全部走 facts 提示词交 AI 写，不再直出玩家正文。
  if (!win) return { changes, logs, facts };
  if (contestId === "saima") {
    const prize = grantPrizeHorse(expireLoans(readStable(state.varTree), state.time || 0), { monthIndex });
    if (prize.ok) {
      mergeChange(changes, "varTree", stableWrite(state.time, (st) => grantPrizeHorse(st, { monthIndex })));
      logs.push({ t: "sys", text: `  【跑马大会·${contest.title}】彩头：一匹${prize.horse.label}牵进了你的马厩。` });
    }
  }
  // 首次夺魁：onReach 经任务链发（forceAdvanceQuest），不叠加 purse；
  // 任务已完成后各届再夺魁：只发 purse 银两。
  const quest = QUCUO_QUESTS.find((q) => q.id === `paoma_${contestId}`);
  const questDone = state.questProgress?.[`paoma_${contestId}`]?.status === "completed";
  if (quest && !questDone) {
    mergeChanges(changes, forceAdvanceQuest(state, quest, contest.questFlag, Date.now()).changes);
  } else if (contest.purse) {
    changes.char = { ...state.char, money: (state.char?.money || 0) + contest.purse };
    logs.push({ t: "sys", text: `  【跑马大会·${contest.title}】${quest ? "再夺魁首" : "夺魁"}，赏银 ${contest.purse} 两。` });
  }
  return { changes, logs, facts };
}

// 事实提示词：只作 AI 写正文的素材，绝不直接进玩家正文（统一律）。
function contestFactsText(contest, contestId, judged, state) {
  const lines = [
    `赛事：${contest.title}（跑马大会正日）`,
    `玩家成绩 ${judged.score} 分，魁首${contest.champion?.name || "擂主"} ${contest.champion?.score ?? "—"} 分，结果：${judged.win ? "夺魁" : "未夺魁"}`,
  ];
  if (judged.mount && judged.mode !== "four") lines.push(`坐骑：${judged.mount.label}，加成 ${judged.mount.bonus}${judged.mount.spooked ? `，见到${contest.champion?.name}记起旧仇发惊尥蹶子` : ""}`);
  const extra = paoma3FactLines(contest, judged);
  if (extra.length) return [...lines, ...extra].join("\n");
  if (judged.segments) {
    const names = { inner: "内道抢弯", steady: "稳扎稳打", sprint: "末段冲刺" };
    judged.segments.forEach((seg) => {
      lines.push(`第${seg.index + 1}段（${names[seg.tactic] || seg.tactic}）：${seg.ok ? "跑开了" : "被压住了"}（${seg.delta >= 0 ? "+" : ""}${seg.delta} 分）`);
    });
    if ((state.flags || []).includes("paoma_prep_meiduo_done")) lines.push("梅朵赛前带你认过弯道暗桩，首段心里有底。");
  }
  if (judged.arrows) {
    lines.push(`射法：${judged.mode === "power" ? "发力硬射" : "读风缓引"}`);
    judged.arrows.forEach((a) => {
      lines.push(`第${a.index + 1}箭：${a.wind}，${a.ring}（${a.arrowScore} 分）`);
    });
  }
  return lines.join("\n");
}

const RACE_SEGMENT_NAME = (i) => ["起跑", "河滩", "山弯", "冲刺"][i] || `第${i + 1}段`;
const signed = (n) => `${n >= 0 ? "+" : ""}${n}`;

// PAOMA-3 新赛事与四段跑马的事实行（只作 AI 素材，不进玩家正文）。
function paoma3FactLines(contest, judged) {
  const lines = [];
  if (judged.mode === "four") {
    if (judged.mount) lines.push(`坐骑：${judged.mount.label}，加成 ${judged.mount.bonus}`);
    const present = RACE_FIELD.filter((r) => !judged.field || judged.field.includes(r.name));
    lines.push(`同场骑手：${present.map((r) => `${r.name}（${r.style}）`).join("、")}`);
    const absent = RACE_FIELD.filter((r) => !present.includes(r));
    if (absent.length) lines.push(`伤退未到：${absent.map((r) => r.name).join("、")}`);
    if (judged.spook) lines.push(`起跑前坐骑认出记恨的${judged.spook.rider}，发惊尥蹶子（${judged.spook.delta} 分）`);
    for (const seg of judged.segments) {
      const ev = seg.events.map((e) => (e.type === "使绊子" ? `${e.rider}使绊子` : e.type)).join("、");
      lines.push(`${seg.name}（${RACE4_TACTICS[seg.tactic].label}）：${seg.ok ? "得手" : seg.forcedFail ? "马力不济" : "受压"}，${signed(seg.delta)} 分，体力 ${seg.stamina}，位次第 ${seg.position}${ev ? `；${ev}` : ""}`);
    }
  }
  if (judged.passes) {
    if (judged.mount) lines.push(`坐骑：${judged.mount.label}`);
    judged.passes.forEach((p) => lines.push(`第${p.index + 1}趟（${SHICAI_PACES[p.pace].label}）：${p.ok ? `拾得彩绸 ${p.points} 分` : "失手空趟"}`));
  }
  if (judged.bouts) {
    judged.bouts.forEach((b) => lines.push(`第${b.index + 1}跤：你${WRESTLE_MOVES[b.move].label}，${contest.champion.name}${WRESTLE_MOVES[b.oppMove].label}，${b.won ? "摔倒对手" : "被摔倒"}`));
  }
  if (judged.songRounds) {
    judged.songRounds.forEach((r) => lines.push(`第${r.index + 1}轮：${contest.champion.name}起${SONG_KINDS[r.call].label}，你回${SONG_KINDS[r.song].label}，${r.won ? "对得上、满场叫好" : "接不住"}（歌词由你现写）`));
  }
  if (judged.drinkRounds) {
    judged.drinkRounds.forEach((r) => lines.push(`第${r.index + 1}轮：你${DRINK_TACTICS[r.tactic].label}${r.caught ? "，被识破" : ""}，${r.won ? "压过对手" : "落了下风"}，醉意 ${r.drunk}`));
  }
  if (judged.courses) {
    judged.courses.forEach((c) => lines.push(`第${c.index + 1}道（${DISH_STYLES[c.style].label}）：${c.marks.map((m) => `${m.judge} ${m.mark}`).join("、")}，共 ${c.total}`));
    if (judged.variety) lines.push(`三道菜路各不相同，另加 ${judged.variety} 分`);
  }
  return lines;
}

// PAOMA-3 赛绩账本：varTree.世界.跑马赛绩[monthIndex][contestId]（ai:false，叙事写不到）。
export const readPaomaRecords = (varTree) => {
  const book = varTree?.世界?.跑马赛绩;
  return book && typeof book === "object" && !Array.isArray(book) ? book : {};
};

// PAOMA-4a：四段跑马同场只留本届未伤退的骑手（对手状态由联赛推导）。
function raceFieldOf(state, monthIndex) {
  const states = fieldStates("saima", monthIndex, readPaomaRecords(state.varTree), slainNames(state.varTree));
  return RACE_FIELD.filter((r) => !states.find((st) => st.npcId === r.npcId)?.withdrawn);
}

// 赛前联赛积分（只作 AI 素材）：本季第几届、玩家积分名次、领跑者。
export function leagueFactLine(state) {
  const { monthIndex } = getPaomaCycleInfo(state.time);
  const season = seasonOf(monthIndex);
  const table = seasonStandings(season, readPaomaRecords(state.varTree), monthIndex - 1);
  const round = monthIndex - (season - 1) * LEAGUE_EDITIONS;
  const idx = table.findIndex((row) => row.key === PLAYER_KEY);
  const lead = table[0];
  const me = idx >= 0 ? `你 ${table[idx].points} 分，第 ${idx + 1} 名` : "你本季尚无积分";
  return `联赛：第 ${season} 季第 ${round}/${LEAGUE_EDITIONS} 届，赛前${me}${lead ? `；领跑 ${lead.name} ${lead.points} 分` : ""}`;
}

// PAOMA-4a：比武决赛胜负补记赛绩（当届进了决赛且未记过才写；写函数内按最新账再验一次）。
export function recordWubiFinal(state, won) {
  const { monthIndex } = getPaomaCycleInfo(state.time);
  const pending = (book) => {
    const e = book?.[monthIndex]?.wubi;
    return e && typeof e === "object" && e.reachedFinal === true && e.finalWin == null ? e : null;
  };
  if (!pending(readPaomaRecords(state.varTree))) return { changes: {}, logs: [] };
  return {
    changes: {
      varTree: (prev) => {
        const entry = pending(readPaomaRecords(prev));
        return entry ? recordWrite(monthIndex, "wubi", { ...entry, finalWin: !!won })(prev) : prev;
      },
    },
    logs: [],
  };
}

function recordWrite(monthIndex, contestId, entry) {
  return (prev) => {
    const world = prev?.世界 || {};
    const book = readPaomaRecords(prev);
    return { ...prev, 世界: { ...world, 跑马赛绩: { ...book, [monthIndex]: { ...(book[monthIndex] || {}), [contestId]: entry } } } };
  };
}

// —— PAOMA-3 八人淘汰比武：八进四、半决按签表确定性裁，伤势（扣气血）带进下一轮；
// 进了决赛才上擂台对骑技教头（沿用原 pendingQuestBranch 切磋链路），落败当场止步。
export function settleWubiBracket(state, { stances } = {}) {
  const contest = FESTIVAL_CONTESTS.wubi;
  const phase = getPaomaCycleInfo(state.time);
  if (phase.phase !== "active") return err(`跑马大会还有 ${phase.daysLeft} 天，擂台还没支起来。`);
  const venueRefuse = paomaVenueRefuse(state, contest.title);
  if (venueRefuse) return err(venueRefuse);
  if (!isContestOpen(contest, hourOf(state))) return err("比武未开场，傍黑（十七至二十时）再来。");
  const day = dayOf(state);
  const flag = contestFlag("wubi", "enter", day);
  if ((state.flags || []).includes(flag)) return err("今日已上过擂，明日再来。");
  if ((state.flags || []).includes(contestFlag("wubi", "bet", day))) return err("今日已押了比武的注，按赛规不得再上擂。");
  const r = resolveWubiBracket({
    special: state.char?.special,
    stances: Array.isArray(stances) ? stances : [],
    entrants: WUBI_ENTRANTS,
    rng: seededRand(0, `paomaWubi|${phase.monthIndex}`),
  });
  const hp = state.char?.hp;
  // 伤势只扣不补：已倒地（≤0）的不被抬回 1，其余最多扣到 1。
  const curHp = Number(hp?.[0]) || 0;
  const nextHp = Array.isArray(hp) ? [Math.max(Math.min(curHp, 1), curHp - r.injury), hp[1]] : hp;
  const changes = {
    flags: [...(state.flags || []), flag],
    char: { ...state.char, hp: nextHp },
  };
  mergeChange(changes, "varTree", recordWrite(phase.monthIndex, "wubi", {
    day, reachedFinal: r.reachedFinal, injury: r.injury,
    rounds: r.rounds.map(({ stage, opponent, stance, won }) => ({ stage, opponent, stance, won })),
  }));
  const logs = [{ t: "cmd", text: "> ❢ 跑马大会·擂台夺彩：八人签" }];
  for (const round of r.rounds) {
    logs.push({ t: "sys", text: `  【比武·${round.stage}】对${round.opponent}（${WUBI_STANCES[round.stance].label}）：${round.won ? "胜" : "负"}` });
  }
  if (r.injury) logs.push({ t: "sys", text: `  【比武】带伤 ${r.injury}，气血 ${Array.isArray(hp) ? `${hp[0]} → ${nextHp[0]}` : "—"}。` });
  return { changes, logs, reachedFinal: r.reachedFinal, rounds: r.rounds, injury: r.injury };
}

// —— 围观下注：每场每天一注，当场开奖 ——
// PAOMA-4b：须在跑马场；同项下注与参赛双向互斥；新五项走动态盘口（赔率由本届参赛者
// 公开状态 + 已知情报现算，含 10% 抽水；赛果取联赛同届推导头名），旧三项沿用原注表。
// 结算经 narrateFestivalBeat 叙事先行：预裁 judgeBet 一次，AI 失败零银两变化。
const isBookContest = (contestId) => BOOK_CONTESTS.includes(contestId);
// 旧注表同口径：生死簿上已不在世者不收注、不开奖。
const aliveBettors = (state, contest) => {
  const gone = slainNames(state.varTree);
  return (contest.bettors || []).filter((b) => !gone.has(b.name));
};

export const readPaomaBook = (varTree) => {
  const book = varTree?.世界?.跑马盘口;
  return book && typeof book === "object" && !Array.isArray(book) ? book : {};
};

export function bookWrite(monthIndex, patch) {
  return (prev) => {
    const world = prev?.世界 || {};
    const book = readPaomaBook(prev);
    const ed = book[monthIndex] && typeof book[monthIndex] === "object" ? book[monthIndex] : {};
    return { ...prev, 世界: { ...world, 跑马盘口: { ...book, [monthIndex]: patch(ed) } } };
  };
}

export function knownIntel(varTree, monthIndex, contestId) {
  const list = readPaomaBook(varTree)[monthIndex]?.intel?.[contestId];
  return Array.isArray(list) ? list.filter((x) => typeof x === "string") : [];
}

export function rumorsOf(varTree, monthIndex, contestId) {
  const list = readPaomaBook(varTree)[monthIndex]?.rumors?.[contestId];
  return Array.isArray(list) ? list.filter((x) => typeof x === "string") : [];
}

export function liveOdds(state, contestId) {
  const { monthIndex } = getPaomaCycleInfo(state.time);
  return oddsTable(contestId, monthIndex, readPaomaRecords(state.varTree), knownIntel(state.varTree, monthIndex, contestId), rumorsOf(state.varTree, monthIndex, contestId), slainNames(state.varTree));
}

export function betLensOf(state) {
  return buildingLens(
    { time: state?.time, varTree: state?.varTree, room: state?.room, innerRoomName: state?.innerRoomName },
    { district: state?.room?.name },
    { registry: FESTIVAL_LENS_REGISTRY, stats: {} },
  );
}

export function probeBet(state, contestId, bettorName, bet, dayIdx) {
  const contest = FESTIVAL_CONTESTS[contestId];
  if (!contest) return { pass: false, refuse: null };
  const refuse = paomaPhaseRefuse(state);
  if (refuse) return { pass: false, refuse };
  const venueRefuse = paomaVenueRefuse(state, `${contest.title}的盘口`);
  if (venueRefuse) return { pass: false, refuse: venueRefuse };
  if (!Number.isFinite(bet) || bet <= 0) return { pass: false, refuse: "注额无效。" };
  // WO-26M：人流/茶马局势热盘口，注上抬高（无局势恒 50，与改前一致）。
  const cap = festivalBetCap(betLensOf(state));
  if (bet > cap) return { pass: false, refuse: cap > 50 ? `人潮涌着盘口，一注至多${cap}两。` : "庄家怕惹事，一注至多五十两。" };
  if (!isContestOpen(contest, hourOf(state))) return { pass: false, refuse: `${contest.title}未开场，庄家还没支摊。` };
  const day = dayOf(state, dayIdx);
  const flag = contestFlag(contestId, "bet", day);
  const flags = state.flags || [];
  if (flags.includes(flag)) return { pass: false, refuse: `今日${contest.title}的注已下过。` };
  if (flags.includes(contestFlag(contestId, "enter", day))) return { pass: false, refuse: `你今日下场比过${contest.title}，按赛规不得押注。` };
  if (flags.includes(contestFlag(contestId, "bank", day))) return { pass: false, refuse: `今日${contest.title}是你坐庄，不能自己押自己的盘。` };
  const names = isBookContest(contestId) ? liveOdds(state, contestId).map((o) => o.name) : aliveBettors(state, contest).map((b) => b.name);
  if (!names.includes(bettorName)) {
    return { pass: false, refuse: isBookContest(contestId) && (contest.bettors || []).some((b) => b.name === bettorName) ? `${bettorName}本届伤退，盘口不收这一注。` : null };
  }
  if ((state.char?.money || 0) < bet) return { pass: false, refuse: "银子不够下注。" };
  return { pass: true, contest, flag, day };
}

// 预裁：动态盘口按届确定性出赛果；旧三项沿用原注表抽签（随机），预裁一次、落账复用。
export function judgeBet(state, contestId, bettorName, bet) {
  const contest = FESTIVAL_CONTESTS[contestId];
  if (isBookContest(contestId)) {
    const { monthIndex } = getPaomaCycleInfo(state.time);
    const pick = liveOdds(state, contestId).find((o) => o.name === bettorName);
    const winner = bookWinner(contestId, monthIndex, readPaomaRecords(state.varTree), slainNames(state.varTree))?.name || null;
    const win = !!pick && winner === bettorName;
    return { winner, win, odds: pick?.odds ?? null, payout: wagerPayout(bet, pick?.odds || 0, win), dynamic: true };
  }
  const { winner, win, payout } = resolveBet({ ...contest, bettors: aliveBettors(state, contest) }, bettorName, bet, festivalOddsMult(betLensOf(state)));
  return { winner, win, payout, odds: (contest.bettors || []).find((b) => b.name === bettorName)?.odds ?? null, dynamic: false };
}

export function placeBet(state, contestId, bettorName, bet, dayIdx, judgedOverride) {
  const probe = probeBet(state, contestId, bettorName, bet, dayIdx);
  if (!probe.pass) return probe.refuse ? err(probe.refuse) : noOp();
  const { contest, flag } = probe;
  const { winner, win, payout, odds, dynamic } = judgedOverride || judgeBet(state, contestId, bettorName, bet);
  const changes = {
    flags: [...(state.flags || []), flag],
    char: { ...state.char, money: (state.char.money || 0) - bet + payout },
  };
  if (dynamic) {
    const { monthIndex } = getPaomaCycleInfo(state.time);
    // 盘口账：玩家净额 + 庄家净额 = 0（house = 注金 − 赔付）。
    mergeChange(changes, "varTree", bookWrite(monthIndex, (ed) => ({
      ...ed, bets: { ...(ed.bets || {}), [contestId]: { pick: bettorName, stake: bet, odds, payout, winner, house: bet - payout } },
    })));
  }
  const logs = [{
    t: "sys",
    text: `  【下注】押「${bettorName}」${bet} 两${odds ? `（赔率 ${odds}）` : ""}——${winner}夺魁，${win ? `你赢了 ${payout} 两` : "注金打了水漂"}。`,
  }];
  const facts = [
    `事件：跑马大会·${contest.title}盘口`,
    `玩家押「${bettorName}」${bet} 两${odds ? `，赔率 ${odds}${dynamic ? `（庄家抽水 ${Math.round(HOUSE_EDGE * 100)}%）` : ""}` : ""}`,
    `赛果：${winner}夺魁；玩家${win ? `赢 ${payout} 两` : "输掉注金"}`,
  ].join("\n");
  return { changes, logs, facts, settle: `${contest.title}散场，${winner}夺了魁${win ? "，你押对了人" : "，你押的人没能跑赢"}` };
}

// —— 听墙角（PAOMA-4b）：须在跑马场或跑马大客栈大堂，耗一时辰，按种子顺序揭示一名
// 参赛者的真实状态（联赛推导值，不编造）；揭示后该项赔率按已知情报重算。
export function probeIntel(state, contestId) {
  const contest = FESTIVAL_CONTESTS[contestId];
  if (!contest || !isBookContest(contestId)) return { pass: false, refuse: "这项没开盘口，没什么可打听的。" };
  const refuse = paomaPhaseRefuse(state);
  if (refuse) return { pass: false, refuse };
  if (state?.room?.name !== PAOMA_VENUE.district || !PAOMA_INTEL_ROOMS.includes(state?.innerRoomName)) {
    return { pass: false, refuse: `听墙角得在${PAOMA_VENUE.district}的${PAOMA_INTEL_ROOMS.join("或")}。` };
  }
  if (isContestOver(contest, hourOf(state))) return { pass: false, refuse: `${contest.title}已经散场，打听也没用了。` };
  const { monthIndex } = getPaomaCycleInfo(state.time);
  const known = knownIntel(state.varTree, monthIndex, contestId);
  const hit = nextIntel(contestId, monthIndex, readPaomaRecords(state.varTree), known, slainNames(state.varTree));
  if (!hit) return { pass: false, refuse: `${contest.title}的参赛者底细都打听过了。` };
  return { pass: true, contest, monthIndex, hit };
}

// PR D1：听墙角练耳功 +0.5，打听到实情再 +0.5
export function settleIntel(state, contestId) {
  const res = settleIntelRaw(state, contestId);
  return withPractice(res, state, "听墙角", { bonus: true });
}

function settleIntelRaw(state, contestId) {
  const probe = probeIntel(state, contestId);
  if (!probe.pass) return { changes: {}, logs: probe.refuse ? [{ t: "err", text: `  ${probe.refuse}` }] : [] };
  const { contest, monthIndex, hit } = probe;
  const changes = {
    time: (state.time || 0) + 1,
    varTree: bookWrite(monthIndex, (ed) => {
      const intel = ed.intel && typeof ed.intel === "object" ? ed.intel : {};
      const list = Array.isArray(intel[contestId]) ? intel[contestId] : [];
      return { ...ed, intel: { ...intel, [contestId]: list.includes(hit.npcId) ? list : [...list, hit.npcId] } };
    }),
  };
  const after = oddsTable(contestId, monthIndex, readPaomaRecords(state.varTree), [...knownIntel(state.varTree, monthIndex, contestId), hit.npcId], rumorsOf(state.varTree, monthIndex, contestId), slainNames(state.varTree));
  const odds = after.find((o) => o.npcId === hit.npcId)?.odds;
  return {
    changes,
    logs: [{ t: "sys", text: `  【盘口】${contest.title}：${hit.name}${hit.injured ? "带着暗伤" : "状态无碍"}，赔率现为 ${odds}。` }],
    facts: [
      `事件：跑马大会·听墙角（${contest.title}）`,
      `打听到：${hit.name}${hit.injured ? "带着暗伤，本届状态打了折扣" : "身上无伤，状态如常"}（状态值 ${hit.form}）`,
      `盘口据此改赔率：${hit.name} ${odds}`,
    ].join("\n"),
  };
}

// —— 女伴同游（#752 U9 叙事先行）：好感 ≥60，一天一人。预制 narrator 句已剥除——
// 玩家看到的同游正文由 festival.beat AI 现写，facts 只作提示词；AI 失败不置旗不加好感。
export function probeInviteCompanion(state, name, dayIdx) {
  const companion = FESTIVAL_COMPANIONS.find((c) => c.name === name);
  if (!companion) return { pass: false, refuse: null, missing: true };
  const refuseInvite = paomaPhaseRefuse(state);
  if (refuseInvite) return { pass: false, refuse: refuseInvite };
  if (companion.requiresFlag && !(state.flags || []).includes(companion.requiresFlag)) {
    return { pass: false, refuse: "她眼下还不是能邀来同游的样子。" };
  }
  const day = dayOf(state, dayIdx);
  const flags = state.flags || [];
  if (flags.includes(companionFlag(name, day))) return { pass: false, refuse: "今日已经邀过她了。" };
  if (flags.some((f) => f.startsWith(`festival_companion_${day}_`))) return { pass: false, refuse: "今日已有人伴游，不能贪多。" };
  const hit = resolveFestivalNpc(companion.npcId);
  const canonName = hit?.name || name;
  const favor = favorOf(state, canonName);
  if (favor < FESTIVAL_COMPANION_FAVOR) return { pass: false, refuse: `${name}与你交情尚浅（好感 ${favor}），未必肯同游。` };
  // forbidden 口径：intimacy 禁亲之人不同游（沿用现有 intimacyGate，不另起名单）。
  if (hit?.npc && intimacyGate(hit.npc, favor).forbidden) return { pass: false, refuse: `${name}避男女之嫌，不肯同游。` };
  // 珍珠化形后还须是玩家在队伙伴才邀得动。
  if (companion.npcId === "resident_pearl") {
    // 留守外地的珍珠邀不动：unlocked 但 stationed 非空=人在别处（Review 实证）。
    const pearlState = state.companionState?.pearl;
    const recruited = pearlState?.unlocked && !pearlState?.stationed;
    const partyNames = (state.party || state.companions || []).map((c) => c?.name || c);
    if (!recruited && !partyNames.some((n) => ["珍珠", "夏明珠", "哈瓦夏日"].includes(n))) {
      return { pass: false, refuse: "珍珠不在身边，邀不到她。" };
    }
  }
  return { pass: true, day, companion, favor, canonName };
}

export function settleInviteCompanion(state, name, dayIdx) {
  const probe = probeInviteCompanion(state, name, dayIdx);
  if (!probe.pass) return { changes: {}, logs: probe.refuse ? [{ t: "err", text: `  ${probe.refuse}` }] : [] };
  const { day, companion } = probe;
  const flags = state.flags || [];
  const changes = {
    flags: [...flags, companionFlag(name, day)],
    time: (state.time || 0) + 1,
  };
  const fc = favorChangeByNpcId(state, changes, companion.npcId, 5);
  const finalValue = fc?.finalValue ?? favorOf(state, probe.canonName || name);
  const maskedNote = companion.masked ? "她以巾纱遮面，混在人堆里" : "与你并肩入市";
  return {
    changes,
    logs: [{ t: "sys", text: `  【同游】${name}应了你的邀约。（好感 +5 → ${finalValue}）` }],
    facts: [
      `事件：跑马大会同游`,
      `${name}应了玩家的邀约，${maskedNote}，一道逛集市。`,
      companion.note ? `其人：${companion.note}` : "",
      `好感 +5（现 ${finalValue}）`,
    ].filter(Boolean).join("\n"),
  };
}

// —— 夜晚剧情（#752 U9）：戌亥之交（19–22时），须当日已同游。手写成品句全废——
// NIGHT_SCENE_PROMPTS 每人一行「面具」主题只作提示词，正文 AI 现写；
// AI 失败/空正文不加好感、不写 nightDoneFlag（narrateFestivalBeat 编排）。
export function probeNightTogether(state, name, dayIdx) {
  if (!NIGHT_SCENE_PROMPTS[name]) return { pass: false, refuse: null, missing: true };
  const refuseNight = paomaPhaseRefuse(state);
  if (refuseNight) return { pass: false, refuse: refuseNight };
  const day = dayOf(state, dayIdx);
  const flags = state.flags || [];
  if (!isNightTalkHour(hourOf(state))) return { pass: false, refuse: "夜话要等戌亥之交（十九至二十二时）。" };
  if (!flags.includes(companionFlag(name, day))) return { pass: false, refuse: "白日里没同游，夜里不便相寻。" };
  const nightHit = resolveFestivalNpc(FESTIVAL_COMPANIONS.find((c) => c.name === name)?.npcId);
  if (nightHit?.npc && intimacyGate(nightHit.npc, favorOf(state, nightHit.name)).forbidden) {
    return { pass: false, refuse: `${name}避男女之嫌，夜话不便。` };
  }
  if (flags.includes(nightDoneFlag(name, day))) return { pass: false, refuse: "今夜已叙过，且让她安歇。" };
  return { pass: true, day };
}

export function settleNightTogether(state, name, dayIdx) {
  const probe = probeNightTogether(state, name, dayIdx);
  if (!probe.pass) return { changes: {}, logs: probe.refuse ? [{ t: "err", text: `  ${probe.refuse}` }] : [] };
  const { day } = probe;
  const flags = state.flags || [];
  const changes = {
    flags: [...flags, nightDoneFlag(name, day)],
    time: (state.time || 0) + 1,
  };
  const nightCompanion = FESTIVAL_COMPANIONS.find((c) => c.name === name);
  const fc = favorChangeByNpcId(state, changes, nightCompanion?.npcId, 10);
  const finalValue = fc?.finalValue ?? (favorOf(state, name) + 10);
  return {
    changes,
    logs: [{ t: "affection", text: `  💗 ${name} 好感度 +10（→ ${finalValue}）` }],
    facts: [
      `事件：跑马大会夜话`,
      `入夜，玩家与${name}独处叙话。`,
      `提示（面具主题，只作素材不得照抄）：${NIGHT_SCENE_PROMPTS[name]}`,
      `好感 +10（现 ${finalValue}）`,
    ].join("\n"),
  };
}


// —— 子夜之变与土司权威（#752 U11 设计稿 3.6/1.5） ——
// paomaFestival 是系统状态（不是 varTree，AI mvu 写不到）：权威 0..100 初始 60，
// midnight[monthIndex] 记当届子夜 {eventId, outcome}。首届仍推 paoma_ziye（一生一次），
// 以后各届只改权威不推任务：拔刀护会胜 +20 / 避让 −15 / 落败 −25，夹 0..100。
// PAOMA-5b：赔银了事 paid 只挣回小半脸面（+5）。
export const MIDNIGHT_AUTHORITY = { defended: 20, paid: 5, yielded: -15, lost: -25 };

export function paomaFestivalOf(state) {
  return state.paomaFestival || { authorityScore: 60, lastMonthIndex: null, contests: {}, midnight: {} };
}

export function clampAuthority(n) {
  return Math.max(0, Math.min(100, Math.round(n)));
}

// 子夜结果落账形状（纯函数）：权威增减+当届防重标记。outcome: defended/yielded/lost。
export function midnightOutcomeChange(state, eventId, outcome) {
  const monthIndex = getPaomaCycleInfo(state.time).monthIndex;
  const cur = paomaFestivalOf(state);
  // 防重进本函数（Review #1）：当届已记就返回 null，调用方跳过落账——
  // 同届输了再打/重复触发不会多次加减权威。
  if ((cur.midnight || {})[monthIndex]) return null;
  const delta = MIDNIGHT_AUTHORITY[outcome] || 0;
  // 梅朵筹备 +10 三种结果同口径补一次（Review #2）：prep 旗在且未补记，同账落。
  const prepDue = (state.flags || []).includes("paoma_prep_meiduo_done") && !cur.prepMeiduoAuthorityCredited;
  const next = {
    ...cur,
    authorityScore: clampAuthority((cur.authorityScore ?? 60) + delta + (prepDue ? 10 : 0)),
    midnight: { ...(cur.midnight || {}), [monthIndex]: { eventId, outcome } },
    ...(prepDue ? { prepMeiduoAuthorityCredited: true } : {}),
  };
  return { paomaFestival: next, delta: delta + (prepDue ? 10 : 0), authorityScore: next.authorityScore, monthIndex };
}

// —— 子夜之变：子时（23时）随机一事，一生只来一回 ——
export function pendingMidnightEvent(state, rng) {
  if (getPaomaCycleInfo(state?.time).phase !== "active") return null;
  const flags = state.flags || [];
  if (!isMidnightHour(hourOf(state))) return null;
  const monthIndex = getPaomaCycleInfo(state.time).monthIndex;
  const fest = paomaFestivalOf(state);
  if ((fest.midnight || {})[monthIndex]) return null; // 当届已了（C-14 防重）
  // PAOMA-5b：世界规则子时已钉签——以钉签为准，同届后续人情/暗流变化不改抽中的那一路。
  const pin = (fest.midnightDraw || {})[monthIndex];
  if (pin && MIDNIGHT_EVENTS[pin.eventId]) {
    return pin.rider ? { ...MIDNIGHT_EVENTS[pin.eventId], rider: pin.rider } : MIDNIGHT_EVENTS[pin.eventId];
  }
  // 加权抽取 seeded by 届数——同届重裁同一桩（U9 种子化同律）。
  const roll = rng || seededRand(0, `paomaMidnight|${monthIndex}`);
  const rngFn = typeof roll === "function" ? roll : () => roll;
  return pickMidnightEvent({
    varTree: state.varTree, flags, rng: rngFn,
    day: Math.floor((state.time || 0) / 24), companionState: state.companionState, questProgress: state.questProgress,
  });
}

// PAOMA-5b 骑手横死：避让或武解落败 → 被盯上的真实骑手死讯落既有生死簿（recordLethalOutcome 同链）。
// 已在簿上（死/垂死/假死）的人不重写。
export function riderDeathChange(state, rider) {
  if (!rider?.name) return null;
  const turn = state.time || 0;
  return (prev) => {
    if (slainNames(prev).has(rider.name)) return prev;
    const world = prev?.世界 || {};
    const book = recordLethalOutcome(world.生死 || {}, { name: rider.name }, { status: "dead" }, { turn, place: PAOMA_VENUE.district });
    return book ? { ...(prev || {}), 世界: { ...world, 生死: book } } : prev;
  };
}

// paoma_ziye 一生一推：首届（MIDNIGHT_FLAG 未立且任务未结）立旗并按 questFlag 推分支，合进 changes（更新函数串接）。
export function midnightQuestChanges(state, questFlag, changes = {}) {
  const flags = state.flags || [];
  const quest = QUCUO_QUESTS.find((q) => q.id === "paoma_ziye");
  if (!quest || flags.includes(MIDNIGHT_FLAG) || state.questProgress?.paoma_ziye?.status === "completed") return changes;
  mergeChange(changes, "flags", [...flags, MIDNIGHT_FLAG]);
  mergeChanges(changes, forceAdvanceQuest(state, quest, questFlag, Date.now()).changes);
  return changes;
}

// 旧三路武解（useDuel 结算）：胜负落土司权威账；首届（questId=paoma_ziye）打输与避让同口径推 yield
// ——开打时 MIDNIGHT_FLAG 已立，故此处只看任务未结；打赢的成功分支由 settleNpcDuel 推。
export function midnightDuelSettle(state, flag, won, questId) {
  const out = midnightOutcomeChange(state, String(flag).replace("paoma_ziye_", ""), won ? "defended" : "lost");
  if (!out) return null;
  const changes = { paomaFestival: out.paomaFestival };
  const quest = QUCUO_QUESTS.find((q) => q.id === "paoma_ziye");
  if (!won && questId === "paoma_ziye" && quest && state.questProgress?.paoma_ziye?.status !== "completed") {
    mergeChanges(changes, forceAdvanceQuest(state, quest, "paoma_ziye_yield", Date.now()).changes);
  }
  return {
    changes,
    logs: [{ t: "sys", text: `  【子夜护会】土司权威 ${out.delta > 0 ? "+" : ""}${out.delta}（现 ${out.authorityScore}）。` }],
  };
}

// 袖手旁观（避让）：直接推进 paoma_ziye 的 yield 分支。
export function resolveMidnightYield(state, eventId = "yield") {
  // 权威账各届都走：避让 −15+当届防重（设计稿 3.6）；首届另推任务分支。
  // midnightOutcomeChange 内含当届防重（已记返 null）与 prep +10 同口径补记。
  const outcome = midnightOutcomeChange(state, eventId, "yielded");
  if (!outcome) return { changes: {}, logs: [{ t: "err", text: "  变故已经了过。" }] };
  const changes = { paomaFestival: outcome.paomaFestival };
  midnightQuestChanges(state, "paoma_ziye_yield", changes);
  const pending = pendingMidnightEvent(state);
  if (pending?.id === "hengsi" && pending.rider) mergeChanges(changes, { varTree: riderDeathChange(state, pending.rider) });
  return {
    changes,
    logs: [{ t: "sys", text: `  【子夜之变】你没有出手。土司权威 ${outcome.delta}（现 ${changes.paomaFestival.authorityScore}）。` }],
    settle: "子夜变故当头，你袖手旁观，写清人群散去后主角心里那点什么滋味",
  };
}


// —— 子夜 narrativeBeat 对（U11）：避让/出手抉择先 AI 后落账。
// intro 是提示词素材绝不直出玩家（FestivalScreen 不再渲染原文）。
export function probeMidnightChoice(state) {
  if (getPaomaCycleInfo(state?.time).phase !== "active") return { pass: false, refuse: "跑马大会还没开场，夜里平平静静。" };
  if (!isMidnightHour(hourOf(state))) return { pass: false, refuse: "还没到子夜。" };
  const monthIndex = getPaomaCycleInfo(state.time).monthIndex;
  if ((paomaFestivalOf(state).midnight || {})[monthIndex]) return { pass: false, refuse: "变故已经了过。" };
  if (!pendingMidnightEvent(state)) return { pass: false, refuse: "变故已经了过。" };
  return { pass: true, monthIndex };
}

export function settleMidnightChoice(state, { event, choice } = {}) {
  const probe = probeMidnightChoice(state);
  if (!probe.pass) return { changes: {}, logs: probe.refuse ? [{ t: "err", text: `  ${probe.refuse}` }] : [] };
  if (choice?.kind !== "yield") return { changes: {}, logs: [] }; // combat 走决斗链，不在此落账
  const out = resolveMidnightYield(state, event?.id || "yield");
  const facts = [
    `事件：跑马大会子夜之变·${event?.title || "变故"}`,
    `引子（提示词素材，不得照抄）：${event?.intro || ""}`,
    `玩家选择：${choice?.label || "避其锋芒"}`,
    ...(event?.id === "hengsi" && pendingMidnightEvent(state)?.rider ? [`系统事实：被盯上的骑手${pendingMidnightEvent(state).rider.name}没人救，死在了马厩后帐。`] : []),
    `土司权威 ${MIDNIGHT_AUTHORITY.yielded}（避让）`,
  ].join("\n");
  return { ...out, facts };
}

export { MIDNIGHT_EVENTS };

// —— 比武加赛三教头（设计稿 3.3） ——
// 正赛胜出且土司权威 ≥ 60 时抽一人加赛，抽取种子化（同届重裁同一人）。
// 三教头是擂台 combatNpc（非名册人物，同骑技教头同型）；门派全用 main 已有势力键；
// 每届只加赛一场（paoma_bonus_${monthIndex}），赢了发对应势力声誉 +5 与一件 main 现有物。
import {
  PAOMA_BONUS_TRAINERS,
  PAOMA_BONUS_AUTHORITY_MIN,
  paomaBonusFlag,
} from "../../domain/data/festival/festivalData.js";
import { applyFactionRep, factionRepOf } from "../../domain/rules/economy/factionRep.js";
import "../../domain/rules/content/loadDefaultContent.js";
import { getContent } from "../../domain/rules/content/registry.js";
import { makeCatalogItem } from "../../domain/data/items/catalog.js";

export function paomaBonusDuelOffer(state) {
  const info = getPaomaCycleInfo(state?.time);
  if (info.phase !== "active") return null;
  const flag = paomaBonusFlag(info.monthIndex);
  if ((state.flags || []).includes(flag)) return null;
  const authority = paomaFestivalOf(state).authorityScore ?? 60;
  if (authority < PAOMA_BONUS_AUTHORITY_MIN) return null;
  const rng = seededRand(0, `paomaBonus|${info.monthIndex}`);
  const trainer = PAOMA_BONUS_TRAINERS[Math.floor(rng() * PAOMA_BONUS_TRAINERS.length)];
  return { trainer, flag, monthIndex: info.monthIndex };
}

// 加赛落账（纯函数）：赢 → 声誉 +5+奖品入包；输 → 零落账。
// changes 全走函数式更新（forceAdvanceQuest 同律），不重裁不重发。
export function settlePaomaBonusDuel(state, trainerKey, outcome) {
  const trainer = PAOMA_BONUS_TRAINERS.find((t) => t.key === trainerKey);
  if (!trainer) return { changes: {}, logs: [] };
  const info = getPaomaCycleInfo(state?.time);
  const flag = paomaBonusFlag(info.monthIndex);
  // 加赛旗未落（没真打过这场加赛）不发奖——按钮/打字绕过路径堵死。
  if (!(state.flags || []).includes(flag)) return { changes: {}, logs: [] };
  // 纯机制提示不含成品叙事（Review 口径）：动作/神态/对白一律走 AI 叙事通道，sys 行只记账。
  if (outcome !== "win") return { changes: {}, logs: [{ t: "sys", text: "  【加赛】未胜，无奖。" }] };
  // 奖品按名从内容注册表取完整条目（main 现有物权威属性），找不到不发并报错。
  const entry = getContent("item", trainer.rewardItemName);
  if (!entry) {
    return { changes: {}, logs: [{ t: "err", text: `  【加赛】奖品「${trainer.rewardItemName}」不在物品册，未发。` }] };
  }
  const changes = {
    // 走 makeCatalogItem 实例化：带 id/攻防/耐久/价——裸 entry 入包会没 id 没 atk，
    // 装备切换把同批无 id 奖品当一件（Review 实证）。
    inv: (prev) => [...(prev || []), makeCatalogItem(entry)],
    varTree: (prev) => applyFactionRep(prev, { [trainer.faction]: 5 }),
  };
  const repAfter = factionRepOf(applyFactionRep(state.varTree || {}, { [trainer.faction]: 5 }), trainer.faction);
  return {
    changes,
    logs: [
      { t: "sys", text: `  【加赛】${trainer.faction}声誉 +5（现 ${repAfter}），获得 ${entry.name}。` },
    ],
  };
}

// —— PAOMA-2 马与马厩：varTree.世界.马厩 经 applyResult 落账；规则全在 domain/rules/festival/horseStable.js ——
// varTree 写入在最新快照上重放同一纯函数（先收回到期借马），判定不通过则原样返回。
function stableWrite(time, step) {
  return (prev) => {
    const r = step(expireLoans(readStable(prev), time || 0));
    if (!r.ok) return prev;
    const world = prev?.世界 || {};
    return { ...prev, 世界: { ...world, 马厩: r.stable } };
  };
}
const liveStable = (state) => expireLoans(readStable(state.varTree), state.time || 0);
const roomHas = (state, npcName) => (state.room?.npcs || []).some((n) => n?.name === npcName);
const sys = (text) => ({ t: "sys", text: `  ${text}` });

export function stableBuyHorse(state) {
  const args = { time: state.time || 0, money: state.char?.money || 0, sellerPresent: roomHas(state, HORSE_SOURCES.马帮.npcName) };
  const r = buyHorse(liveStable(state), args);
  if (!r.ok) return err(r.reason);
  return {
    changes: {
      char: { ...(state.char || {}), money: (state.char?.money || 0) - r.price },
      time: (state.time || 0) + 1,
      varTree: stableWrite(state.time, (st) => buyHorse(st, args)),
    },
    logs: [sys(`【马厩】花 ${r.price} 两从${HORSE_SOURCES.马帮.npcName}手里买下一匹${r.horse.label}。`)],
  };
}

export function stableTameHorse(state) {
  const args = { time: state.time || 0, roomName: state.room?.name, special: state.char?.special };
  const r = tameWildHorse(liveStable(state), args);
  if (!r.ok) return err(r.reason);
  if ((state.flags || []).includes(r.attemptKey)) return err("这片野地今天已经套过马了，马群早跑远了。");
  const changes = { flags: [...(state.flags || []), r.attemptKey], time: (state.time || 0) + 2 };
  if (!r.tamed) return { changes, logs: [sys(`【驯野马】${r.horse.label}甩脱了套索（${r.power + r.roll} / ${r.dc}）。`)] };
  changes.varTree = stableWrite(state.time, (st) => tameWildHorse(st, args));
  return { changes, logs: [sys(`【驯野马】套住一匹${r.horse.label}，牵回了马厩（${r.power + r.roll} / ${r.dc}）。`)] };
}

export const horseLoanFlag = (monthIndex) => `paoma_horse_loan_${monthIndex}`;

export function stableBorrowHorse(state) {
  const { monthIndex } = getPaomaCycleInfo(state.time);
  if ((state.flags || []).includes(horseLoanFlag(monthIndex))) return err("这一届已经借过跑马山的马了。");
  const args = { time: state.time || 0, monthIndex, lenderPresent: roomHas(state, HORSE_SOURCES.暂借.npcName) };
  const r = borrowHorse(liveStable(state), args);
  if (!r.ok) return err(r.reason);
  return {
    changes: {
      flags: [...(state.flags || []), horseLoanFlag(monthIndex)],
      varTree: stableWrite(state.time, (st) => borrowHorse(st, args)),
    },
    logs: [sys(`【马厩】${HORSE_SOURCES.暂借.npcName}借你一匹${r.horse.label}，七天后要还。`)],
  };
}

export function stableFeedHorse(state, horseId, itemName) {
  // 进行中任务还要交付/消耗的草料（如梅朵试马线的黑豆健蹄料）不许喂掉，免得任务卡死。
  const quest = questPropNeededByProgress(state.questProgress, itemName);
  if (quest) return err(`「${quest.title}」还用得着这份${itemName}，先别喂。`);
  const args = { itemName, inv: state.inv || [], time: state.time || 0, roomName: state.room?.name };
  const r = feedHorse(liveStable(state), horseId, args);
  if (!r.ok) return err(r.reason);
  const inv = [...(state.inv || [])];
  inv.splice(r.invIndex, 1);
  return {
    changes: { inv, time: (state.time || 0) + 1, varTree: stableWrite(state.time, (st) => feedHorse(st, horseId, args)) },
    logs: [sys(`【喂料】${r.horse.label}吃了${itemName}。`)],
  };
}

export function stableRestHorse(state, horseId) {
  const args = { time: state.time || 0, roomName: state.room?.name };
  const r = restHorse(liveStable(state), horseId, args);
  if (!r.ok) return err(r.reason);
  return {
    changes: { time: (state.time || 0) + 1, varTree: stableWrite(state.time, (st) => restHorse(st, horseId, args)) },
    logs: [sys(`【歇蹄】${r.horse.label}在槽头歇了一阵。`)],
  };
}

export function stableSetActive(state, horseId) {
  if (!STABLE_ROOMS.includes(state.room?.name)) return err("得回马厩才好换出赛马。");
  const r = setActiveHorse(liveStable(state), horseId);
  if (!r.ok) return err(r.reason);
  return { changes: { varTree: stableWrite(state.time, (st) => setActiveHorse(st, horseId)) }, logs: [] };
}

// 玩家马厩动作入口：kind → 落账函数；地点闸在各函数内（马帮/跑马山认人在场，驯野认草甸，喂料/歇蹄/换马认马厩）。
const STABLE_ACTIONS = {
  buy: (state) => stableBuyHorse(state),
  tame: (state) => stableTameHorse(state),
  borrow: (state) => stableBorrowHorse(state),
  feed: (state, { horseId, itemName } = {}) => stableFeedHorse(state, horseId, itemName),
  rest: (state, { horseId } = {}) => stableRestHorse(state, horseId),
  setActive: (state, { horseId } = {}) => stableSetActive(state, horseId),
};

export function stableAction(state, kind, payload) {
  const act = Object.hasOwn(STABLE_ACTIONS, kind) ? STABLE_ACTIONS[kind] : null;
  return act ? act(state, payload || {}) : err("马厩里没有这个活计。");
}

// 赛场被使绊子摔马的落账挂点（PAOMA-3 赛中事件接入）。
export function stableRecordTrip(state, horseId, riderName) {
  const r = recordTrip(liveStable(state), horseId, riderName);
  if (!r.ok) return err(r.reason);
  return { changes: { varTree: stableWrite(state.time, (st) => recordTrip(st, horseId, riderName)) }, logs: [] };
}
