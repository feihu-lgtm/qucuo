// 跑马会期与三城厨艺大赛的会场宿主（C5 / K3 后半）：主干经门面懒加载的 VenueHost。
// 打开即把左右栏交给副本外壳（mode "venue"），中栏只留一条所在与会期条；退出即暂离，会期与赛程照走。
import React, { useEffect, useMemo, useRef } from "react";
import { useGameStore } from "../../../../../store/gameStore.js";
import { closeVenue, useSessionUi } from "../../../../../store/sessionUiStore.js";
import { closeDungeonShell, openDungeonShell } from "../../shell/shellStore.js";
import { cookoffShellViewOf, paomaShellViewOf } from "../../shell/venueShellView.js";
import "../ceremony/ceremony.css";

export function VenueScreen({ handlers = {} }) {
  const open = useSessionUi((s) => s.venueOpen);
  const time = useGameStore((s) => s.time);
  const room = useGameStore((s) => s.room);
  const varTree = useGameStore((s) => s.varTree);
  const paomaFestival = useGameStore((s) => s.paomaFestival);
  const view = useMemo(() => {
    if (!open) return null;
    const state = { time, room, varTree, paomaFestival };
    return open.kind === "paoma" ? paomaShellViewOf(state) : open.kind === "cookoff" ? cookoffShellViewOf(state, open.id) : null;
  }, [open, time, room, varTree, paomaFestival]);
  const handlersRef = useRef(handlers);
  handlersRef.current = handlers;
  const live = Boolean(open && view);
  useEffect(() => {
    if (!live) return undefined;
    const relay = new Proxy({}, { get: (_, key) => handlersRef.current?.[key] });
    const owner = openDungeonShell({ mode: "venue", venueKind: open.kind, ceremonyId: open.id || view.meta.id, building: { id: view.meta.id, name: view.meta.name }, actions: { handlers: relay, onPause: () => closeVenue() } });
    return () => closeDungeonShell(owner);
  }, [live, open?.kind, open?.id]);
  if (!open) return null;
  if (!live) {
    return (
      <div className="cm-centerbar" data-part="venue-gone">
        <span className="cm-dim">{open.kind === "paoma" ? "本届跑马会期已经散了。" : "这场厨艺大赛已经散了。"}</span>
        <button type="button" className="cm-btn" onClick={() => closeVenue()}>回江湖</button>
      </div>
    );
  }
  return (
    <div className="cm-centerbar" data-part="venue-bar">
      <span className="cm-centerbar-line">{view.meta.name} · 「{view.events.title}」{view.events.sub} · {view.atVenue ? "人在会场" : `人在别处，${view.meta.district}的会期照走`}</span>
    </div>
  );
}
