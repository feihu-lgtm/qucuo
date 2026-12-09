import { SECLUDED_SPOTS, SECLUDED_UNLOCK } from "../../data/map/secludedSpots.js";

// 私密浪漫胜景（K6）：建图时按真实房间现找衔接点——首选 attach 里写的房，再按房名顺序找一间公开、
// 不上锁的房，取它第一个空着的东南西北方向、且那一格坐标没被占的位置挂上去，两边互通出口。
// 不改内容包里的原对象，只拼出带胜景的一份，由装载入口重新登记进注册表。
const SECLUDED_DIRS = [["n", 0, -1, "s"], ["e", 1, 0, "w"], ["s", 0, 1, "n"], ["w", -1, 0, "e"]];
export function attachSecludedSpots(map) {
  const out = { ...map };
  for (const spot of SECLUDED_SPOTS) {
    const district = out[spot.district];
    if (!district?.rooms || district.rooms[spot.room]) continue;
    const rooms = { ...district.rooms };
    const taken = new Set(Object.values(rooms).filter((r) => Number.isInteger(r?.x)).map((r) => `${r.x},${r.y}`));
    const open = (name) => rooms[name] && !rooms[name].unlockCondition && !rooms[name].privateHome && !rooms[name].secludedRomantic && Number.isInteger(rooms[name].x);
    // 别人的居所、卧房不当胜景入口：先挑公开的去处，实在没有空位才退而求其次
    const homey = (name) => /居所|家|宅|卧|闺|寝/.test(name);
    const rest = Object.keys(rooms).filter(open).sort();
    // 再按景致挑：名字带山水园林字样的去处排前（后山、溪、江、湖、林、泉、坡、亭、台、园、河、渡、谷）
    const scenic = (name) => /后山|溪|江|湖|林|泉|坡|亭|台|园|河|渡|谷|小径|长堤|崖/.test(name);
    const rank = (n) => (homey(n) ? 2 : scenic(n) ? 0 : 1);
    const order = [...(spot.attach || []).filter(open), ...[...rest].sort((a, b) => rank(a) - rank(b) || a.localeCompare(b))];
    let placed = null;
    for (const name of order) {
      const r = rooms[name];
      const hit = SECLUDED_DIRS.find(([dir, dx, dy]) => !r.exits?.[dir] && !taken.has(`${r.x + dx},${r.y + dy}`));
      if (hit) { placed = { name, hit }; break; }
    }
    if (!placed) continue;
    const [dir, dx, dy, back] = placed.hit;
    const anchor = rooms[placed.name];
    rooms[placed.name] = { ...anchor, exits: { ...(anchor.exits || {}), [dir]: spot.room } };
    rooms[spot.room] = {
      x: anchor.x + dx, y: anchor.y + dy, desc: spot.desc, exits: { [back]: placed.name },
      secludedRomantic: true, scenicTags: [...spot.scenicTags], ambientSeed: spot.ambientSeed, unlockCondition: { ...SECLUDED_UNLOCK },
    };
    out[spot.district] = { ...district, rooms };
  }
  return out;
}
