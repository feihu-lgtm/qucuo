// 图鉴总账 · 地点目录：「每个地方的谁」。
// 据点按舆图登记顺序排；每个据点下列出有人驻着的屋子（屋里是谁），没落到具体屋子的归「据点各处」。
// 不在任何据点的人（同行伙伴、江湖游侠、曲措众生…）各成一组，排在据点之后。
// 只读 people.js 的归属字段，不另算规则。
import { QUCUO_MAP } from "../map/qucuoMap.js";
import { getCodexPeople } from "./people.js";

// 据点里没落到具体屋子的人
export const CODEX_ROOM_LOOSE = "据点各处";
// 不在据点的人（同行伙伴、江湖游侠、曲措众生…）合成一个「据点」，各组当它的屋子
export const CODEX_ROAMING = "江湖行走";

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
 * 图鉴选人用的地点卡（与约见、留守同一个选址浏览）：
 * [{ district, note: "24 人", rooms: [{ name, note: "3 人", desc: "屋里是谁" }] }]，据点按舆图顺序，「江湖行走」在最后。
 */
export function getCodexPlaceCards() {
  const tree = getCodexPlaceTree();
  const roomCard = (r) => ({ name: r.name, note: `${r.people.length} 人`, desc: r.people.join("、") });
  const cards = tree.districts.map((d) => ({ district: d.name, note: `${d.count} 人`, rooms: d.rooms.map(roomCard) }));
  if (tree.groups.length) {
    const count = tree.groups.reduce((n, g) => n + g.people.length, 0);
    cards.push({ district: CODEX_ROAMING, note: `${count} 人`, rooms: tree.groups.map(roomCard) });
  }
  return cards;
}

/**
 * 选中的地点里有谁。place 是据点名（或「江湖行走」），room 是其中的屋子（或分组），null 为整个据点。
 * 返回人名集合；没选地点时返回 null（不筛）。
 */
export function peopleAtPlace(place, room = null) {
  if (!place) return null;
  const tree = getCodexPlaceTree();
  if (place === CODEX_ROAMING) {
    const groups = room ? tree.groups.filter((g) => g.name === room) : tree.groups;
    return new Set(groups.flatMap((g) => g.people));
  }
  const district = tree.districts.find((d) => d.name === place);
  if (district) {
    const rooms = room ? district.rooms.filter((r) => r.name === room) : district.rooms;
    return new Set(rooms.flatMap((r) => r.people));
  }
  const group = tree.groups.find((g) => g.name === place);
  return new Set(group ? group.people : []);
}
