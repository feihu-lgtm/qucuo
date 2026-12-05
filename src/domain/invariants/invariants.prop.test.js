// P1-4 核心不变量属性测试（fast-check）。每条：先正例断言真实函数承诺的性质，
// 再配「故意违反」反例牙检——反例必须咬在真实函数上（喂违反前提的输入或
// 验证保护闸真的拦截），不写恒真式。seed 固定，CI 可复现。
// 元测试在文件末尾：每条性质的被测函数调用计数必须 > 0，防空跑。
import { describe, it, expect } from "vitest";
import fc from "fast-check";
import { materializeFacts } from "../rules/effects/materializeFacts.js";
import { effectiveMaxHp } from "../data/kungfu/qucuoKungfu.js";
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
// 反例牙检：性质在前提被违反时必须红——fc 抛错或断言失败都算有牙。
const expectTeeth = (prop) => expect(() => fc.assert(prop, { seed: SEED, numRuns: 20 })).toThrow();

// 覆盖计数：每条性质每真正调到一次被测函数 +1，元测试断言全部 > 0。
const CALLS = { i01: 0, i02: 0, i03: 0, i04: 0, i05: 0, i06: 0, i07: 0, i08: 0, i09: 0, i10: 0 };

const silverFacts = fc.array(
  fc.record({
    id: fc.string({ minLength: 1, maxLength: 6 }).map((s) => `F${s}`),
    op: fc.constant("CHANGE_VITALS_SILVER"),
    moneyDelta: fc.integer({ min: -500, max: 500 }),
    hpDelta: fc.integer({ min: -30, max: 30 }),
  }),
  { minLength: 0, maxLength: 20 },
);
const baseState = (money) => ({ time: 100, char: { money, hp: [8, 10], special: {} }, inv: [], skills: [], flags: [], varTree: {} });

describe("I01 银两与气血：CHANGE_VITALS_SILVER 落账后 money≥0、hp 钳 [0,上限]", () => {
  it("任意 moneyDelta/hpDelta 序列：money 不为负、hp 不越界、changes.char 必在", () => {
    check(fc.property(fc.integer({ min: 0, max: 1000 }), silverFacts, (m, facts) => {
      const out = materializeFacts(baseState(m), facts, {});
      CALLS.i01++;
      if (!facts.length) return; // 空事实无落账是契约——不作为性质样本
      expect(out.changes.char, "changes.char 必须存在（不许静默回退初始值）").toBeTruthy();
      expect(Number.isFinite(out.changes.char.money)).toBe(true);
      expect(out.changes.char.money).toBeGreaterThanOrEqual(0);
      const cap = effectiveMaxHp(out.changes.char.hp[1], out.changes.skills || []);
      expect(out.changes.char.hp[0]).toBeGreaterThanOrEqual(0);
      expect(out.changes.char.hp[0]).toBeLessThanOrEqual(cap);
    }));
  });
  it("超支序列：无 clamp 时必负的输入，结果恰好钳在 0（钳位真被走到）", () => {
    check(fc.property(
      fc.integer({ min: 0, max: 50 }),
      fc.array(fc.integer({ min: 60, max: 500 }), { minLength: 1, maxLength: 5 }),
      (m, deltas) => {
        const facts = deltas.map((d, i) => ({ id: `FX${i}`, op: "CHANGE_VITALS_SILVER", moneyDelta: -d }));
        const out = materializeFacts(baseState(m), facts, {});
        CALLS.i01++;
        // 见证前提：无 clamp 的朴素加总确实为负——本样本真的在考 clamp
        expect(m + deltas.reduce((a, d) => a - d, 0)).toBeLessThan(0);
        expect(out.changes.char.money).toBe(0);
      },
    ));
  });
  it("反例：喂违反前提的 NaN moneyDelta，money 变 NaN——有限性断言必红", () => {
    expectTeeth(fc.property(fc.constant(null), () => {
      const out = materializeFacts(baseState(100), [{ id: "FN", op: "CHANGE_VITALS_SILVER", moneyDelta: NaN }], {});
      expect(Number.isFinite(out.changes.char.money)).toBe(true);
    }));
  });
});

describe("I02 气血：hpFromNeigong 上限为正且单调", () => {
  it("任意内功/体魄输入上限为正、对内功单调不减", () => {
    check(fc.property(
      fc.integer({ min: 0, max: 5000 }), fc.integer({ min: 1, max: 10 }), fc.integer({ min: 0, max: 500 }),
      (neigong, body, delta) => {
        CALLS.i02++;
        const hp = hpFromNeigong(neigong, body);
        expect(hp).toBeGreaterThan(0);
        expect(hpFromNeigong(neigong + delta, body)).toBeGreaterThanOrEqual(hp);
      },
    ));
  });
  it("反例：对真实函数做反向单调断言必红", () => {
    expectTeeth(fc.property(fc.integer({ min: 0, max: 500 }), fc.integer({ min: 1, max: 10 }), (n, b) => {
      expect(hpFromNeigong(n + 100, b)).toBeLessThan(hpFromNeigong(n, b));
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
      CALLS.i03++;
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
      CALLS.i03++;
      const ids = Array.from({ length: n }, (_, i) => makeItem({ name: `器${i}` }).id);
      expect(new Set(ids).size).toBe(n);
    }));
  });
  it("getEquipped 只回 equipped=true 的物件", () => {
    check(fc.property(invArb, (inv) => {
      CALLS.i03++;
      for (const it of getEquipped(inv, "weapon")) expect(it.equipped).toBe(true);
    }));
  });
  it("反例：对真实函数结果做「单切即原状」断言必红", () => {
    expectTeeth(fc.property(invArb, fc.nat(), (inv, idx) => {
      const target = inv[idx % inv.length];
      const once = toggleEquip(inv, target.id);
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
  const countActive = (cs) => Object.keys(cs).filter((k) => cs[k]?.unlocked && cs[k]?.active && !cs[k]?.servantOf).length;
  it("任意入队序列后 active 槽至多一个", () => {
    check(fc.property(fc.array(npcArb, { minLength: 1, maxLength: 8 }), (npcs) => {
      let cs = {};
      for (const n of npcs) { cs = unlockImportedCompanion(cs, { ...n, signatureMoves: null }); CALLS.i04++; }
      expect(countActive(cs)).toBeLessThanOrEqual(1);
    }));
  });
  it("同名重复入队幂等：状态不再变化", () => {
    check(fc.property(npcArb, (n) => {
      CALLS.i04++;
      const once = unlockImportedCompanion({}, { ...n, signatureMoves: null });
      expect(unlockImportedCompanion(once, { ...n, signatureMoves: null })).toBe(once);
    }));
  });
  it("activeCompanionKey 与 active 槽一致", () => {
    check(fc.property(fc.array(npcArb, { minLength: 1, maxLength: 6 }), (npcs) => {
      let cs = {};
      for (const n of npcs) { cs = unlockImportedCompanion(cs, { ...n, signatureMoves: null }); CALLS.i04++; }
      const key = activeCompanionKey(cs);
      if (key) expect(cs[key].active).toBe(true);
    }));
  });
  it("反例：前提违反（初始状态已腐败双 active）+ 短路重入，互斥必破——真实函数输出", () => {
    expectTeeth(fc.property(fc.constant(null), () => {
      // 腐败初态违反「状态良构」前提；对已入队者重入触发幂等短路，腐败被原样带出
      const corrupted = {
        imported_甲: { unlocked: true, active: true, data: { name: "甲" }, imported: true },
        imported_乙: { unlocked: true, active: true, data: { name: "乙" }, imported: true },
      };
      const out = unlockImportedCompanion(corrupted, { name: "甲", levelCap: 1, brief: "x", signatureMoves: null });
      const keys = Object.keys(out).filter((k) => out[k]?.unlocked && out[k]?.active);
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
      CALLS.i05++;
      const once = migrateLegacySnapshot(JSON.parse(JSON.stringify(snap)));
      const twice = migrateLegacySnapshot(JSON.parse(JSON.stringify(once)));
      expect(twice).toEqual(once);
    }));
  });
  it("反例：真实迁移后旧名必消失的输入上断言旧名仍在——必红", () => {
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
  it("样本集非空（防数据变动静默空跑）", () => {
    expect(districtNames.length).toBeGreaterThan(0);
    expect(allPairs.length).toBeGreaterThan(0);
  });
  it("登记的房间 getInnerRoom 必命中且就是登记对象本身", () => {
    check(fc.property(fc.constantFrom(...allPairs), ([d, roomName]) => {
      CALLS.i06++;
      expect(getInnerRoom(d, roomName)).toBe(INNER_MAP[d].rooms[roomName]);
    }), { seed: SEED, numRuns: 30 });
  });
  it("getBuildingIdForInnerRoom 对登记房间反解稳定（两次一致、类型稳定）", () => {
    check(fc.property(fc.constantFrom(...allPairs), ([d, roomName]) => {
      CALLS.i06++;
      expect(getBuildingIdForInnerRoom(d, roomName)).toBe(getBuildingIdForInnerRoom(d, roomName));
      const a = getBuildingIdForInnerRoom(d, roomName);
      expect(a == null || typeof a === "string").toBe(true);
    }), { seed: SEED, numRuns: 30 });
  });
  it("未登记房间名反解为 null（不串房）", () => {
    check(fc.property(fc.constantFrom(...districtNames), (d) => {
      CALLS.i06++;
      expect(getInnerRoom(d, "【不存在的房间】" + d)).toBeNull();
    }), { seed: SEED, numRuns: 10 });
  });
  it("反例：伪造房名断言命中真实函数——必红", () => {
    expectTeeth(fc.property(fc.constant(null), () => {
      const [d, roomName] = allPairs[0];
      expect(getInnerRoom(d, roomName + "__伪造")).toBeTruthy();
    }));
  });
});

describe("I07 状态写入：mvu 保护路径不落笔", () => {
  // 真实保护路径来自 FIELDS 里 ai:false 的登记（游走册/驻足锁/旁白/好感日增/起居注）
  const protectedPaths = fc.constantFrom(
    "世界.游走册.某人", "世界.驻足锁.某人", "世界.旁白.即景", "世界.好感日增.某人", "世界.起居注.某人",
  );
  it("生成器覆盖的全部路径 isProtectedMvuPath 均为真（防空跑前提）", () => {
    check(fc.property(protectedPaths, (path) => {
      expect(isProtectedMvuPath(path)).toBe(true);
    }));
  });
  it("mvu 写保护路径：被拒绝（reason 在）且状态引用不变", () => {
    check(fc.property(protectedPaths, fc.integer(), (path, val) => {
      CALLS.i07++;
      const state = { varTree: { 世界: {} }, char: { hp: [5, 5] } };
      const out = applyWrite(state, { op: "set", path, value: val }, { source: "mvu" });
      expect(typeof out.reason).toBe("string");
      expect(out.state).toBe(state);
    }));
  });
  it("反例：同一写入去掉 mvu 前提（系统侧写入不受此闸），保护不变量即破——真实函数", () => {
    expectTeeth(fc.property(fc.constantFrom("世界.游走册.某人"), (path) => {
      const state = { varTree: { 世界: {} }, char: { hp: [5, 5] } };
      const out = applyWrite(state, { op: "set", path, value: 1 }, {}); // 无 source=mvu → 闸不在保护范围
      expect(out.state).toBe(state); // 若闸在，状态不变；实际被写入——必红
    }));
  });
});

describe("I08 战利品：切磋与见真章同口径（赢了就夺），只有 spar 声明的比试不夺物", () => {
  const npcArb = fc.record({
    name: fc.constant("靶子"),
    spar: fc.boolean(), lethal: fc.boolean(), hostile: fc.boolean(),
    tag: fc.boolean(), forcedHostile: fc.boolean(),
  });
  it("spar=true 时无论敌对标如何一律不夺物；app 包装层结论一致", () => {
    check(fc.property(npcArb, (npc) => {
      CALLS.i08++;
      const n = { ...npc, tag: npc.tag ? "bounty" : "" };
      const state = { varTree: {} };
      if (npc.spar) expect(duelSpoilsAllowed(state, n, {})).toBe(false);
      expect(appDuelSpoilsAllowed(state, n, {})).toBe(duelSpoilsAllowed(state, n, {}));
    }));
  });
  it("lethal/hostile/forcedHostile 任一真且非 spar 必夺物", () => {
    check(fc.property(npcArb, (npc) => {
      CALLS.i08++;
      const n = { ...npc, spar: false, tag: "" };
      if (npc.lethal || npc.hostile || npc.forcedHostile) {
        expect(duelSpoilsAllowed({ varTree: {} }, n, { lethal: npc.lethal })).toBe(true);
      }
    }));
  });
  it("全素（无任何标）的普通切磋也夺物（BATTLE-1 主人口径）", () => {
    CALLS.i08++;
    expect(duelSpoilsAllowed({ varTree: {} }, { name: "好友" }, {})).toBe(true);
  });
  it("反例：断言真实函数 spar 也夺物——必红", () => {
    expectTeeth(fc.property(fc.constant(null), () => {
      expect(duelSpoilsAllowed({ varTree: {} }, { name: "x", spar: true, hostile: true }, {})).toBe(true);
    }));
  });
});

describe("I09 偷窃：成功率有界单调、判定与概率自洽", () => {
  const input = fc.record({
    fav: fc.integer({ min: -50, max: 300 }), agi: fc.integer({ min: 0, max: 100 }), bonus: fc.integer({ min: 0, max: 30 }),
  });
  it("rate 恒有界、对 fav/agi 单调不减", () => {
    check(fc.property(input, fc.integer({ min: 0, max: 30 }), ({ fav, agi, bonus }, extra) => {
      CALLS.i09++;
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
        CALLS.i09++;
        const out = attemptSteal(fav, agi, bonus);
        expect(out.success).toBe(out.roll < out.rate);
        expect(out.rate).toBe(stealSuccessRate(fav, agi, bonus));
      }
    }));
  });
  it("反例：喂违反前提的负 bonus（契约非负），rate 跌破零——下界断言必红", () => {
    expectTeeth(fc.property(fc.constant(null), () => {
      const r = stealSuccessRate(0, 0, -100);
      expect(r).toBeGreaterThanOrEqual(0);
    }));
  });
});

describe("I10 品阶价格：单调递增、折扣价有界", () => {
  const catArb = fc.constantFrom(...Object.values(ITEM_CATEGORY));
  it("价格随品阶单调不减；卖价不高于买价；折扣价正且随口才单调不增", () => {
    check(fc.property(catArb, fc.integer({ min: 1, max: 9 }), (cat, wit) => {
      CALLS.i10++;
      const prices = QUALITY.map((q) => priceForQuality(cat, q));
      for (let i = 1; i < prices.length; i++) {
        expect(prices[i].buyPrice).toBeGreaterThanOrEqual(prices[i - 1].buyPrice);
      }
      for (const p of prices) {
        expect(p.sellPrice).toBeLessThanOrEqual(p.buyPrice);
        const d = discountedBuyPrice(p.buyPrice, wit);
        expect(d).toBeGreaterThan(0);
        expect(discountedBuyPrice(p.buyPrice, wit + 1)).toBeLessThanOrEqual(d);
      }
    }));
  });
  it("rollQuality 输出恒在六档内", () => {
    check(fc.property(fc.integer({ min: 1, max: 10 }), (luck) => {
      for (let i = 0; i < 10; i++) { CALLS.i10++; expect(QUALITY).toContain(rollQuality(luck)); }
    }));
  });
  it("反例：对真实函数做「卖价超买价」反向断言——必红", () => {
    expectTeeth(fc.property(fc.constant(null), () => {
      const p = priceForQuality("weapon", "红");
      expect(p.sellPrice).toBeGreaterThan(p.buyPrice);
    }));
  });
});

describe("元测试：每条性质都真的调到了被测函数", () => {
  it("I01–I10 调用计数全部大于零", () => {
    for (const [k, n] of Object.entries(CALLS)) {
      expect(n, `${k} 覆盖为零——性质在空跑`).toBeGreaterThan(0);
    }
  });
});
