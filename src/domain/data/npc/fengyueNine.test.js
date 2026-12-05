// 风月所九人（Item #36）回归锁：立绘入库与四边无串格亮带、全仓不重名、全字段齐备、据点与风月房间接入、图鉴可检索。
import { describe, expect, it } from "vitest";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import sharp from "sharp";
import { FENGYUE_RESIDENTS } from "../../../content/residentGroup/风月所.js";
import { RESIDENT_NPCS, getResidentNpcs } from "./residentNpcs.js";
import { getContent } from "../../rules/content/registry.js";
import { CATALOG_INDEX } from "../items/catalog.js";
import { isQuestExclusiveItem } from "../../../tests/questItemGuard.js";
import { deriveSignatureMoveset } from "../../rules/npc/npcMovesets.js";
import { NPC_ART } from "../art/artManifest.js";
import { GALLERY_ENTRIES, filterGallery } from "../../../ui/art/galleryCatalog.js";

// 九宫格行优先格号 → 姓名（与 PR 正文对照表一致）
const CELL = ["阮曼殊", "素蘅", "仁青央宗", "顾醉棠", "饴蝶", "阿凛", "格桑赤措", "谢铃枝", "云酡"];
const ROOMS = { 天都镇: "花池", 锦官城: "浣花舫" };
const ALL = Object.entries(FENGYUE_RESIDENTS).flatMap(([town, list]) => list.map((npc) => ({ town, npc })));
const AGE_RE = /岁|少年|少女|年幼|童年|年纪|幼小|年轻|幼时|豆蔻/;
const MALE_RE = /男|公子|少爷|郎君|汉子|老爷|爷们/;
const NEED = ["id", "brief", "personality", "fullBio", "nsfw", "gender", "title", "archetype", "archetypeLabel", "faction", "homeDistrict", "lifeHistory", "likes", "hobby", "tradeStyle", "preferLabel", "innerRoom"];

async function edgeRuns(file) {
  const { data, info } = await sharp(file).raw().toBuffer({ resolveWithObject: true });
  const { width: w, height: h, channels: c } = info;
  const lum = (x, y) => (data[(y * w + x) * c] + data[(y * w + x) * c + 1] + data[(y * w + x) * c + 2]) / 3;
  const frac = (pts) => pts.filter(([x, y]) => lum(x, y) > 45).length / pts.length;
  const run = (at) => { let n = 0; while (n < 32 && frac(at(n)) > 0.85) n += 1; return n; };
  return {
    top: run((n) => Array.from({ length: w }, (_, x) => [x, n])),
    left: run((n) => Array.from({ length: h }, (_, y) => [n, y])),
    right: run((n) => Array.from({ length: h }, (_, y) => [w - 1 - n, y])),
  };
}

function srcFiles(dir) {
  return readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? srcFiles(p) : /\.(js|jsx|json)$/.test(f) ? [p] : [];
  });
}

describe("风月所九人·立绘", () => {
  it("九人按格号 1–9 一一对应且名单齐", () => {
    expect(ALL).toHaveLength(9);
    const byCell = Object.fromEntries(ALL.map(({ npc }) => [npc.artCell, npc.name]));
    CELL.forEach((name, i) => expect(byCell[i + 1], `格 ${i + 1}`).toBe(name));
  });
  it("webp 真实存在且已登记 NPC_ART", () => {
    for (const name of CELL) {
      expect(existsSync(`public/art/npc/${name}.webp`), name).toBe(true);
      expect(NPC_ART.filter((n) => n === name), name).toHaveLength(1);
    }
  });
  it("四边无相邻格亮带、尺寸与既有立绘一致", async () => {
    const offenders = [];
    for (const name of CELL) {
      const file = `public/art/npc/${name}.webp`;
      const meta = await sharp(file).metadata();
      expect([meta.width, meta.height], name).toEqual([341, 341]);
      const r = await edgeRuns(file);
      for (const edge of ["top", "left", "right"]) if (r[edge] > 0) offenders.push(`${name} ${edge}`);
    }
    expect(offenders).toEqual([]);
  }, 60000);
  it("图鉴目录可检索到九人", () => {
    for (const name of CELL) expect(filterGallery(GALLERY_ENTRIES, { query: name }).length, name).toBeGreaterThan(0);
  });
});

describe("风月所九人·字段与重名", () => {
  it("九人互不重名，且全仓源码中除本表、立绘清单、本测试外无同名", () => {
    expect(new Set(CELL).size).toBe(9);
    const allow = /风月所\.js$|artManifest\.js$|fengyueNine\.test\.js$/;
    const files = srcFiles("src").filter((f) => !allow.test(f));
    for (const f of files) {
      const text = readFileSync(f, "utf8");
      for (const name of CELL) expect(text.includes(`"${name}"`), `${f} 含 ${name}`).toBe(false);
    }
    const residentNames = Object.values(RESIDENT_NPCS).flat().map((n) => n.name);
    for (const name of CELL) expect(residentNames.filter((n) => n === name), name).toHaveLength(1);
  });
  it("全字段齐备、全员女、无男性称谓与年龄措辞、lifeHistory/likes 不重复", () => {
    for (const { npc } of ALL) {
      for (const k of NEED) expect(npc[k], `${npc.name}.${k}`).toBeTruthy();
      expect(npc.gender).toBe("女");
      expect(npc.homeResident).toBe(true);
      expect(npc.id).toMatch(/^resident_/);
      expect(npc.intimacy?.threshold).toBeGreaterThan(0);
      for (const k of ["brief", "title", "archetypeLabel"]) expect(MALE_RE.test(npc[k]), `${npc.name}.${k}`).toBe(false);
      for (const k of ["lifeHistory", "likes", "hobby", "tradeStyle", "title"]) expect(AGE_RE.test(npc[k]), `${npc.name}.${k}`).toBe(false);
      for (const k of ["stranger", "familiar", "intimate", "cadence"]) expect(npc.voicePrompt?.[k], `${npc.name}.voice.${k}`).toBeTruthy();
    }
    for (const k of ["lifeHistory", "likes", "fullBio", "nsfw"]) expect(new Set(ALL.map(({ npc }) => npc[k])).size, k).toBe(9);
  });
  it("carry/stealables 物品全部在册且非任务专属", () => {
    for (const { npc } of ALL) {
      const items = [...npc.carry, ...npc.stealables.equipment, ...npc.stealables.sundries];
      expect(npc.stealables.equipment.length).toBeGreaterThanOrEqual(1);
      expect(npc.stealables.sundries.length).toBeGreaterThanOrEqual(1);
      for (const it of items) {
        expect(CATALOG_INDEX[it.name], `${npc.name}:${it.name}`).toBeTruthy();
        expect(isQuestExclusiveItem(it.name), `${npc.name}:${it.name}`).toBe(false);
      }
    }
  });
  it("功夫两招落槽，派生签名招组四槽齐备", () => {
    for (const { npc } of ALL) {
      expect(npc.kungfu.moves.map((m) => m.slot)).toEqual(["攻击", "防御"]);
      const ms = deriveSignatureMoveset(npc, { levelCap: npc.levelCap });
      const types = ms.map((m) => m.type);
      for (const t of ["攻击", "防御", "状态"]) expect(types, npc.name).toContain(t);
    }
  });
});

describe("风月所九人·据点与房间接入", () => {
  it("homeDistrict 为本据点、innerRoom 为该据点风月房间，驻场名单可遇", () => {
    for (const { town, npc } of ALL) {
      expect(npc.homeDistrict).toBe(town);
      expect(npc.faction).toBe(ROOMS[town]);
      const rooms = getContent("district", town).rooms;
      expect(rooms[npc.innerRoom], `${npc.name}.${npc.innerRoom}`).toBeTruthy();
      expect(getResidentNpcs(town).some((n) => n.name === npc.name), npc.name).toBe(true);
    }
  });
  it("花池五人、浣花舫四人", () => {
    expect(FENGYUE_RESIDENTS.天都镇.map((n) => n.name)).toEqual(["阮曼殊", "仁青央宗", "阿凛", "格桑赤措", "谢铃枝"]);
    expect(FENGYUE_RESIDENTS.锦官城.map((n) => n.name)).toEqual(["素蘅", "顾醉棠", "饴蝶", "云酡"]);
  });
});
