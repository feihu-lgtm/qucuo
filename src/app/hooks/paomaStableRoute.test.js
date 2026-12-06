// 合龙自查 G1：马厩六动作经 handlePaomaStable → stableAction → applyResult 真落账；拒绝零状态、不留 undo。
import { describe, expect, it, vi } from "vitest";
import { gameStore } from "../../store/gameStore.js";
import { bindTurnRuntime } from "../../features/turnRuntime.js";
import { getTurnContext, PHASE, turnMonitor, withTurnContext } from "../../infra/turnMonitor.js";
import { readStable } from "../../domain/rules/festival/horseStable.js";
import { HOOK_ENTRIES } from "../../engine/commands/hooks.js";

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
const base = (over = {}) => ({
  time: 4 * 24 + 8, flags: [], inv: [], questProgress: {},
  char: { name: "主角", money: 500, special: { 身法: 9, 体魄: 9, 气运: 9 } },
  room: { name: "打箭炉", npcs: [] }, innerRoomName: null,
  varTree: { 世界: { 人情: [] } },
  ...over,
});

describe("handlePaomaStable", () => {
  it("兰措在场买马：扣银、耗时、马入厩、留 undo", () => {
    const captureUndo = vi.fn();
    const h = useBuildingHandlers({ captureUndo });
    gameStore.setState(base({ room: { name: "打箭炉", npcs: [{ name: "锅庄大掌柜兰措" }] } }));
    h.handlePaomaStable("buy");
    const s = gameStore.getState();
    expect(readStable(s.varTree).horses).toHaveLength(1);
    expect(s.char.money).toBeLessThan(500);
    expect(s.time).toBe(4 * 24 + 9);
    expect(captureUndo).toHaveBeenCalledTimes(1);
  });

  it("马厩里换出赛马、喂料落账；不在马厩零状态不留 undo", () => {
    const captureUndo = vi.fn();
    const h = useBuildingHandlers({ captureUndo });
    const horses = [
      { id: "h1", label: "枣红康巴马", source: "马帮", 速度: 80, 耐力: 70, 胆气: 50, 性子: "稳", 伤病: 0, 心情: 60, grudges: {} },
      { id: "h2", label: "青骢马", source: "马帮", 速度: 70, 耐力: 70, 胆气: 50, 性子: "稳", 伤病: 0, 心情: 60, grudges: {} },
    ];
    const away = base({ inv: [{ name: "一袋青稞精料" }], varTree: { 世界: { 人情: [], 马厩: { horses, active: "h1" } } } });
    gameStore.setState(away);
    const before = gameStore.getState();
    h.handlePaomaStable("setActive", { horseId: "h2" });
    h.handlePaomaStable("feed", { horseId: "h2", itemName: "一袋青稞精料" });
    h.handlePaomaStable("nope");
    expect(gameStore.getState().varTree).toBe(before.varTree);
    expect(gameStore.getState().inv).toBe(before.inv);
    expect(gameStore.getState().time).toBe(before.time);
    expect(captureUndo).not.toHaveBeenCalled();

    gameStore.setState({ room: { name: "溪边小屋", npcs: [] } });
    h.handlePaomaStable("setActive", { horseId: "h2" });
    h.handlePaomaStable("feed", { horseId: "h2", itemName: "一袋青稞精料" });
    const s = gameStore.getState();
    expect(readStable(s.varTree).active).toBe("h2");
    expect(s.inv).toEqual([]);
    expect(captureUndo).toHaveBeenCalledTimes(2);
  });

  it("命令注册表 festival 组登记 handlePaomaStable", () => {
    const festival = HOOK_ENTRIES.find((e) => e.id === "festival");
    expect(festival.hooks.useBuildingHandlers).toContain("handlePaomaStable");
  });
});
