import { describe, expect, it } from "vitest";
import PENDING from "./itemArtPending.json" with { type: "json" };
import { missingRequiredItemArt, requiredItemArt } from "./itemArtRequired.mjs";

// 待出专图清单的上限：只许往下改。出完一批图、跑 scripts/art/writeItemArtPending.mjs 后把它改成新长度。
const PENDING_CAP = 737;

describe("必须有专图的物品", () => {
  const missing = missingRequiredItemArt();
  const missingNames = new Set(missing.map((m) => m.name));

  it("命中规则却没有专图的物品都已列入待出清单", () => {
    const unlisted = missing.filter((m) => !Object.hasOwn(PENDING, m.name)).map((m) => `${m.name}（${m.why}）`);
    expect(unlisted, "新增的橙红物品、人物锚定物、任务信物等要有专图；确需先上线的跑 writeItemArtPending.mjs 并调高上限").toEqual([]);
  });

  it("已出图的物品要从待出清单划掉", () => {
    const done = Object.keys(PENDING).filter((n) => !missingNames.has(n));
    expect(done, "跑 node scripts/art/writeItemArtPending.mjs").toEqual([]);
  });

  it("待出清单只许变短", () => {
    expect(Object.keys(PENDING).length).toBeLessThanOrEqual(PENDING_CAP);
  });

  it("配方不要求专图，人物锚定物与传说物都在要求里", () => {
    const req = requiredItemArt();
    expect([...req.keys()].some((n) => /配方$/.test(n))).toBe(false);
    expect(req.get("紫电")).toBeTruthy();
    expect(req.get("霜天月")).toBeTruthy();
  });
});
