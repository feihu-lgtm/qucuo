import { afterEach, describe, expect, it, vi } from "vitest";
import { fetchWithTimeout } from "./apiTransport.js";
import { listModels } from "./apiConfig.js";
import { classifyError, failureNotice } from "../utils/apiErrors.js";

// 接玩家自己的模型服务（本机 / 局域网）：线上页直连并声明目标地址空间；
// 失败时按「服务没开 / 浏览器没许可 / 服务没放行」说清楚，不再说成服务商账号问题。

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

const LOCAL = "http://127.0.0.1:47831/v1";
const atPage = (url) => vi.stubGlobal("window", { location: new URL(url), navigator: { userAgent: "Mozilla Chrome" } });
const customCfg = (endpoint = LOCAL) => ({ provider: "custom", apiType: "openai", endpoint, apiKey: "sk-local", model: "" });
const MAGPIE_FOREIGN = "magpie doesn't answer the web page https://argonmeow.online: list it in Settings → Network and sharing → Web pages to let it call magpie with a gateway key";
const MAGPIE_KEY = "a web page or browser extension calls magpie with a gateway key: create one in magpie's Gateway page and send it as Authorization: Bearer <key> (or x-api-key)";

async function detectFailure(responseOrError, endpoint = LOCAL) {
  vi.stubGlobal("fetch", vi.fn(async () => {
    if (responseOrError instanceof Error) throw responseOrError;
    return responseOrError;
  }));
  return listModels(customCfg(endpoint)).catch((e) => e);
}

describe("线上页接本机模型服务", () => {
  it("直连本机并声明 loopback 地址空间，局域网声明 local", async () => {
    vi.stubEnv("VITEST", false);
    atPage("https://argonmeow.online/qucuo/");
    const seen = [];
    vi.stubGlobal("fetch", vi.fn(async (url, init) => {
      seen.push({ url, space: init.targetAddressSpace });
      return new Response('{"data":[{"id":"qwen"}]}');
    }));
    await listModels(customCfg());
    await listModels(customCfg("http://192.168.1.5:11434/v1"));
    expect(seen).toEqual([
      { url: `${LOCAL}/models`, space: "loopback" },
      { url: "http://192.168.1.5:11434/v1/models", space: "local" },
    ]);
  });

  it("公网服务商不声明地址空间", async () => {
    vi.stubEnv("VITEST", false);
    atPage("https://argonmeow.online/qucuo/");
    let init;
    vi.stubGlobal("fetch", vi.fn(async (_url, i) => { init = i; return new Response("{}"); }));
    await fetchWithTimeout("https://argonmeow.online/qucuo/x");
    expect(init.targetAddressSpace).toBeUndefined();
  });

  it("没拿到回复的失败也带上去向，供说明分辨本机目标", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => { throw new TypeError("Failed to fetch"); }));
    const err = await fetchWithTimeout(`${LOCAL}/models`).catch((e) => e);
    expect(err).toMatchObject({ code: "network", requestUrl: `${LOCAL}/models`, localTarget: "loopback" });
    const remote = await fetchWithTimeout("https://api.deepseek.com/v1/models").catch((e) => e);
    expect(remote.localTarget).toBeUndefined();
  });
});

describe("检测失败的说明", () => {
  it("认出 magpie 没放行网页：指到它的设置页，并要网关密钥", async () => {
    atPage("https://argonmeow.online/qucuo/");
    const err = await detectFailure(new Response(JSON.stringify({ error: { message: MAGPIE_FOREIGN } }), { status: 403 }));
    const n = failureNotice(err, { apiKey: "sk-local" });
    expect(n.title).toBe("magpie 还没允许这个网页连它");
    expect(n.steps[0]).toContain("「设置 › 网络与共享 › 网页」里加上 https://argonmeow.online");
    expect(n.steps[1]).toContain("网关密钥");
    expect(n.vendor).toContain("magpie doesn't answer the web page");
  });

  it("认出 magpie 只差网关密钥", async () => {
    atPage("https://argonmeow.online/qucuo/");
    const err = await detectFailure(new Response(JSON.stringify({ error: { message: MAGPIE_KEY } }), { status: 401 }));
    expect(failureNotice(err).title).toBe("magpie 还需要一把网关密钥");
  });

  it("别的本机服务回 403：说清是它没放行，教怎么允许本网页，不再说账号没开通", async () => {
    atPage("https://argonmeow.online/qucuo/");
    const err = await detectFailure(new Response(JSON.stringify({ error: { message: "forbidden" } }), { status: 403 }));
    const n = failureNotice(err, { provider: { label: "自定义（OpenAI 兼容）" } });
    expect(n.title).toBe("你电脑上的模型服务没有放行这次请求（403）");
    expect(n.why).toContain("和服务商账号没有关系");
    expect(n.steps[0]).toContain("允许 https://argonmeow.online 来连");
    expect(n.steps[0].split("\n")).toEqual([
      "在模型服务的设置里允许 https://argonmeow.online 来连（按你用的软件选一项）：",
      "· magpie：在「设置 › 网络与共享 › 网页」里加上 https://argonmeow.online",
      "· LM Studio：打开服务器设置里的 CORS 开关",
      "· Ollama：把环境变量 OLLAMA_ORIGINS 设为 https://argonmeow.online 后重启 Ollama（Windows 在系统环境变量里添加；Mac 在终端执行 launchctl setenv OLLAMA_ORIGINS \"https://argonmeow.online\"）",
    ]);
    expect(n.steps.at(-1)).toContain("原话");
    expect(JSON.stringify(n)).not.toContain("开通");
  });

  it("线上页连不上本机：服务开没开、浏览器许可、服务放行三件事依次说", async () => {
    atPage("https://argonmeow.online/qucuo/");
    const err = await detectFailure(new TypeError("Failed to fetch"));
    const n = failureNotice(err);
    expect(n.title).toBe("这个网页还没能连上你电脑上的模型服务");
    expect(n.steps[0]).toContain("正开着");
    expect(n.steps[1]).toContain("允许访问本地网络");
    expect(n.steps[2]).toContain("LM Studio");
  });

  it("本地运行时连不上：只提服务没开或地址不对，不提浏览器许可", async () => {
    atPage("http://localhost:5171/");
    const err = await detectFailure(new TypeError("Failed to fetch"));
    const n = failureNotice(err);
    expect(n.title).toBe("没有连上你电脑上的模型服务");
    expect(JSON.stringify(n.steps)).not.toContain("本地网络");
  });

  it("127.0.0.1 页是直连，照样有跨域这一关，按线上页说明", async () => {
    atPage("http://127.0.0.1:5171/");
    const err = await detectFailure(new TypeError("Failed to fetch"));
    const n = failureNotice(err);
    expect(n.title).toBe("这个网页还没能连上你电脑上的模型服务");
    expect(n.steps[2]).toContain("允许 http://127.0.0.1:5171 来连");
  });

  it("局域网服务换成局域网的说法", async () => {
    atPage("https://argonmeow.online/qucuo/");
    const err = await detectFailure(new TypeError("Failed to fetch"), "http://192.168.1.5:11434/v1");
    expect(failureNotice(err).title).toBe("这个网页还没能连上局域网里那台机器上的模型服务");
  });

  it("公网服务商的 403 仍按账号权限说", () => {
    const err = Object.assign(new Error("x HTTP 403：no"), { httpStatus: 403, requestUrl: "https://api.deepseek.com/v1/models" });
    expect(failureNotice(err).title).toBe("没有权限（403）");
  });

  it("原话放宽到 200 字，长一点的英文提示不被腰斩", () => {
    const long = `${MAGPIE_FOREIGN} ${"x".repeat(40)}`;
    const err = Object.assign(new Error("x HTTP 403"), { httpStatus: 403, vendorMessage: long, localTarget: "loopback" });
    expect(failureNotice(err).vendor.length).toBe(Math.min(long.length, 200));
  });
});

describe("游戏内报错", () => {
  it("本机服务没放行与连不上各有说法，并指向设置里的自动检测", () => {
    const denied = classifyError(Object.assign(new Error("x HTTP 403：no"), { httpStatus: 403, localTarget: "loopback" }));
    expect(denied.title).toBe("你电脑上的模型服务没有放行（HTTP 403）");
    expect(denied.kind).toBe("localAuth");
    expect(denied.line).toBe("天机暂阻（模型服务未放行）");
    expect(denied.retryable).toBe(false);
    expect(denied.hint).toContain("「自动检测」或「连接测试」");
    const offline = classifyError(Object.assign(new Error("Failed to fetch"), { code: "network", localTarget: "local" }));
    expect(offline.title).toBe("连不上局域网里的模型服务");
    const summary = classifyError(Object.assign(new Error("Failed to fetch"), { code: "network", localTarget: "loopback" }), { connection: true });
    expect(summary.connection.cause).toBe("没连上本机模型服务");
    expect(summary.connection.fix).toBe("确认服务开着，并允许网页来连");
  });

  it("本地运行时连不上：摘要和提示都改说核对地址端口", () => {
    atPage("http://localhost:5171/");
    const err = Object.assign(new Error("Failed to fetch"), { code: "network", localTarget: "loopback" });
    expect(classifyError(err, { connection: true }).connection.fix).toBe("确认服务开着，并核对地址和端口");
    expect(classifyError(err).hint).toBe("先确认模型服务正开着，再到设置里核对接口地址和端口，点一次「自动检测」或「连接测试」。");
    const denied = Object.assign(new Error("x HTTP 401"), { httpStatus: 401, localTarget: "loopback" });
    expect(classifyError(denied, { connection: true }).connection).toMatchObject({ cause: "本机模型服务没有放行", fix: "按下方说明核对设置或密钥" });
  });
});
