import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
export const R0X_BASELINE_PATH = "scripts/art/r0xBaseline.json";

const RAW = readFileSync(join(HERE, "r0xBaseline.json"), "utf8");
export const R0X_BASELINE = Object.freeze(JSON.parse(RAW));

export const R0X_REFERENCE_IMAGE = Object.freeze({ ...R0X_BASELINE.referenceImage });
export const R0X_CODEX_WRAPPER = Object.freeze({ ...R0X_BASELINE.codexWrapper });
export const R0X_EXTRACTED_TEMPLATES = Object.freeze({ ...R0X_BASELINE.extractedCommonTemplates.variants });
export const R0X_HISTORICAL_ORIGINALS = Object.freeze([...R0X_BASELINE.historicalOriginals]);

// 锁定基线 SHA-256（来自 Phase A 历史取证，防止后续误改或用 PORTRAIT v2 绕开唯一基线）。
export const LOCKED_R0X_REFERENCE_SHA256 = "0c3ac91d82429931836b06e998082c8542480262dd42d74a1ce2b1c9e1c05e30";
export const LOCKED_R0X_BASELINE_JSON_SHA256 = "47726cc8c03a5593a57bc70986a97022100d20e6206dd56bdf2b7f5d8f5a83be";
export const LOCKED_R0X_TEMPLATE_HASHES = Object.freeze({
  wave1_r01_9grid: "5d035e96a6e10bfe59a722ec4700da1485dd22a8c990a60e9e2e28064c3c168e",
  wave1_r02_to_r10_9grid: "16ddb8c482a36563364350968d381a9d667cb693ee4d8c44033f9c96fffb5f0a",
  wave1_r14_beast: "9b457742d1aac84204a508a594be766edc58b389c66510ae780b642b74d31a3f",
  wave1_single_portrait: "5bef444d159ad0286dcbbd5595f9fc47ebd861df5cc1ae2d497cb4cdf0e180c8",
  wave2_plan_npc_9grid: "52f4fca5f75006f468aacbc562afa12c8818cbcc87415f6649643fb7a2f0d4e3",
  wave2_targeted_repair_9grid: "0b75aa4199c77a24ff2f1c89a44e85d4d2910149cc2a2b2fccb6f4e7309fa8ad",
});

const ROW_NAMES = ["top", "middle", "bottom"];
const COL_NAMES = ["left", "center", "right"];

/** Compute lowercase hex SHA-256 of UTF-8 text. */
export function sha256Text(text) {
  return createHash("sha256").update(text, "utf8").digest("hex");
}

/** Recompute the template hash from a variant's raw sections (not trusting stored hash). */
export function computeTemplateHash(variantName) {
  const v = R0X_EXTRACTED_TEMPLATES[variantName];
  if (!v) throw new Error(`Unknown R0x template variant: ${variantName}`);
  if (variantName === "wave1_r01_9grid") {
    return sha256Text([v.referenceRole, v.style, v.format].join("\n\n"));
  }
  if (variantName === "wave1_r02_to_r10_9grid" || variantName === "wave1_r14_beast") {
    return sha256Text([v.referenceRole, v.style, v.format, v.flavor].join("\n\n"));
  }
  if (variantName === "wave1_single_portrait") {
    const r02 = v.variants["R02-cell9-repair"];
    const duo = v.variants["元朵朵"];
    return sha256Text([r02.referenceRole, v.style, r02.format, duo.referenceRole, duo.format].join("\n\n"));
  }
  if (variantName === "wave2_plan_npc_9grid") {
    return sha256Text([v.style, v.format, v.backgroundAndAvoid].join("\n\n"));
  }
  if (variantName === "wave2_targeted_repair_9grid") {
    return sha256Text(v.stylePrefix + v.spec);
  }
  throw new Error(`Unsupported R0x template variant: ${variantName}`);
}

/**
 * Render a 9-cell character prompt strictly from the locked Wave 1 R0x historical template.
 * Defaults to `wave1_r02_to_r10_9grid` (identical [REFERENCE ROLE]/[STYLE]/[FORMAT] as R01 + [flavor]).
 */
export function renderR0xFromTemplate(cells, { variant = "wave1_r02_to_r10_9grid" } = {}) {
  if (!Array.isArray(cells) || cells.length !== 9) {
    throw new Error(`Expected 9 cells for R0x 3x3 sheet, got ${cells?.length}`);
  }
  const tpl = R0X_EXTRACTED_TEMPLATES[variant];
  if (!tpl || !["wave1_r01_9grid", "wave1_r02_to_r10_9grid", "wave1_r14_beast"].includes(variant)) {
    throw new Error(`Unsupported 3x3 template variant: ${variant}`);
  }
  const header = [tpl.referenceRole, tpl.style, tpl.format, ...(tpl.flavor ? [tpl.flavor] : [])];
  const cellLines = cells.map((en, i) => (
    variant === "wave1_r01_9grid"
      ? `Cell ${i + 1}: ${en}`
      : `Cell ${i + 1} (${ROW_NAMES[Math.floor(i / 3)]} row, ${COL_NAMES[i % 3]}): ${en}`
  ));
  return [...header, ...cellLines].join("\n\n");
}
