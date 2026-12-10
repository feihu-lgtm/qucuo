// 说服对话落盘回归测试（app 层）
import { beforeAll, describe, expect, it, vi } from "vitest";
import { settlePersuasion } from "./useQuestPanel.js";
import { bindTurnRuntime } from "../../features/turnRuntime.js";
import { PHASE, getTurnContext, turnMonitor, withTurnContext } from "../../infra/turnMonitor.js";

beforeAll(() => {
  bindTurnRuntime({ PHASE, getTurnContext, turnMonitor, withTurnContext });
});

describe("settlePersuasion 对话留痕", () => {
  it("说服结算（含中途离开）将对话写入 log 与 convo", () => {
    const addLog = vi.fn();
    const setConvo = vi.fn();
    const setActivePersuasion = vi.fn();
    const setPersuasionProgress = vi.fn();
    const setChar = vi.fn();
    const forceAdvanceQuest = vi.fn();
    const active = { questId: "q1", flag: "f1", persuade: { who: "马跃川" } };
    const turns = [
      { who: "npc", text: "此事与我无关。" },
      { who: "player", text: "若你肯出面，我欠你一个人情。" },
    ];
    settlePersuasion(
      { setActivePersuasion, setPersuasionProgress, setChar, setConvo, forceAdvanceQuest, addLog },
      active,
      { outcome: "leave", via: "leave", turns },
    );
    const allLogs = addLog.mock.calls.flatMap((c) => c[0]);
    expect(allLogs.some((l) => l.text.includes("马跃川") && l.text.includes("人情"))).toBe(true);
    expect(setConvo).toHaveBeenCalledTimes(1);
    const nextConvo = setConvo.mock.calls[0][0]([]);
    expect(nextConvo[0]).toMatchObject({ role: "assistant", kind: "persuasion", npcName: "马跃川", outcome: "leave" });
    expect(nextConvo[0].content).toContain("欠你一个人情");
  });
});
