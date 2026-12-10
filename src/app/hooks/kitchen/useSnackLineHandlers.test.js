// @vitest-environment jsdom
// 起灶统一 W2-3：useSnackLineHandlers 独立 hook 与 useKitchenLineHandlers 合并单测。
import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { gameStore } from "../../../store/gameStore.js";
import { bindTurnRuntime } from "../../../features/turnRuntime.js";
import { getTurnContext, PHASE, turnMonitor, withTurnContext } from "../../../infra/turnMonitor.js";
import { unlockSuTang } from "../../../domain/rules/companion/companionAnimals.js";
import { readStove } from "../../../domain/rules/kitchen/qizaoLedger.js";
import { readCulinaryArts } from "../../../domain/rules/kitchen/culinaryArts.js";
import {
  SNACK_STORE_ITEM_CAP,
  SU_TANG_FULL_SERVICE_HOURS,
  SU_TANG_TRAIN_GAIN,
  SU_TANG_TRAIN_HOURS,
} from "../../../domain/rules/kitchen/suTangRules.js";
import { useKitchenLineHandlers } from "./useKitchenLineHandlers.js";

globalThis.IS_REACT_ACT_ENVIRONMENT = true;
bindTurnRuntime({ getTurnContext, PHASE, turnMonitor, withTurnContext });

vi.mock("../../../copy/loadCopy.js", async () => {
  const { readFileSync: read } = await import("node:fs");
  return { loadCopy: (name) => read(`src/copy/${name}`, "utf8") };
});

const suTangInTeam = () => unlockSuTang({}, { now: 100 });

let host;
let root;
let latestHandlers;

function Harness({ base }) {
  latestHandlers = useKitchenLineHandlers(base);
  return null;
}

beforeEach(() => {
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  latestHandlers = null;
  gameStore.setState({
    time: 24 * 2 + 8,
    inv: ["牦牛腱子肉", "贡措海盐", "火折子"],
    companionState: suTangInTeam(),
    log: [],
    varTree: {
      角色: { 苏唐: { 好感度: 50 } },
      世界: {
        驻灶: { atStove: true, service: "open", dishStore: [], snackStore: { 醪糟红糖羹: 2 } },
        灶艺: { arts: { 刀法: 18, 剑法: 30, 拳掌: 30, 枪法: 30, 棍法: 30, 斧法: 30, 腿法: 30, 指爪: 30, 投掷: 30, 轻功: 30, 内功: 20 } },
      },
    },
  });
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

const mount = (base = { handleKitchenExit: () => "exit" }) => {
  act(() => root.render(React.createElement(Harness, { base })));
  return latestHandlers;
};

describe("useKitchenLineHandlers 与 useSnackLineHandlers 合并", () => {
  it("保留 buildingHandlers 并合并 5 个副厨/全包处理器且无重名", () => {
    const h = mount({ handleKitchenExit: () => "exit", handleSuTangSnack: () => "legacy" });
    expect(typeof h.handleKitchenExit).toBe("function");
    expect(typeof h.handleSuTangSnack).toBe("function");
    expect(typeof h.handleSnackPrepare).toBe("function");
    expect(typeof h.handleSnackDistribute).toBe("function");
    expect(typeof h.handleSnackConsume).toBe("function");
    expect(typeof h.handleSuTangFullServicePrep).toBe("function");
    expect(typeof h.handleSuTangFullServiceTrain).toBe("function");
  });
});

describe("小吃库处理器（1d4 备小吃 / 分发 / 消耗）", () => {
  it("handleSnackPrepare 掷 1d4 入库，满 12 份拒绝且零状态变化", () => {
    const h = mount();
    let res;
    act(() => {
      res = h.handleSnackPrepare({ snackName: "醪糟红糖羹", rng: () => 0.75 });
    });
    expect(res.ok).toBe(true);
    expect(res.rolled).toBe(4);
    expect(readStove(gameStore.getState().varTree).snackStore["醪糟红糖羹"]).toBe(6);

    gameStore.setState({
      varTree: {
        ...gameStore.getState().varTree,
        世界: {
          ...gameStore.getState().varTree.世界,
          驻灶: { ...gameStore.getState().varTree.世界.驻灶, snackStore: { 冰粉: SNACK_STORE_ITEM_CAP } },
        },
      },
    });
    act(() => {
      res = h.handleSnackPrepare({ snackName: "冰粉", rng: () => 0.5 });
    });
    expect(res.ok).toBe(false);
    expect(res.reason).toBe("snack_store_full");
    expect(readStove(gameStore.getState().varTree).snackStore["冰粉"]).toBe(SNACK_STORE_ITEM_CAP);
  });

  it("handleSnackDistribute 与 handleSnackConsume 扣减库存、归零删键，不足拒收", () => {
    const h = mount();
    let dRes;
    act(() => {
      dRes = h.handleSnackDistribute({ snackName: "醪糟红糖羹", count: 1, guestName: "老孙" });
    });
    expect(dRes.ok).toBe(true);
    expect(readStove(gameStore.getState().varTree).snackStore["醪糟红糖羹"]).toBe(1);
    expect(gameStore.getState().log.some((l) => l.channel === "sutang" && l.text.includes("老孙"))).toBe(true);

    let cRes;
    act(() => {
      cRes = h.handleSnackConsume({ snackName: "醪糟红糖羹", count: 1 });
    });
    expect(cRes.ok).toBe(true);
    expect(readStove(gameStore.getState().varTree).snackStore["醪糟红糖羹"]).toBeUndefined();

    let lackRes;
    act(() => {
      lackRes = h.handleSnackConsume({ snackName: "醪糟红糖羹", count: 1 });
    });
    expect(lackRes.ok).toBe(false);
    expect(lackRes.reason).toBe("insufficient_snack");
  });
});

describe("苏唐全包两路处理器（prep / train）", () => {
  it("路一 prep：扣食材、推进 4 时辰、成菜标苏唐入菜库；好感不足拒收零变化", () => {
    const h = mount();
    const t0 = gameStore.getState().time;
    let res;
    act(() => {
      res = h.handleSuTangFullServicePrep({ maxDishes: 2, strict: false });
    });
    expect(res.ok).toBe(true);
    expect(gameStore.getState().time).toBe(t0 + SU_TANG_FULL_SERVICE_HOURS);
    expect(gameStore.getState().inv).toContain("火折子");
    expect(gameStore.getState().inv).not.toContain("牦牛腱子肉");
    const store = readStove(gameStore.getState().varTree).dishStore;
    expect(store.length).toBeGreaterThanOrEqual(1);
    expect(store.every((d) => d.by === "苏唐")).toBe(true);

    // 好感 < 40 拒收且零变化
    const prevTime = gameStore.getState().time;
    gameStore.setState({
      inv: ["牦牛腱子肉", "贡措海盐"],
      varTree: { ...gameStore.getState().varTree, 角色: { 苏唐: { 好感度: 39 } } },
    });
    act(() => {
      res = h.handleSuTangFullServicePrep();
    });
    expect(res.ok).toBe(false);
    expect(res.reason).toBe("favor_too_low");
    expect(gameStore.getState().time).toBe(prevTime);
    expect(gameStore.getState().inv).toEqual(["牦牛腱子肉", "贡措海盐"]);
  });

  it("路二 train：自动挑最弱外艺、涨点推进 2 时辰、跨 20 整档记反哺；拒收内功", () => {
    const h = mount();
    const t0 = gameStore.getState().time;
    let bad;
    act(() => {
      bad = h.handleSuTangFullServiceTrain({ artKey: "内功" });
    });
    expect(bad.ok).toBe(false);
    expect(bad.reason).toBe("invalid_external_art");
    expect(gameStore.getState().time).toBe(t0);

    let res;
    act(() => {
      res = h.handleSuTangFullServiceTrain();
    });
    expect(res.ok).toBe(true);
    expect(res.artKey).toBe("刀法");
    expect(gameStore.getState().time).toBe(t0 + SU_TANG_TRAIN_HOURS);
    expect(readCulinaryArts(gameStore.getState().varTree)["刀法"]).toBe(18 + SU_TANG_TRAIN_GAIN);
    expect(gameStore.getState().varTree.世界.灶艺.待反哺).toEqual([
      { target: "arts", key: "刀法", amount: 5, tiersCrossed: 1 },
    ]);
  });
});
