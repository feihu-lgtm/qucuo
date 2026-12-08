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
  remitTills, planShopAlerts, replyResolves, PANTRY_MAX, DELEGATE_FAVOR_MIN,
} from "../../domain/rules/kitchen/foodNetwork.js";
import { withdrawalSummary } from "../bank/logic.js";
import { pigeonDelayShichen } from "../pigeon/logic.js";
import { applyInboundLetter } from "../pigeon/inbound.js";
import { worldLensForState } from "./worldLens.js";
import { bankRateMult } from "../../domain/rules/livingWorld/buildingRules/finance.js";
import { isNpcVisibleInInnerRoom } from "../../domain/rules/map/innerMap.js";
import { isCompanionUnlockedByName, activeCompanion } from "../../domain/rules/companion/companion.js";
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
  const ledger = cookLedgerOf(state);
  const privateRecipes = ledger.privateRecipes;
  const menu = dishes.map((d) => menuDishOf(d, privateRecipes, ledger.unlockedRecipes));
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
export const shopPinId = (siteKey) => `rdv_shop_${siteKey}`;
export const foodLetterId = (siteKey, day) => `letter_food_${siteKey}_${day}`;
const PIN_FOREVER = Number.MAX_SAFE_INTEGER;
const managerName = (net, shop) => net.apprentices[shop?.managerId]?.name || resolveNpcById(shop?.managerId)?.name || null;

// 出师掌柜驻店：复用约会落点（世界.约会 + runRendezvous 钉人 + pursuitInnerRoom），与同屋校验同源。
function shopPins(state, net) {
  const have = new Set((state?.varTree?.世界?.约会 || []).map((r) => r?.id));
  const pins = [];
  for (const [k, shop] of Object.entries(net.shops)) {
    const site = SHOP_SITE_BY_KEY[k];
    const name = managerName(net, shop);
    if (!site || !name || have.has(shopPinId(k))) continue;
    pins.push({
      id: shopPinId(k), npcName: name, district: site.district, inner: site.room, note: "", sentAt: state.time || 0,
      arriveAt: state.time || 0, leaveAt: PIN_FOREVER, status: "pending", answer: "accept", reason: "", replied: true, shopKey: k,
    });
  }
  return pins;
}

// 未化解的风控：本人到店镇场即解；收到急报后回信出主意按智谋/魅力确定性检定（每桩只检一次）。
function resolveIncidents(state, net) {
  const shops = { ...net.shops };
  const logs = [];
  const box = state?.varTree?.世界?.来信箱 || [];
  for (const [k, shop] of Object.entries(shops)) {
    const inc = shop?.incident;
    if (!inc || inc.status !== "open") continue;
    const site = SHOP_SITE_BY_KEY[k];
    if (site && state?.room?.name === site.district && state?.innerRoomName === site.room) {
      shops[k] = { ...shop, incident: { ...inc, status: "onsite" } };
      logs.push({ t: "sys", text: `  你亲自坐镇${site.room}，${inc.kind}的风波平了。` });
      continue;
    }
    if (inc.replyChecked || !inc.letterId) continue;
    const got = box.find((l) => l?.id === inc.letterId);
    const name = managerName(net, shop);
    const sent = got && (state?.varTree?.角色?.[name]?.飞鸽 || []).some((m) => m?.dir === "send" && m.turn >= got.turn);
    if (!sent) continue;
    const ok = replyResolves(inc, k, state?.char?.special);
    shops[k] = { ...shop, incident: { ...inc, replyChecked: true, ...(ok ? { status: "reply" } : {}) } };
    logs.push({ t: "sys", text: ok ? `  ${name}照你回信的主意办，${inc.kind}之事化解了。` : `  ${name}按你信里说的试了，${inc.kind}之事仍没摆平。` });
  }
  return { net: { ...net, shops }, logs };
}

export function settleFoodNetwork(state) {
  const day = today(state);
  const net0 = readFoodNetwork(state?.varTree);
  if (!Object.keys(net0.shops).length) return null;
  const settled = settleNetwork(net0, day, foodNetworkContext(state));
  const remit = remitTills(settled.net, day);
  const alerts = planShopAlerts(remit.net, day);
  const resolved = resolveIncidents(state, alerts.net);
  const letters = alerts.alerts.flatMap((a) => {
    const shop = resolved.net.shops[a.shopKey];
    const name = managerName(resolved.net, shop);
    if (!name) return [];
    const site = SHOP_SITE_BY_KEY[a.shopKey];
    const inc = shop?.incident;
    const selfResolved = a.kind !== "求援" && inc?.kind === a.kind && inc.status !== "open";
    const arriveTime = (state.time || 0) + pigeonDelayShichen({ room: state.room, varTree: { 角色: { [name]: { 所在地: site.district } } } }, name).delay * 2;
    return [{
      id: foodLetterId(a.shopKey, day), npcName: name, sentAt: state.time || 0,
      arriveTime,
      foodMeta: { shopKey: a.shopKey, kind: a.kind, selfResolved, arrears: a.arrears, district: site.district, room: site.room, day },
      // 欠租求援信落地时自动登记回店处置行程（由 foodNetwork.js 单口权威负责，避免与 worldNews 重复或丢行程）
      ...(a.kind === "求援" ? {
        itinerary: {
          kind: "urgent",
          district: site.district,
          inner: site.room,
          note: `赶回处置${site.district}${site.room}欠租求援`,
          startAt: arriveTime,
          endAt: arriveTime + 48,
        },
      } : {}),
    }];
  });
  const shops = { ...resolved.net.shops };
  for (const l of letters) {
    const inc = shops[l.foodMeta.shopKey].incident;
    if (l.foodMeta.kind !== "求援" && inc && !inc.letterId && inc.kind === l.foodMeta.kind) shops[l.foodMeta.shopKey] = { ...shops[l.foodMeta.shopKey], incident: { ...inc, letterId: l.id } };
  }
  const net = { ...resolved.net, shops };
  const pins = shopPins(state, net);
  if (JSON.stringify(net) === JSON.stringify(net0) && !pins.length) return null;
  const bank = remit.amount > 0 ? withdrawalSummary(state, { rateMult: bankRateMult(worldLensForState(state)) }) : null;
  const logs = [...resolved.logs];
  if (remit.amount > 0) logs.push({ t: "sys", text: `  永盛钱庄汇票到：各分号账房共${remit.amount}两已划入你的存款。` });
  return {
    changes: {
      ...(bank ? { deposit: bank.total + remit.amount, depositedAt: state.time || 0 } : {}),
      varTree: (prev) => {
        const world = prev?.世界 || {};
        const queued = world.来信待发 || [];
        const fresh = letters.filter((l) => !queued.some((q) => q?.id === l.id) && !(world.来信箱 || []).some((q) => q?.id === l.id));
        const rdv = world.约会 || [];
        const addPins = pins.filter((p) => !rdv.some((r) => r?.id === p.id));
        return {
          ...prev,
          世界: {
            ...world,
            食业: net,
            ...(fresh.length ? { 来信待发: [...queued, ...fresh] } : {}),
            ...(addPins.length ? { 约会: [...rdv, ...addPins] } : {}),
          },
        };
      },
    },
    logs,
  };
}
export const foodNetworkRule = {
  id: "cook9FoodNetwork",
  deps: (state) => [
    dayOfTime(state?.time), Object.keys(readFoodNetwork(state?.varTree).shops).length, state?.room?.name, state?.innerRoomName,
    (state?.varTree?.世界?.来信箱 || []).length, (state?.varTree?.世界?.约会 || []).length, state?.time,
  ],
  run: (state) => settleFoodNetwork(state),
};

// 掌柜急报落地：AI 只写信；空正文/失败返回 null（零状态，信留待发队列）。
export function foodLetterResult(state, letter, aiText) {
  const text = String(aiText || "").trim();
  if (!text || !letter?.foodMeta) return null;
  if (!(state?.varTree?.世界?.来信待发 || []).some((l) => l?.id === letter.id)) return null;
  return applyInboundLetter(state, letter, text);
}
export function foodLetterFacts(letter) {
  const m = letter?.foodMeta || {};
  const what = {
    求援: `分号连欠铺租已满三日，欠${m.arrears || 0}两，掌柜撑不住了，求东家拿主意`,
    挖角: "同行出高价挖店里的帮厨",
    加征: "官府差役上门加征铺税",
    奇闻: "有食客说在菜里吃出了怪事，闹得满街议论",
    怪料: "地宫来的商人上门兜售来路不明的怪料",
  }[m.kind] || "店里出了事";
  const how = m.kind === "求援" ? "" : (m.selfResolved ? "掌柜已经自己摆平了，只是报个平安" : "掌柜摆不平，请东家回信出主意或亲自回来镇场");
  return `写信人是${m.district}${m.room}分号掌柜${letter?.npcName}，写给东家（主角）。事由：${what}。${how}。只写这封信，不得许诺或改动银两、物品与结果。`;
}

// —— 同伴代厨：同行同伴好感≥40、见过主角掌勺，本人在分号按预算真扣银两补进料仓 ——
export function probeDelegate(state, budget) {
  const { site, shop } = shopHere(state);
  if (!shop) return refuse("这里不是你的分号。");
  const comp = activeCompanion(state?.companionState);
  const name = comp?.data?.name || comp?.label;
  if (!comp || comp.beast || !name) return refuse("身边没有能掌勺的同伴。");
  if (favorOf(state, name) < DELEGATE_FAVOR_MIN) return refuse(`${name}和你还没熟到替你管灶的地步。`);
  if (!(cookLedgerOf(state).cooked > 0)) return refuse(`${name}还没见你下过厨，不知该补什么料。`);
  const net = readFoodNetwork(state?.varTree);
  const amount = Math.floor(Number(budget));
  if (!Number.isFinite(amount) || amount <= 0) return refuse("预算得是正数。");
  if (net.pantry + amount > PANTRY_MAX) return refuse(`料仓至多存${PANTRY_MAX}两的货。`);
  if ((state?.char?.money || 0) < amount) return refuse("身上银两不够。");
  return { pass: true, site, shop, name, amount };
}
export function settleDelegate(state, budget) {
  const p = probeDelegate(state, budget);
  if (!p.pass) return err(p.refuse);
  return {
    changes: {
      time: nextHour(state),
      char: applyWrite(state, add("char.money", -p.amount)).state.char,
      varTree: networkWrite((n) => ({ ...n, pantry: n.pantry + p.amount })),
    },
    logs: [],
    facts: `主角在分号${p.site.room}交给同伴${p.name}${p.amount}两，托其替各分号补料。只写托付画面，不得改数目。`,
  };
}
