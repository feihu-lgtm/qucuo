// COOK-9 食业网可玩界面只读视图：只读主干已合入的 varTree.世界.食业 一本账（readFoodNetwork），不另立账本。
// 判门原因全取 features/buildings/foodNetwork 的 probe*；数值全取 domain/rules/kitchen/foodNetwork 同一函数；只读不写。
//   分号：SHOP_SITES 七处候选、SHOP_CAP 四家上限、盘店 probeOpenShop、收锅/收账/代厨补料 probe、今日流水预估 shopDayNet
//   徒弟：APPRENTICE_CAP 六名、带教 观摩/抄本（probeTrain）、出师线 GRADUATE_MIN、掌柜驻店钉点（世界.约会 rdv_shop_*）
//   账房：每店 till/arrears/needsHelp，周回款 remitTills 划入钱庄存款（REMIT_DAYS），收账即日一次
//   急报：世界.来信待发（在途）/来信箱（落地）里带 foodMeta 的掌柜来信，与该店 incident 状态对照
import {
  APPRENTICE_CAP, ARREARS_HELP_DAYS, DELEGATE_FAVOR_MIN, GRADUATE_MIN, INCIDENT_DAYS, LETTER_COOLDOWN_DAYS,
  NETWORK_DAILY_CAP, PANTRY_MAX, REMIT_DAYS, SHOP_CAP, SHOP_DISHES, SHOP_POTS_MAX, SHOP_POTS_MIN, SHOP_SITES,
  TRAIN_GAIN, activeIncident, dayOfTime, isGraduated, isMeatDish, isShopPot, managerShopOf, menuDishOf, readFoodNetwork,
  shopDayNet, siteAt, tillCap, weekOfDay, RECRUIT_FAVOR_MIN,
} from "../domain/rules/kitchen/foodNetwork.js";
import {
  foodNetworkContext, probeCollect, probeDelegate, probeOpenShop, probeReclaimPot, probeRecruit, probeTrain, shopPinId,
} from "../features/buildings/foodNetwork.js";
import { RECIPES, isRecipeUnlocked } from "../domain/rules/economy/cooking.js";
import { cookLedgerOf } from "../domain/rules/economy/cookArt.js";
import { resolveNpcById } from "../domain/rules/npc/resolveNpcById.js";
import { slainNames } from "../domain/rules/combat/lethal.js";
import { isCompanionUnlockedByName } from "../domain/rules/companion/companion.js";
import { isNpcVisibleInInnerRoom } from "../domain/rules/map/innerMap.js";

export {
  APPRENTICE_CAP, ARREARS_HELP_DAYS, DELEGATE_FAVOR_MIN, GRADUATE_MIN, INCIDENT_DAYS, LETTER_COOLDOWN_DAYS,
  NETWORK_DAILY_CAP, PANTRY_MAX, REMIT_DAYS, SHOP_CAP, SHOP_DISHES, SHOP_POTS_MAX, SHOP_POTS_MIN, TRAIN_GAIN,
};

const nameOf = (it) => (typeof it === "object" ? it?.name : it);
const blockOf = (run) => {
  try {
    const p = run();
    return p?.pass ? null : p?.refuse || "眼下办不了";
  } catch {
    return "这一项的账目残缺，暂时办不了";
  }
};

// 人在不在：生死簿、入队同伴（与 probeRecruit / ceremonyNpcAvailable 同源判定）；不在的人只标注，不锁其他店与面板。
function personStatus(state, name) {
  if (!name) return "unknown";
  if (slainNames(state?.varTree).has(name)) return "dead";
  if (isCompanionUnlockedByName(state?.companionState, name)) return "companion";
  return "ok";
}
export const STATUS_LABEL = Object.freeze({ dead: "已不在人世", companion: "随你同行中", unknown: "名册里查不到", ok: "" });

const INCIDENT_STATUS = Object.freeze({ open: "未化解", self: "掌柜自己摆平了", onsite: "你坐镇平了", reply: "照回信化解了" });
export const INCIDENT_EFFECT = Object.freeze({ 挖角: "客流 ×0.75", 加征: "铺租 ×1.5", 奇闻: "客流 ×0.7", 怪料: "料钱 ×1.25" });

function apprenticeRows(state, net, day) {
  const recipes = cookLedgerOf(state).privateRecipes;
  return Object.values(net.apprentices).map((a) => {
    const status = personStatus(state, a.name);
    const shopKey = managerShopOf(net, a.npcId);
    return {
      npcId: a.npcId, name: a.name, 厨艺: a.厨艺, 掌柜: a.掌柜, 胆气: a.胆气,
      graduated: isGraduated(a), need: { 厨艺: Math.max(0, GRADUATE_MIN.厨艺 - a.厨艺), 掌柜: Math.max(0, GRADUATE_MIN.掌柜 - a.掌柜) },
      trainedToday: a.trainedDay === day, copied: a.copied || [], shopKey, status, statusLabel: STATUS_LABEL[status],
      train: {
        观摩: blockOf(() => probeTrain(state, a.npcId, "观摩")),
        抄本: recipes.map((r) => ({ recipe: r.name, block: blockOf(() => probeTrain(state, a.npcId, "抄本", r.name)) })),
      },
    };
  });
}

// 当面可收的徒弟：本房真实可见、能说话的名册人物（同 probeRecruit 口径）。
function recruitRows(state, net) {
  const room = state?.room;
  return (room?.npcs || [])
    .filter((n) => n?.id && !n.beast && !n.cannotSpeak && isNpcVisibleInInnerRoom(room?.name, state?.innerRoomName, n) && resolveNpcById(n.id))
    .filter((n) => !net.apprentices[n.id])
    .map((n) => ({ npcId: n.id, name: n.name, favor: Number(state?.varTree?.角色?.[n.name]?.好感度) || 0, block: blockOf(() => probeRecruit(state, n.id)) }));
}

// 盘店草案的可选项：出师、未掌店、人还在的徒弟；包里的闲置真锅；菜谱与私房谱（素斋去荤）。
export function openShopOptions(state) {
  const net = readFoodNetwork(state?.varTree);
  const site = siteAt(state?.room?.name, state?.innerRoomName);
  const inv = Array.isArray(state?.inv) ? state.inv : [];
  // 闲置锅按背包槽位逐口列出：同名两口也各是一项（PR #921 Review），提交时仍按后端契约给锅名串（同名选两口就传两次）
  const pots = inv.map((it, slot) => ({ slot, name: nameOf(it) })).filter((p) => p.name && isShopPot(p.name));
  const potNames = pots.map((p) => p.name);
  const ledger = cookLedgerOf(state);
  const privateRecipes = ledger.privateRecipes;
  const unlockedRecipes = ledger.unlockedRecipes;
  const dishes = [...RECIPES.filter((r) => isRecipeUnlocked(r, unlockedRecipes)).map((r) => r.name), ...privateRecipes.map((r) => r.name)]
    .filter((d, i, all) => all.indexOf(d) === i)
    .filter((d) => !(site?.meatless && isMeatDish(menuDishOf(d, privateRecipes, unlockedRecipes))));
  const managers = Object.values(net.apprentices)
    .filter((a) => isGraduated(a) && !managerShopOf(net, a.npcId) && personStatus(state, a.name) === "ok")
    .map((a) => ({ npcId: a.npcId, name: a.name }));
  return { site, pots, potNames, dishes, managers };
}

export const openShopBlock = (state, payload) => blockOf(() => probeOpenShop(state, payload));

function shopRows(state, net, day) {
  const ctxOf = foodNetworkContext(state);
  const here = siteAt(state?.room?.name, state?.innerRoomName);
  const pins = new Set((state?.varTree?.世界?.约会 || []).map((r) => r?.id));
  return SHOP_SITES.map((site) => {
    const shop = net.shops[site.key] || null;
    const base = {
      key: site.key, district: site.district, room: site.room, capital: site.capital, rent: site.rent, traffic: site.traffic,
      price: site.price, techs: site.techs, meatless: Boolean(site.meatless), here: here?.key === site.key,
    };
    if (!shop) return { ...base, owned: false };
    const manager = net.apprentices[shop.managerId] || null;
    const managerName = manager?.name || resolveNpcById(shop.managerId)?.name || null;
    const status = personStatus(state, managerName);
    let preview = null;
    try {
      const d = shopDayNet(shop, site, manager, day, ctxOf(site.key));
      preview = { net: d.net, customers: d.customers, helpers: d.helpers, foodCost: d.foodCost ?? null, cutoff: d.cutoff };
    } catch { preview = null; }
    const inc = shop.incident || null;
    const live = activeIncident(shop, day);
    return {
      ...base, owned: true, managerId: shop.managerId, managerName, managerStatus: status, managerStatusLabel: STATUS_LABEL[status],
      pinned: pins.has(shopPinId(site.key)),
      pots: (shop.pots || []).map(nameOf), dishes: (shop.dishes || []).map((d) => d?.name || d),
      openedDay: shop.openedDay, till: Math.max(0, Number(shop.till) || 0), tillCap: tillCap(),
      arrears: Math.max(0, Number(shop.arrears) || 0), arrearsDays: Math.max(0, Number(shop.arrearsDays) || 0), needsHelp: Boolean(shop.needsHelp),
      collectedToday: shop.lastCollectDay === day,
      incident: inc ? { kind: inc.kind, day: inc.day, status: inc.status, statusLabel: INCIDENT_STATUS[inc.status] || inc.status, live: Boolean(live), effect: INCIDENT_EFFECT[inc.kind] || "", letterId: inc.letterId || null } : null,
      nextLetterDay: Number.isFinite(shop.lastLetterDay) ? shop.lastLetterDay + LETTER_COOLDOWN_DAYS : null,
      preview,
      collect: base.here ? blockOf(() => probeCollect(state)) : `得到${site.room}当面结账`,
      reclaim: (shop.pots || []).map((p, i) => ({ key: `${i}:${nameOf(p)}`, pot: nameOf(p), block: base.here ? blockOf(() => probeReclaimPot(state, nameOf(p))) : `得到${site.room}才收得回锅` })),
    };
  });
}

function replyBlockOf(letter, meta, inc, status, pigeons) {
  if (meta.kind === "求援") return "欠租回信抵不了——得靠分号盈利周转，或亲自回店料理";
  if (letter.where === "pending") return "信鸽还在路上，等信到了才能回信出主意";
  if (status !== "ok") return `${letter.npcName}${STATUS_LABEL[status]}，信送不到`;
  if (!inc) return "这桩风波已不在账上";
  if (inc.replyChecked) return "这桩已经按回信检定过了";
  if (inc.status !== "open") return "这桩已经平了，不必再出主意";
  if (pigeons <= 0) return "没有信鸽——去驿站买鸽子再回信";
  return null;
}

// 掌柜急报：在途（来信待发，尚未落地）与已到（来信箱，读未读），带 foodMeta 的才算；与该店风控当前状态对照。
function letterRows(state, net) {
  const world = state?.varTree?.世界 || {};
  const pending = (world.来信待发 || []).filter((l) => l?.foodMeta).map((l) => ({ ...l, where: "pending" }));
  const inbox = (world.来信箱 || []).filter((l) => l?.foodMeta).map((l) => ({ ...l, where: "inbox" }));
  return [...pending, ...inbox].map((l) => {
    const m = l.foodMeta;
    const shop = net.shops[m.shopKey] || null;
    const inc = shop?.incident && shop.incident.letterId === l.id ? shop.incident : null;
    const status = personStatus(state, l.npcName);
    return {
      id: l.id, npcName: l.npcName, where: l.where, read: l.where === "inbox" ? Boolean(l.read) : false,
      content: l.where === "inbox" ? l.content || "" : "", arriveTime: l.arriveTime ?? l.turn ?? null,
      shopKey: m.shopKey, kind: m.kind, district: m.district, room: m.room, day: m.day, arrears: m.arrears || 0, selfResolved: Boolean(m.selfResolved),
      incidentStatus: inc ? inc.status : null, incidentLabel: inc ? INCIDENT_STATUS[inc.status] || inc.status : null,
      replyChecked: Boolean(inc?.replyChecked),
      needsAction: m.kind === "求援" ? Boolean(shop?.needsHelp) : inc?.status === "open",
      writerStatus: status, writerStatusLabel: STATUS_LABEL[status],
      // 可否回信化解与「待关注」分开（PR #921 Review）：后端 resolveIncidents 只检定绑了 letterId 的风控事件，
      // 且只认来信落箱之后寄出的回信——求援（欠租）与在途的信回了也白耗信鸽。
      replyBlock: replyBlockOf(l, m, inc, status, Number(state?.char?.pigeons) || 0),
    };
  }).sort((a, b) => Number(b.needsAction) - Number(a.needsAction) || (b.day || 0) - (a.day || 0));
}

export function foodNetworkView(state) {
  const net = readFoodNetwork(state?.varTree);
  const day = dayOfTime(state?.time);
  const shops = shopRows(state, net, day);
  const owned = shops.filter((s) => s.owned);
  const here = shops.find((s) => s.here) || null;
  return {
    day, money: Number(state?.char?.money) || 0, pigeons: Number(state?.char?.pigeons) || 0,
    pantry: net.pantry, deposit: Number(state?.deposit) || 0,
    remit: { lastWeek: net.lastRemitWeek, nextDay: (weekOfDay(day) + 1) * REMIT_DAYS, tillTotal: owned.reduce((a, s) => a + s.till, 0) },
    shops, ownedCount: owned.length, here,
    apprentices: apprenticeRows(state, net, day), recruit: recruitRows(state, net),
    letters: letterRows(state, net),
    delegate: here?.owned ? { block: blockOf(() => probeDelegate(state, 1)) } : null,
    delegateBlockFor: (budget) => blockOf(() => probeDelegate(state, budget)),
    recruitFavorMin: RECRUIT_FAVOR_MIN,
  };
}
