// 程序化民间委托（设计稿《随机支线委托与开源奖励生成》第二节，按第十节修订：先上能玩的两类）。
//
// 告示栏每三日换一批，每块榜挂三张。全部从真实活世界抽，不凭空造人造物：
//   · 委托人：本据点与相邻据点的在世驻场（非兽、能开口、未阵亡）；
//   · 惩戒（punish）的对象：只挑滑头、恶汉、亡命徒一类（opportunist / lustful 原型且名号或门户带凶相），
//     等级不过 3——不会让玩家去打老村长、伙房阿婶；
//   · 取物（fetch）的东西：本据点或相邻据点铺子里天天在架的白、绿品杂物（固定货架、不设声望门槛与限购，
//     势力铺和每日轮换的货架都不算），跑一趟一定办得成；
//   · 报酬：从委托人此刻还带在身上的东西里挑（随身交易台账划走的不算），品阶不过他的身家上限，
//     按行当偏好加权；接单当刻把那一件押下（记进台账，不再上货架、不再被偷），交差时原件交到玩家手上。
//   · 对手要真能见到：住在上锁内室里的人，玩家眼下走不进去就不出这张单子。
// 七维修正只做看得见的两处（第十节修订二）：气运 8 起成色抬一档、智谋 7 起赏钱多两成——都写在告示栏卡片上。
// 每块榜三张里保底一张反差变体委托（QUIRK_VARIANTS），报酬破格出箱底。
// 卡片上的标题、事由、箱底报酬名与来历一律由说书人现写；这里只出事实。
// 全程 seededRand，同一块榜同一窗口重放一致；接单时把整张单子存成快照，交差只认快照。
// 单子编号按内容取（据点 + 窗口 + 类别 + 委托人 + 对象），程序化的两张先抽、与反差单互不牵连：
// 交掉一张反差单换上来的只是反差那一格，另外两张原样不动。
import { seededRand } from "../../../utils/seededRandom.js";
import { RESIDENT_NPCS } from "../../data/npc/residentNpcs.js";
import { QUCUO_MAP } from "../../data/map/qucuoMap.js";
import { BUILDINGS_BY_LOCATION } from "../../data/buildings/qucuoBuildings.js";
import { QUCUO_SHOPS } from "../../data/shops/shopCatalog.js";
import { slainNames } from "../combat/lethal.js";
import { FACTION_SHOP_KEYS } from "../../data/shops/factionShopKeys.js";
import { SHOP_PROFILE } from "../../data/items/regionMap.js";
import { CATALOG_INDEX, makeItemSmart } from "../../data/items/catalog.js";
import { makeItem, priceForQuality, statsForQuality } from "../economy/equipment.js";
import { npcTradeOf } from "../npc/npcTrade.js";
import { INNER_MAP, getResidentRoomForNpc, isInnerRoomReachable } from "../map/innerMap.js";
import { buildingClosedReason } from "../economy/strongholdGate.js";

export const COMMISSION_WINDOW_DAYS = 3;
export const COMMISSIONS_PER_BOARD = 3;
export const MAX_ACTIVE_COMMISSIONS = 5;

const QUALITY = ["白", "绿", "蓝", "紫", "橙", "红"];
const qIndex = (q) => Math.max(0, QUALITY.indexOf(q));

// 委托人身家上限：等级 1 最多拿得出绿品，2 蓝，3 紫，4 起橙（npcCarry levelCap 同口径）
const capOfLevel = (lv) => QUALITY[Math.min(4, Math.max(1, Number(lv) || 1))];

// 行当偏好（第四节赐物画像的轻量版）：按名号认行当，给各品类加权；认不出的按市井百姓
const GIFT_PROFILES = [
  { re: /铁匠|铁铺|镖|武馆|教头|护院|守卫|头目/, weight: { weapon: 5, armor: 4, accessory: 1, misc: 1 } },
  { re: /厨|饭馆|酒|茶|伙房|食|灶/, weight: { weapon: 0, armor: 0, accessory: 1, misc: 6 } },
  { re: /掌柜|商|账房|当铺|富|员外/, weight: { weapon: 1, armor: 1, accessory: 5, misc: 3 } },
  { re: /郎中|药|医|蛊|毒/, weight: { weapon: 0, armor: 0, accessory: 1, misc: 6 } },
];
const DEFAULT_PROFILE = { weapon: 1, armor: 1, accessory: 2, misc: 5 };
const profileOf = (title = "") => GIFT_PROFILES.find((p) => p.re.test(title))?.weight || DEFAULT_PROFILE;

const ROUGH_RE = /恶|匪|贼|混混|喽啰|亡命|滑头|血刀|鹞子|打手|泼皮/;
const isRoughTarget = (n) => !n.beast && ["opportunist", "lustful"].includes(n.archetype)
  && ROUGH_RE.test(`${n.title || ""}${n.faction || ""}${n.brief || ""}`) && (Number(n.levelCap) || 1) <= 3;

/** 据点与它的相邻据点（地图出口一步） */
export function districtsAround(district) {
  const out = new Set([district]);
  for (const [name, node] of Object.entries(QUCUO_MAP)) {
    const exits = Object.values(node?.exits || {});
    if (name === district) exits.forEach((d) => out.add(d));
    else if (exits.includes(district)) out.add(name);
  }
  return [...out].filter((d) => RESIDENT_NPCS[d] || BUILDINGS_BY_LOCATION[d]);
}

// 天天在架的货架：固定货架（fixedShelf）与没进四池轮换档案的老铺子才按 items 原样出货；
// 四池轮换的铺子每天从 catalog 另抽，势力铺按声望、入门、限购现算——这两类都不保证买得到（Devin Review #989）。
const FACTION_SHOPS = new Set(FACTION_SHOP_KEYS);
export function stableShelfOf(shopKey) {
  const shop = shopKey && QUCUO_SHOPS[shopKey];
  if (!shop || FACTION_SHOPS.has(shopKey)) return [];
  if (!shop.fixedShelf && SHOP_PROFILE[shopKey]) return [];
  // 黑市入夜才开柜的、标明不卖的也不算：白天去就买不着
  return (shop.items || []).filter((it) => it?.name && it.minRep == null && !it.member && !it.limit && !it.limitOnce
    && !it.nightOnly && !it.notForSale);
}

// 藏在上锁内室里的铺子（如渡鸦暗市）：玩家眼下进不去，就不把它的货挂上取物单（Devin Review #995）
function canReachBuilding(district, buildingId, reach) {
  const rooms = INNER_MAP[district]?.rooms;
  if (!rooms || !buildingId) return true;
  const matched = Object.entries(rooms).find(([, r]) => r?.buildingId === buildingId);
  return !matched || isInnerRoomReachable(district, matched[0], reach);
}

function shopItemsAround(districts, reach = {}) {
  const out = [];
  for (const d of districts) {
    for (const b of BUILDINGS_BY_LOCATION[d] || []) {
      if (!canReachBuilding(d, b.id, reach)) continue;
      for (const it of stableShelfOf(b.shopKey)) {
        if (it.category === "misc" && qIndex(it.quality) <= 1) out.push({ name: it.name, quality: it.quality || "白", district: d, shopName: b.name, buildingId: b.id });
      }
    }
  }
  return out;
}

// 周边实际拥有可用灶台（kitchen）且可达的据点：防止在丹霞城/鱼定土司/喇嘛庙等无灶台据点出做饭死单（Devin Review #996）
// 灶台得「走得到」也得「开着门」：势力声望掉下去、据点闭门时那口灶不接客，做饭单就不往那里派（Devin Review，PR 996）
function kitchenDistrictsAround(districts, reach = {}) {
  return districts.filter((d) => (BUILDINGS_BY_LOCATION[d] || []).some(
    (b) => b.type === "kitchen" && canReachBuilding(d, b.id, reach) && !buildingClosedReason(b, d, reach.varTree || null),
  ));
}

// 住在上锁内室里的人：玩家眼下走不进那间房，就见不着他，不出找他的单子（Devin Review #989）
function canReach(n, reach) {
  const room = getResidentRoomForNpc(n.district, n.name);
  return !room || isInnerRoomReachable(n.district, room, reach);
}

const pick = (list, rng) => (list.length ? list[Math.floor(rng() * list.length) % list.length] : null);

function weightedPick(list, weightOf, rng) {
  const total = list.reduce((s, x) => s + weightOf(x), 0);
  if (total <= 0) return null;
  let r = rng() * total;
  for (const x of list) { r -= weightOf(x); if (r <= 0) return x; }
  return list[list.length - 1];
}

// 委托人此刻还带在身上的东西：与出场固化同一口径（房间实例 pool_<id>，第 i 件 <实例>_ci<i>），
// 随身交易台账里划走的（被买走、或已押给别的委托）不算。
export const residentRoomId = (n) => `pool_${n.id || n.name}`;
export function liveCarryOf(giver, npcState = null) {
  const roomId = residentRoomId(giver);
  const sold = npcTradeOf(npcState, { id: roomId, name: giver.name })?.sold || {};
  return (giver.carry || []).map((it, i) => ({ ...it, carryId: `${roomId}_ci${i}` }))
    .filter((it) => it?.name && !sold[it.carryId]);
}

// 委托人拿得出手的东西：只从他还带着的里挑，品阶不过身家上限，按行当偏好加权；带着随身件编号，接单时按编号押下
function giftFor(giver, rng, npcState, notName = "") {
  const cap = qIndex(capOfLevel(giver.levelCap));
  const w = profileOf(giver.title);
  const pool = liveCarryOf(giver, npcState).filter((it) => it.name !== notName && w[it.category] > 0 && qIndex(it.quality || "白") <= cap);
  const it = weightedPick(pool, (x) => w[x.category] || 0, rng);
  return it ? { name: it.name, category: it.category, quality: it.quality || "白", carryId: it.carryId } : null;
}

// 报酬实物：具名货按 catalog 出（攻防倍率、七维、词条一样不丢，Devin Review #989）；
// 气运抬档时按新品阶重算攻防耐久与价钱，倍率与词条照留。箱底报酬是说书人起的名，按品类品阶现造。
function upgradeQuality(item, up) {
  const entry = CATALOG_INDEX[item.name];
  const st = statsForQuality(item.category, up);
  const was = priceForQuality(item.category, item.quality).buyPrice || 1;
  const now = priceForQuality(item.category, up).buyPrice;
  const ratio = now / was;
  return {
    ...item, quality: up,
    ...(st.atk != null && item.atk != null ? { atk: Math.round(st.atk * (entry?.atkMul ?? 1)) } : {}),
    ...(st.def != null && item.def != null ? { def: Math.round(st.def * (entry?.defMul ?? 1)) } : {}),
    ...(st.durability != null ? { durability: st.durability } : {}),
    ...(item.buyPrice ? { buyPrice: Math.round(item.buyPrice * ratio) } : {}),
    ...(item.sellPrice ? { sellPrice: Math.max(1, Math.round(item.sellPrice * ratio)) } : {}),
  };
}
export function rewardItemInstance(item, quality = item?.quality, { heirloom = Boolean(item?.heirloom) } = {}) {
  if (!item?.name) return null;
  const spec = { name: item.name, category: item.category, quality: item.quality || "白", ...(item.sixDim ? { sixDim: { ...item.sixDim } } : {}) };
  // 箱底报酬的名字来自说书人现写，必须始终按系统裁定的品类与品阶走 makeItem，不得因重名撞进 CATALOG_INDEX 改掉品类与词条（Devin Review #989）
  const made = !heirloom && CATALOG_INDEX[item.name]
    ? makeItemSmart(spec, makeItem)
    : makeItem({ ...spec, quality: quality || spec.quality });
  // 箱底报酬打 noCatalog：读档时 backfillInventoryFromCatalog 按名补图鉴词条，重名的箱底物会被补上别人的加成（Devin Review #989）
  const out = { ...made, ...(item.desc ? { desc: item.desc } : {}), ...(item.carryId ? { id: item.carryId } : {}), ...(heirloom ? { noCatalog: true } : {}), equipped: false };
  return quality && quality !== out.quality ? upgradeQuality(out, quality) : out;
}


// ── 反差变体（设计稿第四节 QUIRKY_HEIRLOOM_QUESTS，按「只预制提示词」改写）───────────────
// 手写的不是成句，而是一种变体：① 在真实名册里怎么配人配物（match），② 给说书人的写法方案（cue）。
// 告示栏上玩家读到的标题、事由、箱底报酬的名字与来历，一律由说书人按事实与 cue 现写（app/calls/commissionText.js）；
// AI 不可用时卡片只显示事实行，不落任何预制正文。每块榜三张里保底一张变体委托，报酬破格出箱底。
const TRADES = [
  ["铁", /铁匠|铁铺|掌炉|铸|锻/], ["说书", /说书/], ["厨", /厨|菜|饭馆|灶|烧腊|酒楼/],
  ["药", /郎中|药|医/], ["香", /香/],
];
const tradeOf = (n) => TRADES.find(([, re]) => re.test(`${n.title || ""}${n.faction || ""}`))?.[0] || "";
const SECT_RE = /派|帮|宗|寺|观|门|世家|武馆/;

export const QUIRK_VARIANTS = Object.freeze([
  {
    id: "rival_craft", label: "同行嘴硬", kind: "fetch", quality: "紫", category: "weapon", weight: 3,
    cue: "委托人和对方吃同一碗手艺饭，嘴上看不起对方，暗地里却想要对方那边的这样东西来琢磨；写出他嘴硬的样子，和他千叮万嘱别说是他要的那份别扭。",
    match: ({ residents, shops }) => residents.flatMap((g) => {
      const t = tradeOf(g);
      if (!t) return [];
      return residents.filter((r) => r.name !== g.name && r.district !== g.district && tradeOf(r) === t).flatMap((r) => {
        const wares = shops[r.district] || [];
        // 只认对方本行的铺子（铁匠找铁铺、厨子找食铺）；对方那边没有本行铺子就不成立，不拿别的货凑数
        const ware = wares.find((w) => TRADES.find(([k]) => k === t)[1].test(w.shopName));
        return ware ? [{ giver: g, related: r, item: ware }] : [];
      });
    }),
  },
  {
    id: "smile_grudge", label: "当面赔笑背后记仇", kind: "punish", quality: "紫", category: "weapon", weight: 3,
    cue: "委托人当着对方的面赔笑弯腰，背地里一直记着这口气；写出对方欺到他头上的那件具体小事，和他背地里憋着的那股劲。",
    match: ({ residents }) => residents.filter((g) => ["gentle", "devoted"].includes(g.archetype) && (g.levelCap || 1) <= 3)
      .flatMap((g) => residents.filter((t) => t.name !== g.name && t.archetype === "opportunist" && (t.levelCap || 1) <= 3
        && /差|管事|副手|收租|恶汉|混混|耳目|掮客/.test(t.title || "")).map((t) => ({ giver: g, target: t }))),
  },
  {
    id: "lost_often", label: "屡败求看", kind: "spar", quality: "紫", category: "weapon", weight: 3,
    cue: "委托人在同门这位前辈手下输过很多回；他不求谁替他报仇，只想站在边上看清对方那一招到底是怎么出的。写出他不服又服气的样子。",
    // 委托人得是门里的晚辈：名号带弟子 / 徒 / 新，或等级 1 以下；掌柜、管事之流不算
    match: ({ residents }) => residents.filter((g) => SECT_RE.test(g.faction || "") && g.archetype !== "opportunist"
      && (/弟子|徒|门人|新/.test(g.title || "") || (g.levelCap || 0) <= 1) && (g.levelCap || 0) <= 2)
      .flatMap((g) => residents.filter((t) => t.name !== g.name && t.faction === g.faction
        && ["chivalrous", "proud", "devoted"].includes(t.archetype)
        && (t.levelCap || 0) >= (g.levelCap || 0) + 2 && (t.levelCap || 0) <= 4).map((t) => ({ giver: g, target: t }))),
  },
  {
    id: "beast_bully", label: "村霸畜生", kind: "punish", quality: "紫", category: "weapon", weight: 3, beastTarget: true,
    cue: "委托人被这只畜生欺负过，丢过一回脸，至今见了绕道走；写出那件丢脸事里最可笑的一个细节，和他说起报酬时又心疼又狠下心的样子。",
    match: ({ residents, beasts }) => beasts.filter((b) => b.archetype === "eccentric")
      .flatMap((b) => residents.filter((g) => g.district === b.district && ["gentle", "devoted"].includes(g.archetype)).map((g) => ({ giver: g, target: b }))),
  },
  {
    id: "riddle_treasure", label: "出题挖宝", kind: "spar", quality: "橙", category: "weapon", weight: 3,
    cue: "委托人爱出难题，这回的题目就是叫你去赢下这位高手；他笑嘻嘻地吊着胃口，许下一件埋着或藏着的老东西。写出他出题时那股得意劲，别点破东西是谁留下的。",
    match: ({ residents }) => residents.filter((g) => g.archetype === "eccentric" && /问题|谜|有趣|故事/.test([].concat(g.likes || []).join("")))
      .flatMap((g) => residents.filter((t) => t.name !== g.name && t.archetype === "proud" && (t.levelCap || 0) >= 4 && (t.levelCap || 0) <= 4)
        .map((t) => ({ giver: g, target: t }))),
  },
  {
    id: "nitpick_ledger", label: "较真算账", kind: "fetch", quality: "紫", category: "accessory", weight: 3, sixDim: { 智谋: 2 },
    cue: "委托人跟这位掌柜为一笔账较上了真，对方咬定是他算错；他宁可自掏腰包买这样东西摆回去对账，也要争个明白。写出那笔账差在哪、他较真的那股倔劲。",
    match: ({ residents, shops }) => residents.filter((g) => ["gentle", "devoted"].includes(g.archetype) && /账/.test(`${g.title || ""}${[].concat(g.likes || []).join("")}`))
      .flatMap((g) => residents.filter((r) => r.name !== g.name && r.district === g.district && r.archetype === "opportunist" && /掌柜|商/.test(r.title || ""))
        .flatMap((r) => (shops[g.district] || shops[r.district] || []).slice(0, 1).map((item) => ({ giver: g, related: r, item })))),
  },
  // ── 丹霞城、喇嘛庙、琼隆古墟一带扩充变体（X3：配对规则 + 写法方案，不写成句）────────
  {
    id: "debate_rival", label: "隔谷试锋", kind: "spar", quality: "紫", category: "weapon", weight: 3,
    cue: "委托人与对面门户在经义或法统上素来针锋相对，嘴上说的是道理，心里却一直好奇对方那一门的实战底细；托你去跟这位好手过一招试出虚实，写出他既讲究体面又按捺不住好胜心的神态。",
    match: ({ residents }) => residents.filter((g) => g.faction && /因明|辩经|神僧|沙弥|住持|长老|执事|护法/.test(g.title || "")
      && ["gentle", "eccentric", "devoted", "proud"].includes(g.archetype) && (g.levelCap || 1) <= 4)
      .flatMap((g) => residents.filter((t) => t.name !== g.name && t.faction && t.faction !== g.faction
        && ["chivalrous", "proud", "eccentric", "devoted"].includes(t.archetype)
        && (t.levelCap || 1) >= 2 && (t.levelCap || 1) <= 4).map((t) => ({ giver: g, target: t }))),
  },
  {
    id: "forge_envy", label: "炉火暗较", kind: "fetch", quality: "紫", category: "weapon", weight: 3,
    cue: "委托人是手艺行里的老匠人，听闻邻近那座作坊的匠师近来风头正盛，自己拉不下身段上门打探，只托你从对方那边的集市捎回一样寻常物事拿来细看门道；写出他挑剔又藏不住好奇的匠人脾气。",
    match: ({ residents, shops }) => residents.filter((g) => /匠|铸|锻|铜|铁|雕版/.test(`${g.title || ""}${g.faction || ""}`)
      && ["gentle", "devoted", "proud"].includes(g.archetype))
      .flatMap((g) => residents.filter((r) => r.name !== g.name && r.district !== g.district
        && /匠|铸|锻|铜|铁|雕版/.test(`${r.title || ""}${r.faction || ""}`))
        .flatMap((r) => (shops[r.district] || []).slice(0, 2).map((item) => ({ giver: g, related: r, item })))),
  },
  {
    id: "temple_craving", label: "墙外解馋", kind: "fetch", quality: "紫", category: "accessory", weight: 3,
    cue: "委托人平日里守着清规戒律、人前滴水不漏，暗地里却惦记着集市上那口寻常吃食或茶砖，偏偏不方便自己出面去买；写出他托人代买时一本正经找借口的滑稽模样。",
    match: ({ residents, shops }) => {
      const treats = Object.values(shops).flat().filter((w) => /茶|面|膏|朵玛|酒|糖|糕|果|药/.test(w.name));
      return residents.filter((g) => /僧|住持|沙弥|护法|长老|执事|道长/.test(g.title || "") && (g.levelCap || 1) <= 4)
        .flatMap((g) => treats.slice(0, 3).map((item) => ({ giver: g, item })));
    },
  },
  {
    id: "relic_skeptic", label: "煞煞歪风", kind: "punish", quality: "紫", category: "accessory", weight: 3,
    cue: "委托人素来珍视古物旧籍或手艺规矩，看不惯对方拿歪门邪道唬人抬价、占人便宜，自己不便撕破脸，便托你去煞一煞对方的威风；写出他文雅外表下那股护短又较真的劲。",
    match: ({ residents }) => residents.filter((g) => /匠|神婆|主讲|沙弥|主簿|医师|执事|首座|传人/.test(g.title || "")
      && ["gentle", "eccentric", "devoted", "chivalrous"].includes(g.archetype))
      .flatMap((g) => residents.filter((t) => t.name !== g.name && t.archetype === "opportunist" && (t.levelCap || 1) <= 3
        && /掘藏|相石|收租|账房|管事|馋僧|副手|掌柜/.test(t.title || "")).map((t) => ({ giver: g, target: t }))),
  },
  {
    id: "diviner_omen", label: "借招破卦", kind: "spar", quality: "橙", category: "accessory", weight: 2, sixDim: { 气运: 2 },
    cue: "委托人近日起了一卦或听了一句传闻，认定若有人能正面赢下这位硬手，便能应验一桩旧兆头；他不肯明说卦象里藏着什么，只许下压箱底的旧物作彩头，写出他神神叨叨却眼神发亮的样子。",
    match: ({ residents }) => residents.filter((g) => g.archetype === "eccentric" && /神婆|卜|护法|僧|土司|耳目/.test(g.title || ""))
      .flatMap((g) => residents.filter((t) => t.name !== g.name && ["chivalrous", "proud"].includes(t.archetype)
        && (t.levelCap || 1) >= 3 && (t.levelCap || 1) <= 4).map((t) => ({ giver: g, target: t }))),
  },
  {
    id: "cant_face", label: "拉不下脸", kind: "fetch", quality: "紫", category: "accessory", weight: 1,
    cue: "东西就在委托人自家门口的铺子里有卖，可他跟那家铺子结过一个可笑的小梁子，拉不下脸自己去买；写出那个梁子是怎么结下的。",
    match: ({ residents, shops }) => residents.filter((g) => !["opportunist", "lustful"].includes(g.archetype))
      .flatMap((g) => (shops[g.district] || []).slice(0, 2).map((item) => ({ giver: g, item }))),
  },
]);

const brief = (n) => ({
  name: n.name, title: n.title || "", district: n.district,
  personality: String(n.personality || "").slice(0, 60), likes: [].concat(n.likes || []).join("、").slice(0, 60),
});

function variantEntry(v, c, district, win) {
  const anchor = c.target?.name || c.item?.name || "";
  return {
    id: `rq_${v.id}_${c.giver.name}_${anchor}`, quirk: true, variant: v.id, variantLabel: v.label, cue: v.cue,
    kind: v.kind, window: win, boardDistrict: district,
    giver: c.giver.name, giverTitle: c.giver.title || "", giverDistrict: c.giver.district,
    ...(c.target ? { target: { name: c.target.name, title: c.target.title || "", district: c.target.district } } : {}),
    ...(c.item ? { item: { name: c.item.name, quality: c.item.quality || "白", district: c.item.district, shopName: c.item.shopName } } : {}),
    // 供说书人写事由的事实（性情、喜好原样从名册取）
    facts: { giver: brief(c.giver), ...(c.target ? { target: brief(c.target) } : {}), ...(c.related ? { related: brief(c.related) } : {}) },
    // 箱底报酬：品类与品阶由系统定（破格），名字与来历待说书人写；写不出就用事实占位名
    reward: {
      money: 20 + (v.quality === "橙" ? 20 : 10), heirloom: true,
      item: { name: `${c.giver.name}压箱底的${CATEGORY_NAME[v.category] || "旧物"}`, category: v.category, quality: v.quality, ...(v.sixDim ? { sixDim: { ...v.sixDim } } : {}) },
    },
  };
}
const withFactLine = (entry) => ({ ...entry, factLine: buildFactLine(entry) });
const CATEGORY_NAME = { weapon: "兵刃", armor: "护身", accessory: "旧物", misc: "存货" };

/** 一块榜周边所有能成立的变体委托（不含已交差的、人已阵亡的）。导出供测试与调试。 */
export function variantCandidates({ district, time = 0, varTree = null, flags = [], reach = null } = {}) {
  if (!district) return [];
  const win = windowOf(time);
  const dead = slainNames(varTree);
  const ctx = { flags, varTree, ...(reach || {}) };
  const around = districtsAround(district);
  const everyone = around.flatMap((d) => (RESIDENT_NPCS[d] || []).map((n) => ({ ...n, district: d }))).filter((n) => !dead.has(n.name));
  const residents = everyone.filter((n) => !n.beast && !n.cannotSpeak);
  const beasts = everyone.filter((n) => n.beast);
  const shops = {};
  for (const w of shopItemsAround(around, ctx)) (shops[w.district] ||= []).push(w);
  const out = [];
  const seen = new Set();
  for (const v of QUIRK_VARIANTS) {
    for (const c of v.match({ residents, beasts, shops })) {
      // 要打要切磋的对手得见得着；委托人自己也得在玩家走得到的地方
      if (c.target && !canReach(c.target, ctx)) continue;
      if (!canReach(c.giver, ctx)) continue;
      const e = withFactLine(variantEntry(v, c, district, win));
      if (seen.has(e.id) || flags.includes(`quest_done_${e.id}`)) continue;
      seen.add(e.id);
      out.push({ entry: e, weight: v.weight });
    }
  }
  return out;
}

/** 说书人现写的卡片文字过一道闸：去掉换行与引号外壳、按长度截断；空的当没写 */
export function sanitizeCommissionText(t = {}) {
  const clean = (x, max) => String(x || "").replace(/[\r\n]+/g, "").replace(/^["「『]|["」』]$/g, "").trim().slice(0, max);
  return {
    title: clean(t.title, 16), reason: clean(t.reason, 90),
    rewardName: clean(t.rewardName, 10), rewardDesc: clean(t.rewardDesc, 50),
  };
}

import { factLine as buildFactLine } from "../../data/quests/commissionFacts.js";
export { factTitle, factLine } from "../../data/quests/commissionFacts.js";

const windowOf = (time) => Math.floor(Math.floor((Number(time) || 0) / 24) / COMMISSION_WINDOW_DAYS);

/**
 * 一块告示栏此刻挂的民间委托。district 是告示栏所在据点；time 是游戏小时。
 * npcState 是随身交易台账（委托人已卖掉、已押下的东西不再许出去）；reach 是玩家此刻的解锁情形
 * （questProgress / inv / char，flags 与 varTree 另传），用来判上锁内室里的人见不见得着。
 * 排法：程序化委托先按本窗口的随机流抽满三张，前两张恒挂；第三格挂一张反差变体（避开前两张的人），
 * 本窗口没有能出的反差单时才挂第三张程序化的。单子编号按内容取，交掉哪一张都不牵动另外两张。
 */
export function commissionBoard({ district, time = 0, varTree = null, flags = [], npcState = null, reach = null } = {}) {
  if (!district) return [];
  const win = windowOf(time);
  const rng = seededRand(win, `民间委托·${district}`);
  const dead = slainNames(varTree);
  const ctx = { flags, varTree, ...(reach || {}) };
  const around = districtsAround(district);
  const residents = around.flatMap((d) => (RESIDENT_NPCS[d] || []).map((n) => ({ ...n, district: d })))
    .filter((n) => !dead.has(n.name) && !n.beast && !n.cannotSpeak && canReach(n, ctx));
  const targets = residents.filter(isRoughTarget);
  const givers = residents.filter((n) => !isRoughTarget(n) && (n.carry || []).length);
  const wares = shopItemsAround(around, ctx);
  const cookDistricts = kitchenDistrictsAround(around, ctx);
  const NEW_KINDS = ["deliver", "cook", "collect_debt", "brawl", "craft"];
  const CRAFT_CATS = ["weapon", "armor", "accessory"];
  const CRAFT_LABEL = { weapon: "兵刃", armor: "护甲", accessory: "饰物" };
  const procedural = [];
  const usedGivers = new Set();
  const usedTargets = new Set();
  const usedWares = new Set();
  for (let i = 0; i < COMMISSIONS_PER_BOARD * 4 && procedural.length < COMMISSIONS_PER_BOARD; i++) {
    const giver = pick(givers.filter((g) => !usedGivers.has(g.name)), rng);
    if (!giver) break;
    // 同一块榜不让同一个人挨两次打；第一格保底惩戒/取物，第二格起轮抽新五类（捎信/做饭/收账/带打/造器）
    const freeTargets = targets.filter((x) => x.name !== giver.name && !usedTargets.has(x.name));
    const kind = procedural.length === 0
      ? (freeTargets.length && rng() < 0.5 ? "punish" : "fetch")
      : pick(NEW_KINDS, rng);
    const money = 20 + Math.floor(rng() * 5) * 10;
    // 报酬按委托人单独一条随机流挑：他身上少了一件，只换他这一张的报酬，不打乱别的单子；
    // 取物单不拿他要的那样东西当报酬
    const giftOf = (notName) => giftFor(giver, seededRand(win, `委托报酬·${district}·${giver.name}`), npcState, notName);
    const base = {
      kind, window: win, boardDistrict: district,
      giver: giver.name, giverTitle: giver.title || "", giverDistrict: giver.district,
    };
    if (kind === "punish") {
      const t = pick(freeTargets, rng);
      if (!t) continue;
      usedTargets.add(t.name);
      procedural.push(withFactLine({ id: `rc_${district}_${win}_punish_${giver.name}_${t.name}`, ...base, reward: { money, item: giftOf() }, target: { name: t.name, title: t.title || "", district: t.district }, facts: { giver: brief(giver), target: brief(t) } }));
    } else if (kind === "deliver") {
      const others = residents.filter((r) => r.name !== giver.name && !usedTargets.has(r.name));
      const cross = others.filter((r) => r.district !== giver.district);
      const t = pick(cross.length ? cross : others, rng);
      if (!t) continue;
      usedTargets.add(t.name);
      const letterName = `${giver.name}托带给${t.name}的信`;
      procedural.push(withFactLine({
        id: `rc_${district}_${win}_deliver_${giver.name}_${t.name}`, ...base,
        reward: { money, item: giftOf() },
        target: { name: t.name, title: t.title || "", district: t.district },
        deliverItem: { name: letterName, category: "misc", quality: "白" },
        item: { name: letterName, quality: "", district: t.district, shopName: t.name },
        facts: { giver: brief(giver), target: brief(t) },
      }));
    } else if (kind === "cook") {
      if (!cookDistricts.length) continue;
      const cookDistrict = cookDistricts.includes(giver.district) ? giver.district : pick(cookDistricts, rng);
      const minTier = rng() < 0.35 ? "上品" : "中品";
      const cookReq = { district: cookDistrict, minTier };
      procedural.push(withFactLine({
        id: `rc_${district}_${win}_cook_${giver.name}_${minTier}`, ...base,
        reward: { money: money + 10, item: giftOf() },
        cookReq,
        item: { name: `${minTier}以上菜肴`, quality: "", district: cookDistrict, shopName: "灶台" },
        facts: { giver: brief(giver) },
      }));
    } else if (kind === "collect_debt") {
      const debtors = residents.filter((r) => r.name !== giver.name && !usedTargets.has(r.name) && (Number(r.levelCap) || 1) <= 3);
      const roughDebtors = debtors.filter((r) => ["opportunist", "lustful"].includes(r.archetype));
      const t = pick(roughDebtors.length ? roughDebtors : debtors, rng);
      if (!t) continue;
      usedTargets.add(t.name);
      const debtAmount = 20 + Math.floor(rng() * 5) * 10;
      procedural.push(withFactLine({
        id: `rc_${district}_${win}_collect_debt_${giver.name}_${t.name}`, ...base,
        reward: { money: money + 10, item: giftOf() },
        target: { name: t.name, title: t.title || "", district: t.district },
        debtAmount,
        item: { name: `${debtAmount}两欠账`, quality: "", district: t.district, shopName: t.name },
        facts: { giver: brief(giver), target: brief(t) },
      }));
    } else if (kind === "brawl") {
      const fighters = residents.filter((r) => r.name !== giver.name && !usedTargets.has(r.name) && (Number(r.levelCap) || 1) >= 2 && (Number(r.levelCap) || 1) <= 4);
      const t = pick(fighters.length ? fighters : freeTargets, rng);
      if (!t) continue;
      usedTargets.add(t.name);
      procedural.push(withFactLine({
        id: `rc_${district}_${win}_brawl_${giver.name}_${t.name}`, ...base,
        reward: { money: money + 20, item: giftOf() },
        target: { name: t.name, title: t.title || "", district: t.district },
        item: { name: `打赢${t.name}`, quality: "", district: t.district, shopName: t.district },
        facts: { giver: brief(giver), target: brief(t) },
      }));
    } else if (kind === "craft") {
      const category = pick(CRAFT_CATS, rng);
      const minQuality = rng() < 0.35 ? "蓝" : "绿";
      const craftReq = { category, minQuality };
      procedural.push(withFactLine({
        id: `rc_${district}_${win}_craft_${giver.name}_${category}_${minQuality}`, ...base,
        reward: { money: money + 20, item: giftOf() },
        craftReq,
        item: { name: `${minQuality}品${CRAFT_LABEL[category]}`, quality: minQuality, district: giver.district, shopName: "铁铺工坊" },
        facts: { giver: brief(giver) },
      }));
    } else {
      // 一块榜上不让两个人同时要同一样东西
      const ware = pick(wares.filter((w) => !usedWares.has(w.name)), rng);
      if (!ware) continue;
      usedWares.add(ware.name);
      procedural.push(withFactLine({ id: `rc_${district}_${win}_fetch_${giver.name}_${ware.name}`, ...base, reward: { money, item: giftOf(ware.name) }, item: ware, facts: { giver: brief(giver) } }));
    }
    usedGivers.add(giver.name);
  }
  const fixed = procedural.slice(0, COMMISSIONS_PER_BOARD - 1);
  const busy = new Set(fixed.flatMap((c) => [c.giver, c.target?.name].filter(Boolean)));
  // 保底一张反差变体委托：三张里至少一张有意思的，不全是跑腿。变体单独一条随机流，
  // 只从与前两张不撞人的里挑——交掉一张后补上来的是另一张反差单，前两张原样不动
  const vrng = seededRand(win, `反差委托·${district}`);
  const free = variantCandidates({ district, time, varTree, flags, reach })
    .filter(({ entry }) => !busy.has(entry.giver) && !(entry.target && busy.has(entry.target.name)));
  const quirk = weightedPick(free, (x) => x.weight, vrng)?.entry;
  return quirk ? [quirk, ...fixed] : procedural;
}

/**
 * 玩家七维给这张单子的修正（只做看得见的两处）：返回加成后的报酬与要写在卡片上的标签。
 */
export function commissionBoosts(commission, special = {}) {
  const luck = Number(special?.气运) || 0;
  const wit = Number(special?.智谋) || 0;
  const tags = [];
  let { money, item } = commission.reward || {};
  const extra = commission.reward || {};
  if (item && luck >= 8) {
    // 寻常报酬最高抬到橙；箱底报酬本就破格，橙品还能抬到红（Devin Review #989）
    const ceiling = extra.heirloom ? QUALITY.length - 1 : 4;
    const up = QUALITY[Math.min(ceiling, qIndex(item.quality) + 1)];
    if (up !== item.quality) { item = { ...item, quality: up }; tags.push(`气运 ${luck}：成色看涨`); }
  }
  if (wit >= 7) { money = Math.round(money * 1.2); tags.push(`智谋 ${wit}：多抠两成`); }
  return { reward: { ...extra, money, item }, tags };
}
