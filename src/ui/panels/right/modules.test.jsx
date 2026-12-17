import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { THEME_VARS } from "../../../utils/theme.js";
import { NNPC_STAGE } from "../../../domain/rules/narrator/narrator.js";
import ProfileModule from "./ProfileModule.jsx";
import EquipmentBonusModule from "./EquipmentBonusModule.jsx";
import AttributesModule from "./AttributesModule.jsx";
import TeamModule from "./TeamModule.jsx";
import SkillsModule from "./SkillsModule.jsx";
import CombatMovesModule from "./CombatMovesModule.jsx";
import EquipmentModule from "./EquipmentModule.jsx";
import InventoryModule from "./InventoryModule.jsx";
import NarratorModule from "./NarratorModule.jsx";
import FaceEditor from "../../components/faces/FaceEditor.jsx";
import { RIGHT_FACE_DEFAULTS, RIGHT_MODULES, QUEST_FACE_MIGRATION_KEY, ITINERARY_FACE_MIGRATION_KEY, addQuestFace, addItineraryFace, migrateRightFaces } from "./rightFaces.js";
import JianghuModule, { JIANGHU_ENTRIES } from "./JianghuModule.jsx";
import QuestModule from "./QuestModule.jsx";
import { QUCUO_QUESTS } from "../../../domain/data/quests/qucuoQuests.js";
import { OVERLAY } from "../../../store/uiStore.js";
import { validateFacePreferences } from "../../components/faces/facePreferences.js";

const base = {
  char: { name: "测试少侠", hp: [100, 100], special: { 根骨: 5 }, pigeons: 5 },
  inv: [], skills: [], activeBuffs: [], exp: 0, pot: 0,
  trainCost: () => 4, companionState: {}, varTree: {}, narrator: { affection: 0 },
};
const render = (Component, props = {}) => renderToStaticMarkup(createElement(Component, { ...base, ...props }));

describe("extracted right-panel modules", () => {
  it("preserves profile, equipment total, attributes and training content", () => {
    expect(render(ProfileModule)).toContain("测试少侠");
    expect(render(ProfileModule)).toContain("信鸽");
    expect(render(EquipmentBonusModule)).toContain("装备总加成：攻0 防0");
    const attributes = render(AttributesModule, { activeBuffs: [{ attr: "根骨", val: 2, remaining: 3 }] });
    expect(attributes).toContain("七维");
    expect(attributes).toContain("药力·根骨+2（余3）");
    expect(attributes).toContain("+1（4潜能）");
  });

  it("keeps companion and combat-move visibility conditions", () => {
    expect(render(TeamModule)).toBe("");
    expect(render(CombatMovesModule)).toBe("");
    const team = render(TeamModule, {
      companionState: { snowLeopard: { unlocked: true, active: true, data: { name: "雪豹" } } },
    });
    expect(team).toContain("队伍");
    expect(team).toContain("雪豹");
    const moves = render(CombatMovesModule, { char: { moveset: [
      { name: "硬架", type: "防御" }, { name: "技能派生", sourceSkill: "starter" },
    ] } });
    expect(moves).toContain("硬架");
    expect(moves).not.toContain("技能派生");
  });

  it("keeps idle skills collapsed and fixed moves separate from cultivation", () => {
    const skills = [
      { name: "三脚猫拳法", stage: "入门", active: true, moveType: "攻击" },
      { name: "未上阵招式", stage: "入门", active: false },
    ];
    const html = render(SkillsModule, { skills });
    expect(html).toContain("三脚猫拳法");
    expect(html).toContain("未上阵 1");
    expect(html).not.toContain("未上阵招式");
    expect(html).toContain("↑修炼");
    const fixed = render(SkillsModule, { skills: [{ name: "完整招式", fixed: true, active: true, move: { desc: "授得的招式" } }] });
    expect(fixed).toContain("授得的招式");
    expect(fixed).not.toContain("↑修炼");
  });

  it("preserves inventory empty states and equipment categories", () => {
    expect(render(InventoryModule)).toContain("空空如也");
    const equipment = render(EquipmentModule);
    for (const label of ["装备", "武器", "护甲", "饰品"]) expect(equipment).toContain(label);
    expect(render(InventoryModule, { inv: ["半袋青稞"] })).toContain("半袋青稞");
  });

  it("COOK-2 食材袋：食材归袋一行摘要，兵刃进武器装备栏", () => {
    const html = render(InventoryModule, { inv: [
      { id: "a", name: "锦官豆瓣酱", category: "misc", quality: "白", tags: ["调味品", "调料"] },
      { id: "b", name: "青锋剑", category: "weapon", quality: "白" },
    ] });
    expect(html).toContain("食材袋 · 1/40 份");
    expect(html).toContain("<span>武器装备</span>");
    expect(html).toContain("青锋剑");
    const pouch = html.slice(html.indexOf("food-pouch"));
    expect(pouch).not.toContain("style="); // 食材袋零内联样式
  });

  it("背包分栏：食盒（菜库）里的菜列在食品栏，带份数与菜品档", () => {
    const html = render(InventoryModule, { inv: [
      { id: "m", name: "金创药", category: "misc", quality: "白", tags: ["丹药", "疗伤"] },
      { id: "k", name: "废弃小屋钥匙", category: "misc", quality: "白", tags: ["钥匙", "任务"] },
    ] });
    for (const label of ["武器装备", "食品", "食材", "药品", "任务道具", "杂物"]) expect(html).toContain(label);
    expect(html).toContain("<span>药品</span>");
    expect(html).toContain("<span>任务道具</span>");
    // 分栏件数拆开排：名字与件数分两个 span，空栏标 data-empty
    expect(html).toContain('<span class="pack-tab-label">药品<span class="pack-tab-count">1</span></span>');
    expect(html).toContain('<span class="pack-tab-label" data-empty="">食材</span>');
  });

  it("preserves narrator affection, confession and disconnected states", () => {
    expect(render(NarratorModule)).toContain("0/100");
    expect(render(NarratorModule, { narrator: { affection: 100 } })).toContain("可向旁白告白");
    expect(render(NarratorModule, { narrator: { confessed: true, memoryFragments: 3 } })).toContain("记忆碎片 3/8");
    expect(render(NarratorModule, { narrator: { stage: NNPC_STAGE.CRASHED } })).toContain("信号已断开");
  });

  it("offers all twelve modules in the current-face editor, including unchecked conditional modules", () => {
    const html = renderToStaticMarkup(createElement(FaceEditor, {
      faces: { preferences: RIGHT_FACE_DEFAULTS, face: RIGHT_FACE_DEFAULTS.faces[0],
        availableModules: RIGHT_MODULES, minFaces: 1, maxFaces: 8 }, theme: THEME_VARS,
    }));
    expect(html.match(/type="checkbox"/g)).toHaveLength(12);
    expect(html).toContain("恢复默认");
    expect(html).toContain("上移侠客资料");
    expect(html).toContain("队伍");
    expect(html).toContain("江湖");
  });

  it("adds Jianghu for new layouts without changing legacy saved layouts", () => {
    expect(RIGHT_FACE_DEFAULTS.faces).toHaveLength(7);
    expect(RIGHT_FACE_DEFAULTS.faces.at(-1).modules).toEqual(["jianghu"]);
    const legacy = { faces: RIGHT_FACE_DEFAULTS.faces.slice(0, 4), currentIndex: 2 };
    expect(validateFacePreferences(legacy, RIGHT_FACE_DEFAULTS, { availableModules: RIGHT_MODULES })).toEqual(legacy);
  });

  it("renders the same four overlay entries previously in TopBar", () => {
    expect(JIANGHU_ENTRIES.map(entry => entry.overlay)).toEqual([
      OVERLAY.QUEST_LOG, OVERLAY.CHARACTER_PAGE, OVERLAY.LORE, OVERLAY.QIJUZHU,
    ]);
    const html = render(JianghuModule, { isMobile: true });
    // 四个旧入口 + 切片 4「江湖一生 · 总账」+ COOK-7/8「灶事簿」+ PAOMA-2「马厩」
    expect(html.match(/<button/g)).toHaveLength(7);
    for (const entry of JIANGHU_ENTRIES) expect(html).toContain(entry.label);
    expect(html).toContain("江湖一生 · 总账");
  });

  it("desktop renders the four in-place dials instead of overlay buttons", () => {
    const html = render(JianghuModule);
    for (const entry of JIANGHU_ENTRIES) expect(html).toContain(entry.label);
    // 转盘之外多「江湖一生 · 总账」「灶事簿」「马厩」三枚入口
    expect(html.match(/<button/g) ?? []).toHaveLength(3);
    expect(html).toContain("马厩");
    expect(html).toContain("灶事簿");
    expect(html).toContain("江湖一生 · 总账");
  });
});

describe("任务 face", () => {
  it("sits right after 人物 in the default right faces, with 行程 split out right after it", () => {
    expect(RIGHT_FACE_DEFAULTS.faces.slice(0, 4).map(face => face.name)).toEqual(["人物", "任务", "行程", "武学"]);
    expect(RIGHT_FACE_DEFAULTS.faces[1].modules).toEqual(["quest"]);
    expect(RIGHT_FACE_DEFAULTS.faces[2].modules).toEqual(["itinerary"]);
  });

  it("renders active quests from the store inline", () => {
    const quest = QUCUO_QUESTS.find(q => q.stages?.length);
    const html = render(QuestModule, { questProgress: { [quest.id]: { status: "active", currentStageIndex: 0 } }, flags: [] });
    expect(html).toContain("进行中（1）");
    expect(html).toContain(quest.title);
    expect(html).not.toContain("关闭");
  });

  it("任务栏写清本段目标、条件（逐条打勾）、剧情、要点概括，且可折叠", () => {
    const quest = QUCUO_QUESTS.find(q => q.stages?.[0]?.collect && !Array.isArray(q.stages[0].collect));
    const item = quest.stages[0].collect.item;
    const progress = { [quest.id]: { status: "active", currentStageIndex: 0 } };
    const scene = (inv) => ({ inv, room: { name: "无名之地", npcs: [] }, innerRoomName: null, char: {} });
    const lacking = render(QuestModule, { questProgress: progress, flags: [], scene: scene([]) });
    for (const head of ["目标", "要满足的条件", "剧情", "要点概括"]) expect(lacking).toContain(head);
    expect(lacking).toContain("<details");
    expect(lacking).toContain(`○ 取得「${item}」`);
    const holding = render(QuestModule, { questProgress: progress, flags: [], scene: scene([{ name: item }]) });
    expect(holding).toContain(`✓ 取得「${item}」`);
  });

  it("inserts 任务 into a saved layout once, after the first face, keeping the selected face", () => {
    const legacy = { faces: RIGHT_FACE_DEFAULTS.faces.filter(face => face.id !== "quest"), currentIndex: 2 };
    const next = addQuestFace(legacy);
    expect(next.faces.map(face => face.id)).toEqual(["character", "quest", "itinerary", "martial", "belongings", "bonds", "jianghu"]);
    expect(next.faces[next.currentIndex].id).toBe(legacy.faces[2].id);
    expect(addQuestFace(next)).toBe(next);
    const full = { faces: Array.from({ length: 8 }, (_, i) => ({ id: `f${i}`, name: `面${i}`, modules: [] })), currentIndex: 0 };
    expect(addQuestFace(full)).toBe(full);

    const store = new Map();
    const storage = { getItem: key => store.get(key) ?? null, setItem: (key, value) => store.set(key, value) };
    expect(migrateRightFaces(legacy, storage).faces).toHaveLength(7);
    expect(store.get(QUEST_FACE_MIGRATION_KEY)).toBe("1");
    expect(migrateRightFaces(legacy, storage)).toBe(legacy);
  });

  it("inserts 行程 once right after the face holding 任务, keeping the selected face", () => {
    const legacy = { faces: RIGHT_FACE_DEFAULTS.faces.filter(face => face.id !== "itinerary"), currentIndex: 3 };
    const next = addItineraryFace(legacy);
    expect(next.faces.map(face => face.id)).toEqual(["character", "quest", "itinerary", "martial", "belongings", "bonds", "jianghu"]);
    expect(next.faces[next.currentIndex].id).toBe(legacy.faces[3].id);
    expect(addItineraryFace(next)).toBe(next);

    const store = new Map([[QUEST_FACE_MIGRATION_KEY, "1"]]);
    const storage = { getItem: key => store.get(key) ?? null, setItem: (key, value) => store.set(key, value) };
    expect(migrateRightFaces(legacy, storage).faces.map(face => face.id)).toContain("itinerary");
    expect(store.get(ITINERARY_FACE_MIGRATION_KEY)).toBe("1");
    expect(migrateRightFaces(legacy, storage)).toBe(legacy);
  });
});

// 回归：队伍行里留守控件按最长选项撑宽（原下拉，现改为打开选址菜单的按钮），把名字卡挤成细竖条、头像压出卡外、名字竖排。
describe("队伍行布局", () => {
  const css = readFileSync(new URL("../panels.css", import.meta.url), "utf-8");
  const rule = (sel) => {
    const at = css.indexOf(`${sel} {`);
    return css.slice(at, css.indexOf("}", at));
  };
  it("竖卡：名字行占满整行、可收缩；下拉在操作排里可收缩、可截断，不再挤扁名字；头像不被压缩", () => {
    expect(rule(".team-row")).toMatch(/display: flex;[\s\S]*flex-direction: column;/);
    expect(rule(".team-portrait-card")).toContain("min-width: 0;");
    expect(rule(".team-card-body")).toContain("min-width: 0;");
    expect(rule(".team-row-ctrl")).toContain("min-width: 0;");
    expect(rule(".team-btn.team-station-btn")).toContain("min-width: 0;");
    expect(rule(".team-btn.team-station-btn")).toContain("text-overflow: ellipsis;");
    expect(rule(".npc-ava")).toContain("flex-shrink: 0;");
  });
});
