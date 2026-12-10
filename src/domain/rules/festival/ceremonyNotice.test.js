// 盛事开张告示：首跑只锚不补；新开一场照实记一行（谁家、什么事、在哪、去赴宴还是吊唁），指向「行程」；
// 同一场不重复告示；散席或不受支持的种类不告示。显示名：满月酒写哪家。
import { describe, expect, it } from "vitest";
import { ceremonyNoticeRule, runningCeremonyIds } from "./ceremonyNotice.js";
import { ceremonyTitle } from "./ceremonyKinds.js";

const world = (盛事) => ({ varTree: { 世界: { 盛事 } }, room: { name: "鱼定村" } });
const shou = { kind: "ceremony", status: "running", cast: { kind: "shou", district: "雅江", protagonist: "老道士" } };
const funeral = { kind: "ceremony", status: "running", cast: { kind: "funeral", district: "鱼定村", deceased: "丹增" } };

function step(state, prevState) {
  const previousDeps = prevState ? ceremonyNoticeRule.deps(prevState) : undefined;
  return ceremonyNoticeRule.run(state, { firstRun: !prevState, previousDeps });
}

describe("盛事开张告示", () => {
  it("首跑不补告示", () => {
    expect(step(world({ shou_1: shou }))).toBeNull();
  });

  it("新开一场记一行事实，指向行程；人在当地写「就在」，白事写吊唁", () => {
    const before = world({});
    const res = step(world({ shou_1: shou, funeral_1: funeral }), before);
    const lines = res.logs.map((l) => l.text);
    expect(res.logs.every((l) => l.t === "sys")).toBe(true);
    expect(lines).toContain("  〔盛事〕丹增的白事就在鱼定村开办，可去吊唁。详见右栏「行程」。");
    expect(lines).toContain("  〔盛事〕老道士的寿宴在雅江开办，可去赴宴。详见右栏「行程」。");
  });

  it("已告示过的、散席的、不受支持的种类都不再告示", () => {
    const prev = world({ shou_1: shou });
    expect(step(world({ shou_1: shou }), prev)).toBeNull();
    expect(step(world({ shou_1: { ...shou, status: "done" } }), prev)).toBeNull();
    expect(runningCeremonyIds(world({ x: { kind: "ceremony", status: "running", cast: { kind: "cookoff", district: "雅江" } } }).varTree)).toEqual([]);
  });

  it("满月酒的显示名写哪家", () => {
    expect(ceremonyTitle("manyue_1", { cast: { kind: "manyue", coupleNames: ["甲", "乙"] } })).toBe("甲、乙家的满月酒");
  });
});
