// 首页元朵朵花池：一次性准备阶段（离线计算搬到浏览器里，分片让出主线程，不阻塞首屏交互）。
// 输入：public/start-rig/ 的各层图；输出：每层的张量网格（静止顶点、UV、三角索引、蒙皮权重与流场自由度）、
// 84 朵浮花的独立 sprite、湿影 alpha、落花用的身体分区图。每一步之间 await nextSlice() 让出主线程，
// 外部 AbortSignal 一旦中止（组件卸载、切色版）立即停止。全部纯计算，渲染在 yuanStageGL / yuanStageOverlay。
import {
  W, H, ANCHORS, BONES, BONE_INDEX, distanceTo, signedDistance, smoothstep, weightsL5, weightsArm,
  sleeveWeight, faceFeatureWeight, breastWeights, segmentSprites, classifySprite, bodyUV,
} from "./yuanduoduoRigCore.js";

const NB = BONES.length;
export const RIG_DIR = "start-rig/";
// 绘制顺序（由下到上）；L0 水池与 L7b 眨眼贴片单独处理，L9 花层走 2D overlay
export const RIG_LAYERS = Object.freeze([
  { key: "L1", file: "l1-skirt.webp", coarse: 22, flow: { amp: 3.0, speed: 0.2, seed: 11 } },
  { key: "L2", file: "l2-backrib.webp", coarse: 18, flow: { amp: 3.0, speed: 0.26, seed: 23 } },
  { key: "L3", file: "l3-hair.webp", coarse: 18, flow: { amp: 2.6, speed: 0.22, seed: 37 } },
  { key: "L4a", file: "l4a-arm-l.webp", coarse: 12, flow: { amp: 1.2, speed: 0.2, seed: 41 } },
  { key: "L4b", file: "l4b-arm-r.webp", coarse: 12, flow: null },
  { key: "L5", file: "l5-torso.webp", coarse: 14, dense: 7, flow: null },
  { key: "L6", file: "l6-frontrib.webp", coarse: 18, flow: { amp: 3.5, speed: 0.28, seed: 53 } },
  { key: "L7", file: "l7-head.webp", coarse: 10, flow: null },
]);
export const EXTRA_FILES = Object.freeze({ bg: "l0-bg.webp", video: "l0-loop.mp4", blink: "l7b-blink.webp", flowers: "l9-flowers.webp" });
export const PETAL_FILES = Object.freeze(Array.from({ length: 8 }, (_, i) => `petals/petal_${i}.webp`));
export const Q = 4; // 落花身体分区图与湿影的降采样倍数

/** 让出主线程：有 requestIdleCallback 用它（最多等 120 ms），否则下一帧 */
export function nextSlice() {
  return new Promise((resolve) => {
    if (typeof requestIdleCallback === "function") requestIdleCallback(() => resolve(), { timeout: 120 });
    else setTimeout(resolve, 16);
  });
}

export function loadImage(url) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = "async";
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`load failed: ${url}`));
    img.src = url;
  });
}

/* ── 半分辨率场：距离场在 624×416 上算，采样时 ×2 还原成 1248 像素单位，计算量降到 1/4 ── */
const HW = W >> 1, HH = H >> 1;
function halfAlpha(a8) {
  const o = new Float32Array(HW * HH);
  for (let y = 0; y < HH; y++) for (let x = 0; x < HW; x++) {
    const i = 2 * y * W + 2 * x;
    o[y * HW + x] = (a8[i] + a8[i + 1] + a8[i + W] + a8[i + W + 1]) / 1020;
  }
  return o;
}
export function sampleHalf(f, x, y) {
  const fx = Math.min(HW - 1.001, Math.max(0, x * 0.5 - 0.25)), fy = Math.min(HH - 1.001, Math.max(0, y * 0.5 - 0.25));
  const x0 = fx | 0, y0 = fy | 0, tx = fx - x0, ty = fy - y0, i = y0 * HW + x0;
  return (1 - ty) * ((1 - tx) * f[i] + tx * f[i + 1]) + ty * ((1 - tx) * f[i + HW] + tx * f[i + HW + 1]);
}
function seamBandHalf(ha, hb) {
  const ov = new Uint8Array(HW * HH);
  for (let i = 0; i < ov.length; i++) ov[i] = ha[i] >= 0.5 && hb[i] >= 0.5 ? 1 : 0;
  const d = distanceTo(ov, HW, HH), m = new Float32Array(HW * HH);
  for (let i = 0; i < m.length; i++) m[i] = 1 - smoothstep(12, 24, d[i] * 2);
  return m;
}
function sdHalf(ha) { const sd = signedDistance(ha, HW, HH); for (let i = 0; i < sd.length; i++) sd[i] *= 2; return sd; }

/* ── 自适应张量网格：密区（胸区）步长 7 px，外部粗步长；张量积网格没有 T 形接缝，不会裂 ── */
export function axisStops(lo, hi, coarse, dense = []) {
  const out = [lo];
  let x = lo;
  while (x < hi) {
    let st = coarse;
    for (const [a, b, s] of dense) if (x + 0.5 >= a && x + 0.5 < b) st = Math.min(st, s);
    for (const [a, , s] of dense) if (x < a && x + st > a) st = Math.max(s, a - x); // 进密区前对齐边界
    x = Math.min(hi, x + st);
    out.push(x);
  }
  return out;
}
export function bboxOf(a8, w = W, h = H, thr = 3) {
  let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let y = 0; y < h; y++) for (let x = 0, i = y * w; x < w; x++, i++) if (a8[i] > thr) {
    if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
  }
  return x1 < 0 ? null : [x0, y0, x1 + 1, y1 + 1];
}
function occupancy(a8) {
  const bw = Math.ceil(W / 8), bh = Math.ceil(H / 8), occ = new Uint8Array(bw * bh);
  for (let y = 0; y < H; y++) for (let x = 0, i = y * W; x < W; x++, i++) if (a8[i] > 3) occ[(y >> 3) * bw + (x >> 3)] = 1;
  return { occ, bw, bh };
}
/** a8：该层 alpha（Uint8，W×H）。只为含非透明像素的格子出三角形，并压掉没用到的顶点 */
export function buildMesh(a8, coarse, denseBox = null, denseStep = 7) {
  const bb = bboxOf(a8);
  if (!bb) return null;
  const x0 = Math.max(0, bb[0] - 2), y0 = Math.max(0, bb[1] - 2), x1 = Math.min(W, bb[2] + 2), y1 = Math.min(H, bb[3] + 2);
  const dx = denseBox ? [[denseBox[0] - 8, denseBox[2] + 8, denseStep]] : [];
  const dy = denseBox ? [[denseBox[1] - 8, denseBox[3] + 8, denseStep]] : [];
  const xs = axisStops(x0, x1, coarse, dx), ys = axisStops(y0, y1, coarse, dy);
  const { occ, bw } = occupancy(a8), cols = xs.length, remap = new Int32Array(cols * ys.length).fill(-1);
  const tris = [], verts = [];
  const vid = (c, r) => {
    const k = r * cols + c;
    if (remap[k] < 0) { remap[k] = verts.length / 2; verts.push(xs[c], ys[r]); }
    return remap[k];
  };
  for (let r = 0; r + 1 < ys.length; r++) for (let c = 0; c + 1 < cols; c++) {
    let on = false;
    for (let by = ys[r] >> 3; !on && by <= (Math.ceil(ys[r + 1]) - 1) >> 3; by++)
      for (let bx = xs[c] >> 3; bx <= (Math.ceil(xs[c + 1]) - 1) >> 3; bx++) if (occ[by * bw + bx]) { on = true; break; }
    if (!on) continue;
    const a = vid(c, r), b = vid(c + 1, r), d = vid(c, r + 1), e = vid(c + 1, r + 1);
    tris.push(a, b, d, b, e, d);
  }
  const rest = new Float32Array(verts), n = rest.length / 2, uv = new Float32Array(n * 2);
  for (let i = 0; i < n; i++) { uv[2 * i] = rest[2 * i] / W; uv[2 * i + 1] = rest[2 * i + 1] / H; }
  return { rest, uv, idx: new Uint16Array(tris), n, pos: new Float32Array(n * 2), tmp: new Float32Array(n * 2) };
}

/* ── 权重与流场自由度（每层一套规则，身体各层共享 rigCore 的接缝规则，零台阶） ── */
const dist = (x, y, p) => Math.hypot(x - p[0], y - p[1]);
function armInfluence(x, y, side) {
  const S = ANCHORS["shoulder" + side], Wr = ANCHORS["wrist" + side];
  const ax = Wr[0] - S[0], ay = Wr[1] - S[1], len = Math.hypot(ax, ay);
  const t = ((x - S[0]) * ax + (y - S[1]) * ay) / (len * len), perp = Math.abs(((x - S[0]) * ay - (y - S[1]) * ax) / len);
  return (1 - smoothstep(45, 120, perp)) * smoothstep(0.12, 0.3, t) * (1 - smoothstep(1.05, 1.25, t));
}
/** 各层顶点的自由度（越大越跟水流走），也用于贴在后发上的花瓣 */
export const FREE = {
  L1: (x, y) => { const { u, v } = bodyUV(x, y); return Math.max(smoothstep(70, 260, Math.abs(u)), smoothstep(260, 480, v)); },
  L2: (x, y) => smoothstep(30, 220, dist(x, y, ANCHORS.pelvis)),
  L3: (x, y) => smoothstep(70, 280, dist(x, y, ANCHORS.headPivot)),
  L4a: (x, y) => 0.5 * sleeveWeight(x, y, "L"),
  L6: (x, y) => smoothstep(30, 220, dist(x, y, ANCHORS.pelvis)),
};
function boneWeights(key, x, y, f) {
  if (key === "L5") return weightsL5(x, y, f);
  if (key === "L4a") return weightsArm(x, y, "L");
  if (key === "L4b") return weightsArm(x, y, "R");
  const w = new Float32Array(NB);
  if (key === "L7") { w[BONE_INDEX.head] = 1; return w; }
  if (key === "L3") { const hd = 1 - 0.65 * smoothstep(80, 300, dist(x, y, ANCHORS.headPivot)); w[BONE_INDEX.head] = hd; w[BONE_INDEX.floatRoot] = 1 - hd; return w; }
  if (key === "L2" || key === "L6") { const c = 1 - smoothstep(110, 150, bodyUV(x, y).v); w[BONE_INDEX.chest] = c; w[BONE_INDEX.pelvis] = 1 - c; return w; }
  // L1 裙床含广袖：袖子一带跟臂骨走，其余挂骨盆
  const iL = armInfluence(x, y, "L"), iR = 0.6 * armInfluence(x, y, "R") * (1 - iL);
  const wl = weightsArm(x, y, "L"), wr = weightsArm(x, y, "R");
  for (let b = 0; b < NB; b++) w[b] = iL * wl[b] + iR * wr[b];
  w[BONE_INDEX.pelvis] += 1 - iL - iR;
  return w;
}

/* ── 读图：一张复用的工作画布取 alpha（Uint8）或整份 RGBA ── */
function makeReader() {
  const c = document.createElement("canvas");
  c.width = W; c.height = H;
  const ctx = c.getContext("2d", { willReadFrequently: true });
  return (img) => { ctx.clearRect(0, 0, W, H); ctx.drawImage(img, 0, 0, W, H); return ctx.getImageData(0, 0, W, H).data; };
}
const alpha8 = (rgba) => { const a = new Uint8Array(W * H); for (let i = 0; i < a.length; i++) a[i] = rgba[i * 4 + 3]; return a; };
const mask01 = (a8) => { const m = new Uint8Array(a8.length); for (let i = 0; i < m.length; i++) m[i] = a8[i] > 127 ? 1 : 0; return m; };

function buildFlowerSprites(rgba, items, label) {
  return items.map((s) => {
    const x0 = Math.max(0, s.bbox[0] - 2), y0 = Math.max(0, s.bbox[1] - 2), x1 = Math.min(W - 1, s.bbox[2] + 2), y1 = Math.min(H - 1, s.bbox[3] + 2);
    const w = x1 - x0 + 1, h = y1 - y0 + 1, c = document.createElement("canvas");
    c.width = w; c.height = h;
    const ctx = c.getContext("2d"), img = ctx.createImageData(w, h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = (y0 + y) * W + x0 + x;
      if (label[i] !== s.id) continue;
      const k = (y * w + x) * 4;
      img.data[k] = rgba[i * 4]; img.data[k + 1] = rgba[i * 4 + 1]; img.data[k + 2] = rgba[i * 4 + 2]; img.data[k + 3] = rgba[i * 4 + 3];
    }
    ctx.putImageData(img, 0, 0);
    return { canvas: c, ox: s.cx - x0, oy: s.cy - y0 };
  });
}

/** 湿影：身体并集逐级缩小再放大就是天然柔边，WebGL 线性采样放大到画布 */
function buildShadow(imgs) {
  const mk = (w, h) => { const c = document.createElement("canvas"); c.width = w; c.height = h; return c; };
  const a = mk(W / Q, H / Q), b = mk(W / 16, H / 16), out = mk(W / 8, H / 8);
  const actx = a.getContext("2d");
  for (const img of imgs) actx.drawImage(img, 0, 0, a.width, a.height);
  b.getContext("2d").drawImage(a, 0, 0, b.width, b.height);
  const octx = out.getContext("2d");
  octx.imageSmoothingQuality = "high";
  octx.drawImage(b, 0, 0, out.width, out.height);
  return out;
}

/** 落花与点击用的身体分区图（1/4 分辨率）：0 水面、1 裙床、2 左臂、3 右臂、4 躯干、5 头 */
export const ZONE = Object.freeze({ water: 0, skirt: 1, armL: 2, armR: 3, torso: 4, head: 5 });
function buildZones(a) {
  const zw = W / Q, zh = H / Q, z = new Uint8Array(zw * zh);
  const order = [["L1", 1], ["L4a", 2], ["L4b", 3], ["L5", 4], ["L7", 5]];
  for (let y = 0; y < zh; y++) for (let x = 0; x < zw; x++) {
    const i = (y * Q + 2) * W + x * Q + 2;
    for (const [k, v] of order) if (a[k][i] > 127) z[y * zw + x] = v;
  }
  return { z, zw, zh, at: (x, y) => { const X = Math.floor(x / Q), Y = Math.floor(y / Q); return X < 0 || Y < 0 || X >= zw || Y >= zh ? 0 : z[Y * zw + X]; } };
}

/**
 * 主流程。images：{ L1..L7, blink, flowers } 已解码的 Image；signal：AbortSignal。
 * 返回 { meshes, fieldsAt, zones, shadow, flowers: { sprites, art } }。
 */
export async function prepareStage(images, { signal, slice = nextSlice } = {}) {
  const step = async () => { await slice(); if (signal && signal.aborted) throw new DOMException("aborted", "AbortError"); };
  const read = makeReader(), a = {};
  for (const { key } of RIG_LAYERS) { a[key] = alpha8(read(images[key])); await step(); }

  const h5 = halfAlpha(a.L5), h7 = halfAlpha(a.L7), h4a = halfAlpha(a.L4a), h4b = halfAlpha(a.L4b);
  const sd5 = sdHalf(h5); await step();
  const sd7 = sdHalf(h7); await step();
  const bL = seamBandHalf(h4a, h5), bR = seamBandHalf(h4b, h5); await step();
  const fieldsAt = (x, y) => ({ sdL5: sampleHalf(sd5, x, y), sdL7: sampleHalf(sd7, x, y), bandL: sampleHalf(bL, x, y), bandR: sampleHalf(bR, x, y) });

  const meshes = [];
  for (const L of RIG_LAYERS) {
    const m = buildMesh(a[L.key], L.coarse, L.key === "L5" ? ANCHORS.bustBox : null, L.dense || 7);
    if (!m) continue;
    m.key = L.key; m.flow = L.flow; m.weights = new Float32Array(m.n * NB);
    m.free = L.flow && FREE[L.key] ? new Float32Array(m.n) : null;
    if (L.key === "L5") m.breast = new Float32Array(m.n * 2);
    if (L.key === "L7") m.face = new Float32Array(m.n);
    for (let i = 0; i < m.n; i++) {
      const x = m.rest[2 * i], y = m.rest[2 * i + 1], f = fieldsAt(x, y);
      m.weights.set(boneWeights(L.key, x, y, f), i * NB);
      if (m.free) m.free[i] = FREE[L.key](x, y);
      if (m.breast) m.breast.set(breastWeights(x, y, f), 2 * i);
      if (m.face) m.face[i] = faceFeatureWeight(x, y, f.sdL7);
    }
    meshes.push(m);
    await step();
  }

  // 花层：连通域切分 → 按所压图层分组挂骨 → 每朵一张独立小图（只拷自己连通域的像素，邻花不重影）
  const rgba9 = read(images.flowers), l9 = new Float32Array(W * H);
  for (let i = 0; i < l9.length; i++) l9[i] = rgba9[i * 4 + 3] / 255;
  await step();
  const seg = segmentSprites(l9, W, H); await step();
  const layers = { L3: mask01(a.L3), L4a: mask01(a.L4a), L4b: mask01(a.L4b), L5: mask01(a.L5), L6: mask01(a.L6), L7: mask01(a.L7) };
  const body = new Uint8Array(W * H);
  for (let i = 0; i < body.length; i++) body[i] = a.L1[i] > 127 || a.L4a[i] > 127 || a.L4b[i] > 127 || a.L5[i] > 127 || a.L7[i] > 127 ? 1 : 0;
  const bodySD = distanceTo(body, W, H); await step();
  const sprites = seg.sprites.map((s) => ({ ...s, ...classifySprite(s, seg.label, l9, layers, bodySD, W) }));
  const art = buildFlowerSprites(rgba9, sprites, seg.label); await step();

  const zones = buildZones(a);
  const shadow = buildShadow([images.L1, images.L4a, images.L4b, images.L5]);
  return { meshes, fieldsAt, zones, shadow, flowers: { sprites, art } };
}
