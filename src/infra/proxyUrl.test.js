import { afterEach, describe, expect, it, vi } from "vitest";
import { isLocalDevHost, setDefaultCorsProxy, withLocalDevProxy, withProxy } from "./proxyUrl.js";
import { withProxy as withProxyFromTransport } from "./apiTransport.js";
import { applySmallChannel } from "../content/smallChannel.js";

// 全仓唯一的请求地址改写：玩家代理 > 本地开发 /api/proxy > 直连。

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  setDefaultCorsProxy("");
});

const TARGET = "https://open.bigmodel.cn/api/paas/v4/chat/completions?a=1&b=2";
const atHost = (hostname) => vi.stubGlobal("window", { location: { hostname } });
const atPage = (url, extra = {}) => vi.stubGlobal("window", { location: new URL(url), ...extra });
const BUILTIN = "https://argonmeow.online/cors-proxy/?url=";

describe("proxyUrl", () => {
  it("只把 localhost 当本地开发；127.0.0.1 / ::1 刻意直连（e2e 夹具与采样代理依赖直连）", () => {
    expect(isLocalDevHost("localhost")).toBe(true);
    expect(isLocalDevHost("LOCALHOST")).toBe(true);
    for (const host of ["127.0.0.1", "::1", "[::1]", "argonmeow.online", "feihu-lgtm.github.io", ""]) {
      expect(isLocalDevHost(host)).toBe(false);
    }
  });

  it("没有 window（node 环境）时不当本地开发", () => {
    expect(isLocalDevHost()).toBe(false);
    expect(withProxy(TARGET, {})).toBe(TARGET);
  });

  it("填了代理：前缀拼接编码后的目标地址，首尾空白忽略，与页面主机无关", () => {
    const proxy = "https://argonmeow.online/qucuo-proxy/?url=";
    for (const host of ["localhost", "127.0.0.1", "argonmeow.online"]) {
      atHost(host);
      expect(withProxy(TARGET, { corsProxy: `  ${proxy} ` })).toBe(proxy + encodeURIComponent(TARGET));
    }
  });

  it("没填代理：localhost 走 /api/proxy，其余直连", () => {
    atHost("localhost");
    expect(withProxy(TARGET, { corsProxy: "  " })).toBe("/api/proxy?url=" + encodeURIComponent(TARGET));
    atHost("127.0.0.1");
    expect(withProxy(TARGET, {})).toBe(TARGET);
    atHost("feihu-lgtm.github.io");
    expect(withProxy(TARGET, undefined)).toBe(TARGET);
  });

  it("withLocalDevProxy 从不走玩家代理（ComfyUI 用）", () => {
    atHost("localhost");
    expect(withLocalDevProxy(TARGET)).toBe("/api/proxy?url=" + encodeURIComponent(TARGET));
    atHost("argonmeow.online");
    expect(withLocalDevProxy(TARGET)).toBe(TARGET);
  });

  it("apiTransport 仍导出同一个 withProxy", () => {
    expect(withProxyFromTransport).toBe(withProxy);
  });

  it.each([undefined, {}, { corsProxy: "" }, { corsProxy: "  " }])("线上网页自动补全内置代理：%j", (cfg) => {
    vi.stubEnv("VITEST", false);
    atPage("https://feihu-lgtm.github.io/qucuo/");
    expect(withProxy(TARGET, cfg)).toBe(BUILTIN + encodeURIComponent(TARGET));
  });

  it("部署默认代理供主渠道和小模型渠道共用，显式代理优先", () => {
    vi.stubEnv("VITEST", false);
    atPage("https://argonmeow.online/qucuo/");
    setDefaultCorsProxy("  https://relay.example/?url=  ");
    const cfg = { corsProxy: "", smallChannel: { provider: "zhipu", apiKey: "test", model: "glm-4.7-flash" } };
    expect(withProxy(TARGET, cfg)).toBe("https://relay.example/?url=" + encodeURIComponent(TARGET));
    expect(withProxy(TARGET, applySmallChannel(cfg, cfg))).toBe(withProxy(TARGET, cfg));
    expect(withProxy(TARGET, { corsProxy: "https://mine.example/?url=" })).toBe("https://mine.example/?url=" + encodeURIComponent(TARGET));
  });

  it.each([
    "https://argonmeow.online/api/qucuo/v1/chat/completions", "/api/qucuo/v1/chat/completions",
    "http://localhost:4000/v1", "http://127.0.0.1:4000/v1", "http://[::1]:4000/v1",
  ])("同源与本机目标总是直连：%s", (target) => {
    vi.stubEnv("VITEST", false);
    atPage("https://argonmeow.online/qucuo/");
    expect(withProxy(target, {})).toBe(target);
    expect(withProxy(target, { corsProxy: BUILTIN })).toBe(target);
    atPage("http://localhost:5171/");
    if (!target.startsWith("https:")) expect(withProxy(target, {})).toBe(target);
  });

  it("同主机不同端口或协议仍属跨源", () => {
    vi.stubEnv("VITEST", false);
    atPage("https://argonmeow.online/qucuo/");
    for (const target of ["https://argonmeow.online:8443/v1", "http://argonmeow.online/v1"]) {
      expect(withProxy(target, {})).toBe(BUILTIN + encodeURIComponent(target));
    }
  });

  it("vitest 即使模拟线上页面也默认直连", () => {
    atPage("https://argonmeow.online/qucuo/");
    expect(withProxy(TARGET, {})).toBe(TARGET);
  });

  it.each(["http://127.0.0.1:5171/", "http://[::1]:5171/", "file:///qucuo/index.html"])("本地页面不启用内置代理：%s", (page) => {
    vi.stubEnv("VITEST", false);
    atPage(page);
    expect(withProxy(TARGET, {})).toBe(TARGET);
  });

  it.each([
    { navigator: { userAgent: "Mozilla Electron/35.0" } },
    { navigator: { userAgent: "Mozilla Android; wv)" } },
    { navigator: { userAgent: "WebView" } },
    { chrome: { webview: {} } }, { webkit: { messageHandlers: {} } }, { ReactNativeWebView: {} },
  ])("Electron / WebView 不启用内置代理：%j", (extra) => {
    vi.stubEnv("VITEST", false);
    atPage("https://argonmeow.online/qucuo/", extra);
    expect(withProxy(TARGET, {})).toBe(TARGET);
    expect(withProxy(TARGET, { corsProxy: BUILTIN })).toBe(BUILTIN + encodeURIComponent(TARGET));
  });
});
