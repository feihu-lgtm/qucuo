// MAIL-1 行程视图：约会单（kind 缺省 date）+ 在办盛事；顶部分组 arrived 优先、12 时辰内 pending、至多 3 条；
// 色调 soon / late / arrived / missed；分号驻店钉点与已婉拒、过期过久的不列。
import { describe, expect, it } from "vitest";
import { itineraryView, ITINERARY_TOP_MAX } from "./itineraryView.js";

const T = 100;
const rdv = (id, extra = {}) => ({ id, npcName: id, district: "锦官城", inner: null, sentAt: 80, arriveAt: T + 10, leaveAt: T + 34, status: "pending", ...extra });
const st = (list, patch = {}) => ({ time: T, room: { name: "鱼定村" }, innerRoomName: null, varTree: { 世界: { 约会: list } }, ...patch });

describe("itineraryView", () => {
  it("老约会无 kind 视作 date；分号驻店钉点、已婉拒的不列", () => {
    const v = itineraryView(st([rdv("a"), { ...rdv("shop"), shopKey: "tiandu" }, rdv("no", { answer: "decline" })]));
    expect(v.all.map((i) => [i.id, i.kind, i.kindLabel])).toEqual([["a", "date", "约会"]]);
  });
  it("顶部：arrived 全收 + 12 时辰内 pending，arrived 在前，至多 3 条，超出给条数", () => {
    const list = [
      rdv("far", { arriveAt: T + 30 }),
      rdv("p1", { arriveAt: T + 5 }), rdv("p2", { arriveAt: T + 2 }), rdv("p3", { arriveAt: T + 12 }),
      rdv("wait", { status: "arrived", arriveAt: T - 2 }),
    ];
    const v = itineraryView(st(list));
    expect(v.top.map((i) => i.id)).toEqual(["wait", "p2", "p1"]);
    expect(v.top).toHaveLength(ITINERARY_TOP_MAX);
    expect(v.topOverflow).toBe(1);
    expect(v.all.some((i) => i.id === "far")).toBe(true);
  });
  it("色调：6 时辰内 soon；等候时段内人不在约定处 late、人在 arrived；missed 保留 3 日后收起", () => {
    const list = [
      rdv("soon", { arriveAt: T + 4 }),
      rdv("normal", { arriveAt: T + 9 }),
      rdv("late", { status: "arrived", arriveAt: T - 1 }),
      rdv("miss", { status: "missed", endedAt: T - 10 }),
      rdv("old", { status: "missed", endedAt: T - 100 }),
    ];
    const tones = Object.fromEntries(itineraryView(st(list)).all.map((i) => [i.id, i.tone]));
    expect(tones).toEqual({ soon: "soon", normal: "normal", late: "late", miss: "missed" });
    const there = itineraryView(st([rdv("here", { status: "arrived", arriveAt: T - 1 })], { room: { name: "锦官城" } }));
    expect(there.all[0].tone).toBe("arrived");
  });
  it("邀约会面挂支线；在办盛事作赴宴 / 吊唁列入完整行程、不占顶部", () => {
    const v = itineraryView({
      ...st([rdv("inv", { kind: "invite", questId: "q_tiger", arriveAt: T + 3 })]),
      varTree: { 世界: {
        约会: [rdv("inv", { kind: "invite", questId: "q_tiger", arriveAt: T + 3 })],
        盛事: {
          wedding_1: { kind: "ceremony", status: "running", cast: { district: "雅江", couple: ["甲", "乙"] }, clock: { stageStartHour: 90 } },
          funeral_1: { kind: "ceremony", status: "running", cast: { kind: "funeral", district: "天都镇", deceased: "丹增" }, clock: { stageStartHour: 95 } },
          done_1: { kind: "ceremony", status: "done", cast: { district: "x" } },
        },
      } },
    });
    expect(v.top.map((i) => [i.id, i.kindLabel, i.questId])).toEqual([["inv", "邀约会面", "q_tiger"]]);
    expect(v.all.filter((i) => i.source === "ceremony").map((i) => [i.kindLabel, i.place])).toEqual([["赴宴", "雅江"], ["吊唁", "天都镇"]]);
  });
  it("旧档没有约会与盛事：空列表不炸", () => {
    expect(itineraryView({ time: 0, varTree: {} })).toEqual({ top: [], topOverflow: 0, all: [], count: 0 });
  });
});
