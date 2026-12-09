// 程序化民间委托（设计稿《随机支线委托与开源奖励生成》第二节，按第十节修订：先上能玩的两类）。
//
// 告示栏每三日换一批，每块榜挂三张。全部从真实活世界抽，不凭空造人造物：
//   · 委托人：本据点与相邻据点的在世驻场（非兽、能开口、未阵亡）；
//   · 惩戒（punish）的对象：只挑滑头、恶汉、亡命徒一类（opportunist / lustful 原型且名号或门户带凶相），
//     等级不过 3——不会让玩家去打老村长、伙房阿婶；
//   · 取物（fetch）的东西：本据点或相邻据点铺子里买得到的白、绿品杂物，跑一趟一定办得成；
//   · 报酬：从委托人自己随身的东西里挑（他真有，才拿得出），品阶不过他的身家上限，按行当偏好加权。
// 七维修正只做看得见的两处（第十节修订二）：气运 8 起成色抬一档、智谋 7 起赏钱多两成——都写在告示栏卡片上。
// 每块榜三张里保底一张手写反差委托（QUIRKY_COMMISSIONS），报酬破格；手写池用完才全是程序化的。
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


// ── 手写反差委托（设计稿第四节 QUIRKY_HEIRLOOM_QUESTS）────────────────────────────
// 每块告示栏三张里保底一张从这里出：小人物的私仇、嘴硬、暗地较劲，报酬是压箱底的真东西，
// 破格不受身家上限（heirloom）。委托人、对手、货源全是名册与铺子里真有的，由测试逐条核对。
// reason 是告示栏上写的事由（界面文案，不是说书正文）；接单、交差时人物说什么仍由说书人现写。
// kind：punish 教训恶人 / spar 切磋赢一场（对手不是恶人，打服即可）/ fetch 捎一件东西。
export const QUIRKY_COMMISSIONS = Object.freeze([
  {
    key: "zeren_tobacco", giver: "泽仁", giverDistrict: "鱼定村", kind: "punish",
    title: "替泽仁把那一脚还回去", target: { name: "白玛次仁", district: "鱼定土司" },
    reason: "白玛次仁来村里催差役，一脚踢翻了泽仁晒了一冬的烟叶。泽仁当面赔笑弯腰，背地里把烟杆磨了三夜。",
    reward: { money: 30, item: { name: "灌铅黑檀烟杆", category: "weapon", quality: "紫", desc: "泽仁跟马帮走藏边时用的烟杆，铁箍里灌了铅，夜里敲过狼头。如今只拿来敲鞋底。" } },
  },
  {
    key: "caidan_teabrick", giver: "才旦", giverDistrict: "鱼定村", kind: "fetch",
    title: "替才旦买一块茶砖较真", item: { name: "雅州边茶砖", district: "丹霞城", shopName: "溪卡纳租庄仓" },
    reason: "才旦算出周铭章柜上的茶砖少了一块，周掌柜咬定是他算错。才旦宁可自掏腰包买一块原样的摆回去，也要看看到底是谁错了。",
    reward: { money: 20, item: { name: "页脚画小人的收支册", category: "accessory", quality: "紫", sixDim: { 智谋: 2 }, desc: "才旦誊账的小册子，每页页脚都画着一个板着脸的小人，越翻越像周掌柜。" } },
  },
  {
    key: "sutang_rose", giver: "苏唐", giverDistrict: "鱼定村", kind: "fetch",
    title: "替苏唐捎一瓶玫瑰花酿", item: { name: "玫瑰花酿", district: "天都镇", shopName: "百花暗阁" },
    reason: "苏唐说师兄最爱她做的玫瑰糖糕，偏偏玫瑰花酱用完了。百花暗阁那地方她红着脸不肯去，问她为什么也不说。",
    reward: { money: 20, item: { name: "錾猫纹的切糕银刀", category: "weapon", quality: "紫", desc: "苏唐切糖糕用的小银刀，刀背錾着一只撅嘴的猫。她说吃醋的时候拿它切得最匀。" } },
  },
  {
    key: "qinghe_quenchoil", giver: "赵青禾", giverDistrict: "鱼定村", kind: "fetch",
    title: "替赵青禾偷偷买罐淬火油", item: { name: "孟记铁铺淬火油", district: "天都镇", shopName: "孟记铁铺" },
    reason: "赵青禾嘴上说孟记那是花架子，听说他家淬火油淬出的刀会泛青光，却托人去买一罐回来夜里偷偷试。千万别让孟小棠知道是她要的。",
    reward: { money: 30, item: { name: "青禾纹试手护腕", category: "armor", quality: "紫", desc: "赵青禾出师后打的第一件好活，袖口一样绣着青禾纹，她一直没舍得卖。" } },
  },
  {
    key: "xiaotang_blacksand", giver: "孟小棠", giverDistrict: "天都镇", kind: "fetch",
    title: "替孟小棠捎一包黑砂磨粉", item: { name: "鱼定黑砂磨粉", district: "鱼定村", shopName: "村东新炉铁铺" },
    reason: "孟小棠逢人就说鱼定村那座新炉不成气候，却想要一包赵青禾的黑砂磨粉，看看人家的刀口凭什么磨得那么亮。别说是她要的。",
    reward: { money: 30, item: { name: "没开刃的雪花钢短刀", category: "weapon", quality: "紫", desc: "孟小棠拿雪花钢胚试手的短刀，只差最后一道开刃。她说等哪天服了赵家，再亲手开。" } },
  },
  {
    key: "chenqi_heckler", giver: "说书人陈七", giverDistrict: "天都镇", kind: "punish",
    title: "替陈七把前排那位请出去", target: { name: "赫连铸", district: "天都镇" },
    reason: "赫连铸天天占着陈七场子的头排，听完不给茶钱，还专挑关子处喝倒彩。陈七放话，谁把他请出去，下一回书就拿谁当主角说。",
    reward: { money: 20, item: { name: "黄杨木醒木", category: "accessory", quality: "紫", sixDim: { 魅力: 2 }, desc: "陈七拍了半辈子的醒木，四角磨得溜圆，一拍下去满堂都静。" } },
  },
  {
    key: "aji_incense", giver: "说书瞎子阿吉", giverDistrict: "打箭炉", kind: "fetch",
    title: "替阿吉闻一闻陈七的香", item: { name: "云南沉水香块", district: "天都镇", shopName: "天都香行" },
    reason: "阿吉听说天都镇的陈七说书时点沉水香，客人一坐就是半日。他眼睛看不见，非要亲鼻子闻一闻那香到底有什么讲究。",
    reward: { money: 20, item: { name: "缺了一根弦的旧三弦", category: "accessory", quality: "紫", sixDim: { 魅力: 1, 悟性: 1 }, desc: "阿吉说书时弹的三弦，少了一根弦也照弹。他说缺的那根留给听书的人自己补。" } },
  },
  {
    key: "qingxuan_48th", giver: "青玄", giverDistrict: "雅江", kind: "spar",
    title: "替青玄赢松鹤道长一场", target: { name: "松鹤道长", district: "雅江" },
    reason: "青玄在剑坪上被松鹤道长一剑拍翻了四十七回。她不求别的，只想站在边上看清楚，那一剑到底是怎么拍下来的。",
    reward: { money: 20, item: { name: "刻满正字的木剑", category: "weapon", quality: "紫", desc: "青玄练剑用的木剑，剑身刻满了正字，每摔一回刻一笔。刻到第四十八笔她就不刻了。" } },
  },
  {
    key: "qingyi_pepper", giver: "青衣楼老板娘", giverDistrict: "雅江", kind: "fetch",
    title: "替老板娘买一包熊山花椒", item: { name: "熊山花椒", district: "雅江", shopName: "雅纸铺" },
    reason: "冷锅鱼断了花椒，老板娘急得三天没睡好。雅纸铺明明有货，可她前些日子刚当街骂过雅纸铺掌柜的字丑，死也不肯自己去买。",
    reward: { money: 30, item: { name: "捞鱼的老铜漏勺", category: "weapon", quality: "紫", desc: "江门街冷锅鱼老字号捞了几十年鱼的铜漏勺，柄上一道道全是牙印似的磕痕，打在人身上也疼。" } },
  },
  {
    key: "situ_smile", giver: "司徒瑛", giverDistrict: "锦官城", kind: "spar",
    title: "替司徒瑛试一试照微那一笑", target: { name: "照微", district: "锦官城" },
    reason: "司徒瑛想看清照微笑着说话时剑是怎么出鞘的，自己去试又怕挨玄尘师太的骂，托你先去替他挨这一剑。",
    reward: { money: 20, item: { name: "白猿献果木雕", category: "accessory", quality: "紫", sixDim: { 身法: 2 }, desc: "司徒瑛照着传说雕的白猿，猴爪托着一只果子，他说练拳卡住时摸一摸就通了。" } },
  },
  {
    key: "wuwei_scorpion", giver: "唐无味", giverDistrict: "蜀南唐堡", kind: "fetch",
    title: "替唐无味买一撮毒蝎粉", item: { name: "毒蝎粉", district: "锦官城", shopName: "唐门暗器铺" },
    reason: "唐无味在配一道没人敢下筷的菜，就差一撮毒蝎粉。可锦官城那家暗器铺是唐三少开的，两人见面连眼皮都不抬。",
    reward: { money: 30, item: { name: "试过百毒的银筷", category: "accessory", quality: "紫", desc: "唐无味试毒用的银筷，试过的毒数不过来，如今什么都不变色了。他说筷子也学会了不怕。" } },
  },
  {
    key: "yundan_scale", giver: "云丹梅朵", giverDistrict: "丹霞城", kind: "punish",
    title: "替云丹梅朵讨回三斗青稞", target: { name: "收租管事·旺堆", district: "丹霞城" },
    reason: "旺堆收租时秤砣偏了半分，短了佃户三斗青稞。云丹梅朵隔着人群一听铜秤落盘就知道，可同是萨迦的人，她不便亲自出手。",
    reward: { money: 30, item: { name: "准得过分的铜秤砣", category: "accessory", quality: "紫", sixDim: { 气运: 1, 智谋: 1 }, desc: "十八溪卡庄仓里最准的一枚铜秤砣，挂在腰间走路都端正。云丹梅朵说有它在，谁也短不了谁。" } },
  },
  {
    key: "luosang_fivewheels", giver: "洛桑曲培", giverDistrict: "丹霞城", kind: "spar",
    title: "替洛桑曲培接大轮法王五轮", target: { name: "大轮法王·卓玛嘉", district: "丹霞城" },
    reason: "洛桑曲培笑嘻嘻地出了道题：谁能接住大轮法王五轮回旋而不退半步，他就把辩经坛底下埋着的东西挖出来。",
    reward: { money: 40, item: { name: "辩经坛下的金铜飞轮", category: "weapon", quality: "橙", desc: "埋在辩经坛石板底下的一枚金铜飞轮，轮齿已经磨钝，转起来还是嗡嗡作响。谁埋的，洛桑曲培笑而不答。" } },
  },
  {
    key: "yunyi_whetsand", giver: "石云衣", giverDistrict: "鱼定土司", kind: "fetch",
    title: "替石云衣捎一包磨刀砂", item: { name: "鱼定黑砂磨粉", district: "鱼定村", shopName: "村东新炉铁铺" },
    reason: "府库的磨刀砂用完了，领用文书卡在陆福生那儿批不下来。石云衣认印不认人，宁可自掏腰包，也不去求那个铁面账房。",
    reward: { money: 30, item: { name: "府库旧马刀", category: "weapon", quality: "紫", desc: "甲仗库里一把没登册的旧马刀，石云衣擦了好几年，说它比册子上那些都老实。" } },
  },
]);

const quirkId = (q) => `rq_${q.key}`;

// 这一块榜此刻能出的手写反差委托：委托人在榜的周边、在世；对手在世；没交过差。
// 「正接着」不在此排除（界面另行滤掉），免得一接单整块榜跟着重排。
function quirkCandidates(around, dead, flags = []) {
  const near = new Set(around);
  return QUIRKY_COMMISSIONS.filter((q) => near.has(q.giverDistrict) && !dead.has(q.giver)
    && (!q.target || !dead.has(q.target.name))
    && !flags.includes(`quest_done_${quirkId(q)}`));
}

function quirkEntry(q, district, win) {
  return {
    id: quirkId(q), quirk: true, kind: q.kind, window: win, boardDistrict: district,
    giver: q.giver, giverTitle: (RESIDENT_NPCS[q.giverDistrict] || []).find((n) => n.name === q.giver)?.title || "",
    giverDistrict: q.giverDistrict, title: q.title, reason: q.reason,
    ...(q.target ? { target: { ...q.target, title: (RESIDENT_NPCS[q.target.district] || []).find((n) => n.name === q.target.name)?.title || "" } } : {}),
    ...(q.item ? { item: { ...q.item } } : {}),
    reward: { money: q.reward.money, item: { ...q.reward.item }, heirloom: true },
  };
}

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
  // 保底一张手写反差委托：三张里至少一张有意思的，不全是跑腿
  // 手写池单独一条随机流：交掉一张反差单后补上来的是另一张，不打乱另外两张程序化委托
  const quirk = pick(quirkCandidates(around, dead, flags), seededRand(win, `反差委托·${district}`));
  if (quirk) {
    out.push(quirkEntry(quirk, district, win));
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
      out.push({ ...base, title: `教训${t.title || ""}${t.name}`, target: { name: t.name, title: t.title || "", district: t.district } });
    } else {
      const ware = pick(wares, rng);
      if (!ware) continue;
      out.push({ ...base, title: `替${giver.name}捎一件「${ware.name}」`, item: ware });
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
