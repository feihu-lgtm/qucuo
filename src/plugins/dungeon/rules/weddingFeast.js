// FEAST-2 PR-A 喜事成亲六阶段（设计稿 §6.1）：复用 FEAST-1 ceremony 引擎零副本。
// 本模块全部纯函数确定性：六阶段配置工厂、真实 NPC 选角（新人/宾客）、
// 参与者线账目（随礼/敬酒）、阶段仪程动作闸（真实到场+真实动作，复命才推进）。
// 零 AI——AI 只拿事实与提示词种子写叙事；写不写得出来，账都已经按规矩落完。

import { seededRand } from "../../../utils/seededRandom.js";
import { dishesMeetCookReq } from "../../../domain/rules/quests/questCookGate.js";

// ── 六阶段仪程表（设计稿 §6.1 成亲全六阶段）──────────────────────────────
// floors 直接喂 ceremony 引擎：rites 是本阶段须办的真实仪程，rooms 为限时房。
export const WEDDING_STAGES = Object.freeze([
  { id: "shuo", label: "说亲", hours: 3, rites: ["合八字", "议彩礼"], rooms: [] },
  { id: "li", label: "过礼", hours: 2, rites: ["唱礼单"], rooms: [] },
  { id: "ying", label: "迎亲", hours: 2, rites: ["挡酒", "对诗"], rooms: ["迎亲路"] },
  { id: "bai", label: "拜堂", hours: 2, rites: ["高堂礼", "敬茶"], rooms: [] },
  { id: "xi", label: "开席", hours: 3, rites: ["头菜", "三巡"], rooms: ["偏院"] },
  { id: "hui", label: "回门", hours: 2, rites: ["归宁礼"], rooms: [] },
]);

export const WEDDING_METERS = Object.freeze([
  { key: "场面", max: 100, start: 50 },
  { key: "礼数", max: 100, start: 60 },
]);

// ── 配置工厂：同一套引擎，成亲只是其中一张阶段表 ────────────────────────
export function buildWeddingConfig({ id, district, hostLabel = "主家" } = {}) {
  return {
    kind: "ceremony",
    id,
    displayName: `${district}喜事·成亲`,
    outerDistrict: district,
    anchor: "主家大门",
    bossRoom: "正堂",
    envTag: "feast",
    gridSize: 13,
    baseTier: 1,
    bossStage: "xi",
    prefixPool: ["东", "西", "南", "北", "前", "后"],
    suffixPool: ["廊", "院", "厢", "棚", "坪", "巷"],
    descPool: [
      "{name}张灯结彩，红绸挂满了门楣。",
      "{name}人声鼎沸，贺喜的宾客川流不息。",
      "{name}喜气盈门，鞭炮碎红铺了一地。",
    ],
    exitsPool: ["甲", "乙", "丙", "丁", "戊", "己"].map((n) => ({ name: `${n}门`, type: "free" })),
    puzzles: [
      { id: "w_bai_order", label: "拜堂次序" },
      { id: "w_seat_order", label: "座次编排" },
      { id: "w_toast_order", label: "敬酒次序" },
    ],
    enemies: ["闹席恶客", "讨债者", "寻仇者", "抢账箱暗流", "劫会贼匪"].map((name) => ({ name })),
    floors: WEDDING_STAGES.map((f) => ({ ...f })),
    meters: WEDDING_METERS.map((m) => ({ ...m })),
    entrances: { participant: "主家大门", artisan: "灶棚", organizer: "礼账台" },
    entrancePools: {
      participant: [
        { kind: "meet", desc: "贺客寒暄", check: null, dc: 0, outcome: "" },
        { kind: "event", desc: "随礼唱名", check: null, dc: 0, outcome: "" },
      ],
      artisan: [
        { kind: "event", desc: "灶棚起火备席", check: null, dc: 0, outcome: "" },
        { kind: "supply", desc: "采买补料", check: null, dc: 0, outcome: "" },
      ],
      organizer: [
        { kind: "event", desc: "礼账台唱礼单", check: null, dc: 0, outcome: "" },
        { kind: "appraise", desc: "核预算调安保", check: null, dc: 0, outcome: "" },
      ],
    },
    eventSeeds: ["fight", "event", "supply", "loot", "watch", "meet", "appraise", "puzzle", "checkpoint"]
      .map((kind) => ({ kind, desc: `${kind}事`, check: null, dc: 0, outcome: "" })),
    hostLabel,
  };
}

// ── 选角（真实 NPC、当时可在场、地点真实可达）──────────────────────────
// 未成年口径与 streetCrime 同族：显式 minor 标记或称谓文本命中即未成年。
const MINOR_RE = /童|娃|孩|丫头|稚|少年|少女|小姑娘|小牧|学徒/;
const textOf = (npc) => [npc?.name, npc?.title, npc?.brief, npc?.desc].filter(Boolean).join(" ");
export const isMinorNpc = (npc) => npc?.minor === true || MINOR_RE.test(textOf(npc));

// 可婚配（设计稿 §6.3 触发源）：成年为前提；具名主要人物（residentGroup 常驻）
// 还须显式开「可婚配」标记（marriageable: true），未开标记永不入选新人。
export function isMarriageableNpc(npc, { namedMajor = true } = {}) {
  if (!npc?.name || isMinorNpc(npc)) return false;
  if (namedMajor && npc.marriageable !== true) return false;
  return true;
}

const hashOf = (s) => {
  let h = 2166136261;
  for (const ch of String(s)) { h ^= ch.codePointAt(0); h = Math.imul(h, 16777619); }
  return h >>> 0;
};

/**
 * 新人配对（确定性，零固定剧本）：候选须全部过 isMarriageableNpc；
 * 同源二途——①关系标记：npc.betrothed 指名对象且双方互指、皆到场可婚；
 * ②同势力互好过线：同 faction 成年男女配对，按 seed 确定性抽签。
 * 取不到合格配对就返回 null（不出这场事），绝不硬凑。
 */
export function pairWeddingCouple(candidates, seedStr) {
  const pool = (candidates || []).filter((npc) => isMarriageableNpc(npc));
  // ①关系标记互指优先
  const byName = new Map(pool.map((n) => [n.name, n]));
  for (const npc of pool) {
    const other = npc.betrothed && byName.get(npc.betrothed);
    if (other && other.betrothed === npc.name && npc.name < other.name) {
      return { a: npc, b: other, source: "betrothed" };
    }
  }
  // ②同势力配对：同 faction 的成年可婚男女各一，seed 定序
  const men = pool.filter((n) => n.gender === "男" && n.faction);
  const women = pool.filter((n) => n.gender === "女" && n.faction);
  const pairs = [];
  for (const m of men) {
    for (const w of women) {
      if (m.faction === w.faction && m.name !== w.name) pairs.push([m, w]);
    }
  }
  if (!pairs.length) return null;
  const idx = hashOf(seedStr) % pairs.length;
  const [a, b] = pairs[idx];
  return { a, b, source: "faction" };
}

/**
 * 宾客选角：同据点真实存在且当时可在场的 NPC（排除新人与未成年行凶顾虑之外的成年人），
 * 按 seed 确定性抽 GUEST_COUNT 名。取到的都是真名真姓——空池就出空席，不造假人。
 */
export const WEDDING_GUEST_COUNT = 6;
export function castWeddingGuests(residents, coupleNames, seedStr, count = WEDDING_GUEST_COUNT) {
  const couple = new Set(coupleNames || []);
  // 宾客须为男/女真实人物——雄/雌灵兽家禽不上席（Review 0003）
  const pool = (residents || []).filter((npc) => npc?.name && !couple.has(npc.name) && !isMinorNpc(npc) && (npc.gender === "男" || npc.gender === "女"));
  if (!pool.length) return [];
  const rand = seededRand(hashOf(`wedding|guests|${seedStr}`), "wedding");
  const shuffled = [...pool].sort((a, b) => (a.name < b.name ? -1 : 1));
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled.slice(0, count).map((n) => n.name);
}

// ── 阶段仪程动作闸（真实到场 + 真实动作，复命才推进，不点击即过）──────
// 返回 null=放行；{ reason }=拦截理由。state 须含 varTree/char/room；
// ctx = { cast, ceremonyStartSeq }。到场事实从 state 推导（不可传参伪造）：
// 玩家当前据点须与盛事 cast.district 一致——不在现场，任何仪程都不许推进。

// 到场推导（唯一口径）：当前房间据点 = 喜事所在据点。
export const playerAtWedding = (state, cast) => !!state?.room?.name && state.room.name === cast?.district;

const presenceBlock = (state, ctx) => (!playerAtWedding(state, ctx?.cast) ? { reason: "人不在喜事现场，仪程办不了" } : null);

export function weddingRiteBlock(state, riteId, ctx = {}) {
  const away = presenceBlock(state, ctx);
  if (away) return away;
  const district = ctx?.cast?.district;
  switch (riteId) {
    case "合八字":
    case "唱礼单":
    case "高堂礼":
    case "敬茶":
    case "归宁礼":
    case "议彩礼":
      // 司礼类仪程：真实到场行礼即真实动作；议彩礼由主家出资（非玩家账），
      // 玩家贺客身份不摊派——真金白银的 player 代价走参与者线随礼。
      return null;
    case "挡酒": {
      // 拦门酒真喝真伤身：体魄决定扛酒成本，气血照实扣（见 weddingDrinkHpCost），
      // 气血不够喝完这轮的喝不动——闸住。hp 正形为 [现,满] 元组，兼容标量旧档。
      const cost = weddingDrinkHpCost(state?.char?.special?.["体魄"] ?? 0);
      return hpCurOf(state?.char) > cost ? null : { reason: `气血不足以再挡一轮拦门酒（需扛住${cost}点酒劲）` };
    }
    case "对诗": {
      // 对诗凭悟性才思：确定性判定（真实耗时由仪程钟落账）
      return (state?.char?.special?.["悟性"] ?? 0) >= WEDDING_POEM_WITS ? null : { reason: `悟性不足${WEDDING_POEM_WITS}，对不上拦门诗` };
    }
    case "头菜":
    case "三巡": {
      // 灶棚真做菜：复用 questCookGate——盛事开张后（seq > 激活序号）在该据点灶上
      // 真实做出的菜才算数；三巡加码要上品。
      const cookReq = { district };
      if (riteId === "三巡") cookReq.minTier = "上品";
      return dishesMeetCookReq(state?.varTree?.世界?.灶艺?.dishes, cookReq, ctx.ceremonyStartSeq ?? 0)
        ? null
        : { reason: riteId === "三巡" ? `须在${district}灶上做出上品以上的菜` : `须在${district}灶上亲手做菜` };
    }
    default:
      return { reason: `未知仪程「${riteId}」` };
  }
}

// 气血现值读取：正形 [现,满] 元组，兼容标量。
export const hpCurOf = (char) => (Array.isArray(char?.hp) ? char.hp[0] : (typeof char?.hp === "number" ? char.hp : 0));

// 挡酒气血代价：体魄越硬扛酒越省。确定性线性，clamp [6,30]。
export function weddingDrinkHpCost(body) {
  return Math.max(6, 30 - Math.max(0, Math.min(6, Math.round(Number(body) || 0))) * 4);
}

// 每件仪程真实耗时（仪程钟前进 1 时辰）：超时由引擎按草草收场扣礼数。
export const WEDDING_RITE_HOURS = 1;
export const WEDDING_POEM_WITS = 4;

// 本阶段全部仪程办完才准复命推进（有一件被闸住就整体不推进、零状态变化）。
export function weddingStageBlock(state, stageId, ctx = {}) {
  const stage = WEDDING_STAGES.find((f) => f.id === stageId);
  if (!stage) return { reason: `未知阶段「${stageId}」` };
  for (const rite of stage.rites || []) {
    const block = weddingRiteBlock(state, rite, ctx);
    if (block) return { rite, reason: block.reason };
  }
  return null;
}

// ── 参与者线（确定性账目）──────────────────────────────────────────────
// 随礼档次（银两 → 人情账权重与场面加成）：薄礼/平礼/厚礼。
export const WEDDING_GIFT_TIERS = Object.freeze([
  { key: "thin", min: 1, label: "薄礼", weight: 1, meter: 1 },
  { key: "normal", min: 5, label: "平礼", weight: 2, meter: 2 },
  { key: "thick", min: 20, label: "厚礼", weight: 4, meter: 4 },
]);

export function weddingGiftTier(amount) {
  if (!Number.isFinite(amount) || amount < 1) return null;
  let hit = WEDDING_GIFT_TIERS[0];
  for (const tier of WEDDING_GIFT_TIERS) if (amount >= tier.min) hit = tier;
  return hit;
}

// 敬酒：三巡内每敬一杯，按对象身份定人情分量（确定性，无骰子）；
// 喝醉与否看体魄——敬酒本身是社交动作不是赌命。
export function weddingToastFavor(targetImportance) {
  return Math.max(1, Math.min(5, Math.round(Number(targetImportance) || 1)));
}
