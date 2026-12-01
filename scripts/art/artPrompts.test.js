import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { BATCHES, BEAST_FORMAT, BUILDING_FORMAT, KINDS, PLACE_FORMAT, PORTRAIT_AVOID, PORTRAIT_FORMAT, anchorFor, renderPrompt } from "./artPrompts.mjs";
import { NPC_ART } from "../../src/domain/data/art/artManifest.js";
import { getAllResidentNpcNames } from "../../src/domain/data/npc/residentNpcs.js";
import { LEGACY_NPC_RENAMES } from "../../src/domain/rules/npc/legacyContent.js";
import { DOC_PATH, buildDoc } from "./buildArtPrompts.mjs";
import { BUILDING_TYPE } from "../../src/domain/data/buildings/qucuoBuildings.js";
import { HOMESTEAD_FEATURES } from "../../src/domain/rules/map/homestead.js";
import { getBuildingsForLocation } from "../../src/domain/data/buildings/qucuoBuildings.js";
import { QUCUO_MAP } from "../../src/domain/data/map/qucuoMap.js";

// 个别建筑专图按建筑 id 出图（BUILDING_ID_ART），与类型图分开核对。
const BUILDING_IDS = new Set(Object.keys(QUCUO_MAP).flatMap((loc) => getBuildingsForLocation(loc).map((b) => b.id)));

const CJK = /[\u3400-\u9fff]/;

describe("art prompt templates", () => {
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

  it("每条提示词都以完整的画风锚开头，并带版式与禁项", () => {
    for (const batch of BATCHES) {
      const prompt = renderPrompt(batch);
      expect(prompt.startsWith(anchorFor(batch.kind)), batch.id).toBe(true);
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

  it("人物批次用人物画风锚，景物批次用夜色锚", () => {
    for (const batch of BATCHES) {
      const prompt = renderPrompt(batch);
      const isPortrait = batch.kind === "npc";
      expect(prompt.includes("QUCUO PORTRAIT v2"), batch.id).toBe(isPortrait);
      expect(prompt.includes("QUCUO INK-NIGHT v1"), batch.id).toBe(!isPortrait);
    }
  });

  it("雪域人物 R20-R25 每格都写明年龄与标志物，且 50 人不重名", () => {
    const cells = BATCHES.filter((b) => /^R2[0-5]$/.test(b.id)).flatMap((b) => b.cells).filter((cell) => cell.keys.length);
    expect(cells.length).toBe(50);
    expect(new Set(cells.map((cell) => cell.keys[0])).size).toBe(50);
    for (const cell of cells) expect(/\b(about|around|in (his|her) (early |mid-|late )?(teens|twenties|thirties|forties|fifties|sixties|seventies))\b|year-old|\bold\b/.test(cell.en), cell.keys[0]).toBe(true);
  });

  it("仓库里的提示词全集与数据源一致（改了数据要重新生成）", () => {
    expect(readFileSync(DOC_PATH, "utf8")).toBe(buildDoc());
  });

  // R01（人物）/L01（景物）规格锚定：守住版式、禁项与覆盖面，新人新景不许另起一套写法。
  const keysOf = (kind, { planned } = {}) => new Set(BATCHES.filter((b) => b.kind === kind && (planned === undefined || !!b.planned === planned)).flatMap((b) => b.cells.flatMap((cell) => cell.keys)));
  const ADULT_AGE = /\b(about|around) (eighteen|nineteen|twenty|thirty|forty|fifty|sixty|seventy)|\bin (his|her) (early |mid-|late )?(twenties|thirties|forties|fifties|sixties|seventies)\b/;

  it("人物批次照 R01 规格：人像或兽像版式，禁项以人物禁项打头", () => {
    for (const batch of BATCHES.filter((b) => b.kind === "npc")) {
      expect([PORTRAIT_FORMAT, BEAST_FORMAT], batch.id).toContain(batch.format);
      expect(batch.avoid.startsWith(PORTRAIT_AVOID.replace(/\.$/, "")), batch.id).toBe(true);
    }
  });

  it("地点、建筑批次照 L01 规格：地点用远景横幅版式，建筑用四格夜景版式与无字禁项", () => {
    const placeHead = PLACE_FORMAT.slice(0, PLACE_FORMAT.indexOf(","));
    for (const batch of BATCHES.filter((b) => b.kind === "place")) expect(batch.format.startsWith(placeHead), batch.id).toBe(true);
    for (const batch of BATCHES.filter((b) => b.kind === "building")) {
      expect(batch.format, batch.id).toBe(BUILDING_FORMAT);
      expect(batch.avoid.startsWith("[AVOID] no signboards with readable characters, no text, no seal stamps"), batch.id).toBe(true);
    }
  });

  it("每个常驻人物都有 R01 规格提示词（存量缺口只减不增）", () => {
    const npcKeys = keysOf("npc");
    const missing = [...getAllResidentNpcNames()].filter((name) => !npcKeys.has(name)).sort();
    expect(missing).toEqual([]);
  });

  it("已入库立绘却没有提示词的存量只减不增", () => {
    const npcKeys = keysOf("npc");
    expect(NPC_ART.filter((name) => !npcKeys.has(name)).length).toBeLessThanOrEqual(108);
  });

  it("每个外层据点都有 L01 规格地点提示词", () => {
    const placeKeys = keysOf("place");
    expect(Object.keys(QUCUO_MAP).filter((name) => !placeKeys.has(name))).toEqual([]);
  });

  it("设计稿先备图：人物每格写明成年年龄，键名不与现有素材撞名，也不冒用已在游戏里的人", () => {
    const planned = BATCHES.filter((b) => b.planned);
    expect(planned.length).toBeGreaterThan(0);
    // 成年年龄只查人像版式；兽像（村口大集的公鸡、土狗）没有年龄。
    for (const batch of planned.filter((b) => b.kind === "npc" && b.format === PORTRAIT_FORMAT)) {
      for (const cell of batch.cells.filter((entry) => entry.keys.length)) expect(ADULT_AGE.test(cell.en), cell.keys[0]).toBe(true);
    }
    for (const kind of ["npc", "building"]) {
      const live = keysOf(kind, { planned: false });
      for (const key of keysOf(kind, { planned: true })) expect(live.has(key), key).toBe(false);
    }
    const residents = getAllResidentNpcNames();
    for (const key of keysOf("npc", { planned: true })) expect(residents.has(key), `${key} 已进游戏，去掉 planned`).toBe(false);
    // 头像按显示名精确取图：不许用改名前的旧名（Gemini猫娘→参昴），也不许把已有人物去掉头衔另画一张（说书人陈七≠陈七）。
    const known = [...residents, ...NPC_ART, ...keysOf("npc", { planned: false })];
    for (const key of keysOf("npc", { planned: true })) {
      expect(LEGACY_NPC_RENAMES[key], `${key} 已改名为 ${LEGACY_NPC_RENAMES[key]}`).toBeUndefined();
      expect(known.filter((name) => name !== key && name.includes(key)), `${key} 已有其人`).toEqual([]);
    }
  });
});
