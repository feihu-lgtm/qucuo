// 书信视图的取数入口：界面经这里读通讯录与往来对话，不直接 import domain/rules
// （ratchet 的 ui.rulesImporters 只减不增，见 docs/_archive/建筑接入活世界工单.md 同款做法）。
import { useMemo } from "react";
import { useGameStore } from "../store/gameStore.js";
import { buildContacts, threadOf } from "../domain/rules/letters/threads.js";
import { findNpcObject } from "../domain/rules/npc/npcLookup.js";
import * as importedRegistry from "../domain/rules/cards/importedRegistry.js";
import { INNER_MAP, isInnerExitUnlocked, isInnerRoomReachable, getDistrictAnchor } from "../domain/rules/map/innerMap.js";
import { isDistrictOpen, ticksToShichen, travelTicks } from "../domain/rules/map/travelDistance.js";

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

// 选址菜单（约见、派人留守共用）：全图已开启的据点都列，不限走过没走过；每个据点只列
// 不上锁（或锁已解开）、从锚点走得到、不是别人家里的房间。每处都标从玩家此刻所在走过去要几个时辰。
// 返回 [{ district, anchor, ticks, distance, here, rooms: [{ name, desc, ticks, distance }] }]（here：玩家正在这个据点里）：
// 当前所在据点排第一，其余按远近；算不出路程（此路未通）的据点不列。
export function usePlacePickerPlaces() {
  const here = useGameStore((s) => s.room?.name);
  const hereInner = useGameStore((s) => s.innerRoomName);
  const questProgress = useGameStore((s) => s.questProgress);
  const flags = useGameStore((s) => s.flags);
  const inv = useGameStore((s) => s.inv);
  const char = useGameStore((s) => s.char);
  const varTree = useGameStore((s) => s.varTree);
  return useMemo(() => {
    const ctx = { questProgress, flags, inv, char, varTree };
    const from = { district: here, inner: hereInner || null };
    const list = Object.keys(INNER_MAP)
      .filter((district) => INNER_MAP[district]?.rooms && isDistrictOpen(district, ctx))
      .map((district) => {
        const anchor = getDistrictAnchor(district);
        const ticks = travelTicks(from, { district, inner: anchor }, ctx);
        const rooms = Object.entries(INNER_MAP[district].rooms)
          .filter(([, r]) => !r.privateHome && (!r.unlockCondition || isInnerExitUnlocked(r.unlockCondition, ctx)))
          // 可达性同款过滤：光房间自身无锁不够，从锚点出发的路也得通（古墟秘藏阁实证）
          .filter(([name]) => isInnerRoomReachable(district, name, ctx))
          .map(([name, r]) => {
            const t = travelTicks(from, { district, inner: name }, ctx);
            return { name, desc: String(r.desc || ""), ticks: t, distance: ticksToShichen(t) };
          });
        return { district, anchor, ticks, distance: ticksToShichen(ticks), here: district === here, rooms };
      })
      .filter((d) => d.rooms.length && d.ticks != null);
    return list.sort((a, b) => (a.district === here ? -1 : b.district === here ? 1 : a.ticks - b.ticks));
  }, [here, hereInner, questProgress, flags, inv, char, varTree]);
}

// 约见用同一份选址清单（旧名保留给书信页与测试）。
export const useRendezvousPlaces = usePlacePickerPlaces;

export function useRendezvousById() {
  const list = useGameStore((s) => s.varTree?.世界?.约会 || EMPTY);
  return useMemo(() => Object.fromEntries(list.map((r) => [r.id, r])), [list]);
}

export function useRendezvousWith(name) {
  const list = useGameStore((s) => s.varTree?.世界?.约会 || EMPTY);
  return useMemo(() => list.find((r) => !r.shopKey && r.npcName === name && (r.status === "pending" || r.status === "arrived")) || null, [list, name]);
}
