// FEAST-6 PR-C 三城厨艺大赛（设计稿 §8/§9/§12.2-17，锦官城·天府百味大比 /
// 天都镇·三江药膳奇厨赛 / 打箭炉·康巴烈火茶马宴）。全部确定性纯函数，零 AI：
//   · 复用 ceremony 副本外壳（kind:"ceremony" 同一把 validateCeremonyConfig 校验），
//     三阶段 floors=初赛→正赛→决赛，不另造赛事系统；
//   · 评委/对手全部取真实在世 NPC（ceremonyNpcAvailable 同口径：死亡/离场/入队剔除），
//     评委席档案 deriveFeastProfile（judgeWeight/scoringBias/critiqueVoice）只读推导；
//   · 玩家呈菜只认本届开赛后、赛场所在据点灶上真做出的菜（灶艺 dishSeq 流水），每菜只计一次；
//   · 对手分 chefTier 基准 + hash 种子波动，固定种子可复现；
//   · 晋级闸读真实营生（readLivelihood）与厨名（readRenownLedger），不写死。
// creative 维无对应 parts 恒 0（裁定口径，不另造维度）。

import { deriveFeastProfile } from "../../../domain/rules/kitchen/culinaryProfile.js";
import { CHEF_ROSTER } from "../../../domain/rules/kitchen/chefRoster.js";
import { readLivelihood, livelihoodRank } from "../../../domain/rules/life/livelihood.js";
import { readRenownLedger } from "../../../domain/rules/life/renown.js";

const hashOf = (s) => {
  let h = 2166136261;
  for (const ch of String(s)) { h ^= ch.codePointAt(0); h = Math.imul(h, 16777619); }
  return h >>> 0;
};

// ── 三城赛历与配置 ────────────────────────────────────────────────────
// 固定赛历：30 日一轮，三城错峰（锦官城 0 / 天都镇 10 / 打箭炉 20），
// 当日 hash 不再摇晃——赛历日是常量表，谁查都是同一天。
export const COOKOFF_CYCLE_DAYS = 30;
export const COOKOFF_CITIES = Object.freeze({
  jinguan: Object.freeze({ district: "锦官城", label: "天府百味大比", offset: 0 }),
  tiandu: Object.freeze({ district: "天都镇", label: "三江药膳奇厨赛", offset: 10 }),
  dajianlu: Object.freeze({ district: "打箭炉", label: "康巴烈火茶马宴", offset: 20 }),
});
export const COOKOFF_CITY_KEYS = Object.freeze(Object.keys(COOKOFF_CITIES));

export const cookoffIdOf = (cityKey, day) => `cookoff_${cityKey}_${day}`;
export const isCookoffDay = (cityKey, day) =>
  ((day - COOKOFF_CITIES[cityKey].offset) % COOKOFF_CYCLE_DAYS + COOKOFF_CYCLE_DAYS) % COOKOFF_CYCLE_DAYS === 0;

// 三阶段仪程表：呈菜是每段唯一仪程（玩家不呈，草草收场扣礼数由引擎统一口径）。
export const COOKOFF_STAGES = Object.freeze([
  Object.freeze({ id: "chu", label: "初赛", hours: 4, rites: ["初赛呈菜"], rooms: ["初赛灶台"] }),
  Object.freeze({ id: "zheng", label: "正赛", hours: 4, rites: ["正赛呈菜"], rooms: ["正赛灶台"] }),
  Object.freeze({ id: "jue", label: "决赛", hours: 4, rites: ["决赛呈菜"], rooms: [] }),
]);

// 彩头定额（裁定②：确定性常量，不读玩家/AI 任何金额字段）。
export const COOKOFF_PRIZE_SILVER = Object.freeze({ chu: 50, zheng: 200, jue: 500 });
export const COOKOFF_RENOWN = Object.freeze({ chu: 30, zheng: 60, jue: 100 });
export const COOKOFF_STAR_MIN_SCORE = 85; // 决赛夺魁且席评≥85 授余味鱼尾银簪（既有通道）

// 晋级闸：初赛人人可报；正赛须主厨阶或厨名「名动川西」（§2.3 表口径）；
// 决赛须正赛名次前 2。名次闸在 contestAdvanceBlock 统一判。
export const ZHENG_RANK_GATE = 3; // 初赛前 3 晋级正赛
export const JUE_RANK_GATE = 2;   // 正赛前 2 晋级决赛
const ZHENG_LIVELIHOOD_RANK = 4;  // 主厨
const ZHENG_RENOWN_FLOOR = 650;   // 名动川西

const DESC_POOL = [
  "{name}彩棚高搭，参赛的厨子们早早就在灶台前忙活开了。",
  "{name}评委席上一排太师椅，围观的人挤得里三层外三层。",
  "{name}锅气蒸腾，香味顺着风飘出半条街。",
];

export function buildCookoffConfig(cityKey, { id } = {}) {
  const city = COOKOFF_CITIES[cityKey];
  if (!city) throw new TypeError(`未知赛事城: ${cityKey}`);
  return {
    kind: "ceremony",
    id,
    displayName: `${city.district}·${city.label}`,
    outerDistrict: city.district,
    anchor: "赛场大门",
    bossRoom: "决赛灶台",
    envTag: "feast",
    gridSize: 13,
    baseTier: 1,
    bossStage: "jue",
    variant: "cookoff",
    prefixPool: ["东", "西", "南", "北", "前", "后"],
    suffixPool: ["棚", "廊", "院", "厢", "坪", "巷"],
    descPool: DESC_POOL,
    exitsPool: ["甲", "乙", "丙", "丁", "戊", "己"].map((n) => ({ name: `${n}门`, type: "free" })),
    puzzles: [
      { id: "cookoff_order", label: "上菜次序" },
      { id: "cookoff_seat", label: "评委座次" },
      { id: "cookoff_heat", label: "火候调度" },
    ],
    enemies: ["闹场恶客", "砸灶泼皮", "捣乱暗流", "偷菜贼", "滋事醉汉"].map((name) => ({ name })),
    floors: COOKOFF_STAGES.map((f) => ({ ...f })),
    meters: [
      { key: "礼数", max: 100, start: 60 },
      { key: "水准", max: 100, start: 50 },
    ],
    entrances: { participant: "赛场大门", artisan: "选手灶棚", organizer: "评委席" },
    entrancePools: {
      participant: [
        { kind: "meet", desc: "看客寒暄", check: null, dc: 0, outcome: "" },
        { kind: "event", desc: "报名唱名", check: null, dc: 0, outcome: "" },
      ],
      artisan: [
        { kind: "event", desc: "灶棚起火备赛", check: null, dc: 0, outcome: "" },
        { kind: "supply", desc: "采买补料", check: null, dc: 0, outcome: "" },
      ],
      organizer: [
        { kind: "event", desc: "评委席验票", check: null, dc: 0, outcome: "" },
        { kind: "appraise", desc: "核赛程定名次", check: null, dc: 0, outcome: "" },
      ],
    },
    eventSeeds: ["fight", "event", "supply", "loot", "watch", "meet", "appraise", "puzzle", "checkpoint"]
      .map((k) => ({ kind: k, desc: `${k}事`, check: null, dc: 0, outcome: "" })),
    hostLabel: "赛事主办",
  };
}

// ── 评委席与对手池（真实在世 NPC）────────────────────────────────────
// 厨侠谱成员转 deriveFeastProfile 可读的 npc 形态——role 文本进 title 让推导链吃得到。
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

// 评委池：厨侠谱全部（余味「三城大赛首席评委」三城巡回）+ 本城驻场评委腔 NPC，
// 按 judgeWeight 降序、名字排序定席次。availability 由调用方用同一滤子先筛。
export function contestJudges(cityKey, { residents = [], roster = CHEF_ROSTER } = {}) {
  const district = COOKOFF_CITIES[cityKey]?.district || "";
  const pool = [];
  for (const c of roster) {
    const npc = rosterAsNpc(c);
    const prof = deriveFeastProfile(npc);
    if (prof.role === "judge") pool.push({ name: c.name, profile: prof, source: "roster" });
  }
  for (const n of residents) {
    const prof = deriveFeastProfile(n);
    if (prof.role === "judge" && !pool.some((p) => p.name === n.name)) {
      pool.push({ name: n.name, profile: prof, source: "resident" });
    }
  }
  return pool
    .sort((a, b) => (b.profile.judgeWeight - a.profile.judgeWeight) || (a.name < b.name ? -1 : 1))
    .slice(0, 3);
}

// 对手池：本城关联厨侠（districts 含赛场城）非评委者 + 本城驻场 contestant/host 腔
// （掌柜楼主都是吃这碗饭的），至多 4 名。chefTier 即推导厨阶。
export function contestOpponents(cityKey, { residents = [], roster = CHEF_ROSTER, judgeNames = [] } = {}) {
  const district = COOKOFF_CITIES[cityKey]?.district || "";
  const excluded = new Set(judgeNames);
  const pool = [];
  for (const c of roster) {
    if (excluded.has(c.name)) continue;
    if (!(c.districts || []).includes(district)) continue;
    const prof = deriveFeastProfile(rosterAsNpc(c));
    pool.push({ name: c.name, profile: prof, source: "roster" });
  }
  for (const n of residents) {
    if (excluded.has(n.name) || pool.some((p) => p.name === n.name)) continue;
    const prof = deriveFeastProfile(n);
    if (prof.role === "contestant" || prof.role === "host") {
      pool.push({ name: n.name, profile: prof, source: "resident" });
    }
  }
  return pool
    .sort((a, b) => (b.profile.chefTier - a.profile.chefTier) || (a.name < b.name ? -1 : 1))
    .slice(0, 4);
}

// 对手得分：chefTier 基准 + hash(赛事|阶段|名字) 种子波动 ±8，可复现零骰子外泄。
const TIER_BASE = Object.freeze({ 1: 45, 2: 55, 3: 65, 4: 75, 5: 85 });
export function opponentScore(contestId, stageId, opponent) {
  const base = TIER_BASE[opponent?.profile?.chefTier] ?? TIER_BASE[2];
  const swing = (hashOf(`${contestId}|${stageId}|${opponent?.name}`) % 17) - 8;
  return Math.max(0, Math.min(100, base + swing));
}

// ── 玩家呈菜评分 ─────────────────────────────────────────────────────
// 评委打分：parts 五维按 scoringBias 加权（偏重维权重 1+bias），口味命中 +5/+3/+4、
// 犯忌 -15（与宴席同常量族，不另造）；决赛按 judgeWeight 加权平均，前两场简单平均。
const DIM_KEY_MAP = Object.freeze({ ext: "external", int: "internal", diff: "difficulty", syn: "synergy", pot: "pot" });
const FLAVOR_HIT = 5, TECH_HIT = 3, CRAVING_HIT = 4, TABOO_PENALTY = 15;

export function judgeDishScore(dish, judgeProfile) {
  const parts = dish?.parts || null;
  const bias = judgeProfile?.scoringBias || {};
  let weighted = 0, weights = 0;
  for (const [bk, pk] of Object.entries(DIM_KEY_MAP)) {
    const w = 1 + (Number(bias[bk]) || 0);
    // 旧流水无 parts：只吃 total 基础分（裁定④），不猜维度
    const v = parts ? (Number(parts[pk]) || 0) : (Number(dish?.score) || 0);
    weighted += v * w;
    weights += w;
  }
  let score = weights ? weighted / weights : (Number(dish?.score) || 0);
  const flavors = new Set(judgeProfile?.flavors || []);
  const techs = new Set(judgeProfile?.techs || []);
  const cravings = new Set(judgeProfile?.cravings || []);
  const taboos = new Set(judgeProfile?.taboos || []);
  if (dish?.flavorId && flavors.has(dish.flavorId)) score += FLAVOR_HIT;
  if (dish?.techniqueId && techs.has(dish.techniqueId)) score += TECH_HIT;
  for (const m of dish?.materials || []) {
    const name = typeof m === "object" ? m?.name : m;
    if (name && cravings.has(name)) score += CRAVING_HIT;
  }
  // 犯忌复用 dishTasteFacts 三性（荤腥/辣/酒）——调用方传入的 dish 须带 tasteFacts，缺省不扣不猜
  const tf = dish?.tasteFacts || null;
  if (tf) {
    if (tf.meat && taboos.has("荤腥")) score -= TABOO_PENALTY;
    if (tf.spicy && taboos.has("辣")) score -= TABOO_PENALTY;
    if (tf.alcohol && taboos.has("酒")) score -= TABOO_PENALTY;
  }
  return Math.max(0, Math.min(100, Math.round(score)));
}

// 全席评委综评：决赛按 judgeWeight 加权，初/正赛简单平均。评委席空→0（取不到评委不开赛，
// 此处兜底不炸）。
export function panelScore(dish, judges, { final = false } = {}) {
  if (!judges?.length) return 0;
  if (!final) {
    return Math.round(judges.reduce((acc, j) => acc + judgeDishScore(dish, j.profile), 0) / judges.length);
  }
  let sum = 0, wsum = 0;
  for (const j of judges) {
    const w = Number(j.profile?.judgeWeight) || 1;
    sum += judgeDishScore(dish, j.profile) * w;
    wsum += w;
  }
  return Math.round(sum / wsum);
}

// 玩家名次：1 + 得分严格高于玩家的对手数。
export function playerRank(playerScore, contestId, stageId, opponents) {
  return 1 + (opponents || []).filter((o) => opponentScore(contestId, stageId, o) > playerScore).length;
}

// 呈菜选菜：只认本届开赛后（seq > cast.dishSeqMark）、赛场所在据点、尚未被此前呈菜
// 用过的最高分的菜。dishSeq 单调序号账——账上没有就是没做。
export function pickEntryDish(dishes, { district, seqFloor, usedSeqs = [] } = {}) {
  const used = new Set(usedSeqs);
  return (dishes || [])
    .filter((d) => d && typeof d.seq === "number" && d.seq > seqFloor && d.district === district && !used.has(d.seq))
    .sort((a, b) => (b.score - a.score) || (a.seq - b.seq))[0] || null;
}

// 晋级闸：返回 null 可进本阶段，否则中文原因。entries 为本赛事玩家已结各场
// [{stage, rank, score}]；stageIdx 1=正赛 2=决赛。营生/厨名读真实账。
export function contestAdvanceBlock(varTree, stageIdx, entries) {
  if (stageIdx <= 0) return null;
  const prev = (entries || []).filter((e) => e && typeof e.rank === "number");
  if (stageIdx === 1) {
    const chu = prev.find((e) => e.stage === "chu");
    if (!chu) return "初赛未上榜，正赛进不了";
    if (chu.rank > ZHENG_RANK_GATE) return `初赛只得第${chu.rank}名，正赛要前${ZHENG_RANK_GATE}名`;
    const lv = readLivelihood(varTree);
    const renown = readRenownLedger(varTree)?.厨名 ?? 0;
    const rank = livelihoodRank(lv);
    if (rank < ZHENG_LIVELIHOOD_RANK && renown < ZHENG_RENOWN_FLOOR) {
      return "正赛门槛：厨行主厨阶或厨名「名动川西」，两样都不沾边";
    }
    return null;
  }
  const zheng = prev.find((e) => e.stage === "zheng");
  if (!zheng) return "正赛未上榜，决赛进不了";
  if (zheng.rank > JUE_RANK_GATE) return `正赛只得第${zheng.rank}名，决赛要前${JUE_RANK_GATE}名`;
  return null;
}

// 彩头档（纯表查询）：玩家该场夺冠才发。
export function prizeFor(stageId, rank) {
  if (rank !== 1) return null;
  return {
    silver: COOKOFF_PRIZE_SILVER[stageId] || 0,
    renown: COOKOFF_RENOWN[stageId] || 0,
    star: stageId === "jue",
  };
}
