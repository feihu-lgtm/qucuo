import { describe, expect, it } from "vitest";
import { makeRecipeCraft } from "./puzzles.js";

// #767 Review 行为钉死：误投多味材料配方作废（错一味迷香反噬）
describe("recipeCraft 误投反噬", () => {
  const mk = () => makeRecipeCraft({
    materials: ["伽罗香灰", "沉香末", "冰片霜", "蜜水"],
    recipe: { materials: ["伽罗香灰", "沉香末", "冰片霜"], action: "调合" },
    stat: "悟性", dc: 6, prompt: "x",
  });
  it("三味正确+多投蜜水 → 配方作废", () => {
    const p = mk();
    let st = p.state;
    for (const m of ["伽罗香灰", "沉香末", "冰片霜", "蜜水"]) st = p.applyAction({ kind: "use", material: m }, st, {}).state;
    const r = p.applyAction({ kind: "craft", materials: ["伽罗香灰", "沉香末", "冰片霜", "蜜水"] }, st, { 悟性: 9 });
    expect(r.fail).toBe(true);
    expect(r.done).toBe(false);
    expect(r.log).toContain("误投");
  });
  it("只投三味正确材料不误判", () => {
    const p = mk();
    const r = p.applyAction({ kind: "craft", materials: ["伽罗香灰", "沉香末", "冰片霜"] }, p.state, { 悟性: 9 });
    expect(r.log).not.toContain("误投");
  });
});
