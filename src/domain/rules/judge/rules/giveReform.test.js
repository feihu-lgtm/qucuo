// 送礼改制验收（玩家钦定口径）：品阶打底/偏好+2/富贵薄礼减半/气头拒收
import { describe, it, expect } from "vitest";
import { handleGive } from "./give.js";

function makeJ({ inv, npc, angry = false, money = 0 }) {
  let fid = 0;
  return {
    roll: () => 0.99, // 改制后掷骰不再决定收拒——高骰也照收
    facts: [],
    notes: [],
    nextFactId: () => `F${++fid}`,
    inv,
    isDeliverGive: () => false,
    money: { run: money },
    varTree: { 角色: angry ? { [npc.name]: { 生气状态: { active: true } } } : {} },
    accept: { value: false },
    envelope: { playerInput: "" },
  };
}

const purpleGun = { id: "w1", name: "紫金火铳", category: "weapon", quality: "紫" };

describe("送礼改制", () => {
  it("紫阶武器送普通猎户：7 品阶 + 2 偏好命中（weapon）= 9，物件易主", () => {
    const npc = { name: "猎户老张", brief: "山中猎户" };
    const J = makeJ({ inv: [purpleGun], npc });
    handleGive(J, { target: npc.name, itemId: "w1" }, npc, 0, 0);
    const social = J.facts.find((f) => f.op === "MUTATE_SOCIAL");
    expect(J.accept.value).toBe(true);
    expect(J.facts.some((f) => f.op === "TRANSFER_ITEM")).toBe(true);
    expect(social.affectionDelta).toBe(9);
  });

  it("紫阶武器送无偏好普通人：净 7", () => {
    const npc = { name: "路人甲", brief: "闲汉" };
    const J = makeJ({ inv: [purpleGun], npc });
    handleGive(J, { target: npc.name, itemId: "w1" }, npc, 0, 0);
    expect(J.facts.find((f) => f.op === "MUTATE_SOCIAL").affectionDelta).toBe(7);
  });

  it("无品阶杂物按价位带取值（薄礼1/寻常2/厚礼4/重金6）", () => {
    const npc = { name: "路人甲", brief: "闲汉" };
    const cheap = { id: "c1", name: "野浆果", category: "misc" }; // 无品阶，价低
    const J = makeJ({ inv: [cheap], npc });
    handleGive(J, { target: npc.name, itemId: "c1" }, npc, 0, 0);
    const delta = J.facts.find((f) => f.op === "MUTATE_SOCIAL").affectionDelta;
    expect([1, 2, 4, 6]).toContain(delta);
  });

  it("气头上拒收：物件未易主、零好感、零签发", () => {
    const npc = { name: "猎户老张", brief: "山中猎户" };
    const J = makeJ({ inv: [purpleGun], npc, angry: true });
    handleGive(J, { target: npc.name, itemId: "w1" }, npc, 0, 0);
    expect(J.accept.value).toBeFalsy();
    expect(J.facts.filter((f) => f.op === "TRANSFER_ITEM")).toHaveLength(0);
    expect(J.facts.filter((f) => f.op === "MUTATE_SOCIAL")).toHaveLength(0);
    expect(J.notes.join()).toContain("未易主");
  });

  it("薄礼送富贵人家分量减半保底1", () => {
    const npc = { name: "土司本人", brief: "鱼定土司" };
    const cheap = { id: "c1", name: "野浆果", category: "misc" };
    const J = makeJ({ inv: [cheap], npc });
    handleGive(J, { target: npc.name, itemId: "c1" }, npc, 0, 0);
    const delta = J.facts.find((f) => f.op === "MUTATE_SOCIAL").affectionDelta;
    // 薄礼 1 减半 floor=0 保底 1——心意仍在但分量最轻
    expect(delta).toBeLessThanOrEqual(1);
    expect(delta).toBeGreaterThanOrEqual(1);
  });

  it("兽类只收物不涨好感", () => {
    const npc = { name: "雪豹", beast: true };
    const J = makeJ({ inv: [purpleGun], npc });
    handleGive(J, { target: npc.name, itemId: "w1" }, npc, 0, 0);
    expect(J.facts.some((f) => f.op === "TRANSFER_ITEM")).toBe(true);
    expect(J.facts.filter((f) => f.op === "MUTATE_SOCIAL")).toHaveLength(0);
  });
});
