// #667/#668 地宫 BOSS 击杀持久化与名器掉落回归：
// 击杀是硬账——随 run 序列化、7 天世界同步与再进图都不得复活；名器双轨首通线索、二通认主。
import { describe, expect, it } from "vitest";
import {
  applyMapBattleResult,
  deserializeMapRun,
  ensureDungeonWorld,
  isGridRoomConsumed,
  moveRoom,
  serializeMapRun,
  startMapRun,
  syncDungeonWorld,
} from "./mapRun.js";
import { routeRoomAction } from "./actionRouter.js";
import { DUNGEON_DISTRICTS_ALL } from "../data/districts.js";
import { settleMapRun } from "../features/logic.js";

const DK = "断鞍古驿";
const CFG = DUNGEON_DISTRICTS_ALL[DK];
const CHAR = { hp: [9999, 9999], money: 0 };

function pathTo(map, from, to) {
  const prev = { [from]: null };
  const queue = [from];
  while (queue.length) {
    const cur = queue.shift();
    if (cur === to) break;
    for (const [dir, nextRoom] of Object.entries(map.rooms[cur]?.exits || {})) {
      if (!(nextRoom in prev)) { prev[nextRoom] = [cur, dir]; queue.push(nextRoom); }
    }
  }
  const dirs = [];
  for (let cur = to; prev[cur]; cur = prev[cur][0]) dirs.unshift(prev[cur][1]);
  return dirs;
}

function goTo(runState, target) {
  let rs = runState;
  for (const dir of pathTo(rs.map, rs.current, target)) {
    rs = moveRoom(rs, dir).runState;
    if (rs.status !== "exploring") break;
  }
  return rs;
}

function killBoss({ world = ensureDungeonWorld(DK, null, { time: 0 }), flags = [] } = {}) {
  const base = startMapRun(DK, "s", { world, char: CHAR, flags });
  let rs = goTo(base, world.map.bossRoom);
  const label = rs.map.rooms[rs.current].roomEvent.options[0].label;
  expect(label).toContain(CFG.boss.name);
  const fight = routeRoomAction(rs, label, { attrs: {} }).runState;
  expect(fight.status).toBe("combat");
  return { world, won: applyMapBattleResult(fight, { outcome: "win", playerHp: 9999 }) };
}

describe("地宫 BOSS 击杀持久化（#667）", () => {
  it("断鞍古驿 BOSS 击杀后记入硬账：bossDefeated 随序列化往返保留", () => {
    const { world, won } = killBoss();
    expect(won.status).toBe("victory");
    expect(won.bossDefeated).toBe(true);
    expect(isGridRoomConsumed(won, world.map.bossRoom, won.map.rooms[world.map.bossRoom])).toBe(true);

    const loaded = deserializeMapRun(serializeMapRun(won));
    expect(loaded.bossDefeated).toBe(true);
    expect(isGridRoomConsumed(loaded, world.map.bossRoom, loaded.map.rooms[world.map.bossRoom])).toBe(true);
  });

  it("同步进 7 天世界后再进图：BOSS 房不再刷出迎战按钮（不原地复活）", () => {
    const { world, won } = killBoss();
    const synced = syncDungeonWorld(world, won, { time: 72 }); // 第 4 天
    expect(synced.bossDefeated).toBe(true);
    expect(synced.bossClearedDay).toBe(4);

    const again = startMapRun(DK, "again", { world: synced, char: CHAR });
    expect(again.bossDefeated).toBe(true);
    const atBoss = goTo(again, synced.map.bossRoom);
    expect(atBoss.current).toBe(synced.map.bossRoom);
    const ev = atBoss.map.rooms[atBoss.current].roomEvent;
    expect(ev?.options?.some((o) => o.isBossAction) || false).toBe(false);
    expect(ev ?? null).toBeNull();
  });

  it("旧视图里残留未了结的 BOSS 事件时，读档按账本校正掉迎战入口", () => {
    const { world, won } = killBoss();
    const stale = JSON.parse(JSON.stringify(won));
    stale.map.rooms[world.map.bossRoom].roomEvent = {
      kind: "boss",
      desc: CFG.boss.desc,
      resolved: false,
      options: [{ label: `迎战镇宫首领·${CFG.boss.name}`, isBossAction: true }],
    };
    const loaded = deserializeMapRun(stale);
    expect(loaded.map.rooms[world.map.bossRoom].roomEvent).toBeNull();
  });
});

describe("地宫 BOSS 名器掉落（#668）", () => {
  it("首通断鞍古驿只出线索腰牌；名器「百炼玄铁大刀」不提前掉落", () => {
    const { won } = killBoss();
    const names = won.loot.items.map((i) => (typeof i === "string" ? i : i?.name));
    expect(names).toContain(CFG.divineArm.clueItem);
    expect(names).not.toContain("百炼玄铁大刀");
  });

  it("有通关记录后再通：名器入 loot，序列化往返保留，出宫结算进背包并置神兵旗标", () => {
    const { won } = killBoss({ flags: [CFG.clearFlag] });
    const names = won.loot.items.map((i) => (typeof i === "string" ? i : i?.name));
    expect(names).toContain("百炼玄铁大刀");
    expect(won.divineFlags).toContain(CFG.divineArm.flag);

    const loaded = deserializeMapRun(serializeMapRun(won));
    expect(loaded.loot.items.map((i) => (typeof i === "string" ? i : i?.name))).toContain("百炼玄铁大刀");

    const state = { char: { name: "主角", money: 0, hp: [100, 100] }, inv: [], exp: 0, pot: 0, time: 0, flags: [CFG.clearFlag] };
    const settled = settleMapRun(state, loaded, { now: 1 });
    expect(settled.changes.inv.map((i) => i.name)).toContain("百炼玄铁大刀");
    expect(settled.changes.flags).toContain(CFG.divineArm.flag);
    expect(settled.logs.some((l) => l.text.includes("百炼玄铁大刀"))).toBe(true);
  });
});
