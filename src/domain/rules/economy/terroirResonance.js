// COOK-8B 地方风物共鸣 + 风物图鉴账（设计稿 L207-208）——全确定性纯函数，零 AI。
// 共鸣：集齐某地代表锅具+当地代表食材（曾得口径，世界.灶艺.风物录已见 账），永久落旗
//   世界.灶艺.风物共鸣[]——该地食材下锅配合度 +5（terroirSynergyBonus 经既有 synergyBonus
//   入参挂点评分，零改 cookArt/cookAlchemy），当地 NPC 初见好感 +5（markNpcAsKnown 内部加算）。
// 食材产地：INGREDIENT_ORIGIN 是策展表——只收名录里名/desc 有据可考的条目，无据不归地；
//   熊山/青城山/狼曲非据点不入表，大曲（打箭炉马帮带回的新货=过路货非土产）之类误伤剔除。
import { dayOfTime, pouchZoneOf } from "./pouch.js";
import { COOKWARE, cookwareFoundFlag } from "./cooking.js";
import { CATALOG_INDEX } from "../../data/items/catalog.js";
import { RESIDENT_NPCS } from "../../data/npc/residentNpcs.js";
import { ADVENTURER_POOL } from "../../data/adventurers/adventurers.js";
import { ADVENTURER_POOL_IP } from "../../data/adventurers/adventurersIP.js";

export const TERROIR_SYNERGY_BONUS = 5;
export const TERROIR_FIRST_MEET_BONUS = 5;

// 食材产地策展表（名录实有条目→据点）。键必须是物品名录真实条目名（测试锁）。
export const INGREDIENT_ORIGIN = Object.freeze({
  锦官豆瓣酱: "锦官城", 锦官城干笋: "锦官城",
  天都镇酱油: "天都镇",
  雅江菜籽油: "雅江", 雅江嫩豆腐: "雅江", 雅江独蒜: "雅江",
  大草甸孜然: "大草甸", 大草甸野韭: "大草甸", 大草甸黄羊腿: "大草甸", 大草甸蘑菇: "大草甸",
  贡措海苔花: "贡措海", 贡措海裂腹鱼: "贡措海", 贡措海盐: "贡措海",
  雪山野蜂蜜: "雪山派", 雪山雪莲瓣: "雪山派", 雪山雪鸡肉: "雪山派", 藏香猪五花: "雪山派",
  黑风寨苞谷醋: "黑风寨",
  玉泉寨土豆: "玉泉寨", 牦牛腱子肉: "玉泉寨", 藏曲: "玉泉寨",
  喇嘛庙藏红花: "喇嘛庙",
  鱼定村野葱油: "鱼定村", 鱼定村青稞: "鱼定村", 鱼定村醪糟: "鱼定村", 牛奶: "鱼定村",
});

// 地方风物共鸣 spec：锅具+代表食材全为名录真实条目（测试锁）。锅具按 cookware-1 产地 tag 归地。
// 打箭炉暂无名录在录的本地食材（设计稿示例的牦牛腱子肉 desc 实为玉泉寨牧民散养）——不入表，
// 不凑数；喇嘛庙/焚风渡/广汉等地或缺锅或缺料，同不入表。
export const TERROIR_RESONANCE = Object.freeze([
  { district: "鱼定村", cookware: "孟记熟铁炒锅", ingredients: ["鱼定村青稞", "牛奶"] },
  { district: "雅江", cookware: "竹编蒸笼（三层）", ingredients: ["雅江嫩豆腐", "雅江菜籽油"] },
  { district: "大草甸", cookware: "跑马会炭烤架", ingredients: ["大草甸黄羊腿", "大草甸蘑菇"] },
  { district: "贡措海", cookware: "贡措海鱼釜", ingredients: ["贡措海裂腹鱼", "贡措海盐"] },
  { district: "雪山派", cookware: "雪山派石灶釜", ingredients: ["雪山雪莲瓣", "雪山雪鸡肉"] },
  { district: "锦官城", cookware: "锦官城珐琅砂锅", ingredients: ["锦官豆瓣酱", "锦官城干笋"] },
  { district: "天都镇", cookware: "天都镇平底煎铛", ingredients: ["天都镇酱油"] },
  { district: "黑风寨", cookware: "黑风寨腌菜坛", ingredients: ["黑风寨苞谷醋"] },
  { district: "玉泉寨", cookware: "玉泉寨石板", ingredients: ["玉泉寨土豆", "牦牛腱子肉"] },
].map((r) => Object.freeze({ ...r, ingredients: Object.freeze(r.ingredients) })));



// 锅具发现旗按 COOKWARE id 落（cookwareFound.js 通道），不是显示名——按名反查 id 再拼旗。
export function cookwareFoundFlagOf(name) {
  const entry = COOKWARE.find((c) => c.name === name);
  return entry ? cookwareFoundFlag(entry.id) : null;
}

// 已见账只记「食材袋可装的名录食材 + 18 锅」——兵器书信等杂项不入账，只增不减也不膨胀。
const SEEN_NAMES = (() => {
  const names = new Set(COOKWARE.map((c) => c.name));
  for (const [name, it] of Object.entries(CATALOG_INDEX)) {
    const obj = it && typeof it === "object" && it.name ? it : { name, tags: it?.tags || [] };
    if (pouchZoneOf(obj)) names.add(name);
  }
  return names;
})();
export const isCompendiumItem = (name) => SEEN_NAMES.has(name);

// 灶艺账读取（旧档无字段兜底）：风物共鸣[] 永久旗 + 风物录已见[] 曾得图鉴账（只增不减）
export function readTerroirLedger(varTree) {
  const raw = varTree?.世界?.灶艺;
  return {
    resonance: Array.isArray(raw?.风物共鸣) ? raw.风物共鸣 : [],
    seen: Array.isArray(raw?.风物录已见) ? raw.风物录已见 : [],
    treasures: raw?.风物奇珍 && typeof raw.风物奇珍 === "object" && !Array.isArray(raw.风物奇珍) ? raw.风物奇珍 : {},
  };
}

// 玩家当前持有的物品名集合：背包(inv)全覆盖——食材袋/包袱都是 inv 条目。
export function heldItemNames(state) {
  const names = new Set();
  for (const it of state?.inv || []) {
    const n = typeof it === "string" ? it : it?.name;
    if (n) names.add(n);
  }
  return names;
}

// 某地共鸣进度：{complete, missing[]}——曾得口径（已见账 ∪ 当前持有），锅具另认 cookware_found_ 旗与灶房自带旧铁锅。
export function resonanceProgress(state, spec) {
  const ledger = readTerroirLedger(state?.varTree);
  const held = heldItemNames(state);
  const flags = state?.flags || [];
  const has = (name) => held.has(name) || ledger.seen.includes(name);
  const hasPot = (name) => {
    const flag = cookwareFoundFlagOf(name);
    return has(name) || (flag ? flags.includes(flag) : false) || name === "溪边旧铁锅";
  };
  const missing = [];
  if (!hasPot(spec.cookware)) missing.push(spec.cookware);
  for (const ing of spec.ingredients) if (!has(ing)) missing.push(ing);
  return { complete: missing.length === 0, missing };
}

// 下锅食材的风物共鸣加成：料槽里每一样「已共鸣产地」的食材 +5（与「不新鲜每样 −15」同口径按样计）。
export function terroirSynergyBonus(varTree, items = []) {
  const { resonance } = readTerroirLedger(varTree);
  if (!resonance.length) return 0;
  const res = new Set(resonance);
  let bonus = 0;
  for (const it of items) {
    const name = typeof it === "string" ? it : it?.treasureId || it?.name;
    const origin = INGREDIENT_ORIGIN[name];
    if (origin && res.has(origin)) bonus += TERROIR_SYNERGY_BONUS;
  }
  return bonus;
}

// NPC 产地反查：常驻按 residentNpcs 分区扫，冒险者读 homeDistrict；查不到 null（不给初见加成）。
export function npcHomeDistrictOf(name) {
  if (!name) return null;
  for (const [district, npcs] of Object.entries(RESIDENT_NPCS)) {
    if ((npcs || []).some((n) => n?.name === name)) return district;
  }
  const oc = [...ADVENTURER_POOL, ...ADVENTURER_POOL_IP].find((a) => a?.name === name);
  return oc?.homeDistrict || null;
}

// 初见好感加算：此人产地已共鸣 → +5（markNpcAsKnown 内部调用，签名不变）。
export function terroirFirstMeetBonus(varTree, npcName) {
  const { resonance } = readTerroirLedger(varTree);
  if (!resonance.length) return 0;
  const home = npcHomeDistrictOf(npcName);
  return home && resonance.includes(home) ? TERROIR_FIRST_MEET_BONUS : 0;
}

// 世界规则：每时辰纯扫背包——①风物录已见账只增不减（食材袋/背包里带名物品皆记，含锅具，
//   吃掉卖掉后计数不降）；②spec 齐套即永久落 风物共鸣 旗。幂等，零 AI、零正文。
export const terroirResonanceRule = {
  id: "economy.terroir-resonance",
  // deps 用内容指纹而非长度：定制换锅（一进一出长度不变）、卖掉再买同数变化都要触发重扫
  deps: (state) => [(state.inv || []).map((it) => (typeof it === "string" ? it : it?.name)).filter((n) => n && isCompendiumItem(n)).sort().join("|")],
  run(state) {
    // firstRun 不跳扫：扫的是当前背包，幂等只增——旧档加载时已在背包的食材也必须入账，
    // 跳锚后若在下次扫描前下锅消耗掉就永久漏记（Review 0004）。
    const ledger = readTerroirLedger(state?.varTree);
    const held = heldItemNames(state);
    const seenSet = new Set(ledger.seen);
    const newSeen = [...held].filter((n) => !seenSet.has(n) && isCompendiumItem(n));
    const newResonance = [];
    // 判定复用 resonanceProgress：并集后的虚拟 varTree（齐套瞬间同 tick 刚入见账也算曾得）
    const virtualState = {
      ...state,
      varTree: { ...(state.varTree || {}), 世界: { ...(state.varTree?.世界 || {}), 灶艺: { ...(state.varTree?.世界?.灶艺 || {}), 风物录已见: [...ledger.seen, ...newSeen] } } },
    };
    for (const spec of TERROIR_RESONANCE) {
      if (ledger.resonance.includes(spec.district)) continue;
      if (resonanceProgress(virtualState, spec).complete) newResonance.push(spec.district);
    }
    // ★ 奇珍纪念册：首见即记 名字/来历/哪天得的（设计稿「只留一行纪念」），只增不减。
    const dayNow = dayOfTime(state?.time);
    const newTreasures = [];
    for (const it of state?.inv || []) {
      if (!it || typeof it !== "object" || !(it.treasureId || (typeof it.name === "string" && it.name.includes("★")))) continue;
      if (!it.name || ledger.treasures[it.name]) continue;
      newTreasures.push({ name: it.name, day: dayNow, origin: typeof it.soulOrigin === "string" ? it.soulOrigin : "", treasureId: it.treasureId || null, stars: it.stars ?? null });
    }
    if (!newSeen.length && !newResonance.length && !newTreasures.length) return null;
    return {
      changes: {
        varTree: (prev) => {
          const world = prev?.世界 || {};
          const z = { ...(world.灶艺 || {}) };
          const curSeen = Array.isArray(z.风物录已见) ? z.风物录已见 : [];
          const curRes = Array.isArray(z.风物共鸣) ? z.风物共鸣 : [];
          const mergedSeen = [...new Set([...curSeen, ...newSeen])];
          const mergedRes = [...new Set([...curRes, ...newResonance])];
          const curTreasures = z.风物奇珍 && typeof z.风物奇珍 === "object" && !Array.isArray(z.风物奇珍) ? z.风物奇珍 : {};
          const mergedTreasures = { ...curTreasures };
          for (const t of newTreasures) {
            if (!mergedTreasures[t.name]) mergedTreasures[t.name] = { day: t.day, origin: t.origin, treasureId: t.treasureId, stars: t.stars };
          }
          if (mergedSeen.length === curSeen.length && mergedRes.length === curRes.length && Object.keys(mergedTreasures).length === Object.keys(curTreasures).length) return prev;
          z.风物录已见 = mergedSeen;
          z.风物共鸣 = mergedRes;
          z.风物奇珍 = mergedTreasures;
          return { ...(prev || {}), 世界: { ...world, 灶艺: z } };
        },
      },
    };
  },
};
