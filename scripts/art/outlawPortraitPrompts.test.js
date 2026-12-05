import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { OUTLAW_DOC_PATH, buildOutlawDoc, outlawSheets, renderOutlawSheet } from "./outlawPortraitPrompts.mjs";
import { OUTLAW_LOOKS, outlawLooksOf } from "../../src/domain/data/livingWorld/outlawLooks.js";
import { OUTLAW_GROUPS } from "../../src/domain/data/livingWorld/outlawGroups.js";
import { R0X_EXTRACTED_TEMPLATES } from "./r0xBaseline.mjs";

const CJK = /[\u4e00-\u9fff]/;

describe("暗流恶徒立绘提示词", () => {
  it("54 个预设，id 唯一，十二路每路四到五个，外貌钩子不超过 25 字", () => {
    expect(OUTLAW_LOOKS).toHaveLength(54);
    expect(new Set(OUTLAW_LOOKS.map((l) => l.id)).size).toBe(54);
    for (const g of OUTLAW_GROUPS) {
      const n = outlawLooksOf(g.id).length;
      expect(n >= 4 && n <= 5, g.id).toBe(true);
    }
    for (const l of OUTLAW_LOOKS) expect(l.look.length).toBeLessThanOrEqual(25);
  });
  it("骚胚子全男；单格英文性别标注与预设一致", () => {
    for (const l of outlawLooksOf("saopeizi")) expect(l.gender).toBe("男");
    for (const l of OUTLAW_LOOKS) expect(l.en).toContain(l.gender === "女" ? "WOMAN" : "MAN");
  });
  it("六张 3×3，原样以锁定的 R0x wave2 模板开头，提示词不含中文", () => {
    const sheets = outlawSheets();
    expect(sheets).toHaveLength(6);
    const T = R0X_EXTRACTED_TEMPLATES.wave2_plan_npc_9grid;
    for (const cells of sheets) {
      expect(cells).toHaveLength(9);
      const p = renderOutlawSheet(cells);
      expect(p.startsWith([T.style, T.format].join(T.separator))).toBe(true);
      expect(p).toContain(T.backgroundAndAvoid);
      expect(p).toContain("Cell 9 (bottom row, right): ");
      expect(CJK.test(p)).toBe(false);
    }
  });
  it("文档与生成器同步", () => {
    expect(readFileSync(OUTLAW_DOC_PATH, "utf8")).toBe(buildOutlawDoc());
  });
});
