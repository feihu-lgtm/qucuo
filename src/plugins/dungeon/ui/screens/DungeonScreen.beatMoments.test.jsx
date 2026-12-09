// 回归（Devin Review #986）：路由层直接开的战（首领、守出口的人、冒险者）也按「交手前」写；
// 页眉「撤出」与地图栏「撤回外城」同样落「出宫」那一笔。沿用 vnode 树断言（仓库地宫屏测试同口径）。
import { describe, expect, it, vi, beforeEach } from "vitest";
import DungeonScreen from "./DungeonScreen.jsx";
import DungeonMapPanel from "../components/DungeonMapPanel.jsx";

const narrations = vi.hoisted(() => []);
let injectedMapRun = null;
vi.mock("react", async (importOriginal) => {
  const actual = await importOriginal();
  const mocked = {
    ...actual,
    useState: (init) => {
      const v = typeof init === "function" ? init() : init;
      return [v === null && injectedMapRun ? injectedMapRun : v, () => {}];
    },
    useMemo: (fn) => fn(), useRef: (initial) => ({ current: initial }), useCallback: (fn) => fn, useEffect: () => {},
  };
  return { ...mocked, default: mocked };
});
vi.mock("../../app/dungeonNarrator.js", async (importOriginal) => ({
  ...(await importOriginal()),
  narrateDungeonScene: (args) => { narrations.push(args); return Promise.resolve({ ok: true }); },
}));
vi.mock("../../rules/engine.js", async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    routeRoomAction: (run, label) => {
      if (label === "挑战首座") return { runState: { ...run, status: "combat", activeBattle: { npc: { name: "守塔首座·罗布桑" }, isBoss: true }, log: [...run.log, "首座起身"] }, combatNpc: { name: "守塔首座·罗布桑" } };
      if (label === "撵公鸡") return { runState: { ...run, status: "combat", activeBattle: { npc: { name: "大公鸡" } }, log: [...run.log, "公鸡扑过来"] } };
      if (label === "惹恼鸭群") return { runState: { ...run, log: [...run.log, "鸭群围上来"] }, combatNpc: { name: "鸭群" } };
      return actual.routeRoomAction(run, label);
    },
  };
});

const THEME = { accent: "#a11", accentDim: "#a55", text: "#eee", textDim: "#999", bgPanel: "#111", border: "#333", gold: "#c80", turquoise: "#a11", green: "#a55" };
const MAP_RUN = {
  districtKey: "白塔地宫", seed: "t", runId: "r",
  map: { anchor: "入口", rooms: { 入口: { desc: "石阶向下。", exits: { n: "明王石室" }, isAnchor: true }, 明王石室: { desc: "香火。", exits: { s: "入口" }, roomKind: "boss" } } },
  current: "明王石室", visited: ["入口", "明王石室"], envTags: {}, envState: {},
  hp: [10, 10], loot: { money: 0, exp: 0, pot: 0, items: [] }, status: "exploring", step: 2, checkpoint: null, log: [],
};
function flatten(node, out = []) {
  if (node == null || typeof node === "boolean" || typeof node === "string" || typeof node === "number") return out;
  if (Array.isArray(node)) { node.forEach((n) => flatten(n, out)); return out; }
  out.push(node);
  if (node.props?.children != null) flatten(node.props.children, out);
  return out;
}
const render = () => {
  injectedMapRun = MAP_RUN;
  return flatten(DungeonScreen({
    building: { name: "白塔地宫", dungeonId: "baita" }, char: { hp: [10, 10] }, inv: [], skills: [], effectiveSpecialNow: {},
    zoneTheme: THEME, act: vi.fn(), addLog: vi.fn(), runCommand: (id, fn) => fn(),
  }));
};

beforeEach(() => { narrations.length = 0; });

describe("地宫说书时刻（Review 修）", () => {
  it("路由已直接开战（首领）：按交手前写，并点出对手", () => {
    const tree = render();
    tree.find((n) => n.type === DungeonMapPanel).props.onAction("挑战首座");
    expect(narrations.at(-1)).toMatchObject({ moment: "fight_start" });
    expect(narrations.at(-1).facts).toContain("与「守塔首座·罗布桑」交上手了");
    expect(narrations.at(-1).facts).not.toContain("兵刃");
  });

  it("大集公鸡开战：事实行只写交上手，不替它编兵刃（Review 修）", () => {
    const tree = render();
    tree.find((n) => n.type === DungeonMapPanel).props.onAction("撵公鸡");
    expect(narrations.at(-1)).toMatchObject({ moment: "fight_start" });
    expect(narrations.at(-1).facts).toContain("与「大公鸡」交上手了");
    expect(narrations.at(-1).facts).not.toMatch(/兵刃|拔刀/);
  });

  it("兜底开战（路由只给 combatNpc）：同样不写拔刀", () => {
    const tree = render();
    tree.find((n) => n.type === DungeonMapPanel).props.onAction("惹恼鸭群");
    expect(narrations.at(-1)).toMatchObject({ moment: "fight_start" });
    expect(narrations.at(-1).facts).toContain("与「鸭群」交上手了");
    expect(narrations.at(-1).facts).not.toMatch(/兵刃|拔刀/);
  });

  it("页眉撤出：与地图栏撤回外城同样落出宫那一笔", () => {
    const tree = render();
    tree.find((n) => n.props?.className === "dungeon-cohab-close").props.onClick();
    expect(narrations.at(-1)).toMatchObject({ moment: "exit" });
  });
});
