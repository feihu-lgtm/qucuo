// 12-11 实测：地宫里点打坐只看外城气血（满血报「已无进益余地」）；推车、包扎、存档排说书人的队；
// 打赢了常常什么都不给。这里钉死地宫打坐、预制标记与战后必得。
import { describe, expect, it } from "vitest";
import { MEDITATE_INPUT, MEDITATE_LIMIT, meditateInRun, routeRoomText } from "./actionRouter.js";
import { makePushPull } from "./puzzles.js";
import { applyMapBattleResult } from "./mapRun.js";
import { setSeed } from "../../../utils/rng.js";

const run = (hp, extra = {}) => ({ status: "exploring", hp, log: [], ...extra });

describe("地宫打坐", () => {
  it("回的是本趟地宫气血，一趟限次，满了说清为何不能再坐", () => {
    let r = run([39, 147]);
    const first = meditateInRun(r);
    expect(first.prefab).toBe(true);
    expect(first.runState.hp[0]).toBe(39 + Math.round(147 * 0.2));
    r = first.runState;
    for (let i = 1; i < MEDITATE_LIMIT; i++) r = meditateInRun(r).runState;
    const blocked = meditateInRun(r);
    expect(blocked.runState).toBe(r);
    expect(blocked.log).toMatch(/时辰紧迫/);
    expect(meditateInRun(run([147, 147])).log).toMatch(/气血尚足/);
    expect(MEDITATE_INPUT.test("打坐运功")).toBe(true);
    expect(MEDITATE_INPUT.test("打坐的和尚是谁")).toBe(false);
  });
});

describe("推拉机关预制", () => {
  it("每一推都即时裁定（prefab），说的是配置里的物件，推动后报还差几步", () => {
    // 判定率封顶 95%，体魄再高也有 5% 会「没使匀」：钉住随机种子，不让这条断言看运气（主干 CI 实测偶发红）
    setSeed(1);
    const inst = makePushPull({ size: 3, start: { x: 0, y: 1 }, target: { x: 2, y: 1 }, stat: "体魄", dc: 0, objectName: "货车", goalName: "硬地" });
    const moved = inst.applyAction({ kind: "push", dir: "e" }, inst.state, { 体魄: 99 });
    expect(moved.log).toMatch(/^货车挪动了一格，离硬地还差一步。$/);
    const stuck = inst.applyAction({ kind: "push", dir: "w" }, inst.state, { 体魄: 99 });
    expect(stuck.log).toContain("货车");
    expect(stuck.log).not.toContain("石像");
    const rs = run([50, 100], { current: "泥坑", activePuzzle: { instance: inst, state: inst.state, room: "泥坑" } });
    expect(routeRoomText(rs, "推向北", { attrs: { 体魄: 99 } }).prefab).toBe(true);
  });
});

describe("地宫战后必得", () => {
  it("掷骰没掉东西时，对手随身至少交出一件，事实行写清银两与物件", () => {
    const rs = {
      status: "combat", hp: [40, 100], log: [], loot: { money: 0, items: [] }, districtKey: "__none__",
      map: { rooms: {} }, current: "巷口",
      activeBattle: { npc: { name: "占道赖账恶霸", carry: [{ name: "风干牦牛肉" }] }, reward: { money: 18, exp: 4, pot: 3 }, roomName: "巷口" },
    };
    const next = applyMapBattleResult(rs, { outcome: "win", loot: null, playerHp: [30, 100] });
    expect(next.loot.items.map((x) => (typeof x === "string" ? x : x?.name))).toContain("风干牦牛肉");
    expect(next.log.at(-1)).toMatch(/得银 18 两、「风干牦牛肉」/);
  });
});
