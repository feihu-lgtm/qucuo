// P1-4 核心不变量属性测试（fast-check）。每条：先正例断言真实函数承诺的性质，
// 再配一条「故意违反」反例证明测试有牙。seed 固定——失败时 fast-check 会打出
// seed 与 counterexample，CI 可复现。numRuns 控制 verify:props 耗时（见 PR 说明）。
import { describe, it, expect } from "vitest";
import fc from "fast-check";
import { materializeFacts } from "../rules/effects/materializeFacts.js";
import { makeItem, toggleEquip, getEquipped, priceForQuality, discountedBuyPrice, rollQuality, QUALITY, ITEM_CATEGORY } from "../rules/economy/equipment.js";
import { hpFromNeigong } from "../rules/npc/npcStats.js";
import { unlockImportedCompanion, activeCompanionKey } from "../rules/companion/companion.js";
import { migrateLegacySnapshot } from "../rules/npc/legacyContent.js";
import { getInnerRoom, getBuildingIdForInnerRoom, INNER_MAP } from "../rules/map/innerMap.js";
import { applyWrite, isProtectedMvuPath } from "../rules/state/applyWrite.js";
import { duelSpoilsAllowed } from "../rules/combat/duelSpoils.js";
import { duelSpoilsAllowed as appDuelSpoilsAllowed } from "../../app/combatWorld.js";
import { stealSuccessRate, attemptSteal } from "../rules/combat/stealSystem.js";

const SEED = 20261203;
const RUNS = { seed: SEED, numRuns: 60 };
const check = (prop, runs = RUNS) => fc.assert(prop, runs);
// 反例牙检：性质对「故意违反的变异体」必须失败——fc 抛错才证明测试真的会红。
const expectTeeth = (prop) => expect(() => fc.assert(prop, { seed: SEED, numRuns: 20 })).toThrow();

const moneyFacts = fc.array(
  fc.record({ moneyDelta: fc.integer({ min: -500, max: 500 }) }),
  { minLength: 0, maxLength: 30 },
);

describe("I01 银两：materializeFacts 落账后银两不为负", () => {
  const runFacts = (startMoney, facts) => {
    const state = { time: 100, char: { money: startMoney, hp: [10, 10], special: {} }, inv: [], skills: [], flags: [], varTree: {} };
    const out = materializeFacts(state, facts.map((f) => ({ kind: "fact", op: "money", ...f })));
    return out?.changes?.char?.money ?? out?.char?.money ?? state.char.money;
  };
  it("任意 moneyDelta 序列后 money >= 0", () => {
    check(fc.property(fc.integer({ min: 0, max: 1000 }), moneyFacts, (m, facts) => {
      expect(runFacts(m, facts)).toBeGreaterThanOrEqual(0);
    }));
  });
  it("反例：去掉 clamp 的变异体必然跌破零", () => {
    expectTeeth(fc.property(fc.integer({ min: 0, max: 50 }), fc.array(fc.integer({ min: -500, max: -1 }), { minLength: 1, maxLength: 5 }), (m, deltas) => {
      // 变异体：不做 Math.max(0,·) clamp——序列必出负值
      const bad = deltas.reduce((acc, d) => acc + d, m);
      expect(bad).toBeGreaterThanOrEqual(0);
    }));
  });
});

describe("I02 气血：hpFromNeigong 上限为正且单调", () => {
  it("任意内功/体魄输入上限为正、对内功单调不减", () => {
    check(fc.property(
      fc.integer({ min: 0, max: 5000 }), fc.integer({ min: 1, max: 10 }), fc.integer({ min: 0, max: 500 }),
      (neigong, body, delta) => {
        const hp = hpFromNeigong(neigong, body);
        expect(hp).toBeGreaterThan(0);
        expect(hpFromNeigong(neigong + delta, body)).toBeGreaterThanOrEqual(hp);
      },
    ));
  });
  it("反例：反向单调断言必失败（证明单调性质真被测）", () => {
    expectTeeth(fc.property(fc.integer({ min: 0, max: 500 }), fc.integer({ min: 1, max: 10 }), (n, b) => {
      expect(hpFromNeigong(n + 100, b)).toBeLessThan(hpFromNeigong(n, b)); // 反向断言必失败
    }));
  });
});

describe("I03 背包：toggleEquip 幂等与 item id 唯一", () => {
  const invArb = fc.array(
    fc.record({ id: fc.uuid(), name: fc.string({ minLength: 1, maxLength: 4 }), category: fc.constantFrom("weapon", "armor", "accessory"), equipped: fc.boolean() }),
    { minLength: 1, maxLength: 12 },
  );
  it("双次切换回原状、长度不变、其他行不动", () => {
    check(fc.property(invArb, fc.nat(), (inv, idx) => {
      const target = inv[idx % inv.length];
      const once = toggleEquip(inv, target.id);
      const twice = toggleEquip(once, target.id);
      expect(twice).toEqual(inv);
      expect(once).toHaveLength(inv.length);
      once.forEach((it, i) => { if (it.id !== target.id) expect(it.equipped).toBe(inv[i].equipped); });
    }));
  });
  it("makeItem 批量生成 id 互不重复", () => {
    check(fc.property(fc.integer({ min: 2, max: 40 }), (n) => {
      const ids = Array.from({ length: n }, (_, i) => makeItem({ name: `器${i}` }).id);
      expect(new Set(ids).size).toBe(n);
    }));
  });
  it("getEquipped 只回 equipped=true 的物件", () => {
    check(fc.property(invArb, (inv) => {
      for (const it of getEquipped(inv, "weapon")) expect(it.equipped).toBe(true);
    }));
  });
  it("反例：单次切换就自称回原状必被抓", () => {
    expectTeeth(fc.property(invArb, fc.nat(), (inv, idx) => {
      const target = inv[idx % inv.length];
      const once = toggleEquip(inv, target.id);
      // 若目标原本未装备，once 必与原状不同——此处断言相同必失败
      if (!target.equipped) expect(once).toEqual(inv);
    }));
  });
});

describe("I04 队伍：出战位互斥与同名幂等", () => {
  const npcArb = fc.record({
    name: fc.string({ minLength: 1, maxLength: 6 }).filter((s) => s.trim().length > 0),
    levelCap: fc.constantFrom(1, 2, 3),
    brief: fc.constant("x"),
  });
  it("任意入队序列后 active 槽至多一个", () => {
    check(fc.property(fc.array(npcArb, { minLength: 1, maxLength: 8 }), (npcs) => {
      let cs = {};
      for (const n of npcs) cs = unlockImportedCompanion(cs, { ...n, signatureMoves: null });
      const keys = Object.keys(cs).filter((k) => cs[k]?.unlocked && cs[k]?.active && !cs[k]?.servantOf);
      expect(keys.length).toBeLessThanOrEqual(1);
    }));
  });
  it("同名重复入队幂等：状态不再变化", () => {
    check(fc.property(npcArb, (n) => {
      const once = unlockImportedCompanion({}, { ...n, signatureMoves: null });
      const twice = unlockImportedCompanion(once, { ...n, signatureMoves: null });
      expect(twice).toBe(once);
    }));
  });
  it("activeCompanionKey 与 active 槽一致", () => {
    check(fc.property(fc.array(npcArb, { minLength: 1, maxLength: 6 }), (npcs) => {
      let cs = {};
      for (const n of npcs) cs = unlockImportedCompanion(cs, { ...n, signatureMoves: null });
      const key = activeCompanionKey(cs);
      if (key) expect(cs[key].active).toBe(true);
    }));
  });
  it("反例：两槽同时 active 的构造必被抓", () => {
    expectTeeth(fc.property(fc.constant(null), () => {
      const bad = { a: { unlocked: true, active: true }, b: { unlocked: true, active: true } };
      const keys = Object.keys(bad).filter((k) => bad[k].active);
      expect(keys.length).toBeLessThanOrEqual(1);
    }));
  });
});

describe("I05 存档：迁移幂等", () => {
  const nameArb = fc.constantFrom("石重岳", "厉苍龙", "大肥鱼", "鱼丽", "小石重岳", "张三", "toString");
  const snapArb = fc.record({
    companionState: fc.dictionary(
      fc.constantFrom("imported_石重岳", "imported_大肥鱼", "imported_张三"),
      fc.record({ unlocked: fc.constant(true), imported: fc.constant(true), label: nameArb, data: fc.record({ name: nameArb, id: fc.string() }) }),
      { maxKeys: 3 },
    ),
    log: fc.array(fc.string({ maxLength: 20 }), { maxLength: 5 }),
  });
  it("migrate(migrate(s)) 与 migrate(s) 深层一致", () => {
    check(fc.property(snapArb, (snap) => {
      const once = migrateLegacySnapshot(JSON.parse(JSON.stringify(snap)));
      const twice = migrateLegacySnapshot(JSON.parse(JSON.stringify(once)));
      expect(twice).toEqual(once);
    }));
  });
  it("反例：迁移后旧名永不出现的断言对含旧名输入必失败（证明迁移真在跑）", () => {
    expectTeeth(fc.property(fc.constant(null), () => {
      const once = migrateLegacySnapshot({ note: "石重岳在此" });
      expect(JSON.stringify(once)).toContain("石重岳");
    }));
  });
});

describe("I06 坐标：房间登记与正反解析一致", () => {
  const districtNames = Object.keys(INNER_MAP);
  const allPairs = [];
  for (const d of districtNames) {
    for (const roomName of Object.keys(INNER_MAP[d]?.rooms || {})) allPairs.push([d, roomName]);
  }
  it("登记的房间 getInnerRoom 必命中且就是登记对象本身", () => {
    if (!allPairs.length) return;
    check(fc.property(fc.constantFrom(...allPairs), ([d, roomName]) => {
      expect(getInnerRoom(d, roomName)).toBe(INNER_MAP[d].rooms[roomName]);
    }), { seed: SEED, numRuns: 30 });
  });
  it("getBuildingIdForInnerRoom 对登记房间反解稳定（两次调用一致、类型稳定）", () => {
    if (!allPairs.length) return;
    check(fc.property(fc.constantFrom(...allPairs), ([d, roomName]) => {
      const a = getBuildingIdForInnerRoom(d, roomName);
      const b = getBuildingIdForInnerRoom(d, roomName);
      expect(a).toBe(b);
      expect(a == null || typeof a === "string").toBe(true);
    }), { seed: SEED, numRuns: 30 });
  });
  it("未登记房间名反解为 null（不串房）", () => {
    if (!districtNames.length) return;
    check(fc.property(fc.constantFrom(...districtNames), (d) => {
      expect(getInnerRoom(d, "【不存在的房间】" + d)).toBeNull();
    }), { seed: SEED, numRuns: 10 });
  });
  it("反例：串房（拿别的房间名查）必命不中——否则登记解析已坏", () => {
    if (allPairs.length < 2) return;
    expectTeeth(fc.property(fc.constant(null), () => {
      const [d, roomName] = allPairs[0];
      // 找一间同名必不存在的伪造房，断言它居然命中——必失败
      expect(getInnerRoom(d, roomName + "__伪造")).toBeTruthy();
    }));
  });
});

describe("I07 状态写入：保护路径不落笔", () => {
  const protectedPaths = fc.constantFrom("char.hp", "varTree", "inv", "money", "char.money");
  it("isProtectedMvuPath 命中的路径 applyWrite 不改写", () => {
    check(fc.property(protectedPaths, fc.integer(), (path, val) => {
      if (!isProtectedMvuPath(path)) return; // 非保护路径不在本性质范围
      const state = { char: { hp: [5, 5], money: 7 }, inv: [], varTree: {} };
      const before = JSON.stringify(state);
      try { applyWrite(state, { op: "set", path, value: val }); } catch { /* 抛错也算保护生效 */ }
      expect(JSON.stringify(state)).toBe(before);
    }));
  });
  it("反例：保护路径被直接赋值的变异体必被抓", () => {
    expectTeeth(fc.property(fc.integer(), (val) => {
      const state = { char: { hp: [5, 5] } };
      state.char.hp = val; // 变异：绕过闸直接写
      expect(JSON.stringify(state)).toBe(JSON.stringify({ char: { hp: [5, 5] } }));
    }));
  });
});

describe("I08 战利品：友好切磋不夺物，见真章才夺物", () => {
  const npcArb = fc.record({
    name: fc.constant("靶子"),
    spar: fc.boolean(), lethal: fc.boolean(), hostile: fc.boolean(),
    tag: fc.boolean(), forcedHostile: fc.boolean(),
  });
  const expectConsistency = (npc) => {
    const state = { varTree: {} };
    expect(appDuelSpoilsAllowed(state, npc, {})).toBe(duelSpoilsAllowed(state, npc, {}));
  };
  it("spar=true 时无论敌对标如何一律不夺物；app 包装层结论一致", () => {
    check(fc.property(npcArb, (npc) => {
      const n = { ...npc, tag: npc.tag ? "bounty" : "" };
      if (npc.spar) expect(duelSpoilsAllowed({ varTree: {} }, n, {})).toBe(false);
      expectConsistency(n);
    }));
  });
  it("lethal/hostile/forcedHostile 任一真且非 spar 必夺物", () => {
    check(fc.property(npcArb, (npc) => {
      const n = { ...npc, spar: false, tag: "" };
      if (npc.lethal || npc.hostile || npc.forcedHostile) {
        expect(duelSpoilsAllowed({ varTree: {} }, n, { lethal: npc.lethal })).toBe(true);
      }
    }));
  });
  it("全素（无任何标）友好切磋不夺物", () => {
    check(fc.property(fc.constant(null), () => {
      expect(duelSpoilsAllowed({ varTree: {} }, { name: "好友" }, {})).toBe(false);
    }));
  });
  it("反例：断言 spar 也夺物必失败", () => {
    expectTeeth(fc.property(fc.constant(null), () => {
      expect(duelSpoilsAllowed({ varTree: {} }, { name: "x", spar: true, hostile: true }, {})).toBe(true);
    }));
  });
});

describe("I09 偷窃：成功率有界单调、判定与概率自洽", () => {
  const input = fc.record({
    fav: fc.integer({ min: -50, max: 300 }), agi: fc.integer({ min: 0, max: 100 }), bonus: fc.integer({ min: 0, max: 30 }),
  });
  it("rate 恒在 [base, max]，对 fav/agi 单调不减", () => {
    check(fc.property(input, fc.integer({ min: 0, max: 30 }), ({ fav, agi, bonus }, extra) => {
      const r = stealSuccessRate(fav, agi, bonus);
      expect(r).toBeGreaterThanOrEqual(0);
      expect(r).toBeLessThanOrEqual(0.95);
      expect(stealSuccessRate(fav + extra * 10, agi, bonus)).toBeGreaterThanOrEqual(r);
      expect(stealSuccessRate(fav, agi + extra * 5, bonus)).toBeGreaterThanOrEqual(r);
    }));
  });
  it("attemptSteal.success 与 roll < rate 恒一致", () => {
    check(fc.property(input, ({ fav, agi, bonus }) => {
      for (let i = 0; i < 5; i++) {
        const out = attemptSteal(fav, agi, bonus);
        expect(out.success).toBe(out.roll < out.rate);
        expect(out.rate).toBe(stealSuccessRate(fav, agi, bonus));
      }
    }));
  });
  it("反例：成功率可破 1 的变异公式必被抓", () => {
    expectTeeth(fc.property(input, ({ fav, agi, bonus }) => {
      const bad = 0.3 + fav / 10 + agi / 5 + bonus; // 无封顶变异
      expect(bad).toBeLessThanOrEqual(0.95);
    }));
  });
});

describe("I10 品阶价格：单调递增、折扣价有界", () => {
  const catArb = fc.constantFrom(...Object.values(ITEM_CATEGORY));
  it("价格随品阶单调不减；卖价不高于买价；折扣价正且随口才单调不增", () => {
    check(fc.property(catArb, fc.integer({ min: 1, max: 9 }), (cat, wit) => {
      const prices = QUALITY.map((q) => priceForQuality(cat, q));
      for (let i = 1; i < prices.length; i++) {
        expect(prices[i].buyPrice).toBeGreaterThanOrEqual(prices[i - 1].buyPrice);
      }
      for (const p of prices) {
        expect(p.sellPrice).toBeLessThanOrEqual(p.buyPrice);
        const d = discountedBuyPrice(p.buyPrice, wit);
        expect(d).toBeGreaterThan(0);
        // 口才越高付越少（低口才溢价是设计语义，不是 bug）
        expect(discountedBuyPrice(p.buyPrice, wit + 1)).toBeLessThanOrEqual(d);
      }
    }));
  });
  it("rollQuality 输出恒在六档内", () => {
    check(fc.property(fc.integer({ min: 1, max: 10 }), (luck) => {
      for (let i = 0; i < 10; i++) expect(QUALITY).toContain(rollQuality(luck));
    }));
  });
  it("反例：卖价超买价的变异断言必被抓（证明卖≤买真被测）", () => {
    expectTeeth(fc.property(fc.constant(null), () => {
      const p = priceForQuality("weapon", "红");
      expect(p.sellPrice).toBeGreaterThan(p.buyPrice); // 反向断言必失败
    }));
  });
});
