import { describe, expect, it } from "vitest";
import { temperamentOf } from "./temperament.js";
import { ADVENTURER_IP_BY_NAME } from "../../data/adventurers/adventurersIP.js";
import { borrowCandidates, borrowPersuadeSpec } from "./streetCrime.js";

describe("请人出手看性情", () => {
  it("荆棘嫉恶如仇", () => {
    expect(temperamentOf(ADVENTURER_IP_BY_NAME.荆棘).label).toBe("嫉恶如仇");
  });
  it("按性格、来历、类型归类；都不沾是寻常人", () => {
    expect(temperamentOf({ personality: "胆小怕事，见血就晕" }).label).toBe("胆小怕事");
    expect(temperamentOf({ personality: "锱铢必较的生意人" }).label).toBe("无利不起早");
    expect(temperamentOf({ archetype: "chivalrous" }).label).toBe("嫉恶如仇");
    expect(temperamentOf({ personality: "爱吃甜食" }).label).toBe("寻常人");
  });
  it("嫉恶如仇的更易请动，说服心结与突破口随性情走", () => {
    const active = { id: "c1", since: 1, perp: "恶徒", victim: "苏唐", district: "鱼定村", inner: null };
    const state = { char: { special: { 魅力: 5, 智谋: 5 } }, room: { name: "鱼定村", npcs: [
      { name: "恶徒", levelCap: 2 }, { name: "苏唐" },
      { name: "侠客甲", levelCap: 2, personality: "嫉恶如仇" }, { name: "胆小乙", levelCap: 2, personality: "胆小怕事" },
    ] }, varTree: {} };
    const list = borrowCandidates(state, active);
    const odds = Object.fromEntries(list.map((c) => [c.name, c.odds]));
    expect(odds.侠客甲).toBeGreaterThan(odds.胆小乙);
    expect(list.find((c) => c.name === "侠客甲").temper).toBe("嫉恶如仇");
    const spec = borrowPersuadeSpec(state, active, "侠客甲");
    expect(spec.knot).toContain("嫉恶如仇");
    expect(spec.resistance).toBe(1);
    expect(borrowPersuadeSpec(state, active, "胆小乙").knot).toContain("怕惹祸上身");
  });
});
