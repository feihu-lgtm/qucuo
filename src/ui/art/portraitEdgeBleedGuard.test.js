// 立绘切图串格守卫（全量）：v0.24.18 的 hero54EdgeGuard 只拦「整行亮像素 >85%」的串带，
// 深色底上半亮半暗的邻格衣角（霜蹄铃·lite 顶边 10px、摩尼珠顶边 6px 等）能漏过去。
// 本守卫补判据：边缘 20 行/列内出现内容行（亮像素 ≥10%），且其更内侧 28 行内又出现
// 整行全暗的隔离行（亮像素 <1%）——即「边上一条东西、隔一道黑缝、再是本人」，就是串格或格线。
// 人物头发、兵器顶到画框是连续的，不会有隔离黑缝，所以不误伤。
// 范围：npc、passer 全部，grid-dungeons 与 white-pagoda-crypt 里的人物图（文件名含 -npc-）；
// 透明底素材跳过。底边人物自然出画，不判。
import { describe, expect, it } from "vitest";
import { readdirSync } from "node:fs";
import sharp from "sharp";

const ROOT = "public/art";
const SCOPES = [
  { dir: "npc", pick: () => true },
  { dir: "passer", pick: () => true },
  { dir: "outlaw", pick: () => true },
  { dir: "grid-dungeons", pick: (f) => f.includes("-npc-") },
  { dir: "white-pagoda-crypt", pick: (f) => f.includes("-npc-") },
];
const LUM = 45;
const EDGE_SPAN = 20;
const GAP_SPAN = 28;

function bleedEdges({ data, width: w, height: h, channels: c }) {
  const lit = (x, y) => (data[(y * w + x) * c] + data[(y * w + x) * c + 1] + data[(y * w + x) * c + 2]) / 3 > LUM;
  const frac = (edge, n) => {
    let hits = 0;
    const len = edge === "top" ? w : h;
    for (let i = 0; i < len; i += 1) {
      const [x, y] = edge === "top" ? [i, n] : edge === "left" ? [n, i] : [w - 1 - n, i];
      if (lit(x, y)) hits += 1;
    }
    return hits / len;
  };
  const out = [];
  for (const edge of ["top", "left", "right"]) {
    const f = Array.from({ length: GAP_SPAN }, (_, n) => frac(edge, n));
    for (let i = 0; i < EDGE_SPAN; i += 1) {
      if (f[i] >= 0.1 && f.slice(i + 1).some((v) => v < 0.01)) { out.push(edge); break; }
    }
  }
  return out;
}

describe("立绘边缘无串格（全量）", () => {
  it("人物立绘 top/left/right 边不得有「边上一条、隔道黑缝」的串带", async () => {
    const offenders = [];
    let scanned = 0;
    for (const { dir, pick } of SCOPES) {
      for (const f of readdirSync(`${ROOT}/${dir}`).filter((n) => n.endsWith(".webp") && pick(n))) {
        const img = sharp(`${ROOT}/${dir}/${f}`);
        const meta = await img.metadata();
        const { data, info } = await img.ensureAlpha().raw().toBuffer({ resolveWithObject: true });
        if (meta.hasAlpha) {
          let clear = 0;
          for (let i = 3; i < data.length; i += 4) if (data[i] < 250) clear += 1;
          if (clear / (info.width * info.height) > 0.01) continue;
        }
        scanned += 1;
        const edges = bleedEdges(info.channels === 4 ? { data, ...info } : { data, ...info });
        if (edges.length) offenders.push(`${dir}/${f} ${edges.join("/")}`);
      }
    }
    expect(scanned).toBeGreaterThan(500);
    expect(offenders, offenders.slice(0, 8).join("；")).toEqual([]);
  }, 180000);

  it("判据自检：边上一条亮带隔黑缝判串格；连续出画与全暗不判", () => {
    const mk = (rows) => {
      const w = 10, h = rows.length, c = 3, data = new Uint8Array(w * h * c);
      rows.forEach((lit, y) => { for (let x = 0; x < w; x += 1) data.fill(lit ? 200 : 0, (y * w + x) * c, (y * w + x) * c + c); });
      return { data, width: w, height: h, channels: c };
    };
    const strip = [1, 1, 0, 0, 1, 1, ...Array(30).fill(1)];
    const hair = Array(36).fill(1);
    const dark = [0, 0, 0, ...Array(33).fill(1)];
    expect(bleedEdges(mk(strip))).toContain("top");
    expect(bleedEdges(mk(hair))).not.toContain("top");
    expect(bleedEdges(mk(dark))).not.toContain("top");
  });
});
