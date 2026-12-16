import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import ApiSetupStep from "./ApiSetupStep.jsx";
import SettingsPanel from "./SettingsPanel.jsx";
import { defaultConfig } from "../../infra/apiConfig.js";

vi.mock("../../copy/loadCopy.js", () => ({ loadCopy: () => "（文案桩）" }));

// 开局「接通说书人」与设置「说书人与判官」是同一套四步配置主体（ApiConfigBoard）：
// 一 章法 → 二 钥匙匣 → 三 调用分派 → 四 方案。开局从第一步开始、图解铺开；设置页直接到钥匙匣。
const onboarding = (cfg) => renderToStaticMarkup(createElement(ApiSetupStep, { cfg, setCfg: () => {}, onDone: () => {}, onBack: () => {} }));
const settings = (cfg) => renderToStaticMarkup(createElement(SettingsPanel, { cfg, initialTab: "api", font: "pixel", setFont: () => {} }));
const options = (html) => [...html.matchAll(/<option value="([\w-]+)"[^>]*>/g)].map((m) => m[1]);
const stepLabels = (html) => [...html.matchAll(/<span class="api-stepper-label">([^<]+)<\/span>/g)].map((m) => m[1]);

describe("开局与设置用同一套四步 API 配置", () => {
  it("两边是同一条四步，顺序一致", () => {
    for (const html of [onboarding(defaultConfig()), settings(defaultConfig())]) {
      expect(stepLabels(html)).toEqual(["章法", "钥匙匣", "调用分派", "方案"]);
      expect(html).toContain("看图解");
    }
  });

  it("开局停在第一步：图解铺开在章法上面；设置页停在钥匙匣；开局没填密钥时也停在钥匙匣并写明缘由", () => {
    const empty = onboarding(defaultConfig());
    expect(empty).toContain('id="api-key"');
    expect(empty).toContain("主钥匙还没填 API Key");
    const first = onboarding({ ...defaultConfig(), apiKey: "sk-x" });
    expect(first).toContain("一回合里，模型被叫了几次");
    expect(first.indexOf("一回合里，模型被叫了几次")).toBeLessThan(first.indexOf("荐用双调用"));
    expect(first).not.toContain('id="api-key"');
    const set = settings({ ...defaultConfig(), apiKey: "sk-x" });
    expect(set).toContain("主钥匙 · 说书人");
    expect(set).toContain("小钥匙 · 判官");
    expect(set).toContain("api-card-toggle");
    expect(set).not.toContain("一回合里，模型被叫了几次");
  });

  it("服务商下拉自定义（OpenAI 兼容）打头、默认选中，OpenAI 写明是官方 ChatGPT", () => {
    const html = settings(defaultConfig());
    const ids = options(html).filter((id) => !id.startsWith("gemini") && !id.includes("."));
    expect(ids[0]).toBe("custom");
    expect(ids[1]).toBe("deepseek");
    expect(html).toMatch(/<option value="custom" selected="">/);
    expect(html).toContain("OpenAI 官方（ChatGPT）");
    expect(html).toContain("PG、中转站选这个");
  });
});
