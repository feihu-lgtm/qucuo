// 切片 3 主干侧：中栏盛事界面的懒加载闸。
// 仪程引擎与盛事界面都在地宫插件里（DUNGEON-1 边界），
// 打开时经门面 dungeonPlugin.loadScreen 懒加载 CeremonyHost；插件禁用时入口与界面都不出现。
import React, { lazy, Suspense } from "react";
import { useSessionUi } from "../../../store/sessionUiStore.js";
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

// 江湖面原有一枚「盛事 · N 场」按钮，列全图在办的盛事、一点就远程接管两栏：既让玩家全知（没听说过的也列），
// 又像把人「传」进会场。已撤掉——盛事只从「此地可入」与行程进，且须人站在会场门前（小狐狸实测反馈）。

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

export { CeremonyHostGate, OrganizerHostGate, VenueHostGate };
