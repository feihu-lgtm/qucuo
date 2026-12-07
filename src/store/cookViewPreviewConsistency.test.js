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

  it("风物共鸣段：预览与实结地板后总分逐分一致；配合度差恰 5×样数（精确断言非空转）", () => {
    const { state, pot } = seedState();
    const materials = ["雅江嫩豆腐", "牛奶"];
    // 实结口径（venue cookScoreBasis，消耗品按 inv 实物解析）
    const basis = cookScoreBasis(state, { materials, techniqueId: "炖", cookwareName: pot.name });
    // 预览口径（cookView，需识火眼力旗）——比对地板后 effectiveTotal
    gameStore.setState({ ...state, flags: ["cook_milestone_5"] }, true);
    const view = cookPanelView({ materials, techniqueId: "炖", cookware: pot });
    expect(view.preview).toBeTruthy();
    expect(view.preview.total).toBe(basis.effectiveTotal);
    // 精确断言：有共鸣 − 无共鸣 的配合度分项 === 5 × 该地食材样数（雅江嫩豆腐 1 样；牛奶产地鱼定村未共鸣）
    const noRes = { ...state, varTree: { 世界: { 灶艺: { techs: state.varTree.世界.灶艺.techs } } } };
    const basisNoRes = cookScoreBasis(noRes, { materials, techniqueId: "炖", cookwareName: pot.name });
    expect(basis.score.parts.synergy - basisNoRes.score.parts.synergy).toBe(5 * 1);
    // 反例：料槽只放非共鸣地食材（牛奶=鱼定村）→ 配合度逐分不变
    const milkOnly = cookScoreBasis(state, { materials: ["牛奶"], techniqueId: "炖", cookwareName: pot.name });
    const milkNoRes = cookScoreBasis(noRes, { materials: ["牛奶"], techniqueId: "炖", cookwareName: pot.name });
    expect(milkOnly.score.parts.synergy).toBe(milkNoRes.score.parts.synergy);
    // 两样皆共鸣地食材：差恰 5×2（雅江嫩豆腐+雅江菜籽油，均在袋）
    const two = cookScoreBasis(state, { materials: ["雅江嫩豆腐", "雅江菜籽油"], techniqueId: "炖", cookwareName: pot.name });
    const twoNoRes = cookScoreBasis(noRes, { materials: ["雅江嫩豆腐", "雅江菜籽油"], techniqueId: "炖", cookwareName: pot.name });
    expect(two.score.parts.synergy - twoNoRes.score.parts.synergy).toBe(5 * 2);
  });

  it("合一地板命中：预览取地板后总分（低分裸分被地板抬高时预览=地板≠裸分）", () => {
    // LORE-1c：三卷合一后普通食材保底 65——零修为零食材裸分远低于地板，地板必命中
    const pot = COOKWARE.find((c) => c.name === "溪边旧铁锅");
    const base = {
      time: DAY + 11, inv: [{ name: "牛奶" }],
      char: { special: {}, hp: [100, 100] }, skills: [], flags: ["cook_milestone_5"], companionState: {},
      varTree: { 世界: { 灶艺: { techs: ["炖"] }, 天烹录合一: { 事实: { united: true } } } },
    };
    gameStore.setState(base, true);
    const basis = cookScoreBasis(base, { materials: ["牛奶"], techniqueId: "炖", cookwareName: pot.name });
    expect(basis.effectiveTotal).toBe(65);
    expect(basis.score.total).toBeLessThan(65);
    const view = cookPanelView({ materials: ["牛奶"], techniqueId: "炖", cookware: pot });
    expect(view.preview?.total).toBe(65);
    expect(view.preview.total).toBe(basis.effectiveTotal);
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
