// 副本三栏接管的主干一侧（设计稿《全副本前端统一与人物隔离》第五节第 1 小节，对齐 KitchenColumns）：
// 地宫插件进内层时在 sessionUiStore.dungeonShell 登记，这里才把左右栏换成插件的副本栏；
// 没登记、或插件整体禁用（VITE_QUCUO_DISABLE_DUNGEON=1，门面不给 loadScreen）时原样透传 children。
// 外壳组件经门面懒加载，与地宫屏同一个入口；战备段的三个模块是主干的，由这里带上 dungeonLock 交给外壳。
import React, { lazy, Suspense } from "react";
import { dungeonPlugin } from "../../plugins/dungeonPlugin.js";
import { useSessionUi } from "../../../store/sessionUiStore.js";
import TeamModule from "../right/TeamModule.jsx";
import SkillsModule from "../right/SkillsModule.jsx";
import EquipmentModule from "../right/EquipmentModule.jsx";

const ShellLeft = dungeonPlugin.loadScreen
  ? lazy(() => dungeonPlugin.loadScreen().then((m) => ({ default: m.DungeonShellLeft })))
  : null;
const ShellRight = dungeonPlugin.loadScreen
  ? lazy(() => dungeonPlugin.loadScreen().then((m) => ({ default: m.DungeonShellRight })))
  : null;

const useShellOn = () => Boolean(useSessionUi((s) => s.dungeonShell));

export function DungeonLeftColumn({ children }) {
  const on = useShellOn();
  if (!on || !ShellLeft) return children;
  return <Suspense fallback={children}><ShellLeft /></Suspense>;
}

/** 战备段：队伍（有同伴时）、武学、装备三个模块原样复用，只多一把只读的 dungeonLock */
export function DungeonGear({ moduleProps, lock }) {
  // 有没有已入队的同伴：只看槽位的 unlocked 旗（界面层不直接引领域规则，JSX 引 domain/rules 的文件数只减不增）
  const hasTeam = Object.values(moduleProps?.companionState || {}).some((c) => c?.unlocked);
  return (
    <div className="dungeon-gear-modules" data-locked={lock?.inCombat || undefined}>
      {hasTeam && <TeamModule {...moduleProps} dungeonLock={lock} />}
      <SkillsModule {...moduleProps} dungeonLock={lock} />
      <EquipmentModule {...moduleProps} dungeonLock={lock} />
    </div>
  );
}

export function DungeonRightColumn({ children, moduleProps }) {
  const on = useShellOn();
  if (!on || !ShellRight) return children;
  return (
    <Suspense fallback={children}>
      <ShellRight renderGear={(lock) => <DungeonGear moduleProps={moduleProps} lock={lock} />} />
    </Suspense>
  );
}

/** 三栏接管槽里的副本模式：插件禁用（门面不给 loadScreen）时永不接管 */
export const dungeonTakeover = Object.freeze({
  id: "dungeon",
  useActive: () => useShellOn() && Boolean(ShellLeft && ShellRight),
  Left: ({ children }) => <DungeonLeftColumn>{children}</DungeonLeftColumn>,
  Right: ({ ctx, children }) => <DungeonRightColumn moduleProps={ctx?.moduleProps}>{children}</DungeonRightColumn>,
});
