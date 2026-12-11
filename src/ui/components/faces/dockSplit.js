// 两栏通用的上下分栏规则：「底座」模块（固定大小的卡、图、摘要）钉在栏底、按内容定高；
// 其余模块（会变长的列表）占满上方、在区内滚动。一面里两类都有才分，否则整面照旧堆叠滚动。
// 返回值交给 FacePanel 的 splitFace：{ top: [模块 id], bottom: [模块 id] } 或 null。
export function makeDockSplit(dockIds) {
  const docks = new Set(dockIds);
  return function splitFace(_face, modules) {
    const bottom = modules.filter((id) => docks.has(id));
    const top = modules.filter((id) => !docks.has(id));
    return bottom.length && top.length ? { top, bottom } : null;
  };
}

// 左栏：此地面底座是外部舆图；人物面底座是建筑卡、家园与内层村图
export const LEFT_DOCK_MODULES = Object.freeze(["buildings", "homestead", "innerMap", "outerMap"]);
// 右栏：人物面底座是内外功七维；武学面是临阵招式；行囊面是装备；羁绊面是旁白卡
export const RIGHT_DOCK_MODULES = Object.freeze(["attributes", "combatMoves", "equipment", "narrator"]);
