import { describe, expect, it } from "vitest";
import {
  MEIDUO_CG_H,
  MEIDUO_CG_W,
  MEIDUO_KEY_POINTS,
  SUTANG_CG_H,
  SUTANG_CG_W,
  SUTANG_KEY_POINTS,
  meiduoBgVars,
  meiduoLayoutForViewport,
  sutangBgVars,
  sutangLayoutForViewport,
} from "./cgStageLayout.js";

const VIEWPORTS = [
  [1440, 900],
  [1920, 1080],
  [1280, 720],
  [1024, 768],
  [390, 844],
  [375, 667],
  [844, 390],
  [667, 375],
];

function checkCover(layout, w, h) {
  expect(layout.ox).toBeLessThanOrEqual(0.01);
  expect(layout.oy).toBeLessThanOrEqual(0.01);
  expect(layout.ox + w * layout.s).toBeGreaterThanOrEqual(layout.cw - 0.01);
  expect(layout.oy + h * layout.s).toBeGreaterThanOrEqual(layout.ch - 0.01);
}

describe("cgStageLayout · 苏唐与梅朵开局 CG 构图", () => {
  it("所有典型桌面与手机视口下严格 cover、绝不留白边", () => {
    for (const [vw, vh] of VIEWPORTS) {
      const sutang = sutangLayoutForViewport(vw, vh).layout;
      const meiduo = meiduoLayoutForViewport(vw, vh).layout;
      checkCover(sutang, SUTANG_CG_W, SUTANG_CG_H);
      checkCover(meiduo, MEIDUO_CG_W, MEIDUO_CG_H);
    }
  });

  it("桌面 1440×900 与手机 390×844 下苏唐与梅朵面部均稳落可见构图区内", () => {
    for (const [vw, vh] of [[1440, 900], [390, 844]]) {
      const s = sutangLayoutForViewport(vw, vh).layout;
      const sfX = s.ox + SUTANG_KEY_POINTS.face[0] * s.s;
      const sfY = s.oy + SUTANG_KEY_POINTS.face[1] * s.s;
      expect(sfX).toBeGreaterThan(20);
      expect(sfX).toBeLessThan(s.cw - 20);
      expect(sfY).toBeGreaterThan(20);
      expect(sfY).toBeLessThan(s.ch * 0.55);

      const m = meiduoLayoutForViewport(vw, vh).layout;
      const mfX = m.ox + MEIDUO_KEY_POINTS.face[0] * m.s;
      const mfY = m.oy + MEIDUO_KEY_POINTS.face[1] * m.s;
      expect(mfX).toBeGreaterThan(20);
      expect(mfX).toBeLessThan(m.cw - 20);
      expect(mfY).toBeGreaterThan(20);
      expect(mfY).toBeLessThan(m.ch * 0.55);
    }
  });

  it("输出合法 CSS 变量，不产生 NaN 或 undefined", () => {
    const sv = sutangBgVars(sutangLayoutForViewport(1440, 900).layout);
    const mv = meiduoBgVars(meiduoLayoutForViewport(390, 844).layout);
    expect(sv["--sutang-bg-size"]).toMatch(/^\d+(\.\d+)?px \d+(\.\d+)?px$/);
    expect(sv["--sutang-bg-pos"]).toMatch(/^-?\d+(\.\d+)?px -?\d+(\.\d+)?px$/);
    expect(mv["--meiduo-bg-size"]).toMatch(/^\d+(\.\d+)?px \d+(\.\d+)?px$/);
    expect(mv["--meiduo-bg-pos"]).toMatch(/^-?\d+(\.\d+)?px -?\d+(\.\d+)?px$/);
    expect(MEIDUO_KEY_POINTS.ornament[1]).toBeLessThan(MEIDUO_KEY_POINTS.bust[1]);
    expect(SUTANG_KEY_POINTS.swordTip[1]).toBeLessThan(SUTANG_KEY_POINTS.belly[1]);
  });
});
