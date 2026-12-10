// 起灶统一·契约（设计稿《起灶统一：照西蜀豆花庄重做全部灶台》工作包线 0）。
// 四棵账的字段表、读档兜底与旧档读法，菜库条目与上菜去处的形状，厨房事件名。
// 纯函数、只读不写：每个字段只由它的归属线写入（FIELD_OWNERS），别的线只经 store/kitchen/ 门面读，
// 读不到就拿这里的默认值。这样各线开发与验收不必互等。

export const STOVE_PATH = Object.freeze(["世界", "驻灶"]);
export const BORROW_PATH = Object.freeze(["世界", "借灶"]);
export const WORKSHOP_PATH = Object.freeze(["世界", "工坊"]);
export const ALMANAC_PATH = Object.freeze(["世界", "黄历"]);

export const SERVICE = Object.freeze({ CLOSED: "closed", OPEN: "open", CLOSING: "closing" });
const SERVICE_VALUES = new Set(Object.values(SERVICE));

export const ROUND_GUESTS = 3; // 一轮迎客三位
export const DISH_STORE_CAP = 8; // 菜库至多 8 样
export const ALMANAC_DAYS = 40; // 黄历只留最近 40 天

// 字段归属：只有归属线能写；键名与设计稿「工作包」一节的线名一一对应。
export const FIELD_OWNERS = Object.freeze({
  "驻灶.atStove": "营业线", "驻灶.service": "营业线", "驻灶.queue": "营业线", "驻灶.served": "营业线",
  "驻灶.venueId": "营业线", "驻灶.scene": "营业线", "驻灶.draft": "苏唐线",
  "驻灶.dishStore": "做菜线", "驻灶.snackStore": "苏唐线",
  "驻灶.wishes": "上菜线", "驻灶.roundLog": "上菜线",
  借灶: "借灶线", 工坊: "工坊线", 黄历: "苏唐线",
});

// 厨房事件名：挂牌、打烊、出灶、客人离席。收功等跨线逻辑只听事件，不互相调用。
export const KITCHEN_EVENTS = Object.freeze({
  SERVICE_OPENED: "kitchen.serviceOpened",
  SERVICE_CLOSED: "kitchen.serviceClosed",
  STOVE_EXITED: "kitchen.stoveExited",
  GUEST_LEFT: "kitchen.guestLeft",
});

const arr = (v) => (Array.isArray(v) ? v : []);
const obj = (v) => (v && typeof v === "object" && !Array.isArray(v) ? v : {});
const str = (v) => (typeof v === "string" && v ? v : null);
const int0 = (v) => (Number.isFinite(v) && v > 0 ? Math.floor(v) : 0);

/** 菜库条目的形状（做菜线写、上菜线读）：缺的字段补默认，份数至少 1 */
export function normalizeDishEntry(raw) {
  const e = obj(raw);
  return {
    seq: int0(e.seq),
    name: str(e.name),
    materials: arr(e.materials).filter((m) => typeof m === "string"),
    techniqueId: str(e.techniqueId),
    flavorId: str(e.flavorId),
    cookwareId: str(e.cookwareId),
    base: Number.isFinite(e.base) ? e.base : 0,
    parts: e.parts && typeof e.parts === "object" ? { ...e.parts } : null,
    menuDesc: str(e.menuDesc),
    by: str(e.by) || "玩家",
    portions: Math.max(1, int0(e.portions) || 1),
    // 仙品菜的流光四个数（说书人交回，见 tierGlow.js）；没有就不带这个键
    ...(e.glow && typeof e.glow === "object" ? { glow: { ...e.glow } } : {}),
  };
}

/**
 * 驻灶账。旧档只有 active 与 seats：active 为真读作「人在灶前、正在营业」，seats 读作 queue。
 * 新档有 atStove 就以新字段为准，旧字段不再参与。
 */
export function readStove(varTree) {
  const raw = obj(varTree?.世界?.驻灶);
  const hasNew = typeof raw.atStove === "boolean";
  const legacyActive = raw.active === true;
  const atStove = hasNew ? raw.atStove : legacyActive;
  const service = SERVICE_VALUES.has(raw.service) ? raw.service
    : (!hasNew && legacyActive ? SERVICE.OPEN : SERVICE.CLOSED);
  const queue = (Array.isArray(raw.queue) ? raw.queue : arr(raw.seats))
    .filter((n) => typeof n === "string" && n).slice(0, ROUND_GUESTS);
  const draft = arr(raw.draft).filter((n) => typeof n === "string" && n).slice(0, ROUND_GUESTS);
  return {
    atStove,
    service,
    venueId: str(raw.venueId),
    scene: raw.scene && typeof raw.scene === "object" ? { ...raw.scene } : null,
    queue,
    served: Math.min(int0(raw.served), queue.length),
    dishStore: arr(raw.dishStore).map(normalizeDishEntry).slice(-DISH_STORE_CAP),
    snackStore: Object.fromEntries(Object.entries(obj(raw.snackStore)).filter(([, n]) => int0(n) > 0).map(([k, n]) => [k, int0(n)])),
    wishes: Object.fromEntries(Object.entries(obj(raw.wishes)).filter(([, w]) => typeof w === "string" && w)),
    roundLog: arr(raw.roundLog),
    draft,
    draftDay: Number.isFinite(raw.draftDay) ? raw.draftDay : null,
  };
}

/** 借灶账：borrowed 是已借到的灶（键为灶的建筑 id），pending 是接下了门槛差事、还没办成的 */
export function readBorrow(varTree) {
  const raw = obj(varTree?.世界?.借灶);
  return { borrowed: { ...obj(raw.borrowed) }, pending: { ...obj(raw.pending) } };
}

/** 工坊账：每个槽位一坛、一畦、一挂或一锅 */
export function readWorkshop(varTree) {
  const raw = obj(varTree?.世界?.工坊);
  return { slots: arr(raw.slots).filter((s) => s && typeof s === "object") };
}

/** 黄历：一天一页，只留最近 ALMANAC_DAYS 天 */
export function readAlmanac(varTree) {
  const raw = obj(varTree?.世界?.黄历);
  return { pages: arr(raw.pages).filter((p) => p && typeof p === "object").slice(-ALMANAC_DAYS) };
}

const WINE_RULES = new Set(["none", "optional", "required"]);

/**
 * 上菜去处的形状（上菜线定义营业去处，其他场合线各写自己的结算器）：
 * { key, label, maxFood, wineRule: none|optional|required, settle(state, picks) }
 */
export function isServeDestination(d) {
  return Boolean(d) && typeof d.key === "string" && d.key !== "" && typeof d.label === "string" && d.label !== ""
    && Number.isInteger(d.maxFood) && d.maxFood >= 1 && WINE_RULES.has(d.wineRule) && typeof d.settle === "function";
}
