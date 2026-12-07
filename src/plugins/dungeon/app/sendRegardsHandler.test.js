// handleSendRegards 行为回归（调度必修）：成功扣银入账+captureUndo 一次；
// 三拒（钱不够/已捎过/无此宴）引用不变 captureUndo 未调；白事走 mourner 不给死者。
import { describe, expect, it, vi } from "vitest";
import { gameStore } from "../../../store/gameStore.js";
import { bindTurnRuntime } from "../../../features/turnRuntime.js";
import { getTurnContext, PHASE, turnMonitor, withTurnContext } from "../../../infra/turnMonitor.js";
import { readFavorLedger } from "../../../domain/rules/life/favorLedger.js";
import { regardsCostOf } from "../rules/invitations.js";

bindTurnRuntime({ getTurnContext, PHASE, turnMonitor, withTurnContext });

vi.mock("react", async (importOriginal) => ({
  ...await importOriginal(),
  useCallback: (fn) => fn,
  useMemo: (fn) => fn(),
  useState: (value) => [value, vi.fn()],
  useRef: (current) => ({ current }),
  useEffect: vi.fn(),
}));

const { useBuildingHandlers } = await import("../../../app/hooks/useBuildingHandlers.js");

const SID = "shou_天都镇_7";
const FID = "funeral_鱼定村_9";
const prep = ({ money = 100, favor = 50, feasts, favors = [] } = {}) => {
  gameStore.setState({
    time: 7 * 24 + 3,
    room: { name: "天都镇", npcs: [] },
    char: { name: "主角", money, hp: [80, 100] },
    varTree: {
      角色: { 钱掌柜: { 好感度: favor }, 更夫婆娘: { 好感度: 65 } },
      世界: { 盛事: feasts, 人情: favors },
    },
    inv: [], skills: [],
  });
};
const mkFeasts = (over = {}) => ({
  [SID]: { status: "running", cast: { kind: "shou", district: "天都镇", protagonist: "钱掌柜" } },
  [FID]: { status: "running", cast: { kind: "funeral", district: "鱼定村", deceased: "老更夫", mourner: "更夫婆娘" } },
  ...over,
});
const mkCtx = () => ({
  captureUndo: vi.fn(),
  setPendingQuestBranch: vi.fn(),
  setDuelingNpc: vi.fn(),
});

describe("handleSendRegards 捎信随礼入口", () => {
  it("成功：腰包恰减 regardsCostOf(好感)、人情账 gift 入账、captureUndo 恰一次", () => {
    prep({ money: 100, favor: 50, feasts: mkFeasts() });
    const ctx = mkCtx();
    useBuildingHandlers(ctx).handleSendRegards(SID);
    const cost = regardsCostOf(50); // 2+floor(50/20)=4
    expect(gameStore.getState().char.money).toBe(100 - cost);
    const ledger = readFavorLedger(gameStore.getState().varTree);
    expect(ledger.length).toBe(1);
    expect(ledger[0]).toMatchObject({ from: "玩家", to: "钱掌柜", kind: "gift", reason: "捎信随礼", source: SID });
    expect(ctx.captureUndo).toHaveBeenCalledTimes(1);
  });
  it("三拒：钱不够/已捎过/无此宴——varTree/char/time 引用不变、captureUndo 未调", () => {
    const cases = [
      { money: 1, favors: [], id: SID },          // 钱不够
      { money: 100, favors: [{ from: "玩家", to: "钱掌柜", kind: "gift", weight: 1, day: 1, reason: "捎信随礼", source: SID, settled: false }], id: SID }, // 已捎过
      { money: 100, favors: [], id: "不存在的宴" }, // 无此宴
    ];
    const ctxs = cases.map(() => mkCtx());
    const handlers = ctxs.map((ctx) => useBuildingHandlers(ctx));
    cases.forEach((setup, i) => {
      prep({ money: setup.money, feasts: mkFeasts(), favors: setup.favors });
      const before = gameStore.getState();
      const ctx = ctxs[i];
      handlers[i].handleSendRegards(setup.id);
      const after = gameStore.getState();
      expect(after.varTree).toBe(before.varTree);
      expect(after.char).toBe(before.char);
      expect(after.time).toBe(before.time);
      expect(ctx.captureUndo).not.toHaveBeenCalled();
    });
  });
  it("白事 id：人情进 mourner 主丧家属账，死者分文不收", () => {
    prep({ money: 100, feasts: mkFeasts() });
    const ctx = mkCtx();
    useBuildingHandlers(ctx).handleSendRegards(FID);
    const ledger = readFavorLedger(gameStore.getState().varTree);
    expect(ledger[0].to).toBe("更夫婆娘");
    expect(ledger.some((e) => e.to === "老更夫")).toBe(false);
    expect(ctx.captureUndo).toHaveBeenCalledTimes(1);
  });
});
