// @vitest-environment jsdom
// 余味舞台引擎：ArtMesh 网格、金粉上限与限速、rAF 启停、L4b 复用 L4a 顶点缓冲、预乘 alpha 管线、上下文丢失回退、dispose 零残留。
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  YUWEI_LAYERS, BLINK_FILE, MAX_DUST, MAX_DUST_SPEED, MOBILE_DUST, DustField, buildGridMesh, alphaCellMask, deformMesh,
  parallaxUV, createLoop, createYuweiStageEngine,
} from "./yuweiStageEngine.js";
import { GL_CONTEXT_OPTS, createYuweiGL, layoutXf } from "./yuweiStageGL.js";
import { YuweiRig, YUWEI_W as W, YUWEI_H as H } from "./yuweiRigCore.js";

const seeded = (seed = 9) => { let s = seed >>> 0; return () => ((s = (1664525 * s + 1013904223) >>> 0) / 4294967296); };
const LAYOUT = { s: 1, ox: 0, oy: 0, cw: W, ch: H, mode: "desktop" };

describe("图层表", () => {
  it("七层按 L0→L1→L2→L3→L4→L5→P1 绘制，文件名与 public/start-rig-yuwei/ 原件一一对应；L0 / L5 不变形", () => {
    expect(YUWEI_LAYERS.map((l) => l.key)).toEqual(["L0", "L1", "L2", "L3", "L4", "L5", "P1"]);
    expect(YUWEI_LAYERS.map((l) => l.file)).toEqual([
      "l0_bg.webp", "l1_back_hair.webp", "l2_torso_silk.webp", "l3_right_arm.webp", "l4a_head_open.webp", "l5_window_clean.webp", "p1_rail_pendant.webp",
    ]);
    expect(BLINK_FILE).toBe("l4b_blink_eyes.webp");
    for (const k of ["L0", "L5"]) { const l = YUWEI_LAYERS.find((x) => x.key === k); expect(l.deform).toBeNull(); expect(l.step).toBe(0); }
    for (const l of YUWEI_LAYERS) {
      const [x0, y0, x1, y1] = l.box;
      expect(x0).toBeGreaterThanOrEqual(0); expect(y0).toBeGreaterThanOrEqual(0); expect(x1).toBeLessThanOrEqual(W); expect(y1).toBeLessThanOrEqual(H);
    }
  });
});

describe("ArtMesh 网格", () => {
  it("规则网格覆盖外扩后的包围盒，UV = 画布坐标 / 原图尺寸，索引不越界且 < 65536", () => {
    for (const layer of YUWEI_LAYERS) {
      const m = buildGridMesh(layer);
      expect(m.n).toBeLessThan(65536);
      expect(Math.max(...m.idx)).toBeLessThan(m.n);
      for (let i = 0; i < m.n; i += 1) {
        expect(m.uv[2 * i]).toBeCloseTo(m.rest[2 * i] / W, 6);
        expect(m.uv[2 * i + 1]).toBeCloseTo(m.rest[2 * i + 1] / H, 6);
      }
      if (!layer.step) { expect(m.n).toBe(4); expect(m.idx.length).toBe(6); }
    }
  });
  it("keep 回调剔除的格子不出三角形", () => {
    const layer = YUWEI_LAYERS.find((l) => l.key === "P1");
    const full = buildGridMesh(layer), half = buildGridMesh(layer, { keep: (c) => c % 2 === 0 });
    expect(half.idx.length).toBeLessThan(full.idx.length);
    expect(half.n).toBe(full.n);
  });
  it("alphaCellMask：没有 2D 画布时返回 null（不剔除），不抛错", () => {
    const m = buildGridMesh(YUWEI_LAYERS[1]);
    expect(alphaCellMask({}, m)).toBeNull(); // jsdom 的 getContext("2d") 返回 null
    expect(alphaCellMask(null, m)).toBeNull();
  });
  it("alphaCellMask：逐格最大 alpha，一像素宽的细线也保留，并向四邻外扩一格", () => {
    const m = buildGridMesh({ key: "T", box: [100, 100, 200, 200], step: 10 }, { pad: 0 });
    const w = 100, h = 100, px = new Uint8ClampedArray(4 * w * h);
    for (let y = 0; y < h; y += 1) px[4 * (y * w + 55) + 3] = 3; // x = 155 一条一像素竖线，几乎透明
    const doc = { createElement: () => ({ width: 0, height: 0, getContext: () => ({ drawImage: () => {}, getImageData: () => ({ data: px }) }) }) };
    const keep = alphaCellMask({}, m, { doc });
    expect(keep(5, 3)).toBe(true); // 细线所在列
    expect(keep(4, 3)).toBe(true); // 外扩一格
    expect(keep(6, 3)).toBe(true);
    expect(keep(2, 3)).toBe(false);
    expect(keep(8, 9)).toBe(false);
  });
  it("deformMesh：静止层顶点原样；变形层逐点走 rigCore 的 deform", () => {
    const rig = new YuweiRig({ random: seeded() });
    for (let i = 0; i < 120; i += 1) rig.update(1 / 60);
    const still = buildGridMesh(YUWEI_LAYERS.find((l) => l.key === "L5"));
    expect(Array.from(deformMesh(still, rig.out))).toEqual(Array.from(still.rest));
    const p1 = YUWEI_LAYERS.find((l) => l.key === "P1"), m = buildGridMesh(p1);
    deformMesh(m, rig.out);
    const q = p1.deform(m.rest[2 * 7], m.rest[2 * 7 + 1], rig.out);
    expect(m.pos[2 * 7]).toBeCloseTo(q.x, 4); expect(m.pos[2 * 7 + 1]).toBeCloseTo(q.y, 4);
  });
  it("L0 视差：待机 UV 偏移为 0；指针偏右时楼宇向左平移（UV 反向），幅度 ≤ 4px", () => {
    const rig = new YuweiRig({ random: seeded() });
    for (let i = 0; i < 240; i += 1) rig.update(1 / 60);
    expect(parallaxUV(rig.out).map((v) => Math.abs(v))).toEqual([0, 0]);
    rig.pointer({ x: 1, y: 0 });
    for (let i = 0; i < 360; i += 1) rig.update(1 / 60);
    const [u] = parallaxUV(rig.out);
    expect(u).toBeGreaterThan(0);
    expect(u * W).toBeLessThanOrEqual(4 + 1e-9);
  });
});

describe("暖灯金粉", () => {
  it("最多 28 颗（手机 16 颗）；要多也夹到 28", () => {
    expect(MAX_DUST).toBe(28); expect(MOBILE_DUST).toBeLessThanOrEqual(MAX_DUST);
    expect(new DustField({ count: 500, rng: seeded() }).count).toBe(28);
    expect(new DustField({ count: MOBILE_DUST, rng: seeded() }).data.length).toBe(4 * MOBILE_DUST);
  });
  it("任何时刻速度 ≤ 6px/s，位移按速度积分；亮度在 [0, 1]，粒子始终留在夜色区域附近", () => {
    const f = new DustField({ rng: seeded(4), maxSpeed: 99 });
    expect(f.maxSpeed).toBe(MAX_DUST_SPEED);
    let prev = Float32Array.from(f.update(0));
    for (let i = 0; i < 60 * 40; i += 1) {
      const dt = 1 / 60, d = f.update(dt);
      expect(f.maxCurrentSpeed()).toBeLessThanOrEqual(MAX_DUST_SPEED + 1e-9);
      for (let k = 0; k < f.count; k += 1) {
        const moved = Math.hypot(d[4 * k] - prev[4 * k], d[4 * k + 1] - prev[4 * k + 1]);
        if (moved < 50) expect(moved).toBeLessThanOrEqual(MAX_DUST_SPEED * dt + 1e-6); // 出界重生的跳变除外
        expect(d[4 * k + 3]).toBeGreaterThanOrEqual(0); expect(d[4 * k + 3]).toBeLessThanOrEqual(1);
        expect(d[4 * k]).toBeGreaterThan(100); expect(d[4 * k]).toBeLessThan(1150);
      }
      prev = Float32Array.from(d);
    }
  });
});

describe("createLoop", () => {
  it("start / stop 幂等，stop 立刻取消已排的帧；dispose 后不再调度", () => {
    const q = new Map(); let next = 1;
    const raf = (cb) => { const id = next++; q.set(id, cb); return id; }, caf = (id) => q.delete(id);
    let ticks = 0;
    const loop = createLoop(() => { ticks += 1; }, { raf, caf });
    loop.start(); loop.start();
    expect(q.size).toBe(1);
    const fire = (ts) => { const [[id, cb]] = [...q]; q.delete(id); cb(ts); };
    fire(16); fire(33);
    expect(ticks).toBe(2);
    loop.stop(); expect(q.size).toBe(0); expect(loop.isRunning()).toBe(false);
    loop.dispose(); loop.start(); expect(q.size).toBe(0);
  });
});

// —— 引擎：注入假 GL 与假图片加载，验证调度、图层清单与资源释放 ——
function fakeGL() {
  const g = { frames: [], textures: 0, meshes: 0, disposed: false, lost: false, resized: [] };
  g.factory = () => ({
    texture: () => ({ id: ++g.textures }),
    mesh: (m) => { g.meshes += 1; return { m, pos: { buf: g.meshes } }; },
    resize: (w, h) => g.resized.push([w, h]),
    frame: (f) => { if (g.lost) return false; g.frames.push(f); return true; },
    dispose: () => { g.disposed = true; },
  });
  return g;
}
const rafQueue = () => {
  const q = new Map(); let next = 1;
  return { q, raf: (cb) => { const id = next++; q.set(id, cb); return id; }, caf: (id) => q.delete(id),
    step(ts) { const all = [...q]; q.clear(); for (const [, cb] of all) cb(ts); } };
};

describe("createYuweiStageEngine", () => {
  let host;
  beforeEach(() => { host = document.createElement("div"); document.body.appendChild(host); });
  afterEach(() => host.remove());

  const make = (g, R, extra = {}) => createYuweiStageEngine({
    host, base: "/qucuo/", gl: g.factory, rng: seeded(), loopOpts: { raf: R.raf, caf: R.caf },
    load: async (src) => ({ src }), ...extra,
  });

  it("加载 7 层 + 闭眼差分（经 BASE）；就绪后才跑；L4b 紧跟 L4、复用同一 handle 且不重复上传顶点", async () => {
    const g = fakeGL(), R = rafQueue(), seen = [];
    let ready = 0;
    const e = make(g, R, { load: async (src) => { seen.push(src); return { src }; }, onReady: () => { ready += 1; } });
    expect(host.querySelectorAll("canvas")).toHaveLength(1);
    e.setLayout(LAYOUT, 1);
    expect(R.q.size).toBe(0); // 资源没到不排帧
    await e.load();
    expect(ready).toBe(1);
    expect(seen).toHaveLength(8);
    expect(seen.every((s) => s.startsWith("/qucuo/start-rig-yuwei/"))).toBe(true);
    expect(seen).toContain("/qucuo/start-rig-yuwei/l4b_blink_eyes.webp");
    expect(g.textures).toBe(8); expect(g.meshes).toBe(7);
    expect(e.isRunning()).toBe(true);
    // 强制眨眼后找一帧闭眼层
    e.peek().rig.triggerBlink();
    let f = null;
    for (let i = 0; i < 12 && !f; i += 1) { R.step(16 * (i + 1)); const last = g.frames[g.frames.length - 1]; if (last.layers.some((l) => l.shared)) f = last; }
    expect(f).toBeTruthy();
    const keys = f.layers.map((l) => (l.shared ? "L4b" : l.handle.m.key));
    expect(keys).toEqual(["L0", "L1", "L2", "L3", "L4", "L4b", "L5", "P1"]);
    const i4 = keys.indexOf("L4");
    expect(f.layers[i4 + 1].handle).toBe(f.layers[i4].handle);
    expect(f.layers[i4 + 1].alpha).toBeGreaterThan(0);
    expect(f.dust.after).toBe(0); // 金粉画在 L0 之后
    expect(f.dust.count).toBe(MAX_DUST);
    expect(f.layers[0].tint).toBeGreaterThan(0.95);
  });

  it("手机档金粉 16 颗", async () => {
    const g = fakeGL(), R = rafQueue();
    const e = make(g, R, { mobile: true });
    e.setLayout(LAYOUT, 2); await e.load(); R.step(16);
    expect(g.frames[g.frames.length - 1].dust.count).toBe(MOBILE_DUST);
    expect(g.resized[0]).toEqual([W * 2, H * 2]);
    e.dispose();
  });

  it("非活跃 / 页面隐藏立刻停 rAF，恢复后再跑", async () => {
    const g = fakeGL(), R = rafQueue();
    const e = make(g, R);
    e.setLayout(LAYOUT); await e.load();
    expect(e.isRunning()).toBe(true);
    e.setActive(false); expect(e.isRunning()).toBe(false); expect(R.q.size).toBe(0);
    e.setActive(true); expect(e.isRunning()).toBe(true);
    e.setVisible(false); expect(e.isRunning()).toBe(false); expect(R.q.size).toBe(0);
    e.setVisible(true); expect(e.isRunning()).toBe(true);
    e.dispose();
  });

  it("点脸只眨眼，不再冲击颈肩；点别处重心微调；触屏视线 2.5s 后缓回", async () => {
    const g = fakeGL(), R = rafQueue();
    const e = make(g, R);
    e.setLayout(LAYOUT); await e.load();
    const rig = e.peek().rig;
    e.pointer("down", 1100, 700, "mouse");
    expect(rig.settle.vel.y).toBeGreaterThan(0);
    expect(rig.blinkT).toBeLessThan(0);
    for (let i = 0; i < 80; i += 1) rig.update(1 / 120); // 过冷却
    const velocity = rig.settle.vel.y;
    e.pointer("down", 640, 250, "touch");
    expect(rig.blinkT).toBe(0);
    expect(rig.settle.vel.y).toBe(velocity);
    expect(rig.gazeT.x).toBeCloseTo(0, 1);
    e.pointer("down", 1240, 20, "touch");
    expect(rig.gazeT.x).toBeGreaterThan(0.9);
    for (let i = 1; i <= 200; i += 1) R.step(i * 16);
    expect(rig.gazeT).toEqual({ x: 0, y: 0 });
    e.pointer("move", 0, 0, "mouse"); expect(rig.gazeT.x).toBeLessThan(-0.9);
    e.leave(); expect(rig.gazeT).toEqual({ x: 0, y: 0 });
    e.setActive(false); rig.settle.vel.y = 0;
    e.pointer("down", 640, 250, "mouse"); expect(rig.settle.vel.y).toBe(0); // 非活跃不接
    e.dispose();
  });

  it("上下文丢失：frame 返回 false → onFail 一次、停 rAF", async () => {
    const g = fakeGL(), R = rafQueue();
    let fails = 0;
    const e = make(g, R, { onFail: () => { fails += 1; } });
    e.setLayout(LAYOUT); await e.load();
    g.lost = true; R.step(16); R.step(32);
    expect(fails).toBe(1); expect(e.isRunning()).toBe(false); expect(R.q.size).toBe(0);
    e.dispose();
  });

  it("资源加载失败 → onFail；加载途中 dispose → 不回调、不报错", async () => {
    const g = fakeGL(), R = rafQueue();
    let fails = 0;
    const bad = make(g, R, { load: async () => { throw new Error("404"); }, onFail: () => { fails += 1; } });
    await bad.load();
    expect(fails).toBe(1);
    bad.dispose();
    let release; const gate = new Promise((r) => { release = r; });
    let readyLate = 0;
    const slow = make(fakeGL(), R, { load: () => gate.then(() => ({})), onReady: () => { readyLate += 1; }, onFail: () => { fails += 1; } });
    const p = slow.load(); slow.dispose(); release(); await p;
    expect(readyLate).toBe(0); expect(fails).toBe(1);
  });

  it("dispose：停循环、释放 GL、移除画布；重复 dispose 幂等；之后的调用全部无害", async () => {
    const g = fakeGL(), R = rafQueue();
    const e = make(g, R);
    e.setLayout(LAYOUT); await e.load();
    e.dispose(); e.dispose();
    expect(g.disposed).toBe(true);
    expect(host.querySelector("canvas")).toBeNull();
    expect(R.q.size).toBe(0);
    expect(() => { e.setLayout(LAYOUT); e.setActive(true); e.pointer("down", 1, 1); e.leave(); }).not.toThrow();
    expect(e.isRunning()).toBe(false);
  });

  it("GL 创建失败返回 null，不往容器里留画布", () => {
    expect(createYuweiStageEngine({ host, gl: () => null })).toBeNull();
    expect(host.querySelector("canvas")).toBeNull();
    expect(createYuweiStageEngine({ host: null })).toBeNull();
  });
});

describe("createYuweiGL 预乘 alpha 管线（假 WebGL 上下文）", () => {
  function fakeContext() {
    const calls = { getContext: [], pixelStorei: [], blendFunc: [], drawElements: 0, drawArrays: [], bufferSubData: 0, deleted: 0, lose: 0 };
    const C = { UNPACK_PREMULTIPLY_ALPHA_WEBGL: 0x9241, ONE: 1, ONE_MINUS_SRC_ALPHA: 0x0303, POINTS: 0, TRIANGLES: 4, COMPILE_STATUS: 1, LINK_STATUS: 2 };
    const gl = new Proxy({ ...C,
      getShaderParameter: () => true, getProgramParameter: () => true, isContextLost: () => false,
      createShader: () => ({}), createProgram: () => ({}), createBuffer: () => ({}), createTexture: () => ({}),
      getUniformLocation: (p, n) => n,
      pixelStorei: (k, v) => calls.pixelStorei.push([k, v]),
      blendFunc: (a, b) => calls.blendFunc.push([a, b]),
      drawElements: () => { calls.drawElements += 1; },
      drawArrays: (mode, first, n) => calls.drawArrays.push([mode, n]),
      bufferSubData: () => { calls.bufferSubData += 1; },
      deleteTexture: () => { calls.deleted += 1; }, deleteBuffer: () => { calls.deleted += 1; }, deleteProgram: () => { calls.deleted += 1; },
      getExtension: () => ({ loseContext: () => { calls.lose += 1; } }),
    }, { get: (t, k) => (k in t ? t[k] : () => {}) });
    const canvas = { width: 0, height: 0, addEventListener: () => {}, removeEventListener: () => {},
      getContext: (type, opts) => { calls.getContext.push([type, opts]); return gl; } };
    return { canvas, calls };
  }
  beforeEach(() => { window.WebGLRenderingContext = function WebGLRenderingContext() {}; });
  afterEach(() => { delete window.WebGLRenderingContext; });

  it("上下文 premultipliedAlpha: true；纹理上传前 UNPACK_PREMULTIPLY_ALPHA_WEBGL = true；混合 ONE, ONE_MINUS_SRC_ALPHA", () => {
    const { canvas, calls } = fakeContext();
    const r = createYuweiGL(canvas);
    expect(r).toBeTruthy();
    expect(calls.getContext[0]).toEqual(["webgl", GL_CONTEXT_OPTS]);
    expect(GL_CONTEXT_OPTS.premultipliedAlpha).toBe(true);
    r.texture({});
    expect(calls.pixelStorei).toContainEqual([0x9241, true]);
    expect(calls.pixelStorei.some(([k, v]) => k === 0x9241 && v === false)).toBe(false);
    const mk = (n) => r.mesh({ n, pos: new Float32Array(2 * n), uv: new Float32Array(2 * n), idx: new Uint16Array([0, 1, 2]) });
    const h4 = mk(4), h5 = mk(4);
    h4.m.deform = YUWEI_LAYERS.find((layer) => layer.key === "L4").deform;
    const before = calls.bufferSubData;
    expect(r.frame({ layout: LAYOUT, dpr: 1, layers: [
      { handle: h4, tex: {}, alpha: 1 }, { handle: h4, tex: {}, alpha: 0.6, shared: true }, { handle: h5, tex: {}, alpha: 0 },
      { handle: h5, tex: {}, alpha: 1 },
    ], dust: { data: new Float32Array(4 * 28), count: 28, after: 0 } })).toBe(true);
    expect(calls.blendFunc).toContainEqual([1, 0x0303]);
    expect(calls.drawElements).toBe(3); // 静止窗栏照画，不重传顶点；alpha 0 的层跳过
    expect(calls.bufferSubData - before).toBe(2); // 只上传 L4 一次顶点 + 金粉一次；共享层不重传
    expect(calls.drawArrays).toContainEqual([0, 28]);
    r.dispose();
    expect(calls.deleted).toBeGreaterThan(0); expect(calls.lose).toBe(1);
  });
  it("拿不到上下文 / 没有 WebGL → null", () => {
    expect(createYuweiGL({ getContext: () => null, addEventListener() {}, removeEventListener() {} })).toBeNull();
    delete window.WebGLRenderingContext;
    expect(createYuweiGL(fakeContext().canvas)).toBeNull();
  });
  it("layoutXf：画布原点与右下角映射到裁剪空间对应角", () => {
    const [sx, sy, tx, ty] = layoutXf({ s: 0.5, ox: -10, oy: 0, cw: 600, ch: 416 });
    expect(0 * sx + tx).toBeCloseTo(2 * -10 / 600 - 1, 9);
    expect(H * sy + ty).toBeCloseTo(1, 9);
  });
});
