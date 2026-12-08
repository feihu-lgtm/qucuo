import { describe, expect, it } from "vitest";
import { canTake, pillScale, satchelKind, satchelView } from "./satchel.js";
import { rollWithdraw, withdrawGate, withdrawMethods, withdrawOdds } from "./withdraw.js";

const dish = (name, hp, tags = ["食品"]) => ({ name, category: "misc", tags, consumable: { hpRestore: hp } });

describe("锦囊", () => {
  it("膳食照菜谱数值回足，大宴一口 46%", () => {
    const view = satchelView([dish("黄金家族诈马全席", 0.46)]);
    const entry = view.tabs.膳食[0];
    expect(entry.eff.kind).toBe("荤膳");
    expect(entry.eff.hpRestore).toBeCloseTo(0.46);
    expect(entry.eff.bellyCost).toBe(1);
  });
  it("分类：素斋、羹汤、酒、丹药", () => {
    expect(satchelKind(dish("峨眉素斋罗汉全席", 0.36, ["食品", "素斋"]))).toBe("素膳");
    expect(satchelKind(dish("松茸鲜菌汤", 0.1))).toBe("羹汤");
    expect(satchelKind(dish("青稞酒", 0.05))).toBe("酒");
    expect(satchelKind({ name: "九转金创丹", category: "misc", consumable: { hpRestore: 0.3 } })).toBe("丹药");
  });
  it("腹余三分吃满就吃不下", () => {
    expect(canTake(dish("烤羊腿", 0.2), { bellyUsed: 2.5 }).ok).toBe(false);
    expect(canTake(dish("甜豆花", 0.1, ["食品", "素"]), { bellyUsed: 2.5 }).ok).toBe(true);
  });
  it("丹毒：第二、三颗减半，第四颗起无效", () => {
    expect([0, 1, 2, 3].map(pillScale)).toEqual([1, 0.5, 0.5, 0]);
    expect(canTake({ name: "金创丹", consumable: { hpRestore: 0.3 } }, { dose: 3 }).ok).toBe(false);
  });
});

describe("抽身与拱手", () => {
  it("切磋是拱手；地宫、擂台不容退走；被麻穴绊住不能退", () => {
    expect(withdrawGate({ fightKind: "spar" }).label).toBe("拱手");
    expect(withdrawGate({ kind: "boss" }).allowed).toBe(false);
    expect(withdrawGate({ fightKind: "hostile", npc: { arenaBout: true } }).allowed).toBe(false);
    expect(withdrawGate({ fightKind: "hostile", statusSlots: { control: "麻穴" } }).allowed).toBe(false);
  });
  it("身法不低于对方必成；否则按公式，多试一次更有望；生死相搏封顶八成五", () => {
    expect(withdrawOdds({ mySpeed: 6, foeSpeed: 5 })).toBe(1);
    const first = withdrawOdds({ mySpeed: 3, foeSpeed: 6, attempts: 1 });
    expect(first).toBeCloseTo((128 * 0.5 + 30) / 256);
    expect(withdrawOdds({ mySpeed: 3, foeSpeed: 6, attempts: 2 })).toBeGreaterThan(first);
    expect(withdrawOdds({ mySpeed: 9, foeSpeed: 5, lethal: true })).toBe(0.85);
  });
  it("掷骰确定；抽身法按身上物件与坐骑给出", () => {
    expect(rollWithdraw({ odds: 0.5, npcName: "甲", round: 3, attempts: 1 })).toBe(rollWithdraw({ odds: 0.5, npcName: "甲", round: 3, attempts: 1 }));
    const ms = withdrawMethods({ baseOdds: 0.4, inv: [{ name: "烟丸" }], hasMount: true });
    expect(ms.map((m) => m.id)).toEqual(["run", "smoke", "mount"]);
    expect(ms[2].odds).toBeCloseTo(0.6);
    expect(withdrawMethods({ baseOdds: 0.4, inv: [{ name: "烟丸" }], usedItems: ["烟丸"] }).map((m) => m.id)).toEqual(["run"]);
  });
});
