// 元朵朵花池 rig 核心：离线校准工具（接缝带、接缝像素统一、眨眼 mask / 着色器）与运行时物理的不变量。
import { describe, expect, it } from "vitest";
import {
  W, H, ANCHORS, BONES, YuanRig, alphaOf, seamBand, unifySeamPixels, buildBlinkMask, BLINK_FRAG, weightsL5, mat,
} from "./yuanduoduoRigCore.js";

describe("离线校准工具", () => {
  it("alphaOf 取 RGBA 第四通道并归一化", () => {
    const a = alphaOf(new Uint8ClampedArray([9, 9, 9, 255, 1, 2, 3, 0, 0, 0, 0, 51]));
    expect(a).toBeInstanceOf(Float32Array);
    expect([a[0], a[1]]).toEqual([1, 0]);
    expect(a[2]).toBeCloseTo(0.2, 6);
  });

  it("seamBand：两层重叠区内为 1，离开重叠区 24 px 外归零", () => {
    const w = 80, h = 10, a = new Float32Array(w * h), b = new Float32Array(w * h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { if (x < 40) a[y * w + x] = 1; if (x >= 30) b[y * w + x] = 1; }
    const m = seamBand(a, b, w, h);
    expect(m[5 * w + 35]).toBe(1);
    expect(m[5 * w + 79]).toBe(0);
    expect(m[5 * w + 52]).toBeGreaterThan(0);
    expect(m[5 * w + 52]).toBeLessThan(1);
  });

  it("unifySeamPixels：只在两层都不透明处把下层 RGB 换成上层 RGB，alpha 不动", () => {
    const lower = new Uint8ClampedArray([10, 10, 10, 255, 10, 10, 10, 255]);
    const upper = new Uint8ClampedArray([200, 100, 50, 255, 200, 100, 50, 0]);
    unifySeamPixels(lower, upper, 2, 1);
    expect([...lower]).toEqual([200, 100, 50, 255, 10, 10, 10, 255]);
  });

  it("buildBlinkMask 只覆盖眼区；BLINK_FRAG 的 alpha 永远取 L7", () => {
    const open = new Uint8ClampedArray(W * H * 4), closed = new Uint8ClampedArray(W * H * 4);
    const [ex, ey] = ANCHORS.eyeL;
    for (let y = ey - 3; y <= ey + 3; y++) for (let x = ex - 6; x <= ex + 6; x++) closed[(y * W + x) * 4] = 120;
    const m = buildBlinkMask(open, closed, W, H);
    expect(m[ey * W + ex]).toBe(1);
    expect(m[ANCHORS.breastL[1] * W + ANCHORS.breastL[0]]).toBe(0);
    expect(BLINK_FRAG).toMatch(/uniform float uBlink/);
    expect(BLINK_FRAG).toMatch(/a\.a\);\s*\/\//);
  });
});

describe("运行时物理不变量", () => {
  it("weightsL5 归一化：躯干任一点骨骼权重和为 1", () => {
    for (const [x, y] of [ANCHORS.breastL, ANCHORS.neckRoot, ANCHORS.pelvis]) {
      const w = weightsL5(x, y, { sdL5: -40, sdL7: 80, bandL: 0, bandR: 0 });
      expect(w).toHaveLength(BONES.length);
      expect(w.reduce((s, v) => s + v, 0)).toBeCloseTo(1, 6);
    }
  });

  it("右手钉在石栏：浮水推挤 10 秒，腕点滑移始终 ≤ 0.80 px；软胸输出被软限幅", () => {
    const rig = new YuanRig({ breast: { intensity: 1.25 } });
    let maxSlide = 0;
    for (let i = 0; i < 600; i++) {
      if (i % 120 === 0) rig.pushFrom(200 + i, 700, 1);
      rig.update(1 / 60);
      const p = mat.apply(rig.world[BONES.findIndex((b) => b[0] === "foreArmR")], ...ANCHORS.wristR);
      maxSlide = Math.max(maxSlide, Math.hypot(p[0] - ANCHORS.wristR[0], p[1] - ANCHORS.wristR[1]));
    }
    expect(maxSlide).toBeLessThanOrEqual(0.8 + 1e-6);
    const o = rig.breast.output("L");
    expect(Math.abs(o.u)).toBeLessThanOrEqual(rig.breast.cap.u);
    expect(Math.abs(o.v)).toBeLessThanOrEqual(rig.breast.cap.v);
  });
});
