// 起灶统一 W3-2（QZ-7.2）：斗厨与三城大赛统一上菜去处（isServeDestination 契约）+ 统一 dishStore / 评分结算。
// 铁律：
//   1. 纯确定性结算，零 AI 调用、零跨插件耦合（不 import plugins/dungeon/，直读 varTree.世界.盛事 账面）；
//   2. 严格实现 { key, label, maxFood, wineRule, settle(state, picks) } 并经 isServeDestination 校验；
//   3. 份数消耗经 dishStore 统一通道（consumeStorePortion），胜负/彩头/厨名/营生/银簪全部复用既有账本与纯函数；
//   4. 任何探闸失败一律返回零状态变更 { changes: {}, logs: [{ t: "err", ... }] }，杜绝半扣半结。

import { readStove, isServeDestination } from "./qizaoLedger.js";
import { consumeStorePortion } from "./cookDish.js";
import {
  deriveCulinaryProfile, deriveFeastProfile, dishTasteFacts, scoreDishForDiner,
} from "./culinaryProfile.js";
import { CHEF_ROSTER, awardYuweiStars, pinTierForScores } from "./chefRoster.js";
import { DUEL_LEDGER_KEY, readDuelLedger } from "./chefDuel.js";
import { dayOfTime } from "../economy/pouch.js";
import { readLivelihood, livelihoodRank } from "../life/livelihood.js";
import { readRenownLedger, addRenown } from "../life/renown.js";
import { INITIAL_FAVORABILITY } from "../npc/npcAwareness.js";
import { applyWrite, add, set } from "../state/applyWrite.js";
import { getResidentNpcs } from "../../data/npc/residentNpcs.js";
import { ROVING_CHEFS } from "../../../content/quest/chef-duels-2.js";
import {
  COOKOFF_CITY_FLAVOR, COOKOFF_STAGE_COPY,
  buildChefDuelVerdictPrompt, buildCookoffNarrativePrompt,
  formatChefDuelLog, formatCookoffLog,
} from "./chefDuelCopy.js";

// ── 共享常量与哈希工具（与 chef-duels-1/2、cookoffContest 同源口径） ────
export const DUEL_MIN_SCORE_BY_CAP = Object.freeze({ 1: 45, 2: 55, 3: 65, 4: 75, 5: 88 });
export const duelMinScoreOf = (cap) => DUEL_MIN_SCORE_BY_CAP[Number(cap)] ?? DUEL_MIN_SCORE_BY_CAP[2];
export const duelRenownOf = (cap) => Math.max(10, (Number(cap) || 1) * 10);

export const COOKOFF_STAGE_META = Object.freeze([
  Object.freeze({ id: "chu", label: "初赛", rite: "初赛呈菜" }),
  Object.freeze({ id: "zheng", label: "正赛", rite: "正赛呈菜" }),
  Object.freeze({ id: "jue", label: "决赛", rite: "决赛呈菜" }),
]);
export const COOKOFF_PRIZE_TABLE = Object.freeze({
  chu: Object.freeze({ silver: 50, renown: 30, star: false }),
  zheng: Object.freeze({ silver: 200, renown: 60, star: false }),
  jue: Object.freeze({ silver: 500, renown: 100, star: true }),
});
export const COOKOFF_STAR_FLOOR = 85;
const ZHENG_RANK_GATE = 3;
const JUE_RANK_GATE = 2;
const ZHENG_LIVELIHOOD_RANK = 4;
const ZHENG_RENOWN_FLOOR = 650;

const DIM_KEY_MAP = Object.freeze({
  ext: "external",
  int: "internal",
  diff: "difficulty",
  syn: "synergy",
  pot: "pot",
});
const JUDGE_FLAVOR_HIT = 5;
const JUDGE_TECH_HIT = 3;
const JUDGE_CRAVING_HIT = 4;
const JUDGE_TABOO_PENALTY = 15;
const OPPONENT_TIER_BASE = Object.freeze({ 1: 45, 2: 55, 3: 65, 4: 75, 5: 85 });

const ROSTER_DEFAULT_CAP = Object.freeze({
  lao_sun: 1, liu_hanyan: 2,
  am_quzhen: 3, lu_dawan: 3, jiang_bandu: 3, bai_yanzhou: 3, gongbusang: 3, a_bu_du: 3,
  ba_te_er: 4, meng_sanniang: 4, xie_zhuxi: 4, zhaxi_tiejian: 4, gesang_wangmu: 4, leng_shuanghua: 4, tang_wuwei: 4,
  zui_bancheng: 5, gu_xuanyi: 5,
});

function hashOf(text) {
  let h = 2166136261;
  for (const ch of String(text)) {
    h ^= ch.codePointAt(0);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));

const ROSTER_DUEL_MAP = new Map(
  CHEF_ROSTER.map((c) => [c.key, {
    key: c.key,
    name: c.name,
    epithet: c.epithet || "",
    district: c.districts?.[0] || "",
    cuisine: c.faction || "",
    flavor: c.flavors?.[0] || "",
    techniques: (c.techniques || []).join(""),
    cookware: c.cookware || "",
    cap: ROSTER_DEFAULT_CAP[c.key] ?? 3,
    role: c.role || "",
    hook: c.hook || "",
    nonDuelJudge: c.key === "yu_wei",
  }]),
);
const ROVING_DUEL_MAP = new Map(ROVING_CHEFS.map((c) => [c.key, c]));

/** 统一解析斗厨对手：支持 key 字符串、名册对象或自定义对手对象 */
export function resolveDuelChef(chefOrKey) {
  if (!chefOrKey) return null;
  if (typeof chefOrKey === "string") {
    return ROVING_DUEL_MAP.get(chefOrKey) || ROSTER_DUEL_MAP.get(chefOrKey) || null;
  }
  if (typeof chefOrKey === "object" && chefOrKey.key) {
    const base = ROVING_DUEL_MAP.get(chefOrKey.key) || ROSTER_DUEL_MAP.get(chefOrKey.key) || null;
    return base ? { ...base, ...chefOrKey } : chefOrKey;
  }
  return null;
}

function opponentNpcForProfile(chef) {
  const roster = CHEF_ROSTER.find((c) => c.key === chef?.key || c.name === chef?.name);
  if (roster) {
    return {
      name: roster.name,
      gender: roster.gender,
      faction: roster.faction,
      homeDistrict: roster.districts?.[0] || "",
      title: `${roster.epithet || ""}${roster.role ? `·${roster.role}` : ""}`,
      brief: roster.hook || "",
      culinary: { flavors: roster.flavors || [], techniques: roster.techniques || [] },
    };
  }
  return {
    name: chef?.name || "",
    faction: chef?.cuisine || "",
    homeDistrict: chef?.district || "",
    title: chef?.epithet || "",
    brief: chef?.hook || "",
    culinary: {
      flavors: chef?.flavor ? [chef.flavor] : [],
      techniques: chef?.techniques ? [...chef.techniques] : [],
    },
  };
}

function reject(text) {
  return { changes: {}, logs: [{ t: "err", text: `  ${text}` }], settled: null };
}

function addFavorToVarTree(vt, name, delta) {
  if (!name || !delta) return vt;
  const existing = vt?.角色?.[name]?.好感度;
  const write = typeof existing === "number"
    ? add(["角色", name, "好感度"], delta)
    : set(["角色", name, "好感度"], INITIAL_FAVORABILITY + delta);
  return applyWrite({ varTree: vt }, write).state.varTree;
}

// ── A. 斗厨踢馆统一上菜去处（isServeDestination 契约） ──────────────────
/**
 * 构造「斗厨亮灶」上菜去处：
 *   - maxFood: 1（一局一菜定胜负）
 *   - wineRule: "none"（灶上比硬功夫，不借酒气）
 *   - settle(state, picks): picks = [{ seq, chefKey?, chef? }]
 */
export function makeChefDuelDestination(boundChef = null) {
  const resolvedBound = boundChef ? resolveDuelChef(boundChef) : null;
  return {
    key: resolvedBound ? `chefDuel:${resolvedBound.key}` : "chefDuel",
    label: resolvedBound ? `斗厨·${resolvedBound.name}` : "斗厨亮灶",
    maxFood: 1,
    wineRule: "none",
    settle(state, picks) {
      const list = Array.isArray(picks) ? picks : [];
      if (!list.length) return reject("还未从菜库拣出斗厨亮灶的看家菜。");
      if (list.length > 1) return reject("斗厨一局只呈一道菜，莫要多端。");
      const pick = list[0];
      if (pick?.wine) return reject("斗厨比的是灶上真章，不兴借酒气充数。");

      const chef = resolveDuelChef(pick?.chef || pick?.chefKey || resolvedBound);
      if (!chef?.key || !chef?.name) return reject("未指明斗厨对手，灶上无人接战。");
      if (chef.nonDuelJudge) return reject(`${chef.name}是品馔录首席评委，不入野灶斗厨擂台。`);

      const ledger = readDuelLedger(state?.varTree);
      if (ledger[chef.key]?.won) {
        return reject(`你已破过${chef.name}的守擂线，不必再斗，可直接令其认栽。`);
      }

      const stove = readStove(state?.varTree);
      const dish = stove.dishStore.find((d) => d.seq === pick?.seq);
      if (!dish) return reject(`菜库里寻不见第 ${pick?.seq ?? "？"} 样菜。`);
      if ((dish.portions || 1) < 1) return reject(`「${dish.name}」份数已尽，无菜可呈。`);

      const profile = deriveCulinaryProfile(opponentNpcForProfile(chef));
      const scored = scoreDishForDiner(
        {
          score: dish.base,
          techniqueId: dish.techniqueId,
          flavorId: dish.flavorId,
          materials: dish.materials,
        },
        profile,
      );
      const finalScore = clamp(scored.score, 0, 100);
      const minScore = duelMinScoreOf(chef.cap);
      const margin = finalScore - minScore;
      const won = finalScore >= minScore;
      const day = dayOfTime(state?.time);
      const renownGain = won ? duelRenownOf(chef.cap) : 0;
      const favorDelta = won ? 10 : 2;

      const roundEntry = {
        kind: "chefDuel",
        day,
        seq: dish.seq,
        dish: dish.name,
        opponent: chef.name,
        opponentKey: chef.key,
        score: finalScore,
        minScore,
        margin,
        won,
        hits: scored.hits,
        violations: scored.violations,
        offended: scored.offended,
      };

      const changes = {
        time: (Number(state?.time) || 0) + 1,
        varTree: (prev) => {
          const curStove = readStove(prev);
          const consumed = consumeStorePortion(curStove.dishStore, dish.seq);
          const nextDishStore = consumed ? consumed.store : curStove.dishStore;
          const prevWorld = prev?.世界 || {};
          let vt = {
            ...(prev || {}),
            世界: {
              ...prevWorld,
              驻灶: {
                ...(prevWorld.驻灶 || {}),
                dishStore: nextDishStore,
                roundLog: [...curStove.roundLog, roundEntry],
              },
            },
          };

          if (won) {
            const stoveArt = vt.世界.灶艺 || {};
            const oldDuel = stoveArt[DUEL_LEDGER_KEY] || {};
            if (!oldDuel[chef.key]?.won) {
              vt = {
                ...vt,
                世界: {
                  ...vt.世界,
                  灶艺: {
                    ...stoveArt,
                    [DUEL_LEDGER_KEY]: {
                      ...oldDuel,
                      [chef.key]: { won: true, score: finalScore, day, dishName: dish.name },
                    },
                  },
                },
              };
              const renownLedger = readRenownLedger(vt);
              const nextRenown = addRenown(renownLedger, "厨名", renownGain);
              const life = vt.世界.人生 || {};
              vt = {
                ...vt,
                世界: {
                  ...vt.世界,
                  人生: {
                    ...life,
                    名号: nextRenown,
                    营生: { ...(life.营生 || {}), contestWin: true },
                  },
                },
              };
            }
          }

          vt = addFavorToVarTree(vt, chef.name, favorDelta);
          return vt;
        },
      };

      const promptBundle = buildChefDuelVerdictPrompt({
        chef,
        dish,
        score: finalScore,
        minScore,
        won,
        margin,
        hits: scored.hits,
        violations: scored.violations,
        renownGain,
      });

      const logs = [{
        t: "stat",
        text: formatChefDuelLog({ chef, dish, score: finalScore, minScore, won, margin, renownGain }),
      }];

      return {
        changes,
        logs,
        facts: promptBundle.facts,
        promptBundle,
        duel: {
          opponent: chef.name,
          opponentKey: chef.key,
          dish: dish.name,
          seq: dish.seq,
          score: finalScore,
          minScore,
          margin,
          won,
          verdictTag: promptBundle.verdictTag,
          hits: scored.hits,
          violations: scored.violations,
          offended: scored.offended,
          renownGain,
          favorDelta,
        },
      };
    },
  };
}

export const CHEF_DUEL_SERVE_DESTINATION = makeChefDuelDestination();
export const CHEF_DUEL_DESTINATION_VALID = isServeDestination(CHEF_DUEL_SERVE_DESTINATION);

// ── B. 三城厨艺大赛统一上菜去处（isServeDestination 契约） ────────────────
const rosterAsNpc = (c) => ({
  name: c.name,
  gender: c.gender,
  faction: c.faction,
  homeDistrict: c.districts?.[0] || "",
  title: `${c.epithet || ""}${c.role ? `·${c.role}` : ""}`,
  brief: c.hook || "",
  lifeHistory: "",
  fullBio: "",
  kungfu: {},
});

function rebuildCookoffPanel(cur) {
  const district = cur?.cast?.district || "";
  const residents = getResidentNpcs(district) || [];
  const byName = new Map();
  for (const c of CHEF_ROSTER) byName.set(c.name, rosterAsNpc(c));
  for (const n of residents) if (!byName.has(n.name)) byName.set(n.name, n);
  const judges = (cur?.cast?.judges || [])
    .map((name) => ({ name, profile: deriveFeastProfile(byName.get(name) || { name }) }))
    .filter((j) => j.profile);
  const opponents = (cur?.cast?.opponents || [])
    .map((name) => ({ name, profile: deriveFeastProfile(byName.get(name) || { name }) }));
  return { judges, opponents };
}

/** 单评委按偏重维度 + 口味 + 禁忌打分（与 cookoffContest 同源公式，额外返 hits/violations 供叙事） */
export function scoreCookoffJudge(dish, judgeProfile) {
  const parts = dish?.parts || null;
  const baseScore = Number.isFinite(dish?.score) ? Number(dish.score) : (Number(dish?.base) || 0);
  const bias = judgeProfile?.scoringBias || {};
  let weighted = 0;
  let weights = 0;
  for (const [bk, pk] of Object.entries(DIM_KEY_MAP)) {
    const w = 1 + (Number(bias[bk]) || 0);
    const v = parts ? (Number(parts[pk]) || 0) : baseScore;
    weighted += v * w;
    weights += w;
  }
  let score = weights ? weighted / weights : baseScore;
  const hits = [];
  const violations = [];

  const flavors = new Set(judgeProfile?.flavors || []);
  const techs = new Set(judgeProfile?.techs || []);
  const cravings = new Set(judgeProfile?.cravings || []);
  const taboos = new Set(judgeProfile?.taboos || []);

  if (dish?.flavorId && flavors.has(dish.flavorId)) {
    score += JUDGE_FLAVOR_HIT;
    hits.push(`味型合口+${JUDGE_FLAVOR_HIT}`);
  }
  if (dish?.techniqueId && techs.has(dish.techniqueId)) {
    score += JUDGE_TECH_HIT;
    hits.push(`技法对路+${JUDGE_TECH_HIT}`);
  }
  for (const m of dish?.materials || []) {
    const name = typeof m === "object" ? m?.name : m;
    if (name && cravings.has(name)) {
      score += JUDGE_CRAVING_HIT;
      hits.push(`合心食材+${JUDGE_CRAVING_HIT}`);
    }
  }
  const tf = dish?.tasteFacts || dishTasteFacts(dish);
  if (tf) {
    if (tf.meat && taboos.has("荤腥")) { score -= JUDGE_TABOO_PENALTY; violations.push(`犯荤腥忌-${JUDGE_TABOO_PENALTY}`); }
    if (tf.spicy && taboos.has("辣")) { score -= JUDGE_TABOO_PENALTY; violations.push(`犯辣忌-${JUDGE_TABOO_PENALTY}`); }
    if (tf.alcohol && taboos.has("酒")) { score -= JUDGE_TABOO_PENALTY; violations.push(`犯酒忌-${JUDGE_TABOO_PENALTY}`); }
  }
  return { score: clamp(Math.round(score), 0, 100), hits, violations };
}

/** 评委席综评：初/正赛均分，决赛按 judgeWeight 加权 */
export function scoreCookoffPanel(dish, judges, { final = false } = {}) {
  if (!Array.isArray(judges) || !judges.length) return { score: 0, breakdown: [] };
  const breakdown = judges.map((judge) => {
    const res = scoreCookoffJudge(dish, judge.profile);
    return { judge, ...res };
  });
  if (!final) {
    const avg = breakdown.reduce((acc, b) => acc + b.score, 0) / breakdown.length;
    return { score: Math.round(avg), breakdown };
  }
  let sum = 0;
  let wsum = 0;
  for (const b of breakdown) {
    const w = Number(b.judge?.profile?.judgeWeight) || 1;
    sum += b.score * w;
    wsum += w;
  }
  return { score: wsum ? Math.round(sum / wsum) : 0, breakdown };
}

/** 对手同源确定性得分（与 cookoffContest.opponentScore 逐字节同式） */
export function cookoffOpponentScore(contestId, stageId, opponent) {
  const base = OPPONENT_TIER_BASE[opponent?.profile?.chefTier] ?? OPPONENT_TIER_BASE[2];
  const swing = (hashOf(`${contestId}|${stageId}|${opponent?.name}`) % 17) - 8;
  return clamp(base + swing, 0, 100);
}

/** 三城大赛晋级闸检查：返回 null 可参战，否则返回中文拒绝原因 */
export function checkCookoffAdvanceGate(varTree, stageIndex, entries) {
  if (stageIndex <= 0) return null;
  const prev = (entries || []).filter((e) => e && typeof e.rank === "number");
  if (stageIndex === 1) {
    const chu = prev.find((e) => e.stage === "chu");
    if (!chu) return "初赛未上榜，正赛进不了。";
    if (chu.rank > ZHENG_RANK_GATE) return `初赛只得第 ${chu.rank} 名，正赛须排前三。`;
    const rank = livelihoodRank(readLivelihood(varTree));
    const renown = readRenownLedger(varTree)?.厨名 ?? 0;
    if (rank < ZHENG_LIVELIHOOD_RANK && renown < ZHENG_RENOWN_FLOOR) {
      return "正赛门槛：厨行须至主厨阶，或厨名达「名动川西」。";
    }
    return null;
  }
  const zheng = prev.find((e) => e.stage === "zheng");
  if (!zheng) return "正赛未上榜，决赛进不了。";
  if (zheng.rank > JUE_RANK_GATE) return `正赛只得第 ${zheng.rank} 名，决赛须入前二。`;
  return null;
}

/** 自动查找当前在办的三城厨艺大赛 id（优先匹配玩家所在据点） */
export function findActiveCookoffId(state) {
  const feasts = state?.varTree?.世界?.盛事 || {};
  const running = Object.entries(feasts).filter(
    ([id, c]) => id.startsWith("cookoff_") && c?.status === "running" && c?.cast?.kind === "cookoff",
  );
  if (!running.length) return null;
  const roomDistrict = state?.room?.name || "";
  const local = running.find(([, c]) => c?.cast?.district === roomDistrict);
  return (local || running[0])[0];
}

/**
 * 构造「三城大赛呈菜」上菜去处：
 *   - maxFood: 1（每段初/正/决赛各呈一道菜）
 *   - wineRule: "none"（大赛只凭菜品论高下）
 *   - settle(state, picks): picks = [{ seq, contestId? }]
 */
export function makeCookoffServeDestination(boundContestId = null, { requireAtDistrict = true } = {}) {
  const key = boundContestId ? `cookoff:${boundContestId}` : "cookoff";
  return {
    key,
    label: "三城大赛呈菜",
    maxFood: 1,
    wineRule: "none",
    settle(state, picks) {
      const list = Array.isArray(picks) ? picks : [];
      if (!list.length) return reject("还未从菜库拣出参赛菜品。");
      if (list.length > 1) return reject("三城大赛每场只许呈一道菜。");
      const pick = list[0];
      if (pick?.wine) return reject("三城大赛呈菜只论菜功，不另佐酒。");

      const contestId = pick?.contestId || boundContestId || findActiveCookoffId(state);
      const cur = contestId ? state?.varTree?.世界?.盛事?.[contestId] : null;
      if (!cur || cur.status !== "running" || cur?.cast?.kind !== "cookoff") {
        return reject("眼下没有正在开赛的三城厨艺大赛。");
      }

      const cityKey = cur.cast?.cityKey;
      const district = cur.cast?.district || COOKOFF_CITY_FLAVOR[cityKey]?.district || "";
      if (requireAtDistrict && state?.room?.name && district && state.room.name !== district) {
        return reject(`人不在赛场——须亲赴${district}赛区方能呈菜。`);
      }

      const stageIdx = Number(cur.clock?.stageIndex ?? 0);
      const stage = COOKOFF_STAGE_META[stageIdx];
      if (!stage) return reject("这场大赛仪程已散。");

      const board = cur.cookoff || { entries: [], prize: {} };
      if ((board.entries || []).some((e) => e.stage === stage.id)) {
        return reject(`${stage.label}已经呈过菜了——一场只许一道。`);
      }

      const gateBlock = checkCookoffAdvanceGate(state?.varTree, stageIdx, board.entries);
      if (gateBlock) return reject(gateBlock);

      const stove = readStove(state?.varTree);
      const dish = stove.dishStore.find((d) => d.seq === pick?.seq);
      if (!dish) return reject(`菜库里没有第 ${pick?.seq ?? "？"} 样菜。`);
      if ((dish.portions || 1) < 1) return reject(`「${dish.name}」份数已尽，无菜可呈。`);

      const usedSeqs = new Set((board.entries || []).map((e) => e.dishSeq));
      if (usedSeqs.has(dish.seq)) {
        return reject(`「${dish.name}」已在前一场呈过，不可一菜两赛。`);
      }

      const { judges, opponents } = rebuildCookoffPanel(cur);
      if (!judges.length) return reject("评委席尚未落座，暂不可呈菜。");

      const dishWithFacts = { ...dish, score: dish.base, tasteFacts: dishTasteFacts(dish) };
      const isFinal = stage.id === "jue";
      const panel = scoreCookoffPanel(dishWithFacts, judges, { final: isFinal });
      const oppBoard = opponents.map((o) => ({
        name: o.name,
        score: cookoffOpponentScore(contestId, stage.id, o),
      }));
      const rank = 1 + oppBoard.filter((o) => o.score > panel.score).length;
      const prize = rank === 1 ? COOKOFF_PRIZE_TABLE[stage.id] : null;
      const alreadyPaid = board.prize?.[stage.id]?.settled === true;
      const starAwarded = Boolean(prize?.star && !alreadyPaid && panel.score >= COOKOFF_STAR_FLOOR);
      const day = dayOfTime(state?.time);

      const roundEntry = {
        kind: "cookoff",
        day,
        contestId,
        cityKey,
        stage: stage.id,
        stageLabel: stage.label,
        seq: dish.seq,
        dish: dish.name,
        score: panel.score,
        rank,
        prize: prize && !alreadyPaid ? { silver: prize.silver, renown: prize.renown, star: starAwarded } : null,
      };

      const changes = {
        time: (Number(state?.time) || 0) + 1,
        varTree: (prev) => {
          const latest = prev?.世界?.盛事?.[contestId];
          if (!latest || latest.status !== "running") return prev;
          const lb = latest.cookoff || { entries: [], prize: {} };
          if ((lb.entries || []).some((e) => e.stage === stage.id)) return prev;

          const curStove = readStove(prev);
          const consumed = consumeStorePortion(curStove.dishStore, dish.seq);
          const nextDishStore = consumed ? consumed.store : curStove.dishStore;

          const ritesDone = Array.isArray(latest.ritesDone) ? latest.ritesDone : [];
          const nextRitesDone = ritesDone.includes(stage.rite) ? ritesDone : [...ritesDone, stage.rite];
          const prevMeters = latest.meters || {};
          const waterBase = Number.isFinite(prevMeters.水准) ? prevMeters.水准 : 50;
          const delta = clamp(Math.round((panel.score - 50) / 5), -20, 20);
          const nextMeters = { ...prevMeters, 水准: clamp(waterBase + delta, 0, 100) };

          const paidBefore = lb.prize?.[stage.id]?.settled === true;
          const nextCeremony = {
            ...latest,
            ritesDone: nextRitesDone,
            meters: nextMeters,
            cookoff: {
              entries: [...(lb.entries || []), {
                stage: stage.id,
                dishSeq: dish.seq,
                dishName: dish.name || "无名菜",
                score: panel.score,
                rank,
                day,
              }],
              prize: {
                ...(lb.prize || {}),
                [stage.id]: { settled: paidBefore || Boolean(prize), rank, score: panel.score },
              },
            },
          };

          const prevWorld = prev?.世界 || {};
          let vt = {
            ...(prev || {}),
            世界: {
              ...prevWorld,
              驻灶: {
                ...(prevWorld.驻灶 || {}),
                dishStore: nextDishStore,
                roundLog: [...curStove.roundLog, roundEntry],
              },
              盛事: {
                ...(prevWorld.盛事 || {}),
                [contestId]: nextCeremony,
              },
            },
          };

          if (prize && !paidBefore) {
            const renownLedger = readRenownLedger(vt);
            const nextRenown = addRenown(renownLedger, "厨名", prize.renown);
            const life = vt.世界.人生 || {};
            const nextLife = {
              ...life,
              名号: nextRenown,
              ...(stage.id === "chu" ? { 营生: { ...(life.营生 || {}), contestWin: true } } : {}),
            };
            vt = { ...vt, 世界: { ...vt.世界, 人生: nextLife } };

            if (prize.star && panel.score >= COOKOFF_STAR_FLOOR) {
              const stoveArt = { ...(vt.世界.灶艺 || {}) };
              const pin = pinTierForScores([panel.score]);
              stoveArt.余味星 = awardYuweiStars({ 世界: { 灶艺: stoveArt } }, {
                tier: pin || 1,
                avg: panel.score,
                day,
              });
              vt = { ...vt, 世界: { ...vt.世界, 灶艺: stoveArt } };
            }
          }

          return vt;
        },
      };

      if (prize && !alreadyPaid) {
        changes.char = { ...(state?.char || {}), money: (state?.char?.money || 0) + prize.silver };
      }

      const promptBundle = buildCookoffNarrativePrompt({
        cityKey,
        stageId: stage.id,
        dish,
        score: panel.score,
        rank,
        judgeScores: panel.breakdown,
        opponents: oppBoard,
        prize: prize && !alreadyPaid ? prize : null,
        starAwarded,
      });

      const logs = [{
        t: "stat",
        text: formatCookoffLog({
          cityKey,
          stageId: stage.id,
          dish,
          score: panel.score,
          rank,
          prize: prize && !alreadyPaid ? prize : null,
          starAwarded,
        }),
      }];

      return {
        changes,
        logs,
        facts: promptBundle.facts,
        promptBundle,
        cookoff: {
          contestId,
          cityKey,
          stage: stage.id,
          stageLabel: COOKOFF_STAGE_COPY[stage.id]?.label || stage.label,
          dish: dish.name,
          seq: dish.seq,
          score: panel.score,
          rank,
          opponents: oppBoard,
          judges: panel.breakdown.map((b) => ({
            name: b.judge.name,
            score: b.score,
            weight: b.judge.profile?.judgeWeight ?? 1,
            hits: b.hits,
            violations: b.violations,
          })),
          prize: prize && !alreadyPaid ? { silver: prize.silver, renown: prize.renown, starAwarded } : null,
        },
      };
    },
  };
}

export const COOKOFF_SERVE_DESTINATION = makeCookoffServeDestination();
export const COOKOFF_DESTINATION_VALID = isServeDestination(COOKOFF_SERVE_DESTINATION);
