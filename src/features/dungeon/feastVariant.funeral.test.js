// FEAST-5a 白事仪程 features 接线回归
import { describe, it, expect, beforeAll } from "vitest";
import { FUNERAL_STAGES } from "../../plugins/dungeon/rules/funeralVariants.js";

beforeAll(async () => { await import("../../domain/rules/content/loadDefaultContent.js"); });
const funeralState = (over = {}) => ({
  room: { name: "鱼定村" }, char: { money: 100, hp: [80, 100] }, time: 48, inv: [], companionState: {},
  varTree: { 世界: { 盛事: { f1: {
    status: "running", clock: { stageIndex: 0, hour: 48, stageStartHour: 48 }, doneRites: [], meters: { 礼数: 60, 哀荣: 50 },
    cast: { district: "鱼定村", kind: "funeral", deceased: "死者甲", mourner: "家属乙", burial: "土葬" },
  } } }, 角色: {} },
  ...over,
});

describe("FEAST-5a 白事仪程接线", () => {
  it("probe/settle 走 funeralVariants 配置：到场可办、异地拒、落账耗时+1", async () => {
    const { probeVariantRite, settleVariantRite } = await import("./feastVariant.js");
    const st = funeralState();
    const first = FUNERAL_STAGES[0].rites[0];
    expect(probeVariantRite(st, { id: "f1", riteId: first }).pass).toBe(true);
    const far = funeralState({ room: { name: "锦官城" } });
    expect(probeVariantRite(far, { id: "f1", riteId: first }).pass).toBe(false);
    const r = settleVariantRite(st, { id: "f1", riteId: first });
    expect(r.changes.time).toBe(49);
    const tree = r.changes.varTree(st.varTree);
    expect(tree.世界.盛事.f1.doneRites).toContain(first);
  });
  it("非本阶段仪程拒（钟未到出殡不能摔丧盆）；MVU 写丧事账被拒（ai:false）", async () => {
    const { probeVariantRite } = await import("./feastVariant.js");
    const st = funeralState();
    expect(probeVariantRite(st, { id: "f1", riteId: "摔丧盆" }).pass).toBe(false);
    const { applyMvuCommands, initialVarTree } = await import("../../domain/rules/prompt/mvu.js");
    const { applied } = applyMvuCommands(initialVarTree(), [
      { op: "set", path: "世界.盛事.f1.doneRites", value: ["烧纸哭丧"] },
    ]);
    expect(applied.length).toBe(0);
  });
});
