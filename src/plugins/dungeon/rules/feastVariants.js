// FEAST-2 PR-B 六类红事变体（设计稿 §6.1「复用同一套引擎，换阶段表与压轴」）：
//   寿宴/满月酒/开业大典/拜师宴/出师宴/比武招亲。
// 全部确定性纯函数：阶段表、配置工厂（过 validateCeremonyConfig 同一把校验）、
// 真实 NPC 选角、仪程动作闸（真实到场+真实动作，复用灶闸/气血/悟性，不点击即过）。
// 零 AI——AI 只写叙事；比武招亲擂台不另写战斗，招式胜负走 gauntlet 引擎（见 features 层）。

import { seededRand } from "../../../utils/seededRandom.js";
import { dishesMeetCookReq } from "../../../domain/rules/quests/questCookGate.js";
import { isMinorNpc, hpCurOf, weddingDrinkHpCost, WEDDING_POEM_WITS } from "./weddingFeast.js";

// ── 六变体阶段表 ──────────────────────────────────────────────────────
// 每变体 3 段（floors 2–8 合规），rites 为本阶段须办的真实仪程。
export const VARIANT_STAGES = Object.freeze({
  shou: Object.freeze([
    { id: "ying", label: "迎宾", hours: 2, rites: ["拜寿礼"], rooms: [] },
    { id: "xi", label: "开席", hours: 3, rites: ["寿面", "三巡"], rooms: ["偏院"] },
    { id: "san", label: "散福", hours: 1, rites: ["谢客礼"], rooms: [] },
  ]),
  manyue: Object.freeze([
    { id: "xi3", label: "洗三", hours: 2, rites: ["洗儿礼"], rooms: [] },
    { id: "xi", label: "开席", hours: 3, rites: ["红蛋席", "三巡"], rooms: ["偏院"] },
    { id: "song", label: "送客", hours: 1, rites: ["谢礼"], rooms: [] },
  ]),
  kaiye: Object.freeze([
    { id: "zhang", label: "开张", hours: 2, rites: ["剪彩", "鸣炮"], rooms: [] },
    { id: "xi", label: "宴客", hours: 3, rites: ["头菜", "三巡"], rooms: ["偏院"] },
    { id: "xie", label: "谢宾", hours: 1, rites: ["谢宾礼"], rooms: [] },
  ]),
  baishi: Object.freeze([
    { id: "bai", label: "拜师", hours: 2, rites: ["敬师茶", "立门规"], rooms: [] },
    { id: "xi", label: "开席", hours: 2, rites: ["头菜"], rooms: [] },
    { id: "cheng", label: "礼成", hours: 1, rites: ["谢师礼"], rooms: [] },
  ]),
  chushi: Object.freeze([
    { id: "chu", label: "出师", hours: 2, rites: ["谢师礼", "传艺礼"], rooms: [] },
    { id: "xi", label: "开席", hours: 3, rites: ["头菜", "三巡"], rooms: ["偏院"] },
    { id: "xing", label: "壮行", hours: 1, rites: ["壮行酒"], rooms: [] },
  ]),
  biwu: Object.freeze([
    { id: "tai", label: "登台", hours: 2, rites: ["立擂"], rooms: [] },
    { id: "wu", label: "比武", hours: 4, rites: ["擂台"], rooms: ["擂台场"] },
    { id: "ding", label: "定亲", hours: 1, rites: ["定亲礼"], rooms: [] },
  ]),
});

export const VARIANT_KINDS = Object.freeze(Object.keys(VARIANT_STAGES));

export const VARIANT_LABELS = Object.freeze({
  shou: "寿宴", manyue: "满月酒", kaiye: "开业大典",
  baishi: "拜师宴", chushi: "出师宴", biwu: "比武招亲",
});

// 各变体第二位计量条（第一条恒为礼数——validateCeremonyConfig 硬契约）。
const SECOND_METERS = Object.freeze({
  shou: "寿数", manyue: "喜气", kaiye: "财气",
  baishi: "敬意", chushi: "情谊", biwu: "名头",
});

// 各变体描述池（提示词种子性质的场所白描事实，非玩家可见正文——正文 AI 现写）。
const DESC_POOLS = Object.freeze({
  shou: ["{name}寿幛高挂，红烛映着满堂贺客。", "{name}寿桃寿面摆开，晚辈轮番上前拜寿。", "{name}喜气融融，寿星的笑声不断。"],
  manyue: ["{name}红蛋堆成小山，亲朋挤满了院子。", "{name}洗三的艾草水还冒着热气。", "{name}道喜声不断，襁褓中的娃娃睡得正香。"],
  kaiye: ["{name}金字招牌披红挂彩，鞭炮碎红铺了满街。", "{name}贺联盈门，道贺的商户络绎不绝。", "{name}新张大吉，掌柜的笑得合不拢嘴。"],
  baishi: ["{name}香案设下，拜师帖端端正正供在正中。", "{name}同门齐聚，等着看新徒弟敬茶。", "{name}肃穆中透着喜气，门规簿摊在案上。"],
  chushi: ["{name}酒席开张，出师帖在师傅手里攥着。", "{name}同门都来送行，酒气里带着不舍。", "{name}徒弟的行李就搁在门边，前程在即。"],
  biwu: ["{name}擂台披红，彩头聘礼堆在台上招人眼。", "{name}看热闹的人围了里三层外三层。", "{name}比武招亲的红幡迎风猎猎作响。"],
});

// ── 配置工厂：与成亲同一把校验（validateCeremonyConfig），换阶段表与门面 ──
export function buildVariantConfig(kind, { id, district, hostLabel = "主家" } = {}) {
  const stages = VARIANT_STAGES[kind];
  if (!stages) throw new TypeError(`未知红事变体: ${kind}`);
  const label = VARIANT_LABELS[kind];
  return {
    kind: "ceremony",
    id,
    displayName: `${district}喜事·${label}`,
    outerDistrict: district,
    anchor: "主家大门",
    bossRoom: "正堂",
    envTag: "feast",
    gridSize: 13,
    baseTier: 1,
    bossStage: "xi" in Object.fromEntries(stages.map((s) => [s.id, 1])) ? "xi" : stages[Math.floor(stages.length / 2)].id,
    variant: kind,
    prefixPool: ["东", "西", "南", "北", "前", "后"],
    suffixPool: ["廊", "院", "厢", "棚", "坪", "巷"],
    descPool: DESC_POOLS[kind],
    exitsPool: ["甲", "乙", "丙", "丁", "戊", "己"].map((n) => ({ name: `${n}门`, type: "free" })),
    puzzles: [
      { id: `${kind}_order`, label: "仪程次序" },
      { id: `${kind}_seat`, label: "座次编排" },
      { id: `${kind}_toast`, label: "敬酒次序" },
    ],
    enemies: ["闹席恶客", "讨债者", "寻仇者", "抢账箱暗流", "劫会贼匪"].map((name) => ({ name })),
    floors: stages.map((f) => ({ ...f })),
    meters: [
      { key: "礼数", max: 100, start: 60 },
      { key: SECOND_METERS[kind], max: 100, start: 50 },
    ],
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
      .map((k) => ({ kind: k, desc: `${k}事`, check: null, dc: 0, outcome: "" })),
    hostLabel,
  };
}

// ── 选角（真实 NPC、当时可在场）────────────────────────────────────────
const hashOf = (s) => {
  let h = 2166136261;
  for (const ch of String(s)) { h ^= ch.codePointAt(0); h = Math.imul(h, 16777619); }
  return h >>> 0;
};

const textOf = (npc) => [npc?.name, npc?.title, npc?.brief, npc?.desc].filter(Boolean).join(" ");

// 长者口径（零年龄机制——只认称谓文本，不设年龄字段）：老/婆/爷/翁/太/长者。
const ELDER_RE = /老|婆|爷|翁|太|长者|婆婆|公公/;
export const isElderNpc = (npc) => !!npc?.name && !isMinorNpc(npc) && (npc.gender === "男" || npc.gender === "女") && ELDER_RE.test(textOf(npc));

// 商贾口径：tradeStyle 或称谓带商/贾/号/掌柜/东家。
const MERCHANT_RE = /商|贾|掌柜|东家|老板|庄主/;
export const isMerchantNpc = (npc) => !!npc?.name && !isMinorNpc(npc) && (npc.gender === "男" || npc.gender === "女")
  && (!!npc?.tradeStyle || MERCHANT_RE.test(textOf(npc)));

// 可婚配女眷（比武招亲主角）：成年、女、具名主要人物须开 marriageable 标记。
export const isBiwuBrideNpc = (npc) => !!npc?.name && !isMinorNpc(npc) && npc.gender === "女" && npc.marriageable === true;

const pickSeeded = (pool, seedStr) => {
  if (!pool.length) return null;
  return pool[hashOf(seedStr) % pool.length];
};

const shuffledNames = (pool, seedStr, count) => {
  const rand = seededRand(hashOf(`variant|guests|${seedStr}`), "variant");
  const arr = [...pool].sort((a, b) => (a.name < b.name ? -1 : 1));
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr.slice(0, count).map((n) => n.name);
};

export const VARIANT_GUEST_COUNT = 6;

/**
 * 变体选角（确定性，取不到就返回 null 不出这场事）：
 *   shou   寿星=长者 NPC；manyue 主角=新人夫妇（由调用方传入 couple，来自真实婚账）；
 *   kaiye 东家=商贾 NPC；baishi/chushi 主角=师傅（玩家拜师/出师的真实师傅，调用方传入）；
 *   biwu   主角=可婚配女眷。
 * 宾客一律同据点成年男/女真实人物（雄/雌灵兽不上席，与成亲同口径）。
 */
export function castVariant(kind, { residents = [], seedStr = "", protagonistName = null, coupleNames = null } = {}) {
  const adults = (residents || []).filter((npc) => npc?.name && !isMinorNpc(npc) && (npc.gender === "男" || npc.gender === "女"));
  let protagonist = null;
  if (protagonistName) {
    protagonist = protagonistName; // 调用方溯源给定（满月夫妇/拜师师傅），此处不再猜
  } else if (kind === "shou") {
    protagonist = pickSeeded(adults.filter(isElderNpc), `shou|${seedStr}`)?.name || null;
  } else if (kind === "kaiye") {
    protagonist = pickSeeded(adults.filter(isMerchantNpc), `kaiye|${seedStr}`)?.name || null;
  } else if (kind === "biwu") {
    protagonist = pickSeeded(adults.filter(isBiwuBrideNpc), `biwu|${seedStr}`)?.name || null;
  }
  if (!protagonist && !coupleNames?.length) return null;
  const exclude = new Set([protagonist, ...(coupleNames || [])].filter(Boolean));
  const guests = shuffledNames(adults.filter((n) => !exclude.has(n.name)), seedStr, VARIANT_GUEST_COUNT);
  return { protagonist, coupleNames: coupleNames || null, guests };
}

// ── 仪程动作闸（真实到场+真实动作，复命才推进）─────────────────────────
// 到场口径与成亲一致：当前房间据点 = 喜事所在据点。
export const playerAtVariant = (state, cast) => !!state?.room?.name && state.room.name === cast?.district;

// 灶类仪程集合：须在该据点灶上真实做菜（seq 晚于开张序号）。
const COOK_RITES = new Set(["头菜", "红蛋席", "寿面", "豆腐饭"]);
// 酒类仪程：真喝真扣气血。
const DRINK_RITES = new Set(["三巡", "壮行酒"]);
// 诗才仪程：悟性门槛。
const POEM_RITES = new Set();

export function variantRiteBlock(state, kind, riteId, ctx = {}) {
  if (!playerAtVariant(state, ctx?.cast)) return { reason: "人不在喜事现场，仪程办不了" };
  const district = ctx?.cast?.district;
  // 三巡与灶类仪程同闸：灶棚真实做菜（三巡加码上品），与成亲同一口径。
  if (COOK_RITES.has(riteId) || riteId === "三巡") {
    const cookReq = { district };
    if (riteId === "三巡") cookReq.minTier = "上品";
    return dishesMeetCookReq(state?.varTree?.世界?.灶艺?.dishes, cookReq, ctx.ceremonyStartSeq ?? 0)
      ? null
      : { reason: riteId === "三巡" ? `须在${district}灶上做出上品以上的菜` : `须在${district}灶上亲手做菜` };
  }
  if (DRINK_RITES.has(riteId)) {
    const cost = weddingDrinkHpCost(state?.char?.special?.["体魄"] ?? 0);
    return hpCurOf(state?.char) > cost ? null : { reason: `气血不足以再饮这一轮（需扛住${cost}点酒劲）` };
  }
  if (POEM_RITES.has(riteId)) {
    return (state?.char?.special?.["悟性"] ?? 0) >= WEDDING_POEM_WITS ? null : { reason: `悟性不足${WEDDING_POEM_WITS}` };
  }
  if (riteId === "擂台") {
    // 比武招亲擂台：须真实打赢 gauntlet 车轮战（feat 层落 cast.gauntletWon，引擎不另写）。
    return ctx?.cast?.gauntletWon === true ? null : { reason: "擂台未分胜负——须上台真实打赢车轮战" };
  }
  // 司礼类仪程（拜寿礼/谢客礼/洗儿礼/谢礼/剪彩/鸣炮/谢宾礼/敬师茶/立门规/谢师礼/
  // 传艺礼/立擂/定亲礼/寿面之外的杂项）：真实到场行礼即真实动作，放行。
  const KNOWN_RITES = new Set([
    "拜寿礼", "谢客礼", "洗儿礼", "谢礼", "剪彩", "鸣炮", "谢宾礼",
    "敬师茶", "立门规", "谢师礼", "传艺礼", "立擂", "定亲礼",
    // FEAST-5a 白事司礼仪程（发丧帖/设灵堂/烧纸哭丧/道场诵经/摔丧盆/抬棺起灵/安葬礼/宣读遗嘱）：
    // 真实到场行礼即真实动作放行；豆腐饭走灶闸（COOK_RITES）。
    "发丧帖", "设灵堂", "烧纸哭丧", "道场诵经", "摔丧盆", "抬棺起灵", "安葬礼", "宣读遗嘱",
  ]);
  if (KNOWN_RITES.has(riteId)) return null;
  return { reason: `未知仪程「${riteId}」` };
}
