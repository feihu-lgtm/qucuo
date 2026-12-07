import { describe, expect, it, vi, beforeEach } from "vitest";
import DungeonScreen from "./DungeonScreen.jsx";
import DungeonMapPanel from "../components/DungeonMapPanel.jsx";

// 仓库无 jsdom/RTL：沿用 vnode 树断言。useState 打桩把 mapRun 注进组件，
// 验证 routeRoomText/routeRoomAction 的 needsAI 分支回退到主 AI 意图通路（act prop）。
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
    useEffect: () => {},
  };
  return { ...mocked, default: mocked };
});

const THEME = { accent: "#a11", accentDim: "#a55", text: "#eee", textDim: "#999", bgPanel: "#111", border: "#333", gold: "#c80", turquoise: "#a11", green: "#a55" };

const MAP_RUN = {
  districtKey: "白塔地宫", seed: "t",
  map: { anchor: "入口", rooms: { "入口": { desc: "石阶向下。", exits: {}, isAnchor: true } } },
  current: "入口", visited: ["入口"], envTags: {}, envState: {},
  hp: [10, 10], loot: { money: 0, exp: 0, pot: 0, items: [] },
  status: "exploring", step: 0, checkpoint: null, log: [],
};

function flatten(node, out = []) {
  if (node == null || typeof node === "boolean") return out;
  if (typeof node === "string" || typeof node === "number") return out;
  if (Array.isArray(node)) { node.forEach(n => flatten(n, out)); return out; }
  out.push(node);
  const kids = node.props?.children;
  if (kids != null) flatten(kids, out);
  return out;
}

function render(mapRun = MAP_RUN) {
  injectedMapRun = mapRun;
  const act = vi.fn();
  const addLog = vi.fn();
  const tree = flatten(DungeonScreen({
    building: { name: "白塔地宫", dungeonId: "baita" },
    char: { hp: [10, 10] }, inv: [], skills: [], effectiveSpecialNow: {},
    zoneTheme: THEME, act, addLog, runCommand: (id, fn) => fn(),
  }));
  const panel = tree.find(n => n.type === DungeonMapPanel);
  return { act, addLog, panel, tree };
}
// 共屏版：needsAI 交主回合时随附地宫上下文 forcedEvent（人在哪座地宫哪间房）
const withDungeonContext = expect.objectContaining({ forcedEvent: expect.stringContaining("白塔地宫") });
const runUpdates = () => setSpy.mock.calls.map((c) => c[0]).filter((v) => v && typeof v === "object" && v.map);

describe("DungeonScreen 内层地图 needsAI 兜底", () => {
  beforeEach(() => { setSpy.mockClear(); });

  it("onText 谜题认不出的自由文本 → needsAI → 走 act（AI 意图通路）", () => {
    const { act, panel } = render();
    expect(panel).toBeTruthy();
    panel.props.onText("推开暗门");
    expect(act).toHaveBeenCalledWith("推开暗门", [], withDungeonContext);
    expect(act.mock.calls[0][2].forcedEvent).toContain("「入口」");
    expect(runUpdates()).toHaveLength(0); // needsAI 不落 runState
  });

  it("onAction 未匹配任何事件的标签 → needsAI → 同样走 act", () => {
    const { act, panel } = render();
    panel.props.onAction("四处张望");
    expect(act).toHaveBeenCalledWith("四处张望", [], withDungeonContext);
  });

  it("onAction 命中拾取标签 → 本地裁决落 runState，不走 act", () => {
    const run = {
      ...MAP_RUN,
      map: { anchor: "入口", rooms: { "入口": { desc: "石阶。", exits: {}, isAnchor: true, groundLoot: [{ name: "残经" }] } } },
    };
    const { act, panel } = render(run);
    panel.props.onAction("拾取地上的残经");
    expect(act).not.toHaveBeenCalled();
    expect(runUpdates()).toHaveLength(1);
    const next = runUpdates()[0];
    expect(next.loot.items).toContain("残经");
    expect(next.map.rooms["入口"].groundLoot).toEqual([]);
  });

  it("无 act prop 时 needsAI 安静返回（不炸）", () => {
    injectedMapRun = MAP_RUN;
    const tree = flatten(DungeonScreen({
      building: { name: "x", dungeonId: "baita" },
      char: { hp: [10, 10] }, zoneTheme: THEME,
    }));
    const panel = tree.find(n => n.type === DungeonMapPanel);
    expect(() => panel.props.onText("推门")).not.toThrow();
  });
});

describe("地宫共屏：与主聊天框融合", () => {
  beforeEach(() => { setSpy.mockClear(); });

  it("共屏模式：地图面板不出独立小输入框、房间描写交给正文、芯片可点、迷雾图默认收起", () => {
    const { panel } = render();
    expect(panel.props.showInput).toBe(false);
    expect(panel.props.showDesc).toBe(false);
    expect(panel.props.showMap).toBe(false);
    expect(typeof panel.props.onEntity).toBe("function");
  });

  it("按钮动作：主聊天框先回显玩家动作，裁定后的系统事实交说书人（未配 Key 降级写系统事实）", async () => {
    const run = {
      ...MAP_RUN,
      map: { anchor: "入口", rooms: { "入口": { desc: "石阶。", exits: {}, isAnchor: true, groundLoot: [{ name: "残经" }] } } },
    };
    const { addLog, panel } = render(run);
    panel.props.onAction("拾取地上的残经");
    expect(addLog).toHaveBeenCalledWith([{ t: "cmd", text: "> 拾取地上的残经" }]);
    await new Promise((r) => setTimeout(r, 0));
    await new Promise((r) => setTimeout(r, 0));
    const lines = addLog.mock.calls.flatMap((c) => c[0]);
    expect(lines.some((l) => (l.t === "desc" || l.t === "sys") && /残经/.test(l.text))).toBe(true);
  });

  it("人物芯片 → 搭话（认不出交主回合带地宫上下文）；物品芯片 → 拾取", () => {
    const run = {
      ...MAP_RUN,
      map: { anchor: "入口", rooms: { "入口": { desc: "石阶。", exits: {}, isAnchor: true, residentNpcName: "守塔僧", groundLoot: [{ name: "残经" }] } } },
    };
    const { act, panel } = render(run);
    panel.props.onEntity({ kind: "npc", name: "守塔僧" });
    expect(act).toHaveBeenCalledWith("与守塔僧搭话", [], withDungeonContext);
    panel.props.onEntity({ kind: "item", name: "残经" });
    expect(runUpdates().at(-1).loot.items).toContain("残经");
  });

  it("头卡：不再挂旧的五行日志尾窗；有说书人落笔提示位与撤回外城按钮", () => {
    const { tree } = render();
    expect(tree.some((n) => n.props?.className === "dungeon-screen-log" && n.props?.["data-tail"] === "on")).toBe(false);
    expect(tree.some((n) => n.props?.className?.includes?.("dungeon-cohab-stat"))).toBe(true);
    expect(tree.some((n) => typeof n.props?.children === "string" && n.props.children.includes("撤回外城"))).toBe(true);
  });
});

describe("读档后旧 run 拒写（Review 修）", () => {
  it("存档代次变了：按钮动作不再落盘（updateMapRun 拒写）", async () => {
    const { markGameReplaced } = await import("../../../../store/gameStore.js");
    const run = {
      ...MAP_RUN,
      map: { anchor: "入口", rooms: { "入口": { desc: "石阶。", exits: {}, isAnchor: true, groundLoot: [{ name: "残经" }] } } },
    };
    setSpy.mockClear();
    const { panel } = render(run);
    markGameReplaced();
    panel.props.onAction("拾取地上的残经");
    expect(runUpdates()).toHaveLength(0);
  });
});
