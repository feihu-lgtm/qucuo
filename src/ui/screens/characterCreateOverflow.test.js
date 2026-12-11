// 创角外层（含 API 步骤）在桌面基础规则里就必须可纵向滚动、卡片安全居中。
// 回归点：浏览器放大或字号调大后，卡片高于视口但视口仍高于 700px，mobile.css 的兜底段不命中，
// 旧规则 align-items:center + overflow:hidden 会把「初入江湖」标题和「踏入曲措乡」按钮上下同时裁掉且滚不动。
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const HERE = dirname(fileURLToPath(import.meta.url));
const CSS = readFileSync(join(HERE, "screens.css"), "utf-8");
const block = (selector) => {
  const re = new RegExp(`^${selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\s*\\{([^}]*)\\}`, "m");
  const m = CSS.match(re);
  expect(m, `${selector} 规则缺失`).toBeTruthy();
  return m[1];
};

describe("创角卡片超出视口时可滚动", () => {
  it("外层不裁切、可纵向滚动、从顶边起排", () => {
    const root = block(".character-create-root");
    expect(root).not.toMatch(/(^|[;\s])overflow:\s*hidden/);
    expect(root).toMatch(/overflow-y:\s*auto/);
    expect(root).toMatch(/align-items:\s*flex-start/);
  });
  it("卡片用 margin-block:auto 安全居中且不被压缩", () => {
    const card = block(".character-create-card");
    expect(card).toMatch(/margin-block:\s*auto/);
    expect(card).toMatch(/flex:\s*0 0 auto/);
  });
});
