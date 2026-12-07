// #844 Review-F5 回归锁（随地宫插件边界放在插件目录内）：重开地宫首领唯一锅不重发。
import { describe, it, expect } from "vitest";
import { COOKWARE, cookwareFoundFlag } from "../../../domain/rules/economy/cooking.js";
import { applyMapBattleResult, ensureDungeonWorld, startMapRun } from "./mapRun.js";

describe("Review-F5 地宫重开首领唯一锅不重发", () => {
  const pot = COOKWARE.find((c) => c.ground || c.dungeon) || COOKWARE[0];
  const makeRun = (flags) => {
    const w = ensureDungeonWorld("白塔地宫", null, { time: 0 });
    const rs = startMapRun("白塔地宫", w.seed, { world: w, char: { hp: [100, 100], money: 50 }, flags });
    return {
      ...rs,
      status: "combat",
      current: w.map.exitRooms[1],
      activeBattle: { npc: { id: "e2", name: "撬锁摸经贼" }, roomName: w.map.exitRooms[1], reward: {} },
    };
  };
  it("发现旗已立则 guaranteedLoot 不再入账", () => {
    const next = applyMapBattleResult(makeRun([cookwareFoundFlag(pot.id)]), { outcome: "win", loot: { guaranteedLoot: [pot.name] }, playerHp: [88, 100] });
    const names = (next.loot?.items || []).map((i) => (typeof i === "string" ? i : i?.name));
    expect(names.includes(pot.name)).toBe(false);
  });
  it("无旗首杀照发", () => {
    const next = applyMapBattleResult(makeRun([]), { outcome: "win", loot: { guaranteedLoot: [pot.name] }, playerHp: [88, 100] });
    const names = (next.loot?.items || []).map((i) => (typeof i === "string" ? i : i?.name));
    expect(names.includes(pot.name)).toBe(true);
  });
});
