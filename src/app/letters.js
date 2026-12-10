// 书信视图的取数入口：界面经这里读通讯录与往来对话，不直接 import domain/rules
// （ratchet 的 ui.rulesImporters 只减不增，见 docs/_archive/建筑接入活世界工单.md 同款做法）。
import { useMemo } from "react";
import { useGameStore } from "../store/gameStore.js";
import { buildContacts, threadOf } from "../domain/rules/letters/threads.js";
import { findNpcObject } from "../domain/rules/npc/npcLookup.js";
import * as importedRegistry from "../domain/rules/cards/importedRegistry.js";
import { INNER_MAP, isInnerExitUnlocked, isInnerRoomReachable, getDistrictAnchor } from "../domain/rules/map/innerMap.js";

const EMPTY = [];

// 通讯录：有过往来的人按最近一封倒排；已认识、能通信的人排在后面（兽类与已身故者不通书信，不列）。
export function useLetterContacts() {
  const varTree = useGameStore((s) => s.varTree);
  const room = useGameStore((s) => s.room);
  return useMemo(() => {
    const known = varTree?.世界?.已认识人物 || EMPTY;
    const state = { room, varTree };
    const beasts = known.filter((name) => findNpcObject(state, name, importedRegistry)?.beast);
    const deathBook = varTree?.世界?.生死 || {};
    const dead = Object.entries(deathBook)
      .filter(([, rec]) => rec && !rec.returnedAt && (rec.status === "dead" || rec.status === "dying" || rec.fakeDead))
      .map(([name]) => name);
    return buildContacts(varTree, { extraNames: known, exclude: [...beasts, ...dead] });
  }, [varTree, room]);
}

export function useLetterThread(name) {
  const letters = useGameStore((s) => (name ? s.varTree?.角色?.[name]?.飞鸽 : null) || EMPTY);
  return useMemo(() => (name ? threadOf({ 角色: { [name]: { 飞鸽: letters } } }, name) : EMPTY), [name, letters]);
}

// 有没有正在路上的去信（等回音）。
export function useLetterInTransit(name) {
  return useGameStore((s) => (s.varTree?.世界?.飞鸽待回 || EMPTY).some((l) => l?.npcName === name));
}

// ── 约会：可选的落脚处与约会单 ──

// 玩家解锁了的内层房间：走过的据点里，不上锁（或锁已解开）、不是别人家里的房间。
// 返回 [{ district, anchor, rooms: [{ name, desc }] }]，当前所在据点排第一。
export function useRendezvousPlaces() {
  const mapData = useGameStore((s) => s.mapData);
  const here = useGameStore((s) => s.room?.name);
  const questProgress = useGameStore((s) => s.questProgress);
  const flags = useGameStore((s) => s.flags);
  const inv = useGameStore((s) => s.inv);
  const char = useGameStore((s) => s.char);
  const varTree = useGameStore((s) => s.varTree);
  return useMemo(() => {
    const ctx = { questProgress, flags, inv, char, varTree };
    const visited = Object.keys(mapData || {}).filter((d) => INNER_MAP[d]?.rooms);
    const ordered = [...visited].sort((a, b) => (a === here ? -1 : b === here ? 1 : 0));
    return ordered.map((district) => {
      const rooms = Object.entries(INNER_MAP[district].rooms)
        .filter(([, r]) => !r.privateHome && (!r.unlockCondition || isInnerExitUnlocked(r.unlockCondition, ctx)))
        // 可达性同款过滤：光房间自身无锁不够，从锚点出发的路也得通（古墟秘藏阁实证）
        .filter(([name]) => isInnerRoomReachable(district, name, ctx))
        .map(([name, r]) => ({ name, desc: String(r.desc || "") }));
      return { district, anchor: getDistrictAnchor(district), rooms };
    }).filter((d) => d.rooms.length);
  }, [mapData, here, questProgress, flags, inv, char, varTree]);
}

export function useRendezvousById() {
  const list = useGameStore((s) => s.varTree?.世界?.约会 || EMPTY);
  return useMemo(() => Object.fromEntries(list.map((r) => [r.id, r])), [list]);
}

export function useRendezvousWith(name) {
  const list = useGameStore((s) => s.varTree?.世界?.约会 || EMPTY);
  return useMemo(() => list.find((r) => !r.shopKey && r.npcName === name && (r.status === "pending" || r.status === "arrived")) || null, [list, name]);
}
