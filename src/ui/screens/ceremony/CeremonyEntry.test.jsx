// 切片 3 主干侧入口：只数仪程类盛事（跑马会期与已散席不算），优先指向本地那一场。
import { describe, expect, it } from "vitest";
import { runningCeremonyIds } from "./CeremonyEntry.jsx";

describe("runningCeremonyIds", () => {
  const vt = { 世界: { 盛事: {
    wedding_1: { kind: "ceremony", status: "running", cast: { district: "雅江" } },
    funeral_1: { kind: "ceremony", status: "running", cast: { district: "鱼定村" } },
    shou_1: { kind: "ceremony", status: "done", cast: { district: "鱼定村" } },
    paoma: { kind: "paomaFair", status: "running" },
  } } };
  it("计数与本地优先", () => {
    expect(runningCeremonyIds(vt, "鱼定村")).toEqual({ count: 2, first: "funeral_1", local: true });
    expect(runningCeremonyIds(vt, "天都镇")).toEqual({ count: 2, first: "wedding_1", local: false });
    expect(runningCeremonyIds({}, "x")).toEqual({ count: 0, first: null, local: false });
  });
});
