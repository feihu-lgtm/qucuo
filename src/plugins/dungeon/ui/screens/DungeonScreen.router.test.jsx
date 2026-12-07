// 地宫共屏：活跃探索中地宫屏向 sessionUiStore 注册主输入栏路由——命中确定性动作本地裁决（handled），
// 认不出交还主回合并附地宫上下文（forcedEvent）；非探索态不注册。
import { afterEach, describe, expect, it, vi } from "vitest";
import { sessionUiStore } from "../../../../store/sessionUiStore.js";
import { markGameReplaced } from "../../../../store/gameStore.js";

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
    expect(r.dungeonScene).toBe(true);
    expect(act).not.toHaveBeenCalled();
  });
  it("非探索态（已结算 / 开战）不注册", () => {
    expect(mount({ ...MAP_RUN, status: "victory" }).router).toBeNull();
    expect(mount({ ...MAP_RUN, status: "combat" }).router).toBeNull();
  });
});

// 未决战斗房 / 宝箱房：打字 look 或闲聊绝不兜底触发战斗、开箱（PR #925 Review）
const EVENT_ROOM = (kind) => ({
  ...MAP_RUN,
  map: { anchor: "入口", rooms: {
    "入口": { desc: "石阶向下。", exits: { n: "石室" }, isAnchor: true, roomKind: kind, roomEvent: { kind, resolved: false, enemy: { name: "守塔武僧" } } },
    "石室": { desc: "石室。", exits: { s: "入口" } },
  } },
});
const updates = () => setSpy.mock.calls.map((c) => c[0]).filter((v) => v && typeof v === "object" && v.map);

describe("主输入路由的地宫口径（Review 修）", () => {
  it("未决战斗房：look 只重述房间，闲聊交主回合；都不开打", () => {
    const { router, addLog } = mount(EVENT_ROOM("combat"));
    expect(router("look")).toEqual({ handled: true });
    expect(addLog).toHaveBeenCalledWith([{ t: "cmd", text: "> look" }]);
    expect(router("这和尚看着挺凶").dungeonScene).toBe(true);
    expect(updates().some((u) => u.status === "combat" || u.map.rooms["入口"].roomEvent?.resolved)).toBe(false);
  });
  it("未决宝箱房：随口一句不开箱", () => {
    const { router } = mount(EVENT_ROOM("chest"));
    expect(router("看看这箱子").forcedEvent).toBeTruthy();
    expect(updates().some((u) => u.map.rooms["入口"].roomEvent?.resolved)).toBe(false);
  });
  it("地宫内方向 n / 北：走地宫移动（进石室），不交主回合", () => {
    for (const cmd of ["n", "北", "向北"]) {
      setSpy.mockClear();
      const { router } = mount(EVENT_ROOM("neutral"));
      expect(router(cmd)).toEqual({ handled: true });
      expect(updates().some((u) => u.current === "石室")).toBe(true);
    }
  });
  it("「上前破解机关」「上前搭话」不被「上」误判为向上移动", () => {
    const upRoom = {
      ...MAP_RUN,
      map: { anchor: "入口", rooms: {
        "入口": { desc: "石阶向下。", exits: { u: "上层" }, isAnchor: true, roomKind: "checkpoint", roomEvent: { kind: "checkpoint", resolved: false, options: [{ label: "上前破解机关" }] } },
        "上层": { desc: "上层。", exits: { d: "入口" } },
      } },
    };
    const { router } = mount(upRoom);
    expect(router("上前搭话").dungeonScene).toBe(true);
    expect(updates().some((u) => u.current === "上层")).toBe(false);
    expect(router("上前破解机关")).toEqual({ handled: true });
    expect(updates().some((u) => u.current === "上层")).toBe(false);
  });
  it("读档后：路由注销、旧 run 作废，打字退回普通回合，不落盘进新存档", () => {
    const { router } = mount(MAP_RUN);
    markGameReplaced();
    setSpy.mockClear();
    expect(sessionUiStore.getState().dungeonTextRouter).toBeNull();
    expect(router("拾取地上的残经")).toBeNull();
    expect(updates()).toHaveLength(0);
  });
});
