// 曲措 · Live2D 式共享动画套件（PR-1 RIG-KIT）
// 固定步长 + 渲染插值、零分配物理（弹簧、单摆、分节链）、One-Euro 指针滤波、按 alpha 剔除的网格、WebGL2 GPU 蒙皮渲染器。
// 坐标一律为原画布像素；热循环内不分配对象。
export const TAU = Math.PI * 2;
export const DEG = Math.PI / 180;
export const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
export const smooth = (e0, e1, x) => { const t = clamp((x - e0) / (e1 - e0), 0, 1); return t * t * (3 - 2 * t); };
export const soft = (x, A) => A * Math.tanh(x / A);
export const lerp = (a, b, t) => a + (b - a) * t;

/** 固定步长累加器：advance 返回渲染插值系数 alpha∈[0,1)；dt 截断 0.1s，单帧最多 maxSteps 步 */
export class FixedStep {
  constructor(hz = 120, maxSteps = 8) { this.h = 1 / hz; this.max = maxSteps; this.acc = 0; }
  advance(dt, step) {
    this.acc += clamp(dt, 0, 0.1);
    let n = 0;
    while (this.acc >= this.h && n < this.max) { step(this.h); this.acc -= this.h; n++; }
    if (n === this.max) this.acc = 0;
    return this.acc / this.h;
  }
  reset() { this.acc = 0; }
}

/** 一维二阶弹簧：x'' = -w²x - 2ζw x' + drive */
export class Spring {
  constructor(f, zeta) { this.w = TAU * f; this.z = zeta; this.x = 0; this.v = 0; }
  step(drive, h) {
    const w = this.w;
    this.v += (-w * w * this.x - 2 * this.z * w * this.v + drive) * h;
    this.x += this.v * h;
  }
  kick(dv) { this.v += dv; }
  reset() { this.x = 0; this.v = 0; }
}

/** 单摆：枢轴加速度 (ax, ay) 与风驱动，角度经 tanh 软截断；loDeg/hiDeg 为两侧上限 */
export class Pendulum {
  constructor(L, f, zeta, capDeg, windDeg = 0.6, seed = 0) {
    this.L = L; this.w0 = TAU * f; this.z = zeta; this.cap = capDeg * DEG; this.wind = windDeg * DEG; this.ph = seed;
    this.th = 0; this.om = 0;
  }
  step(ax, ay, t, h, R = 1) {
    const w2 = this.w0 * this.w0;
    const wind = R * this.wind * w2 * (0.7 * Math.sin(0.82 * t + this.ph) + 0.3 * Math.sin(2.3 * t + 2 * this.ph));
    const a = -((w2 * this.L + ay) * Math.sin(this.th) + ax * Math.cos(this.th)) / this.L - 2 * this.z * this.w0 * this.om + wind;
    this.om += a * h; this.th += this.om * h;
  }
  get angle() { return soft(this.th, this.cap); }
  reset() { this.th = 0; this.om = 0; }
}

/** 分节链：每节一个角弹簧；第一节由根部加速度驱动，后节由前一节的角加速度驱动，形成梢部滞后 */
export class Chain {
  constructor(lengths, freqs, zeta, capsDeg, gain = 1) {
    this.n = lengths.length; this.L = lengths.slice(); this.s = freqs.map((f) => new Spring(f, zeta));
    this.cap = capsDeg.map((c) => c * DEG); this.gain = gain; this.prevV = new Float64Array(this.n);
  }
  step(ax, ay, h) {
    let drive = -(ax * 0.9 + ay * 0.15) / this.L[0] * this.gain;
    for (let i = 0; i < this.n; i++) {
      const s = this.s[i];
      const v0 = s.v; s.step(drive, h);
      const angAcc = (s.v - v0) / h;
      drive = -0.55 * angAcc;
    }
  }
  angle(i) { return soft(this.s[i].x, this.cap[i]); }
  reset() { for (const s of this.s) s.reset(); }
}

/** 加速度跟踪：二阶差分 + 一阶平滑，零分配 */
export class AccTracker {
  constructor() { this.ok = 0; this.x0 = 0; this.y0 = 0; this.x1 = 0; this.y1 = 0; this.ax = 0; this.ay = 0; }
  push(x, y, h) {
    if (this.ok >= 2) {
      const rx = (x - 2 * this.x1 + this.x0) / (h * h), ry = (y - 2 * this.y1 + this.y0) / (h * h);
      this.ax = this.ax * 0.7 + rx * 0.3; this.ay = this.ay * 0.7 + ry * 0.3;
    } else this.ok++;
    this.x0 = this.x1; this.y0 = this.y1; this.x1 = x; this.y1 = y;
  }
  reset() { this.ok = 0; this.ax = this.ay = 0; }
}

/** One-Euro 滤波（Casiez 2012）：静止时抑制抖动，快速移动时减小延迟 */
export class OneEuro {
  constructor(minCutoff = 1.0, beta = 0.007, dCutoff = 1.0) {
    this.mc = minCutoff; this.beta = beta; this.dc = dCutoff; this.x = null; this.dx = 0;
  }
  static a(cut, dt) { const r = TAU * cut * dt; return r / (r + 1); }
  filter(v, dt) {
    if (this.x === null) { this.x = v; return v; }
    const d = (v - this.x) / Math.max(dt, 1e-4);
    this.dx += OneEuro.a(this.dc, dt) * (d - this.dx);
    const cut = this.mc + this.beta * Math.abs(this.dx);
    this.x += OneEuro.a(cut, dt) * (v - this.x);
    return this.x;
  }
  reset() { this.x = null; this.dx = 0; }
}

// ---------- 2×3 仿射：[a, b, c, d, tx, ty]，x' = a x + c y + tx，y' = b x + d y + ty ----------
export function setRot(m, o, theta, px, py, tx = 0, ty = 0) {
  const c = Math.cos(theta), s = Math.sin(theta);
  m[o] = c; m[o + 1] = s; m[o + 2] = -s; m[o + 3] = c;
  m[o + 4] = px + tx - (c * px - s * py); m[o + 5] = py + ty - (s * px + c * py);
}
/** out[o] = A[ia] ∘ B[ib]（先 B 后 A），允许 out 与输入同一数组但不同槽位 */
export function mul(out, o, A, ia, B, ib) {
  const a = A[ia], b = A[ia + 1], c = A[ia + 2], d = A[ia + 3], e = A[ia + 4], f = A[ia + 5];
  const a2 = B[ib], b2 = B[ib + 1], c2 = B[ib + 2], d2 = B[ib + 3], e2 = B[ib + 4], f2 = B[ib + 5];
  out[o] = a * a2 + c * b2; out[o + 1] = b * a2 + d * b2;
  out[o + 2] = a * c2 + c * d2; out[o + 3] = b * c2 + d * d2;
  out[o + 4] = a * e2 + c * f2 + e; out[o + 5] = b * e2 + d * f2 + f;
}
export const applyX = (M, o, x, y) => M[o] * x + M[o + 2] * y + M[o + 4];
export const applyY = (M, o, x, y) => M[o + 1] * x + M[o + 3] * y + M[o + 5];

/**
 * 按 alpha 剔除的规则网格。alphaAt(x, y) 给出画布坐标处 0–255 的 alpha；
 * weightFn(x, y, bi, bw, ex) 写入 4 个骨骼索引、4 个权重、4 个附加场权重。
 * pins：必须落在顶点上的枢轴（加入网格线）。
 */
export function buildMesh({ box, step, texBox, alphaAt, weightFn, pins = [] }) {
  const [x0, y0, x1, y1] = box;
  const lines = (a, b, st, extra) => {
    const s = new Set(); for (let v = a; v < b; v += st) s.add(Math.round(v)); s.add(b);
    for (const e of extra) if (e > a && e < b) s.add(Math.round(e));
    return [...s].sort((p, q) => p - q);
  };
  const xs = lines(x0, x1, step, pins.map((p) => p[0])), ys = lines(y0, y1, step, pins.map((p) => p[1]));
  const nx = xs.length, ny = ys.length, n = nx * ny;
  const pos = new Float32Array(2 * n), uv = new Float32Array(2 * n), bi = new Float32Array(4 * n), bw = new Float32Array(4 * n), ex = new Float32Array(4 * n);
  const [tx0, ty0, tx1, ty1] = texBox;
  const tb = new Float32Array(4), tw = new Float32Array(4), te = new Float32Array(4);
  for (let r = 0; r < ny; r++) for (let c = 0; c < nx; c++) {
    const i = r * nx + c, x = xs[c], y = ys[r];
    pos[2 * i] = x; pos[2 * i + 1] = y;
    uv[2 * i] = (x - tx0) / (tx1 - tx0); uv[2 * i + 1] = (y - ty0) / (ty1 - ty0);
    tb.fill(0); tw.fill(0); te.fill(0); weightFn(x, y, tb, tw, te);
    bi.set(tb, 4 * i); bw.set(tw, 4 * i); ex.set(te, 4 * i);
  }
  const keep = (c, r) => {
    const xa = xs[c], xb = xs[c + 1], ya = ys[r], yb = ys[r + 1];
    for (let k = 0; k < 9; k++) { // 格内 3×3 采样，加四邻扩张由 pad 保证
      const x = xa + (xb - xa) * ((k % 3) / 2), y = ya + (yb - ya) * (Math.floor(k / 3) / 2);
      if (alphaAt(x, y) > 0) return true;
    }
    return false;
  };
  const on = new Uint8Array((nx - 1) * (ny - 1));
  for (let r = 0; r < ny - 1; r++) for (let c = 0; c < nx - 1; c++) on[r * (nx - 1) + c] = keep(c, r) ? 1 : 0;
  const tris = [], edges = [];
  for (let r = 0; r < ny - 1; r++) for (let c = 0; c < nx - 1; c++) {
    let any = 0;
    for (let dr = -1; dr <= 1 && !any; dr++) for (let dc = -1; dc <= 1; dc++) {
      const rr = r + dr, cc = c + dc;
      if (rr >= 0 && cc >= 0 && rr < ny - 1 && cc < nx - 1 && on[rr * (nx - 1) + cc]) { any = 1; break; }
    }
    if (!any) continue;
    const a = r * nx + c, b = a + 1, d = a + nx, e = d + 1;
    tris.push(a, b, d, b, e, d); edges.push(a, b, a, d, b, d);
  }
  if (n > 65535) throw new Error('mesh too dense');
  return { n, pos, uv, bi, bw, ex, idx: Uint16Array.from(tris), edges: Uint16Array.from(edges) };
}

/** 收集若干 (骨骼, 权重)，保留最大 4 个并归一化，写入 bi/bw */
export function packWeights(list, bi, bw) {
  list.sort((p, q) => q[1] - p[1]);
  let sum = 0; const k = Math.min(4, list.length);
  for (let i = 0; i < k; i++) sum += list[i][1];
  for (let i = 0; i < 4; i++) { bi[i] = i < k ? list[i][0] : 0; bw[i] = i < k && sum > 0 ? list[i][1] / sum : 0; }
  if (sum === 0) { bi[0] = 0; bw[0] = 1; }
}

// ---------- WebGL2 渲染器 ----------
const VS = `#version 300 es
precision highp float;
layout(location=0) in vec2 aPos; layout(location=1) in vec2 aUV;
layout(location=2) in vec4 aBi; layout(location=3) in vec4 aBw; layout(location=4) in vec4 aEx;
uniform vec4 uBA[32]; uniform vec2 uBT[32]; uniform vec2 uEx[4]; uniform vec4 uXf;
out vec2 vUV;
vec2 xf(int i, vec2 p){ vec4 a=uBA[i]; return vec2(a.x*p.x+a.z*p.y, a.y*p.x+a.w*p.y)+uBT[i]; }
void main(){
  vec2 p = aBw.x*xf(int(aBi.x),aPos) + aBw.y*xf(int(aBi.y),aPos) + aBw.z*xf(int(aBi.z),aPos) + aBw.w*xf(int(aBi.w),aPos);
  p += aEx.x*uEx[0] + aEx.y*uEx[1] + aEx.z*uEx[2] + aEx.w*uEx[3];
  vec2 c = p*uXf.xy + uXf.zw; gl_Position = vec4(c.x, -c.y, 0.0, 1.0); vUV = aUV;
}`;
const FS = `#version 300 es
precision highp float;
in vec2 vUV; uniform sampler2D uTex; uniform float uAlpha; uniform vec4 uFlat; out vec4 o;
void main(){ vec4 c = texture(uTex, vUV); o = uFlat.a > 0.0 ? uFlat : c * uAlpha; }`;

function compile(gl, type, src) {
  const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) { const log = gl.getShaderInfoLog(s); gl.deleteShader(s); throw new Error(log); }
  return s;
}
export function program(gl, vs, fs, uniforms) {
  const p = gl.createProgram();
  gl.attachShader(p, compile(gl, gl.VERTEX_SHADER, vs)); gl.attachShader(p, compile(gl, gl.FRAGMENT_SHADER, fs));
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
  const u = {}; for (const n of uniforms) u[n] = gl.getUniformLocation(p, n);
  return { p, u };
}

/** 画布像素 → 裁剪空间（y 在着色器里翻转） */
export const layoutXf = (L) => [2 * L.s / L.cw, 2 * L.s / L.ch, 2 * L.ox / L.cw - 1, 2 * L.oy / L.ch - 1];

export function createSkinRenderer(canvas) {
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, premultipliedAlpha: true, powerPreference: 'low-power' });
  if (!gl) return null;
  const P = program(gl, VS, FS, ['uBA', 'uBT', 'uEx', 'uXf', 'uTex', 'uAlpha', 'uFlat']);
  const res = new Set();
  function texture(img) {
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    res.add({ t, kind: 'tex' }); return t;
  }
  function mesh(m) {
    const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
    const buf = (data, loc, size) => {
      const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
      gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, size, gl.FLOAT, false, 0, 0); res.add({ b, kind: 'buf' });
    };
    buf(m.pos, 0, 2); buf(m.uv, 1, 2); buf(m.bi, 2, 4); buf(m.bw, 3, 4); buf(m.ex, 4, 4);
    const ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, m.idx, gl.STATIC_DRAW);
    gl.bindVertexArray(null);
    const vaoE = gl.createVertexArray(); gl.bindVertexArray(vaoE);
    buf(m.pos, 0, 2); buf(m.uv, 1, 2); buf(m.bi, 2, 4); buf(m.bw, 3, 4); buf(m.ex, 4, 4);
    const eb = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, eb); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, m.edges, gl.STATIC_DRAW);
    gl.bindVertexArray(null);
    return { vao, vaoE, count: m.idx.length, ecount: m.edges.length };
  }
  function resize(w, h) {
    if (canvas.width !== w) canvas.width = w; if (canvas.height !== h) canvas.height = h; gl.viewport(0, 0, w, h);
  }
  const flat0 = new Float32Array(4);
  /** 绘制一个蒙皮层；BA/BT 为全部骨骼的线性部分与平移，EX 为 4 个附加场位移 */
  function draw(h, tex, xf, BA, BT, EX, alpha = 1, wire = null) {
    gl.useProgram(P.p);
    gl.uniform4fv(P.u.uXf, xf); gl.uniform4fv(P.u.uBA, BA); gl.uniform2fv(P.u.uBT, BT); gl.uniform2fv(P.u.uEx, EX);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex); gl.uniform1i(P.u.uTex, 0);
    gl.uniform1f(P.u.uAlpha, alpha); gl.uniform4fv(P.u.uFlat, flat0);
    gl.bindVertexArray(h.vao); gl.drawElements(gl.TRIANGLES, h.count, gl.UNSIGNED_SHORT, 0);
    if (wire) { gl.uniform4fv(P.u.uFlat, wire); gl.bindVertexArray(h.vaoE); gl.drawElements(gl.LINES, h.ecount, gl.UNSIGNED_SHORT, 0); }
    gl.bindVertexArray(null);
  }
  function begin(r, g, b) {
    gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.clearColor(r, g, b, 1); gl.clear(gl.COLOR_BUFFER_BIT);
  }
  function dispose() {
    for (const r of res) { if (r.kind === 'tex') gl.deleteTexture(r.t); else gl.deleteBuffer(r.b); }
    res.clear(); const ext = gl.getExtension('WEBGL_lose_context'); if (ext) ext.loseContext();
  }
  return { gl, texture, mesh, resize, draw, begin, dispose };
}
