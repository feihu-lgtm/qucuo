import { afterEach, describe, expect, it, vi } from "vitest";
import {
  isLocalDevHost, isLoopbackHost, isPrivateLanHost, localTargetOf, setDefaultCorsProxy, targetAddressSpaceFor,
  withLocalDevProxy, withProxy,
} from "./proxyUrl.js";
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
  it("只把 localhost 当本地开发；127.0.0.1 / ::1 页刻意直连（e2e 夹具依赖直连）", () => {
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
  ])("线上页：同源与本机目标总是直连：%s", (target) => {
    vi.stubEnv("VITEST", false);
    atPage("https://argonmeow.online/qucuo/");
    expect(withProxy(target, {})).toBe(target);
    expect(withProxy(target, { corsProxy: BUILTIN })).toBe(target);
  });

  it.each([
    "http://192.168.1.5:11434/v1", "http://10.0.0.2:1234/v1", "http://172.20.0.3/v1",
    "http://nas.local:11434/v1", "http://127.8.0.1:3425/v1", "http://[fd12:3456::1]:8080/v1",
  ])("线上页：局域网与整个回环段直连，不交给连不到玩家电脑的托管代理：%s", (target) => {
    vi.stubEnv("VITEST", false);
    atPage("https://argonmeow.online/qucuo/");
    expect(withProxy(target, {})).toBe(target);
    expect(withProxy(target, { corsProxy: BUILTIN })).toBe(target);
  });

  it("172.32 起不是私有段，照常走代理", () => {
    vi.stubEnv("VITEST", false);
    atPage("https://argonmeow.online/qucuo/");
    expect(withProxy("http://172.32.0.1/v1", {})).toBe(BUILTIN + encodeURIComponent("http://172.32.0.1/v1"));
  });

  it("本地运行（localhost 页）：本机与局域网目标交给同源 /api/proxy，同源相对地址仍直连", () => {
    vi.stubEnv("VITEST", false);
    atPage("http://localhost:5171/");
    for (const target of ["http://localhost:4000/v1", "http://127.0.0.1:47831/v1", "http://[::1]:4000/v1", "http://192.168.1.5:11434/v1"]) {
      expect(withProxy(target, {})).toBe("/api/proxy?url=" + encodeURIComponent(target));
    }
    expect(withProxy("/api/qucuo/v1/chat/completions", {})).toBe("/api/qucuo/v1/chat/completions");
  });

  it("127.0.0.1 页（e2e 夹具、采样）对本机目标仍直连", () => {
    vi.stubEnv("VITEST", false);
    atPage("http://127.0.0.1:5171/");
    expect(withProxy("http://127.0.0.1:5411/v1/chat/completions", {})).toBe("http://127.0.0.1:5411/v1/chat/completions");
  });

  it("回环与局域网判定", () => {
    for (const host of ["localhost", "a.localhost", "127.0.0.1", "127.9.9.9", "::1", "[::1]"]) expect(isLoopbackHost(host)).toBe(true);
    for (const host of ["128.0.0.1", "localhost.example.com", "example.com"]) expect(isLoopbackHost(host)).toBe(false);
    for (const host of ["10.1.2.3", "192.168.0.1", "172.16.0.1", "172.31.255.255", "169.254.1.1", "nas.local", "[fd00::1]", "fe80::1"]) {
      expect(isPrivateLanHost(host)).toBe(true);
    }
    for (const host of ["172.15.0.1", "172.32.0.1", "192.169.0.1", "8.8.8.8", "api.deepseek.com"]) expect(isPrivateLanHost(host)).toBe(false);
  });

  it("localTargetOf 认出经 /api/proxy 或 CORS 代理改写前的原目标", () => {
    atPage("http://localhost:5171/");
    expect(localTargetOf("http://127.0.0.1:47831/v1/models")).toBe("loopback");
    expect(localTargetOf("http://192.168.1.5:11434/v1/models")).toBe("local");
    expect(localTargetOf("/api/proxy?url=" + encodeURIComponent("http://127.0.0.1:3425/v1/models"))).toBe("loopback");
    expect(localTargetOf(BUILTIN + encodeURIComponent("http://10.0.0.8/v1"))).toBe("local");
    expect(localTargetOf(TARGET)).toBe("");
    expect(localTargetOf(undefined)).toBe("");
  });

  it("目标地址空间：只在线上页发往本机或局域网时声明", () => {
    vi.stubEnv("VITEST", false);
    atPage("https://argonmeow.online/qucuo/");
    expect(targetAddressSpaceFor("http://127.0.0.1:47831/v1/models")).toBe("loopback");
    expect(targetAddressSpaceFor("http://192.168.1.5:11434/v1/models")).toBe("local");
    expect(targetAddressSpaceFor(TARGET)).toBe("");
    expect(targetAddressSpaceFor(BUILTIN + encodeURIComponent(TARGET))).toBe("");
    atPage("http://localhost:5171/");
    expect(targetAddressSpaceFor("http://127.0.0.1:47831/v1/models")).toBe("");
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
