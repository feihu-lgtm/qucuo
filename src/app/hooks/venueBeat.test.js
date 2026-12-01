// WO-27B 风月服务 narrateBeat 结构保证（app 层——features 层禁令不得反依赖 app）。
import { describe, expect, it } from "vitest";
import { narrateBeat } from "./narrativeBeat.js";
import { settleBrothelService } from "../../features/buildings/brothel.js";

const baseChar = {
  money: 300, hp: [50, 100], special: { 根骨: 5, 悟性: 5, 体魄: 5, 魅力: 5, 智谋: 5, 身法: 5, 气运: 5 },
  conditions: [],
};
const lamu = { name: "拉姆曲珍", id: "resident_lamuquzhen" };
function stateIn(buildingId, npcs = []) {
  return {
    char: { ...baseChar }, skills: {}, inv: [], flags: [], time: 500, pot: 0,
    varTree: {}, room: { name: "天都镇", buildingId, npcs }, questProgress: {}, world: {},
  };
}

describe("③ narrateBeat 结构保证：AI 失败/空正文/闸不过零扣零发", () => {
  it("AI 失败 → 不落账，只一行 failText", async () => {
    const applied = [];
    const logs = [];
    const st = stateIn("bath_tiandu_huachi", [lamu]);
    await narrateBeat({
      addLog: (l) => logs.push(...l),
      adjudicate: () => settleBrothelService(st, "huachi_bath"),
      narrate: async () => ({ ok: false }),
      failText: "  天机暂阻",
      notYetText: "  办不成",
      apply: (r) => applied.push(r),
    });
    expect(applied).toHaveLength(0); // 零落账
    expect(logs.some((l) => l.text.includes("天机暂阻"))).toBe(true);
  });

  it("闸不过（人走了）→ 不落账，notYetText", async () => {
    const applied = [];
    const logs = [];
    const st = stateIn("bath_tiandu_huachi", []); // 人不在
    await narrateBeat({
      addLog: (l) => logs.push(...l),
      adjudicate: () => settleBrothelService(st, "huachi_bath"),
      narrate: async () => ({ ok: true, narrated: true }),
      failText: "  天机暂阻",
      notYetText: "  这会子办不成",
      apply: (r) => applied.push(r),
    });
    expect(applied).toHaveLength(0);
    expect(logs.some((l) => l.text.includes("办不成"))).toBe(true);
  });

  it("AI 成功 → 重裁落账一次且 settle/innerSettle 可剥离不二次派发", async () => {
    const applied = [];
    const st = stateIn("bath_tiandu_huachi", [lamu]);
    const strip = (r) => { const { settle, innerSettle, ...rest } = r; return rest; };
    await narrateBeat({
      addLog: () => {},
      adjudicate: () => settleBrothelService(st, "huachi_bath"),
      narrate: async () => ({ ok: true, narrated: true }),
      failText: "x", notYetText: "y",
      apply: (post) => applied.push(strip(post)),
    });
    expect(applied).toHaveLength(1);
    expect(applied[0].settle).toBeUndefined(); // 剥离——applyResult 不再二次派发叙事
    expect(applied[0].changes.char.money).toBe(265);
  });
});
