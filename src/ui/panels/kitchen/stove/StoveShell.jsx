// 起灶外壳（起灶统一 QZ-1.2）：人在灶前时，三栏照西蜀豆花庄的四栏重排——
//   左栏「灶房 | 天地」：灶房、客人、菜库、家什、手艺；
//   中栏：顶条沿用驻灶条；正文与苏唐栏并排（苏唐在队时）；面板从中栏顶部下拉，盖住正文、不盖左右栏；
//   右栏「灶务 | 侠客」：登记表里的菜单项（单键快捷）与苏唐卡；
//   手机：菜单前四项放到正文下方的行动条。
// 外壳不认识任何一条线的面板，只读 stoveRegistry 的三张表；人一离开灶前，三栏全部还原。
import React, { useEffect, useMemo, useState } from "react";
import { setActiveBuilding } from "../../../../store/sessionUiStore.js";
import { uiStore } from "../../../../store/uiStore.js";
import { useGameStore } from "../../../../store/gameStore.js";
import { stoveSessionView } from "../../../../store/kitchen/stoveSessionView.js";
import { stoveShellView } from "../../../../store/kitchen/stoveShellView.js";
import { stoveAsides, stoveMenuItems } from "../stoveRegistry.js";
import { ColumnSwitch, KitchenCenterBar } from "../KitchenColumns.jsx";
import { KitchenGuests } from "../KitchenParts.jsx";
import { useKitchenState } from "../useKitchenMode.js";
import { kitchenSelection, useKitchenSelection } from "../kitchenSelection.js";
import { closeStovePanel, openStovePanel, stoveUi, useStoveUi } from "./stoveUi.js";
import { StoveDropdown, StoveLedger, StoveMenu, StoveMobileBar, SuTangCard, SuTangLog, SUTANG_CHANNEL, runMenuItem } from "./StoveParts.jsx";
import "../kitchenMode.css";
import "./stoveShell.css";

// 起灶登记自动发现（import.meta.glob，构建期内联）：后续新增面板不必再改本文件。
//   发现范围：同目录的 *Entries.jsx（过渡登记），与 kitchen/ 及其子目录下的 *Panel.jsx（不含测试）；
//   登记函数：模块里以 register 开头、首字母大写续接的零参导出（如 registerServePanel、registerCookStoveEntries）。
//   调用顺序：过渡登记 interimEntries 永远最先（各线落地后用同一个 key 登记替换过渡项），其余按路径、再按导出名排序。
const STOVE_MODULES = import.meta.glob(
  ["./*Entries.jsx", "../*Panel.jsx", "../*/*Panel.jsx", "!../**/*.test.jsx"],
  { eager: true },
);

const INTERIM_RE = /\/interimEntries\.jsx$/;
const REGISTRAR_RE = /^register[A-Z]\w*$/;

/** 把发现到的模块表排成确定顺序的登记函数列表（纯函数，单测直接喂假模块表） */
export function collectStoveRegistrars(modules) {
  const rank = (path) => (INTERIM_RE.test(path) ? 0 : 1);
  const paths = Object.keys(modules || {}).sort((a, b) => rank(a) - rank(b) || (a < b ? -1 : a > b ? 1 : 0));
  return paths.flatMap((path) => Object.keys(modules[path] || {})
    .filter((name) => REGISTRAR_RE.test(name) && typeof modules[path][name] === "function")
    .sort()
    .map((name) => {
      const register = modules[path][name];
      if (register.length > 0) throw new Error(`起灶登记函数 ${path} · ${name} 须为零参`);
      return Object.freeze({ path, name, register });
    }));
}

export const STOVE_REGISTRARS = Object.freeze(collectStoveRegistrars(STOVE_MODULES));
for (const entry of STOVE_REGISTRARS) entry.register();

function useStoveShellView() {
  const state = useKitchenState();
  return useMemo(() => stoveShellView(state), [state]);
}

function useMenuCtx(ctx, view) {
  const handlers = ctx?.handlers;
  return useMemo(() => ({
    handlers: handlers || {},
    view,
    openPanel: openStovePanel,
    openVenueBuilding: () => { if (view.venueBuilding) { closeStovePanel(); setActiveBuilding(view.venueBuilding); } },
  }), [handlers, view]);
}

const isTypingTarget = (t) => {
  const tag = (t?.tagName || "").toLowerCase();
  return tag === "input" || tag === "textarea" || tag === "select" || Boolean(t?.isContentEditable);
};

/** 单键快捷：输入框里打字、按着修饰键、有浮层时都不响应；Esc 收起下拉 */
export function stoveKeyHandler(items, ctx) {
  return (e) => {
    if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || isTypingTarget(e.target)) return;
    if (uiStore.getState().overlays.length > 0) return;
    if (e.key === "Escape") {
      if (stoveUi.getState().openSlot) { closeStovePanel(); e.preventDefault(); }
      return;
    }
    const key = typeof e.key === "string" && e.key.length === 1 ? e.key.toUpperCase() : "";
    const item = key && items.find((i) => i.hotkey === key);
    if (item && runMenuItem(item, ctx)) e.preventDefault();
  };
}

function StoveLeft({ ctx, children }) {
  const view = useStoveShellView();
  const [face, setFace] = useState(0);
  const guest = useKitchenSelection((s) => s.guest);
  return (
    <>
      <ColumnSwitch labels={["灶房", "天地"]} value={face} onChange={setFace} />
      {face === 0
        ? (
          <div className="km-scroll">
            <StoveLedger view={view} guests={(
              <KitchenGuests view={view.mode} selected={guest}
                onSelect={(name) => kitchenSelection.getState().set({ guest: name })} onDraft={ctx?.handlers?.handleKitchenDraft} />
            )} />
          </div>
        )
        : children}
    </>
  );
}

function StoveRight({ ctx, children }) {
  const view = useStoveShellView();
  const [face, setFace] = useState(0);
  const menuCtx = useMenuCtx(ctx, view);
  const items = stoveMenuItems();
  const openSlot = useStoveUi((s) => s.openSlot);
  useEffect(() => {
    const onKey = stoveKeyHandler(items, menuCtx);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [items, menuCtx]);
  return (
    <>
      <ColumnSwitch labels={["灶务", "侠客"]} value={face} onChange={setFace} />
      {face === 0
        ? (
          <div className="km-scroll">
            <StoveMenu items={items} ctx={menuCtx} openSlot={openSlot} />
            <SuTangCard su={view.suTang} />
            {stoveAsides().map(({ key, Component }) => <Component key={key} ctx={menuCtx} />)}
          </div>
        )
        : children}
    </>
  );
}

function StoveOverlay({ ctx }) {
  const view = useStoveShellView();
  return <StoveDropdown ctx={useMenuCtx(ctx, view)} />;
}

function StoveMobile({ ctx }) {
  const view = useStoveShellView();
  return <StoveMobileBar items={stoveMenuItems()} ctx={useMenuCtx(ctx, view)} />;
}

// 苏唐栏只在苏唐在队时摆出来；不在队时正文独占中栏，苏唐频道的日志照常留在正文里
function useStoveActive() {
  return useGameStore((s) => stoveSessionView(s).atStove);
}

function useSuTangSideBySide() {
  const atStove = useStoveActive();
  const suTang = useGameStore((s) => s?.companionState?.suTang);
  return atStove && Boolean(suTang?.unlocked && suTang?.data && !suTang?.stationed);
}

export const stoveTakeover = Object.freeze({
  id: "stove",
  useActive: useStoveActive,
  Left: StoveLeft,
  Right: StoveRight,
  CenterBar: ({ ctx }) => <KitchenCenterBar handlers={ctx?.handlers} />,
  CenterOverlay: StoveOverlay,
  MobileBar: StoveMobile,
});

// 苏唐栏是另一个模式位：它的激活条件比外壳多一条「苏唐在队」，单独登记，免得外壳每次都要判断
export const stoveSuTangAside = Object.freeze({
  id: "stove-sutang",
  useActive: useSuTangSideBySide,
  FeedAside: SuTangLog,
  feedChannel: SUTANG_CHANNEL,
});
