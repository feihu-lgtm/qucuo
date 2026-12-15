// 按游戏字段查美术素材的 URL。查不到返回 null，调用方只显示文字或降级占位。
// 关系约定（设计稿·夜色精修 §四「地点头图与建筑头图放哪」）：
//   天地栏小图 = 外层据点图，只在换据点时变；它和江湖栏「进场横幅」是同一张图、同一构图。
//   建筑图只出现在打开的建筑面板顶部：先查个别建筑专图，再查类型图。
//   内层房间图独立展示，不替换固定的外层据点头图。
//   人物/物品/任务小图统一使用 public/art/{npc,item,quest}/*.webp（高分辨抠底/裁切版）。
import { sessionUiStore } from "../../store/sessionUiStore.js";
import { gameStore } from "../../store/gameStore.js";
import {
  BUILDING_ART,
  BUILDING_ID_ART,
  HOME_ART,
  FORM_ART,
  ITEM_FALLBACK_ART,
  ITEM_NAME_ART,
  MAP_ART,
  NPC_ART,
  NPC_ART_VARIANTS,
  PLACE_ART,
  QUEST_ART,
  ROOM_ART,
  NPC_ART_LITE,
  NPC_ART_V3_SET,
  OUTLAW_ART,
} from "../../domain/data/art/artManifest.js";
import { CATALOG_INDEX } from "../../domain/data/items/catalog.js";
import { itemFormOf, tierBandOf } from "../../domain/data/items/itemForms.js";
import { npcArtVariantContext, npcArtVariantKey, privateVariantKeyOf, resolveFormArtName } from "../../domain/rules/npc/npcArtVariant.js";

const ROOT = (import.meta.env && import.meta.env.BASE_URL) || "/";
const BASE = `${ROOT}art/`;

const NPC_ART_SET = new Set(NPC_ART);
const NPC_ART_LITE_SET = new Set(NPC_ART_LITE);
const QUEST_ART_SET = new Set(QUEST_ART);
const OUTLAW_ART_SET = new Set(OUTLAW_ART);

export function placeArtUrl(district, manifest = PLACE_ART) {
  const file = district && manifest[district];
  return file ? `${BASE}place/${file}.webp` : null;
}

export function roomArtUrl(district, roomName) {
  const rooms = Object.hasOwn(ROOM_ART, district) && ROOM_ART[district];
  const file = rooms && Object.hasOwn(rooms, roomName) && rooms[roomName];
  return file ? `${BASE}room/${file}.webp` : null;
}

export function buildingArtUrl(building, { byId = BUILDING_ID_ART, byType = BUILDING_ART } = {}) {
  if (!building) return null;
  const file = (building.id && byId[building.id]) || (building.type && byType[building.type]);
  return file ? `${BASE}building/${file}.webp` : null;
}

export function homeArtUrl(featureId, manifest = HOME_ART) {
  const file = featureId && manifest[featureId];
  return file ? `${BASE}building/${file}.webp` : null;
}

// 舆图底卷：大地图外层视图铺在节点与连线底下；没跑图时返回 null。
export function mapArtUrl(file = MAP_ART) {
  return file ? `${BASE}map/${file}.webp` : null;
}

// 主栏地名行 → 外层据点名：「    鱼定村·歇马居」「    天都镇（马车）」都归到前半段。
export function districtOfRoomLine(text) {
  const name = String(text || "").trim().replace(/（[^）]*）$/, "");
  return name ? name.split("·")[0].trim() : "";
}

// variantKey：NPC_ART_VARIANTS 的变体键（见 domain/rules/npc/npcArtVariant.js），
// 命中时用变体文件顶替默认主立绘；玩家上传立绘仍然最优先。
export { playerArtUrl } from "../../app/art/playerArtUrl.js";

const sessionStoreTier = () => sessionUiStore.getState().artTier;

export function npcArtUrl(npcOrName, uploadedPortraits = null, variantKey = null, stateOverride = null) {
  const name = typeof npcOrName === "string" ? npcOrName : npcOrName?.name;
  if (!name) return null;
  if (uploadedPortraits && uploadedPortraits[name]) return uploadedPortraits[name];
  const variantFile = variantKey && NPC_ART_VARIANTS[name]?.[variantKey];
  if (variantFile) return `${BASE}npc/${encodeURIComponent(variantFile)}.webp`;
  const artTier = sessionStoreTier();
  // 私密场景随机私密立绘（不区分档位）：按场景 seed 从该角色全部私密变体里抽一张；
  // 同一场私密稳定，新场景/新回合换图。显式 variantKey（含 override 链）仍最优先。
  // 有显式 state 传入时以它为准（npcDisplayArtUrl 传入的渲染态），不要读全局 store 的旧状态。
  const privCtx = npcArtVariantContext(name, stateOverride || gameStore.getState());
  if (privCtx.privateNow) {
    const poolKey = privateVariantKeyOf(name, privCtx.privateSeed ?? privCtx.dayOfYear ?? 1);
    const poolFile = poolKey && NPC_ART_VARIANTS[name]?.[poolKey];
    if (poolFile) return `${BASE}npc/${encodeURIComponent(poolFile)}.webp`;
  }
  // v0.24.20 三档回退链：v3 档有 V3 图用 V3，无 V3（男侠/未登记）落清凉，再无落常服。
  // 色图池只在实际私密场景展示：立绘档位偏好不豁免私密门，
  // 非私密一律跳过私密格，沿漏斗回落常服 / v3 主立绘。
  if (artTier === "v3" && NPC_ART_V3_SET.has(name)) {
    return `${BASE}npc/${encodeURIComponent(name + "·v3")}.webp`;
  }
  if ((artTier === "lite" || artTier === "v3") && NPC_ART_LITE_SET.has(name)) {
    return `${BASE}npc/${encodeURIComponent(name + "·lite")}.webp`;
  }
  if (NPC_ART_SET.has(name)) return `${BASE}npc/${encodeURIComponent(name)}.webp`;
  // 暗流恶徒立绘：过路恶徒 lookId 命中 V01–V54 登记表出专图，未知/无号回落原通道
  const lookId = typeof npcOrName === "object" ? npcOrName?.lookId : null;
  if (lookId && OUTLAW_ART_SET.has(lookId)) return `${BASE}outlaw/${encodeURIComponent(lookId)}.webp`;
  if (npcOrName?.passerArt) return `${BASE}passer/${encodeURIComponent(npcOrName.passerArt)}.webp`;
  return null;
}

// NpcAvatar 用的整包解析：在场身份配像 > 变体表（节气/生辰/情境）> 默认主立绘。
// 棘轮口径里 .jsx 不许直引 domain/rules，取数与挑变体收在这个 .js 助手。
export function npcDisplayArtUrl(name, roomNpc, state, opts = {}) {
  // 化形同伴按 companionState 真实形态解析（resolveFormArtName，companionMeta 同口径）——
  // 不管传入的是兽名还是人名、也不管 roomNpc 带不带字段，都落到当前形态真名。
  const display = resolveFormArtName(roomNpc?.displayName || name, state?.companionState);
  const ui = sessionUiStore.getState();
  const inCombatNow = Boolean(
    opts?.inCombat
    ?? state?.inCombat
    ?? (ui.duelingNpc || ui.forcedDuelNpc || ui.combatScreenCount > 0 || state?.dungeonRun?.status === "combat"),
  );
  const variantCtx = display ? { ...npcArtVariantContext(display, state), artTier: ui.artTier, inCombat: inCombatNow } : null;
  const variant = display ? npcArtVariantKey(display, variantCtx) : null;
  // 过路恶徒带 lookId 无 passerArt——对象须整只透传，否则 lookId 丢失立绘落印章（Review 0001 实证）
  const carryObj = roomNpc && (roomNpc.passerArt || roomNpc.lookId);
  return npcArtUrl(carryObj ? roomNpc : display, null, variant, state);
}

export function narratorArtUrl(affection = 0) {
  const a = Number(affection) || 0;
  const file = a >= 90 ? "true.webp"
    : a >= 70 ? "tier4.webp"
    : a >= 45 ? "tier3.webp"
    : a >= 20 ? "tier2.webp"
    : "tier1.webp";
  return `${ROOT}portraits/narrator/${file}`;
}

export function questArtUrl(questId) {
  if (!questId || !QUEST_ART_SET.has(questId)) return null;
  return `${BASE}quest/${encodeURIComponent(questId)}.webp`;
}

// ── 物品图 ──
// 取图只看三样：专图表、物品形制（form）与品阶档，不再按名字和描述里的字猜（设计稿「曲措物品图设计稿」）。
//   1. 专图：ITEM_NAME_ART 按「名称:品质」或名称精确命中。
//   2. 配方：取对应菜肴的图（配方笺外框由界面合成），菜肴自己没有专图时用菜肴的形制图。
//   3. 形制图：FORM_ART[form] 本档有图用本档，没有向邻档取；同档多张按物品 id 稳定取一张。
//   4. 形制分不出或该形制还没出图：按大类取中性兜底图；兜底图未入库前返回 null，界面退回线描图标。
const BAND_ORDER = Object.freeze({ 凡: ["凡", "精", "珍"], 精: ["精", "凡", "珍"], 珍: ["珍", "精", "凡"] });

function stableIndex(seed, n) {
  if (n <= 1) return 0;
  let h = 0;
  const s = String(seed || "");
  for (let i = 0; i < s.length; i += 1) h = (h * 31 + s.charCodeAt(i)) >>> 0;
  return h % n;
}

function exactItemArt(name, quality) {
  if (!name) return null;
  const variant = quality ? `${name}:${quality}` : null;
  if (variant && Object.hasOwn(ITEM_NAME_ART, variant)) return ITEM_NAME_ART[variant];
  return Object.hasOwn(ITEM_NAME_ART, name) ? ITEM_NAME_ART[name] : null;
}

// 形制 + 品阶档 → 文件名（不含扩展名）；该形制还没有任何图时返回 null。
export function formArtKey(form, quality, seed = "") {
  const tiers = form && FORM_ART[form];
  if (!tiers) return null;
  for (const band of BAND_ORDER[tierBandOf(quality)]) {
    const files = tiers[band];
    if (files && files.length) return files[stableIndex(seed, files.length)];
  }
  return null;
}

function recipeDishName(name) {
  const entry = name ? CATALOG_INDEX[name] : null;
  if (entry?.recipeName) return entry.recipeName;
  const m = String(name || "").match(/^(.+?)(?:配方|秘方|食谱)$/);
  return m ? m[1] : null;
}

const itemFileUrl = (file) => `${BASE}item/${encodeURIComponent(file)}.webp`;

export function itemArtUrl(itemOrName) {
  if (!itemOrName) return null;
  const item = typeof itemOrName === "object" ? itemOrName : { name: String(itemOrName) };
  const catalogEntry = item.name ? CATALOG_INDEX[item.name] : null;
  const exact = exactItemArt(item.name, item.quality);
  if (exact) return itemFileUrl(exact);
  const form = itemFormOf(item.category ? item : { ...catalogEntry, ...item });
  const quality = item.quality || catalogEntry?.quality;
  const seed = item.id || item.name;
  if (form === "recipe") {
    const dish = recipeDishName(item.name);
    const dishExact = exactItemArt(dish, null);
    if (dishExact) return itemFileUrl(dishExact);
    const dishFile = dish ? formArtKey(itemFormOf({ ...CATALOG_INDEX[dish], name: dish }), quality, dish) : null;
    return dishFile ? itemFileUrl(dishFile) : null;
  }
  const file = formArtKey(form, quality, seed);
  if (file) return itemFileUrl(file);
  const category = item.category || catalogEntry?.category;
  const fallback = category && ITEM_FALLBACK_ART[category];
  return fallback ? itemFileUrl(fallback) : null;
}
