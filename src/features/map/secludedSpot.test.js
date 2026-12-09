// K6 小尾巴：私密胜景专属交互栏——只在胜景里出；并肩赏景回气血、同伴好感 +2；有定情记录才亮专属 CG。
import { describe, expect, it } from "vitest";
import { admireTogether, secludedSpotView } from "./secludedSpot.js";

const cs = { adv_yuanduoduo: { unlocked: true, active: true, label: "元朵朵", data: { name: "元朵朵" } } };
const at = (extra = {}) => ({ room: { name: "雪山派" }, innerRoomName: "瑶池暖泉", companionState: cs, char: { hp: [50, 100] }, varTree: { 角色: { 元朵朵: { 好感度: 70 } } }, ...extra });

describe("私密胜景交互栏", () => {
  it("只在胜景里出；带着同伴才有并肩赏景", () => {
    expect(secludedSpotView({ ...at(), innerRoomName: "山门" })).toBeNull();
    expect(secludedSpotView(at())).toMatchObject({ district: "雪山派", room: "瑶池暖泉", mate: "元朵朵", cg: null });
    expect(secludedSpotView(at({ companionState: {} })).mate).toBeNull();
  });

  it("并肩赏景：回一成气血、同伴好感 +2，事实行写明在哪与谁", () => {
    const res = admireTogether(at());
    expect(res.changes.char.hp).toEqual([60, 100]);
    expect(res.changes.varTree.角色.元朵朵.好感度).toBe(72);
    expect(res.settle).toContain("雪山派·瑶池暖泉");
    expect(admireTogether(at({ companionState: {} })).changes).toBeUndefined();
  });

  it("同伴有定情记录才亮专属 CG", () => {
    const v = secludedSpotView(at({ varTree: { 角色: {}, 世界: { 定情: { adv_yuanduoduo: { cgId: "duoduo_yaochi" } } } } }));
    expect(v.cg).toEqual({ npcId: "adv_yuanduoduo", cgId: "duoduo_yaochi" });
  });
});
