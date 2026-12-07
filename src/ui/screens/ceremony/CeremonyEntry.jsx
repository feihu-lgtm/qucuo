// 切片 3 主干侧：右栏江湖面「盛事 · N 场」入口 + 中栏盛事界面的懒加载闸。
// 仪程引擎与盛事界面都在地宫插件里（DUNGEON-1 边界），主干只读 varTree.世界.盛事 的场次计数，
// 打开时经门面 dungeonPlugin.loadScreen 懒加载 CeremonyHost；插件禁用时入口与界面都不出现。
import React, { lazy, Suspense, useMemo } from "react";
import { Button } from "../../primitives/index.js";
import { useGameStore } from "../../../store/gameStore.js";
import { openCeremony, useSessionUi } from "../../../store/sessionUiStore.js";
import { dungeonPlugin } from "../../plugins/dungeonPlugin.js";

const CeremonyHost = dungeonPlugin.loadScreen
  ? lazy(() => dungeonPlugin.loadScreen().then((m) => ({ default: m.CeremonyHost })))
  : null;

// 正在办的仪程类盛事（ceremony 引擎状态 kind=ceremony；跑马会期另有 kind，归会期界面）。
function runningCeremonyIds(varTree, roomName) {
  const all = varTree?.世界?.盛事 || {};
  const list = Object.entries(all).filter(([, cur]) => cur?.kind === "ceremony" && cur?.status === "running");
  const local = list.find(([, cur]) => cur?.cast?.district === roomName);
  return { count: list.length, first: (local || list[0])?.[0] || null, local: Boolean(local) };
}

function CeremonyEntry() {
  const varTree = useGameStore((s) => s.varTree);
  const room = useGameStore((s) => s.room);
  const { count, first, local } = useMemo(() => runningCeremonyIds(varTree, room?.name), [varTree, room]);
  if (!CeremonyHost || !count) return null;
  return (
    <Button variant="chrome" type="button" className="ceremony-entry" onClick={() => openCeremony(first)}>
      盛事 · {count} 场{local ? "（本地有一场）" : ""}
    </Button>
  );
}

function CeremonyHostGate({ handlers }) {
  const openId = useSessionUi((s) => s.ceremonyOpenId);
  if (!openId || !CeremonyHost) return null;
  return <Suspense fallback={null}><CeremonyHost handlers={handlers} /></Suspense>;
}

export { CeremonyEntry, CeremonyHostGate, runningCeremonyIds };
