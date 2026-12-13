// KITCHEN-2 驻灶营业 store 视图：UI 不直连 plugins/kitchen（插件边界守卫），
// 经本视图转一手——只读推导与纯结果构造，零直写。
import {
  kitchenOpenAt, kitchenMenu, wishTagFor, firesideFacts, draftDueOn,
  SERVICE_OPEN_TICK, SERVICE_CLOSE_TICK,
} from "../plugins/kitchen/rules/sessionCore.js";
import { cookLedgerOf, POT_DAILY_CAP } from "../domain/rules/economy/cookArt.js";
import { dayOfTime } from "../domain/rules/economy/pouch.js";
import { isNpcKnown } from "../domain/rules/npc/npcAwareness.js";
import { ceremonyNpcAvailable } from "../domain/rules/npc/ceremonyNpcAvailable.js";
import { resolveNpcById, resolveNpcIdByName } from "../domain/rules/npc/resolveNpcById.js";
import { judgeErrandMenu, pickWineIndex } from "../domain/rules/kitchen/chefErrand.js";
import { firesideClues, firesideLedgerOf, FIRESIDE_TOLD_CAP } from "../domain/rules/kitchen/firesideClues.js";

// ── 切片 1·驻灶营业中栏壳（Claude Web）：纯函数视图 + 写入构造的唯一转接位 ─────────────
// UI 读 kitchenModeView（只读、给定 state 即可测）；app 层的处理器经这里拿插件的
// 进出模式 / 呈菜 / 点将写入构造（插件边界守卫：主干只经本门面位读驻灶插件）。
import { enterKitchen, exitKitchen, seatGuests, draftTomorrow, kitchenSessionOf as sessionOf, DRAFT_CAP, SEAT_CAP } from "../plugins/kitchen/rules/sessionCore.js";
import { FLAVORS, TECHNIQUES, availableMaterials, ownedCookware } from "../domain/rules/economy/cooking.js";
import { knownFlavors, knownTechniques } from "../domain/rules/economy/cookArt.js";
import { isNpcVisibleInInnerRoom } from "../domain/rules/map/innerMap.js";
import { pouchView } from "../domain/rules/economy/pouch.js";
import {
  SU_TANG_RICE_WINE_SWEET_BONUS, SU_TANG_SNACKS, brewingSkillOf, suTangFullServiceUnlocked, suTangMoodOf,
} from "../domain/rules/companion/suTangKitchen.js";
import { readStove } from "../domain/rules/kitchen/qizaoLedger.js";
import { isSuTangAvailable } from "../domain/rules/companion/companionAnimals.js";
import { borrowRuleOf } from "../domain/rules/kitchen/kitchenBorrow.js";
import { companionMeta, travelingCompanionKeys } from "../domain/rules/companion/companion.js";

const hashOf = (text) => {
  let h = 0x811c9dc5;
  for (const ch of String(text)) { h ^= ch.codePointAt(0); h = Math.imul(h, 0x01000193) >>> 0; }
  return h >>> 0;
};

export { enterKitchen, exitKitchen, seatGuests, draftTomorrow, DRAFT_CAP, SEAT_CAP };
export { SU_TANG_RICE_WINE_SWEET_BONUS };

const SHICHEN = "子丑寅卯辰巳午未申酉戌亥";
export const tickLabel = (tick) => `${SHICHEN[Math.floor((((Number(tick) || 0) % 24) + 24) % 24 / 2)]}${(((Number(tick) || 0) % 2) === 0) ? "初" : "正"}`;

// 在场真客人：只取当前内室真看得见的 NPC（Review 修：原先抓全区名单落座）——开灶落座与视图同口径。
export function presentGuestsOf(state) {
  const room = state?.room;
  return (room?.npcs || []).filter((npc) => isNpcVisibleInInnerRoom(room?.name, state?.innerRoomName, npc));
}
// 点将明日：只收已相识、在册、在世未离场、未入队的真人，≤3 位，按点将顺序去重。
export function draftableNames(state, names = []) {
  const accepted = [];
  const rejected = [];
  const ok = ceremonyNpcAvailable(state || {});
  for (const name of [...new Set((names || []).filter((n) => typeof n === "string" && n))]) {
    const npc = resolveNpcById(resolveNpcIdByName(name));
    let why = null;
    if (!npc || npc.beast || npc.gender === "雄" || npc.gender === "雌") why = "名册里没有这个人";
    else if (!isNpcKnown(state?.varTree || {}, name)) why = "还不相识";
    else if (!ok(npc)) why = "已不在或正同行";
    else if (accepted.length >= DRAFT_CAP) why = `点将至多${DRAFT_CAP}位`;
    if (why) rejected.push({ name, why });
    else accepted.push(name);
  }
  return { accepted, rejected };
}
// 自家灶（借灶单上 kind 为 own 的家园灶房）：同行的人就在身边，跟着上桌；
// 炊烟一起，同据点里认识的街坊（不在这间屋、没随你走、没离场）按日种子最多过来两位。
export const HOME_DROP_IN_CAP = 2;
export const isHomeKitchen = (venueId) => borrowRuleOf(venueId)?.kind === "own";
export function homeTableGuests(state, venueId) {
  if (!isHomeKitchen(venueId)) return { companions: [], dropIns: [] };
  const cs = state?.companionState;
  const companions = travelingCompanionKeys(cs)
    .map((key) => companionMeta(cs, key))
    .filter((meta) => meta && meta.form !== "beast" && !meta.beast)
    .map((meta) => ({ name: meta.humanName || meta.displayName || meta.label, gender: "女" }))
    .filter((n) => typeof n.name === "string" && n.name);
  const here = new Set(presentGuestsOf(state).map((n) => n?.name));
  const ok = ceremonyNpcAvailable(state || {});
  const day = dayOfTime(state?.time);
  const dropIns = (state?.room?.npcs || [])
    .filter((n) => n?.name && !here.has(n.name) && !n.beast && n.gender !== "雄" && n.gender !== "雌"
      && !n.randomPasser && isNpcKnown(state?.varTree || {}, n.name) && ok(n))
    .sort((a, b) => hashOf(`smoke:${day}:${a.name}`) - hashOf(`smoke:${day}:${b.name}`))
    .slice(0, HOME_DROP_IN_CAP);
  return { companions, dropIns };
}

// 开灶落座：点将次日，已点之人（复核仍可点）优先落座，余位按日种子补在场真客；
// 自家灶再加同行的人与循着炊烟过来的街坊（homeTableGuests）。
export function kitchenSeatsFor(state, { venueId = state?.varTree?.世界?.驻灶?.venueId } = {}) {
  const session = sessionOf(state);
  const day = dayOfTime(state?.time);
  const priority = draftDueOn(session, day) ? draftableNames(state, session.draft).accepted : [];
  const home = homeTableGuests(state, venueId);
  const seated = seatGuests([...presentGuestsOf(state), ...home.companions], day, priority);
  const room = Math.max(0, SEAT_CAP - seated.length);
  return [...seated, ...home.dropIns.map((n) => n.name).filter((name) => !seated.includes(name)).slice(0, room)];
}

// 驻灶绑定开灶时的据点与内室（Review 修：离开灶房后不得对旧客席上菜、把账记进新房间）。
export function kitchenLocationOf(state) {
  const raw = state?.varTree?.世界?.驻灶 || {};
  return { district: raw.district ?? null, innerRoom: raw.innerRoom ?? null };
}
export function kitchenAway(state) {
  if (!sessionOf(state).active) return false;
  const { district, innerRoom } = kitchenLocationOf(state);
  if (district === null) return false; // 绑定前开的旧灶，不误杀
  return (state?.room?.name || null) !== district || (state?.innerRoomName || null) !== innerRoom;
}
// 开灶写入补记当下位置（只多两个键，仍只写驻灶账这一棵树）。
export const withKitchenLocation = (write, state) => (write
  ? { ...write, value: { ...write.value, district: state?.room?.name || null, innerRoom: state?.innerRoomName || null } }
  : write);

// 苏唐副厨通道（起灶统一线 5）：未入队/未解锁时整段为 null，界面照常可开。
function suTangView(state) {
  const cs = state?.companionState;
  const st = cs?.suTang;
  if (!st?.unlocked) return null;
  const favor = Number(state?.varTree?.角色?.苏唐?.好感度);
  const available = isSuTangAvailable(cs);
  const snackStore = readStove(state?.varTree).snackStore;
  return {
    available,
    snackBlocked: available ? null : "unavailable",
    nextSnack: SU_TANG_SNACKS[0],
    snackDoneToday: false,
    snackStore,
    mood: suTangMoodOf(cs),
    favor: Number.isFinite(favor) ? favor : null,
    fullService: suTangFullServiceUnlocked(cs, favor),
    brewing: brewingSkillOf(cs),
  };
}

// 一帧驻灶营业界面的全部只读数据：给定 state（gameStore.getState() 或测试夹具）即可算。
export function kitchenModeView(state, { presentNpcs = presentGuestsOf(state) } = {}) {
  const session = sessionOf(state);
  const ledger = cookLedgerOf(state);
  const day = dayOfTime(state?.time);
  const tick = (((Number(state?.time) || 0) % 24) + 24) % 24;
  const inv = Array.isArray(state?.inv) ? state.inv : [];
  const have = new Map(availableMaterials(inv).map((m) => [m.name, m.count]));
  const byName = new Map((presentNpcs || []).map((n) => [n?.name, n]));
  const roles = state?.varTree?.角色 || {};
  // 在座客读契约 queue（旧档 seats 由 readStove 兜底读作 queue；野炊火边来客也只在 queue）
  const guests = readStove(state?.varTree).queue.map((name) => {
    const npc = byName.get(name) || { name };
    const favor = Number(roles[name]?.好感度);
    return { name, wish: wishTagFor(npc), favor: Number.isFinite(favor) ? favor : null, drafted: session.draft.includes(name), brief: npc.brief || npc.desc || "" };
  });
  const cookware = ownedCookware(inv).map((c) => ({ id: c.id, name: c.name, quality: c.quality, traits: c.traits || [] }));
  const techniques = knownTechniques(ledger).filter((id) => TECHNIQUES[id]).map((id) => ({ id, train: TECHNIQUES[id].train || null, desc: TECHNIQUES[id].desc || "" }));
  const flavors = knownFlavors(ledger).map((id) => FLAVORS.find((f) => f.id === id)).filter(Boolean)
    .map((f) => ({ id: f.id, name: f.name, requires: f.requires || [], ready: (f.requires || []).every((r) => have.has(r)) }));
  const menu = kitchenMenu(state).map((dish) => ({ ...dish, missing: dish.materials.filter((m) => !have.has(m)) }));
  const pouch = pouchView(inv, day);
  return {
    active: session.active,
    venueId: session.venueId,
    location: kitchenLocationOf(state),
    away: kitchenAway(state),
    open: kitchenOpenAt(state?.time),
    clock: { tick, label: tickLabel(tick), openLabel: tickLabel(SERVICE_OPEN_TICK), closeLabel: tickLabel(SERVICE_CLOSE_TICK) },
    guests,
    seatCap: SEAT_CAP,
    draft: [...session.draft],
    draftCap: DRAFT_CAP,
    servedToday: session.servedToday,
    earningsToday: session.earningsToday,
    totalServed: session.totalServed,
    potToday: ledger.potDay === day ? ledger.potToday : 0,
    potCap: POT_DAILY_CAP,
    martialV2: state?.char?.martialDims?.version === 2, // 新版武学体系：做菜练十七功，不显示厨武潜能
    menu, cookware, techniques, flavors,
    pouch: { used: pouch.used, capacity: pouch.capacity, spoiling: pouch.spoilingCount, cells: pouch.cells.map((c) => ({ key: c.key, name: c.name, count: c.count, quality: c.quality, zone: c.zone, star: c.star, fresh: c.freshness.state, daysLeft: c.freshness.daysLeft ?? null, spoiling: c.spoiling })) },
    suTang: suTangView(state),
  };
}

// ── 处理器用的结果构造（纯函数，app 层只管 applyResult 派发）──────────────────────
import { applyWrite } from "../domain/rules/state/applyWrite.js";
import { tierNameOf, tierOfQuality } from "../domain/data/items/tierNames.js";

const writeChange = (write) => (prev) => applyWrite({ varTree: prev }, write).state.varTree;

// 开灶迎客：只请当前内室真在场的客人落座，并把据点/内室绑进驻灶账。
export function kitchenEnterResult(state, { venueId } = {}) {
  // 野炊这一摊火还没收，不在别处另开灶（野炊收灶走 handleCampExtinguish）
  if (readStove(state?.varTree).scene?.kind === "camp") return null;
  const vid = venueId || state?.room?.name;
  const seats = kitchenSeatsFor(state, { venueId: vid });
  const write = withKitchenLocation(enterKitchen(state, { venueId: vid, seats }), state);
  if (!write) return null;
  const session = sessionOf(state);
  // 点将名单过了点将日即用掉/作废：次日开灶落座后清空，当日开灶不动
  const draftSpent = session.draftDay !== null && dayOfTime(state?.time) > session.draftDay;
  const seated = { ...write, value: { ...write.value, seatedDay: dayOfTime(state?.time), ...(draftSpent ? { draft: [], draftDay: null } : {}) } };
  return {
    changes: { varTree: writeChange(seated) },
    logs: [{ t: "sys", text: enterSeatLine(state, vid, seats) }],
    feature: "kitchen.enter",
  };
}

// 开灶那一行：谁本来就在屋里、谁跟着你、谁循着炊烟过来，分开写清楚
function enterSeatLine(state, venueId, seats) {
  if (!seats.length) {
    return isHomeKitchen(venueId)
      ? "  开灶迎客：屋里眼下没有客人。认识的街坊不在近处，可翻开黄历点将，请人明日来吃。"
      : "  开灶迎客：眼下这间屋里还没有客人，灶先烧着。";
  }
  const home = homeTableGuests(state, venueId);
  const drop = new Set(home.dropIns.map((n) => n.name));
  const came = seats.filter((n) => drop.has(n));
  const sat = seats.filter((n) => !drop.has(n));
  const parts = [];
  if (sat.length) parts.push(`${sat.join("、")}落了座`);
  if (came.length) parts.push(`炊烟一起，${came.join("、")}循着香味过来，也落了座`);
  return `  开灶迎客：${parts.join("；")}。`;
}

const DEFAULT_EXIT = "熄火出灶：未竟客位由掌柜代收。";
export function kitchenExitResult(state, reason = DEFAULT_EXIT) {
  const write = exitKitchen(state);
  if (!write) return null;
  // 自家灶房没有掌柜：没上到菜的客人各自散去
  if (reason === DEFAULT_EXIT && isHomeKitchen(state?.varTree?.世界?.驻灶?.venueId)) {
    reason = readStove(state?.varTree).queue.length ? "熄火出灶，没上到菜的客人各自散了。" : "熄火出灶。";
  }
  return { changes: { varTree: writeChange(write) }, logs: [{ t: "sys", text: `  ${reason}` }], feature: "kitchen.exit" };
}

export function kitchenDraftResult(state, names = []) {
  const list = (names || []).filter((n) => typeof n === "string" && n);
  if (!list.length) {
    return { changes: { varTree: writeChange(draftTomorrow(state, [])) }, logs: [{ t: "sys", text: "  点将明日：清空。" }], feature: "kitchen.draft" };
  }
  const { accepted, rejected } = draftableNames(state, list);
  const why = rejected.map((r) => `${r.name}（${r.why}）`).join("、");
  if (!accepted.length) return { changes: {}, logs: [{ t: "err", text: `  点将明日：${why}，一位也没点成。` }], feature: "kitchen.draft" };
  return {
    changes: { varTree: writeChange(draftTomorrow(state, accepted)) },
    logs: [{ t: "sys", text: `  点将明日：${accepted.join("、")}。${why ? `未点：${why}。` : ""}` }],
    feature: "kitchen.draft",
  };
}

// ── 围炉夜话（COOK-7B）：打烊后邀在场熟人，今日在此灶亲手出的菜合口味、酒够醇（蓝及以上）
// 才出线索事实包；只出事实，正文交 AI（app/hooks/foodBeat 走 withAI，失败零状态）。
export const FIRESIDE_MIN_AVG = 60;
export const FIRESIDE_WINE_MIN = "蓝";
export const FIRESIDE_HOURS = 2;
const refuse = (text) => ({ pass: false, refuse: text });
export function probeFireside(state, { guests, dayKey } = {}) {
  const facts = firesideFacts(state);
  if (!facts.closed) return refuse("今天还没营业收功，围炉要等打烊之后。");
  const loc = kitchenLocationOf(state);
  if (loc.district === null || (state?.room?.name || null) !== loc.district || (state?.innerRoomName || null) !== loc.innerRoom) return refuse("得在今天掌勺的灶房里围炉。");
  const day = dayOfTime(state?.time);
  if (firesideLedgerOf(state?.varTree).day === day) return refuse("今夜已经围过炉了。");
  const ok = ceremonyNpcAvailable(state || {});
  const present = presentGuestsOf(state).filter((n) => n?.name && n.gender !== "雄" && n.gender !== "雌" && isNpcKnown(state?.varTree || {}, n.name) && ok(n));
  const wanted = Array.isArray(guests) && guests.length ? [...new Set(guests)] : present.map((n) => n.name);
  const invited = wanted.map((name) => present.find((n) => n.name === name)).filter(Boolean).slice(0, SEAT_CAP);
  if (!invited.length || invited.length < Math.min(wanted.length, SEAT_CAP)) return refuse("要请的人得是在场的熟人。");
  const dishes = cookLedgerOf(state).dishes
    .filter((d) => dayOfTime(d?.time) === day && d?.district === loc.district && (d?.inner || null) === loc.innerRoom)
    .slice(-3);
  if (!dishes.length) return refuse("今天还没在这口灶上亲手做过菜。");
  const round = judgeErrandMenu(dishes, invited);
  if (round.offendedNames.length) return refuse(`${round.offendedNames.join("、")}吃着犯了忌口，围不起炉来。`);
  if (round.roundAvg < FIRESIDE_MIN_AVG) return refuse("今天的菜不太合他们的口味，话匣子打不开。");
  const wineIdx = pickWineIndex(state?.inv, FIRESIDE_WINE_MIN);
  if (wineIdx < 0) return refuse(`得有一壶${FIRESIDE_WINE_MIN}品以上的好酒。`);
  const clues = firesideClues(state, { dayKey, region: loc.district, day });
  if (!clues.length) return refuse("今夜没什么新消息可聊。");
  return { pass: true, invited, round, wineIdx, clues, day };
}
const clueLine = (c) => (c.type === "锅具下落"
  ? `锅具「${c.name}」（${tierNameOf("misc", tierOfQuality(c.quality))}）的下落：${c.place}，${c.how}`
  : `今日${c.place}有黑市秘货「${c.name}」，要价${c.price}两`);
export function settleFireside(state, opts = {}) {
  const r = probeFireside(state, opts);
  if (!r.pass) return { changes: {}, logs: [{ t: "err", text: `  ${r.refuse}` }] };
  const inv = [...(state?.inv || [])];
  const [wine] = inv.splice(r.wineIdx, 1);
  const wineName = typeof wine === "object" ? wine?.name : wine;
  const ledger = firesideLedgerOf(state?.varTree);
  const next = { day: r.day, told: [...ledger.told, ...r.clues.map((c) => c.id)].slice(-FIRESIDE_TOLD_CAP), last: r.clues };
  return {
    changes: {
      time: (state?.time || 0) + FIRESIDE_HOURS,
      inv,
      varTree: (prev) => ({ ...prev, 世界: { ...(prev?.世界 || {}), 围炉夜话: next } }),
    },
    logs: [{ t: "sys", text: `  围炉夜话：开了一壶${wineName}。` }],
    clues: r.clues,
    facts: `打烊后主角在灶边请${r.invited.map((n) => n.name).join("、")}围炉夜话，开了一壶${wineName}，席均${Math.round(r.round.roundAvg)}。席间只能透露以下线索事实，不得新增或改动：${r.clues.map((c, i) => `${i + 1}. ${clueLine(c)}`).join("；")}。只写夜话对话，由在座熟人说出这些消息。`,
  };
}
