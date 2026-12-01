import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { BATCHES, BUILDING_FORMAT, KINDS, PLACE_FORMAT, STYLE_ANCHOR, anchorFor, renderPrompt } from "./artPrompts.mjs";
import { DOC_PATH, buildDoc } from "./buildArtPrompts.mjs";
import {
  LOCKED_R0X_BASELINE_JSON_SHA256,
  LOCKED_R0X_REFERENCE_SHA256,
  LOCKED_R0X_TEMPLATE_HASHES,
  R0X_BASELINE_PATH,
  R0X_EXTRACTED_TEMPLATES,
  R0X_HISTORICAL_ORIGINALS,
  R0X_REFERENCE_IMAGE,
  computeTemplateHash,
  renderR0xFromTemplate,
  sha256Text,
} from "./r0xBaseline.mjs";
import { BUILDING_TYPE, getBuildingsForLocation } from "../../src/domain/data/buildings/qucuoBuildings.js";
import { HOMESTEAD_FEATURES } from "../../src/domain/rules/map/homestead.js";
import { QUCUO_MAP } from "../../src/domain/data/map/qucuoMap.js";

// 个别建筑专图按建筑 id 出图（BUILDING_ID_ART），与类型图分开核对。
const BUILDING_IDS = new Set(Object.keys(QUCUO_MAP).flatMap((loc) => getBuildingsForLocation(loc).map((b) => b.id)));

const CJK = /[\u3400-\u9fff]/;
const HEX64 = /^[0-9a-f]{64}$/;
const SECRET_PATTERN = /(?:sk-[A-Za-z0-9_-]{12,}|AIza[A-Za-z0-9_-]{12,}|ghp_[A-Za-z0-9]{12,}|Bearer\s+[A-Za-z0-9._-]{12,})/;

describe("non-character art prompt templates (map / place / building / item)", () => {
  const keysOf = (kind, { planned } = {}) => new Set(
    BATCHES.filter((b) => b.kind === kind && (planned === undefined || !!b.planned === planned))
      .flatMap((b) => b.cells.flatMap((cell) => cell.keys)),
  );

  it("非人物批次只包含 map/place/building/item，不含任何 npc 人物生图批次", () => {
    expect(Object.keys(KINDS).sort()).toEqual(["building", "item", "map", "place"]);
    expect(BATCHES.filter((b) => b.kind === "npc")).toEqual([]);
    expect(() => anchorFor("npc")).toThrow(/Unsupported art kind/);
  });

  it("每个批次的格数等于该类素材的网格数", () => {
    for (const batch of BATCHES) {
      const [cols, rows] = KINDS[batch.kind].grid;
      expect(batch.cells.length, batch.id).toBe(cols * rows);
    }
  });

  it("批次编号不重复，切出来的文件名不重复", () => {
    const ids = BATCHES.map((b) => b.id);
    expect(new Set(ids).size).toBe(ids.length);
    const keys = BATCHES.flatMap((b) => b.cells.flatMap((cell) => cell.keys.map((key) => `${b.kind}/${key}`)));
    expect(new Set(keys).size).toBe(keys.length);
  });

  it("交给 GPT 的提示词里没有汉字，免得被画进图里", () => {
    for (const batch of BATCHES) {
      const prompt = renderPrompt(batch, { withReference: true });
      expect(CJK.test(prompt), batch.id).toBe(false);
    }
  });

  it("每条非人物提示词都以夜色锚开头，并带版式与禁项", () => {
    for (const batch of BATCHES) {
      const prompt = renderPrompt(batch);
      expect(prompt.startsWith(anchorFor(batch.kind)), batch.id).toBe(true);
      expect(prompt.startsWith(STYLE_ANCHOR), batch.id).toBe(true);
      expect(prompt).toContain("QUCUO INK-NIGHT v1");
      expect(prompt).toContain("[FORMAT]");
      expect(prompt).toContain("[SUBJECTS]");
      expect(prompt).toContain("[AVOID]");
    }
  });

  it("建筑图键名与游戏里的建筑类型、家园设施 id 一一对上，不多不少", () => {
    const keys = BATCHES.filter((b) => b.kind === "building" && !b.planned).flatMap((b) => b.cells.flatMap((cell) => cell.keys));
    const homeIds = new Set(Object.values(HOMESTEAD_FEATURES).flatMap((home) => home.features.map((f) => f.id)));
    const expected = [...new Set(Object.values(BUILDING_TYPE)), ...[...homeIds].map((id) => `home-${id}`)].sort();
    const typeAndHomeKeys = keys.filter((key) => !BUILDING_IDS.has(key));
    expect([...typeAndHomeKeys].sort()).toEqual(expected);
  });

  it("建筑专图键名都是游戏里真实存在的建筑 id", () => {
    const keys = BATCHES.filter((b) => b.kind === "building" && !b.planned).flatMap((b) => b.cells.flatMap((cell) => cell.keys));
    const typeOrHome = new Set([...Object.values(BUILDING_TYPE)]);
    const dedicated = keys.filter((key) => !typeOrHome.has(key) && !key.startsWith("home-"));
    for (const key of dedicated) expect(BUILDING_IDS.has(key), key).toBe(true);
  });

  it("地点、建筑批次照 L01 规格：地点用远景横幅版式，建筑用四格夜景版式与无字禁项", () => {
    const placeHead = PLACE_FORMAT.slice(0, PLACE_FORMAT.indexOf(","));
    for (const batch of BATCHES.filter((b) => b.kind === "place")) expect(batch.format.startsWith(placeHead), batch.id).toBe(true);
    for (const batch of BATCHES.filter((b) => b.kind === "building")) {
      expect(batch.format, batch.id).toBe(BUILDING_FORMAT);
      expect(batch.avoid.startsWith("[AVOID] no signboards with readable characters, no text, no seal stamps"), batch.id).toBe(true);
    }
  });

  it("每个外层据点都有 L01 规格地点提示词", () => {
    const placeKeys = keysOf("place");
    expect(Object.keys(QUCUO_MAP).filter((name) => !placeKeys.has(name))).toEqual([]);
  });

  it("设计稿先备图（非人物建筑）：键名不与现有建筑素材撞名", () => {
    const plannedBuildings = BATCHES.filter((b) => b.planned && b.kind === "building");
    expect(plannedBuildings.length).toBeGreaterThan(0);
    const live = keysOf("building", { planned: false });
    for (const key of keysOf("building", { planned: true })) expect(live.has(key), key).toBe(false);
  });

  it("仓库里的提示词全集与数据源一致（改了数据要重新生成）", () => {
    expect(readFileSync(DOC_PATH, "utf8")).toBe(buildDoc());
  });
});

describe("character portrait R0x locked historical baseline & PORTRAIT v2 removal", () => {
  it("已彻底清除 PORTRAIT v2、PORTRAIT_ANCHOR 与重写/新增人物提示词章节", () => {
    const artPromptsSrc = readFileSync("scripts/art/artPrompts.mjs", "utf8");
    const buildSrc = readFileSync("scripts/art/buildArtPrompts.mjs", "utf8");
    const docSrc = readFileSync(DOC_PATH, "utf8");

    expect(artPromptsSrc).not.toContain("QUCUO PORTRAIT v2");
    expect(artPromptsSrc).not.toContain("PORTRAIT_ANCHOR");
    expect(artPromptsSrc).not.toContain("PORTRAIT_FORMAT");
    expect(artPromptsSrc).not.toContain("BEAST_FORMAT");
    expect(artPromptsSrc).not.toContain("PORTRAIT_AVOID");

    expect(buildSrc).not.toContain("QUCUO PORTRAIT v2");
    expect(buildSrc).not.toContain("PORTRAIT_ANCHOR");

    expect(docSrc).not.toContain("QUCUO PORTRAIT v2");
    expect(docSrc).not.toContain("PORTRAIT_ANCHOR");
    expect(docSrc).not.toMatch(/^### R\d+\b/m);
  });

  it("锁定的 r0xBaseline.json 文本与参考图 SHA-256 完整未篡改", () => {
    const raw = readFileSync(R0X_BASELINE_PATH, "utf8");
    expect(sha256Text(raw)).toBe(LOCKED_R0X_BASELINE_JSON_SHA256);
    expect(R0X_REFERENCE_IMAGE.sha256).toBe(LOCKED_R0X_REFERENCE_SHA256);
    expect(SECRET_PATTERN.test(raw)).toBe(false);
  });

  it("抽出的 6 组历史公共模板与锁定哈希一致，且不含 PORTRAIT v2 或夜色锚", () => {
    const variantNames = Object.keys(LOCKED_R0X_TEMPLATE_HASHES);
    expect(Object.keys(R0X_EXTRACTED_TEMPLATES).sort()).toEqual([...variantNames].sort());

    for (const name of variantNames) {
      const tpl = R0X_EXTRACTED_TEMPLATES[name];
      const recomputed = computeTemplateHash(name);
      expect(recomputed, `${name} recomputed != stored`).toBe(tpl.templateSha256);
      expect(recomputed, `${name} recomputed != locked`).toBe(LOCKED_R0X_TEMPLATE_HASHES[name]);
      const serialized = JSON.stringify(tpl);
      expect(serialized).not.toContain("QUCUO PORTRAIT v2");
      expect(serialized).not.toContain("QUCUO INK-NIGHT v1");
    }
  });

  it("历史原文台账覆盖全部 R01–R19 及同源补修批次，每条完整性、参考图和文本哈希都可复核", () => {
    expect(R0X_HISTORICAL_ORIGINALS.length).toBe(39);
    const byId = new Map(R0X_HISTORICAL_ORIGINALS.map((r) => [r.id, r]));
    for (let i = 1; i <= 19; i += 1) {
      const id = `R${String(i).padStart(2, "0")}`;
      expect(byId.has(id), `Missing historical record ${id}`).toBe(true);
    }
    for (const extra of ["R02-cell9-repair", "元朵朵", "R06-fix", "C01", "targeted-nine-repairs"]) {
      expect(byId.has(extra), `Missing historical record ${extra}`).toBe(true);
    }

    for (const rec of R0X_HISTORICAL_ORIGINALS) {
      expect(rec.completeness, rec.id).toBe("complete");
      expect(HEX64.test(rec.outputSha256), rec.id).toBe(true);
      expect(rec.refSha256, rec.id).toBe(LOCKED_R0X_REFERENCE_SHA256);
      expect(sha256Text(rec.prompt), rec.id).toBe(rec.promptSha256);
      expect(rec.prompt).not.toContain("QUCUO PORTRAIT v2");
      expect(rec.prompt).not.toContain("QUCUO INK-NIGHT v1");
      if (/^R(0[1-9]|10)$/.test(rec.id)) {
        expect(rec.prompt.startsWith("[REFERENCE ROLE] The attached board contains original Reverse: 1999 character art."), rec.id).toBe(true);
      } else if (rec.id === "R14") {
        expect(rec.prompt.startsWith("[REFERENCE ROLE] The attached original Reverse: 1999 art is reference for rendering only:"), rec.id).toBe(true);
      } else if (rec.wave.startsWith("wave2_")) {
        expect(rec.prompt.startsWith("2D hand-painted anime game illustration after the supplied original Reverse: 1999 board:"), rec.id).toBe(true);
      }
    }

    const r01Keys = byId.get("R01").cells.flatMap((c) => c.keys);
    expect(r01Keys).toEqual(["周铭章", "泽仁", "才旦", "老孙", "鱼定大娘", "梅朵", "桑杰朵杰", "管家·陆福生", "格桑顿珠"]);
  });

  it("renderR0xFromTemplate 仅按锁定 Wave 1 基线拼接九宫格人物提示词", () => {
    const cells = Array.from({ length: 9 }, (_, i) => `original wuxia character ${i + 1}`);
    const rendered = renderR0xFromTemplate(cells);
    expect(rendered.startsWith("[REFERENCE ROLE] The attached board contains original Reverse: 1999 character art.")).toBe(true);
    expect(rendered).toContain("Cell 1 (top row, left): original wuxia character 1");
    expect(rendered).toContain("Cell 9 (bottom row, right): original wuxia character 9");
    expect(rendered).not.toContain("QUCUO PORTRAIT v2");
    expect(() => renderR0xFromTemplate(cells, { variant: "unknown" })).toThrow();
  });
});
