import { describe, expect, it } from "vitest";
import { DUODUO_RAIN_H, DUODUO_RAIN_KEY_POINTS, DUODUO_RAIN_W, duoduoRainBgVars, duoduoRainLayoutForViewport } from "./duoduoRainStageLayout.js";

const VIEWPORTS = [[1920, 1080], [1440, 900], [2560, 1440], [1280, 720], [390, 844], [430, 932], [360, 640], [844, 390], [1024, 1366], [768, 1024]];

describe("雨中朵朵构图", () => {
  it.each(VIEWPORTS)("%i×%i：铺满容器不露边，脸、左眼、胸都在画面内", (vw, vh) => {
    const { rect, layout: L } = duoduoRainLayoutForViewport(vw, vh);
    expect(L.ox).toBeLessThanOrEqual(0);
    expect(L.oy).toBeLessThanOrEqual(0);
    expect(L.ox + DUODUO_RAIN_W * L.s).toBeGreaterThanOrEqual(rect.width - 0.5);
    expect(L.oy + DUODUO_RAIN_H * L.s).toBeGreaterThanOrEqual(rect.height - 0.5);
    for (const [name, [x, y]] of Object.entries(DUODUO_RAIN_KEY_POINTS)) {
      const px = x * L.s + L.ox, py = y * L.s + L.oy;
      expect(px, `${name} x`).toBeGreaterThan(0);
      expect(px, `${name} x`).toBeLessThan(rect.width);
      expect(py, `${name} y`).toBeGreaterThan(0);
      expect(py, `${name} y`).toBeLessThan(rect.height);
    }
  });

  it("静态底图变量与布局同源", () => {
    const { layout } = duoduoRainLayoutForViewport(1920, 1080);
    const v = duoduoRainBgVars(layout);
    expect(v["--duoduo-rain-bg-size"]).toMatch(/^\d+(\.\d+)?px \d+(\.\d+)?px$/);
    expect(v["--duoduo-rain-bg-pos"]).toMatch(/^-?\d+(\.\d+)?px -?\d+(\.\d+)?px$/);
    expect(duoduoRainBgVars(null)).toEqual({});
  });
});
