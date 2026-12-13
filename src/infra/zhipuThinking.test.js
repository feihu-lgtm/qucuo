import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  describeZhipuThinking, learnedZhipuEfforts, parseZhipuThinkingRefusal, rememberZhipuEfforts, resetZhipuLearned,
  zhipuCanDisableThinking, zhipuModelFamily, zhipuThinkingFields,
} from "./zhipuThinking.js";
import { applyThinkingOpenAI, PROVIDERS, ZHIPU_THINKING_TOKEN_FLOOR } from "./providers.js";
import { fetchOpenAI } from "./apiTransport.js";

const TIERS = ["off", "low", "medium", "high"];
const row = (model) => TIERS.map((t) => zhipuThinkingFields(model, t));

beforeEach(() => resetZhipuLearned());
afterEach(() => { resetZhipuLearned(); vi.unstubAllGlobals(); });

describe("智谱型号分族（按 docs.bigmodel.cn 深度思考 / 核心参数两页）", () => {
  it.each([
    ["glm-5.3", "effort3"], ["glm-5.3-flash", "effort3"], ["glm-5.3-flashx", "effort3"],
    ["glm-5.3-flashx-legal", "effort3"], ["glm-5.4", "effort3"], ["z-ai/GLM-5.3-Flash", "effort3"],
    ["glm-5.2", "glm52"], ["glm-5.2-fast-preview", "glm52"],
    ["glm-5.1", "toggle"], ["glm-5", "toggle"], ["glm-5-turbo", "toggle"], ["glm-5v-turbo", "toggle"],
    ["glm-4.7", "toggle"], ["glm-4.7-flash", "toggle"], ["glm-4.6v-flash", "toggle"], ["glm-4.5-air", "toggle"],
    ["glm-4-flash", "none"], ["glm-4-flash-250414", "none"], ["glm-4-32b-0414-128k", "none"],
  ])("%s → %s", (model, family) => {
    expect(zhipuModelFamily(model).family).toBe(family);
  });

  it("名单外的新版本按 5.3 的写法发，并标成推断；认不出版本的名字沿用开关", () => {
    expect(zhipuModelFamily("glm-5.5")).toEqual({ family: "effort3", known: false });
    expect(zhipuModelFamily("glm-6-flash")).toEqual({ family: "effort3", known: false });
    expect(zhipuModelFamily("glm-z1-flash")).toEqual({ family: "toggle", known: false });
  });
});

describe("档位换算：关闭 / 低 / 中 / 高", () => {
  it("5.3 起不能关思考，只发 low / high / max，绝不发 disabled 或 medium", () => {
    for (const model of ["glm-5.3-flash", "glm-5.4", "glm-6"]) {
      expect(row(model)).toEqual([
        { thinking: { type: "enabled" }, reasoning_effort: "low" },
        { thinking: { type: "enabled" }, reasoning_effort: "low" },
        { thinking: { type: "enabled" }, reasoning_effort: "high" },
        { thinking: { type: "enabled" }, reasoning_effort: "max" },
      ]);
      expect(zhipuCanDisableThinking(model)).toBe(false);
    }
  });

  it("5.2 能关；低、中都发 high（智谱把 low / medium 并到 high），高发 max", () => {
    expect(row("glm-5.2")).toEqual([
      { thinking: { type: "disabled" } },
      { thinking: { type: "enabled" }, reasoning_effort: "high" },
      { thinking: { type: "enabled" }, reasoning_effort: "high" },
      { thinking: { type: "enabled" }, reasoning_effort: "max" },
    ]);
  });

  it("4.5 至 5.1 只有开关，不发 reasoning_effort；4.5 以前什么都不发", () => {
    expect(row("glm-4.7-flash")).toEqual([
      { thinking: { type: "disabled" } },
      { thinking: { type: "enabled" } },
      { thinking: { type: "enabled" } },
      { thinking: { type: "enabled" } },
    ]);
    expect(row("glm-4-flash-250414")).toEqual([{}, {}, {}, {}]);
  });
});

describe("providers 请求体", () => {
  const provider = PROVIDERS.zhipu;
  const body = (model, cfg = {}, opts = {}) => {
    const b = { model, max_tokens: 200 };
    applyThinkingOpenAI(b, { model, thinkingMode: "off", ...cfg }, provider, null, opts);
    return b;
  };

  it("小模型「自动」发 off：glm-5.3-flash 落到 enabled + low，不再是 disabled", () => {
    const b = body("glm-5.3-flash");
    expect(b.thinking).toEqual({ type: "enabled" });
    expect(b.reasoning_effort).toBe("low");
  });

  it("主设置选高、短调用 disableThinking 时，取该型号最低档", () => {
    expect(body("glm-5.3", { thinkingMode: "high" }).reasoning_effort).toBe("max");
    expect(body("glm-5.3", { thinkingMode: "high" }, { disableThinking: true }).reasoning_effort).toBe("low");
    expect(body("glm-5.2", { thinkingMode: "high" }, { disableThinking: true }).thinking).toEqual({ type: "disabled" });
  });

  it("自定义预算先折成档位再换算", () => {
    expect(body("glm-5.3", { thinkingMode: "custom", thinkingBudget: 512 }).reasoning_effort).toBe("low");
    expect(body("glm-5.3", { thinkingMode: "custom", thinkingBudget: 2048 }).reasoning_effort).toBe("high");
    expect(body("glm-5.3", { thinkingMode: "custom", thinkingBudget: 9000 }).reasoning_effort).toBe("max");
  });

  it("开着思考时把过小的 max_tokens 抬到底线，关着时不动", () => {
    expect(body("glm-5.3-flash").max_tokens).toBe(ZHIPU_THINKING_TOKEN_FLOOR);
    expect(body("glm-4.7-flash").max_tokens).toBe(200);
    expect(body("glm-4-flash").max_tokens).toBe(200);
    expect(body("glm-4-flash")).not.toHaveProperty("thinking");
  });
});

describe("1210 自愈", () => {
  const EN = "This model always engages in thinking and cannot be disabled; please use low, high, or max";
  const ZH = "该模型始终思考，不支持关闭思考；请使用 low、high 或 max。";

  it("认得中英两种原话，解析出允许的档位；别的 400 不算", () => {
    expect(parseZhipuThinkingRefusal(EN)).toEqual(["low", "high", "max"]);
    expect(parseZhipuThinkingRefusal(`{"error":{"code":"1210","message":"${ZH}"}}`)).toEqual(["low", "high", "max"]);
    expect(parseZhipuThinkingRefusal("This model always engages in thinking; please use high or max")).toEqual(["high", "max"]);
    expect(parseZhipuThinkingRefusal("Invalid model name")).toBeNull();
  });

  it("学到的档位覆盖推断，并按想要的档位往下取最近的允许档", () => {
    rememberZhipuEfforts("glm-z9", ["high", "max"]);
    expect(learnedZhipuEfforts("GLM-Z9")).toEqual(["high", "max"]);
    expect(zhipuThinkingFields("glm-z9", "off")).toEqual({ thinking: { type: "enabled" }, reasoning_effort: "high" });
    expect(zhipuThinkingFields("glm-z9", "high")).toEqual({ thinking: { type: "enabled" }, reasoning_effort: "max" });
  });

  it("被 1210 拒收时学下档位、当场重试一次，第二次请求不再带 disabled", async () => {
    const sent = [];
    vi.stubGlobal("fetch", async (_url, opts) => {
      const body = JSON.parse(opts.body);
      sent.push(body);
      if (sent.length === 1) {
        return new Response(JSON.stringify({ error: { code: "1210", message: EN } }), { status: 400 });
      }
      return new Response(JSON.stringify({ choices: [{ message: { content: "连接成功" } }] }), { status: 200 });
    });
    const cfg = { provider: "zhipu", apiType: "openai", apiKey: "k", model: "glm-z9-flash", thinkingMode: "off", maxTokens: 200 };
    const raw = await fetchOpenAI(cfg, "sys", [{ role: "user", content: "hi" }], {});
    expect(raw.choices[0].message.content).toBe("连接成功");
    expect(sent).toHaveLength(2);
    expect(sent[0].thinking).toEqual({ type: "disabled" });
    expect(sent[1].thinking).toEqual({ type: "enabled" });
    expect(sent[1].reasoning_effort).toBe("low");
    expect(learnedZhipuEfforts("glm-z9-flash")).toEqual(["low", "high", "max"]);
  });

  it("重试后仍失败只重试一次，照常抛错", async () => {
    let calls = 0;
    vi.stubGlobal("fetch", async () => {
      calls += 1;
      return new Response(JSON.stringify({ error: { code: "1210", message: EN } }), { status: 400 });
    });
    const cfg = { provider: "zhipu", apiType: "openai", apiKey: "k", model: "glm-z8", thinkingMode: "off" };
    await expect(fetchOpenAI(cfg, "sys", [{ role: "user", content: "hi" }], {})).rejects.toThrow(/400/);
    expect(calls).toBe(2);
  });
});

describe("设置页说明：当前模型实际收到什么", () => {
  it("四族与推断各一句", () => {
    expect(describeZhipuThinking("glm-5.3-flash")).toMatch(/不能关闭思考.*「关闭」「低」都按轻量思考（low）.*「中」为增强思考（high）.*「高」为深度思考（max）/);
    expect(describeZhipuThinking("glm-5.2")).toMatch(/「关闭」为不思考.*「低」「中」都按增强思考（high）/);
    expect(describeZhipuThinking("glm-4.7")).toMatch(/只能开或关思考/);
    expect(describeZhipuThinking("glm-4-flash")).toMatch(/不支持思考参数/);
    expect(describeZhipuThinking("glm-6")).toMatch(/不在已知名单里.*自动改一次并记住/);
    expect(describeZhipuThinking("")).toBeNull();
  });
});
