// 起灶外壳的过渡登记（起灶统一 QZ-1.2）：线 2、线 3 的面板还没落地，先把现有能用的东西登记上来，
// 不让玩家开了灶却无事可做。各线落地后在自己的包里用同一个 key 登记替换，这里的对应项随之删掉。
//   主厨：打开这口灶的灶房面板（现有六格灶台，出锅即吃），QZ-2.3 换成主厨面板
//   备餐：现有的驻灶灶台（选菜、锅、味型、预估分、呈给选中的食客），QZ-3.2 换成备餐面板
//   熄火出灶：现有驻灶处理器
import React, { useMemo } from "react";
import { registerStoveMenuItem, registerStovePanel } from "../stoveRegistry.js";
import { KitchenStove } from "../KitchenParts.jsx";
import { useKitchenState, previewServeScore } from "../useKitchenMode.js";
import { kitchenSelection, useKitchenSelection } from "../kitchenSelection.js";

function InterimServePanel({ ctx, onDone }) {
  const view = ctx.view.mode;
  const state = useKitchenState();
  const selection = useKitchenSelection((s) => s);
  const dish = view.menu[selection.dish] || null;
  const preview = useMemo(() => (dish ? previewServeScore(state, {
    techniqueId: dish.techniqueId, cookwareId: selection.cookwareId || view.cookware[0]?.id, flavorId: selection.flavorId, materials: dish.materials,
  }) : null), [state, dish, selection.cookwareId, selection.flavorId, view.cookware]);
  const serve = (payload) => { ctx.handlers.handleKitchenServe?.(payload); onDone(); };
  return (
    <KitchenStove view={view} selection={selection} preview={preview}
      onPick={(patch) => kitchenSelection.getState().set(patch)}
      onServe={serve} onSnack={ctx.handlers.handleSuTangSnack} />
  );
}

export function registerInterimStoveEntries() {
  registerStovePanel("serve", InterimServePanel);
  registerStoveMenuItem({
    key: "cook", label: "主厨", order: 10, hotkey: "C",
    action: (ctx) => ctx.openVenueBuilding(),
    enabledOf: (ctx) => (ctx.view.venueBuilding ? true : "这口灶没有灶房面板"),
  });
  registerStoveMenuItem({
    key: "serve", label: "备餐", order: 40, hotkey: "X", panel: "serve",
    enabledOf: (ctx) => (ctx.view.guests.length ? true : "眼下没有客人在座"),
  });
  registerStoveMenuItem({
    key: "exit", label: "熄火出灶", order: 90,
    action: (ctx) => ctx.handlers.handleKitchenExit?.(),
  });
}
