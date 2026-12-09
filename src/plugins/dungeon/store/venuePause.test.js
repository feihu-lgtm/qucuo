// Devin Review #993 回归：村口大集暂离——
// 一、暂离后再进别的地宫，大集挂着的所得不被冲掉，回来还能接着逛；
// 二、会场里花的银子暂离时当场实扣，外头不能再花一遍，散集结算也不扣第二次。
import { beforeEach, describe, expect, it } from "vitest";
import { gameStore } from "../../../store/gameStore.js";
import { startMapRun } from "../rules/mapRun.js";
import { getGameDayFromTime, normalizeDungeonStore } from "../rules/engine.js";
import { pauseVenueRun, pausedVenueRun, persistActiveDungeonMapRun, persistDungeonWorld, resumeVenueRun } from "./dungeonWrites.js";
import { settleMapRun } from "../features/logic.js";

const CHAR = { hp: [100, 100], money: 30, special: {} };
const store = () => normalizeDungeonStore(gameStore.getState().dungeonRun);

beforeEach(() => {
  gameStore.setState({ dungeonRun: { active: null, worlds: {} }, char: { ...CHAR }, time: 240, flags: [], inv: [], skills: [] });
});

// 大集里开了箱、花光钱袋的 30 两买下金蛋
const boughtAtFair = () => {
  const run = startMapRun("村口大集", "fair1", { char: CHAR });
  return { ...run, spentMoney: 30, loot: { ...run.loot, money: 12, items: [...run.loot.items, { name: "金蛋" }] } };
};

describe("村口大集暂离", () => {
  it("暂离后进白塔地宫，大集挂着的所得原样等着；回来接着逛", () => {
    const fair = boughtAtFair();
    persistActiveDungeonMapRun("村口大集", fair, {});
    pauseVenueRun("村口大集", fair, {});
    expect(store().active).toBeNull();
    const pagoda = startMapRun("白塔地宫", "pg1", { char: gameStore.getState().char });
    persistActiveDungeonMapRun("白塔地宫", pagoda, {});
    expect(store().active.districtKey).toBe("白塔地宫");
    const parked = pausedVenueRun(store(), "村口大集");
    expect(parked.loot.items.map((i) => i.name)).toContain("金蛋");
    expect(parked.loot.money).toBe(12);
    const back = resumeVenueRun("村口大集");
    expect(back.current).toBe(fair.current);
    expect(store().active.districtKey).toBe("村口大集");
    expect(pausedVenueRun(store(), "村口大集")).toBeNull();
  });

  it("会场世界按日换代时，暂离的那一趟搬到新世界上", () => {
    const fair = boughtAtFair();
    pauseVenueRun("村口大集", fair, {});
    persistDungeonWorld(store(), "村口大集", { districtKey: "村口大集", seed: "新的一天" });
    expect(store().worlds["村口大集"].seed).toBe("新的一天");
    expect(pausedVenueRun(store(), "村口大集")?.loot.money).toBe(12);
  });

  it("暂离当场扣掉会场里花的 30 两；外头钱袋为空，回来后可花的只剩会场所得，结算不再扣第二次", () => {
    const fair = boughtAtFair();
    const spent = pauseVenueRun("村口大集", fair, {});
    expect(spent).toBe(30);
    expect(gameStore.getState().char.money).toBe(0);
    gameStore.setState({ char: { ...gameStore.getState().char, money: 5 } }); // 外头又挣了 5 两
    const back = resumeVenueRun("村口大集");
    expect(back.spentMoney).toBe(0);
    expect(back.charMoney).toBe(5);
    const res = settleMapRun(gameStore.getState(), { ...back, status: "retreated" });
    expect(res.changes.char.money).toBeGreaterThanOrEqual(5);
  });
});

describe("村口大集暂离 · 复审", () => {
  it("会场按日换代后续上旧图那一趟：再走一步、再结算，旧图开的近路都不记到新图上", () => {
    gameStore.setState({ dungeonRun: { active: null, worlds: { 村口大集: { districtKey: "村口大集", seed: "旧的一天", unlockedExits: [] } } } });
    const fair = { ...boughtAtFair(), unlockedExits: ["老槐树近路"] };
    pauseVenueRun("村口大集", fair, {});
    expect(pausedVenueRun(store(), "村口大集").worldSeed).toBe("旧的一天");
    persistDungeonWorld(store(), "村口大集", { districtKey: "村口大集", seed: "新的一天", unlockedExits: [] });
    const back = resumeVenueRun("村口大集");
    expect(back.worldSeed).toBe("旧的一天");
    persistActiveDungeonMapRun("村口大集", { ...back, step: back.step + 1 }, {});
    expect(store().worlds["村口大集"].unlockedExits).toEqual([]);
    const res = settleMapRun(gameStore.getState(), { ...store().active, status: "retreated" });
    expect(res.changes.dungeonRun.worlds["村口大集"].unlockedExits).toEqual([]);
  });

  it("复审：续上旧图那一趟走完，新图也按当天散集、次日换图到期", () => {
    gameStore.setState({ time: 240, dungeonRun: { active: null, worlds: { 村口大集: { districtKey: "村口大集", seed: "旧的一天", unlockedExits: [], expiresAtDay: 11 } } } });
    const fair = { ...boughtAtFair() };
    pauseVenueRun("村口大集", fair, {});
    persistDungeonWorld(store(), "村口大集", { districtKey: "村口大集", seed: "新的一天", unlockedExits: [], expiresAtDay: 17 });
    const back = resumeVenueRun("村口大集");
    persistActiveDungeonMapRun("村口大集", { ...back, step: back.step + 1 }, {});
    const due = getGameDayFromTime(240) + 1;
    expect(store().worlds["村口大集"].expiresAtDay).toBe(due);
    const res = settleMapRun(gameStore.getState(), { ...store().active, status: "retreated" });
    expect(res.changes.dungeonRun.worlds["村口大集"].expiresAtDay).toBe(due);
  });
});

