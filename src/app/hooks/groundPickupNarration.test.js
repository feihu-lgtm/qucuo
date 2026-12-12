import { describe, expect, it } from "vitest";
import { groundPickupBeat, narrateGroundPickup } from "./groundPickupNarration.js";
import { groundPickupBeatLines } from "../../domain/rules/prompt/calls/groundPickupCalls.js";

const state = { room: { name: "琼隆古墟" }, innerRoomName: "对转铁索桥", time: 21 };
const deps = (over = {}) => {
  const calls = []; const logs = [];
  return {
    calls, logs,
    opts: {
      canAsk: true, getState: () => state, getEpoch: () => 1, isEpochStale: () => false,
      call: async (name, ctx) => { calls.push({ name, ctx }); return { ok: true, text: "残垣根下一点冷光，你拨开碎石拾起它。" }; },
      dispatch: (r) => logs.push(...r.logs),
      ...over,
    },
  };
};

describe("拾物叙事", () => {
  it("拾到饰物：请说书人写一段，落成正文", async () => {
    const d = deps();
    const item = { name: "羊脂玉坠", category: "accessory", quality: "紫", desc: "温润一枚", sixDim: { 悟性: 3 } };
    const text = await narrateGroundPickup(item, d.opts);
    expect(text).toContain("拾起");
    expect(d.calls[0].name).toBe("items.groundPickup");
    expect(d.calls[0].ctx.beat).toMatchObject({ name: "羊脂玉坠", category: "accessory", place: "琼隆古墟·对转铁索桥" });
    expect(d.calls[0].ctx.beat.tierFact).toMatch(/六档之四/);
    expect(d.logs[0]).toMatchObject({ t: "desc" });
  });
  it("拾到杂物不请；没配 API 不请；AI 失败只少正文", async () => {
    const d1 = deps();
    expect(await narrateGroundPickup({ name: "半袋青稞", category: "misc" }, d1.opts)).toBeNull();
    expect(d1.calls).toEqual([]);
    const d2 = deps({ canAsk: false });
    expect(await narrateGroundPickup({ name: "铁剑", category: "weapon" }, d2.opts)).toBeNull();
    const d3 = deps({ call: async () => ({ ok: false }) });
    expect(await narrateGroundPickup({ name: "铁剑", category: "weapon" }, d3.opts)).toBeNull();
    expect(d3.logs).toEqual([]);
  });
  it("事实行只排版：带名、类别、成色、长哪一维，不带数值", () => {
    const lines = groundPickupBeatLines(groundPickupBeat({ name: "羊脂玉坠", category: "accessory", quality: "紫", sixDim: { 悟性: 3 } }, state));
    expect(lines).toContain("物件：羊脂玉坠");
    expect(lines).toContain("类别：饰物");
    expect(lines).toMatch(/成色：\S+·六档之四/);
    expect(lines).toContain("佩用之后长：悟性");
    expect(lines).not.toMatch(/悟性\s*\+?\s*3/);
  });
});
