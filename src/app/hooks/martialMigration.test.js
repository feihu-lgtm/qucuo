// MARTIAL-1 迁移覆盖回归（Review 2 BUG）：
// ①读槽链路 applySnapshot 必须补迁移——旧槽 char 无 martialDims 读入后齐备且 HP/银两不动
// ②卡片创角覆盖内外功后必须按卡片值重迁移——不得残留预设底子
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("react", async (importOriginal) => ({
  ...await importOriginal(),
  useCallback: fn => fn,
  useMemo: fn => fn(),
  useState: value => [value, vi.fn()],
  useRef: current => ({ current }),
  useEffect: (fn) => { /* 挂载 effect 不在本测试范围 */ },
}));

const { useAutosave } = await import("./useAutosave.js");
const { gameStore, gameActions } = await import("../../store/gameStore.js");
const { buildInitialGameState } = await import("../../engine/newGame.js");
const { migrateMartialDims, hasMartialDims } = await import("../../domain/rules/combat/martialDims.js");

globalThis.window = { addEventListener: vi.fn(), removeEventListener: vi.fn() };

function useTestHook() {
  return useAutosave({
    apiCfg: { autoSaveEvery: 99 },
    loadingRef: { current: false },
    pendingTalksRef: { current: 0 },
    restoredInnerRef: { current: null },
    presets: [],
    setGm: vi.fn(),
    setVarTree: vi.fn(),
  });
}

describe("applySnapshot 读槽迁移（Review BUG：曾整链绕过）", () => {
  beforeEach(() => {
    // 每个用例前把 store 重置到一局全新开局，避免跨例串档
    const state = buildInitialGameState(null, 42);
    for (const key of Object.keys(state)) {
      if (typeof gameActions[`set${key[0].toUpperCase()}${key.slice(1)}`] === "function") {
        gameActions[`set${key[0].toUpperCase()}${key.slice(1)}`](state[key]);
      }
    }
  });

  it("无 martialDims 旧槽读入后 char.martialDims 齐备，HP/原内外功不动", () => {
    const full = buildInitialGameState(null, 42);
    // 模拟 MARTIAL-1 之前的旧档：抠掉 martialDims，内外功是玩家修过的值
    const legacyChar = { ...full.char, neigong: 33, waigong: 44, hp: [120, 200] };
    delete legacyChar.martialDims;
    const snap = {
      ...full,
      char: legacyChar,
      preset: full.preset,
      claimedMilestones: [...(full.claimedMilestones ?? [])],
    };
    const hook = useTestHook();
    hook.applySnapshot(snap);
    const after = gameStore.getState().char;
    expect(hasMartialDims(after), "读槽后必须有 martialDims").toBe(true);
    expect(after.martialDims.dims.内功).toBe(33);
    expect(after.martialDims.arts.剑法).toBe(44);
    expect(after.hp).toEqual([120, 200]);
    expect(after.neigong).toBe(33);
    expect(after.waigong).toBe(44);
  });

  it("已有 martialDims 新档读入后数值保留不重迁", () => {
    const full = buildInitialGameState(null, 42);
    const trainedChar = {
      ...full.char,
      martialDims: {
        dims: { 内功: 60, 眼功: 30, 耳功: 10, 硬功: 10, 软功: 10, 轻功: 55 },
        arts: { 剑法: 70, 拳法: 10, 掌法: 10, 指爪: 10, 腿法: 10, 刀法: 10, 枪法: 10, 棍法: 10, 斧法: 10, 奇门: 10, 暗器投掷: 10, 毒术药理: 10 },
        base: { 内功: 20, 眼功: 10, 耳功: 10, 硬功: 10, 软功: 10, 轻功: 10 },
      },
    };
    const hook = useTestHook();
    hook.applySnapshot({ ...full, char: trainedChar, preset: full.preset, claimedMilestones: [...(full.claimedMilestones ?? [])] });
    const after = gameStore.getState().char;
    expect(after.martialDims.dims.轻功).toBe(55);
    expect(after.martialDims.arts.剑法).toBe(70);
    expect(after.martialDims.base.内功).toBe(20);
  });
});

describe("卡片创角重迁移语义（Review BUG：曾残留预设底子）", () => {
  it("覆盖内外功后按卡片值重迁移：内功=卡片 neigong、底子=卡片值不白送", () => {
    // 与 useCardImportHandlers 修复同序列：delete stale → migrateMartialDims
    const presetMigrated = {
      name: "侠", neigong: 5, waigong: 5,
      martialDims: migrateMartialDims({ neigong: 5, waigong: 5 }),
    };
    const fromCard = { neigong: 66, waigong: 77 };
    const next = { ...presetMigrated, neigong: fromCard.neigong, waigong: fromCard.waigong };
    delete next.martialDims;
    next.martialDims = migrateMartialDims(next);
    expect(next.martialDims.dims.内功).toBe(66);
    expect(next.martialDims.arts.刀法).toBe(77);
    expect(next.martialDims.base.内功).toBe(66); // 底子=卡片值，不白送加成
    expect(next.martialDims.dims.内功).not.toBe(5); // 不残留预设
  });
  it("useCardImportHandlers 源码锁：覆盖后 delete+重迁移两连击存在", async () => {
    const { readFileSync } = await import("node:fs");
    const src = readFileSync(new URL("./useCardImportHandlers.js", import.meta.url), "utf8");
    expect(src).toContain("delete next.martialDims");
    expect(src).toContain("next.martialDims = migrateMartialDims(next)");
  });
});

describe("martialV2 读槽迁移（A3：skills、varTree、pot 取 snap 顶层）", () => {
  it("新版存档读老槽：十七功 v2 齐备、旧外功按已学武学继承、旧潜能一次性折算且 pot 归零", async () => {
    const { setMartialV2 } = await import("../../domain/rules/combat/martialScale.js");
    setMartialV2(true);
    try {
      const full = buildInitialGameState(null, 42);
      const legacyChar = { ...full.char, neigong: 30, waigong: 50, hp: [120, 200] };
      delete legacyChar.martialDims;
      const skills = [{ id: "kf_hf_duanshui", name: "断水刀", type: "招式", stage: "入门" }];
      // 武学体系按存档走：新版存档 flags 带 martial_v2，读档时据此打开开关
      const snap = { ...full, char: legacyChar, skills, pot: 40, flags: [...(full.flags || []), "martial_v2"], preset: full.preset, claimedMilestones: [...(full.claimedMilestones ?? [])] };
      useTestHook().applySnapshot(snap);
      const s = gameStore.getState();
      expect(s.char.martialDims.version).toBe(2);
      expect(s.char.martialDims.arts.刀法).toBeGreaterThanOrEqual(50);
      expect(s.char.martialDims.arts.剑法).toBeLessThan(50);
      expect(s.char.martialDims.dims.内功).toBeGreaterThan(30);
      expect(s.pot).toBe(0);
      // 折算抬了内功，气血上限按比例同升
      expect(s.char.hp[0] / s.char.hp[1]).toBeCloseTo(120 / 200, 2);
      const again = { ...snap, char: s.char, skills: s.skills, pot: 0 };
      useTestHook().applySnapshot(again);
      expect(gameStore.getState().char.martialDims).toEqual(s.char.martialDims);
    } finally {
      setMartialV2(false);
    }
  });
  it("useAutosave 源码锁：迁移必传顶层 snap.skills 与 snap.varTree，pot 原样写", async () => {
    const { readFileSync } = await import("node:fs");
    const src = readFileSync(new URL("./useAutosave.js", import.meta.url), "utf8");
    expect(src).toContain("varTree: snap.varTree, skills: snap.skills, pot: snap.pot");
    expect(src).toContain("{ raw: true }");
  });
});

describe("武学体系按存档走（测试期开局二选一）", () => {
  it("读档：flags 带 martial_v2 才开新版；没有就是旧版，旧潜能原样保留", async () => {
    const { martialV2On } = await import("../../domain/rules/combat/martialScale.js");
    const full = buildInitialGameState(null, 42);
    expect(martialV2On()).toBe(false);
    const legacyChar = { ...full.char, neigong: 30, waigong: 50 };
    delete legacyChar.martialDims;
    const base = { ...full, char: legacyChar, pot: 40, preset: full.preset, claimedMilestones: [...(full.claimedMilestones ?? [])] };
    useTestHook().applySnapshot({ ...base, flags: [] });
    expect(martialV2On()).toBe(false);
    expect(gameStore.getState().pot).toBe(40);
    expect(gameStore.getState().char.martialDims.version).toBeUndefined();
    useTestHook().applySnapshot({ ...base, flags: ["martial_v2"] });
    expect(martialV2On()).toBe(true);
    expect(gameStore.getState().pot).toBe(0);
    expect(gameStore.getState().char.martialDims.version).toBe(2);
    buildInitialGameState(null, 7);
    expect(martialV2On()).toBe(false); // 新开局先回旧版，等创角二选一
  });
  it("创角选新版：落 martial_v2 旗并打开开关，开局即十七功起跑线；选旧版不落旗", async () => {
    const { martialV2On, setMartialV2 } = await import("../../domain/rules/combat/martialScale.js");
    const { useCardImportHandlers } = await import("./useCardImportHandlers.js");
    const { bindTurnRuntime } = await import("../../features/turnRuntime.js");
    const tm = await import("../../infra/turnMonitor.js");
    bindTurnRuntime({ getTurnContext: tm.getTurnContext, PHASE: tm.PHASE, turnMonitor: tm.turnMonitor, withTurnContext: tm.withTurnContext });
    const handlers = useCardImportHandlers({ setVarTree: vi.fn(), schedulerRef: { current: null } });
    const create = (martialMode) => {
      const state = buildInitialGameState(null, 42);
      for (const key of Object.keys(state)) {
        const setter = gameActions[`set${key[0].toUpperCase()}${key.slice(1)}`];
        if (typeof setter === "function") setter(state[key], { raw: true });
      }
      handlers.handleCreateCharacter({ name: "试", gender: "男", fromCard: null, special: { 体魄: 6, 根骨: 5, 身法: 7, 悟性: 4, 魅力: 5, 智谋: 5, 气运: 5 }, starterSkillId: "kf_classic_liangyi", martialMode });
      return gameStore.getState();
    };
    const v2 = create("v2");
    expect(martialV2On()).toBe(true);
    expect(v2.flags).toContain("martial_v2");
    expect(v2.char.martialDims.version).toBe(2);
    expect(v2.char.martialDims.dims.硬功).toBe(12);
    const old = create("legacy");
    expect(martialV2On()).toBe(false);
    expect(old.flags).not.toContain("martial_v2");
    expect(old.char.martialDims.version).toBeUndefined();
    setMartialV2(false);
  });
});
