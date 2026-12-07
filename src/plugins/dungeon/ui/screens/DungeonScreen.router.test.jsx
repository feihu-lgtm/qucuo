// 地宫共屏：活跃探索中地宫屏向 sessionUiStore 注册主输入栏路由——命中确定性动作本地裁决（handled），
// 认不出交还主回合并附地宫上下文（forcedEvent）；非探索态不注册。
import { afterEach, describe, expect, it, vi } from "vitest";
import { sessionUiStore } from "../../../../store/sessionUiStore.js";

const setSpy = vi.fn();
let injectedMapRun = null;
vi.mock("react", async (importOriginal) => {
  const actual = await importOriginal();
  const mocked = {
    ...actual,
    useState: (init) => {
      const v = typeof init === "function" ? init() : init;
      return [v === null && injectedMapRun ? injectedMapRun : v, setSpy];
    },
    useMemo: (fn) => fn(),
    useRef: (initial) => ({ current: initial }),
    useCallback: (fn) => fn,
    useEffect: (fn) => { fn(); }, // 同步跑副作用，拿到注册的路由
  };
  return { ...mocked, default: mocked };
});
const { default: DungeonScreen } = await import("./DungeonScreen.jsx");

const MAP_RUN = {
  districtKey: "白塔地宫", displayName: "白塔地宫", seed: "t", runId: "r1",
  map: { anchor: "入口", rooms: { "入口": { desc: "石阶向下。", exits: {}, isAnchor: true, groundLoot: [{ name: "残经" }] } } },
  current: "入口", visited: ["入口"], envTags: {}, envState: {},
  hp: [10, 10], loot: { money: 0, exp: 0, pot: 0, items: [] },
  status: "exploring", step: 0, checkpoint: null, log: [],
};
const mount = (mapRun) => {
  injectedMapRun = mapRun;
  const addLog = vi.fn();
  const act = vi.fn();
  DungeonScreen({ building: { name: "白塔地宫", dungeonId: "white_pagoda_crypt" }, char: { hp: [10, 10] }, inv: [], skills: [], effectiveSpecialNow: {}, act, addLog, runCommand: (id, fn) => fn() });
  return { addLog, act, router: sessionUiStore.getState().dungeonTextRouter };
};

afterEach(() => { sessionUiStore.setState({ dungeonTextRouter: null }); setSpy.mockClear(); });

describe("主输入栏的地宫路由", () => {
  it("探索中注册：命中拾取 → 本地裁决、回显玩家动作；认不出 → 交还主回合并附地宫上下文", () => {
    const { router, addLog, act } = mount(MAP_RUN);
    expect(typeof router).toBe("function");
    expect(router("拾取地上的残经")).toEqual({ handled: true });
    expect(addLog).toHaveBeenCalledWith([{ t: "cmd", text: "> 拾取地上的残经" }]);
    expect(setSpy.mock.calls.map((c) => c[0]).some((v) => v?.loot?.items?.includes("残经"))).toBe(true);
    const r = router("对着经幡发呆");
    expect(r.forcedEvent).toContain("地宫「白塔地宫」内层的「入口」");
    expect(act).not.toHaveBeenCalled();
  });
  it("非探索态（已结算 / 开战）不注册", () => {
    expect(mount({ ...MAP_RUN, status: "victory" }).router).toBeNull();
    expect(mount({ ...MAP_RUN, status: "combat" }).router).toBeNull();
  });
});
