export const FACE_PREF_KEY = "qucuo_right_faces";
export const RIGHT_MODULES = [
  { id: "profile", label: "侠客资料" },
  { id: "equipmentBonus", label: "装备总加成" },
  { id: "attributes", label: "内外功七维" },
  { id: "team", label: "队伍" },
  { id: "skills", label: "武学" },
  { id: "combatMoves", label: "临阵招式" },
  { id: "equipment", label: "装备" },
  { id: "inventory", label: "包袱" },
  { id: "narrator", label: "旁白" },
  { id: "jianghu", label: "江湖" },
  { id: "quest", label: "任务" },
  { id: "itinerary", label: "行程" },
];

export const RIGHT_FACE_DEFAULTS = {
  faces: [
    { id: "character", name: "人物", modules: ["profile", "equipmentBonus", "attributes"] },
    { id: "quest", name: "任务", modules: ["quest"] },
    { id: "itinerary", name: "行程", modules: ["itinerary"] },
    { id: "martial", name: "武学", modules: ["skills", "combatMoves"] },
    { id: "belongings", name: "行囊", modules: ["equipment", "inventory"] },
    { id: "bonds", name: "羁绊", modules: ["team", "narrator"] },
    { id: "jianghu", name: "江湖", modules: ["jianghu"] },
  ],
  currentIndex: 0,
};

export const QUEST_FACE_MIGRATION_KEY = "qucuo_right_faces_quest_added";

// 「任务」面是后加的：已存的老布局里没有它，插到第二面（人物之后），只插一次。
export function addQuestFace(preferences, maxFaces = 8) {
  const { faces, currentIndex } = preferences;
  if (faces.length >= maxFaces || faces.some(face => face.id === "quest" || face.modules.includes("quest"))) return preferences;
  const quest = RIGHT_FACE_DEFAULTS.faces.find(face => face.id === "quest");
  const at = Math.min(1, faces.length);
  return {
    faces: [...faces.slice(0, at), { ...quest, modules: [...quest.modules] }, ...faces.slice(at)],
    currentIndex: currentIndex >= at ? currentIndex + 1 : currentIndex,
  };
}

export const ITINERARY_FACE_MIGRATION_KEY = "qucuo_right_faces_itinerary_added";

// 「行程」面从任务面拆出（小狐狸钦定）：老布局插在装任务模块那一面之后，没有任务面就插第二面；只插一次。
export function addItineraryFace(preferences) {
  const { faces, currentIndex } = preferences;
  if (faces.some(face => face.id === "itinerary" || face.modules.includes("itinerary"))) return preferences;
  const itinerary = RIGHT_FACE_DEFAULTS.faces.find(face => face.id === "itinerary");
  const questAt = faces.findIndex(face => face.modules.includes("quest"));
  const at = questAt >= 0 ? questAt + 1 : Math.min(1, faces.length);
  return {
    faces: [...faces.slice(0, at), { ...itinerary, modules: [...itinerary.modules] }, ...faces.slice(at)],
    currentIndex: currentIndex >= at ? currentIndex + 1 : currentIndex,
  };
}

// 每样迁移各记一把钥匙、各只跑一次；存储不可写时原样返回。
function migrateOnce(preferences, storage, key, step) {
  try {
    if (storage.getItem(key)) return preferences;
    storage.setItem(key, "1");
  } catch { return preferences; }
  return step(preferences);
}

export function migrateRightFaces(preferences, storage) {
  const withQuest = migrateOnce(preferences, storage, QUEST_FACE_MIGRATION_KEY, addQuestFace);
  return migrateOnce(withQuest, storage, ITINERARY_FACE_MIGRATION_KEY, addItineraryFace);
}
