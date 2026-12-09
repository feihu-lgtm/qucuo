// 地宫存档写入口（store 层统一写边界）：ui 不直接 gameActions.setDungeonRun——
// 世界生成回写/活动图档持久化/换图重置三处写收在这里，ui 层只调语义化函数。
import { gameActions, gameStore } from "../../../store/gameStore.js";
import { deserializeMapRun, normalizeDungeonStore, syncDungeonWorld } from "../rules/engine.js";
import { stampFairExpiry } from "../rules/mapRun.js";

// 开放会场暂离的那一趟单独挂在该会场自己的世界上（worlds[districtKey].pausedRun），不占唯一的活动槽：
// 暂离后再进别的地宫，活动槽换成那座宫的进度，会场的所得原样等着（Devin Review #993）。
// 会场世界按日换代（村口大集一天一换）时，暂离的那一趟跟着搬到新世界上，不随旧世界丢掉。
export function persistDungeonWorld(dungeonStore, districtKey, world) {
  const latest = normalizeDungeonStore(gameStore?.getState?.()?.dungeonRun);
  const paused = latest.worlds?.[districtKey]?.pausedRun || dungeonStore.worlds?.[districtKey]?.pausedRun;
  gameActions.setDungeonRun({
    active: latest.active ?? dungeonStore.active,
    worlds: { ...latest.worlds, [districtKey]: paused && !world?.pausedRun ? { ...world, pausedRun: paused } : world },
  });
}

/** 会场暂离的那一趟（没有就 null）：只读，不改存档 */
export function pausedVenueRun(dungeonStore, districtKey) {
  const raw = dungeonStore?.worlds?.[districtKey]?.pausedRun;
  return raw ? deserializeMapRun(raw) : null;
}

/**
 * 暂离开放会场：会场里花的银子先从钱袋里实扣（买下的东西已在这一趟的所得里），
 * 这一趟改记成「已扣过」，散集结算时不再扣第二次；随后把这一趟挂到会场世界上、腾出活动槽。
 * 返回实扣的银两数，供界面落事实行。
 */
export function pauseVenueRun(districtKey, run, { currentWorld, fallbackTime = 0 } = {}) {
  if (!districtKey || !run) return 0;
  const latest = normalizeDungeonStore(gameStore?.getState?.()?.dungeonRun);
  const wallet = Math.max(0, Number(gameStore?.getState?.()?.char?.money) || 0);
  const spent = Math.min(wallet, Math.max(0, Number(run.spentMoney) || 0));
  if (spent > 0) gameActions.setChar?.((c) => ({ ...c, money: Math.max(0, (Number(c?.money) || 0) - spent) }));
  const baseWorld = latest.worlds?.[districtKey] || currentWorld;
  const parked = { ...run, spentMoney: 0, charMoney: Math.max(0, (Number(run.charMoney) || 0) - spent), worldSeed: run.worldSeed || baseWorld?.seed || null };
  const onThisMap = !parked.worldSeed || !baseWorld?.seed || parked.worldSeed === baseWorld.seed;
  const synced = baseWorld ? (onThisMap ? syncDungeonWorld(baseWorld, parked, { time: gameStore?.getState?.()?.time ?? fallbackTime }) : baseWorld) : { districtKey };
  gameActions.setDungeonRun({
    active: latest.active?.districtKey === districtKey ? null : latest.active,
    worlds: { ...latest.worlds, [districtKey]: { ...synced, pausedRun: parked } },
  });
  return spent;
}

/**
 * 回到暂离的会场：取下挂着的那一趟放回活动槽。钱袋在外头可能变了，
 * 会场里可花的银子按此刻钱袋重算（暂离时已实扣，spentMoney 归零）。返回放回去的这一趟。
 */
export function resumeVenueRun(districtKey) {
  const latest = normalizeDungeonStore(gameStore?.getState?.()?.dungeonRun);
  const world = latest.worlds?.[districtKey];
  if (!world?.pausedRun) return null;
  const wallet = Math.max(0, Number(gameStore?.getState?.()?.char?.money) || 0);
  const run = { ...deserializeMapRun(world.pausedRun), charMoney: wallet, spentMoney: 0 };
  const { pausedRun: _drop, ...rest } = world;
  gameActions.setDungeonRun({ active: run, worlds: { ...latest.worlds, [districtKey]: rest } });
  return run;
}

export function persistActiveDungeonMapRun(districtKey, nextMapRun, { currentWorld, fallbackTime = 0 } = {}) {
  if (!districtKey || !nextMapRun) return;
  const latest = normalizeDungeonStore(gameStore?.getState?.()?.dungeonRun);
  const baseWorld = latest.worlds?.[districtKey] || currentWorld;
  // 暂离那一趟属于哪张图（worldSeed）：会场按日换代后再续上，旧图上开的近路、开过的箱不记到新图上（Devin Review，PR 993）
  const sameWorld = !nextMapRun.worldSeed || !baseWorld?.seed || nextMapRun.worldSeed === baseWorld.seed;
  const at = { time: gameStore?.getState?.()?.time ?? fallbackTime };
  const synced = baseWorld && sameWorld ? syncDungeonWorld(baseWorld, nextMapRun, at) : stampFairExpiry(baseWorld, nextMapRun, at);
  gameActions.setDungeonRun({
    active: nextMapRun.status === "exploring" || nextMapRun.status === "combat" ? nextMapRun : null,
    worlds: synced ? { ...latest.worlds, [districtKey]: synced } : latest.worlds,
  });
}

export function resetDungeonWorldRun(districtKey, freshWorld) {
  const latest = normalizeDungeonStore(gameStore?.getState?.()?.dungeonRun);
  gameActions.setDungeonRun({
    active: null,
    worlds: { ...latest.worlds, [districtKey]: freshWorld },
  });
}
