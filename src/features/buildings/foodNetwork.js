// COOK-9a 食业网 features：收徒/带徒/盘店/收回闲置锅/收账（probe 纯探闸 + settle 纯落账，叙事走 narrateFoodBeat），
// 以及跨日结算世界规则 foodNetworkRule（零 AI、按日幂等）。账只写 varTree.世界.食业（ai:false）与 char.money / inv。
import { add, applyWrite } from "../../domain/rules/state/applyWrite.js";
import { resolveNpcById } from "../../domain/rules/npc/resolveNpcById.js";
import { factionOfDistrict, factionRepOf } from "../../domain/rules/economy/factionRep.js";
import { cookLedgerOf } from "../../domain/rules/economy/cookArt.js";
import {
  APPRENTICE_CAP, SHOP_CAP, RECRUIT_FAVOR_MIN, SHOP_POTS_MIN, SHOP_POTS_MAX, SHOP_DISHES, SHOP_SITE_BY_KEY,
  readFoodNetwork, siteAt, seedApprenticeDims, isGraduated, trainApprentice, managerShopOf, isShopPot,
  menuDishOf, isMeatDish, settleNetwork, dayOfTime,
} from "../../domain/rules/kitchen/foodNetwork.js";
import { worldLensForState } from "./worldLens.js";
import { isNpcVisibleInInnerRoom } from "../../domain/rules/map/innerMap.js";
import { isCompanionUnlockedByName } from "../../domain/rules/companion/companion.js";
import { slainNames } from "../../domain/rules/combat/lethal.js";

const refuse = (text) => ({ pass: false, refuse: text });
const err = (text) => ({ changes: {}, logs: [{ t: "err", text: `  ${text}` }] });
const today = (state) => dayOfTime(state?.time);
const nextHour = (state) => (state.time || 0) + 1;

function networkWrite(update) {
  return (prev) => {
    const world = prev?.世界 || {};
    return { ...prev, 世界: { ...world, 食业: update(readFoodNetwork(prev)) } };
  };
}
const inRoom = (state, npc) => (state?.room?.npcs || []).some((n) =>
  (n?.id === npc.id || n?.name === npc.name) && isNpcVisibleInInnerRoom(state?.room?.name, state?.innerRoomName, { ...npc, ...n }));
const favorOf = (state, name) => Number(state?.varTree?.角色?.[name]?.好感度) || 0;

// —— 收徒：真实名册人物、本人同房、好感≥40、未满 6 名 ——
export function probeRecruit(state, npcId) {
  const net = readFoodNetwork(state?.varTree);
  const npc = resolveNpcById(npcId);
  if (!npc || npc.beast || npc.cannotSpeak) return refuse("名册里没有这个人。");
  if (net.apprentices[npcId]) return refuse(`${npc.name}已经是你的徒弟了。`);
  if (slainNames(state?.varTree).has(npc.name)) return refuse(`${npc.name}已不在人世。`);
  if (isCompanionUnlockedByName(state?.companionState, npc.name)) return refuse(`${npc.name}正与你同行，不必拜灶上师父。`);
  if (Object.keys(net.apprentices).length >= APPRENTICE_CAP) return refuse(`徒弟已满${APPRENTICE_CAP}名。`);
  if (!inRoom(state, npc)) return refuse(`${npc.name}不在这里，得当面说。`);
  if (favorOf(state, npc.name) < RECRUIT_FAVOR_MIN) return refuse(`${npc.name}和你还没熟到肯拜你学灶。`);
  return { pass: true, npc };
}
export function settleRecruit(state, npcId) {
  const p = probeRecruit(state, npcId);
  if (!p.pass) return err(p.refuse);
  const dims = seedApprenticeDims(npcId);
  const entry = { npcId, name: p.npc.name, ...dims, recruitedDay: today(state), trainedDay: null, copied: [] };
  return {
    changes: {
      time: nextHour(state),
      varTree: networkWrite((n) => ({ ...n, apprentices: { ...n.apprentices, [npcId]: entry } })),
    },
    logs: [],
    facts: `${p.npc.name}拜主角为灶上师父，耗一个时辰。系统判定其厨艺${dims.厨艺}、掌柜${dims.掌柜}、胆气${dims.胆气}。只写拜师的画面，不得改数值。`,
  };
}

// —— 带徒：观摩（主角今日亲手出过菜）或抄本（传一道本人私房菜，只读私房谱）；每徒每日一次，须同房 ——
export function probeTrain(state, npcId, mode, recipeName) {
  const net = readFoodNetwork(state?.varTree);
  const a = net.apprentices[npcId];
  if (!a) return refuse("这不是你的徒弟。");
  const npc = resolveNpcById(npcId);
  if (!npc || !inRoom(state, npc)) return refuse(`${a.name}不在这里。`);
  if (a.trainedDay === today(state)) return refuse(`${a.name}今天已经学过了，贪多嚼不烂。`);
  const ledger = cookLedgerOf(state);
  if (mode === "观摩") {
    if (!ledger.dishes.some((d) => dayOfTime(d?.time) === today(state))) return refuse("今天你还没亲手做过菜，没得看。");
    return { pass: true, a };
  }
  if (mode === "抄本") {
    const recipe = ledger.privateRecipes.find((r) => r?.name === recipeName);
    if (!recipe) return refuse("你的私房谱里没有这道菜。");
    if ((a.copied || []).includes(recipeName)) return refuse(`${a.name}已经抄过这道了。`);
    return { pass: true, a };
  }
  return refuse("没有这种带法。");
}
export function settleTrain(state, npcId, mode, recipeName) {
  const p = probeTrain(state, npcId, mode, recipeName);
  if (!p.pass) return err(p.refuse);
  const next = {
    ...trainApprentice(p.a, mode),
    trainedDay: today(state),
    copied: mode === "抄本" ? [...(p.a.copied || []), recipeName] : (p.a.copied || []),
  };
  return {
    changes: {
      time: nextHour(state),
      varTree: networkWrite((n) => ({ ...n, apprentices: { ...n.apprentices, [npcId]: next } })),
    },
    logs: [],
    facts: `主角带徒弟${p.a.name}${mode === "抄本" ? `传抄私房菜「${recipeName}」` : "在灶边观摩"}，耗一个时辰。系统判定厨艺${p.a.厨艺}→${next.厨艺}、掌柜${p.a.掌柜}→${next.掌柜}${isGraduated(next) && !isGraduated(p.a) ? "，已够出师" : ""}。只写传艺画面，不得改数值。`,
  };
}

// 背包里按名取若干件（同名多件按次序各取一件），取不齐返回 null。
function takeFromInv(inv, names) {
  const left = [...(inv || [])];
  const taken = [];
  for (const name of names) {
    const i = left.findIndex((it) => (typeof it === "object" ? it?.name : it) === name);
    if (i < 0) return null;
    taken.push(left[i]);
    left.splice(i, 1);
  }
  return { left, taken };
}

// —— 盘店：本人在真实饭馆房间、未满 4 家、出师徒弟掌柜、1–2 口闲置锅真从背包移出、3 道主打、本金真扣 ——
export function probeOpenShop(state, { managerId, pots = [], dishes = [] } = {}) {
  const site = siteAt(state?.room?.name, state?.innerRoomName);
  if (!site) return refuse("这里盘不了分号，得到大城镇的饭馆里谈。");
  const net = readFoodNetwork(state?.varTree);
  if (net.shops[site.key]) return refuse(`${site.room}已经是你的分号了。`);
  if (Object.keys(net.shops).length >= SHOP_CAP) return refuse(`分号最多${SHOP_CAP}家。`);
  const a = net.apprentices[managerId];
  if (!a) return refuse("掌柜得是你的徒弟。");
  if (!isGraduated(a)) return refuse(`${a.name}还没出师，撑不起一家店。`);
  if (managerShopOf(net, managerId)) return refuse(`${a.name}已经在掌另一家分号了。`);
  if (pots.length < SHOP_POTS_MIN || pots.length > SHOP_POTS_MAX) return refuse(`分号要挂${SHOP_POTS_MIN}到${SHOP_POTS_MAX}口闲置锅。`);
  if (!pots.every(isShopPot)) return refuse("挂出去的得是真锅，旧铁锅是你随身的，不外借。");
  const took = takeFromInv(state.inv, pots);
  if (!took) return refuse("包里没有这几口锅。");
  if (dishes.length !== SHOP_DISHES || new Set(dishes).size !== SHOP_DISHES) return refuse(`主打菜要定${SHOP_DISHES}道不同的。`);
  const privateRecipes = cookLedgerOf(state).privateRecipes;
  const menu = dishes.map((d) => menuDishOf(d, privateRecipes));
  if (menu.some((d) => !d)) return refuse("主打菜只能从菜谱或你的私房谱里选。");
  if (site.meatless && menu.some(isMeatDish)) return refuse(`${site.room}是香客斋堂，荤腥上不了桌。`);
  if ((Number(state.char?.money) || 0) < site.capital) return refuse(`盘下${site.room}要本金${site.capital}两，银两不够。`);
  return { pass: true, site, a, took, menu };
}
export function settleOpenShop(state, payload = {}) {
  const p = probeOpenShop(state, payload);
  if (!p.pass) return err(p.refuse);
  const day = today(state);
  const shop = {
    siteKey: p.site.key, managerId: p.a.npcId, pots: p.took.taken, dishes: p.menu,
    openedDay: day, lastSettledDay: day, till: 0, arrears: 0, arrearsDays: 0, needsHelp: false, lastCollectDay: null,
  };
  return {
    changes: {
      time: nextHour(state),
      char: applyWrite(state, add("char.money", -p.site.capital)).state.char,
      inv: p.took.left,
      varTree: networkWrite((n) => ({ ...n, shops: { ...n.shops, [p.site.key]: shop } })),
    },
    logs: [],
    facts: `主角在${p.site.district}盘下${p.site.room}作分号，付本金${p.site.capital}两，交出${payload.pots.join("、")}，掌柜是出师徒弟${p.a.name}，主打${p.menu.map((d) => d.name).join("、")}。只写交接画面，不得改数值。`,
  };
}

const shopHere = (state) => {
  const site = siteAt(state?.room?.name, state?.innerRoomName);
  const shop = site ? readFoodNetwork(state?.varTree).shops[site.key] : null;
  return { site, shop };
};

// —— 收回闲置锅：本人在该分号、至少留一口 ——
export function probeReclaimPot(state, potName) {
  const { site, shop } = shopHere(state);
  if (!shop) return refuse("这里不是你的分号。");
  const i = (shop.pots || []).findIndex((it) => it?.name === potName);
  if (i < 0) return refuse(`分号里没有${potName}。`);
  if (shop.pots.length <= SHOP_POTS_MIN) return refuse("分号至少得留一口锅开灶。");
  return { pass: true, site, shop, i };
}
export function settleReclaimPot(state, potName) {
  const p = probeReclaimPot(state, potName);
  if (!p.pass) return err(p.refuse);
  const pot = p.shop.pots[p.i];
  const pots = p.shop.pots.filter((_, j) => j !== p.i);
  return {
    changes: {
      inv: [...(state.inv || []), pot],
      varTree: networkWrite((n) => ({ ...n, shops: { ...n.shops, [p.site.key]: { ...n.shops[p.site.key], pots } } })),
    },
    logs: [],
    facts: `主角从分号${p.site.room}收回${potName}，放回包里。只写收锅画面。`,
  };
}

// —— 收账：本人在该分号、账房有银、同日只收一次 ——
export function probeCollect(state) {
  const { site, shop } = shopHere(state);
  if (!shop) return refuse("这里不是你的分号。");
  if (shop.lastCollectDay === today(state)) return refuse("今天已经结过账了。");
  if (!(shop.till > 0)) return refuse("账房里一文也没有。");
  return { pass: true, site, shop };
}
export function settleCollect(state) {
  const p = probeCollect(state);
  if (!p.pass) return err(p.refuse);
  const amount = p.shop.till;
  const day = today(state);
  return {
    changes: {
      char: applyWrite(state, add("char.money", amount)).state.char,
      varTree: networkWrite((n) => ({
        ...n, shops: { ...n.shops, [p.site.key]: { ...n.shops[p.site.key], till: 0, lastCollectDay: day } },
      })),
    },
    logs: [],
    facts: `主角在分号${p.site.room}收账，账房${amount}两全数交到主角手上${p.shop.arrears > 0 ? `，铺上仍欠租${p.shop.arrears}两` : ""}。只写结账画面，不得改数目。`,
  };
}

// —— 跨日结算：零 AI、按日幂等、跳日最多补 30 日 ——
export function foodNetworkContext(state) {
  return (siteKey) => {
    const district = SHOP_SITE_BY_KEY[siteKey]?.district;
    const faction = factionOfDistrict(district);
    const situations = worldLensForState(state, district)?.situations || [];
    return {
      repValue: faction ? factionRepOf(state?.varTree, faction) : 0,
      snow: situations.some((s) => s?.id === "sit_snowstorm_seal"),
    };
  };
}
export function settleFoodNetwork(state) {
  const net = readFoodNetwork(state?.varTree);
  const out = settleNetwork(net, today(state), foodNetworkContext(state));
  if (!out.changed) return null;
  return { changes: { varTree: networkWrite((n) => ({ ...n, shops: out.net.shops })) }, logs: [] };
}
export const foodNetworkRule = {
  id: "cook9FoodNetwork",
  deps: (state) => [dayOfTime(state?.time), Object.keys(readFoodNetwork(state?.varTree).shops).length],
  run: (state) => settleFoodNetwork(state),
};
