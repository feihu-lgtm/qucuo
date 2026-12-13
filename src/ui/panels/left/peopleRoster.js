import { isNpcVisibleInInnerRoom } from "../../../domain/rules/map/innerMap.js";
import { partyNpcs, stationedHereNpcs } from "../../../domain/rules/companion/presentPeople.js";

// 左栏「此地」「不在此地」两段名单的划分（纯函数）。
// present = 本房间（按内层房间过滤）的本地人 + 随行队友 + 留守在此房的队友；
// absent  = 曾遇人物里既不在此据点、也不随行/留守在此的人（留守在别处的队友自然落这里）。
export function partitionPeople({ room, innerRoomName, companionState, everSeen = [] }) {
  // 在场口径与人物页送礼、书信页同源（domain/rules/companion/presentPeople.js）
  const party = partyNpcs(companionState);
  const stationedHere = stationedHereNpcs(companionState, { room, innerRoomName });
  const companionNames = new Set([...party, ...stationedHere].map(n => n.name));
  // 队友若同名挂在 room.npcs 里（导入前的本地 NPC 条目），以队友条目为准，避免重复一行。
  const localAll = (room.npcs || []).filter(n => !companionNames.has(n.name));
  const local = localAll.filter(n => isNpcVisibleInInnerRoom(room.name, innerRoomName, n));
  // D6：同据点但不在当前内层房间的本地人单独成组——他们在本据点别处，
  // 不算在场、也不算"不在此地"（人没离开据点，走过去就能见到）。
  const nearby = localAll.filter(n => !isNpcVisibleInInnerRoom(room.name, innerRoomName, n));
  const present = [...local, ...party, ...stationedHere];
  const roomNames = new Set([...(room.npcs || []).map(n => n.name), ...companionNames]);
  const absent = everSeen.filter(name => !roomNames.has(name));
  // following：随行队友与随从（铁伯这类），左栏在「此地」与「在附近」之间单列一栏；present 口径不变
  return { present, nearby, absent, following: party };
}
