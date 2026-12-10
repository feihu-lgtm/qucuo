// 切片 3 主干侧：右栏江湖面「盛事 · N 场」入口 + 中栏盛事界面的懒加载闸。
// 仪程引擎与盛事界面都在地宫插件里（DUNGEON-1 边界），主干只读 varTree.世界.盛事 的场次计数，
// 打开时经门面 dungeonPlugin.loadScreen 懒加载 CeremonyHost；插件禁用时入口与界面都不出现。
import React, { lazy, Suspense, useMemo } from "react";
import { Button } from "../../primitives/index.js";
import { useGameStore } from "../../../store/gameStore.js";
import { openCeremony, useSessionUi } from "../../../store/sessionUiStore.js";
import { isSupportedCeremony } from "../../../store/ceremonyKinds.js";
import { dungeonPlugin } from "../../plugins/dungeonPlugin.js";

const CeremonyHost = dungeonPlugin.loadScreen
  ? lazy(() => dungeonPlugin.loadScreen().then((m) => ({ default: m.CeremonyHost })))
  : null;
const VenueHost = dungeonPlugin.loadScreen
  ? lazy(() => dungeonPlugin.loadScreen().then((m) => ({ default: m.VenueHost })))
  : null;
const OrganizerHost = dungeonPlugin.loadScreen
  ? lazy(() => dungeonPlugin.loadScreen().then((m) => ({ default: m.OrganizerHost })))
  : null;

// 盛事界面能开的场次：与插件 ceremonyConfigOf 共用 isSupportedCeremony（厨艺大赛、跑马会期各有界面，不计）。
function runningCeremonyIds(varTree, roomName) {
  const all = varTree?.世界?.盛事 || {};
  const list = Object.entries(all).filter(([id, cur]) => isSupportedCeremony(id, cur));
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

// C5：跑马会期与厨艺大赛会场的懒加载闸（会场开着才拉插件代码；插件禁用时不出现）
function VenueHostGate({ handlers }) {
  const open = useSessionUi((s) => s.venueOpen);
  if (!open || !VenueHost) return null;
  return <Suspense fallback={null}><VenueHost handlers={handlers} /></Suspense>;
}

// 切片 2：组织者后台的懒加载闸（礼账台 / 会首大帐打开时才拉插件代码）。
function OrganizerHostGate({ handlers }) {
  const open = useSessionUi((s) => s.organizerOpen);
  if (!open || !OrganizerHost) return null;
  return <Suspense fallback={null}><OrganizerHost handlers={handlers} /></Suspense>;
}

export { CeremonyEntry, CeremonyHostGate, OrganizerHostGate, VenueHostGate, runningCeremonyIds };
