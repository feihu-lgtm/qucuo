// 十八功迁移覆盖回归（PR D4 重录）：①读槽链路 applySnapshot 必须补迁移；②卡片创角覆盖内外功后必须按卡片值重迁移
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

describe("applySnapshot 读槽迁移（Review BUG：曾整链绕过；PR D4 重录为十八功 v2 口径）", () => {
  beforeEach(() => {
    // 每个用例前把 store 重置到一局全新开局，避免跨例串档
    const state = buildInitialGameState(null, 42);
    for (const key of Object.keys(state)) {
      if (typeof gameActions[`set${key[0].toUpperCase()}${key.slice(1)}`] === "function") {
        gameActions[`set${key[0].toUpperCase()}${key.slice(1)}`](state[key], { raw: true });
      }
    }
  });

  it("无 martialDims 旧槽读入后十八功 v2 齐备，内功平移，无潜能时气血不动", () => {
    const full = buildInitialGameState(null, 42);
    const legacyChar = { ...full.char, neigong: 33, waigong: 44, hp: [120, 200] };
    delete legacyChar.martialDims;
    useTestHook().applySnapshot({ ...full, char: legacyChar, pot: 0, preset: full.preset, claimedMilestones: [...(full.claimedMilestones ?? [])] });
    const after = gameStore.getState().char;
    expect(after.martialDims.version).toBe(2);
    expect(after.martialDims.dims.内功).toBe(33);
    expect(after.neigong).toBe(33);
    expect(after.hp).toEqual([120, 200]);
  });

  it("已有 v2 十八功的新档读入后数值保留不重迁", () => {
    const full = buildInitialGameState(null, 42);
    const md = full.char.martialDims;
    const trainedChar = { ...full.char, martialDims: { ...md, dims: { ...md.dims, 轻功: 55 }, arts: { ...md.arts, 剑法: 70 } } };
    useTestHook().applySnapshot({ ...full, char: trainedChar, pot: 0, preset: full.preset, claimedMilestones: [...(full.claimedMilestones ?? [])] });
    const after = gameStore.getState().char;
    expect(after.martialDims.dims.轻功).toBe(55);
    expect(after.martialDims.arts.剑法).toBe(70);
  });
});

describe("卡片创角重迁移语义（PR D4：十八功 v2 角色卡口径）", () => {
  it("覆盖内外功后按卡片值重迁移：内功 = 卡片 neigong，不残留预设", async () => {
    const { ensureMartialV2 } = await import("../../domain/rules/combat/martialMigrateV2.js");
    const preset = ensureMartialV2({ name: "侠", neigong: 5, waigong: 5, special: {} }, { isNew: true }).char;
    const next = { ...preset, neigong: 66, waigong: 77 };
    delete next.martialDims;
    const migrated = ensureMartialV2(next, { fromCard: true, skills: [{ name: "断水刀", id: "kf_hf_duanshui" }] }).char;
    expect(migrated.martialDims.dims.内功).toBe(66);
    expect(migrated.martialDims.arts.刀法).toBe(77);
    expect(migrated.martialDims.arts.剑法).toBeLessThan(77);
  });
  it("useCardImportHandlers 源码锁：覆盖后 delete + 重迁移两连击存在", async () => {
    const { readFileSync } = await import("node:fs");
    const src = readFileSync(new URL("./useCardImportHandlers.js", import.meta.url), "utf8");
    expect(src).toContain("delete next.martialDims");
    expect(src).toContain("ensureMartialV2(next, { skills: fromCard.skills, fromCard: true");
  });
});

describe("十八功读槽迁移（A3：skills、varTree、pot 取 snap 顶层）", () => {
  it("读老槽：十八功 v2 齐备、旧外功按已学武学继承、旧潜能一次性折算且 pot 归零", async () => {
    {
      const full = buildInitialGameState(null, 42);
      const legacyChar = { ...full.char, neigong: 30, waigong: 50, hp: [120, 200] };
      delete legacyChar.martialDims;
      const skills = [{ id: "kf_hf_duanshui", name: "断水刀", type: "招式", stage: "入门" }];
      const snap = { ...full, char: legacyChar, skills, pot: 40, preset: full.preset, claimedMilestones: [...(full.claimedMilestones ?? [])] };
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
    }
  });
  it("useAutosave 源码锁：迁移必传顶层 snap.skills 与 snap.varTree，pot 原样写", async () => {
    const { readFileSync } = await import("node:fs");
    const src = readFileSync(new URL("./useAutosave.js", import.meta.url), "utf8");
    expect(src).toContain("varTree: snap.varTree, skills: snap.skills, pot: snap.pot");
    expect(src).toContain("{ raw: true }");
  });
});
