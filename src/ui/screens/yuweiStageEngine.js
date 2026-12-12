// 余味酒楼夜窗舞台引擎：把 yuweiRigCore（120Hz 物理）与 yuweiStageGL（WebGL）串起来，
// 对 React 只暴露 setLayout / setActive / setVisible / pointer / leave / dispose / load。
// 渲染循环只在「当前是余味画面 + 页面可见 + 资源就绪」时跑；任何一项不满足立刻停 rAF。
//
// ArtMesh：每层按自身不透明包围盒铺规则网格（全透明的格子剔掉），UV 取原图坐标；每帧把静止顶点交给
// rigCore 的 deformL1…/P1 求变形后位置，写进动态顶点缓冲。L0 夜市楼宇不变形、不缩放，只做 UV 平移视差，
// 待机时偏移为 0；L5 窗栏是一整块静止四边形，任何时候 0px。L4b 闭眼差分不单独建网格，复用 L4a 当帧缓冲。
// 金粉：≤ 28 颗暖灯色点精灵，速度 ≤ 6px/s，飘在窗外夜色里（L0 之后、人物之前），被窗栏自然遮住。
import {
  YUWEI_W as W, YUWEI_H as H, YuweiRig, deformL0, deformL1, deformL2, deformL3, deformL4, deformP1,
} from "./yuweiRigCore.js";
import { createYuweiGL } from "./yuweiStageGL.js";
import { loadImage, uploadMeshTexture } from "./meshTexture.js";

export const YUWEI_DIR = "start-rig-yuwei/";
export const MAX_DUST = 28;
export const MAX_DUST_SPEED = 6; // 画布像素 / 秒
export const MOBILE_DUST = 16;
const TOUCH_GAZE_HOLD = 2.5; // 触屏点按后视线停留秒数，之后缓回正前方

// 绘制顺序即数组顺序。box：该层不透明像素包围盒（[x0, y0, x1, y1]，与 public/start-rig-yuwei/ 原件一致）；
// step：网格边长（画布像素），越靠近细节（脸、挂坠）越密；deform：null 表示静止。
export const YUWEI_LAYERS = Object.freeze([
  { key: "L0", file: "l0_bg.webp", box: [0, 0, W, H], step: 0, deform: null, parallax: true },
  { key: "L1", file: "l1_back_hair.webp", box: [308, 78, 1037, 770], step: 20, deform: deformL1 },
  { key: "L2", file: "l2_torso_silk.webp", box: [248, 247, 1007, 832], step: 14, deform: deformL2 },
  { key: "L3", file: "l3_right_arm.webp", box: [347, 326, 661, 715], step: 12, deform: deformL3 },
  { key: "L4", file: "l4a_head_open.webp", box: [438, 0, 821, 420], step: 10, deform: deformL4 },
  { key: "L5", file: "l5_window_clean.webp", box: [0, 0, W, H], step: 0, deform: null },
  { key: "P1", file: "p1_rail_pendant.webp", box: [626, 643, 691, 832], step: 6, deform: deformP1 },
]);
export const BLINK_FILE = "l4b_blink_eyes.webp";
export const BLINK_OF = "L4";
export const DUST_AFTER = "L0";
const MESH_PAD = 24; // 变形最多推出去十几像素，包围盒四周多留一圈透明边

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
const smooth = (e0, e1, x) => { const t = clamp((x - e0) / (e1 - e0), 0, 1); return t * t * (3 - 2 * t); };

/** 可暂停的 rAF 循环：start / stop 幂等，stop 立刻取消已排的帧，dispose 后不再调度 */
export function createLoop(tick, { raf, caf } = {}) {
  const req = raf || ((cb) => requestAnimationFrame(cb)), cancel = caf || ((id) => cancelAnimationFrame(id));
  let id = 0, last = 0, running = false, disposed = false;
  const frame = (ts) => {
    id = 0;
    if (!running) return;
    const dt = last && Number.isFinite(ts) ? Math.min(0.1, Math.max(0, (ts - last) / 1000)) : 1 / 60;
    last = Number.isFinite(ts) ? ts : 0;
    tick(dt);
    if (running && !id) id = req(frame);
  };
  return {
    start() { if (running || disposed) return; running = true; last = 0; id = req(frame); },
    stop() { running = false; if (id) { cancel(id); id = 0; } },
    dispose() { this.stop(); disposed = true; },
    isRunning: () => running,
  };
}

/**
 * 规则网格 ArtMesh。box 外扩 pad 后夹回画布；keep(col, row) 返回 false 的格子不出三角形（全透明区）。
 * 返回 { key, n, rest, pos, uv, idx, deform }，rest/pos 为画布像素，uv 为 0–1 原图坐标。
 */
export function buildGridMesh({ key, box, step, deform }, { pad = MESH_PAD, keep = null } = {}) {
  const x0 = step ? clamp(box[0] - pad, 0, W) : box[0], y0 = step ? clamp(box[1] - pad, 0, H) : box[1];
  const x1 = step ? clamp(box[2] + pad, 0, W) : box[2], y1 = step ? clamp(box[3] + pad, 0, H) : box[3];
  const cols = step ? Math.max(1, Math.ceil((x1 - x0) / step)) : 1, rows = step ? Math.max(1, Math.ceil((y1 - y0) / step)) : 1;
  const n = (cols + 1) * (rows + 1);
  if (n > 65535) throw new Error(`mesh ${key} too dense`);
  const rest = new Float32Array(2 * n), uv = new Float32Array(2 * n);
  for (let r = 0; r <= rows; r++) {
    const y = r === rows ? y1 : y0 + r * (step || (y1 - y0));
    for (let c = 0; c <= cols; c++) {
      const x = c === cols ? x1 : x0 + c * (step || (x1 - x0)), i = r * (cols + 1) + c;
      rest[2 * i] = x; rest[2 * i + 1] = y; uv[2 * i] = x / W; uv[2 * i + 1] = y / H;
    }
  }
  const tris = [];
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    if (keep && !keep(c, r)) continue;
    const a = r * (cols + 1) + c, b = a + 1, d = a + cols + 1, e = d + 1;
    tris.push(a, b, d, b, e, d);
  }
  return { key, n, cols, rows, rest, pos: Float32Array.from(rest), uv, idx: Uint16Array.from(tris), deform: deform || null };
}

/**
 * 按图层 alpha 剔除全透明格子：把网格范围按原尺寸画进一块 2D 画布，逐格取最大 alpha（竹箸、流苏这种几像素宽的
 * 细线也不会被漏掉）；有一点不透明的格子连同四邻一起保留，变形时边缘不缺口。
 * 没有 2D 画布（jsdom、老浏览器）或读像素失败时返回 null，即不剔除。
 */
export function alphaCellMask(img, mesh, { doc = typeof document !== "undefined" ? document : null } = {}) {
  if (!doc || !img || mesh.cols < 2 || mesh.rows < 2) return null;
  try {
    const x0 = mesh.rest[0], y0 = mesh.rest[1], x1 = mesh.rest[2 * mesh.n - 2], y1 = mesh.rest[2 * mesh.n - 1];
    const w = Math.max(1, Math.round(x1 - x0)), h = Math.max(1, Math.round(y1 - y0));
    const cv = doc.createElement("canvas");
    cv.width = w; cv.height = h;
    const ctx = cv.getContext("2d", { willReadFrequently: true });
    if (!ctx) return null;
    ctx.drawImage(img, x0, y0, w, h, 0, 0, w, h);
    const a = ctx.getImageData(0, 0, w, h).data;
    const sx = w / mesh.cols, sy = h / mesh.rows;
    const on = new Uint8Array(mesh.cols * mesh.rows);
    for (let y = 0; y < h; y++) {
      const r = Math.min(mesh.rows - 1, Math.floor(y / sy));
      for (let x = 0; x < w; x++) {
        if (a[4 * (y * w + x) + 3] > 0) on[r * mesh.cols + Math.min(mesh.cols - 1, Math.floor(x / sx))] = 1;
      }
    }
    cv.width = cv.height = 0;
    return (c, r) => {
      for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
        const cc = c + dc, rr = r + dr;
        if (cc >= 0 && rr >= 0 && cc < mesh.cols && rr < mesh.rows && on[rr * mesh.cols + cc]) return true;
      }
      return false;
    };
  } catch {
    return null; // 跨域污染、内存不够：不剔除，照样能画
  }
}

/** 逐帧顶点：静止网格（L0、L5）不动；其余每个顶点走 rigCore 对应层的 deform */
export function deformMesh(m, out) {
  if (!m.deform || !out) return m.pos;
  for (let i = 0; i < m.n; i++) {
    const p = m.deform(m.rest[2 * i], m.rest[2 * i + 1], out);
    m.pos[2 * i] = p.x; m.pos[2 * i + 1] = p.y;
  }
  return m.pos;
}

/** L0 视差：rigCore 的 deformL0 是整体平移，这里换成 UV 反向平移——画面跟着动，画布边缘不露底 */
export function parallaxUV(out) {
  const p = deformL0(0, 0, out);
  return [-p.x / W, -p.y / H];
}

/**
 * 暖灯金粉：在窗外夜色（region）里慢慢漂。每颗有基础漂移与缓慢摆动，合速度硬夹在 maxSpeed 以内；
 * 出了区域从对边淡入回来。亮度随灯笼明暗（lanternGlow）一起轻轻起伏。
 */
export class DustField {
  constructor({ count = MAX_DUST, rng = Math.random, region = [120, 20, 1130, 640], maxSpeed = MAX_DUST_SPEED } = {}) {
    this.count = clamp(Math.floor(count), 0, MAX_DUST);
    this.rng = rng; this.region = region; this.maxSpeed = Math.min(maxSpeed, MAX_DUST_SPEED);
    this.data = new Float32Array(4 * this.count);
    this.p = Array.from({ length: this.count }, () => this.spawn(true));
    this.t = 0;
  }
  spawn(anywhere) {
    const [x0, y0, x1, y1] = this.region, r = this.rng;
    const ang = -Math.PI / 2 + (r() - 0.5) * 1.6; // 大体向上飘，带一点左右
    const sp = this.maxSpeed * (0.25 + 0.45 * r());
    return {
      x: x0 + r() * (x1 - x0), y: anywhere ? y0 + r() * (y1 - y0) : y1,
      vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp,
      size: 1.2 + 2.2 * r(), base: 0.35 + 0.5 * r(), ph: r() * Math.PI * 2, fq: 0.15 + 0.25 * r(), age: anywhere ? 9 : 0,
      vxNow: 0, vyNow: 0,
    };
  }
  update(dt, glow = 1) {
    this.t += dt;
    const [x0, y0, x1, y1] = this.region, max = this.maxSpeed;
    for (let i = 0; i < this.count; i++) {
      let q = this.p[i];
      const w = Math.sin(this.t * q.fq * 2 * Math.PI + q.ph);
      let vx = q.vx + 0.9 * w, vy = q.vy + 0.5 * Math.cos(this.t * q.fq * 3.1 + q.ph);
      const sp = Math.hypot(vx, vy);
      if (sp > max) { vx *= max / sp; vy *= max / sp; }
      q.vxNow = vx; q.vyNow = vy;
      q.x += vx * dt; q.y += vy * dt; q.age += dt;
      if (q.y < y0 || q.x < x0 - 10 || q.x > x1 + 10) { q = this.p[i] = this.spawn(false); }
      const fade = smooth(0, 2.5, q.age) * smooth(y0, y0 + 60, q.y) * (1 - smooth(y1 - 40, y1, q.y) * (q.age < 2.5 ? 0 : 1));
      const tw = 0.75 + 0.25 * Math.sin(this.t * 1.7 + q.ph * 3);
      this.data.set([q.x, q.y, q.size, clamp(q.base * tw * fade * glow, 0, 1)], 4 * i);
    }
    return this.data;
  }
  /** 当前最快的一颗（测试用：确认从不超速） */
  maxCurrentSpeed() { return this.p.reduce((m, q) => Math.max(m, Math.hypot(q.vxNow, q.vyNow)), 0); }
}

// 发簪、两束流苏、耳坠和栏杆玉佩的高光随各自的网格走，不烘进肤色。
const GLINTS = [
  [547, 92, 9, "tasselVL"], [445, 210, 7, "tasselVL"], [711, 71, 7, "tasselVR"],
  [598, 361, 6, "earVL"], [733, 278, 6, "earVR"], [662, 733, 10, "rail"],
];

function updateGlints(data, out, time) {
  for (let i = 0; i < GLINTS.length; i++) {
    const [x, y, size, key] = GLINTS[i];
    const p = key === "rail" ? deformP1(x, y, out) : deformL4(x, y, out);
    const incidence = Math.cos(time * (1.2 + 0.13 * i) + i * 2.4 + out.pend[key].angle * 17);
    const shine = Math.pow(Math.max(0, incidence), 10);
    data[4 * i] = p.x; data[4 * i + 1] = p.y;
    data[4 * i + 2] = size * (0.45 + shine);
    data[4 * i + 3] = 0.08 + 0.78 * shine;
  }
}

const HEAD_HIT = { c: [635, 255], r: 115 };

/** host：舞台容器。画布每次新建、dispose 时移除——StrictMode 重挂或上下文丢失后不会拿到已 lose 的旧上下文 */
export function createYuweiStageEngine({
  host, base = "/", mobile = false, onReady, onFail, rng = Math.random, loopOpts, gl: glFactory = createYuweiGL, load: loader = loadImage,
} = {}) {
  if (!host || typeof document === "undefined") return null;
  const canvas = document.createElement("canvas");
  canvas.className = "start-live-stage-gl";
  const gl = glFactory(canvas);
  if (!gl) return null;
  host.append(canvas);
  const ctrl = new AbortController();
  const url = (f) => `${base}${YUWEI_DIR}${f}`;
  const S = { layout: null, dpr: 1, active: true, visible: true, ready: false, failed: false, disposed: false };
  let rig = null, dust = null, handles = [], tex = {}, time = 0, gazeResetAt = 0;
  const dustAfter = YUWEI_LAYERS.findIndex((l) => l.key === DUST_AFTER);
  const glints = { data: new Float32Array(GLINTS.length * 4), count: GLINTS.length };

  const loop = createLoop(tick, loopOpts);
  function sync() {
    const run = S.active && S.visible && S.ready && !S.failed && !S.disposed && !!S.layout;
    if (run) loop.start(); else loop.stop();
  }
  function fail(err) {
    if (S.disposed || (err && err.name === "AbortError")) return;
    S.failed = true; sync();
    if (onFail) onFail(err);
  }

  async function load() {
    try {
      const files = [...YUWEI_LAYERS.map((l) => l.file), BLINK_FILE];
      const imgs = await Promise.all(files.map((f) => loader(url(f), ctrl.signal)));
      if (ctrl.signal.aborted || S.disposed) return;
      handles = YUWEI_LAYERS.map((layer, i) => {
        const draft = buildGridMesh(layer);
        const keep = layer.step ? alphaCellMask(imgs[i], draft) : null;
        const m = keep ? buildGridMesh(layer, { keep }) : draft;
        const pair = uploadMeshTexture(gl, m, imgs[i], layer.key === BLINK_OF ? imgs[YUWEI_LAYERS.length] : null);
        tex[layer.key] = pair.base;
        if (pair.blink) tex.blink = pair.blink;
        return gl.mesh(m);
      });
      rig = new YuweiRig({ random: rng });
      dust = new DustField({ count: mobile ? MOBILE_DUST : MAX_DUST, rng });
      S.ready = true;
      if (S.layout) tick(0);
      if (onReady) onReady();
      sync();
    } catch (err) {
      fail(err);
    }
  }

  function tick(dt) {
    if (!S.ready || !S.layout || S.disposed || S.failed) return;
    time += dt;
    if (gazeResetAt && time > gazeResetAt) { rig.pointer(null); gazeResetAt = 0; }
    const out = rig.update(dt);
    for (const h of handles) deformMesh(h.m, out);
    const dustData = dust.update(dt, out.lanternGlow);
    updateGlints(glints.data, out, time);
    const blinkA = smooth(0.15, 0.85, out.blink);
    const layers = [];
    for (const h of handles) {
      const k = h.m.key;
      layers.push({ handle: h, tex: tex[k], alpha: 1, uvOff: k === "L0" ? parallaxUV(out) : null, tint: k === "L0" ? out.lanternGlow : 1, sparks: k === "P1" ? glints : null });
      if (k === BLINK_OF && blinkA > 0) layers.push({ handle: h, tex: tex.blink, alpha: blinkA, shared: true });
    }
    // 闭眼差分插在 L4 后面，金粉的插入位置按 L0 在 layers 里的下标算
    const after = layers.findIndex((l) => l.handle === handles[dustAfter]);
    if (!gl.frame({ layout: S.layout, dpr: S.dpr, layers, dust: { data: dustData, count: dust.count, after } })) {
      fail(new Error("webgl context lost"));
    }
  }

  return {
    setLayout(layout, dpr = 1) {
      S.layout = layout; S.dpr = dpr;
      if (!layout || S.disposed) return;
      gl.resize(layout.cw * dpr, layout.ch * dpr);
      if (S.ready && !loop.isRunning() && !S.failed) tick(0); // 停播时改尺寸也补一帧，不露空画布
      sync();
    },
    setActive(on) { S.active = !!on; sync(); },
    setVisible(on) { S.visible = !!on; sync(); },
    /** kind: "down" | "move"；x, y 为 1248×832 画布坐标 */
    pointer(kind, x, y, type = "mouse") {
      if (!S.ready || S.failed || !S.active || !rig) return;
      const n = { x: clamp((x / W) * 2 - 1, -1, 1), y: clamp((y / H) * 2 - 1, -1, 1) };
      if (kind === "move") { rig.pointer(n); return; }
      if (type !== "mouse") { rig.pointer(n); gazeResetAt = time + TOUCH_GAZE_HOLD; }
      rig.click(); // 全身重心轻沉：肩背下坐、软组织与挂坠跟着荡
      if (Math.hypot(x - HEAD_HIT.c[0], y - HEAD_HIT.c[1]) < HEAD_HIT.r) rig.triggerBlink();
    },
    /** 指针离开窗口：视线与视差缓回正前方 */
    leave() { if (rig && !S.disposed) rig.pointer(null); },
    isRunning: () => loop.isRunning(),
    dispose() {
      if (S.disposed) return;
      S.disposed = true;
      ctrl.abort();
      loop.dispose();
      gl.dispose();
      canvas.remove();
      handles = []; tex = {};
    },
    load,
    // 测试与调试用的只读窥视
    peek: () => ({ ready: S.ready, failed: S.failed, rig, dust, handles }),
  };
}
