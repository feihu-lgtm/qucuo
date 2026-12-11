import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it } from "vitest";
import SettingsPanel from "./SettingsPanel.jsx";
import { THEME_VARS } from "../../utils/theme.js";
import { resetPromptOverrides, setPromptOverride } from "../../domain/rules/prompt/registry.js";

afterEach(() => {
  resetPromptOverrides();
});

const render = (cfg, initialTab, props = {}) => renderToStaticMarkup(createElement(SettingsPanel, {
  cfg, initialTab, font: "pixel", setFont: () => {}, ...props,
}));

describe("SettingsPanel home cards", () => {
  it.each([{}, { apiKey: "" }, { apiKey: "test-placeholder" }])("设置首页不再有立绘管理入口：%s", (cfg) => {
    const html = render(cfg);
    expect(html).not.toContain("立绘管理");
    expect(html).toContain("API 配置");
  });
});

describe("SettingsPanel provider models", () => {
  it("displays only the active provider's saved model", () => {
    const cfg = { model: "openai-model", vertexModel: "google/vertex-model" };
    expect(render({ ...cfg, apiType: "vertex" }, "api")).toContain('value="google/vertex-model"');
    expect(render({ ...cfg, apiType: "openai" }, "api")).toContain('value="openai-model"');
    const vertexHtml = render({ apiType: "vertex", model: cfg.model }, "api");
    expect(vertexHtml).toContain('value="google/gemini-3.8-flash" selected=""');
    expect(vertexHtml).toContain('placeholder="google/gemini-3.8-flash"');
    expect(vertexHtml).toContain("每个浏览器只保存一份 ADC，导入新文件会替换旧的");
  });

  it("offers Vertex presets in order and labels Hydrogen quota requirements", () => {
    const html = render({ apiType: "vertex" }, "api");
    const options = html.match(/<select id="vertex-model-preset"[^>]*>(.*?)<\/select>/)?.[1] ?? "";
    expect([...options.matchAll(/<option value="([^"]+)"[^>]*>([^<]+)<\/option>/g)].map(([, id]) => id)).toEqual([
      "google/gemini-3.8-flash", "google/gemini-3.7-flash", "google/gemini-3.6-flash",
      "google/gemini-3.5-flash", "google/gemini-3-flash-preview", "google/gemini-3.1-pro-preview",
      "google/gemini-3.5-flash-lite", "google/gemini-3.1-flash-lite", "google/gemini-2.5-flash",
      "google/gemini-2.5-pro", "google/gemini-4-argon", "google/gemini-4-hydrogen", "google/gemini-4-carbon",
    ]);
    for (const id of ["google/gemini-4-argon", "google/gemini-4-hydrogen", "google/gemini-4-carbon"]) {
      expect(options).toContain(`>${id}（需开通 Gemini 4 额度）</option>`);
    }
    expect(options).toContain(">google/gemini-2.5-pro</option>");
    expect(render({ apiType: "openai" }, "api")).not.toContain('id="vertex-model-preset"');
  });

  it("单调用 / 双调用常驻最前；密钥已配时主模型卡收成摘要，进阶各组收起并标「开发中」", () => {
    const html = render({ provider: "deepseek", apiType: "openai", apiKey: "test-key", model: "deepseek-chat" }, "api");
    expect(html.indexOf("先定说书的章法")).toBeLessThan(html.indexOf("说书人 · 主模型"));
    expect(html).toContain("已配好 · deepseek-chat");
    expect(html).toMatch(/<div class="call-mode-reveal-inner api-card-body" inert="">/);
    expect(html).not.toContain('id="api-temperature"');
    for (const title of ["篇幅与超时", "生成参数", "配置管理"]) expect(html).toContain(title);
    expect(html.match(/api-settings-group-badge">开发中</g)?.length).toBeGreaterThanOrEqual(4);
    expect(html).toContain("以下诸项尚在打磨");
    expect(html).toContain("荐用双调用");
  });

  it("密钥还没填时主模型卡默认展开，核心字段可见", () => {
    const html = render({ provider: "deepseek", apiType: "openai", apiKey: "", model: "deepseek-chat" }, "api");
    expect(html).toContain("尚未配置");
    expect(html).toContain('id="api-provider"');
    expect(html).toContain('id="api-key"');
    expect(html).toContain('id="api-model"');
    expect(html).toMatch(/<div class="call-mode-reveal-inner api-card-body">/);
    expect(html).not.toContain('id="api-cors-proxy"');
    expect(html).not.toContain('id="api-temperature"');
  });

  it("选了双调用：小模型卡接在主模型卡下面并展开；单调用时它收着", () => {
    const dual = render({ provider: "deepseek", apiType: "openai", apiKey: "k", model: "deepseek-chat", extractionEnabled: true }, "api");
    expect(dual.indexOf("说书人 · 主模型")).toBeLessThan(dual.indexOf("小模型 · 双调用专用"));
    expect(dual).toMatch(/class="call-mode-reveal api-card-link" data-open=""/);
    expect(dual).toContain("未另配 · 由主模型兼任");
    const single = render({ provider: "deepseek", apiType: "openai", apiKey: "k", model: "deepseek-chat" }, "api");
    expect(single).toMatch(/class="call-mode-reveal api-card-link" aria-hidden="true"/);
  });

  it.each(["anthropic", "zhipu", "custom"])("主配置和小模型配置不渲染 CORS 选项：%s", (provider) => {
    const proxy = "https://argonmeow.online/cors-proxy/?url=";
    const html = render({ provider, corsProxy: proxy, smallChannel: { provider: "zhipu", corsProxy: proxy } }, "api");
    expect(html).not.toContain('id="api-cors-proxy"');
    expect(html).not.toContain('id="small-channel-proxy"');
    expect(html).not.toMatch(/CORS|your-proxy|cors-proxy/);
  });
});

describe("SettingsPanel font preference", () => {
  it("offers Fusion Pixel and Songti choices with the default selected", () => {
    const html = render({ apiKey: "test-placeholder" }, "other");
    expect(html).toContain("缝合像素");
    expect(html).toContain("宋体");
    expect(html).toContain('aria-pressed="true"');
  });
});

describe("SettingsPanel unified prompt control center", () => {
  it("renders unified control tab with all call groups, 6 block dimensions, and review rules", () => {
    const html = render({ apiKey: "test-placeholder", narratorLorebook: "旁白专属秘闻" }, "preset");
    expect(html).toContain("统一总控台");
    expect(html).toContain("主回合行动");
    expect(html).toContain("旁白私聊");
    expect(html).toContain("同步抽取与识别");
    expect(html).toContain("异步后台任务");
    expect(html).toContain("审阅与校验规则");
    expect(html).toContain("当前局势（此地情况/武力值/装备/武学/行囊）");
    const reunionRow = html.split("久别重逢上下文")[1]?.split("</div>")[0] || "";
    expect(reunionRow).toContain("绿灯");
    expect(reunionRow).toContain("关闭");
    expect(reunionRow).not.toContain("蓝灯");
  });

  it("NarratorTab edits cfg.narratorLorebook only and ignores any legacy narrator_lore override text", () => {
    setPromptOverride("narrator_lore", { text: "旧控制台写入的秘密" });
    const html = render({ apiKey: "test-placeholder", narratorLorebook: "设置页里的世界书" }, "narrator");
    expect(html).toContain("设置页里的世界书");
    expect(html).not.toContain("旧控制台写入的秘密");
  });
});

describe("SettingsPanel 遮罩", () => {
  it("整屏遮住游戏界面：根节点挂 CG 类，背景是夜色压暗层叠在首页 CG 上", async () => {
    const { settingsBackdropStyle } = await import("./SettingsPanel.jsx");
    const html = render({});
    expect(html).toContain("settings-root--cg");
    expect(html).toMatch(/background-image:linear-gradient\(var\(--settings-dim\), var\(--settings-dim\)\), url\(/);
    expect(settingsBackdropStyle("yuwei").backgroundImage).toContain("start-rig-yuwei/yuwei-fallback.png");
    const { readFileSync } = await import("node:fs");
    const css = readFileSync(new URL("./screens.css", import.meta.url), "utf-8");
    expect(css).toMatch(/\.ui-modal-root\.settings-root--cg \{[^}]*background-color: var\(--bg\);[^}]*background-size: cover;/);
    expect(readFileSync(new URL("../tokens.css", import.meta.url), "utf-8")).toMatch(/--settings-dim:/);
  });
});
