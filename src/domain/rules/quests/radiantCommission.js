// 程序化民间委托（设计稿《随机支线委托与开源奖励生成》第二节，按第十节修订：先上能玩的两类）。
//
// 告示栏每三日换一批，每块榜挂三张。全部从真实活世界抽，不凭空造人造物：
//   · 委托人：本据点与相邻据点的在世驻场（非兽、能开口、未阵亡）；
//   · 惩戒（punish）的对象：只挑滑头、恶汉、亡命徒一类（opportunist / lustful 原型且名号或门户带凶相），
//     等级不过 3——不会让玩家去打老村长、伙房阿婶；
//   · 取物（fetch）的东西：本据点或相邻据点铺子里买得到的白、绿品杂物，跑一趟一定办得成；
//   · 报酬：从委托人自己随身的东西里挑（他真有，才拿得出），品阶不过他的身家上限，按行当偏好加权。
// 七维修正只做看得见的两处（第十节修订二）：气运 8 起成色抬一档、智谋 7 起赏钱多两成——都写在告示栏卡片上。
// 每块榜三张里保底一张反差变体委托（QUIRK_VARIANTS），报酬破格出箱底。
// 卡片上的标题、事由、箱底报酬名与来历一律由说书人现写；这里只出事实。
// 全程 seededRand，同一块榜同一窗口重放一致；接单时把整张单子存成快照，交差只认快照。
import { seededRand } from "../../../utils/seededRandom.js";
import { RESIDENT_NPCS } from "../../data/npc/residentNpcs.js";
import { QUCUO_MAP } from "../../data/map/qucuoMap.js";
import { BUILDINGS_BY_LOCATION } from "../../data/buildings/qucuoBuildings.js";
import { QUCUO_SHOPS } from "../../data/shops/shopCatalog.js";
import { slainNames } from "../combat/lethal.js";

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

function shopItemsAround(districts) {
  const out = [];
  for (const d of districts) {
    for (const b of BUILDINGS_BY_LOCATION[d] || []) {
      const shop = b.shopKey && QUCUO_SHOPS[b.shopKey];
      for (const it of shop?.items || []) {
        if (it.category === "misc" && qIndex(it.quality) <= 1) out.push({ name: it.name, district: d, shopName: b.name });
      }
    }
  }
  return out;
}

const pick = (list, rng) => (list.length ? list[Math.floor(rng() * list.length) % list.length] : null);

function weightedPick(list, weightOf, rng) {
  const total = list.reduce((s, x) => s + weightOf(x), 0);
  if (total <= 0) return null;
  let r = rng() * total;
  for (const x of list) { r -= weightOf(x); if (r <= 0) return x; }
  return list[list.length - 1];
}

// 委托人拿得出手的东西：只从他自己随身的里挑，品阶不过身家上限，按行当偏好加权
function giftFor(giver, rng) {
  const cap = qIndex(capOfLevel(giver.levelCap));
  const w = profileOf(giver.title);
  const pool = (giver.carry || []).filter((it) => it?.name && w[it.category] > 0 && qIndex(it.quality || "白") <= cap);
  const it = weightedPick(pool, (x) => w[x.category] || 0, rng);
  return it ? { name: it.name, category: it.category, quality: it.quality || "白" } : null;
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
    ...(c.item ? { item: { name: c.item.name, district: c.item.district, shopName: c.item.shopName } } : {}),
    // 供说书人写事由的事实（性情、喜好原样从名册取）
    facts: { giver: brief(c.giver), ...(c.target ? { target: brief(c.target) } : {}), ...(c.related ? { related: brief(c.related) } : {}) },
    // 箱底报酬：品类与品阶由系统定（破格），名字与来历待说书人写；写不出就用事实占位名
    reward: {
      money: 20 + (v.quality === "橙" ? 20 : 10), heirloom: true,
      item: { name: `${c.giver.name}压箱底的${CATEGORY_NAME[v.category] || "旧物"}`, category: v.category, quality: v.quality, ...(v.sixDim ? { sixDim: { ...v.sixDim } } : {}) },
    },
  };
}
const CATEGORY_NAME = { weapon: "兵刃", armor: "护身", accessory: "旧物", misc: "存货" };

/** 一块榜周边所有能成立的变体委托（不含已交差的、人已阵亡的）。导出供测试与调试。 */
export function variantCandidates({ district, time = 0, varTree = null, flags = [] } = {}) {
  if (!district) return [];
  const win = windowOf(time);
  const dead = slainNames(varTree);
  const around = districtsAround(district);
  const everyone = around.flatMap((d) => (RESIDENT_NPCS[d] || []).map((n) => ({ ...n, district: d }))).filter((n) => !dead.has(n.name));
  const residents = everyone.filter((n) => !n.beast && !n.cannotSpeak);
  const beasts = everyone.filter((n) => n.beast);
  const shops = {};
  for (const w of shopItemsAround(around)) (shops[w.district] ||= []).push(w);
  const out = [];
  const seen = new Set();
  for (const v of QUIRK_VARIANTS) {
    for (const c of v.match({ residents, beasts, shops })) {
      const e = variantEntry(v, c, district, win);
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

export { factTitle } from "../../data/quests/commissionFacts.js";

const windowOf = (time) => Math.floor(Math.floor((Number(time) || 0) / 24) / COMMISSION_WINDOW_DAYS);

/**
 * 一块告示栏此刻挂的民间委托。district 是告示栏所在据点；time 是游戏小时。
 * 返回的每张单子都带稳定 id（据点 + 窗口 + 序号），接单与交差都按 id 重算比对。
 */
export function commissionBoard({ district, time = 0, varTree = null, flags = [] } = {}) {
  if (!district) return [];
  const win = windowOf(time);
  const rng = seededRand(win, `民间委托·${district}`);
  const dead = slainNames(varTree);
  const around = districtsAround(district);
  const residents = around.flatMap((d) => (RESIDENT_NPCS[d] || []).map((n) => ({ ...n, district: d })))
    .filter((n) => !dead.has(n.name) && !n.beast && !n.cannotSpeak);
  const targets = residents.filter(isRoughTarget);
  const givers = residents.filter((n) => !isRoughTarget(n) && (n.carry || []).length);
  const wares = shopItemsAround(around);
  const out = [];
  const usedGivers = new Set();
  const usedTargets = new Set();
  // 保底一张反差变体委托：三张里至少一张有意思的，不全是跑腿。变体单独一条随机流，
  // 交掉一张后补上来的是另一张，不打乱另外两张程序化委托
  const vrng = seededRand(win, `反差委托·${district}`);
  const quirk = weightedPick(variantCandidates({ district, time, varTree, flags }), (x) => x.weight, vrng)?.entry;
  if (quirk) {
    out.push(quirk);
    usedGivers.add(quirk.giver);
    if (quirk.target) usedTargets.add(quirk.target.name);
  }
  for (let i = 0; i < COMMISSIONS_PER_BOARD * 3 && out.length < COMMISSIONS_PER_BOARD; i++) {
    const giver = pick(givers.filter((g) => !usedGivers.has(g.name)), rng);
    if (!giver) break;
    // 同一块榜不让同一个人挨两次打：没剩可教训的就改成取物
    const freeTargets = targets.filter((x) => x.name !== giver.name && !usedTargets.has(x.name));
    const kind = freeTargets.length && rng() < 0.5 ? "punish" : "fetch";
    const gift = giftFor(giver, rng);
    const money = 20 + Math.floor(rng() * 5) * 10;
    const base = {
      id: `rc_${district}_${win}_${out.length}`, kind, window: win, boardDistrict: district,
      giver: giver.name, giverTitle: giver.title || "", giverDistrict: giver.district,
      reward: { money, item: gift },
    };
    if (kind === "punish") {
      const t = pick(freeTargets, rng);
      if (!t) continue;
      usedTargets.add(t.name);
      out.push({ ...base, target: { name: t.name, title: t.title || "", district: t.district }, facts: { giver: brief(giver), target: brief(t) } });
    } else {
      const ware = pick(wares, rng);
      if (!ware) continue;
      out.push({ ...base, item: ware, facts: { giver: brief(giver) } });
    }
    usedGivers.add(giver.name);
  }
  return out;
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
    const up = QUALITY[Math.min(4, qIndex(item.quality) + 1)];
    if (up !== item.quality) { item = { ...item, quality: up }; tags.push(`气运 ${luck}：成色看涨`); }
  }
  if (wit >= 7) { money = Math.round(money * 1.2); tags.push(`智谋 ${wit}：多抠两成`); }
  return { reward: { ...extra, money, item }, tags };
}
