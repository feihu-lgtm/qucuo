// 起灶统一 W3-4（QZ-7.4）野炊文案回归锁：事实行写人写地写锅写菜、不用账房腔与 ✦ 记号；
// 说书人提示词系统段来自 src/copy 单源、禁用套话写明在规矩里、事实只收已发生的。
import { describe, expect, it } from "vitest";
import {
  CAMP_PROMPT_PHASES, CAMP_REFUSE, buildCampNarrationPrompt, campAwayLine, campClockLabel, campCookLine,
  campCookOutLine, campExtinguishLine, campGuestLine, campLightLine, campPlaceLabel, campPotMissing, campPotRefuse,
} from "./campCookingCopy.js";

const MECHANICAL = /系统|落账|判定|判签|✦|实评|结算|事实：/;

describe("野炊事实行", () => {
  it("四个时刻都点名地、锅、菜、人，且不带账房腔", () => {
    const lines = [
      campLightLine({ place: "大草甸", potName: "铜吊壶" }),
      campCookLine({ potName: "铜吊壶", dishName: "豆腐汤", portions: 2, bonus: 5, packed: ["旧菜"] }),
      campCookLine({ potName: "铜吊壶", dishName: "豆腐汤" }),
      campCookOutLine({ potName: "铜吊壶", dishName: "豆腐汤", use: "pack" }),
      campCookOutLine({ potName: "铜吊壶", dishName: "豆腐汤", use: "gift" }),
      campCookOutLine({ potName: "铜吊壶", dishName: "豆腐汤", use: "eat" }),
      campGuestLine({ guest: "夜行人" }),
      campExtinguishLine({ potName: "铜吊壶", packed: ["豆腐汤", "烤饼"], guests: ["夜行人"] }),
      campExtinguishLine({ potName: "铜吊壶" }),
      campAwayLine({ place: "大草甸", packed: ["豆腐汤"] }),
      campAwayLine({ place: "大草甸" }),
    ];
    for (const line of lines) {
      expect(line.startsWith("  ")).toBe(true);
      expect(line).not.toMatch(MECHANICAL);
      expect(line.endsWith("。")).toBe(true);
    }
    expect(lines[0]).toContain("大草甸");
    expect(lines[1]).toContain("多得 5 分");
    expect(lines[1]).toContain("旧菜");
    expect(lines[2]).not.toContain("多得");
    expect(lines[7]).toContain("豆腐汤、烤饼");
    expect(lines[7]).toContain("夜行人");
  });
  it("拒绝原因是大白话，锅名带进原因里", () => {
    for (const text of Object.values(CAMP_REFUSE)) expect(text).not.toMatch(MECHANICAL);
    expect(campPotRefuse("熊山陶炖罐")).toContain("熊山陶炖罐");
    expect(campPotMissing("铜吊壶")).toContain("铜吊壶");
    expect(campPotRefuse()).toContain("这口锅");
  });
  it("地点与时辰标签", () => {
    expect(campPlaceLabel("鱼定村", "后山竹林")).toBe("鱼定村·后山竹林");
    expect(campPlaceLabel(null, null)).toBe("荒野");
    expect(campClockLabel(0)).toBe("子初");
    expect(campClockLabel(24 * 2 + 19)).toBe("酉正");
  });
});

describe("野炊说书人提示词", () => {
  it("四个阶段各有落笔点，系统段来自单源文案并写明禁用套话与「」规矩", () => {
    expect(CAMP_PROMPT_PHASES).toEqual(["light", "cook", "guest", "extinguish"]);
    for (const phase of CAMP_PROMPT_PHASES) {
      const p = buildCampNarrationPrompt({ phase, time: 24 * 3 + 18, district: "大草甸", potName: "铜吊壶" });
      expect(p.kind).toBe(`camp.${phase}`);
      expect(p.title).toContain("大草甸");
      expect(p.userPrompt).toContain(p.facts);
      expect(p.systemPrompt).toContain("香气四溢");
      expect(p.systemPrompt).toContain("「」");
    }
    expect(buildCampNarrationPrompt({ phase: "乱写" }).kind).toBe("camp.light");
  });
  it("事实只收给了的：没来客写无，菜与打包按给的写", () => {
    const empty = buildCampNarrationPrompt({ phase: "light", district: "大草甸" });
    expect(empty.facts).toContain("火边来客：无");
    expect(empty.facts).not.toContain("这道菜");
    const full = buildCampNarrationPrompt({
      phase: "extinguish", district: "大草甸", potName: "铜吊壶", guest: "夜行人", guests: ["夜行人"],
      dish: { name: "豆腐汤", materials: ["雅江嫩豆腐"], techniqueId: "炖", portions: 2 }, packed: ["豆腐汤"], playerName: "阿青",
    });
    expect(full.facts).toContain("火边来客：夜行人");
    expect(full.facts).toContain("「豆腐汤」");
    expect(full.facts).toContain("包好带走的菜：豆腐汤");
    expect(full.facts).toContain("阿青");
    expect(full.facts).toMatch(/季/);
  });
});
