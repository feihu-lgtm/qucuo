// 借灶线门面（src/store/kitchen/borrowView.js）单测。
import { describe, expect, it } from "vitest";
import { atCellarView, borrowDetailView, borrowStateView, frontRoomView } from "./borrowView.js";

describe("borrowView 门面", () => {
  it("borrowStateView 保持契约形状，borrowDetailView 聚合规则与试探结果", () => {
    expect(borrowStateView({}, "kitchen_laosun")).toEqual({ borrowed: false, pending: false });
    const detail = borrowDetailView({ char: { money: 20 }, varTree: { 世界: {} } }, "kitchen_laosun");
    expect(detail.borrowed).toBe(false);
    expect(detail.pending).toBe(false);
    expect(detail.rule.id).toBe("kitchen_laosun");
    expect(detail.probe).toMatchObject({ ok: true, status: "eligible", via: "fee", cost: 10 });
  });

  it("frontRoomView 透传显式前屋与兜底前屋", () => {
    expect(frontRoomView("kitchen_zuixian")).toBe("醉仙楼");
    expect(frontRoomView("kitchen_xibian", "鱼定村")).toBe("起居室");
    expect(frontRoomView("unknown")).toBeNull();
  });

  it("atCellarView 透传溪边小屋灶房与灶棚的石窖门面判定", () => {
    expect(atCellarView({ room: { name: "鱼定村" }, innerRoomName: "灶房" })).toBe(true);
    expect(atCellarView({ room: { name: "鱼定村" }, innerRoomName: "灶棚" })).toBe(true);
    expect(atCellarView({ room: { name: "鱼定村" }, innerRoomName: "菜园子" })).toBe(false);
    expect(atCellarView({ room: { name: "天都镇" }, innerRoomName: "灶棚" })).toBe(false);
  });
});
