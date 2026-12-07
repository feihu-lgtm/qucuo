// 主聊天框输入栏在地宫共屏中的分流（createInputKeyHandler.submit）：先问地宫路由——handled 即本地裁决、
// 只清输入框；forcedEvent 即主回合带地宫上下文；没有路由或路由出错照常 act。
import { afterEach, describe, expect, it, vi } from "vitest";
import { createInputKeyHandler } from "./useGameUi.js";
import { sessionUiStore } from "../../store/sessionUiStore.js";

const make = (input) => {
  const act = vi.fn();
  const setInput = vi.fn();
  const handler = createInputKeyHandler({
    composingRef: { current: false }, interactMode: "action", sendPigeonLetter: vi.fn(), pigeonTarget: null, input, act,
    cmdHistory: [], histIdx: -1, setHistIdx: vi.fn(), setInput,
  });
  return { act, setInput, submit: handler.submit };
};
afterEach(() => sessionUiStore.setState({ dungeonTextRouter: null }));

describe("地宫共屏的主输入分流", () => {
  it("没有地宫路由：照常 act", () => {
    const { act, submit } = make("四处看看");
    submit();
    expect(act).toHaveBeenCalledWith("四处看看");
  });
  it("路由 handled：不走主回合，只清空输入框", () => {
    sessionUiStore.setState({ dungeonTextRouter: () => ({ handled: true }) });
    const { act, setInput, submit } = make("拾取残经");
    submit();
    expect(act).not.toHaveBeenCalled();
    expect(setInput).toHaveBeenCalledWith("");
  });
  it("路由给 forcedEvent：主回合带地宫上下文", () => {
    sessionUiStore.setState({ dungeonTextRouter: () => ({ forcedEvent: "玩家此刻身在地宫「白塔地宫」内层" }) });
    const { act, submit } = make("对着经幡发呆");
    submit();
    expect(act).toHaveBeenCalledWith("对着经幡发呆", [], { forcedEvent: "玩家此刻身在地宫「白塔地宫」内层", dungeonScene: true });
  });
  it("路由抛错或空输入：退回普通回合", () => {
    sessionUiStore.setState({ dungeonTextRouter: () => { throw new Error("x"); } });
    const a = make("推门");
    a.submit();
    expect(a.act).toHaveBeenCalledWith("推门");
  });
});
