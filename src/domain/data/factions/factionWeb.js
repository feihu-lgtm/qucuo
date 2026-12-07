// FACTION-1 势力关系网：23 家权威势力（FACTIONS 正名）× 12 路川康暗流（OUTLAW_GROUPS id）。
// 五种边：ally 明面盟友、foe 宿敌世仇、dirtyGlove 脏手套庇护（势力 → 暗流）、
// outcast 门派弃徒（暗流 → 本宗）、tradeLink 商道依存（含暗流之间的供货线，供货方在前）。
// 每对节点至多一条边。foe 边从既有数据派生（FACTIONS.foes、暗流 rivals/feuds），不另抄一份；
// 暗流 rivals 指向本宗的，改记 outcast 边。
import { FACTIONS } from "../map/factions.js";
import { QUCUO_MAP } from "../map/qucuoMap.js";
import { OUTLAW_BY_ID, OUTLAW_GROUPS } from "../livingWorld/outlawGroups.js";

export const EDGE_KINDS = Object.freeze(["ally", "foe", "dirtyGlove", "outcast", "tradeLink"]);

const FACTION_NAMES = new Set(FACTIONS.map((f) => f.name));
export const isFactionNode = (node) => FACTION_NAMES.has(node);
export const isOutlawNode = (node) => Object.prototype.hasOwnProperty.call(OUTLAW_BY_ID, node);

const OUTCAST_OF = Object.freeze({
  dongsigu: "雪山派",
  waidaoshi: "青城派",
  heizhimu: "唐门",
  laikebao: "丐帮三星分舵",
  saopeizi: "欢喜教",
});

const AUTHORED = [
  ["青城派", "峨眉派", "ally"],
  ["峨眉派", "丐帮三星分舵", "ally"],
  ["百花门", "峨眉派", "ally"],
  ["喇嘛庙", "萨迦世家", "ally"],
  ["黑风寨", "玉泉寨", "ally"],
  ["打箭炉", "康巴武盟", "ally"],
  ["康巴马帮", "康巴武盟", "ally"],
  ["噶举山人", "萨迦世家", "ally"],
  ["wulagui", "鱼定村", "foe"],
  ["shuilaizi", "玉泉寨", "foe"],
  ["鱼定土司府", "wulagui", "dirtyGlove"],
  ["打箭炉", "康巴马帮", "tradeLink"],
  ["康巴马帮", "锦官城", "tradeLink"],
  ["锦官城", "青城派", "tradeLink"],
  ["跑马山", "康巴马帮", "tradeLink"],
  // 黑指姆地下物流线：黑火药给疯背篼、致幻草药给烂经筒、迷香给骚胚子。
  ["heizhimu", "fengbeidou", "tradeLink"],
  ["heizhimu", "lanjingtong", "tradeLink"],
  ["heizhimu", "saopeizi", "tradeLink"],
];

const pairKey = (a, b) => [a, b].sort().join("\u0000");

function buildEdges() {
  const edges = [];
  const seen = new Set();
  const add = (from, to, kind) => {
    const key = pairKey(from, to);
    if (seen.has(key)) return;
    seen.add(key);
    edges.push(Object.freeze({ from, to, kind }));
  };
  for (const [from, to, kind] of AUTHORED) add(from, to, kind);
  for (const [outlaw, sect] of Object.entries(OUTCAST_OF)) add(outlaw, sect, "outcast");
  for (const f of FACTIONS) for (const foe of f.foes) add(f.name, foe, "foe");
  for (const o of OUTLAW_GROUPS) {
    for (const rival of o.rivals) add(o.id, rival, "foe");
    for (const feud of o.feuds) add(o.id, feud, "foe");
  }
  return Object.freeze(edges);
}

export const FACTION_EDGES = buildEdges();

export const FACTION_CIRCLES = Object.freeze({
  川西官商名门圈: Object.freeze(["锦官城", "青城派", "峨眉派", "丐帮三星分舵", "三星派", "百花门", "欢喜教",
    "waiqianzi", "waidaoshi", "laikebao", "saopeizi"]),
  横断雪域茶马圈: Object.freeze(["打箭炉", "跑马山", "康巴马帮", "康巴武盟", "雪山派", "喇嘛庙", "萨迦世家", "噶举山人", "古象雄苯门",
    "xuebangbang", "dongsigu", "lanjingtong"]),
  鱼定乡土绿林圈: Object.freeze(["鱼定土司府", "鱼定村", "玉泉寨", "黑风寨", "wulagui", "hongsuizi", "shuilaizi"]),
  蜀南毒道地下物流圈: Object.freeze(["唐门", "五仙教", "天龙教", "heizhimu", "fengbeidou"]),
});

export function edgesOf(node) {
  return FACTION_EDGES.filter((e) => e.from === node || e.to === node)
    .map((e) => ({ kind: e.kind, other: e.from === node ? e.to : e.from, outgoing: e.from === node }));
}

// 声誉涟漪：主目标变 delta；ally +delta×0.3；foe -delta×0.5；
// 打弃徒（目标是 outcast 边的暗流端）本宗 +|delta|×0.6；打脏手套，主子暗扣 -|delta|×0.3、世界.威望 +|delta|×0.3。
// 暗流不占声誉槽，只连带势力。单次 |delta| 封顶 RIPPLE_MAX_DELTA，各势力声誉与威望夹在 -100~100。
// tradeLink 不传声誉。返回 { varTree, applied }，applied 是各势力实际变化量（含 "威望"）。
export const RIPPLE_MAX_DELTA = 20;
const REP_MIN = -100;
const REP_MAX = 100;
const clamp = (v) => Math.max(REP_MIN, Math.min(REP_MAX, v));
const roundAway = (v) => Math.sign(v) * Math.round(Math.abs(v));

export function factionRippleDeltas(target, delta) {
  const d = Math.max(-RIPPLE_MAX_DELTA, Math.min(RIPPLE_MAX_DELTA, Number(delta) || 0));
  const out = {};
  if (!d || (!isFactionNode(target) && !isOutlawNode(target))) return out;
  const bump = (key, v) => {
    const r = roundAway(v);
    if (r) out[key] = (out[key] || 0) + r;
  };
  if (isFactionNode(target)) bump(target, d);
  for (const { kind, other, outgoing } of edgesOf(target)) {
    if (kind === "ally" && isFactionNode(other)) bump(other, d * 0.3);
    else if (kind === "foe" && isFactionNode(other)) bump(other, -d * 0.5);
    else if (kind === "outcast" && outgoing && isFactionNode(other)) bump(other, Math.abs(d) * 0.6);
    else if (kind === "dirtyGlove" && !outgoing && isFactionNode(other)) {
      bump(other, -Math.abs(d) * 0.3);
      bump("威望", Math.abs(d) * 0.3);
    }
  }
  return out;
}

export function applyFactionRipple(varTree, target, delta) {
  const world = varTree?.世界 || {};
  const reps = { ...(world.势力声誉 || {}) };
  let prestige = Number(world.威望) || 0;
  const applied = {};
  for (const [key, change] of Object.entries(factionRippleDeltas(target, delta))) {
    if (key === "威望") {
      const next = clamp(prestige + change);
      if (next !== prestige) applied.威望 = next - prestige;
      prestige = next;
      continue;
    }
    const before = Number(reps[key]) || 0;
    const next = clamp(before + change);
    reps[key] = next;
    if (next !== before) applied[key] = next - before;
  }
  if (!Object.keys(applied).length) return { varTree, applied };
  const nextWorld = { ...world, 势力声誉: reps };
  if ("威望" in applied) nextWorld.威望 = prestige;
  return { varTree: { ...(varTree || {}), 世界: nextWorld }, applied };
}

// 暗流断线：varTree.世界.暗流断线 记被端掉的暗流 id。被端掉的本路作乱率降到 CUT_SELF_RATE，
// 靠它供货（tradeLink 暗流 → 暗流）的下游每断一家上游乘 CUT_SUPPLIER_RATE。
export const CUT_SELF_RATE = 0.25;
export const CUT_SUPPLIER_RATE = 0.5;

export const cutOutlawLines = (varTree) => {
  const raw = varTree?.世界?.暗流断线;
  return Array.isArray(raw) ? raw.filter(isOutlawNode) : [];
};

export function cutOutlawLine(varTree, outlawId) {
  if (!isOutlawNode(outlawId) || cutOutlawLines(varTree).includes(outlawId)) return varTree;
  const world = varTree?.世界 || {};
  return { ...(varTree || {}), 世界: { ...world, 暗流断线: [...cutOutlawLines(varTree), outlawId] } };
}

export const suppliersOf = (outlawId) => FACTION_EDGES
  .filter((e) => e.kind === "tradeLink" && e.to === outlawId && isOutlawNode(e.from))
  .map((e) => e.from);

export function outlawUnrestRate(varTree, outlawId) {
  const cut = new Set(cutOutlawLines(varTree));
  if (!cut.size) return 1;
  let rate = cut.has(outlawId) ? CUT_SELF_RATE : 1;
  for (const supplier of suppliersOf(outlawId)) if (cut.has(supplier)) rate *= CUT_SUPPLIER_RATE;
  return rate;
}

// ── 城镇声望（审计补链）：没有坐地势力的城镇（天都镇）也有名声账 ──
// 账本 varTree.世界.城镇声望 { [据点]: -100..100 }，单次限幅 ±10；经 factionShopCoef 回到该城镇店价。
// 有坐地势力的据点（丹霞城→萨迦世家、雅江→青城派……）走势力声誉，不进这里。
export const districtFactionOf = (district) => FACTIONS.find((f) => (f.districts || []).includes(district))?.name || null;
export const isTownNode = (name) => !!name && !!QUCUO_MAP[name] && !isFactionNode(name) && !districtFactionOf(name);
export const townRepOf = (varTree, town) => Number(varTree?.世界?.城镇声望?.[town]) || 0;
export function applyTownRep(varTree, town, delta) {
  if (!isTownNode(town) || !delta) return { varTree, applied: 0 };
  const before = townRepOf(varTree, town);
  const next = Math.max(-100, Math.min(100, before + Math.max(-10, Math.min(10, delta))));
  if (next === before) return { varTree, applied: 0 };
  const world = varTree?.世界 || {};
  return { varTree: { ...(varTree || {}), 世界: { ...world, 城镇声望: { ...(world.城镇声望 || {}), [town]: next } } }, applied: next - before };
}
