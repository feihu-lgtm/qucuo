// KITCHEN-2 驻灶营业 store 视图：UI 不直连 plugins/kitchen（插件边界守卫），
// 经本视图转一手——只读推导，零状态写入。
import { gameStore } from "./gameStore.js";
import {
  kitchenSessionOf, kitchenOpenAt, kitchenMenu, wishTagFor, firesideFacts,
  SERVICE_OPEN_TICK, SERVICE_CLOSE_TICK,
} from "../plugins/kitchen/rules/sessionCore.js";
import { cookLedgerOf, POT_DAILY_CAP } from "../domain/rules/economy/cookArt.js";
import { dayOfTime } from "../domain/rules/economy/pouch.js";

// 驻灶营业界面一帧所需的全部只读数据：模式账、时辰开合、8 道菜库、
// 在座客（含 ⟦心愿⟧ 提示词事实）、今日潜能、夜话事实束。
export function kitchenPanelView({ presentNpcs = [] } = {}) {
  const state = gameStore.getState();
  const session = kitchenSessionOf(state);
  const ledger = cookLedgerOf(state);
  const day = dayOfTime(state.time);
  const byName = new Map((presentNpcs || []).map((n) => [n?.name, n]));
  const guests = session.seats.map((name) => {
    const npc = byName.get(name) || { name };
    return { name, wish: wishTagFor(npc), npc };
  });
  return {
    active: session.active,
    venueId: session.venueId,
    open: kitchenOpenAt(state.time),
    serviceWindow: { openTick: SERVICE_OPEN_TICK, closeTick: SERVICE_CLOSE_TICK },
    guests,
    menu: kitchenMenu(state),
    potToday: ledger.potDay === day ? ledger.potToday : 0,
    potCap: POT_DAILY_CAP,
    servedToday: session.servedToday,
    earningsToday: session.earningsToday,
    draft: [...session.draft],
    fireside: firesideFacts(state),
  };
}

// ── 切片 1·驻灶营业中栏壳（Claude Web）：纯函数视图 + 写入构造的唯一转接位 ─────────────
// UI 读 kitchenModeView（只读、给定 state 即可测）；app 层的处理器经这里拿插件的
// 进出模式 / 呈菜 / 点将写入构造（插件边界守卫：主干只经本门面位读驻灶插件）。
import { enterKitchen, exitKitchen, seatGuests, draftTomorrow, kitchenSessionOf as sessionOf, DRAFT_CAP, SEAT_CAP } from "../plugins/kitchen/rules/sessionCore.js";
import { serveDishToGuest, SERVE_PAY, SERVE_FAVOR } from "../plugins/kitchen/features/serve.js";
import { FLAVORS, TECHNIQUES, availableMaterials, canUseTechnique, ownedCookware } from "../domain/rules/economy/cooking.js";
import { knownFlavors, knownTechniques, scoreTier } from "../domain/rules/economy/cookArt.js";
import { cookScoreBasis } from "../features/buildings/venue.js";
import { isNpcVisibleInInnerRoom } from "../domain/rules/map/innerMap.js";
import { pouchView } from "../domain/rules/economy/pouch.js";
import {
  SU_TANG_RICE_WINE_SWEET_BONUS, brewingSkillOf, busySnackBlocked, nextBusySnack, suTangFullServiceUnlocked, suTangMoodOf,
} from "../domain/rules/companion/suTangKitchen.js";
import { isSuTangAvailable } from "../domain/rules/companion/companionAnimals.js";

export { enterKitchen, exitKitchen, seatGuests, draftTomorrow, serveDishToGuest, SERVE_PAY, SERVE_FAVOR, DRAFT_CAP, SEAT_CAP };
export { SU_TANG_RICE_WINE_SWEET_BONUS };

const SHICHEN = "子丑寅卯辰巳午未申酉戌亥";
export const tickLabel = (tick) => `${SHICHEN[Math.floor((((Number(tick) || 0) % 24) + 24) % 24 / 2)]}${(((Number(tick) || 0) % 2) === 0) ? "初" : "正"}`;

// 在场真客人：只取当前内室真看得见的 NPC（Review 修：原先抓全区名单落座）——开灶落座与视图同口径。
export function presentGuestsOf(state) {
  const room = state?.room;
  return (room?.npcs || []).filter((npc) => isNpcVisibleInInnerRoom(room?.name, state?.innerRoomName, npc));
}
export const kitchenSeatsFor = (state) => seatGuests(presentGuestsOf(state), dayOfTime(state?.time));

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

// 苏唐副厨通道（#857 SU-TANG-1）：未入队/未解锁时整段为 null，界面照常可开。
function suTangView(state, day) {
  const cs = state?.companionState;
  const st = cs?.suTang;
  if (!st?.unlocked) return null;
  const favor = Number(state?.varTree?.角色?.苏唐?.好感度);
  const blocked = busySnackBlocked(cs, day);
  return {
    available: isSuTangAvailable(cs),
    snackBlocked: blocked,
    nextSnack: nextBusySnack(cs).snack,
    snackDoneToday: blocked === "already_today",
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
  const guests = session.seats.map((name) => {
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
    menu, cookware, techniques, flavors,
    pouch: { used: pouch.used, capacity: pouch.capacity, spoiling: pouch.spoilingCount, cells: pouch.cells.map((c) => ({ key: c.key, name: c.name, count: c.count, quality: c.quality, zone: c.zone, star: c.star, fresh: c.freshness.state, daysLeft: c.freshness.daysLeft ?? null, spoiling: c.spoiling })) },
    suTang: suTangView(state, day),
  };
}

// 呈菜前的预估分：与 serveDishToGuest → cookMeal 结算读同一份 cookScoreBasis（命中菜谱、有效味型、
// 锅具包浆、奇书加成、合一保底全含），只算不写。
export function previewServeScore(state, { techniqueId, cookwareId, flavorId = null, materials = [] } = {}) {
  if (!TECHNIQUES[techniqueId]) return null;
  const basis = cookScoreBasis(state, { materials, techniqueId, cookwareId, flavorId });
  if (!knownTechniques(basis.ledger).includes(techniqueId)) return { blocked: `「${techniqueId}」这门技法还没练成` };
  if (!canUseTechnique(techniqueId, basis.pot)) return { blocked: `${basis.pot.name}开不了「${techniqueId}」的火` };
  const total = basis.effectiveTotal;
  const tier = scoreTier(total).label;
  return {
    total, tier, parts: basis.score.parts, pay: SERVE_PAY[tier], favor: SERVE_FAVOR[tier],
    recipe: basis.recipe?.name || null,
    flavorId: basis.flavorId,
    flavorDropped: Boolean(flavorId) && !basis.flavorId,
    patinaBonus: basis.patina?.synergyBonus || 0,
  };
}

// ── 处理器用的结果构造（纯函数，app 层只管 applyResult 派发）──────────────────────
import { applyWrite } from "../domain/rules/state/applyWrite.js";

const writeChange = (write) => (prev) => applyWrite({ varTree: prev }, write).state.varTree;

// 开灶迎客：只请当前内室真在场的客人落座，并把据点/内室绑进驻灶账。
export function kitchenEnterResult(state, { venueId } = {}) {
  const seats = kitchenSeatsFor(state);
  const write = withKitchenLocation(enterKitchen(state, { venueId: venueId || state?.room?.name }), state);
  if (!write) return null;
  const seated = { ...write, value: { ...write.value, seats: seats.slice(0, SEAT_CAP) } };
  return {
    changes: { varTree: writeChange(seated) },
    logs: [{ t: "sys", text: seats.length ? `  开灶迎客：${seats.join("、")}落了座。` : "  开灶迎客：眼下这间屋里还没有客人，灶先烧着。" }],
    feature: "kitchen.enter",
  };
}

export function kitchenExitResult(state, reason = "熄火出灶：未竟客位由掌柜代收。") {
  const write = exitKitchen(state);
  if (!write) return null;
  return { changes: { varTree: writeChange(write) }, logs: [{ t: "sys", text: `  ${reason}` }], feature: "kitchen.exit" };
}

// 呈菜上席：先强校验人还在开灶的据点与内室，离场则自动收灶、不上菜不记账。
export function kitchenServeResult(state, { guestName, dish, cookwareId, flavorId } = {}) {
  if (kitchenAway(state)) {
    const { district, innerRoom } = kitchenLocationOf(state);
    return kitchenExitResult(state, `人已离开${[district, innerRoom].filter(Boolean).join("·")}的灶房，驻灶自动收灶，这一席没上。`);
  }
  return serveDishToGuest(state, {
    guestName, materials: dish?.materials || [], techniqueId: dish?.techniqueId, cookwareId, flavorId, dishName: dish?.name,
  });
}

export const kitchenDraftResult = (state, names = []) => ({
  changes: { varTree: writeChange(draftTomorrow(state, names)) },
  logs: [{ t: "sys", text: names.length ? `  点将明日：${names.join("、")}。` : "  点将明日：清空。" }],
  feature: "kitchen.draft",
});
