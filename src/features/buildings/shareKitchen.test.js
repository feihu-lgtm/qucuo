// 灶上分赠（起灶统一 W4-1 迁入）：只在丐帮破庙大灶前、菜库里有那道菜时成；整锅移出菜库，声誉与好感入账，
// 银两、气血、背包不动；别的灶、野炊、不在灶前一律零状态拒绝。
import { describe, expect, it } from "vitest";
import { SHARE_KITCHENS, shareStoredDish, stoveShareRuleOf } from "./shareKitchen.js";
import { shareKitchenView } from "../../store/kitchen/shareKitchenView.js";
import { shareDishResult } from "../../app/hooks/kitchen/useShareKitchenLineHandlers.js";

const ZP = "kitchen_gaibang_zhoupeng";
const mk = (stove = {}, extra = {}) => ({
  char: { hp: [40, 100], money: 7 }, inv: ["碗"], time: 100,
  varTree: {
    世界: { 驻灶: { atStove: true, service: "open", venueId: ZP, queue: [], dishStore: [
      { seq: 3, name: "青稞糊糊", materials: ["青稞"], techniqueId: "煮", base: 60, portions: 2 },
      { seq: 4, name: "野葱饼", materials: ["野葱"], techniqueId: "烙", base: 55, portions: 1 },
    ], ...stove } },
    角色: { 严九斤: { 好感度: 30 } },
  },
  ...extra,
});

describe("灶上分赠", () => {
  it("破庙大灶前分出一道：整锅移出菜库，声誉 +4，严九斤累加、白婶起底后加", () => {
    const state = mk();
    const res = shareStoredDish(state, 3);
    const vt = res.changes.varTree(state.varTree);
    expect(vt.世界.驻灶.dishStore.map((d) => d.seq)).toEqual([4]);
    expect(vt.角色.严九斤.好感度).toBe(32);
    expect(vt.角色.白婶.好感度).toBeGreaterThan(2);
    expect(JSON.stringify(vt)).toContain("丐帮三星分舵");
    expect(Object.keys(res.changes)).toEqual(["varTree"]); // 银两、气血、背包不动
    expect(res.logs[0].text).toContain("「青稞糊糊」2 份没舍得吃");
    expect(res.logs[1].text).toContain(`声誉 +${SHARE_KITCHENS[ZP].rep}`);
  });

  it("别的灶、野炊、不在灶前、菜不在库：零状态拒绝", () => {
    expect(shareStoredDish(mk({ venueId: "kitchen_laosun" }), 3).refuse).toBeTruthy();
    expect(shareStoredDish(mk({ scene: { kind: "camp" } }), 3).refuse).toBeTruthy();
    expect(shareStoredDish(mk({ atStove: false }), 3).refuse).toBeTruthy();
    expect(shareStoredDish(mk(), 99).refuse).toBe("菜库里没有这道菜");
    expect(stoveShareRuleOf({})).toBeNull();
  });

  it("门面与处理器结果：只在可分赠的灶前出卡，拒绝只出一句 err 行", () => {
    expect(shareKitchenView(mk())).toMatchObject({ available: true, faction: "丐帮三星分舵", rep: 4 });
    expect(shareKitchenView(mk()).dishes.map((d) => d.name)).toEqual(["青稞糊糊", "野葱饼"]);
    expect(shareKitchenView(mk({ venueId: "x" })).available).toBe(false);
    const bad = shareDishResult(mk(), 99);
    expect(bad).toMatchObject({ ok: false, result: { changes: {}, logs: [{ t: "err" }] } });
    expect(shareDishResult(mk(), 4).ok).toBe(true);
  });
});
