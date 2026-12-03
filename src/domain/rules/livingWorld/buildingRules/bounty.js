import { QUCUO_MAP } from "../../../data/map/qucuoMap.js";
// WO-26C 赏金榜：动态悬赏从世界事件与马匪编队生成，来由只写事实标签。
// 纯函数只读透镜与编队册——生成在界面与结算两侧同源调用。
const RAIDER_BOUNTY_REWARD = 60;
const RAIDER_BOUNTY_KARMA = 4;
const MAX_DYNAMIC = 2;
const RAID_EVENT = /劫|掠|马匪|袭村|伤民|敲诈/;
// 路遇里算「劫掠伤民」的类目：J 黑风敲诈 / N 势力摩擦 / S 旧债仇怨（按类目判定，不猜正文措辞）
const RAID_ROAD_CATS = new Set(["J", "N", "S"]);

/** 结构化判定劫掠伤民类事件：编队冲突看有无 raider 编队涉入；路遇看类目；兜底才看文本关键词。 */
export function isRaidEvent(ev, registry) {
  if (!ev) return false;
  if (ev.kind === "编队冲突") {
    const roles = [ev.loserSquad, ev.winnerSquad]
      .map((id) => (registry?.roamingSquads || []).find((sq) => sq.id === id)?.role);
    return roles.includes("raider");
  }
  if (ev.kind === "road" || ev.type === "road") {
    return RAID_ROAD_CATS.has(ev.category) || RAID_EVENT.test(ev.summary || "");
  }
  return RAID_EVENT.test(`${ev.text || ""}${ev.summary || ""}`);
}

// 通缉令的张贴范围：编队当前位置的两步以内（沿地图出口邻接）才算「在本据点一带」。
// 黑风寨游骑深入黑风寨时外面不贴；游到大草甸/天都镇一带，打箭炉与鱼定土司的榜才会挂出来。
function nodesWithinHops(district, hops = 2) {
  const adj = new Map();
  for (const [name, node] of Object.entries(QUCUO_MAP)) {
    if (!node?.exits) continue;
    for (const to of Object.values(node.exits)) {
      if (!adj.has(name)) adj.set(name, new Set());
      if (!adj.has(to)) adj.set(to, new Set());
      adj.get(name).add(to);
      adj.get(to).add(name);
    }
  }
  let frontier = new Set([district]);
  const seen = new Set([district]);
  for (let i = 0; i < hops; i++) {
    const next = new Set();
    for (const n of frontier) {
      for (const m of adj.get(n) || []) {
        if (!seen.has(m)) { seen.add(m); next.add(m); }
      }
    }
    frontier = next;
  }
  return seen;
}

/**
 * 从透镜事件与离线编队生成动态悬赏（至多 2 条）。
 * @param lens 本地透镜（events 为事件录原对象）
 * @param squadBook varTree.世界.编队册（id -> { node, squad 或展开字段 }）
 * @param registry 活世界注册表（取编队静态档案：name/role/faction/route）
 */
export function dynamicBounties(lens, squadBook = {}, registry) {
  const out = [];
  const seen = new Set();
  // 1) 途经或正停本据点的马匪编队 → 缉拿悬赏
  const district = lens?.district;
  for (const squad of registry?.roamingSquads || []) {
    if (out.length >= MAX_DYNAMIC) break;
    if (squad.role !== "raider") continue;
    const entry = squadBook?.[squad.id];
    if (!entry) continue; // 未挂牌的编队不出悬赏
    const near = nodesWithinHops(district).has(entry.node);
    if (!near) continue;
    out.push({
      id: `dynb_${squad.id}`,
      title: `缉拿${squad.name}`,
      desc: `${squad.name}一带流窜劫掠，官府张榜缉拿。`,
      reward: RAIDER_BOUNTY_REWARD,
      karmaBonus: RAIDER_BOUNTY_KARMA,
      origin: `来由：${squad.name}在${entry.node}一带出没`,
      squadId: squad.id,
      faction: squad.faction,
    });
    seen.add(squad.id);
  }
  // 2) 已传到本地的劫掠伤民类事件 → 查案悬赏（不占编队名额，总数仍封顶 2）
  for (const ev of lens?.events || []) {
    if (out.length >= MAX_DYNAMIC) break;
    if (!isRaidEvent(ev, registry)) continue;
    if (out.some((b) => b.eventId === ev.id)) continue;
    out.push({
      id: `dynb_ev_${ev.id}`,
      title: `追查${ev.district || "邻地"}劫案`,
      desc: "日前有劫掠伤民之事传到本地，官府悬赏追查匪踪。",
      reward: 40,
      karmaBonus: 3,
      origin: `来由：${ev.text || ev.summary || ev.kind || "劫掠传闻"}`,
      eventId: ev.id,
    });
  }
  return out.slice(0, MAX_DYNAMIC);
}

/** 编队悬赏是否可领：编队从编队册上消失（被剿灭/打散）即为功成。 */
export function raiderBountyClaimable(bounty, squadBook = {}) {
  if (!bounty?.squadId) return false;
  return !squadBook?.[bounty.squadId];
}
