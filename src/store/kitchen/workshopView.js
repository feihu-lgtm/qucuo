// 工坊线门面（起灶统一·契约）：小屋五坊的槽位、目录、原料清单与自由下料实时预演。只读，空档给默认值。
import { readWorkshop } from "../../domain/rules/kitchen/qizaoLedger.js";
import { neigongOf } from "../../domain/rules/kitchen/cellarBrewing.js";
import { aggregateCulinaryArtCookMods } from "../../domain/rules/kitchen/culinaryManuals.js";
import { dayOfTime, freshnessOf, pouchZoneOf } from "../../domain/rules/economy/pouch.js";
import { CATALOG_INDEX } from "../../domain/data/items/catalog.js";
import { CRAFTS_BY_WORKSHOP, WORKSHOPS, craftOf, craftsOfWorkshop, workshopOf } from "../../domain/rules/kitchen/workshopCatalog.js";
import {
  computeWorkshopScore,
  evaluateMaterialFit,
  fallbackProductName,
  matchCellarRecipeBonus,
} from "../../domain/rules/kitchen/workshopProtocol.js";
import {
  atWorkshop,
  computeNeigongSpeedup,
  isOnSweetSpot,
  probeWorkshopChannelNeigong,
  probeWorkshopHarvest,
  probeWorkshopStart,
  probeWorkshopTend,
  slotBeatStatus,
} from "../../domain/rules/kitchen/workshopRules.js";

const itemName = (it) => (typeof it === "object" ? it?.name : String(it || ""));
const itemQuality = (it) => (typeof it === "object" && it?.quality) || CATALOG_INDEX[itemName(it)]?.quality || "白";

export function workshopSlotsView(state) {
  return { slots: readWorkshop(state?.varTree).slots };
}

export function workshopCatalogView() {
  return {
    workshops: WORKSHOPS,
    craftsByWorkshop: CRAFTS_BY_WORKSHOP,
    craftsOfWorkshop,
    workshopOf,
    craftOf,
  };
}

export function workshopInventoryView(state) {
  const inv = Array.isArray(state?.inv) ? state.inv : [];
  const day = dayOfTime(state?.time);
  const mods = aggregateCulinaryArtCookMods(state?.varTree);
  const extraFreshDays = mods.freshDays || 0;
  const map = new Map();

  for (const it of inv) {
    const name = itemName(it);
    if (!name) continue;
    const zone = pouchZoneOf(it) || "其他";
    const quality = itemQuality(it);
    const rare = name.includes("★") || Boolean(typeof it === "object" && it?.rare);
    const fresh = day > 0 && typeof it === "object" ? freshnessOf(it, day, extraFreshDays)?.state || null : null;
    const prev = map.get(name);
    if (prev) {
      prev.count += 1;
    } else {
      map.set(name, { name, zone, quality, rare, fresh, count: 1, sample: it });
    }
  }
  return [...map.values()];
}

export function workshopPreviewView(state, { workshopId, craftId, materials = [] } = {}) {
  const craft = craftOf(craftId);
  const ws = workshopOf(workshopId || craft?.workshopId);
  const selectedNames = (Array.isArray(materials) ? materials : []).map(itemName).filter(Boolean);
  const day = dayOfTime(state?.time);
  const neigong = neigongOf(state);
  const mods = aggregateCulinaryArtCookMods(state?.varTree);

  // 按背包里真实件匹配，保证新鲜度与品阶口径与 settleWorkshopStart 一致
  const pool = [...(state?.inv || [])];
  const matchedItems = selectedNames.map((name) => {
    const idx = pool.findIndex((it) => itemName(it) === name);
    if (idx >= 0) return pool.splice(idx, 1)[0];
    return name;
  });

  const fit = craft
    ? evaluateMaterialFit(craft, matchedItems, { day, extraFreshDays: mods.freshDays || 0 })
    : { fitScore: 0, zoneHits: 0, keywordHits: 0, rareCount: 0, staleCount: 0, spoiledCount: 0, diversity: 0 };
  const cellarMatch = craft ? matchCellarRecipeBonus(craft, matchedItems, state) : null;
  const manualCut = ws?.id === "cellar" ? (mods.brewDaysCut || 0) : 0;
  const speedup = craft
    ? computeNeigongSpeedup(craft, neigong, { manualCut, cellarBeatCut: cellarMatch?.beatCut || 0 })
    : { beatCut: 0, effectiveBeats: 0, instant: false, neigongScoreBonus: 0 };
  const scoreCard = craft
    ? computeWorkshopScore({
      craft,
      fitScore: fit.fitScore,
      neigong,
      cellarMatch,
      brewQualityMod: ws?.id === "cellar" ? (mods.brewQuality || 0) : 0,
    })
    : null;
  const fallbackName = craft
    ? fallbackProductName({ workshopId: ws?.id, craftId: craft.id, materials: matchedItems }, craft, cellarMatch)
    : "";
  const probe = probeWorkshopStart(state, { workshopId: ws?.id, craftId: craft?.id, materials: selectedNames });
  const atHere = ws ? atWorkshop(state, ws.id) : false;

  return {
    workshop: ws,
    craft,
    atHere,
    neigong,
    fit,
    cellarMatch,
    speedup,
    scoreCard,
    fallbackName,
    probe,
  };
}

export function workshopSummaryView(state) {
  const slots = readWorkshop(state?.varTree).slots;
  const mods = aggregateCulinaryArtCookMods(state?.varTree);
  const ng = neigongOf(state);

  const byWorkshop = Object.fromEntries(WORKSHOPS.map((ws) => {
    const mine = slots.filter((s) => s.workshopId === ws.id);
    const enriched = mine.map((s) => {
      const craft = craftOf(s.craftId);
      const beatStatus = slotBeatStatus(s);
      const scoreCard = computeWorkshopScore({
        craft,
        fitScore: s.fitScore,
        neigong: Math.max(s.neigong || 0, ng),
        rhythmHits: s.rhythmHits,
        agingBonus: beatStatus.agingBonus,
        cellarMatch: s.cellarMatch,
        brewQualityMod: ws.id === "cellar" ? (mods.brewQuality || 0) : 0,
      });
      return {
        ...s,
        craftName: craft?.name || s.craftId,
        beatStatus,
        sweetSpot: isOnSweetSpot(s),
        canTend: probeWorkshopTend(state, { slotId: s.id }),
        canChannel: probeWorkshopChannelNeigong(state, { slotId: s.id }),
        canHarvest: probeWorkshopHarvest(state, { slotId: s.id }),
        fallbackName: fallbackProductName(s, craft, s.cellarMatch),
        scoreCard,
      };
    });
    const readyCount = enriched.filter((s) => s.beatStatus.ready).length;
    return [ws.id, {
      id: ws.id,
      name: ws.name,
      shortName: ws.shortName,
      cap: ws.slotCap,
      count: enriched.length,
      readyCount,
      activeCount: enriched.length - readyCount,
      full: enriched.length >= ws.slotCap,
      atHere: atWorkshop(state, ws.id),
      slots: enriched,
    }];
  }));
  const readyTotal = Object.values(byWorkshop).reduce((n, w) => n + w.readyCount, 0);
  return { totalSlots: slots.length, readyTotal, byWorkshop };
}
