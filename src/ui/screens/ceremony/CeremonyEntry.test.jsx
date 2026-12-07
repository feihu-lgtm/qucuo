// 切片 3 主干侧入口：只数仪程类盛事（跑马会期与已散席不算），优先指向本地那一场。
import { describe, expect, it } from "vitest";
import { runningCeremonyIds } from "./CeremonyEntry.jsx";

describe("runningCeremonyIds", () => {
  const vt = { 世界: { 盛事: {
    wedding_1: { kind: "ceremony", status: "running", cast: { couple: ["甲", "乙"], district: "雅江" } },
    funeral_1: { kind: "ceremony", status: "running", cast: { kind: "funeral", district: "鱼定村" } },
    shou_1: { kind: "ceremony", status: "done", cast: { district: "鱼定村" } },
    paoma: { kind: "paomaFair", status: "running" },
  } } };
  it("计数与本地优先", () => {
    expect(runningCeremonyIds(vt, "鱼定村")).toEqual({ count: 2, first: "funeral_1", local: true });
    expect(runningCeremonyIds(vt, "天都镇")).toEqual({ count: 2, first: "wedding_1", local: false });
    expect(runningCeremonyIds({}, "x")).toEqual({ count: 0, first: null, local: false });
  });
  it("本地只有厨艺大赛、远地有合法喜事：大赛不计，入口指向远地喜事（Review 修）", () => {
    const tree = { 世界: { 盛事: {
      cookoff_1: { kind: "ceremony", status: "running", cast: { kind: "cookoff", district: "鱼定村" } },
      wedding_9: { kind: "ceremony", status: "running", cast: { couple: ["甲", "乙"], district: "雅江" } },
    } } };
    expect(runningCeremonyIds(tree, "鱼定村")).toEqual({ count: 1, first: "wedding_9", local: false });
  });
});

import { openCeremony, sessionUiStore } from "../../../store/sessionUiStore.js";

describe("openCeremony 手机端切回中栏（Review 修）", () => {
  it("手机端打开盛事界面时切到中栏；桌面端不动栏位", () => {
    sessionUiStore.setState({ isMobile: true, mobileColumn: "right", ceremonyOpenId: null });
    openCeremony("wedding_1");
    expect(sessionUiStore.getState()).toMatchObject({ ceremonyOpenId: "wedding_1", mobileColumn: "center" });
    sessionUiStore.setState({ isMobile: false, mobileColumn: "right" });
    openCeremony("wedding_2", "organizer");
    expect(sessionUiStore.getState()).toMatchObject({ ceremonyOpenId: "wedding_2", ceremonyEntrance: "organizer", mobileColumn: "right" });
  });
});
