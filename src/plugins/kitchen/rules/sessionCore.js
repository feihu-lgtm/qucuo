// KITCHEN-2 驻灶营业模式·数据与规则层（原生无缝：只换中栏视图，不换存档结构）。
// 设计稿 §12.2 第 10 批 + 五大 UI 切片规格书·切片 1。全部确定性纯函数：
// 评分/潜能一律复用 cookArt.cookScore/cookLedgerOf/POT_DAILY_CAP，本插件不建平行体系；
// ⟦心愿⟧ 只是给 AI 的提示词事实，绝不预制玩家可见正文；酒窖跨日酿酒等 #857 苏唐酿酒
// 纯函数合入后复用，本批不另造。
import { RECIPES, isRecipeUnlocked } from "../../../domain/rules/economy/cooking.js";
import { cookLedgerOf, POT_DAILY_CAP } from "../../../domain/rules/economy/cookArt.js";
import { dayOfTime } from "../../../domain/rules/economy/pouch.js";
import { set } from "../../../domain/rules/state/applyWrite.js";

// ── 驻灶账（varTree.世界.驻灶，模式唯一新增字段）──────────────────────
// { active, venueId, seats[≤3], servedToday, servedDay, earningsToday, draft[≤3], totalServed }
// 进出模式只允许这棵树与预期结算字段变化（守卫测试锁键清单）。
export const KITCHEN_PATH = ["世界", "驻灶"];
export const SEAT_CAP = 3;
export const DRAFT_CAP = 3;
export const GUEST_HOURS = 4; // 每客推进 2 时辰（1 时辰 = 2 回合）
// 时辰映射：辰正开灶 → 酉正收功（24 回合/天，辰正 tick9、酉正 tick19）
export const SERVICE_OPEN_TICK = 9;
export const SERVICE_CLOSE_TICK = 19;

// 确定性小散列（座次排序/心愿推导共用，拒绝 Math.random）
function hashOf(text) {
  let h = 2166136261;
  for (const ch of String(text)) { h ^= ch.codePointAt(0); h = Math.imul(h, 16777619) >>> 0; }
  return h;
}

export function kitchenSessionOf(state) {
  const raw = state?.varTree?.世界?.驻灶 || {};
  const day = dayOfTime(state?.time);
  return {
    active: raw.active === true,
    venueId: raw.venueId || null,
    seats: Array.isArray(raw.seats) ? raw.seats : [],
    servedToday: raw.servedDay === day ? (raw.servedToday || 0) : 0,
    servedDay: raw.servedDay ?? null,
    earningsToday: raw.servedDay === day ? (raw.earningsToday || 0) : 0,
    draft: Array.isArray(raw.draft) ? raw.draft : [],
    draftDay: Number.isFinite(raw.draftDay) ? raw.draftDay : null,
    totalServed: raw.totalServed || 0,
  };
}

export const kitchenOpenAt = (time) => {
  const tick = (Number(time) || 0) % 24;
  return tick >= SERVICE_OPEN_TICK && tick < SERVICE_CLOSE_TICK;
};

// ── 进出模式：只写驻灶账一棵树 ─────────────────────────────────────────
// 起灶统一 W4-1：开灶、出灶同时写契约新字段（atStove、service、queue、served）。读档兜底 readStove
// 见到 atStove 就不再看旧 active/seats，野炊收灶留下 atStove:false 后，只写旧字段的开灶会进不了起灶外壳。
const OPEN_STOVE = Object.freeze({ atStove: true, service: "open" });
const CLOSED_STOVE = Object.freeze({ atStove: false, service: "closed", queue: [], served: 0 });

export function enterKitchen(state, { venueId, seats = [] } = {}) {
  if (!venueId) return null;
  const seated = seats.slice(0, SEAT_CAP);
  const session = { ...kitchenSessionOf(state), active: true, venueId, seats: seated };
  return set(KITCHEN_PATH, { ...(state.varTree?.世界?.驻灶 || {}), ...session, ...OPEN_STOVE, queue: [...seated], served: 0 });
}

export function exitKitchen(state) {
  const session = kitchenSessionOf(state);
  if (!session.active) return null;
  // 收灶零读条：未竟客位由掌柜代收——只翻 active/seats，战绩保留
  return set(KITCHEN_PATH, { ...(state.varTree?.世界?.驻灶 || {}), active: false, seats: [], ...CLOSED_STOVE });
}

// ── 本地真客人：取在场真实 NPC（调用方给当下在场名单，本函数确定性落座）──
// 规则：非兽类（gender 雄/雌为兽）、名字非空、按日种子确定性排序取前三。
// priority：点将明日已校验的名单（调用方给），按点将顺序先落座，余位再按日种子补。
export function seatGuests(presentNpcs, day, priority = []) {
  const eligible = (presentNpcs || [])
    .filter((n) => n && typeof n.name === "string" && n.name && n.gender !== "雄" && n.gender !== "雌")
    .map((n) => n.name);
  const first = [...new Set((priority || []).filter((n) => typeof n === "string" && n))].slice(0, DRAFT_CAP);
  const unique = [...new Set(eligible)].filter((n) => !first.includes(n));
  const ordered = [...unique].sort((a, b) => hashOf(`${day}:${a}`) - hashOf(`${day}:${b}`));
  return [...first, ...ordered].slice(0, SEAT_CAP);
}

// 点将名单只在点将次日开灶时生效（draftDay + 1）
export const draftDueOn = (session, day) => session.draft.length > 0 && session.draftDay !== null && day === session.draftDay + 1;

// ── ⟦心愿⟧：只作 AI 提示词事实。由食客喜好/嗜好确定性推导，同一 NPC 永不漂移 ──
const WISH_FLAVORS = ["酸辣", "麻辣", "咸鲜", "酸甜", "酥油浓香", "微甜", "蒜香", "糟香"];
const WISH_STYLES = ["热炖驱寒", "下酒小点", "肉要大块", "汤要清亮", "配米酒", "重油重辣", "清淡素口", "夜宵小食"];
export function wishTagFor(npc) {
  if (!npc?.name) return null;
  const seedText = `${npc.name}:${npc.likes || ""}:${npc.hobby || ""}`;
  const flavor = WISH_FLAVORS[hashOf(seedText) % WISH_FLAVORS.length];
  const style = WISH_STYLES[hashOf(`s:${seedText}`) % WISH_STYLES.length];
  return `${flavor}，${style}`;
}

// ── 8 道菜库：取现有 RECIPES 中技法已会（或基础技法）的前 8 道，顺序稳定 ──
export function kitchenMenu(state) {
  const ledger = cookLedgerOf(state);
  const known = new Set([...(ledger.techs || []), "炖", "炒", "烤", "腌", "蒸"]);
  return RECIPES.filter((r) => known.has(r.technique) && isRecipeUnlocked(r, ledger.unlockedRecipes))
    .slice(0, 8)
    .map((r) => ({ name: r.name, materials: [...r.materials], techniqueId: r.technique }));
}

// ── 点将明日：≤3 位（已相识/在世校验由调用方做，这里只锁数量、去重与点将日）────
export function draftTomorrow(state, names) {
  const picks = [...new Set((names || []).filter((n) => typeof n === "string" && n))].slice(0, DRAFT_CAP);
  return set(KITCHEN_PATH, { ...(state?.varTree?.世界?.驻灶 || {}), draft: picks, draftDay: picks.length ? dayOfTime(state?.time) : null });
}

// ── 围炉夜话事实束：给 AI 写夜话的确定性事实（绝不预制正文）────────────
// closed：当日已营业且已过酉正收功——围炉夜话的打烊闸。
export function firesideFacts(state) {
  const session = kitchenSessionOf(state);
  const ledger = cookLedgerOf(state);
  const tick = (((Number(state?.time) || 0) % 24) + 24) % 24;
  return {
    closed: session.servedToday > 0 && tick >= SERVICE_CLOSE_TICK,
    active: session.active,
    venueId: session.venueId,
    servedToday: session.servedToday,
    earningsToday: session.earningsToday,
    totalServed: session.totalServed,
    cookedLifetime: ledger.cooked,
    potToday: ledger.potDay === dayOfTime(state?.time) ? ledger.potToday : 0,
    potCap: POT_DAILY_CAP,
    draft: [...session.draft],
  };
}
