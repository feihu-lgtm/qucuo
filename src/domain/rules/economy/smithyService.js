// SMITHY 进阶：铁匠铺本地改造服务与镇店锻造（纯函数，确定性）。
// 只能在那家铁匠铺里办（按当前内层房间查建筑）；钱、独门锻材、好感门槛不够一律拒绝且不动账。
// 护栏：每件装备每家铺子只改一次（实例 smithyMods）；镇店橙/红兵器每铺各终身一把（世界.铁匠账.forged）。
import { SMITHY_FORGE_TIERS, SMITHY_SERVICES } from "../../data/shops/smithyServices.js";
import { SMITHY_TRIALS } from "../../data/shops/smithyTrials.js";
import { QUCUO_SHOPS } from "../../data/shops/shopCatalog.js";
import { CATALOG, makeNamedItem } from "../../data/items/catalog.js";
import { getBuildingsForLocation } from "../../data/buildings/qucuoBuildings.js";
import { getBuildingIdForInnerRoom } from "../map/innerMap.js";
import { FACTION } from "../../data/factions/npcFactions.js";

const QORD = { 白: 0, 绿: 1, 蓝: 2, 紫: 3, 橙: 4, 红: 5 };
const LEDGER = "铁匠账";
const refuse = (text) => ({ ok: false, logs: [{ t: "err", text: `  ${text}` }] });
const ENGRAVE_RE = /^[\u4e00-\u9fa5·]{2,8}$/;

export const smithOf = (shopKey) => SMITHY_TRIALS.find((t) => t.key === shopKey) || null;
export const favorOf = (state, shopKey) => Number(state?.varTree?.角色?.[smithOf(shopKey)?.smith]?.好感度) || 0;
export const localMaterialsOf = (shopKey) => (QUCUO_SHOPS[shopKey]?.items || []).filter((it) => it.category === "misc").map((it) => it.name);
export const forgeWeaponOf = (shopKey, tier) => CATALOG.find((e) => e.forgeOnly === tier && (e.tags || []).includes(shopKey))?.name || null;
export const forgedOf = (state, shopKey) => state?.varTree?.世界?.[LEDGER]?.forged?.[shopKey] || {};

// 当前所在的铁匠铺（按内层房间查建筑）；不在铺里返回 null
export function currentSmithyKey(state) {
  const district = state?.room?.name;
  const bid = getBuildingIdForInnerRoom(district, state?.innerRoomName);
  const b = (getBuildingsForLocation(district) || []).find((x) => x.id === bid);
  return b?.type === "smithy" ? b.shopKey : null;
}

function countMaterials(inv, names, each) {
  const need = {};
  for (const n of names) need[n] = (need[n] || 0) + each;
  const have = {};
  for (const it of inv || []) if (it && need[it.name]) have[it.name] = (have[it.name] || 0) + 1;
  return { need, missing: Object.entries(need).filter(([n, c]) => (have[n] || 0) < c).map(([n]) => n) };
}
function takeMaterials(inv, need) {
  const left = { ...need };
  return (inv || []).filter((it) => {
    if (it && left[it.name] > 0 && !it.equipped) { left[it.name] -= 1; return false; }
    return true;
  });
}

// 可被消去的印记：门派/势力标签（含常见简称）与原主记号 fromNpc
const MARK_TAGS = new Set([...Object.values(FACTION), "血刀", "欢喜", "土司府", "锦官", "青城", "峨眉", "丐帮", "三星", "苯门", "萨迦", "噶举"]);
const itemMarks = (item) => [...(item?.tags || []).filter((t) => MARK_TAGS.has(t)), ...(item?.fromNpc ? [`原主·${item.fromNpc}`] : [])];

export function serviceEligible(item, svc, shopKey) {
  if (!item || !svc.targets.includes(item.category)) return false;
  if (svc.markless && !itemMarks(item).length) return false;
  if ((item.smithyMods || []).includes(shopKey)) return false;
  if (svc.minQuality && (QORD[item.quality] ?? 0) < QORD[svc.minQuality]) return false;
  return true;
}

function modded(item, svc, shopKey, engraveName) {
  const out = { ...item, smithyMods: [...(item.smithyMods || []), shopKey] };
  if (svc.atkPct && Number(item.atk)) out.atk = Math.round(item.atk * (1 + svc.atkPct));
  if (svc.defPct && Number(item.def)) out.def = Math.round(item.def * (1 + svc.defPct));
  if (svc.sixDim) {
    const six = { ...(item.sixDim || {}) };
    for (const [k, v] of Object.entries(svc.sixDim)) six[k] = (six[k] || 0) + v;
    out.sixDim = six;
  }
  // 刻铭只加显示铭名，不改物品名——名字是身份（灶台认锅、图鉴、任务都按名认），改了会把兼作炊具的鼎认丢
  if (svc.engrave) { out.engraveName = engraveName; out.desc = `刀身刻铭「${engraveName}」。${String(item.desc || "").replace(/^刀身刻铭「[^」]*」。/, "")}`; }
  // 消印：去掉门派标签与原主印记（fromNpc），其余标签原样保留
  if (svc.markless) {
    out.tags = (item.tags || []).filter((t) => !MARK_TAGS.has(t));
    delete out.fromNpc;
    out.markless = true;
  }
  return out;
}

/** 本地改造：{ itemId, engraveName? } */
export function applySmithyService(state, { itemId, engraveName } = {}) {
  const shopKey = currentSmithyKey(state);
  if (!shopKey) return refuse("得站在铁匠铺里才能请铁匠动手。");
  const svc = SMITHY_SERVICES[shopKey];
  const smith = smithOf(shopKey)?.smith || "铁匠";
  const inv = state?.inv || [];
  const item = inv.find((it) => it?.id === itemId);
  if (!item) return refuse("包里没有这件东西。");
  if (!serviceEligible(item, svc, shopKey)) return refuse(`「${item.name}」${(item.smithyMods || []).includes(shopKey) ? "已经在这里改过一回了" : svc.markless ? "上头没有可消的门派印记" : "不合这门手艺"}。`);
  if (svc.minFavor && favorOf(state, shopKey) < svc.minFavor) return refuse(`${smith}跟你还不够熟（好感需 ${svc.minFavor}），不肯接这活。`);
  if (svc.engrave && !ENGRAVE_RE.test(String(engraveName || ""))) return refuse("铭名要两到八个汉字。");
  if ((state?.char?.money || 0) < svc.money) return refuse(`工钱要 ${svc.money} 两，你身上不够。`);
  const { need, missing } = countMaterials(inv, svc.materials, 1);
  if (missing.length) return refuse(`还缺独门锻材：${missing.join("、")}。`);
  const next = modded(item, svc, shopKey, engraveName);
  return {
    ok: true,
    changes: {
      inv: (prev) => takeMaterials((prev || []).map((it) => (it?.id === itemId ? next : it)), need),
      char: (prev) => ({ ...prev, money: (prev?.money || 0) - svc.money }),
    },
    logs: [{ t: "sys", text: `  ${smith}为「${item.name}」做了「${svc.name}」${svc.engrave ? `，刻铭「${engraveName}」` : ""}${svc.markless ? `，消去${itemMarks(item).join("、")}` : ""}，收工钱 ${svc.money} 两${svc.materials.length ? `，耗 ${svc.materials.join("、")}` : ""}。` }],
  };
}

/** 镇店锻造：{ tier: "橙" | "红" } */
export function forgeSmithyWeapon(state, { tier } = {}) {
  const shopKey = currentSmithyKey(state);
  if (!shopKey) return refuse("得站在铁匠铺里才能请铁匠开炉。");
  const rule = SMITHY_FORGE_TIERS[tier];
  const name = rule ? forgeWeaponOf(shopKey, tier) : null;
  if (!name) return refuse("这家铺子没有这档镇店兵器。");
  const smith = smithOf(shopKey)?.smith || "铁匠";
  if (forgedOf(state, shopKey)[tier] != null) return refuse(`「${name}」${smith}这辈子只肯锻这一把，已经给过你了。`);
  if (favorOf(state, shopKey) < rule.minFavor) return refuse(`${smith}跟你还不够熟（好感需 ${rule.minFavor}），不肯为你开镇店炉。`);
  if ((state?.char?.money || 0) < rule.money) return refuse(`开炉要 ${rule.money} 两，你身上不够。`);
  const { need, missing } = countMaterials(state?.inv, localMaterialsOf(shopKey), rule.matCount);
  if (missing.length) return refuse(`还缺独门锻材：${missing.join("、")}（各需 ${rule.matCount} 份）。`);
  const weapon = { ...makeNamedItem(name), id: `forge_${shopKey}_${tier}` };
  const day = Math.floor((Number(state?.time) || 0) / 24);
  return {
    ok: true,
    changes: {
      inv: (prev) => [...takeMaterials(prev, need), weapon],
      char: (prev) => ({ ...prev, money: (prev?.money || 0) - rule.money }),
      varTree: (prev) => {
        const world = { ...(prev?.世界 || {}) };
        const ledger = world[LEDGER] || {};
        const forged = ledger.forged || {};
        world[LEDGER] = { ...ledger, forged: { ...forged, [shopKey]: { ...(forged[shopKey] || {}), [tier]: day } } };
        return { ...prev, 世界: world };
      },
    },
    logs: [{ t: "sys", text: `  ${smith}开镇店炉锻成${tier}品「${name}」，收 ${rule.money} 两，耗 ${Object.keys(need).join("、")}各 ${rule.matCount} 份。` }],
  };
}

/** 处理钩子统一入口：{ action: "service" | "forge", itemId?, engraveName?, tier? } */
export function smithyServiceAction(state, payload = {}) {
  return payload.action === "forge" ? forgeSmithyWeapon(state, payload) : applySmithyService(state, payload);
}
