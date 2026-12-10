// 玩家不全知：盛事只经目睹、熟人来信、自家的事三条路知道；事实写到内层房与缘由。
import { describe, expect, it } from "vitest";
import { ceremonyFacts, ceremonyKnownVia, ceremonySightRule } from "./ceremonyKnowledge.js";
import { scanWorldNewsReasons } from "../letters/worldNews.js";

const shou = { kind: "ceremony", status: "running", startHour: 96, clock: { hour: 96, stageStartHour: 96 },
  cast: { kind: "shou", district: "雅江", protagonist: "老道士", guests: ["一清道长", "持堂道人"] } };

describe("盛事事实", () => {
  it("写到主家所在的内层房，写缘由与主家身份", () => {
    const f = ceremonyFacts("shou_1", shou);
    expect(f).toMatchObject({ title: "老道士的寿宴", place: "雅江·伏龙观", cause: "老道士做寿", hostTitle: "伏龙观看门道士" });
  });
});

describe("怎么知道的", () => {
  it("没人告诉、没亲眼见：不知道", () => {
    expect(ceremonyKnownVia({ 世界: { 盛事: { shou_1: shou } } }, "shou_1", shou)).toBeNull();
  });

  it("自家的拜师出师宴天然知道；来信落下的约带 ceremonyId 算书信知道", () => {
    expect(ceremonyKnownVia({}, "b", { cast: { playerCentered: true } })).toEqual({ via: "自家" });
    const vt = { 世界: { 约会: [{ id: "x", npcName: "一清道长", ceremonyId: "shou_1" }] } };
    expect(ceremonyKnownVia(vt, "shou_1", shou)).toEqual({ via: "书信", from: "一清道长" });
  });

  it("人到了那个据点算目睹，记一笔；在别处不记", () => {
    const vt = { 世界: { 盛事: { shou_1: shou, old: { kind: "ceremony", status: "done", cast: { district: "x" } } }, 盛事知悉: { gone: { via: "目睹" } } } };
    expect(ceremonySightRule.run({ room: { name: "鱼定村" }, time: 100, varTree: vt })).toBeNull();
    const res = ceremonySightRule.run({ room: { name: "雅江" }, time: 100, varTree: vt });
    const next = res.changes.varTree(vt);
    expect(next.世界.盛事知悉).toEqual({ shou_1: { via: "目睹", at: 100, district: "雅江" } });
    expect(ceremonySightRule.run({ room: { name: "雅江" }, time: 101, varTree: next })).toBeNull();
  });
});

describe("盛事请柬", () => {
  const base = (extra = {}) => ({
    time: 100, room: { name: "鱼定村", npcs: [] }, char: { name: "你" },
    varTree: { 世界: { 盛事: { shou_1: shou }, 已认识人物: [], ...extra }, 角色: { 一清道长: { 好感度: 40 }, 持堂道人: { 好感度: 10 } } },
  });
  const invites = (state) => scanWorldNewsReasons(state).filter((c) => c.facts?.eventType === "ceremony_invite");

  it("主家与宾客都不认识：没人来信", () => {
    expect(invites(base())).toEqual([]);
  });

  it("宾客里有熟人：好感最高的那位来信，事实写清缘由与地点，行程带场次 id", () => {
    const [c] = invites(base({ 已认识人物: ["持堂道人", "一清道长"] }));
    expect(c.npcName).toBe("一清道长");
    expect(c.reason).toBe("good_news");
    expect(c.facts.summary).toContain("雅江·伏龙观");
    expect(c.facts.summary).toContain("老道士做寿");
    expect(c.itinerary).toMatchObject({ kind: "feast", district: "雅江", inner: "伏龙观", ceremonyId: "shou_1" });
  });

  it("主家认识就主家来请；人已在当地或已经知道就不寄", () => {
    expect(invites(base({ 已认识人物: ["一清道长", "老道士"] }))[0].npcName).toBe("老道士");
    expect(invites({ ...base({ 已认识人物: ["老道士"] }), room: { name: "雅江", npcs: [] } })).toEqual([]);
    expect(invites(base({ 已认识人物: ["老道士"], 盛事知悉: { shou_1: { via: "目睹" } } }))).toEqual([]);
  });
});
