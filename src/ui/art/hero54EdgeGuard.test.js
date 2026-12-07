// v0.24.18 切图边缘串格守卫：54 侠 108 张胸像的 top/left/right 边不得有连续亮带——
// 那是相邻格人物/网格线串入（修前小满/处暑/摩尼珠等 25 张中招），底边人物自然出画不管。
// 判据：从边缘起亮像素占比 >0.85 的连续行/列数必须为 0。本测试对旧图失败、新图通过。
import { describe, expect, it } from "vitest";
import { readdirSync } from "node:fs";
import sharp from "sharp";
import { NPC_ART_LITE } from "../../domain/data/art/artManifest.js";
import { HERO54_PORTRAIT_PRESETS } from "../../domain/rules/character/bodyPresets.js";

// 第二波 lite 显式名单：与 54 侠同扫，不豁免
const WAVE2_LITE = ["苏唐"];

async function brightFracRows(file) {
  const { data, info } = await sharp(file).raw().toBuffer({ resolveWithObject: true });
  const { width: w, height: h, channels: c } = info;
  const lumAt = (x, y) => (data[(y * w + x) * c] + data[(y * w + x) * c + 1] + data[(y * w + x) * c + 2]) / 3;
  const frac = (pts) => pts.filter(([x, y]) => lumAt(x, y) > 45).length / pts.length;
  const run = (ptsAt) => {
    let n = 0;
    while (n < 32 && frac(ptsAt(n)) > 0.85) n += 1;
    return n;
  };
  return {
    top: run((n) => Array.from({ length: w }, (_, x) => [x, n])),
    left: run((n) => Array.from({ length: h }, (_, y) => [n, y])),
    right: run((n) => Array.from({ length: h }, (_, y) => [w - 1 - n, y])),
  };
}

describe("54 侠胸像四边无串格亮带（v0.24.18）", () => {
  it("54 侠 108 张 + 第二波 lite 双图 top/left/right 边缘连续亮带长度为零", async () => {
    const files = readdirSync("public/art/npc");
    const targets = [];
    for (const name of NPC_ART_LITE) {
      for (const f of [`${name}.webp`, `${name}·lite.webp`]) {
        expect(files.includes(f), f).toBe(true);
        targets.push(f);
      }
    }
    const hero54 = HERO54_PORTRAIT_PRESETS.map((p) => p.artNpc);
    expect(hero54.length).toBe(54);
    expect([...NPC_ART_LITE].sort(), "lite 名册 = 54 侠 + 第二波").toEqual([...hero54, ...WAVE2_LITE].sort());
    expect(targets.length).toBe((54 + WAVE2_LITE.length) * 2);
    const offenders = [];
    for (const f of targets) {
      const r = await brightFracRows(`public/art/npc/${f}`);
      for (const edge of ["top", "left", "right"]) {
        if (r[edge] > 0) offenders.push(`${f} ${edge}边连续亮带${r[edge]}px`);
      }
    }
    expect(offenders, offenders.slice(0, 5).join("；")).toEqual([]);
  }, 120000);
});
