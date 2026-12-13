import { describe, expect, it, vi } from "vitest";
import { bindTurnRuntime } from "./turnRuntime.js";
import { getTurnContext, PHASE, turnMonitor, withTurnContext } from "../infra/turnMonitor.js";
bindTurnRuntime({ getTurnContext, PHASE, turnMonitor, withTurnContext });
import { gameActions, gameStore, initGameStore } from "../store/gameStore.js";
import { applyResult } from "./run.js";

describe("applyResult", () => {
  it("潜能折算排在本批结果行之后：化入修为不抢到战报与结算行前头", () => {
    const order = [];
    const ctx = {
      addLog: (logs) => order.push(...logs.map((l) => l.text)),
      gameActions: {
        setChar: () => order.push("char"),
        setPot: () => order.push("pot"),
      },
    };
    applyResult(ctx, { changes: { pot: 10, char: {} }, logs: [{ t: "stat", text: "历练 +10" }] });
    expect(order).toEqual(["char", "历练 +10", "pot"]);
  });

  it("potAt 把潜能折算插进结果行中间：压在指定行之前", () => {
    const order = [];
    const ctx = {
      addLog: (logs) => order.push(...logs.map((l) => l.text)),
      gameActions: { setPot: () => order.push("pot") },
    };
    applyResult(ctx, { changes: { pot: 5 }, logs: [{ text: "战报" }, { text: "结算" }, { text: "【战果】" }], potAt: 2 });
    expect(order).toEqual(["战报", "结算", "pot", "【战果】"]);
  });

  it("routes varTree changes through the context setter", () => {
    const setVarTree = vi.fn();
    const varTree = { 世界: { 已认识人物: ["师父"] } };

    applyResult({ setVarTree }, { changes: { varTree } });

    expect(setVarTree).toHaveBeenCalledWith(varTree);
  });

  it("passes varTree updaters through to merge against the latest state", () => {
    let varTree = { 世界: { 本日移动次数: 1 } };
    const ctx = {
      setVarTree: (update) => {
        varTree = typeof update === "function" ? update(varTree) : update;
      },
    };

    applyResult(ctx, {
      changes: {
        varTree: (prev) => ({
          ...prev,
          世界: { ...prev.世界, 已认识人物: ["师父"] },
        }),
      },
    });

    expect(varTree).toEqual({
      世界: { 本日移动次数: 1, 已认识人物: ["师父"] },
    });
  });

  it("forwards feature settlement options while keeping settlement enabled", () => {
    const act = vi.fn();

    applyResult({ act }, {
      settle: "拜师父为师",
      settleOptions: { settleNpc: "师父", settleKind: "learn_skill" },
    });

    // 5.20：指令先由 applyResult 回显（> 拜师父为师），结算回合不再重复回显
    expect(act).toHaveBeenCalledWith("拜师父为师", [], {
      settleNpc: "师父",
      settleKind: "learn_skill",
      silentCmd: true,
      settle: true,
      keepUndo: true,
    });
  });

  it("先回显指令，再落系统结果行（不再出现结果行跑到指令前面）", () => {
    const logs = [];
    applyResult({ act: vi.fn(), addLog: (l) => logs.push(...l) }, { settle: "将「肉干」赠予雪豹", logs: [{ t: "sys", text: "  雪豹吃了个干净。" }] });
    expect(logs.map((l) => l.t)).toEqual(["cmd", "sys"]);
    expect(logs[0].text).toBe("> 将「肉干」赠予雪豹");
  });

  it("allows a feature result to suppress its settlement turn", () => {
    const act = vi.fn();

    applyResult({ act }, {
      settle: "委托失败",
      settleOptions: { settle: false },
    });

    expect(act).toHaveBeenCalledWith("委托失败", [], { settle: false, silentCmd: true, keepUndo: true });
  });

  it("settles system-decided results in the background when the port is available", () => {
    const act = vi.fn();
    const settleInBackground = vi.fn();

    applyResult({ act, settleInBackground }, { settle: "在钱庄取出银两30两", settleOptions: { settleNpc: "钱掌柜" } });

    expect(settleInBackground).toHaveBeenCalledWith("在钱庄取出银两30两", { settleNpc: "钱掌柜" });
    expect(act).not.toHaveBeenCalled();
  });

  it("keeps soft settlements and suppressed settlements on the act turn", () => {
    const act = vi.fn();
    const settleInBackground = vi.fn();

    applyResult({ act, settleInBackground }, { settle: "赠礼", settleOptions: { settleNpc: "师父", settleKind: "gift" } });
    applyResult({ act, settleInBackground }, { settle: "委托失败", settleOptions: { settle: false } });

    expect(settleInBackground).not.toHaveBeenCalled();
    expect(act).toHaveBeenCalledTimes(2);
  });

  it("forwards square operations to the optional context port", () => {
    const applySquareOps = vi.fn();
    const squareOps = [{ op: "consume", key: "雅江", day: 0 }];

    applyResult({ applySquareOps }, { squareOps });

    expect(applySquareOps).toHaveBeenCalledWith(squareOps);
  });

  // 契约：changes 里每个键按 `set首字母大写` 分发到 gameActions，落进 gameStore。
  it.each([
    ["flags", ["flag_a"]],
    ["inv", ["铁剑"]],
    ["char", { name: "行旅", hp: 80 }],
    ["questProgress", { q1: { stage: 2 } }],
    ["room", { name: "鱼定村", npcs: [] }],
    ["time", 7],
    ["convo", [{ role: "user", content: "hi" }]],
  ])("routes changes.%s through its gameActions setter", (key, value) => {
    initGameStore({ flags: [], inv: [], char: {}, questProgress: {}, room: {}, time: 1, convo: [] });

    applyResult({ gameActions }, { changes: { [key]: value } });

    expect(gameStore.getState()[key]).toEqual(value);
  });

  // 契约：未登记的 changes 键直接抛错，不静默吞掉写不进状态的脏数据。
  it("throws on an unregistered state key", () => {
    initGameStore({});

    expect(() => applyResult({ gameActions }, { changes: { notAStateKey: 1 } }))
      .toThrow("Unknown game state key: notAStateKey");
  });

  // 契约：changes.varTree 必须走 ctx.setVarTree，没有就抛错（不能落到 gameActions.setVarTree 的隐式路径）。
  it("requires ctx.setVarTree for varTree changes", () => {
    initGameStore({});

    expect(() => applyResult({ gameActions }, { changes: { varTree: {} } }))
      .toThrow("Feature result changes.varTree requires ctx.setVarTree");
  });

  // 契约：result 为函数时直接执行（feature 自己结算），不进 changes 分发。
  it("invokes a function result directly and returns its value", () => {
    const action = vi.fn(() => 42);

    const applied = applyResult({}, action);

    expect(action).toHaveBeenCalledOnce();
    expect(applied).toBe(42);
  });

  // 契约：logs/note/fact 分别走 addLog/jotNote/setVarTree+registerFact。
  it("dispatches logs, note and fact to their context ports", () => {
    const addLog = vi.fn();
    const jotNote = vi.fn();
    const setVarTree = vi.fn();
    const logs = [{ t: "sys", text: "  一条系统提示" }];

    applyResult({ addLog, jotNote, setVarTree }, {
      logs,
      note: { text: "记下了一笔", source: "dumb" },
      fact: { key: "世界.旧账", value: "欠酒钱", currentTurn: 3 },
    });

    expect(addLog).toHaveBeenCalledWith(logs);
    expect(jotNote).toHaveBeenCalledWith({ text: "记下了一笔", source: "dumb" });
    expect(setVarTree).toHaveBeenCalledWith(expect.any(Function));
  });

  // 契约：settle 不带 ctx.act 时不调用（守 settle 的旁路回回合通道）。
  it("does not settle without ctx.act", () => {
    expect(() => applyResult({}, { settle: "拜师父为师" })).not.toThrow();
  });
});
