import { afterEach, describe, expect, it, vi } from "vitest";
import { withAI } from "./withAI.js";
import { setAiGenSink } from "./aiGenSink.js";
import { createMockAi } from "./ai.js";
import "./storyteller.js"; // 注册 storyteller.flavor 调用

const ctx = { sys: "你是说书人", user: "看苏唐", callLabel: "端详描写", maxTokens: 200 };
let off = () => {};
afterEach(() => off());

describe("withAI → AI 生成记录", () => {
  it("每次调用结束报一条：路由、标签、正文、用量、耗时", async () => {
    const sink = vi.fn();
    off = setAiGenSink(sink);
    const ai = createMockAi([{ text: "她鬓边斜挂半张面具。", usage: { prompt_tokens: 50, completion_tokens: 12 } }]);
    const res = await withAI("storyteller.flavor", ctx, { ai, apiCfg: { model: "m1" } });
    expect(res.ok).toBe(true);
    expect(sink).toHaveBeenCalledTimes(1);
    expect(sink.mock.calls[0][0]).toMatchObject({
      callId: "storyteller.flavor", label: "端详描写", ok: true, text: "她鬓边斜挂半张面具。",
      usage: { prompt_tokens: 50, completion_tokens: 12 }, model: "m1", ctx,
    });
    expect(Number.isFinite(sink.mock.calls[0][0].ms)).toBe(true);
  });

  it("出错也报（带报错），且照常抛给调用方；记录层自己出错不影响调用方", async () => {
    const sink = vi.fn(() => { throw new Error("记录层坏了"); });
    off = setAiGenSink(sink);
    const ai = { chat: async () => { throw new Error("503 upstream"); } };
    const res = await withAI("storyteller.flavor", ctx, { ai, apiCfg: {}, throwOnError: false });
    expect(res.ok).toBe(false);
    expect(sink.mock.calls[0][0]).toMatchObject({ ok: false, error: "503 upstream" });
    await expect(withAI("storyteller.flavor", ctx, { ai, apiCfg: {} })).rejects.toThrow("503 upstream");
    expect(sink).toHaveBeenCalledTimes(2);
  });

  it("离线、没配 AI、结果已作废的不算生成，不报", async () => {
    const sink = vi.fn();
    off = setAiGenSink(sink);
    await withAI("storyteller.flavor", ctx, { ai: createMockAi(["x"]), apiCfg: { offline: true }, throwOnError: false });
    await withAI("storyteller.flavor", ctx, { apiCfg: {}, throwOnError: false });
    await withAI("storyteller.flavor", ctx, { ai: createMockAi(["x"]), apiCfg: {}, isStale: () => true });
    expect(sink).not.toHaveBeenCalled();
  });
});

describe("withAI → 提示词全文随上报", () => {
  it("成功与抛错两条路径都带上这次的系统提示词与输入消息", async () => {
    const sink = vi.fn();
    off = setAiGenSink(sink);
    await withAI("storyteller.flavor", ctx, { ai: createMockAi(["好"]), apiCfg: {} });
    const ok = sink.mock.calls[0][0].prompt;
    expect(JSON.stringify(ok.system)).toContain("你是说书人");
    expect(JSON.stringify(ok.messages)).toContain("看苏唐");
    const ai = { chat: async () => { throw new Error("boom"); } };
    await expect(withAI("storyteller.flavor", ctx, { ai, apiCfg: {} })).rejects.toThrow("boom");
    expect(JSON.stringify(sink.mock.calls[1][0].prompt.messages)).toContain("看苏唐");
  });
});
