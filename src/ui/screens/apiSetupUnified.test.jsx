import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import ApiSetupStep from "./ApiSetupStep.jsx";
import SettingsPanel from "./SettingsPanel.jsx";
import { defaultConfig } from "../../infra/apiConfig.js";

vi.mock("../../copy/loadCopy.js", () => ({ loadCopy: () => "（文案桩）" }));

// 开局「接通说书人」与设置「API 配置」是同一套配置主体（ApiConfigBoard）：
// 章法选择 → 说书人 · 主模型卡 → 小模型卡；服务商下拉 DeepSeek 打头，Anthropic 不在前列。
const onboarding = (cfg) => renderToStaticMarkup(createElement(ApiSetupStep, { cfg, setCfg: () => {}, onDone: () => {}, onBack: () => {} }));
const settings = (cfg) => renderToStaticMarkup(createElement(SettingsPanel, { cfg, initialTab: "api", font: "pixel", setFont: () => {} }));
const options = (html) => [...html.matchAll(/<option value="([\w-]+)"[^>]*>/g)].map((m) => m[1]);

describe("开局与设置用同一套 API 配置", () => {
  it("两边都有章法选择、主模型卡与接在下面的小模型卡，顺序一致", () => {
    for (const html of [onboarding(defaultConfig()), settings(defaultConfig())]) {
      const order = ["先定说书的章法", "说书人 · 主模型", "小模型 · 双调用专用"].map((t) => html.indexOf(t));
      expect(order.every((i) => i >= 0)).toBe(true);
      expect(order).toEqual([...order].sort((a, b) => a - b));
      expect(html).toContain("荐用双调用");
    }
  });

  it("开局里主模型卡恒展开、没有收起按钮；设置页有", () => {
    const cfg = { ...defaultConfig(), apiKey: "sk-x" };
    expect(onboarding(cfg)).not.toContain("api-card-toggle");
    expect(onboarding(cfg)).toContain('id="api-key"');
    expect(settings(cfg)).toContain("api-card-toggle");
  });

  it("服务商下拉 DeepSeek 打头、默认选中，Anthropic 不在前列", () => {
    const html = onboarding(defaultConfig());
    const ids = options(html).filter((id) => !id.startsWith("gemini") && !id.includes("."));
    expect(ids[0]).toBe("deepseek");
    expect(ids.indexOf("anthropic")).toBeGreaterThan(8);
    expect(html).toMatch(/<option value="deepseek" selected="">/);
  });
});
