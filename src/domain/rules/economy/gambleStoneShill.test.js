// 赌石托儿/使眼色/识破：只透露 seededRand 已骰定的真相，不改骰值、不改成交。
import { describe, expect, it } from "vitest";
import { rollBidders, shillKeysOf, suwanWink, spotShill, WINK_SHILL_FAVOR, WINK_SLOT_FAVOR } from "./gambleStone.js";

const mk = (seed, opened, crack = false) => ({
  id: "stone_fixture_" + seed, changKou: "鹰曲新场", skin: "wusha", jadeTier: 4, jadeCode: "zi", quality: "紫", price: 200, _seed: seed,
  slots: [
    { pos: "top", grade: "chun", crack, opened: opened >= 1, value: opened >= 1 ? (crack ? 800 : 2000) : undefined },
    { pos: "mid", grade: "bai", crack: false, opened: opened >= 2, value: opened >= 2 ? 1100 : undefined },
    { pos: "bot", grade: "za", crack: false, opened: false },
  ],
});
const noSeed = () => { const s = mk(7, 1); delete s._seed; return s; };
const offers = (stone) => rollBidders(stone, 5).map((b) => [b.key, b.offer]);

describe("托儿独立 rng 流：原报价骰值完全不变", () => {
  it("加托儿前后的报价逐一相同（改动前录下的定值）", () => {
    expect(offers(mk(12345, 1))).toEqual([["chaiyi", 1667], ["liruoyou", 1656], ["suwan", 1572], ["lanjie", 1453], ["xueshan", 1304], ["caidan", 1220], ["heifeng", 1070], ["wen", 968]]);
    expect(offers(mk(987654321, 2))).toEqual([["chaiyi", 2954], ["liruoyou", 2719], ["lanjie", 2205], ["suwan", 2116], ["xueshan", 1982], ["caidan", 1737], ["heifeng", 1718], ["wen", 1442]]);
    expect(offers(mk(42, 1, true))).toEqual([["lanjie", 768], ["xueshan", 705], ["liruoyou", 661], ["chaiyi", 596], ["heifeng", 586], ["suwan", 579], ["wen", 561], ["caidan", 491]]);
  });
  it("旧石头（无 _seed、无托儿字段）照常出价，并能判托", () => {
    expect(offers(noSeed())).toEqual([["chaiyi", 1806], ["liruoyou", 1752], ["suwan", 1440], ["lanjie", 1355], ["xueshan", 1296], ["caidan", 1235], ["heifeng", 1080], ["wen", 939]]);
    expect(Array.isArray(shillKeysOf(noSeed()))).toBe(true);
    expect(() => spotShill(noSeed(), rollBidders(noSeed()), { 智谋: 5 })).not.toThrow();
  });
  it("同一块石头开几刀，谁是托都固定；isShill 与 shillKeysOf 一致", () => {
    const a = mk(12345, 1); const b = mk(12345, 2);
    expect(shillKeysOf(a)).toEqual(shillKeysOf(b));
    for (const bidder of rollBidders(a)) expect(bidder.isShill).toBe(shillKeysOf(a).includes(bidder.key));
  });
  it("托儿只在可做托的竞价者里出（苏宛），种子不同有托有不托", () => {
    const seen = new Set();
    for (let s = 1; s <= 40; s++) {
      const keys = shillKeysOf(mk(s, 1));
      keys.forEach((k) => expect(k).toBe("suwan"));
      seen.add(keys.length);
    }
    expect(seen).toEqual(new Set([0, 1]));
  });
});

const findSeed = (want) => { for (let s = 1; s < 500; s++) if (shillKeysOf(mk(s, 1)).includes("suwan") === want) return s; throw new Error("no seed"); };

describe("苏宛使眼色：好感门槛读真实好感、情报读真实骰值", () => {
  it("好感不到档或苏宛不在名单：不使眼色", () => {
    const stone = mk(findSeed(true), 1);
    const bidders = rollBidders(stone);
    expect(suwanWink(stone, bidders, WINK_SHILL_FAVOR - 1)).toEqual([]);
    expect(suwanWink(stone, bidders.filter((b) => b.key !== "suwan"), 100)).toEqual([]);
  });
  it("30 档点托：有托报真名、无托报无托", () => {
    const shillStone = mk(findSeed(true), 1);
    expect(suwanWink(shillStone, rollBidders(shillStone), WINK_SHILL_FAVOR)).toEqual(["苏宛示意：托是苏宛"]);
    const clean = mk(findSeed(false), 1);
    expect(suwanWink(clean, rollBidders(clean), WINK_SHILL_FAVOR)).toEqual(["苏宛示意：这一局没人做托"]);
  });
  it("60 档点料：只指未开且纯而无裂的格子，随真实骰值变", () => {
    const stone = mk(findSeed(false), 0);
    expect(suwanWink(stone, rollBidders({ ...stone, slots: stone.slots.map((s, i) => ({ ...s, opened: i === 1 })) }), WINK_SLOT_FAVOR)).toBeTruthy();
    const bidders = [{ key: "suwan", name: "苏宛", isShill: false }];
    expect(suwanWink(stone, bidders, WINK_SLOT_FAVOR)[1]).toBe("苏宛示意：第 1 格有料");
    const cracked = mk(1, 0, true);
    expect(suwanWink(cracked, bidders, WINK_SLOT_FAVOR)[1]).toBe("苏宛示意：剩下的料位没料");
    const moved = { ...stone, slots: stone.slots.map((s) => (s.pos === "bot" ? { ...s, grade: "chun" } : s)) };
    expect(suwanWink(moved, bidders, WINK_SLOT_FAVOR)[1]).toBe("苏宛示意：第 1、3 格有料");
  });
  it("使眼色不改石头与竞价者任何字段", () => {
    const stone = mk(findSeed(true), 1);
    const bidders = rollBidders(stone);
    const before = JSON.stringify([stone, bidders]);
    suwanWink(stone, bidders, 100);
    spotShill(stone, bidders, { 智谋: 9 });
    expect(JSON.stringify([stone, bidders])).toBe(before);
  });
});

describe("识破做局：走通用 attributeCheck(智谋)，同石同智谋不重骰", () => {
  it("结果确定、成功时报真托、失败只说没看出", () => {
    const stone = mk(findSeed(true), 1);
    const bidders = rollBidders(stone);
    const a = spotShill(stone, bidders, { 智谋: 6 });
    expect(spotShill(stone, bidders, { 智谋: 6 })).toEqual(a);
    expect(a.stat).toBe("智谋");
    expect(a.text).toBe(a.success ? "识破做局：托是苏宛" : "识破做局：没看出门道");
  });
  it("智谋拉满几乎必中、智谋极低几乎必失", () => {
    let hi = 0; let lo = 0;
    for (let s = 1; s <= 100; s++) {
      const stone = mk(s, 1);
      if (spotShill(stone, [], { 智谋: 20 }).success) hi++;
      if (spotShill(stone, [], { 智谋: -10 }).success) lo++;
    }
    expect(hi).toBeGreaterThan(85);
    expect(lo).toBeLessThan(15);
  });
});
