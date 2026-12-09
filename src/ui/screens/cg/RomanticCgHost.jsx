// K7：专属 CG 的挂载闸与画廊入口。播什么只看定情记录（varTree.世界.定情[npcId].cgId，W5 写入），
// 有对应典藏剧本才出入口；回看不改存档。
import React from "react";
import { useGameStore } from "../../../store/gameStore.js";
import { closeCg, openCg, useSessionUi } from "../../../store/sessionUiStore.js";
import RomanticCgPlayer, { cgScriptOf } from "./RomanticCgPlayer.jsx";

/** 已解锁、且有剧本可播的专属 CG：[{ npcId, cgId, label }] */
export function unlockedCgs(varTree) {
  return Object.entries(varTree?.世界?.定情 || {})
    .filter(([, r]) => r?.cgId && cgScriptOf(r.cgId))
    .map(([npcId, r]) => ({ npcId, cgId: r.cgId, label: r.label || "专属 CG" }));
}

export function RomanticCgHost() {
  const open = useSessionUi((s) => s.cgOpen);
  const varTree = useGameStore((s) => s.varTree);
  if (!open?.cgId) return null;
  const record = varTree?.世界?.定情?.[open.npcId] || {};
  return <RomanticCgPlayer cgId={open.cgId} record={record} hoard={varTree?.世界?.朵朵私藏 || []} onClose={closeCg} />;
}

export function CgGalleryEntry() {
  const varTree = useGameStore((s) => s.varTree);
  const list = unlockedCgs(varTree);
  if (!list.length) return null;
  return (
    <div className="cg-gallery" role="group" aria-label="画廊·回忆">
      <span className="cg-gallery-label">画廊·回忆</span>
      {list.map((c) => <button type="button" key={`${c.npcId}-${c.cgId}`} className="cg-gallery-btn" onClick={() => openCg(c.cgId, c.npcId)}>{c.label}</button>)}
    </div>
  );
}
