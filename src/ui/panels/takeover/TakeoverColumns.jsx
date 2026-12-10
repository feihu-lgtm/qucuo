// 通用三栏接管槽（起灶统一 QZ-1.1）：副本、起灶等模式都登记在 takeoverModes.js 的一张表里，
// 左栏、右栏、中栏顶条只问「此刻哪个模式在接管」，不再一层套一层地各写一份外壳。
//
// 模式的形状：{ id, useActive(): boolean, Left?, Right?, CenterBar? }
//   Left / Right 收到 { ctx, children }，children 是没被接管时的原栏，模式自己决定要不要透传；
//   CenterBar 收到 { ctx }，只渲染一条顶条。
// 左右栏按表里的先后取第一个在接管的模式（副本优先于起灶，与原来的嵌套次序一致）；
// 中栏顶条取第一个在接管且带顶条的模式——副本没有顶条，所以副本里照样看得见驻灶条。
// 每个模式的 useActive 每次渲染都按表的固定次序各调一遍，hook 次序不随状态变。
import React from "react";
import { TAKEOVER_MODES } from "./takeoverModes.js";

function useActiveFlags(modes) {
  return modes.map((mode) => Boolean(mode.useActive()));
}

/** 纯函数：给定模式表与各自是否在接管，选出接管某个位置的模式；没人接管返回 null */
export function pickTakeover(modes, flags, part) {
  const index = modes.findIndex((mode, i) => flags[i] && (part === "CenterBar" ? Boolean(mode.CenterBar) : true));
  return index < 0 ? null : modes[index];
}

export function TakeoverLeft({ ctx, children, modes = TAKEOVER_MODES }) {
  const mode = pickTakeover(modes, useActiveFlags(modes), "Left");
  if (!mode?.Left) return children;
  const { Left } = mode;
  return <Left ctx={ctx}>{children}</Left>;
}

export function TakeoverRight({ ctx, children, modes = TAKEOVER_MODES }) {
  const mode = pickTakeover(modes, useActiveFlags(modes), "Right");
  if (!mode?.Right) return children;
  const { Right } = mode;
  return <Right ctx={ctx}>{children}</Right>;
}

export function TakeoverCenterBar({ ctx, modes = TAKEOVER_MODES }) {
  const mode = pickTakeover(modes, useActiveFlags(modes), "CenterBar");
  if (!mode) return null;
  const { CenterBar } = mode;
  return <CenterBar ctx={ctx} />;
}
