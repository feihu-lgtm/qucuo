// 野炊门面：起灶入口与篝火视图只读、空档给默认值。
import { describe, expect, it } from "vitest";
import { campSessionView, campStoveEntryView } from "./campView.js";
import { lightCampStove } from "../../domain/rules/kitchen/campCooking.js";

const base = { time: 90, room: { name: "贡措海" }, innerRoomName: null, flags: ["cook_milestone_10"], inv: [{ name: "竹编蒸笼（三层）" }], varTree: {} };

describe("野炊门面", () => {
  it("空档：不在野炊，给默认值；有便携锅在野外出起灶按钮", () => {
    expect(campSessionView({})).toMatchObject({ camping: false, guests: [], guestCap: 1, away: false, serviceBlocked: null });
    expect(campStoveEntryView(base)).toMatchObject({ label: "起灶", enabled: true });
    expect(campStoveEntryView({ ...base, inv: [] })).toBeNull();
  });
  it("野炊中：地点、锅名、来客空位、加分与挂牌灰因", () => {
    const res = lightCampStove(base);
    const s = { ...base, varTree: res.changes.varTree(base.varTree) };
    expect(campSessionView(s)).toMatchObject({
      camping: true, place: "贡措海", potName: "竹编蒸笼（三层）", guests: [], seatOpen: true, away: false, bonus: 5,
    });
    expect(campSessionView(s).serviceBlocked).toBeTruthy();
    expect(campSessionView({ ...s, room: { name: "大草甸" } }).away).toBe(true);
  });
});
