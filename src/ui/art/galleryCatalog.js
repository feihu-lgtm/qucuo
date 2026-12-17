// 全图图鉴目录：把 domain/data 里登记过的全部美术资产整理成一张去重的平表，供开局「图鉴」与选人灯箱使用。
// 只读 src/domain/data/ 的清单与 public/ 下的固定开场图，不碰 infra、不碰 domain/rules；
// URL 一律走 Vite BASE_URL + encodeURIComponent，与 art.js 的拼法一致。
import {
  NPC_ART, NPC_ART_LITE, NPC_ART_PRIVATE_VARIANTS, NPC_ART_V3, NPC_ART_VARIANTS,
  PLACE_ART, ROOM_ART, MAP_ART, BUILDING_ART, BUILDING_ID_ART, HOME_ART,
  ITEM_NAME_ART, ITEM_ART, ITEM_FALLBACK_ART, FORM_ART, QUEST_ART,
} from "../../domain/data/art/artManifest.js";
import GRID_DUNGEON_ART from "../../domain/data/art/gridDungeonArt.assets.json" with { type: "json" };
import { PASSER_ROLES } from "../../domain/data/npc/randomPassers.js";

const ROOT = (import.meta.env && import.meta.env.BASE_URL) || "/";
const enc = (file) => encodeURIComponent(file);
export const artFileUrl = (dir, file) => `${ROOT}art/${dir}/${enc(file)}.webp`;
const rootFileUrl = (path) => `${ROOT}${path.split("/").map(enc).join("/")}`;

export const GALLERY_CATEGORY = Object.freeze({
  ALL: "全部",
  PORTRAIT: "人物立绘",
  VARIANT: "清凉与变体",
  PLACE: "据点与开场",
  BUILDING: "建筑与家园",
  DUNGEON: "地宫与剧情",
  ITEM: "百物与任务",
  MISC: "旁白灵兽与过客",
});
export const GALLERY_CATEGORIES = Object.freeze(Object.values(GALLERY_CATEGORY));

const LITE_SET = new Set(NPC_ART_LITE);
const V3_SET = new Set(NPC_ART_V3);

// 人物可用档位：常服 + 清凉（lite）+ 更清凉（v3）+ 非私密节气/情境变体，供开局图鉴灯箱原地切换。
// 私密限定变体（NPC_ART_PRIVATE_VARIANTS）仅在局内真实私密场景放行，不入开局图鉴与灯箱。
export function npcTierVariants(name) {
  const privateSet = new Set(NPC_ART_PRIVATE_VARIANTS[name] || []);
  const list = [{ key: "normal", label: "常服", url: artFileUrl("npc", name) }];
  if (LITE_SET.has(name)) list.push({ key: "lite", label: "清凉", url: artFileUrl("npc", `${name}·lite`) });
  if (V3_SET.has(name)) list.push({ key: "v3", label: "更清凉", url: artFileUrl("npc", `${name}·v3`) });
  for (const [key, file] of Object.entries(NPC_ART_VARIANTS[name] || {})) {
    if (privateSet.has(key)) continue;
    list.push({ key, label: key, url: artFileUrl("npc", file) });
  }
  return list;
}

// 图鉴人物详情：这个人的全部立绘（常服、清凉、更清凉、各节气/情境变体）。
// includePrivate 为真（成人内容开着）时连私密限定变体一起列出，方便对图、修图。
export function npcAllVariants(name, { includePrivate = false } = {}) {
  if (!NPC_ART.includes(name)) return [];
  const list = npcTierVariants(name);
  if (!includePrivate) return list;
  for (const key of NPC_ART_PRIVATE_VARIANTS[name] || []) {
    const file = NPC_ART_VARIANTS[name]?.[key];
    if (file) list.push({ key, label: `私密·${key}`, url: artFileUrl("npc", file), private: true });
  }
  return list;
}

// 档位开关的当前档 → 某人物该显示哪张；该人物没这档就回落常服。
export function npcUrlForTier(name, tier = "normal") {
  const variants = npcTierVariants(name);
  return (variants.find((v) => v.key === tier) || variants[0]).url;
}

function build() {
  const out = [];
  const seen = new Set();
  const push = (entry) => {
    if (!entry.url || seen.has(entry.url)) return;
    seen.add(entry.url);
    out.push({ ...entry, id: entry.url });
  };

  for (const name of NPC_ART) {
    push({ url: artFileUrl("npc", name), title: name, subtitle: "人物立绘", source: "npc", category: GALLERY_CATEGORY.PORTRAIT, npc: name, variants: npcTierVariants(name) });
  }
  for (const name of NPC_ART) {
    for (const v of npcTierVariants(name).slice(1)) {
      push({ url: v.url, title: `${name}·${v.label}`, subtitle: `${name} 的${v.label}`, source: "npc", category: GALLERY_CATEGORY.VARIANT, npc: name });
    }
  }

  const opening = [
    ["start-bg.webp", "开场底图"], ["title_tianducuo_v3.webp", "天都·曲措 题字"],
    ["intro-1.webp", "开幕其一"], ["intro-2.webp", "开幕其二"],
    ["start-cg/sutang-black.jpg", "苏唐·半身观剑"], ["start-cg/meiduo-dusk.jpg", "梅朵·高原暮风"],
  ];
  for (const [path, title] of opening) push({ url: rootFileUrl(path), title, subtitle: "开场", source: "public", category: GALLERY_CATEGORY.PLACE });
  for (const [district, file] of Object.entries(PLACE_ART)) push({ url: artFileUrl("place", file), title: district, subtitle: "据点", source: "place", category: GALLERY_CATEGORY.PLACE });
  for (const [district, rooms] of Object.entries(ROOM_ART)) {
    for (const [room, file] of Object.entries(rooms)) push({ url: artFileUrl("room", file), title: room, subtitle: `${district}·房间`, source: "room", category: GALLERY_CATEGORY.PLACE });
  }
  if (MAP_ART) push({ url: artFileUrl("map", MAP_ART), title: "曲措舆图", subtitle: "舆图底卷", source: "map", category: GALLERY_CATEGORY.PLACE });

  for (const [type, file] of Object.entries(BUILDING_ART)) push({ url: artFileUrl("building", file), title: type, subtitle: "建筑", source: "building", category: GALLERY_CATEGORY.BUILDING });
  for (const [id, file] of Object.entries(BUILDING_ID_ART)) push({ url: artFileUrl("building", file), title: id, subtitle: "建筑专图", source: "building", category: GALLERY_CATEGORY.BUILDING });
  for (const [id, file] of Object.entries(HOME_ART)) push({ url: artFileUrl("building", file), title: id, subtitle: "家园设施", source: "home", category: GALLERY_CATEGORY.BUILDING });

  for (const [dungeon, list] of Object.entries(GRID_DUNGEON_ART.dungeons || {})) {
    for (const item of list) push({ url: rootFileUrl(item.path), title: item.name || item.key, subtitle: `地宫·${dungeon}`, source: "grid-dungeon", category: GALLERY_CATEGORY.DUNGEON });
  }

  for (const [name, file] of Object.entries(ITEM_NAME_ART)) push({ url: artFileUrl("item", file), title: name, subtitle: "具名物品", source: "item", category: GALLERY_CATEGORY.ITEM });
  for (const key of ITEM_ART) push({ url: artFileUrl("item", key), title: key, subtitle: "通用物品", source: "item", category: GALLERY_CATEGORY.ITEM });
  for (const file of Object.values(ITEM_FALLBACK_ART)) push({ url: artFileUrl("item", file), title: file, subtitle: "形制兜底", source: "item", category: GALLERY_CATEGORY.ITEM });
  for (const tiers of Object.values(FORM_ART)) {
    for (const files of Object.values(tiers)) {
      for (const file of files) push({ url: artFileUrl("item", file), title: file, subtitle: "形制物品", source: "item", category: GALLERY_CATEGORY.ITEM });
    }
  }
  for (const quest of QUEST_ART) push({ url: artFileUrl("quest", quest), title: quest, subtitle: "任务", source: "quest", category: GALLERY_CATEGORY.ITEM });

  for (const tier of ["tier1", "tier2", "tier3", "tier4", "true"]) push({ url: rootFileUrl(`portraits/narrator/${tier}.webp`), title: `旁白·${tier}`, subtitle: "旁白", source: "portraits", category: GALLERY_CATEGORY.MISC });
  for (const form of ["beast", "form1"]) push({ url: rootFileUrl(`portraits/pearl/${form}.webp`), title: `珍珠·${form}`, subtitle: "灵兽", source: "portraits", category: GALLERY_CATEGORY.MISC });
  for (const form of ["beast", "form1", "form2"]) push({ url: rootFileUrl(`portraits/snowleopard/${form}.webp`), title: `雪豹·${form}`, subtitle: "灵兽", source: "portraits", category: GALLERY_CATEGORY.MISC });
  for (const [faction, roles] of Object.entries(PASSER_ROLES)) {
    for (const role of roles) {
      const files = role.gender ? [`passer-${role.art}`] : [`passer-${role.art}-male`, `passer-${role.art}-female`];
      for (const file of files) push({ url: artFileUrl("passer", file), title: role.role, subtitle: `过客·${faction}`, source: "passer", category: GALLERY_CATEGORY.MISC });
    }
  }
  return out;
}

export const GALLERY_ENTRIES = Object.freeze(build());

export function galleryCounts(entries = GALLERY_ENTRIES) {
  const counts = Object.fromEntries(GALLERY_CATEGORIES.map((c) => [c, 0]));
  counts[GALLERY_CATEGORY.ALL] = entries.length;
  for (const e of entries) counts[e.category] += 1;
  return counts;
}

export function filterGallery(entries, { category = GALLERY_CATEGORY.ALL, query = "" } = {}) {
  const q = query.trim().toLowerCase();
  return entries.filter((e) => (category === GALLERY_CATEGORY.ALL || e.category === category)
    && (!q || `${e.title} ${e.subtitle}`.toLowerCase().includes(q)));
}

// 灯箱用的显示图：人物缩略图跟档位开关走。
export function entryUrlForTier(entry, tier) {
  return entry.category === GALLERY_CATEGORY.PORTRAIT && entry.npc ? npcUrlForTier(entry.npc, tier) : entry.url;
}
