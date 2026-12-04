// ratchet:tighten 纯函数单测（协调者修令5）：降值回写、超支拒写、子串键名不误改。
import { describe, expect, it } from "vitest";
import { parseCaps, rewriteCaps } from "./ratchetTighten.mjs";

const SAMPLE = `export const KNOWN_UI_STRUCTURE_CAP = {
  overlayFiles: 3,
  inlineStyles: 100,
  myinlineStyles: 50,
  rulesImporters: 73,
};
`;

describe("ratchetTighten 纯函数", () => {
  it("parseCaps 解析键值", () => {
    const caps = parseCaps(SAMPLE);
    expect(caps).toMatchObject({ overlayFiles: 3, inlineStyles: 100, rulesImporters: 73 });
  });

  it("降值回写：actual 低于 cap 收紧为 actual", () => {
    const caps = parseCaps(SAMPLE);
    const { source, changes } = rewriteCaps(SAMPLE, caps, { inlineStyles: 80, overlayFiles: 3 });
    expect(changes).toEqual(["inlineStyles: 100 → 80"]);
    expect(source).toContain("inlineStyles: 80");
    expect(source).toContain("overlayFiles: 3");
  });

  it("超支键（actual 高于 cap）不写入", () => {
    const caps = parseCaps(SAMPLE);
    const { changes } = rewriteCaps(SAMPLE, caps, { inlineStyles: 120 });
    expect(changes).toEqual([]);
  });

  it("键名为另一键子串时不误改（\\b 边界）", () => {
    const caps = parseCaps(SAMPLE);
    const { source, changes } = rewriteCaps(SAMPLE, caps, { inlineStyles: 80 });
    expect(changes).toEqual(["inlineStyles: 100 → 80"]);
    // myinlineStyles 的值 50 不得被写成 80
    expect(source).toContain("myinlineStyles: 50");
  });
});
