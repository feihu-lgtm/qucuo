// 起灶统一 W1-G：工坊只读门面（workshopSlotsView / workshopSummaryView）单测
import { describe, expect, it } from "vitest";
import { workshopSlotsView, workshopSummaryView } from "./workshopView.js";

describe("workshopView 工坊只读门面", () => {
  it("空档返回五坊空槽与零熟槽", () => {
    expect(workshopSlotsView({})).toEqual({ slots: [] });
    const s = workshopSummaryView({});
    expect(s.totalSlots).toBe(0);
    expect(s.readyTotal).toBe(0);
    expect(Object.keys(s.byWorkshop)).toEqual(["cellar", "garden", "eaves", "braise", "coldcellar"]);
    expect(s.byWorkshop.cellar.cap).toBe(3);
    expect(s.byWorkshop.cellar.full).toBe(false);
  });

  it("按五坊聚合活跃槽与成熟槽并计算满槽标志", () => {
    const state = {
      varTree: {
        世界: {
          工坊: {
            slots: [
              { id: "s1", workshopId: "cellar", craftId: "cellar_rice_wine", beatsDone: 2, targetBeats: 2 },
              { id: "s2", workshopId: "cellar", craftId: "cellar_yellow_wine", beatsDone: 1, targetBeats: 4 },
              { id: "s3", workshopId: "cellar", craftId: "cellar_cloudy_wine", beatsDone: 3, targetBeats: 3 },
              { id: "s4", workshopId: "eaves", craftId: "eaves_cured_pork", beatsDone: 5, targetBeats: 4 },
            ],
          },
        },
      },
    };
    const s = workshopSummaryView(state);
    expect(s.totalSlots).toBe(4);
    expect(s.readyTotal).toBe(3);
    expect(s.byWorkshop.cellar.count).toBe(3);
    expect(s.byWorkshop.cellar.readyCount).toBe(2);
    expect(s.byWorkshop.cellar.activeCount).toBe(1);
    expect(s.byWorkshop.cellar.full).toBe(true);
    expect(s.byWorkshop.eaves.readyCount).toBe(1);
    expect(s.byWorkshop.eaves.slots[0].beatStatus.state).toBe("aged");
  });
});
