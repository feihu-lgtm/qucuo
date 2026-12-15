import { afterEach, describe, expect, it } from "vitest";
import { _resetCrashRescueForTest, crashRescueSnapshots, registerCrashRescue } from "./crashRescue.js";

afterEach(() => _resetCrashRescueForTest());

describe("崩溃救援登记处", () => {
  it("没登记时两份都是空", () => {
    expect(crashRescueSnapshots()).toEqual({ previous: null, current: null });
  });
  it("读到的是深拷贝，取值出错只空那一份", () => {
    const undo = { char: { name: "前一步" } };
    registerCrashRescue({ previous: () => undo, current: () => { throw new Error("boom"); } });
    const { previous, current } = crashRescueSnapshots();
    expect(previous).toEqual(undo);
    expect(previous).not.toBe(undo);
    expect(current).toBeNull();
  });
  it("登记跟着撤销点的最新值走（游戏主体卸下后也还能读）", () => {
    const ref = { current: null };
    registerCrashRescue({ previous: () => ref.current, current: () => ({ t: 1 }) });
    ref.current = { t: 0 };
    expect(crashRescueSnapshots().previous).toEqual({ t: 0 });
  });
});
