// 进门开场：写成落日志并记「写过了」；没配 AI 只记不写；等 AI 时玩家走开就作废。
import { describe, expect, it, vi } from "vitest";
import { QUCUO_QUESTS } from "../../domain/data/quests/qucuoQuests.js";
import { needsOpening } from "../../domain/rules/quests/sceneBridge.js";
import { playQuestOpening } from "./useQuestSceneOpening.js";

const quest = QUCUO_QUESTS.find((q) => q.id === "village1_lubujianbuping");
const s0 = quest.stages[0];

function harness(state, over = {}) {
  let cur = { flags: [], time: 4, ...state };
  const logs = [];
  const deps = {
    addLog: vi.fn((rows) => logs.push(...rows)),
    getState: () => cur,
    commit: vi.fn((fn) => { cur = { ...cur, varTree: fn(cur.varTree) }; }),
    canAsk: () => true,
    ask: vi.fn(async () => "火塘烧着，桑登半靠在榻上，拉宗守在一旁。"),
    ...over,
  };
  return { deps, logs, get: () => cur, move: (patch) => { cur = { ...cur, ...patch }; } };
}

describe("playQuestOpening", () => {
  it("在猎户小屋：写一段开场并记写过", async () => {
    const h = harness({ room: { name: "鱼定村" }, innerRoomName: "猎户小屋", varTree: {} });
    expect(await playQuestOpening(h.deps, quest, s0)).toBe("narrated");
    expect(h.logs[0].text).toContain("拉宗");
    expect(needsOpening(h.get(), quest, s0)).toBe(false);
  });

  it("没配 AI：只记写过，抉择照常亮，不写预制文字", async () => {
    const h = harness({ room: { name: "鱼定村" }, innerRoomName: "猎户小屋", varTree: {} }, { canAsk: () => false });
    expect(await playQuestOpening(h.deps, quest, s0)).toBe("silent");
    expect(h.logs).toHaveLength(0);
    expect(needsOpening(h.get(), quest, s0)).toBe(false);
  });

  it("等 AI 时玩家走开了：不写不记，下次进门再演", async () => {
    let h;
    h = harness({ room: { name: "鱼定村" }, innerRoomName: "猎户小屋", varTree: {} }, {
      ask: vi.fn(async () => { h.move({ innerRoomName: "村口·广场" }); return "开场"; }),
    });
    expect(await playQuestOpening(h.deps, quest, s0)).toBe("stale");
    expect(h.logs).toHaveLength(0);
    expect(needsOpening(h.get(), quest, s0)).toBe(true);
  });

  it("不在锚定地点：不演", async () => {
    const h = harness({ room: { name: "鱼定村" }, innerRoomName: "村口·广场", varTree: {} });
    expect(await playQuestOpening(h.deps, quest, s0)).toBe("skipped");
    expect(h.deps.ask).not.toHaveBeenCalled();
  });
});
