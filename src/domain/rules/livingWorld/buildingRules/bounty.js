// WO-26C 赏金榜：动态悬赏从世界事件与马匪编队生成，来由只写事实标签。
// 纯函数只读透镜与编队册——生成在界面与结算两侧同源调用。
const RAIDER_BOUNTY_REWARD = 60;
const RAIDER_BOUNTY_KARMA = 4;
const MAX_DYNAMIC = 2;
const RAID_EVENT = /劫|掠|马匪|袭村|伤民/;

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
    const near = entry.node === district || (squad.route || []).includes(district);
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
    const text = `${ev.kind || ""}${ev.text || ""}`;
    if (!RAID_EVENT.test(text)) continue;
    if (out.some((b) => b.eventId === ev.id)) continue;
    out.push({
      id: `dynb_ev_${ev.id}`,
      title: `追查${ev.district || "邻地"}劫案`,
      desc: "日前有劫掠伤民之事传到本地，官府悬赏追查匪踪。",
      reward: 40,
      karmaBonus: 3,
      origin: `来由：${ev.text || ev.kind || "劫掠传闻"}`,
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
