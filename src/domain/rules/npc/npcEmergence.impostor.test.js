// 12 日实测：古墟里冒出一个「年轻游侠苏宛」，正身苏宛是天都镇苏记茶货铺的主人（游走池）。
import { describe, expect, it } from "vitest";
import { isEmergedImpostor, isReservedNpcName, validateEmergenceSeal } from "./npcEmergence.js";

describe("涌现不得冒用已有正身的名字", () => {
  it("游走池里的苏宛算已有正身", () => {
    expect(isReservedNpcName("苏宛")).toBe(true);
    expect(isReservedNpcName("陆长亭")).toBe(false);
  });

  it("传闻申报与登场申报都拒掉苏宛", () => {
    const r = validateEmergenceSeal(
      { mentionedNewNpcs: ["苏宛", "陆长亭"], emergedNpc: { name: "苏宛", description: "性格爽朗的年轻游侠" } },
      { screenText: "苏宛说起陆长亭", varTree: { 世界: { 传闻人物: { 苏宛: { name: "苏宛" } } } } },
    );
    expect(r.mentionedNewNpcs).toEqual(["陆长亭"]);
    expect(r.emergedNpc).toBeNull();
  });

  it("旧档里涌现出来的冒名者认得出来，正身不算", () => {
    expect(isEmergedImpostor({ id: "emerged_苏宛", name: "苏宛" })).toBe(true);
    expect(isEmergedImpostor({ id: "pool_bidder_suwan", name: "苏宛" })).toBe(false);
    expect(isEmergedImpostor({ id: "emerged_陆长亭", name: "陆长亭" })).toBe(false);
  });
});
