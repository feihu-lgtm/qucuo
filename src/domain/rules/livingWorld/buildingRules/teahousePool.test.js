// WO-26N 池级去重（纯逻辑对锁）：共用条风声与听掌柜池逐字排重的构造口径。
// TeahouseScreen 内联了排重（stripTexts/dedup），此处用同构样本锁行为：
// 已传到本据点的风声 top3 进共用条后，池里不得再出现逐字相同的条目。
import { describe, expect, it } from "vitest";
import { buildDefaultRegistry } from "../../../data/livingWorld/index.js";
import { buildingLens } from "../buildingLens.js";

const registry = buildDefaultRegistry();

describe("WO-26N 排重口径", () => {
  it("共用条 rumors 取 top3 风声，排重集合构造正确", () => {
    const events = [
      { id: "e1", turn: 24 * 9, text: "茶马帮在大草甸遭了劫", knownDistricts: ["打箭炉"] },
      { id: "e2", turn: 24 * 8, text: "喇嘛庙藏经阁少了经书", knownDistricts: ["打箭炉"] },
    ];
    const lens = buildingLens(
      { time: 24 * 10 + 9, varTree: { 世界: { 事件录: events, 据点局势: {} } }, room: { name: "打箭炉", npcs: [] }, innerRoomName: null },
      { district: "打箭炉" },
      { registry, stats: {} },
    );
    expect(lens.rumors.length).toBeGreaterThan(0);
    const stripTexts = new Set(lens.rumors.map((t) => String(t).trim()));
    const poolTexts = ["茶马帮在大草甸遭了劫", "喇嘛庙藏经阁少了经书", "后山有奇异的亮光"];
    const filtered = poolTexts.filter((t) => !stripTexts.has(String(t).trim()));
    expect(filtered).toEqual(["后山有奇异的亮光"]);
  });

  it("无风声时排重集合为空，池子原样（与改前一致）", () => {
    const lens = buildingLens(
      { time: 24 * 10 + 9, varTree: { 世界: {} }, room: { name: "打箭炉", npcs: [] }, innerRoomName: null },
      { district: "打箭炉" },
      { registry, stats: {} },
    );
    expect(lens.rumors).toEqual([]);
  });
});
