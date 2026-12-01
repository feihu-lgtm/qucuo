export const LEFT_FACE_PREF_KEY = "qucuo_left_faces";
export const LEFT_MODULES = [
  { id: "location", label: "地点信息" },
  { id: "exits", label: "邻近地点" },
  { id: "outerMap", label: "外部地图" },
  { id: "buildings", label: "此地建筑" },
  { id: "homestead", label: "家园设施" },
  { id: "innerMap", label: "内部地图" },
  { id: "npcs", label: "此处人物" },
];
// 版面改造（小狐狸钦定）：周遭并入人物——人物仍是主角先列，建筑/家园/内层图随后收纳。
// 两面变两面：此地（位置/出口/外图）+ 人物（人物→建筑→家园→内层图）。
export const LEFT_FACE_DEFAULTS = {
  faces: [
    { id: "here", name: "此地", modules: ["location", "exits", "outerMap"] },
    { id: "people", name: "人物", modules: ["npcs", "buildings", "homestead", "innerMap"] },
  ],
  currentIndex: 0,
};

export function migrateLeftFaces(prefs) {
  if (!prefs?.faces?.length) return prefs;
  const merged = prefs.faces.some(f => f.id === "people" && f.modules?.includes("buildings"));
  // 已是合并新布局不动；旧三面（含周遭）/人物面未并建筑/测试fixture一律迁新两面
  if (merged) return prefs;
  const cur = prefs.faces[Math.min(Math.max(prefs.currentIndex || 0, 0), prefs.faces.length - 1)];
  // 保留用户所在面意图：当时在周遭/人物面 → 落在合并后的人物面；此地 → 此地
  const onPeople = cur?.id === "surroundings" || cur?.id === "people";
  return {
    faces: LEFT_FACE_DEFAULTS.faces.map(f => ({ ...f, modules: [...f.modules] })),
    currentIndex: onPeople ? 1 : 0,
  };
}
