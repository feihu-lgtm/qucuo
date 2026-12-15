import { describe, expect, it } from "vitest";
import {
  GIFT_TIERS, NPC_GIFT_COOLDOWN_DAYS, NPC_GIFT_DAILY_CAP, PLAYER_ID,
  giftTierOf, identityGoodsOf, npcGiftGate, pickIdentityGift, planNpcGift, plainGiftOutcome,
  readFavorLedger, recordNpcGift, repayNpcGifts, withFavorLedger,
} from "./favorLedger.js";

const NPC = {
  name: "掌柜",
  carry: [
    { name: "粗茶馒头", category: "misc", quality: "白", tags: ["食品"] },
    { name: "腊肉", category: "misc", quality: "绿", tags: ["食品"] },
    { name: "青瓷茶盏", category: "accessory", quality: "蓝" },
    { name: "祖传铁锅", category: "weapon", quality: "紫" },
    { name: "镇店红锅", category: "weapon", quality: "红" },
    { name: "盟约信物", category: "misc", quality: "紫", tags: ["信物"] },
    { name: "密令", category: "misc", quality: "红", tags: ["任务"] },
  ],
  stealables: { equipment: [{ name: "青瓷茶盏", quality: "蓝" }], sundries: [{ name: "旧账本" }] },
};
const gift = (over) => ({ from: "掌柜", to: PLAYER_ID, kind: "gift", weight: 1, day: 0, reason: "", settled: false, source: "npcGift", item: "x", ...over });

describe("COOK-6 四档关系赠礼档位", () => {
  it("20/45/70/90 分档（12-16 放低门槛），低于 20 不送", () => {
    expect(giftTierOf(19)).toBeNull();
    expect([20, 44, 45, 69, 70, 89, 90, 100].map((a) => giftTierOf(a).label))
      .toEqual(["相识", "相识", "交好", "交好", "莫逆", "莫逆", "生死之交", "生死之交"]);
    expect(GIFT_TIERS.map((t) => t.min)).toEqual([20, 45, 70, 90]);
  });

  it("相识送最便宜的吃食；交好不超蓝；莫逆不超紫；生死之交可送红品传家锅", () => {
    const goods = identityGoodsOf(NPC);
    const pick = (a) => pickIdentityGift(goods, giftTierOf(a), () => 0).name;
    expect(pick(30)).toBe("粗茶馒头");
    expect(pick(60)).toBe("青瓷茶盏");
    expect(pick(80)).toBe("祖传铁锅");
    expect(pick(95)).toBe("镇店红锅");
  });

  it("相识档家当里没有吃食就不送", () => {
    const goods = identityGoodsOf({ carry: [{ name: "旧扁担", category: "weapon", quality: "白" }] });
    expect(pickIdentityGift(goods, giftTierOf(40))).toBeNull();
  });
});

describe("COOK-6 物品溯源：只取身份家当", () => {
  it("剔除任务/信物、被偷、已送出、穿在身上和玩家送来的礼；carry 与 stealables 同名去重", () => {
    const names = identityGoodsOf({
      carry: [
        ...NPC.carry,
        { name: "偷走的玉", quality: "蓝", stolen: true },
        { name: "送出的扇", quality: "蓝", dropped: true },
        { name: "身上的剑", category: "weapon", quality: "蓝", equipped: true },
        { name: "玩家送的花", quality: "白", gift: true },
      ],
      stealables: NPC.stealables,
    }).map((g) => g.name);
    expect(names).toEqual(["粗茶馒头", "腊肉", "青瓷茶盏", "祖传铁锅", "镇店红锅", "旧账本"]);
  });

  it("活货架优先于人物定义，已送过的不再送", () => {
    const live = [{ name: "现货烧饼", category: "misc", quality: "白", tags: ["食品"] }, { name: "腊肉", category: "misc", quality: "绿", tags: ["食品"] }];
    expect(identityGoodsOf(NPC, { live, given: ["腊肉"] }).map((g) => g.name)).toEqual(["现货烧饼"]);
  });

  it("AI 点名的东西不在家当里就不采信，按档从家当另挑", () => {
    const plan = planNpcGift({ npc: NPC, affection: 80, preferName: "倚天剑", rng: () => 0 });
    expect(plan.ok).toBe(true);
    expect(identityGoodsOf(NPC).map((g) => g.name)).toContain(plan.item.name);
    expect(plan.item.name).not.toBe("倚天剑");
    expect(planNpcGift({ npc: NPC, affection: 80, preferName: "青瓷茶盏" }).item.name).toBe("青瓷茶盏");
  });

  it("身无长物不凭空生成", () => {
    expect(planNpcGift({ npc: { name: "空手客" }, npcName: "空手客", affection: 99 })).toMatchObject({ ok: false, reason: "noGoods" });
  });
});

describe("COOK-6 上限锁", () => {
  it(`单人 ${NPC_GIFT_COOLDOWN_DAYS} 天至多主动送 1 次`, () => {
    const ledger = [gift({ day: 10 })];
    expect(npcGiftGate(ledger, { npcName: "掌柜", day: 16 })).toEqual({ ok: false, reason: "cooldown" });
    expect(npcGiftGate(ledger, { npcName: "掌柜", day: 17 }).ok).toBe(true);
    expect(npcGiftGate(ledger, { npcName: "别人", day: 11 }).ok).toBe(true);
    // 回礼不受单人冷却
    expect(npcGiftGate(ledger, { npcName: "掌柜", day: 11, source: "returnGift" }).ok).toBe(true);
  });

  it(`全图每日至多 ${NPC_GIFT_DAILY_CAP} 件，回礼也占额度；隔日恢复`, () => {
    const ledger = [gift({ from: "甲", day: 3 }), gift({ from: "乙", day: 3, source: "returnGift" })];
    expect(npcGiftGate(ledger, { npcName: "丙", day: 3 })).toEqual({ ok: false, reason: "dailyCap" });
    expect(npcGiftGate(ledger, { npcName: "丙", day: 3, source: "returnGift" }).reason).toBe("dailyCap");
    expect(npcGiftGate(ledger, { npcName: "丙", day: 4 }).ok).toBe(true);
    // 非赠礼的人情不占额度
    expect(npcGiftGate([gift({ day: 3, source: undefined }), gift({ day: 3, source: undefined })], { npcName: "丙", day: 3 }).ok).toBe(true);
  });

  it("连送模拟：十个人同一天想送，只落 2 件；同一人连日想送，7 天内只落 1 件", () => {
    let vt = {};
    for (let i = 0; i < 10; i += 1) {
      const plan = planNpcGift({ ledger: readFavorLedger(vt), npc: { ...NPC, name: `客${i}` }, affection: 70, day: 5 });
      if (plan.ok) vt = withFavorLedger(vt, (l) => recordNpcGift(l, { npcName: `客${i}`, day: 5, item: plan.item, tier: plan.tier }));
    }
    expect(readFavorLedger(vt)).toHaveLength(2);
    let solo = {};
    for (let day = 0; day < 14; day += 1) {
      const plan = planNpcGift({ ledger: readFavorLedger(solo), npc: NPC, affection: 99, day });
      if (plan.ok) solo = withFavorLedger(solo, (l) => recordNpcGift(l, { npcName: "掌柜", day, item: plan.item, tier: plan.tier }));
    }
    expect(readFavorLedger(solo).map((e) => e.day)).toEqual([0, 7]);
    // 已送过的不重复送
    expect(new Set(readFavorLedger(solo).map((e) => e.item)).size).toBe(2);
  });
});

describe("COOK-6 并入人情账", () => {
  it("主动赠礼记玩家欠债，回礼落账即结清；玩家还礼结清此人的赠礼债", () => {
    let vt = withFavorLedger({}, (l) => recordNpcGift(l, { npcName: "掌柜", day: 2, item: { name: "腊肉" }, tier: giftTierOf(96) }));
    vt = withFavorLedger(vt, (l) => recordNpcGift(l, { npcName: "跑堂", day: 2, item: "茶", tier: giftTierOf(30), source: "returnGift" }));
    expect(vt.世界.人情).toEqual([
      { from: "掌柜", to: PLAYER_ID, kind: "gift", weight: 3, day: 2, reason: "赠礼「腊肉」", settled: false, source: "npcGift", item: "腊肉" },
      { from: "跑堂", to: PLAYER_ID, kind: "gift", weight: 1, day: 2, reason: "回礼「茶」", settled: true, source: "returnGift", item: "茶" },
    ]);
    const repaid = repayNpcGifts(vt, "掌柜");
    expect(repaid.世界.人情[0].settled).toBe(true);
    expect(repayNpcGifts(repaid, "掌柜")).toBe(repaid);
  });

  it("赠礼挂点默认不接管且是纯函数", () => {
    const state = Object.freeze({ inv: Object.freeze([]) });
    expect(plainGiftOutcome({ state, npc: NPC, itemName: "腊肉" })).toBeNull();
  });
});
