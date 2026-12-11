// 「此刻在身边」的统一口径（纯函数）：本房间（按内层房过滤）的本地人 + 随行队友 + 留守在此房的队友。
// 左栏「此地」、人物页送礼、书信页都认这一份——同一个房间里的人当面送礼、当面说话，不走飞鸽寄信
// （小狐狸实测：随行的元朵朵就在身旁，人物页却只给「寄礼·随信寄去」）。
import { isNpcVisibleInInnerRoom } from "../map/innerMap.js";
import { activeCompanionKey, companionNpcEntry, stationedNpcsFor, unlockedCompanions } from "./companion.js";

// 随行队友（已解锁且没留守）折成 room.npcs 条目形状。随行队友形影不离，坐标恒等于玩家坐标，
// 不会写进任何房间的 room.npcs；只看 room.npcs 会把他们当成「不在此地」。
export function partyNpcs(companionState) {
  const activeKey = activeCompanionKey(companionState);
  return unlockedCompanions(companionState)
    .filter((slot) => !companionState[slot.key]?.stationed)
    .map((slot) => companionNpcEntry(companionState, slot.key, { party: true, active: slot.key === activeKey }));
}

export function stationedHereNpcs(companionState, { room, innerRoomName }) {
  return stationedNpcsFor(companionState, {
    district: room?.name, roomId: innerRoomName || room?.name, roomName: innerRoomName || room?.name,
  });
}

/** 此刻在身边的人（本地人 + 随行 + 留守在此）；队友同名挂在 room.npcs 里的以队友条目为准。 */
export function presentPeople({ room, innerRoomName, companionState } = {}) {
  if (!room) return [];
  const party = partyNpcs(companionState);
  const stationedHere = stationedHereNpcs(companionState, { room, innerRoomName });
  const companionNames = new Set([...party, ...stationedHere].map((n) => n.name));
  const local = (room.npcs || [])
    .filter((n) => n?.name && !companionNames.has(n.name))
    .filter((n) => isNpcVisibleInInnerRoom(room.name, innerRoomName, n));
  return [...local, ...party, ...stationedHere];
}

const namesOf = (n) => [n?.name, n?.displayName, n?.humanName].filter(Boolean);
/** 这个人此刻是不是就在身边（认名字、化名）。 */
export function isPresentPerson(state, name) {
  if (!name) return false;
  return presentPeople(state).some((n) => namesOf(n).includes(name));
}
export function findPresentPerson(state, name) {
  if (!name) return null;
  return presentPeople(state).find((n) => namesOf(n).includes(name)) || null;
}
