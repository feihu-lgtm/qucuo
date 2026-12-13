import { describe, expect, it, vi } from "vitest";
import { lookNpcInBackground } from "./npcLookBackfill.js";

const npc = { name: "才旦", brief: "村长之女", carriedItems: [{ name: "鱼定猎刀", category: "weapon" }] };
const stat = { t: "stat", text: "  才旦 品阶 绿袍" };

function harness(overrides = {}) {
  let log = [];
  const deps = {
    addLog: vi.fn((rows) => { log = [...log, ...rows]; }),
    setTime: vi.fn(),
    noteAction: vi.fn(),
    setConvo: vi.fn(),
    setLog: vi.fn((fn) => { log = fn(log); }),
    getState: () => ({ room: { name: "鱼定村" } }),
    canAsk: () => true,
    ask: vi.fn(async () => "她眉眼含笑，手按猎刀。"),
    ...overrides,
  };
  return { deps, getLog: () => log };
}

describe("lookNpcInBackground", () => {
  it("卡片先落、时辰 +1，描写插在卡片下面", async () => {
    const { deps, getLog } = harness();
    const done = lookNpcInBackground(npc, [stat], deps);
    expect(getLog().map(r => r.text)).toEqual(["> 看 才旦", "  才旦 村长之女", "  装束 鱼定猎刀", stat.text, "  正在端详（你可以做别的事）"]);
    expect(deps.setTime).toHaveBeenCalledTimes(1);
    expect(deps.noteAction).toHaveBeenCalledWith("action");
    await done;
    expect(getLog()[4].text).toContain("眉眼含笑");
    expect(getLog().some((r) => r.lookPending)).toBe(false);
  });

  it("描写没成（AI 报错）也撤掉「正在端详」，只留卡片", async () => {
    const { deps, getLog } = harness({ ask: async () => { throw new Error("boom"); } });
    await lookNpcInBackground(npc, [], deps);
    expect(getLog().some((r) => r.lookPending)).toBe(false);
    expect(getLog()).toHaveLength(3);
  });

  it("没配 API 时只留卡片", async () => {
    const { deps, getLog } = harness({ canAsk: () => false });
    await lookNpcInBackground(npc, [], deps);
    expect(deps.ask).not.toHaveBeenCalled();
    expect(getLog()).toHaveLength(3);
  });

  it("私聊与上一次看卡不算「最近的交谈」，真对话照常进层", async () => {
    const { deps } = harness({
      getState: () => ({
        room: { name: "鱼定村" },
        convo: [
          { role: "assistant", content: "（旁白私聊回应）才旦那小子命硬得很" },
          { role: "user", content: "看 才旦", kind: "look" },
          { role: "assistant", content: "才旦：村长之女；装束：鱼定猎刀" }, // 旧档无标记的看卡
          { role: "user", content: "看 才旦" },                    // 旧档无 kind 标记的指令
          { role: "assistant", content: "此处是鱼定村；出口：南·草场；在场：才旦" }, // 旧档环顾事实
          { role: "user", content: "问才旦山上的雪狼" },
          { role: "user", content: "看 才旦你今天气色不错" },      // 「看」起头的搭话，不是看卡回写
        ],
      }),
    });
    await lookNpcInBackground(npc, [], deps);
    const user = deps.ask.mock.calls[0][1];
    const section = user.match(/最近的交谈：\n((?:· .*\n?)*)/)?.[1] || "";
    expect(section.trim()).toBe("· 问才旦山上的雪狼\n· 看 才旦你今天气色不错");
    expect(user).not.toContain("命硬");
  });

  it("AI 出错时不抛、只留卡片", async () => {
    const { deps, getLog } = harness({ ask: vi.fn(async () => { throw new Error("boom"); }) });
    await expect(lookNpcInBackground(npc, [], deps)).resolves.toBeFalsy();
    expect(getLog()).toHaveLength(3);
  });
});

describe("端详簿：状态没变就复用描写", () => {
  it("头回端详请 AI 并把描写记进端详簿；装束不变再看直接复用、不垫「正在端详」", async () => {
    let tree = {};
    const updateVarTree = vi.fn((fn) => { tree = fn(tree); });
    const first = harness({ updateVarTree, getState: () => ({ room: { name: "鱼定村" }, varTree: tree }) });
    await lookNpcInBackground(npc, [], first.deps);
    expect(first.deps.ask).toHaveBeenCalledTimes(1);
    expect(tree.世界.端详簿.才旦.text).toContain("眉眼含笑");

    const again = harness({ updateVarTree, getState: () => ({ room: { name: "鱼定村" }, varTree: tree }) });
    await lookNpcInBackground(npc, [], again.deps);
    expect(again.deps.ask).not.toHaveBeenCalled();
    expect(again.deps.setTime).toHaveBeenCalledTimes(1);
    expect(again.getLog().some((r) => r.lookPending)).toBe(false);
    expect(again.getLog().at(-1).text).toContain("眉眼含笑");
  });

  it("换了装束（签名变了）就重新请 AI，并覆盖端详簿里这人的旧描写", async () => {
    let tree = {};
    const updateVarTree = vi.fn((fn) => { tree = fn(tree); });
    await lookNpcInBackground(npc, [], harness({ updateVarTree, getState: () => ({ varTree: tree }) }).deps);
    const changed = { ...npc, carriedItems: [{ name: "青布短褂", category: "armor" }] };
    const next = harness({ updateVarTree, ask: vi.fn(async () => "她换了青布短褂，袖口挽起。"), getState: () => ({ varTree: tree }) });
    await lookNpcInBackground(changed, [], next.deps);
    expect(next.deps.ask).toHaveBeenCalledTimes(1);
    expect(tree.世界.端详簿.才旦.text).toContain("青布短褂");
  });

  it("描写没成不写端详簿", async () => {
    const updateVarTree = vi.fn();
    await lookNpcInBackground(npc, [], harness({ updateVarTree, ask: async () => { throw new Error("boom"); } }).deps);
    expect(updateVarTree).not.toHaveBeenCalled();
  });
});
