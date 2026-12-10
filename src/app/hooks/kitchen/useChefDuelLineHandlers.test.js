// @vitest-environment jsdom
import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { describe, expect, it, vi } from "vitest";
import {
  chefDuelChallengePromptResult,
  chefDuelServeResult,
  cookoffDishServeResult,
  createChefDuelLineHandlers,
} from "./useChefDuelLineHandlers.js";
import { useKitchenLineHandlers } from "./useKitchenLineHandlers.js";

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

vi.mock("../../../copy/loadCopy.js", async () => {
  const { readFileSync: read } = await import("node:fs");
  return { loadCopy: (name) => read(`src/copy/${name}`, "utf8") };
});

function makeState() {
  return {
    time: 48,
    room: { name: "锦官城" },
    innerRoom: "醉仙楼",
    char: { name: "阿青", money: 100 },
    inv: [],
    varTree: {
      世界: {
        驻灶: {
          atStove: true,
          service: "closed",
          queue: [],
          dishStore: [
            {
              seq: 1,
              name: "鲜笋老汤炖鸡",
              materials: ["土鸡", "春笋"],
              techniqueId: "炖",
              flavorId: "xianxiang",
              cookwareId: "溪边旧铁锅",
              base: 86,
              parts: { external: 86, internal: 85, difficulty: 84, synergy: 88, pot: 85 },
              menuDesc: "汤清味厚",
              by: "玩家",
              portions: 2,
            },
          ],
          wishes: {},
          roundLog: [],
        },
        灶艺: { 踢馆: {} },
        人生: { 名号: { 厨名: 0 }, 营生: { tier: "帮厨", contestWin: false } },
        盛事: {
          cookoff_jinguan_0: {
            id: "cookoff_jinguan_0",
            status: "running",
            clock: { stageIndex: 0, elapsed: 0 },
            ritesDone: [],
            meters: { 礼数: 60, 水准: 50 },
            cast: {
              kind: "cookoff",
              cityKey: "jinguan",
              district: "锦官城",
              judges: ["余味", "格桑旺姆"],
              opponents: ["谢竹溪", "柳含烟"],
              dishSeqMark: 0,
            },
            cookoff: { entries: [], prize: {} },
          },
        },
      },
      角色: {},
    },
  };
}

describe("useChefDuelLineHandlers 独立处理器与总装登记", () => {
  it("chefDuelServeResult 与 cookoffDishServeResult 经统一去处校验并结算", () => {
    const state = makeState();
    const duelRes = chefDuelServeResult(state, { seq: 1, chefKey: "lao_sun" });
    expect(duelRes.duel.won).toBe(true);
    expect(duelRes.promptBundle.kind).toBe("chefDuel.verdict");

    const wineBlocked = chefDuelServeResult(state, { seq: 1, chefKey: "lao_sun", wine: "青稞酒" });
    expect(wineBlocked.changes).toEqual({});
    expect(wineBlocked.logs[0].text).toContain("不可配酒");

    const cookoffRes = cookoffDishServeResult(state, { seq: 1, contestId: "cookoff_jinguan_0" });
    expect(cookoffRes.cookoff.stage).toBe("chu");
    expect(cookoffRes.cookoff.score).toBeGreaterThanOrEqual(80);
    expect(cookoffRes.promptBundle.kind).toBe("cookoff.narrative");
  });

  it("chefDuelChallengePromptResult 生成叫阵提示词且未知对手返回失败", () => {
    const state = makeState();
    const ok = chefDuelChallengePromptResult(state, "ba_te_er");
    expect(ok.ok).toBe(true);
    expect(ok.promptBundle.kind).toBe("chefDuel.challenge");
    expect(ok.promptBundle.facts).toContain("巴特尔");

    const bad = chefDuelChallengePromptResult(state, "ghost_chef");
    expect(bad.ok).toBe(false);
    expect(bad.promptBundle).toBeNull();
  });

  it("createChefDuelLineHandlers 通过 dispatch 派发结算且叫阵提示词零写入", () => {
    const state = makeState();
    const dispatch = vi.fn();
    const handlers = createChefDuelLineHandlers({ getState: () => state, dispatch });

    const duelRes = handlers.handleChefDuelServe({ seq: 1, chefKey: "lao_sun" });
    expect(duelRes.duel.won).toBe(true);
    expect(dispatch).toHaveBeenCalledWith(duelRes, { feature: "kitchen.chefDuelServe" });

    const cookoffRes = handlers.handleCookoffDishServe({ seq: 1, contestId: "cookoff_jinguan_0" });
    expect(cookoffRes.cookoff.contestId).toBe("cookoff_jinguan_0");
    expect(dispatch).toHaveBeenCalledWith(cookoffRes, { feature: "kitchen.cookoffDishServe" });

    const callsBefore = dispatch.mock.calls.length;
    const promptRes = handlers.handleChefDuelChallengePrompt("lao_sun");
    expect(promptRes.ok).toBe(true);
    expect(dispatch).toHaveBeenCalledTimes(callsBefore);
  });

  it("useKitchenLineHandlers 合并斗厨与三城大赛处理器且无重名冲突", () => {
    let merged = null;
    function Probe() {
      merged = useKitchenLineHandlers({ handleKitchenEnter: vi.fn(), handleCookoffEntry: vi.fn() });
      return null;
    }
    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);
    act(() => {
      root.render(React.createElement(Probe));
    });
    expect(typeof merged.handleChefDuelServe).toBe("function");
    expect(typeof merged.handleCookoffDishServe).toBe("function");
    expect(typeof merged.handleChefDuelChallengePrompt).toBe("function");
    expect(typeof merged.handleKitchenEnter).toBe("function");
    expect(typeof merged.handleCookoffEntry).toBe("function");
    act(() => {
      root.unmount();
    });
    container.remove();
  });
});
