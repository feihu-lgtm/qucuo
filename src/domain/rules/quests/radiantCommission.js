// 程序化民间委托（设计稿《随机支线委托与开源奖励生成》第二节，按第十节修订：先上能玩的两类）。
//
// 告示栏每三日换一批，每块榜挂三张。全部从真实活世界抽，不凭空造人造物：
//   · 委托人：本据点与相邻据点的在世驻场（非兽、能开口、未阵亡）；
//   · 惩戒（punish）的对象：只挑滑头、恶汉、亡命徒一类（opportunist / lustful 原型且名号或门户带凶相），
//     等级不过 3——不会让玩家去打老村长、伙房阿婶；
//   · 取物（fetch）的东西：本据点或相邻据点铺子里买得到的白、绿品杂物，跑一趟一定办得成；
//   · 报酬：从委托人自己随身的东西里挑（他真有，才拿得出），品阶不过他的身家上限，按行当偏好加权。
// 七维修正只做看得见的两处（第十节修订二）：气运 8 起成色抬一档、智谋 7 起赏钱多两成——都写在告示栏卡片上。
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

const windowOf = (time) => Math.floor(Math.floor((Number(time) || 0) / 24) / COMMISSION_WINDOW_DAYS);

/**
 * 一块告示栏此刻挂的民间委托。district 是告示栏所在据点；time 是游戏小时。
 * 返回的每张单子都带稳定 id（据点 + 窗口 + 序号），接单与交差都按 id 重算比对。
 */
export function commissionBoard({ district, time = 0, varTree = null } = {}) {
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
  if (item && luck >= 8) {
    const up = QUALITY[Math.min(4, qIndex(item.quality) + 1)];
    if (up !== item.quality) { item = { ...item, quality: up }; tags.push(`气运 ${luck}：成色看涨`); }
  }
  if (wit >= 7) { money = Math.round(money * 1.2); tags.push(`智谋 ${wit}：多抠两成`); }
  return { reward: { money, item }, tags };
}
