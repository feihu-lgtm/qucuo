// 路遇对话亮台验收：两段 note 与势力过路人 note 都必须把「带名台词」规矩送到模型眼前，
// 且来人姓名/身份在切片里齐备——模型知道他是谁才能让他开口。
import { describe, it, expect } from "vitest";
import { buildRoadEventNote, buildResolutionNote, rollRoadEvent } from "../../domain/rules/livingWorld/roadEvents.js";
import { buildEncounterNote } from "../../domain/rules/map/encounter.js";
import { buildRoadResolutionUserContent } from "../../domain/rules/prompt/calls/roadResolutionCalls.js";
import { loadCopy } from "../../copy/loadCopy.js";
import { settleRoadEventChoice } from "./settle.js";

const makeState = () => ({
  time: 100,
  char: { special: { 气运: 5, 根骨: 5, 悟性: 5, 体魄: 5, 魅力: 5, 智谋: 5, 身法: 5 }, silver: 500, hp: [100, 100], attrs: {} },
  varTree: { 世界: {} },
  flags: [], inv: [], kungfu: [], companionState: {}, room: { name: "打箭炉", npcs: [] },
  questProgress: {}, exp: {}, pot: {}, dao: {},
});

// 扫一场有具名来人的路遇
function scanNamedCast() {
  for (let i = 0; i < 400; i++) {
    const state = makeState();
    const roll = rollRoadEvent(state, "打箭炉", { rng: Math.random, luck: 5 });
    if (roll?.cast?.name) return { roll, state };
  }
  return null;
}

describe("路遇对话亮台", () => {
  const found = scanNamedCast();

  it("照面 note：带名台词规矩+来人姓名身份齐备", () => {
    expect(found).toBeTruthy();
    const note = buildRoadEventNote(found.roll);
    expect(note).toContain("带名台词");
    expect(note).toContain("必须开口");
    expect(note).toContain(found.roll.cast.name); // 模型知道他是谁才能让他开口
  });

  it("收束 note（11号位注入用）同规+姓名在册", () => {
    const state = found.state;
    const settled = settleRoadEventChoice({ roll: found.roll, optionKey: "leave", state, rng: () => 0 });
    const note = buildResolutionNote(found.roll, settled.resolutionOutcome);
    expect(note).toContain("带名台词");
    expect(note).toContain(found.roll.cast.name);
  });

  it("road.resolution 用户切片+系统指令双端都带开口规矩", () => {
    const state = found.state;
    const settled = settleRoadEventChoice({ roll: found.roll, optionKey: "leave", state, rng: () => 0 });
    const user = buildRoadResolutionUserContent({ roll: found.roll, outcome: settled.resolutionOutcome, warrants: [] });
    expect(user).toContain("带名台词");
    const sys = loadCopy("roadResolution.sys.txt");
    expect(sys).toContain("带名台词");
    expect(sys).toContain("必须开口");
  });

  it("势力过路人 note（rollEncounter 老通道）同规", () => {
    const note = buildEncounterNote(
      { faction: { label: "雪山派", roamers: "巡山弟子", flavor: "清冷自持" }, passer: { name: "白玛", gender: "女", brief: "巡山弟子", personality: "寡言" } },
      "丹霞城",
    );
    expect(note).toContain("必须开口");
    expect(note).toContain("带名台词");
    expect(note).toContain("白玛");
    // 无 preset passer 的通道也在（模板分支不炸）
    const note2 = buildEncounterNote({ faction: { label: "雪山派", roamers: "巡山弟子", flavor: "清冷" }, passer: null }, "丹霞城");
    expect(note2).toContain("必须开口");
  });
});
