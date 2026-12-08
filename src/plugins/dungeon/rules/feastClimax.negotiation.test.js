// 宴席压轴文解闸（PR #952 Review 修）：地宫插件内保持原确定性门槛（口才或魅力达 6），不引主干交涉引擎
// （DUNGEON-1 C 冻结地宫对主干的依赖）；与 NEGOT-1 旧门槛换算（DC 33）零退化对照；门槛无掷骰，
// 不同仪程 / 天数 / 匪帮之间不存在「同分同骰」。插件测试不计入 C，可引主干引擎做对照。
import { describe, expect, it } from "vitest";
import { CLIMAX_TALK_STAT, climaxTalkBlock } from "./feastClimax.js";
import { legacyDcToNegotiationDc, resolveNegotiation } from "../../../domain/rules/checks/negotiation.js";

const heist = (extra = {}) => ({ type: "heist", npc: "劫匪", group: "heizhimu", ...extra });
const st = (special) => ({ char: { special }, varTree: {} });

describe("宴席压轴文解闸", () => {
  it("口才或魅力达 6 即可说退；不足写明门槛（仪程视图同口径）", () => {
    expect(CLIMAX_TALK_STAT).toBe(6);
    expect(climaxTalkBlock(st({ 魅力: 6 }), heist())).toBeNull();
    expect(climaxTalkBlock(st({ 口才: 7, 魅力: 2 }), heist())).toBeNull();
    expect(climaxTalkBlock(st({ 魅力: 5 }), heist())).toEqual({ reason: "口才或魅力需达6才能说退" });
    expect(climaxTalkBlock(st({}), heist({ type: "assassin" }))).toEqual({ reason: "口才或魅力需达6才能说退" });
  });

  it("与 NEGOT-1 旧门槛换算零退化：魅力达标者在 DC 33 的 L0 交涉里同样必成", () => {
    expect(legacyDcToNegotiationDc(CLIMAX_TALK_STAT)).toBe(33);
    for (const charm of [6, 7, 8, 9]) {
      expect(climaxTalkBlock(st({ 魅力: charm, 智谋: 1 }), heist())).toBeNull();
      const res = resolveNegotiation({ char: { special: { 魅力: charm, 智谋: 1 } }, varTree: {}, dc: 33, level: "L0", tacticFit: "neutral" });
      expect(res.success).toBe(true);
    }
  });

  it("门槛确定性、零掷骰：同一属性在不同仪程、天数、匪帮下结果一致且只取决于属性", () => {
    const ok = st({ 魅力: 6 });
    const low = st({ 魅力: 4 });
    const variants = [heist(), heist({ group: "laofang", npc: "老方" }), heist({ ceremonyId: "wedding_9", day: 33 })];
    expect(variants.map((c) => climaxTalkBlock(ok, c))).toEqual([null, null, null]);
    expect(new Set(variants.map((c) => climaxTalkBlock(low, c)?.reason)).size).toBe(1);
  });
});
