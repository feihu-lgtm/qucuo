// 复审（PR 996）：两张捎信委托的信同名时，递哪一封就推进哪一张，交差扣的也是那一封。
import { describe, expect, it } from "vitest";
import { completeCommissionDeliver } from "./logic.js";

const snap = (target) => ({ radiant: true, kind: "deliver", giver: "老孙", target: { name: target, district: "鱼定村" }, deliverItem: { name: "老孙托带的信" }, boardDistrict: "鱼定村", title: "捎信" });

describe("同名书信", () => {
  it("交差只扣带本委托编号的那一封，另一封留着", () => {
    const state = {
      room: { name: "鱼定村", npcs: [{ name: "阿甲" }] }, innerRoomName: null, flags: [], char: {},
      inv: [{ id: "l1", name: "老孙托带的信", commissionId: "rc_b" }, { id: "l2", name: "老孙托带的信", commissionId: "rc_a" }],
      questProgress: { rc_a: { active: true, count: 0, snapshot: snap("阿甲") }, rc_b: { active: true, count: 0, snapshot: snap("阿乙") } },
    };
    const res = completeCommissionDeliver(state, "rc_a");
    expect(res.changes.inv.map((i) => i.id)).toEqual(["l1"]);
  });
});
