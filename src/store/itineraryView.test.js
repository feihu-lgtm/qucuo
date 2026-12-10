// MAIL-1 行程视图：约会单（kind 缺省 date）+ 在办盛事；顶部分组 arrived 优先、12 时辰（24 格）内 pending、至多 3 条；
// 时间口径：存档是「格」，一日 24 格 = 12 时辰，2 格合 1 时辰；
// 色调 soon / late / arrived / missed；分号驻店钉点与已婉拒、过期过久的不列。
import { describe, expect, it } from "vitest";
import { itineraryView, ITINERARY_TOP_MAX, ticksToShichen } from "./itineraryView.js";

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
      rdv("p1", { arriveAt: T + 10 }), rdv("p2", { arriveAt: T + 4 }), rdv("p3", { arriveAt: T + 24 }),
      rdv("wait", { status: "arrived", arriveAt: T - 2 }),
    ];
    const v = itineraryView(st(list));
    expect(v.top.map((i) => i.id)).toEqual(["wait", "p2", "p1"]);
    expect(v.top).toHaveLength(ITINERARY_TOP_MAX);
    expect(v.topOverflow).toBe(1);
    expect(v.all.some((i) => i.id === "far")).toBe(true);
  });
  it("色调：6 时辰（12 格）内 soon；等候时段内人不在约定处 late、人在 arrived；missed 保留 3 日（72 格）后收起", () => {
    const list = [
      rdv("soon", { arriveAt: T + 4 }),
      rdv("normal", { arriveAt: T + 14 }),
      rdv("late", { status: "arrived", arriveAt: T - 1 }),
      rdv("miss", { status: "missed", endedAt: T - 10 }),
      rdv("old", { status: "missed", endedAt: T - 100 }),
    ];
    const tones = Object.fromEntries(itineraryView(st(list)).all.map((i) => [i.id, i.tone]));
    expect(tones).toEqual({ soon: "soon", normal: "normal", late: "late", miss: "missed" });
    const there = itineraryView(st([rdv("here", { status: "arrived", arriveAt: T - 1 })], { room: { name: "锦官城" } }));
    expect(there.all[0].tone).toBe("arrived");
  });
  it("邀约会面挂支线；知道的在办盛事作赴宴 / 吊唁列入完整行程、不占顶部；不知道的不列", () => {
    const v = itineraryView({
      ...st([rdv("inv", { kind: "invite", questId: "q_tiger", arriveAt: T + 3 })]),
      varTree: { 世界: {
        约会: [rdv("inv", { kind: "invite", questId: "q_tiger", arriveAt: T + 3 }), rdv("letter", { kind: "feast", ceremonyId: "funeral_1", npcName: "卓玛" })],
        盛事知悉: { wedding_1: { via: "目睹" } },
        盛事: {
          unknown_1: { kind: "ceremony", status: "running", cast: { kind: "shou", district: "锦官城", protagonist: "某人" }, clock: { stageStartHour: 90 } },
          wedding_1: { kind: "ceremony", status: "running", cast: { district: "雅江", couple: ["甲", "乙"] }, clock: { stageStartHour: 90 } },
          funeral_1: { kind: "ceremony", status: "running", cast: { kind: "funeral", district: "天都镇", deceased: "丹增" }, clock: { stageStartHour: 95 } },
          done_1: { kind: "ceremony", status: "done", cast: { district: "x" } },
        },
      } },
    });
    expect(v.top.map((i) => [i.id, i.kindLabel, i.questId])).toEqual([["inv", "邀约会面", "q_tiger"]]);
    expect(v.all.filter((i) => i.source === "ceremony").map((i) => [i.kindLabel, i.place, i.knownVia, i.knownFrom])).toEqual([["赴宴", "雅江", "目睹", ""], ["吊唁", "天都镇", "书信", "卓玛"]]);
    // 请柬落下的约并进盛事那一条，不另列
    expect(v.all.some((i) => i.id === "letter")).toBe(false);
  });
  it("旧档没有约会与盛事：空列表不炸", () => {
    expect(itineraryView({ time: 0, varTree: {} })).toEqual({ top: [], topOverflow: 0, all: [], count: 0 });
  });
  it("24 格边界（Review 修）：飞鸽约人 24 格后到 = 12 时辰——显示 12 时辰、进顶部、尚不标黄；12 格 = 6 时辰标黄、13 格不标", () => {
    expect([ticksToShichen(24), ticksToShichen(25), ticksToShichen(12), ticksToShichen(13), ticksToShichen(1), ticksToShichen(0), ticksToShichen(-3)]).toEqual([12, 13, 6, 7, 1, 0, 0]);
    const v = itineraryView(st([
      rdv("d24", { arriveAt: T + 24, leaveAt: T + 48 }),
      rdv("d26", { arriveAt: T + 26, leaveAt: T + 50 }),
      rdv("d12", { arriveAt: T + 12 }),
      rdv("d13", { arriveAt: T + 13 }),
    ]));
    const by = Object.fromEntries(v.all.map((i) => [i.id, i]));
    expect(by.d24).toMatchObject({ hoursLeft: 12, hoursToEnd: 24, tone: "normal", startAt: T + 24 });
    expect(by.d26.hoursLeft).toBe(13);
    expect(v.top.map((i) => i.id)).toEqual(["d12", "d13", "d24"]);
    expect([by.d12.tone, by.d13.tone]).toEqual(["soon", "normal"]);
  });
});
