// K7：方案 B 现写演绎只预制提示词；定情记录有 cgId 且有剧本才进画廊。
import { describe, expect, it, vi } from "vitest";
import { cgLiveFacts, writeLiveCg } from "./romanticCgLive.js";
import { unlockedCgs } from "../../ui/screens/cg/RomanticCgHost.jsx";

describe("定情记录与现写", () => {
  it("有 cgId 且有剧本的定情记录才进画廊", () => {
    const varTree = { 世界: { 定情: { adv_yuanduoduo: { cgId: "duoduo_yaochi", label: "心心相印" }, x: { cgId: "没剧本" }, y: { tier: "soulmate" } } } };
    expect(unlockedCgs(varTree)).toEqual([{ npcId: "adv_yuanduoduo", cgId: "duoduo_yaochi", label: "心心相印" }]);
  });

  it("现写只预制提示词：没配 Key 返回 null；事实带上抢婚方式与胜景", async () => {
    expect(await writeLiveCg({ cgId: "duoduo_yaochi", record: {}, canAsk: () => false })).toBeNull();
    const facts = cgLiveFacts({ record: { heistMethod: "stealth" }, spot: { district: "雪山派", room: "瑶池暖泉" } });
    expect(facts).toContain("叮叮车");
    expect(facts).toContain("雪山派·瑶池暖泉");
    const ask = vi.fn(async () => "一段。\n\n二段。");
    expect(await writeLiveCg({ cgId: "duoduo_yaochi", record: {}, ask, canAsk: () => true })).toEqual(["一段。", "二段。"]);
    expect(ask.mock.calls[0][0]).toContain("不写年龄");
  });
});
