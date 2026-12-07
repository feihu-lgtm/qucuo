// PR #915 Review：灶事簿单件沤肥 / 炼黑暗料理在真实命令调度器里排队执行（AI 回合进行中连点）。
// 真实 createScheduler + HOOK_COMMANDS 映射 + 真实 useBuildingHandlers 处理器（handleCompost / handleDarkCook），
// 点击时按界面同一口径捕获件身份（itemRefOf），回合结束后队列依次执行，核对背包实际出了哪几件。
import { describe, expect, it, vi } from "vitest";
import { gameStore } from "../../store/gameStore.js";
import { bindTurnRuntime } from "../../features/turnRuntime.js";
import { getTurnContext, PHASE, turnMonitor, withTurnContext } from "../../infra/turnMonitor.js";
import { createScheduler } from "../../engine/commands/commandScheduler.js";
import { HOOK_COMMANDS } from "../../engine/commands/index.js";
import { itemRefOf } from "../../store/kitchenAffairsActions.js";
import { dayOfTime } from "../../domain/rules/economy/pouch.js";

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

const T = 24 * 5 + 10;
const DAY = dayOfTime(T);
const prep = (inv) => gameStore.setState({
  time: T, room: { name: "鱼定村", npcs: [] }, innerRoomName: "灶房",
  char: { name: "主角", money: 50, hp: [90, 100], special: {} },
  varTree: {}, inv, skills: [], flags: [], companionState: {}, questProgress: {},
});

// 与 useCommandScheduler.wrapHandlers 同一包装：处理器经其登记的命令 id 进调度器
function useWiredHandlers() {
  const scheduler = createScheduler();
  const raw = useBuildingHandlers({ captureUndo: vi.fn(), setPendingQuestBranch: vi.fn(), setDuelingNpc: vi.fn() });
  const map = HOOK_COMMANDS.useBuildingHandlers;
  const wrap = (key) => (...args) => scheduler.dispatch(map[key], () => raw[key](...args));
  return { scheduler, onCompost: wrap("handleCompost"), onDarkCook: wrap("handleDarkCook") };
}

// 起一个 AI 回合占住调度器，期间的本地操作全部排队；放行后队列依次执行
async function duringAiTurn(scheduler, clicks) {
  const gate = Promise.withResolvers();
  const turn = scheduler.dispatch("typedAction", () => gate.promise);
  const queued = clicks.map((click) => click());
  expect(scheduler.queue.length).toBe(clicks.length);
  gate.resolve();
  await turn;
  await Promise.all(queued);
}
const invNow = () => gameStore.getState().inv;
const refAt = (index) => itemRefOf(invNow(), index, DAY);

describe("灶事簿单件动作 · 调度器排队", () => {
  it("沤肥：两件不同馊料排队，第一件出包后第二件左移，仍只埋那两件", async () => {
    const meat = { name: "牦牛腱子肉", bornDay: DAY - 30 };
    const shoot = { name: "熊猫笋", bornDay: DAY };
    const mush = { name: "熊山松茸", bornDay: DAY - 40 };
    prep([meat, shoot, mush]);
    const { scheduler, onCompost } = useWiredHandlers();
    const a = refAt(0);
    const b = refAt(2);
    await duringAiTurn(scheduler, [() => onCompost(a), () => onCompost(b)]);
    expect(invNow()).toEqual([shoot]);
    expect(invNow()[0]).toBe(shoot);
    expect(gameStore.getState().varTree.世界.堆肥.batches).toBe(2);
  });

  it("沤肥：同日同品质同名的孪生馊料，只点第二只，前面另一件先出包后也绝不误埋第一只", async () => {
    const mush = { name: "熊山松茸", bornDay: DAY - 40 };
    const twin1 = { name: "牦牛腱子肉", bornDay: DAY - 30 };
    const twin2 = { name: "牦牛腱子肉", bornDay: DAY - 30 };
    const shoot = { name: "熊猫笋", bornDay: DAY };
    prep([mush, twin1, twin2, shoot]);
    const { scheduler, onCompost } = useWiredHandlers();
    const m = refAt(0);
    const t2 = refAt(2);
    await duringAiTurn(scheduler, [() => onCompost(m), () => onCompost(t2)]);
    expect(invNow()).toHaveLength(2);
    expect(invNow()[0]).toBe(twin1);
    expect(invNow()[1]).toBe(shoot);
  });

  it("沤肥：同一件重复排队两次，第二条安全拒绝，孪生的另一只不动", async () => {
    const twin1 = { name: "牦牛腱子肉", bornDay: DAY - 30 };
    const twin2 = { name: "牦牛腱子肉", bornDay: DAY - 30 };
    prep([twin1, twin2]);
    const { scheduler, onCompost } = useWiredHandlers();
    const t1 = refAt(0);
    await duringAiTurn(scheduler, [() => onCompost(t1), () => onCompost(t1)]);
    expect(invNow()).toEqual([twin2]);
    expect(invNow()[0]).toBe(twin2);
    expect(gameStore.getState().varTree.世界.堆肥.batches).toBe(1);
  });

  it("炼黑暗料理：不同馊料排队左移仍准；孪生件重复点同一只，第二条拒绝不下锅", async () => {
    const meat = { name: "牦牛腱子肉", bornDay: DAY - 30 };
    const shoot = { name: "熊猫笋", bornDay: DAY };
    const mush = { name: "熊山松茸", bornDay: DAY - 40 };
    prep([meat, shoot, mush]);
    let { scheduler, onDarkCook } = useWiredHandlers();
    const a = refAt(0);
    const b = refAt(2);
    await duringAiTurn(scheduler, [() => onDarkCook(a), () => onDarkCook(b)]);
    expect(invNow().filter((i) => !i.darkDish)).toEqual([shoot]);
    expect(invNow().filter((i) => i.darkDish)).toHaveLength(2);

    const twin1 = { name: "牦牛腱子肉", bornDay: DAY - 30 };
    const twin2 = { name: "牦牛腱子肉", bornDay: DAY - 30 };
    prep([twin1, twin2]);
    ({ scheduler, onDarkCook } = useWiredHandlers());
    const t1 = refAt(0);
    await duringAiTurn(scheduler, [() => onDarkCook(t1), () => onDarkCook(t1)]);
    expect(invNow().filter((i) => !i.darkDish)).toEqual([twin2]);
    expect(invNow().find((i) => !i.darkDish)).toBe(twin2);
    expect(invNow().filter((i) => i.darkDish)).toHaveLength(1);
  });
});
