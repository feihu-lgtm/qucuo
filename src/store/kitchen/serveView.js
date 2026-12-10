// 上菜线门面（起灶统一·契约）：客人名下的心愿原话、本轮上菜记录、备餐面板只读视图与余味 3+1 预演。
// 只读不写，空档给默认值；UI 不直连 domain/rules，统一经本门面转手。
import { readStove, isServeDestination } from "../../domain/rules/kitchen/qizaoLedger.js";
import {
  STOVE_SERVE_DESTINATION, scoreServeDish, serveBandOf,
  probeDuelConcede, concedePayOf, CONCEDE_DROPS, CONCEDE_FAVOR,
} from "../../domain/rules/kitchen/serveRules.js";
import { deriveCulinaryProfile } from "../../domain/rules/kitchen/culinaryProfile.js";
import { isWineItem } from "../../domain/rules/kitchen/chefErrand.js";
import {
  CHEF_ROSTER, GRAND_LINES, PIN_TIERS, readYuweiStars,
} from "../../domain/rules/kitchen/chefRoster.js";
import { readDuelLedger } from "../../domain/rules/kitchen/chefDuel.js";
import {
  RICE_WINE_NAMES, composeGrandLines, dishLineOf, sweetSnackOf, wineLineScore, yuweiGrandVerdict,
} from "../../domain/rules/kitchen/yuweiPin.js";
import { ROVING_CHEFS } from "../../content/quest/chef-duels-2.js";
import { CAMP_SERVE_DESTINATION, campSceneOf } from "../../domain/rules/kitchen/campCooking.js";
import { dishStoreView } from "./dishView.js";

/** 灶前备餐默认去处：野炊时是篝火分食（先核人在火边），否则是营业上席（起灶统一 W4-1 野炊接线） */
export function stoveServeDestinationOf(state) {
  return campSceneOf(state?.varTree) ? CAMP_SERVE_DESTINATION : STOVE_SERVE_DESTINATION;
}

const itemNameOf = (it) => (typeof it === "object" ? it?.name : it) || "";
const isRiceWineItem = (it) => {
  if (typeof it === "object" && Array.isArray(it?.tags) && it.tags.includes("米酒")) return true;
  const name = itemNameOf(it);
  return RICE_WINE_NAMES.some((w) => name.includes(w));
};

const ALL_DUEL_CHEFS = Object.freeze([...ROVING_CHEFS, ...CHEF_ROSTER]);

export function serveLedgerView(state) {
  const s = readStove(state?.varTree);
  return { wishes: s.wishes, roundLog: s.roundLog };
}

/** 背包里全部酒水（按背包顺序，带品阶、酒水线分与米酒系标记） */
export function availableWinesView(state) {
  const inv = Array.isArray(state?.inv) ? state.inv : [];
  const out = [];
  for (let index = 0; index < inv.length; index++) {
    const it = inv[index];
    if (!isWineItem(it)) continue;
    const name = itemNameOf(it);
    const quality = (typeof it === "object" && it?.quality) || "白";
    out.push({
      index,
      name,
      quality,
      score: wineLineScore(it),
      isRiceWine: isRiceWineItem(it),
      item: it,
    });
  }
  return out;
}

/** 按上菜去处校验所选菜与酒水：校验 maxFood / wineRule / 份数 / 在座 / 背包真物 */
export function validateServeSelection(destination, picks, state) {
  if (!isServeDestination(destination)) return { ok: false, reason: "上菜去处无效" };
  const list = Array.isArray(picks) ? picks : [];
  if (!list.length) return { ok: false, reason: "先从菜库选一道菜" };
  if (list.length > destination.maxFood) {
    return { ok: false, reason: `最多选 ${destination.maxFood} 道菜` };
  }

  const stove = readStove(state?.varTree);
  if (destination.key === "stoveOpen" && !stove.atStove) {
    return { ok: false, reason: "人不在灶前" };
  }

  const inv = Array.isArray(state?.inv) ? state.inv : [];
  const dishCounts = new Map();
  const wineCounts = new Map();
  let anyWine = false;

  for (const pick of list) {
    const dish = stove.dishStore.find((d) => d.seq === pick?.seq);
    if (!dish) return { ok: false, reason: "所选菜品已不在菜库" };
    const used = (dishCounts.get(dish.seq) || 0) + 1;
    if (used > (dish.portions || 1)) return { ok: false, reason: `「${dish.name}」份数不够` };
    dishCounts.set(dish.seq, used);

    if (destination.key === "stoveOpen") {
      const guest = String(pick?.guest || "");
      if (!guest || !stove.queue.includes(guest)) {
        return { ok: false, reason: guest ? `${guest}不在座上` : "先选一位在座食客" };
      }
    }

    if (pick?.wine) {
      anyWine = true;
      if (destination.wineRule === "none") {
        return { ok: false, reason: "此处上席不可配酒" };
      }
      const need = (wineCounts.get(pick.wine) || 0) + 1;
      const have = inv.filter((it) => itemNameOf(it) === pick.wine).length;
      if (need > have) return { ok: false, reason: `背包里「${pick.wine}」数量不够` };
      wineCounts.set(pick.wine, need);
    }
  }

  if (destination.wineRule === "required" && !anyWine) {
    return { ok: false, reason: "此处上席须配一壶酒水" };
  }

  return { ok: true, reason: null };
}

/** 预演每拣菜的实评分、档位、银两、好感与心愿对味 */
export function previewServePicks(state, picks) {
  const stove = readStove(state?.varTree);
  const list = Array.isArray(picks) ? picks : [];
  return list.map((pick) => {
    const dish = stove.dishStore.find((d) => d.seq === pick?.seq);
    const guest = String(pick?.guest || "");
    if (!dish || !guest) return null;
    const profile = deriveCulinaryProfile({ name: guest });
    const wish = stove.wishes[guest] || null;
    const scored = scoreServeDish(
      { score: dish.base, techniqueId: dish.techniqueId, flavorId: dish.flavorId, materials: dish.materials },
      profile,
      wish,
    );
    const wineBonus = pick?.wine ? 5 : 0;
    const finalScore = Math.min(100, scored.score + wineBonus);
    const band = serveBandOf(finalScore);
    return {
      seq: dish.seq,
      dish: dish.name,
      guest,
      wine: pick?.wine || null,
      score: finalScore,
      band: band.label,
      pay: band.pay,
      favor: band.favor,
      wishBonus: scored.wishBonus,
      wishHit: scored.wishBonus > 0,
      wineBonus,
      hits: scored.hits,
      violations: scored.violations,
    };
  }).filter(Boolean);
}

/** 余味 3+1 开席预演：给定最多 3 道菜库菜 + 1 壶酒，返回四线盘面与定星预判 */
export function yuweiGrandPreview(dishes, wineItem) {
  const mapped = (Array.isArray(dishes) ? dishes.slice(0, 3) : []).map((d) => ({
    ...d,
    score: Number.isFinite(d?.score) ? d.score : Number(d?.base) || 0,
  }));
  const composed = composeGrandLines(mapped, wineItem || null);
  const verdict = yuweiGrandVerdict(composed.lines, composed);
  const lines = GRAND_LINES.map((key) => ({
    key,
    score: composed.lines[key] ?? null,
  }));
  const missing = lines.filter((l) => l.score === null).map((l) => l.key);
  const tierInfo = verdict ? PIN_TIERS.find((t) => t.tier === verdict.tier) : null;
  return {
    lines,
    missing,
    complete: missing.length === 0,
    verdict: verdict
      ? {
        tier: verdict.tier,
        label: tierInfo?.label || `第${verdict.tier}星`,
        avg: Math.round(verdict.avg),
        bonus: verdict.bonusApplied,
      }
      : null,
  };
}

/** 备餐面板完整只读视图一帧 */
export function servePanelView(state, destination = STOVE_SERVE_DESTINATION) {
  const dest = isServeDestination(destination) ? destination : STOVE_SERVE_DESTINATION;
  const stove = readStove(state?.varTree);
  const store = dishStoreView(state);
  const wines = availableWinesView(state);
  const stars = readYuweiStars(state?.varTree);
  const duelLedger = readDuelLedger(state?.varTree);

  const dishes = store.dishes.map((d) => ({
    ...d,
    line: dishLineOf(d),
    sweet: sweetSnackOf(d),
  }));

  const guests = stove.queue.map((name) => {
    const rawFavor = state?.varTree?.角色?.[name]?.好感度;
    return {
      name,
      wish: stove.wishes[name] || null,
      favor: typeof rawFavor === "number" ? rawFavor : null,
    };
  });

  const concedeCandidates = [];
  const concededChefs = [];
  for (const chef of ALL_DUEL_CHEFS) {
    const entry = duelLedger[chef.key];
    if (!entry?.won) continue;
    if (entry.conceded) {
      concededChefs.push({ key: chef.key, name: chef.name, cuisine: chef.cuisine || "", concedeDay: entry.concedeDay ?? null });
    } else if (probeDuelConcede(state, chef).pass) {
      concedeCandidates.push({
        chef,
        pay: concedePayOf(chef.cap),
        drop: CONCEDE_DROPS[chef.cuisine] || null,
        favor: CONCEDE_FAVOR,
      });
    }
  }

  return {
    atStove: stove.atStove,
    service: stove.service,
    venueId: stove.venueId,
    destination: {
      key: dest.key,
      label: dest.label,
      maxFood: dest.maxFood,
      wineRule: dest.wineRule,
    },
    dishes,
    dishCapacity: store.capacity,
    guests,
    wines,
    wishes: stove.wishes,
    roundLog: stove.roundLog,
    concedeCandidates,
    concededChefs,
    yuwei: {
      tier: stars.tier,
      tierLabel: PIN_TIERS.find((t) => t.tier === stars.tier)?.label || "未簪星",
      pinned: stars.pinned,
      pinTiers: PIN_TIERS,
    },
  };
}
