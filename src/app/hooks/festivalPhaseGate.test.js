// Review 实证堵洞：比武擂台与子夜之变此前只查时辰/flag——非正日也能上擂拿奖、出变故。
// 同闸后：idle/prep 一律拒，正日才开。
import { describe, expect, it, vi } from "vitest";
import { gameStore } from "../../store/gameStore.js";
import { settleWubiBracket } from "../../features/festival/logic.js";
import { bindTurnRuntime } from "../../features/turnRuntime.js";
import { getTurnContext, PHASE, turnMonitor, withTurnContext } from "../../infra/turnMonitor.js";

bindTurnRuntime({ getTurnContext, PHASE, turnMonitor, withTurnContext });

vi.mock("react", async (importOriginal) => ({
  ...await importOriginal(),
  useCallback: (fn) => fn,
  useMemo: (fn) => fn(),
  useState: (value) => [value, vi.fn()],
  useRef: (current) => ({ current }),
  useEffect: vi.fn(),
}));

const { useBuildingHandlers } = await import("./useBuildingHandlers.js");

const t = (day, hour) => (day - 1) * 24 + hour;
const mkCtx = () => {
  const logs = [];
  return {
    logs,
    ctx: {
      captureUndo: () => {},
      setPendingQuestBranch: vi.fn(),
      setDuelingNpc: vi.fn(),
      addLog: (lines) => logs.push(...lines),
    },
  };
};

// applyResult 会真落 gameStore——用后读 flags 验证；err 路径无 changes 不落账。
function prep(day, hour, special = {}) {
  gameStore.setState({
    time: t(day, hour),
    flags: [],
    questProgress: {},
    char: { money: 100, hp: [100, 100], special },
    varTree: {},
    room: { name: "后山平台", npcs: [] },
    innerRoomName: "跑马场",
  });
}

describe("比武擂台/子夜之变：月度相位同闸（Review 堵洞实证）", () => {
  it("idle 第 10 天 18 时——擂台拒，不置旗不拉决斗", () => {
    prep(10, 18);
    const { ctx } = mkCtx();
    const h = useBuildingHandlers(ctx);
    h.handleFestivalWubi();
    expect(gameStore.getState().flags || []).not.toContain(expect.stringContaining("wubi"));
    expect(ctx.setDuelingNpc).not.toHaveBeenCalled();
    expect(ctx.setPendingQuestBranch).not.toHaveBeenCalled();
  });

  it("正日第 60 天 18 时——擂台开，八人签进决赛才置旗拉决斗", () => {
    const strong = { 根骨: 20, 体魄: 20, 身法: 20 };
    prep(60, 18, strong);
    const expected = settleWubiBracket(gameStore.getState());
    expect(expected.reachedFinal).toBe(true);
    const { ctx } = mkCtx();
    const h = useBuildingHandlers(ctx);
    h.handleFestivalWubi();
    expect((gameStore.getState().flags || []).some((f) => f.includes("wubi"))).toBe(true);
    expect(ctx.setPendingQuestBranch).toHaveBeenCalled();
    expect(ctx.setDuelingNpc).toHaveBeenCalled();
  });

  it("正日第 30 天 18 时——八人签落败：置旗扣伤，不拉决斗", () => {
    prep(30, 18, { 根骨: 0, 体魄: 0, 身法: 0 });
    const expected = settleWubiBracket(gameStore.getState());
    expect(expected.reachedFinal).toBe(false);
    const { ctx } = mkCtx();
    const h = useBuildingHandlers(ctx);
    h.handleFestivalWubi();
    expect((gameStore.getState().flags || []).some((f) => f.includes("wubi"))).toBe(true);
    expect(gameStore.getState().char.hp[0]).toBe(100 - expected.injury);
    expect(ctx.setDuelingNpc).not.toHaveBeenCalled();
    expect(ctx.setPendingQuestBranch).not.toHaveBeenCalled();
  });

  it("不在跑马场——擂台拒，不置旗", () => {
    prep(30, 18);
    gameStore.setState({ innerRoomName: "集市外围" });
    const { ctx } = mkCtx();
    useBuildingHandlers(ctx).handleFestivalWubi();
    expect((gameStore.getState().flags || []).some((f) => f.includes("wubi"))).toBe(false);
    expect(ctx.setDuelingNpc).not.toHaveBeenCalled();
  });

  it("prep 第 25 天 23 时——子夜变故拒，不置旗", () => {
    prep(25, 23);
    const { ctx } = mkCtx();
    const h = useBuildingHandlers(ctx);
    h.handleFestivalMidnight({ title: "盗马贼夜袭" }, { kind: "fight", flag: "paoma_ziye_fight", label: "拔刀", combatNpc: { name: "贼" } });
    expect(ctx.setDuelingNpc).not.toHaveBeenCalled();
    expect((gameStore.getState().flags || []).includes("paoma_ziye_done")).toBe(false);
  });

  it("正日第 30 天 23 时——子夜变故开闸拉决斗", () => {
    prep(30, 23);
    const { ctx } = mkCtx();
    const h = useBuildingHandlers(ctx);
    h.handleFestivalMidnight({ title: "盗马贼夜袭" }, { kind: "fight", flag: "paoma_ziye_fight", label: "拔刀", combatNpc: { name: "贼" } });
    expect(ctx.setPendingQuestBranch).toHaveBeenCalled();
  });

  it("Review F2：首届未了之战任务照挂（questId=paoma_ziye）", () => {
    prep(30, 23);
    const { ctx } = mkCtx();
    const h = useBuildingHandlers(ctx);
    h.handleFestivalMidnight({ title: "盗马贼夜袭" }, { kind: "fight", flag: "paoma_ziye_fight", label: "拔刀", combatNpc: { name: "贼" } });
    expect(ctx.setPendingQuestBranch).toHaveBeenCalledWith(expect.objectContaining({ questId: "paoma_ziye" }));
  });

  it("Review F2：MIDNIGHT_FLAG 已立的次届——questId 置空只走权威，不再发任务赏", () => {
    prep(30, 23);
    gameStore.setState({ flags: ["festival_midnight_done"], questProgress: {} });
    const { ctx } = mkCtx();
    const h = useBuildingHandlers(ctx);
    h.handleFestivalMidnight({ title: "盗马贼夜袭" }, { kind: "fight", flag: "paoma_ziye_fight", label: "拔刀", combatNpc: { name: "贼" } });
    expect(ctx.setPendingQuestBranch).toHaveBeenCalledWith(expect.objectContaining({ questId: null }));
  });

  it("Review F1：避让叙事在飞——战斗拒开，不拉决斗不置旗", async () => {
    prep(30, 23);
    const { narrateFestivalBeat } = await import("./festivalBeat.js");
    let release;
    const hanging = new Promise((res) => { release = res; });
    const beatPromise = narrateFestivalBeat({
      kind: "midnight",
      payload: { event: { id: "zei", title: "山贼劫会", intro: "素材" }, choice: { kind: "yield", label: "袖手旁观", flag: "paoma_ziye_yield" } },
      narrateOverride: () => hanging,
      roomName: "后山平台",
    });
    // 等一拍让 beat 进入叙事飞行段
    await new Promise((res) => setTimeout(res, 20));
    const { ctx } = mkCtx();
    const h = useBuildingHandlers(ctx);
    h.handleFestivalMidnight({ title: "山贼劫会" }, { kind: "fight", flag: "paoma_ziye_fight", label: "拔刀", combatNpc: { name: "贼" } });
    expect(ctx.setDuelingNpc).not.toHaveBeenCalled();
    expect(ctx.setPendingQuestBranch).not.toHaveBeenCalled();
    release({ ok: false });
    await beatPromise.catch(() => {});
  });
});
