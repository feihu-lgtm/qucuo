// 地宫插件门面（DUNGEON-1 边界契约）：主干生产代码接地宫的唯一入口。
//
// 契约要点（守卫见 src/tests/dungeonPluginBoundary.test.js）：
//   1. 主干生产代码不得 import 地宫内部实现，只许经本门面；本门面只懒加载两个声明入口：
//      地宫屏幕与对外名册（plugins/dungeon/data/roster.js，供主干数据完整性检查用）。
//   2. 插件可整体禁用：构建或运行时设 VITE_QUCUO_DISABLE_DUNGEON=1，门面不触发任何地宫 import，
//      主干的 BUILDING_TYPE.DUNGEON 不挂屏幕（入口建筑打开后无地宫界面），其余游戏照常。
//   3. 存档里的 dungeonRun 是主干代为保管的不透明槽位：saves / useAutosave / newGame 只原样存取，
//      结构由插件 normalizeDungeonStore 解释；插件禁用时槽位原样保留，重新启用即可续档。
//   4. 地宫插件冻结新增主干耦合：插件可依赖的主干模块按守卫里的冻结清单，只减不增。

const DISABLED_FLAG = "VITE_QUCUO_DISABLE_DUNGEON";

export function isDungeonPluginEnabled(env = import.meta.env) {
  return String(env?.[DISABLED_FLAG] ?? "") !== "1";
}

export function createDungeonPlugin({ enabled = isDungeonPluginEnabled() } = {}) {
  return Object.freeze({
    id: "dungeon",
    enabled,
    // 禁用时为 null：调用方据此不挂屏幕，地宫代码不进运行图。
    loadScreen: enabled ? () => import("../../plugins/dungeon/ui/screens/DungeonScreen.jsx") : null,
    loadRoster: enabled ? () => import("../../plugins/dungeon/data/roster.js") : null,
  });
}

export const dungeonPlugin = createDungeonPlugin();
