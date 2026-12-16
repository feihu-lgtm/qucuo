// 路程：外层每程、内层每步各一格（一个小时 = 半个时辰）；出内层回锚点不另计；未解锁的此路未通。
import { describe, expect, it } from "vitest";
import { innerHops, isDistrictOpen, outerLegs, ticksToShichen, travelTicks } from "./travelDistance.js";

const here = { district: "鱼定村", inner: "村口" };

describe("travelTicks", () => {
  it("同据点按内层步数算；就在这间是 0", () => {
    expect(travelTicks(here, { district: "鱼定村", inner: "村口" })).toBe(0);
    expect(travelTicks(here, { district: "鱼定村", inner: "老孙饭馆" })).toBe(1);
    expect(innerHops("鱼定村", "村口", "老孙饭馆")).toBe(1);
  });

  it("上锁的内层房走不到，返回 null", () => {
    expect(travelTicks(here, { district: "鱼定村", inner: "灶房" })).toBeNull();
  });

  it("跨据点 = 外层程数 + 目标据点从锚点进去的步数；人在内层深处出据点不另计", () => {
    const legs = outerLegs("鱼定村", "锦官城");
    expect(legs).toBeGreaterThan(0);
    expect(travelTicks(here, { district: "锦官城" })).toBe(legs);
    expect(travelTicks({ district: "鱼定村", inner: "老孙饭馆" }, { district: "锦官城" })).toBe(legs);
  });

  it("未解锁的据点此路未通；解锁旗立了就通", () => {
    expect(isDistrictOpen("黑风寨", {})).toBe(false);
    expect(travelTicks(here, { district: "黑风寨" })).toBeNull();
    expect(isDistrictOpen("鱼定村", {})).toBe(true);
  });
});

describe("ticksToShichen", () => {
  it("格数写成时辰", () => {
    expect([0, 1, 2, 3, 4, 5, 24, null].map(ticksToShichen)).toEqual([
      "就在此处", "半个时辰", "一个时辰", "一个半时辰", "两个时辰", "两个半时辰", "十二个时辰", "此路未通",
    ]);
  });
});
