// 灶上分赠门面与处理器（起灶统一 W4-1）：只在可分赠的灶前出卡；拒绝只出一句 err 行、零状态；成功经 dispatch 落账。
import { describe, expect, it, vi } from "vitest";
import { createShareKitchenHandlers, shareDishResult } from "./useShareKitchenLineHandlers.js";
import { shareKitchenView } from "../../../store/kitchen/shareKitchenView.js";

const mk = (stove = {}) => ({
  char: { hp: [40, 100], money: 7 }, inv: [], time: 100,
  varTree: { 世界: { 驻灶: { atStove: true, service: "open", venueId: "kitchen_gaibang_zhoupeng", queue: [], dishStore: [
    { seq: 3, name: "青稞糊糊", materials: ["青稞"], techniqueId: "煮", base: 60, portions: 2 },
    { seq: 4, name: "野葱饼", materials: ["野葱"], techniqueId: "烙", base: 55, portions: 1 },
  ], ...stove } } },
});

describe("灶上分赠门面与处理器", () => {
  it("门面只在破庙大灶前出卡，列出菜库", () => {
    expect(shareKitchenView(mk())).toMatchObject({ available: true, faction: "丐帮三星分舵", rep: 4 });
    expect(shareKitchenView(mk()).dishes.map((d) => d.name)).toEqual(["青稞糊糊", "野葱饼"]);
    expect(shareKitchenView(mk({ venueId: "x" })).available).toBe(false);
    expect(shareKitchenView({}).available).toBe(false);
  });
  it("拒绝只出一句 err 行；成功经 dispatch 落账并带 feature", () => {
    expect(shareDishResult(mk(), 99)).toMatchObject({ ok: false, result: { changes: {}, logs: [{ t: "err" }] } });
    const dispatch = vi.fn();
    const api = createShareKitchenHandlers({ getState: () => mk(), dispatch });
    expect(api.handleShareDish(4)).toEqual({ ok: true });
    expect(dispatch).toHaveBeenCalledWith(expect.objectContaining({ changes: expect.any(Object) }), { feature: "kitchen.shareDish" });
    expect(api.handleShareDish(99)).toMatchObject({ ok: false });
  });
});
