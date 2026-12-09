// 首页元朵朵花池构图：焦点锁定 cover 布局、视口→画布坐标反算、移动端判定。
import { describe, expect, it } from "vitest";
import {
  STAGE_W, STAGE_H, STAGE_FOCUS, stageMode, stageRectFor, computeStageLayout, layoutForViewport,
  clientToCanvas, canvasToContainer, containerToCanvas, stageBgVars, isMobileStage, stageDpr,
} from "./yuanStageLayout.js";
import { ANCHORS } from "./yuanduoduoRigCore.js";

const FACE = ANCHORS.faceROI.c; // 元朵朵脸中心（画布坐标）

describe("容器与形态", () => {
  it("桌面侧栏在时从侧栏右缘铺开；手机竖屏、矮横屏全屏", () => {
    expect(stageRectFor(1440, 900)).toEqual({ left: 400, top: 0, width: 1040, height: 900 });
    expect(stageRectFor(390, 844)).toEqual({ left: 0, top: 0, width: 390, height: 844 });
    expect(stageRectFor(844, 390)).toEqual({ left: 0, top: 0, width: 844, height: 390 });
    expect(stageRectFor(1024, 520).left).toBe(0); // 矮横屏阈值 520 与 screens.css 一致
    expect(stageRectFor(1024, 521).left).toBe(400);
    expect(stageRectFor(800, 1280).left).toBe(400); // 竖放平板仍有侧栏
    expect([stageMode(1440, 900), stageMode(390, 844), stageMode(844, 390), stageMode(600, 560)]).toEqual(["desktop", "portrait", "short", "wide"]);
  });
});

describe("焦点锁定 cover 布局", () => {
  const SIZES = [[375, 667], [390, 844], [412, 915], [844, 390], [667, 375], [1440, 900], [1920, 1080], [768, 1024], [2560, 900]];
  it.each(SIZES)("%i×%i：任何尺寸都铺满容器、不露边", (vw, vh) => {
    const { rect, layout } = layoutForViewport(vw, vh);
    expect(layout.ox).toBeLessThanOrEqual(0.001);
    expect(layout.oy).toBeLessThanOrEqual(0.001);
    expect(STAGE_W * layout.s + layout.ox).toBeGreaterThanOrEqual(rect.width - 0.001);
    expect(STAGE_H * layout.s + layout.oy).toBeGreaterThanOrEqual(rect.height - 0.001);
  });

  it.each([[375, 667], [390, 844], [412, 915]])("手机竖屏 %i×%i：脸水平居中，落在上部空当（不贴顶、不沉到菜单区）", (vw, vh) => {
    const { layout } = layoutForViewport(vw, vh);
    expect(layout.mode).toBe("portrait");
    const [fx, fy] = canvasToContainer(layout, FACE[0], FACE[1]);
    const [cx] = canvasToContainer(layout, STAGE_FOCUS.x * STAGE_W, STAGE_FOCUS.y * STAGE_H);
    expect(Math.abs(cx - vw / 2)).toBeLessThan(1); // 焦点锁在屏幕中线
    expect(Math.abs(fx - vw / 2)).toBeLessThan(vw * 0.12);
    expect(fy / vh).toBeGreaterThan(0.2);
    expect(fy / vh).toBeLessThan(0.36);
    // 竖屏放大一档：脸比纯 cover 更大
    expect(layout.s).toBeGreaterThan(vh / STAGE_H);
  });

  it("矮横屏：脸落在左列空区，不进右侧菜单列", () => {
    const { layout } = layoutForViewport(844, 390);
    expect(layout.mode).toBe("short");
    const [fx, fy] = canvasToContainer(layout, FACE[0], FACE[1]);
    expect(fx + ANCHORS.faceROI.rx * layout.s).toBeLessThan(844 - Math.min(300, 0.42 * 844) - 24);
    expect(fy / 390).toBeGreaterThan(0.25);
    expect(fy / 390).toBeLessThan(0.6);
  });

  it("桌面：与纯 cover 同比例，焦点在可平移范围内居中", () => {
    const { layout } = layoutForViewport(1440, 900);
    expect(layout.s).toBeCloseTo(900 / STAGE_H, 6);
    const [cx] = canvasToContainer(layout, STAGE_FOCUS.x * STAGE_W, 0);
    expect(cx).toBeCloseTo(520, 0);
  });

  it("容器尺寸为 0（SSR、未挂载）时返回安全的单位布局，不出 NaN", () => {
    const l = computeStageLayout(0, 0);
    expect(l).toMatchObject({ s: 1, ox: 0, oy: 0 });
    expect(stageBgVars(l)).toEqual({});
  });
});

describe("坐标反算", () => {
  it.each([[390, 844], [375, 667], [844, 390], [1440, 900]])("%i×%i：画布 → 屏幕 → 画布往返一致，含侧栏偏移", (vw, vh) => {
    const { rect, layout } = layoutForViewport(vw, vh);
    for (const [x, y] of [[FACE[0], FACE[1]], [100, 700], [1100, 140], [ANCHORS.breastL[0], ANCHORS.breastL[1]]]) {
      const [sx, sy] = canvasToContainer(layout, x, y);
      const [bx, by] = clientToCanvas(layout, rect, sx + rect.left, sy + rect.top);
      expect(bx).toBeCloseTo(x, 6);
      expect(by).toBeCloseTo(y, 6);
    }
  });

  it("手机竖屏点屏幕正中偏上 → 落在元朵朵脸附近（触摸点水面 / 推花准确）", () => {
    const { layout } = layoutForViewport(390, 844);
    const [x, y] = containerToCanvas(layout, 195, 0.3 * 844);
    expect(Math.hypot(x - FACE[0], y - FACE[1])).toBeLessThan(ANCHORS.faceROI.ry);
  });

  it("静态首图 CSS 变量与 WebGL 布局同源", () => {
    const { layout } = layoutForViewport(390, 844);
    const vars = stageBgVars(layout);
    expect(vars["--start-bg-size"]).toMatch(/^[\d.]+px [\d.]+px$/);
    expect(parseFloat(vars["--start-bg-size"])).toBeCloseTo(STAGE_W * layout.s, 1);
    expect(parseFloat(vars["--start-bg-pos"])).toBeCloseTo(layout.ox, 1);
  });
});

describe("移动端性能档", () => {
  it("窄屏或粗指针启用移动档；DPR 上限 2", () => {
    expect(isMobileStage(390, false)).toBe(true);
    expect(isMobileStage(1024, true)).toBe(true);
    expect(isMobileStage(1440, false)).toBe(false);
    expect([stageDpr(3), stageDpr(2), stageDpr(1.5), stageDpr(undefined), stageDpr(0)]).toEqual([2, 2, 1.5, 1, 1]);
  });
});
