// 书信视图的取数入口：界面经这里读通讯录与往来对话，不直接 import domain/rules
// （ratchet 的 ui.rulesImporters 只减不增，见 docs/建筑接入活世界工单.md 同款做法）。
import { useMemo } from "react";
import { useGameStore } from "../store/gameStore.js";
import { buildContacts, threadOf } from "../domain/rules/letters/threads.js";
import { findNpcObject } from "../domain/rules/npc/npcLookup.js";
import * as importedRegistry from "../domain/rules/cards/importedRegistry.js";

const EMPTY = [];

// 通讯录：有过往来的人按最近一封倒排；已认识、能通信的人排在后面（兽类不通书信，不列）。
export function useLetterContacts() {
  const varTree = useGameStore((s) => s.varTree);
  const room = useGameStore((s) => s.room);
  return useMemo(() => {
    const known = varTree?.世界?.已认识人物 || EMPTY;
    const state = { room, varTree };
    const beasts = known.filter((name) => findNpcObject(state, name, importedRegistry)?.beast);
    return buildContacts(varTree, { extraNames: known, exclude: beasts });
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
