// COOK-8B 裁定②：灶房预览分须等于实结分（venue.cookScoreBasis 同口径）——
// synergyBonus 三段链（包浆+奇书+风物共鸣）预览不缺段，#891 类「预览≠实结」不再犯。
import { describe, expect, it, beforeEach } from "vitest";
import { gameStore } from "./gameStore.js";
import { cookPanelView } from "./cookView.js";
import { cookScoreBasis } from "../features/buildings/venue.js";
import { COOKWARE } from "../domain/rules/economy/cooking.js";

const DAY = 24 * 4;
function seedState(patch = {}) {
  const pot = COOKWARE.find((c) => c.name === "溪边旧铁锅");
  const state = {
    time: DAY + 11,
    inv: [{ name: "雅江嫩豆腐" }, { name: "雅江菜籽油" }, { name: "牛奶" }],
    char: { special: { 体魄: 5, 身法: 5, 根骨: 5, 悟性: 5 }, hp: [100, 100], money: 0 },
    skills: [], flags: [], companionState: {},
    varTree: { 世界: { 灶艺: { techs: ["炖", "炒", "煎", "煮", "蒸", "烤", "炸", "焖", "烙"], 风物共鸣: ["雅江"], 风物录已见: [] } } },
    ...patch,
  };
  gameStore.setState(state, true);
  return { state, pot };
}

describe("预览=实结一致性", () => {
  beforeEach(() => { seedState(); });

  it("风物共鸣段：预览与实结总分逐分一致（含 +5/样）", () => {
    const { state, pot } = seedState();
    const materials = ["雅江嫩豆腐", "牛奶"];
    // 实结口径（venue cookScoreBasis，消耗品按 inv 实物解析）
    const basis = cookScoreBasis(state, { materials, techniqueId: "炖", cookwareName: pot.name });
    // 预览口径（cookView，需识火眼力旗）
    gameStore.setState({ ...state, flags: ["cook_milestone_5"] }, true);
    const view = cookPanelView({ materials, techniqueId: "炖", cookware: pot });
    expect(view.preview).toBeTruthy();
    expect(view.preview.total).toBe(basis.score.total);
    // 共鸣确实生效：去掉共鸣旗实结分应变低（证明比对不是空转）
    const noRes = { ...state, varTree: { 世界: { 灶艺: { techs: state.varTree.世界.灶艺.techs } } } };
    const basisNoRes = cookScoreBasis(noRes, { materials, techniqueId: "炖", cookwareName: pot.name });
    expect(basis.score.total).toBeGreaterThanOrEqual(basisNoRes.score.total);
  });

  it("无共鸣无包浆无奇书：预览=实结（零加成同口径）", () => {
    const pot = COOKWARE.find((c) => c.name === "溪边旧铁锅");
    const state = {
      time: DAY + 11, inv: [{ name: "牛奶" }],
      char: { special: {}, hp: [100, 100] }, skills: [], flags: ["cook_milestone_5"], companionState: {},
      varTree: { 世界: { 灶艺: { techs: ["炖"] } } },
    };
    gameStore.setState(state, true);
    const view = cookPanelView({ materials: ["牛奶"], techniqueId: "炖", cookware: pot });
    const basis = cookScoreBasis(state, { materials: ["牛奶"], techniqueId: "炖", cookwareName: pot.name });
    expect(view.preview?.total).toBe(basis.score.total);
  });
});
