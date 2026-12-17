// 图鉴总账 · 地点目录：「每个地方的谁」。
// 据点按舆图登记顺序排；每个据点下列出有人驻着的屋子（屋里是谁），没落到具体屋子的归「据点各处」。
// 不在任何据点的人（同行伙伴、江湖游侠、曲措众生…）各成一组，排在据点之后。
// 只读 people.js 的归属字段，不另算规则。
import { QUCUO_MAP } from "../map/qucuoMap.js";
import { getCodexPeople } from "./people.js";

export const CODEX_PLACE_ALL = "全部";
// 据点里没落到具体屋子的人
export const CODEX_ROOM_LOOSE = "据点各处";

const byName = (a, b) => a.localeCompare(b, "zh-CN");

let cachedTree = null;

/**
 * 地点目录：
 * {
 *   districts: [{ name, count, rooms: [{ name, people: [人名] }] }],   // 据点，舆图顺序
 *   groups:    [{ name, people: [人名] }],                              // 非据点分组
 * }
 */
export function getCodexPlaceTree() {
  if (cachedTree) return cachedTree;
  const districtRooms = new Map(Object.keys(QUCUO_MAP).map((d) => [d, new Map()]));
  const groups = new Map();
  for (const person of getCodexPeople()) {
    if (person.district && districtRooms.has(person.district)) {
      const rooms = districtRooms.get(person.district);
      const room = person.room || CODEX_ROOM_LOOSE;
      if (!rooms.has(room)) rooms.set(room, []);
      rooms.get(room).push(person.name);
    } else {
      if (!groups.has(person.region)) groups.set(person.region, []);
      groups.get(person.region).push(person.name);
    }
  }
  const districts = [];
  for (const [name, rooms] of districtRooms) {
    if (rooms.size === 0) continue;
    const list = [...rooms.entries()]
      .map(([room, people]) => ({ name: room, people: people.sort(byName) }))
      .sort((a, b) => (a.name === CODEX_ROOM_LOOSE) - (b.name === CODEX_ROOM_LOOSE) || byName(a.name, b.name));
    districts.push({ name, count: list.reduce((n, r) => n + r.people.length, 0), rooms: list });
  }
  const order = (g) => (g === "同行伙伴" ? 0 : g === "曲措众生" ? 2 : 1);
  const groupList = [...groups.entries()]
    .map(([name, people]) => ({ name, people: people.sort(byName) }))
    .sort((a, b) => order(a.name) - order(b.name) || b.people.length - a.people.length);
  cachedTree = { districts, groups: groupList };
  return cachedTree;
}

/**
 * 选中的地点里有谁。place 是据点名或分组名（CODEX_PLACE_ALL 为全部），room 只在据点下有意义。
 * 返回人名集合；全部时返回 null（不筛）。
 */
export function peopleAtPlace(place, room = null) {
  if (!place || place === CODEX_PLACE_ALL) return null;
  const tree = getCodexPlaceTree();
  const district = tree.districts.find((d) => d.name === place);
  if (district) {
    const rooms = room ? district.rooms.filter((r) => r.name === room) : district.rooms;
    return new Set(rooms.flatMap((r) => r.people));
  }
  const group = tree.groups.find((g) => g.name === place);
  return new Set(group ? group.people : []);
}
