import { afterEach, describe, expect, it, vi } from "vitest";
import { isLocalDevHost, withLocalDevProxy, withProxy } from "./proxyUrl.js";
import { withProxy as withProxyFromTransport } from "./apiTransport.js";

// 全仓唯一的请求地址改写：玩家代理 > 本地开发 /api/proxy > 直连。

afterEach(() => vi.unstubAllGlobals());

const TARGET = "https://open.bigmodel.cn/api/paas/v4/chat/completions?a=1&b=2";
const atHost = (hostname) => vi.stubGlobal("window", { location: { hostname } });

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
});
