/**
 * 天都·曲措 首页主视觉「元朵朵花池」rig 核心 v2
 * 坐标系：1248×832，原点左上，x 向右，y 向下，单位 px（与实拆素材一致）
 * 框架无关：只计算骨骼矩阵、顶点位置、sprite 变换、粒子状态与 shader 参数；
 * 渲染层（PixiJS / 原生 WebGL / Canvas 2D）负责把结果写回各自的缓冲。
 */

export const W = 1248, H = 832;

/* ============================================================
 * 0. 锚点：目测换算值，误差约 ±6 px。上线前用 calibrateAnchors() 的实测值覆盖。
 * ============================================================ */
export const ANCHORS = {
  floatRoot: [626, 468],   // 浮水整体漂移枢轴（人物质心附近）
  pelvis: [662, 542],      // 腰结实测中心
  chestPivot: [654, 498],  // 腰封上缘中点，呼吸以此向上扩张
  neckRoot: [624, 338],    // 颈根（锁骨/项圈中点实测）
  headPivot: [615, 294],   // 颈中下颌后方（实测 L7∩L5 校准）
  shoulderL: [520, 381], elbowL: [342, 530], wristL: [185, 672], fingerL: [125, 745], // 画面左臂（实测 L4a∩L5 校准）
  shoulderR: [734, 327], elbowR: [888, 250], wristR: [1040, 175], fingerR: [1095, 130], // 画面右臂（实测 L4b∩L5 校准，腕钉石栏）
  eyeL: [562, 226], eyeR: [626, 212],
  faceROI: { c: [592, 224], rx: 64, ry: 74 },
  breastL: [610, 442], breastR: [682, 424],       // 胸部软体视觉中心（实测红抹胸区域）
  bustBox: [545, 378, 735, 496],                   // 胸区包围盒 x0,y0,x1,y1
  tasselRoot: [1194, 163],
};

/* ============================================================
 * 1. 基础数学
 * ============================================================ */
export const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
export const smoothstep = (e0, e1, x) => { const t = clamp((x - e0) / (e1 - e0), 0, 1); return t * t * (3 - 2 * t); };
const TAU = Math.PI * 2;
const softCap = (x, cap) => cap * Math.tanh(x / cap);

// 2D 仿射 [a,b,c,d,e,f]：x' = a·x + c·y + e，y' = b·x + d·y + f
export const mat = {
  I: () => [1, 0, 0, 1, 0, 0],
  mul: (m, n) => [
    m[0] * n[0] + m[2] * n[1], m[1] * n[0] + m[3] * n[1],
    m[0] * n[2] + m[2] * n[3], m[1] * n[2] + m[3] * n[3],
    m[0] * n[4] + m[2] * n[5] + m[4], m[1] * n[4] + m[3] * n[5] + m[5],
  ],
  apply: (m, x, y) => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]],
  angle: (m) => Math.atan2(m[1], m[0]),
  /** 绕静止枢轴 p 的局部运动：平移 (tx,ty)、旋转 rot、沿单位轴 n 的缩放 k */
  about(p, tx = 0, ty = 0, rot = 0, k = 1, n = [0, 1]) {
    const c = Math.cos(rot), s = Math.sin(rot), q = k - 1;
    const A00 = 1 + q * n[0] * n[0], A01 = q * n[0] * n[1], A11 = 1 + q * n[1] * n[1];
    const a = c * A00 - s * A01, b = s * A00 + c * A01, cc = c * A01 - s * A11, d = s * A01 + c * A11;
    return [a, b, cc, d, p[0] + tx - (a * p[0] + cc * p[1]), p[1] + ty - (b * p[0] + d * p[1])];
  },
};

// 平滑一维噪声（不相关正弦叠加，范围约 ±1，确定性、零分配）
export const noise1 = (x) => 0.5 * Math.sin(TAU * x) + 0.3 * Math.sin(TAU * 2.31 * x + 1.3) + 0.2 * Math.sin(TAU * 3.73 * x + 2.1);

// 二维 curl 流场（无散度，漂浮物不会聚团），返回约 ±1.5 的速度方向
export function curl(x, y, t, scale = 1 / 260) {
  const a = x * scale * TAU, b = y * scale * TAU;
  // ψ = sin(a+t)·cos(b−0.7t) + 0.5·sin(1.7a−0.6t+2)·sin(1.3b+0.4t)
  const dpsi_da = Math.cos(a + t) * Math.cos(b - 0.7 * t) + 0.85 * Math.cos(1.7 * a - 0.6 * t + 2) * Math.sin(1.3 * b + 0.4 * t);
  const dpsi_db = -Math.sin(a + t) * Math.sin(b - 0.7 * t) + 0.65 * Math.sin(1.7 * a - 0.6 * t + 2) * Math.cos(1.3 * b + 0.4 * t);
  return [dpsi_db, -dpsi_da];
}

// 身体局部坐标：原点颈根，v 轴指向腰（头→脚），u 轴垂直于 v 指向画面右侧
const _vx = ANCHORS.pelvis[0] - ANCHORS.neckRoot[0], _vy = ANCHORS.pelvis[1] - ANCHORS.neckRoot[1];
const _vl = Math.hypot(_vx, _vy);
export const V_AXIS = [_vx / _vl, _vy / _vl];
export const U_AXIS = [V_AXIS[1], -V_AXIS[0]];
export function bodyUV(x, y) {
  const dx = x - ANCHORS.neckRoot[0], dy = y - ANCHORS.neckRoot[1];
  return { u: dx * U_AXIS[0] + dy * U_AXIS[1], v: dx * V_AXIS[0] + dy * V_AXIS[1] };
}
const toBodyLocal = (ax, ay) => [ax * U_AXIS[0] + ay * U_AXIS[1], ax * V_AXIS[0] + ay * V_AXIS[1]];

/* ============================================================
 * 2. 距离场与锚点校准（离线构建步骤，在 Node 或浏览器里跑一次）
 * ============================================================ */
/** 到最近 mask 像素的距离（3-4 倒角近似；mask 内为 0） */
export function distanceTo(mask, w, h) {
  const INF = 1e9, d = new Float32Array(w * h), E = Math.SQRT2;
  for (let i = 0; i < w * h; i++) d[i] = mask[i] ? 0 : INF;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x; let v = d[i]; if (v === 0) continue;
    if (x > 0) v = Math.min(v, d[i - 1] + 1);
    if (y > 0) { v = Math.min(v, d[i - w] + 1); if (x > 0) v = Math.min(v, d[i - w - 1] + E); if (x < w - 1) v = Math.min(v, d[i - w + 1] + E); }
    d[i] = v;
  }
  for (let y = h - 1; y >= 0; y--) for (let x = w - 1; x >= 0; x--) {
    const i = y * w + x; let v = d[i]; if (v === 0) continue;
    if (x < w - 1) v = Math.min(v, d[i + 1] + 1);
    if (y < h - 1) { v = Math.min(v, d[i + w] + 1); if (x < w - 1) v = Math.min(v, d[i + w + 1] + E); if (x > 0) v = Math.min(v, d[i + w - 1] + E); }
    d[i] = v;
  }
  return d;
}

/** 有符号距离：图层外为正，图层内为负。alpha 为 0–1 的 Float32Array */
export function signedDistance(alpha, w, h, thr = 0.5) {
  const n = w * h, inside = new Uint8Array(n), outside = new Uint8Array(n);
  for (let i = 0; i < n; i++) { inside[i] = alpha[i] >= thr ? 1 : 0; outside[i] = 1 - inside[i]; }
  const dOut = distanceTo(inside, w, h), dIn = distanceTo(outside, w, h), sd = new Float32Array(n);
  for (let i = 0; i < n; i++) sd[i] = inside[i] ? -dIn[i] : dOut[i];
  return sd;
}

/** 从 ImageData（RGBA Uint8）取 alpha 为 0–1 Float32Array */
export function alphaOf(rgba) { const n = rgba.length / 4, a = new Float32Array(n); for (let i = 0; i < n; i++) a[i] = rgba[i * 4 + 3] / 255; return a; }

/** 两层 alpha 重叠区的质心与像素数（重叠区就是“被盖住的补全延伸”） */
export function overlapCentroid(a1, a2, w, h, thr = 0.5) {
  let sx = 0, sy = 0, n = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x; if (a1[i] >= thr && a2[i] >= thr) { sx += x; sy += y; n++; } }
  return n ? { x: sx / n, y: sy / n, n } : null;
}

/** 接缝带 mask：重叠区内为 1，向外 12→24 px 平滑衰减 */
export function seamBand(a1, a2, w, h, thr = 0.5) {
  const ov = new Uint8Array(w * h); for (let i = 0; i < w * h; i++) ov[i] = a1[i] >= thr && a2[i] >= thr ? 1 : 0;
  const d = distanceTo(ov, w, h), m = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) m[i] = 1 - smoothstep(12, 24, d[i]);
  return m;
}

/** 用实拆 alpha 校准三个接缝关节，返回可直接覆盖 ANCHORS 的字段 */
export function calibrateAnchors({ L4a, L4b, L5, L7 }, w = W, h = H) {
  const out = {}, sL = overlapCentroid(L4a, L5, w, h), sR = overlapCentroid(L4b, L5, w, h), hd = overlapCentroid(L7, L5, w, h);
  if (sL) out.shoulderL = [sL.x, sL.y];
  if (sR) out.shoulderR = [sR.x, sR.y];
  if (hd) out.headPivot = [hd.x, hd.y];
  return out; // 若某项为空，说明该层没按提示词做隐藏延伸，需要重拆
}

/** 接缝像素统一：重叠区内把下层（手臂）的 RGB 替换成上层（躯干）的 RGB，消除羽化交叉区的色差 */
export function unifySeamPixels(lowerRGBA, upperRGBA, w, h) {
  for (let i = 0; i < w * h; i++) {
    const k = i * 4;
    if (lowerRGBA[k + 3] > 127 && upperRGBA[k + 3] > 127) { lowerRGBA[k] = upperRGBA[k]; lowerRGBA[k + 1] = upperRGBA[k + 1]; lowerRGBA[k + 2] = upperRGBA[k + 2]; }
  }
}

/* ============================================================
 * 3. 骨骼树（变换树与绘制顺序分离）
 * ============================================================ */
export const BONES = [
  // [名称, 父骨, 枢轴锚点]
  ['floatRoot', null, 'floatRoot'],
  ['pelvis', 'floatRoot', 'pelvis'],
  ['chest', 'pelvis', 'chestPivot'],
  ['neck', 'chest', 'neckRoot'],
  ['head', 'neck', 'headPivot'],
  ['upperArmL', 'chest', 'shoulderL'], ['foreArmL', 'upperArmL', 'elbowL'],
  ['upperArmR', 'chest', 'shoulderR'], ['foreArmR', 'upperArmR', 'elbowR'],
];
export const BONE_INDEX = Object.fromEntries(BONES.map((b, i) => [b[0], i]));

/** 两骨解析 IK。bendSign 取静止姿态肘部弯向，保证不翻肘 */
export function solveTwoBone(S, T, L1, L2, bendSign) {
  const dx = T[0] - S[0], dy = T[1] - S[1];
  const d = clamp(Math.hypot(dx, dy), Math.abs(L1 - L2) + 1e-3, L1 + L2 - 1e-3);
  const base = Math.atan2(dy, dx);
  const A = Math.acos(clamp((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), -1, 1));
  const th1 = base - bendSign * A;
  const E = [S[0] + L1 * Math.cos(th1), S[1] + L1 * Math.sin(th1)];
  return { th1, th2: Math.atan2(T[1] - E[1], T[0] - E[0]), E };
}

/* ============================================================
 * 4. 蒙皮权重（身体各层共享同一套接缝规则 → 零台阶）
 *   规则：每条接缝指定一个“刚性侧”。刚性侧整层 100% 绑定自己的骨；
 *   另一侧在接缝边缘处权重 = 刚性侧的骨，向内若干 px 平滑过渡回自身骨。
 *   肩：手臂刚性，躯干肩头过渡 22 px；颈：头脸刚性，躯干颈部过渡 30 px。
 * ============================================================ */
const NB = BONES.length;

/** L5 躯干每个顶点的骨骼权重。fields 为预先采样的距离场与接缝带值 */
export function weightsL5(x, y, f /* {sdL5, sdL7, bandL, bandR} */) {
  const w = new Float32Array(NB);
  const dIn = Math.max(0, -f.sdL5);                        // 距 L5 外轮廓向内的深度
  const aL = f.bandL * (1 - smoothstep(0, 22, dIn));        // 左肩：边缘 1 → 向内 22 px 归零
  const aR = f.bandR * (1 - smoothstep(0, 22, dIn));        // 右肩含腋下
  const hd = 1 - smoothstep(0, 30, f.sdL7);                 // 下颌边缘处 = 头
  const nk = (1 - hd) * (1 - smoothstep(30, 60, f.sdL7));   // 颈部过渡
  const r = Math.max(0, 1 - aL - aR - hd - nk);
  const { v } = bodyUV(x, y);
  const chest = 1 - smoothstep(118, 140, v);                // 腰封以下归骨盆
  w[BONE_INDEX.upperArmL] = aL; w[BONE_INDEX.upperArmR] = aR;
  w[BONE_INDEX.head] = hd; w[BONE_INDEX.neck] = nk;
  w[BONE_INDEX.chest] = r * chest; w[BONE_INDEX.pelvis] = r * (1 - chest);
  let sum = 0;
  for (let b = 0; b < NB; b++) sum += w[b];
  if (sum > 0) for (let b = 0; b < NB; b++) w[b] /= sum;
  return w;
}

/** L4a / L4b 手臂：沿臂轴在肘部 ±18 px 过渡上下臂，肩端 100% 上臂（刚性侧） */
export function weightsArm(x, y, side /* 'L' | 'R' */) {
  const w = new Float32Array(NB), S = ANCHORS['shoulder' + side], E = ANCHORS['elbow' + side], Wr = ANCHORS['wrist' + side];
  const ax = Wr[0] - S[0], ay = Wr[1] - S[1], len = Math.hypot(ax, ay);
  const t = ((x - S[0]) * ax + (y - S[1]) * ay) / len;
  const tE = ((E[0] - S[0]) * ax + (E[1] - S[1]) * ay) / len;
  const fore = smoothstep(tE - 18, tE + 18, t);
  w[BONE_INDEX['upperArm' + side]] = 1 - fore; w[BONE_INDEX['foreArm' + side]] = fore;
  return w;
}

/** 袖子次级漂浮权重：离臂骨轴越远的纱袖越自由（左臂用，右臂乘 0.3） */
export function sleeveWeight(x, y, side) {
  const S = ANCHORS['shoulder' + side], Wr = ANCHORS['wrist' + side];
  const ax = Wr[0] - S[0], ay = Wr[1] - S[1], len = Math.hypot(ax, ay);
  const dPerp = Math.abs(((x - S[0]) * ay - (y - S[1]) * ax) / len);
  return smoothstep(14, 60, dPerp) * (side === 'R' ? 0.3 : 1);
}

/** L7 头脸伪 3D 五官位移权重：脸中心高斯，距 L7 轮廓 4→18 px 内归零，保证下颌与发壳边缘不动 */
export function faceFeatureWeight(x, y, sdL7) {
  const c = ANCHORS.faceROI.c, dx = x - c[0], dy = y - c[1];
  return Math.exp(-(dx * dx + dy * dy) / (2 * 34 * 34)) * smoothstep(4, 18, -sdL7);
}

/** 线性混合蒙皮：rest 为 [x0,y0,x1,y1,...]，weights 为 n×NB */
export function skin(rest, weights, worldMats, out) {
  const n = rest.length / 2;
  for (let i = 0; i < n; i++) {
    const x = rest[2 * i], y = rest[2 * i + 1]; let X = 0, Y = 0;
    for (let b = 0; b < NB; b++) {
      const wb = weights[i * NB + b]; if (wb === 0) continue;
      const m = worldMats[b]; X += wb * (m[0] * x + m[2] * y + m[4]); Y += wb * (m[1] * x + m[3] * y + m[5]);
    }
    out[2 * i] = X; out[2 * i + 1] = Y;
  }
  return out;
}

/* ============================================================
 * 5. 胸部软体：L5 局部网格变形 + 双高斯质量场 + 二阶阻尼弹簧（不拆 L5b）
 * ============================================================ */
/** 每个顶点的左右胸权重。fields: {sdL5, bandL, bandR}，在构建网格时预计算一次 */
export function breastWeights(x, y, f) {
  const { u, v } = bodyUV(x, y);
  const gauss = (C, sgn) => {
    const c = bodyUV(C[0], C[1]);
    const du = u - (c.u + 3 * sgn), dv = v - (c.v + 5);      // 质量中心向外 3 px、向下 5 px
    return Math.exp(-(du * du) / (2 * 28 * 28) - (dv * dv) / (2 * 24 * 24));
  };
  const vClav = 8, vWaist = bodyUV(...ANCHORS.chestPivot).v;  // 锁骨线、腰封上缘（身体坐标）
  const gate = smoothstep(vClav + 10, vClav + 34, v) * (1 - smoothstep(vWaist - 34, vWaist - 8, v));
  const mass = 0.55 + 0.45 * smoothstep(30, 95, v);           // 下部软组织更重
  const keep = smoothstep(2, 8, -f.sdL5) * (1 - Math.max(f.bandL, f.bandR)); // 外轮廓与肩接缝带不参与
  const k = gate * mass * keep;
  return [gauss(ANCHORS.breastL, -1) * k, gauss(ANCHORS.breastR, +1) * k];
}

export class BreastSoftBody {
  constructor(o = {}) {
    // f 固有频率 Hz，z 阻尼比，G 惯性增益（u、v 无量纲；b 为每 px/s² 的径向比例）
    this.k = { u: { f: 2.6, z: 0.40, G: 1.2 }, v: { f: 2.3, z: 0.32, G: 1.8 }, b: { f: 1.8, z: 0.5, G: 0.004 }, ...(o.k || {}) };
    this.rightFreqMul = o.rightFreqMul ?? 1.05;   // 左右频率差 5%，避免机械同步
    this.kappa = o.kappa ?? 0.15;                 // 左右弱耦合
    this.intensity = o.intensity ?? 1.0;          // 总强度旋钮，建议 0.6–1.3
    this.cap = { u: 1.0, v: 2.0, b: 0.03, ...(o.cap || {}) }; // 输出软限幅（1248 px 坐标）
    this.x = { L: [0, 0, 0], R: [0, 0, 0] }; this.vel = { L: [0, 0, 0], R: [0, 0, 0] };
  }
  /** acc: {L:[au,av], R:[au,av]} 父节点在身体坐标下的加速度 px/s²；breath ∈ [0,1] */
  step(h, acc, breath) {
    const tgt = [0, -0.4 * breath, 0.012 * breath];  // 呼吸：上提 0.4 px，鼓起 1.2%
    const ch = ['u', 'v', 'b'], F = { L: [0, 0, 0], R: [0, 0, 0] };
    for (const s of ['L', 'R']) {
      const o = s === 'L' ? 'R' : 'L', fm = s === 'R' ? this.rightFreqMul : 1, drive = [acc[s][0], acc[s][1], acc[s][1]];
      for (let i = 0; i < 3; i++) {
        const p = this.k[ch[i]], w = TAU * p.f * fm, x = this.x[s][i];
        F[s][i] = -w * w * (x - tgt[i]) - 2 * p.z * w * this.vel[s][i] - p.G * drive[i] + this.kappa * w * w * (this.x[o][i] - x);
      }
    }
    for (const s of ['L', 'R']) for (let i = 0; i < 3; i++) { this.vel[s][i] += F[s][i] * h; this.x[s][i] += this.vel[s][i] * h; } // 半隐式欧拉
  }
  output(side) {
    const x = this.x[side], I = this.intensity;
    return { u: softCap(I * x[0], this.cap.u), v: softCap(I * x[1], this.cap.v), b: softCap(I * x[2], this.cap.b) };
  }
  /** 在静止空间里对顶点施加软体位移（在蒙皮之前调用）。wts 为 n×2 的 breastWeights 结果 */
  deform(rest, wts, out) {
    const L = this.output('L'), R = this.output('R'), cL = ANCHORS.breastL, cR = ANCHORS.breastR;
    const dL = [L.u * U_AXIS[0] + L.v * V_AXIS[0], L.u * U_AXIS[1] + L.v * V_AXIS[1]];
    const dR = [R.u * U_AXIS[0] + R.v * V_AXIS[0], R.u * U_AXIS[1] + R.v * V_AXIS[1]];
    for (let i = 0, n = rest.length / 2; i < n; i++) {
      const x = rest[2 * i], y = rest[2 * i + 1], wl = wts[2 * i], wr = wts[2 * i + 1];
      out[2 * i] = x + wl * (dL[0] + L.b * (x - cL[0])) + wr * (dR[0] + R.b * (x - cR[0]));
      out[2 * i + 1] = y + wl * (dL[1] + L.b * (y - cL[1])) + wr * (dR[1] + R.b * (y - cR[1]));
    }
    return out;
  }
  /** 给贴在胸前的花瓣用：在 (x,y) 处采样软体位移 */
  sampleAt(x, y, wl, wr) {
    const L = this.output('L'), R = this.output('R'), cL = ANCHORS.breastL, cR = ANCHORS.breastR;
    return [
      wl * (L.u * U_AXIS[0] + L.v * V_AXIS[0] + L.b * (x - cL[0])) + wr * (R.u * U_AXIS[0] + R.v * V_AXIS[0] + R.b * (x - cR[0])),
      wl * (L.u * U_AXIS[1] + L.v * V_AXIS[1] + L.b * (y - cL[1])) + wr * (R.u * U_AXIS[1] + R.v * V_AXIS[1] + R.b * (y - cR[1])),
    ];
  }
}

/** 呼吸曲线：吸气 40%、呼气 60%，周期带 ±6% 慢漂移，返回 0–1 */
export function breath(t, period = 4.6) {
  const ph = ((t / period) + 0.06 * noise1(t * 0.021)) % 1, e = (s) => 0.5 - 0.5 * Math.cos(Math.PI * s);
  return ph < 0.4 ? e(ph / 0.4) : 1 - e((ph - 0.4) / 0.6);
}

/* ============================================================
 * 6. 总 rig：固定步长 240 Hz，所有弹簧与父节点加速度在同一子步里计算
 * ============================================================ */
const HEAD_ROLL_MAX = 1.2 * Math.PI / 180;   // 头部侧倾上限
const HEAD_YAW_RAD = 6 * Math.PI / 180;      // 头部转向等效角上限（伪 3D）
function springStep(s, key, vkey, target, w, z, h) { s[vkey] += (-w * w * (s[key] - target) - 2 * z * w * s[vkey]) * h; s[key] += s[vkey] * h; }

export class YuanRig {
  constructor(opts = {}) {
    this.h = 1 / 240; this.accum = 0; this.t = 0;
    this.breast = new BreastSoftBody(opts.breast);
    this.float = { x: 0, y: 0, vx: 0, vy: 0 };
    this.head = { y: 0, vy: 0, p: 0, vp: 0 };
    this.chestRot = { x: 0, v: 0 };
    this.mouse = [0, 0]; this.mouseLP = [0, 0];
    this.local = BONES.map(() => mat.I()); this.world = BONES.map(() => mat.I());
    this.hist = null; this.aLP = { L: [0, 0], R: [0, 0] };
    this.breathValue = 0;
    const S = ANCHORS.shoulderR, E = ANCHORS.elbowR, Wr = ANCHORS.wristR;
    this.L1 = Math.hypot(E[0] - S[0], E[1] - S[1]); this.L2 = Math.hypot(Wr[0] - E[0], Wr[1] - E[1]);
    this.th1r = Math.atan2(E[1] - S[1], E[0] - S[0]); this.th2r = Math.atan2(Wr[1] - E[1], Wr[0] - E[0]);
    const cr = (E[0] - S[0]) * (Wr[1] - E[1]) - (E[1] - S[1]) * (Wr[0] - E[0]);
    this.bendR = cr >= 0 ? 1 : -1;   // 与静止肘弯同侧
    this.ikRest = solveTwoBone(S, Wr, this.L1, this.L2, this.bendR);   // 静止解，用作增量基准
    this.restReach = Math.hypot(Wr[0] - S[0], Wr[1] - S[1]);
  }
  /** nx, ny ∈ [−1,1]：鼠标相对画布中心 */
  setMouse(nx, ny) { this.mouse[0] = clamp(nx, -1, 1); this.mouse[1] = clamp(ny, -1, 1); }
  /** 点击水面：把整个人物从点击点推开（胸部只通过惯性响应，不设胸部热区） */
  pushFrom(x, y, strength = 1) {
    const c = ANCHORS.floatRoot, dx = c[0] - x, dy = c[1] - y, d = Math.hypot(dx, dy) || 1;
    const j = 36 * strength * Math.exp(-Math.max(0, d - 120) / 220);
    this.float.vx += (dx / d) * j + V_AXIS[0] * 0.4 * j;   // 推开 + 沿身体轴的一下摇晃（浮体被推时会前后晃）
    this.float.vy += (dy / d) * j + V_AXIS[1] * 0.4 * j;
  }
  /** 点击人物：头转向点击点由上层逻辑 setMouse 完成，这里只给全身一个很小的冲量 */
  nudge(strength = 0.4) { this.float.vy -= 24 * strength * 0.5; }

  update(dt) {
    this.accum += Math.min(dt, 0.1); let n = 0;
    while (this.accum >= this.h && n < 32) { this._sub(this.h); this.accum -= this.h; n++; }
    if (n === 32) this.accum = 0;
    return this.world;
  }
  _sub(h) {
    const t = (this.t += h), lp = 1 - Math.exp(-h / 0.06);
    this.mouseLP[0] += (this.mouse[0] - this.mouseLP[0]) * lp; this.mouseLP[1] += (this.mouse[1] - this.mouseLP[1]) * lp;
    springStep(this.head, 'y', 'vy', this.mouseLP[0], Math.sqrt(120), 0.9, h);
    springStep(this.head, 'p', 'vp', this.mouseLP[1], Math.sqrt(120), 0.9, h);
    springStep(this.chestRot, 'x', 'v', 0.18 * this.head.y * HEAD_YAW_RAD + 0.004 * noise1(t * 0.09), TAU * 1.2, 0.9, h);
    const wf = TAU * 0.35;   // 浮水根：过阻尼，水里不回弹
    springStep(this.float, 'x', 'vx', 1.5 * noise1(t * 0.05), wf, 1.05, h);
    springStep(this.float, 'y', 'vy', 1.2 * noise1(t * 0.043 + 7), wf, 1.05, h);
    const br = (this.breathValue = breath(t));

    const A = ANCHORS, L = this.local, roll = -this.head.y * HEAD_ROLL_MAX;
    L[BONE_INDEX.floatRoot] = mat.about(A.floatRoot, this.float.x, this.float.y, 0.004 * noise1(t * 0.031 + 3));
    L[BONE_INDEX.pelvis] = mat.I();
    L[BONE_INDEX.chest] = mat.about(A.chestPivot, -0.7 * br * V_AXIS[0], -0.7 * br * V_AXIS[1], this.chestRot.x, 1 + 0.006 * br, V_AXIS);
    L[BONE_INDEX.neck] = mat.about(A.neckRoot, 0, 0, 0.35 * roll);
    L[BONE_INDEX.head] = mat.about(A.headPivot,
      2.0 * this.head.y * U_AXIS[0] + 1.5 * this.head.p * V_AXIS[0],
      2.0 * this.head.y * U_AXIS[1] + 1.5 * this.head.p * V_AXIS[1], 0.65 * roll);
    // 左臂：自由浮水，上臂 ±1.7°、前臂 ±2.3°，相位不同
    L[BONE_INDEX.upperArmL] = mat.about(A.shoulderL, 0, 0, 0.03 * noise1(t * 0.11));
    L[BONE_INDEX.foreArmL] = mat.about(A.elbowL, 0, 0, 0.04 * noise1(t * 0.13 + 3.1));
    this._world();
    this._tetherToRim();
    this._solveRightArm();
    this._breastDrive(h, br);
  }
  _world() {
    for (let i = 0; i < NB; i++) { const p = BONES[i][1]; this.world[i] = p ? mat.mul(this.world[BONE_INDEX[p]], this.local[i]) : this.local[i]; }
  }
  /** 右手搭在石栏上把身体“系住”：漂离石栏的方向被限制，靠近石栏的方向不限制（肘自然弯） */
  _tetherToRim() {
    const A = ANCHORS, S = mat.apply(this.world[BONE_INDEX.chest], ...A.shoulderR);
    const dx = A.wristR[0] - S[0], dy = A.wristR[1] - S[1], reach = Math.hypot(dx, dy);
    const excess = reach - (this.restReach * 1.006 + 0.8);
    if (excess <= 0) return;
    const ux = dx / reach, uy = dy / reach;
    this.float.x += ux * excess; this.float.y += uy * excess;
    const vAway = -(this.float.vx * ux + this.float.vy * uy);
    if (vAway > 0) { this.float.vx += ux * vAway; this.float.vy += uy * vAway; }
    const t = this.t;
    this.local[BONE_INDEX.floatRoot] = mat.about(A.floatRoot, this.float.x, this.float.y, 0.004 * noise1(t * 0.031 + 3));
    this._world();
  }
  _solveRightArm() {
    const A = ANCHORS, ch = this.world[BONE_INDEX.chest];
    const S = mat.apply(ch, ...A.shoulderR), free = mat.apply(ch, ...A.wristR);
    let dx = free[0] - A.wristR[0], dy = free[1] - A.wristR[1]; const dl = Math.hypot(dx, dy);
    if (dl > 0.8) { dx *= 0.8 / dl; dy *= 0.8 / dl; }          // 腕在石栏上最多滑 0.8 px
    const T = [A.wristR[0] + dx, A.wristR[1] + dy];            // 钉在世界坐标（石栏不随浮水）
    // 手臂近乎伸直时 IK 会奇异：伸展超出静止臂展的部分用 ≤0.6% 沿骨拉伸吸收，腕不离栏
    const reach = Math.hypot(T[0] - S[0], T[1] - S[1]), st = clamp(reach / this.restReach, 1, 1.006);
    const ik = solveTwoBone(S, T, this.L1 * st, this.L2 * st, this.bendR);
    // 直接写世界矩阵：右臂不继承胸腔的呼吸缩放，腕点在数值上精确落到目标
    const d1 = ik.th1 - this.ikRest.th1, d2 = ik.th2 - this.ikRest.th2;
    const nU = [Math.cos(this.th1r), Math.sin(this.th1r)], nF = [Math.cos(this.th2r), Math.sin(this.th2r)];
    this.world[BONE_INDEX.upperArmR] = mat.about(A.shoulderR, S[0] - A.shoulderR[0], S[1] - A.shoulderR[1], d1, st, nU);
    this.world[BONE_INDEX.foreArmR] = mat.about(A.elbowR, ik.E[0] - A.elbowR[0], ik.E[1] - A.elbowR[1], d2, st, nF);
  }
  _breastDrive(h, br) {
    const ch = this.world[BONE_INDEX.chest], cL = mat.apply(ch, ...ANCHORS.breastL), cR = mat.apply(ch, ...ANCHORS.breastR);
    const cur = [cL[0], cL[1], cR[0], cR[1]];
    if (!this.hist) this.hist = [cur, cur];
    const [p1, p2] = this.hist, a = cur.map((c, i) => (c - 2 * p1[i] + p2[i]) / (h * h));
    this.hist = [cur, p1];
    const k = 1 - Math.exp(-h / 0.025);                        // 加速度低通 25 ms，削掉单步尖峰
    const aL = toBodyLocal(a[0], a[1]), aR = toBodyLocal(a[2], a[3]);
    for (let i = 0; i < 2; i++) { this.aLP.L[i] += (aL[i] - this.aLP.L[i]) * k; this.aLP.R[i] += (aR[i] - this.aLP.R[i]) * k; }
    this.breast.step(h, this.aLP, br);
  }
}

/* ============================================================
 * 7. 眨眼：只在眼区羽化 mask 内混合，alpha 永远取 L7
 * ============================================================ */
function ellipseNorm(x, y, c, rx, ry) { const dx = (x - c[0]) / rx, dy = (y - c[1]) / ry; return Math.sqrt(dx * dx + dy * dy); }
const EYE_RX = 34, EYE_RY = 24;

/** 亚像素对齐：只用眼区外环（1.3–1.8 倍椭圆）估计 L7b 相对 L7 的平移，±2 px、步长 0.25 */
export function estimateShift(open, closed, w, h) {
  const ring = [];
  for (const c of [ANCHORS.eyeL, ANCHORS.eyeR])
    for (let y = Math.floor(c[1] - EYE_RY * 1.8); y <= c[1] + EYE_RY * 1.8; y++)
      for (let x = Math.floor(c[0] - EYE_RX * 1.8); x <= c[0] + EYE_RX * 1.8; x++) {
        const e = ellipseNorm(x, y, c, EYE_RX, EYE_RY);
        const eMin = Math.min(ellipseNorm(x, y, ANCHORS.eyeL, EYE_RX, EYE_RY), ellipseNorm(x, y, ANCHORS.eyeR, EYE_RX, EYE_RY));
        if (e >= 1.3 && e <= 1.8 && eMin >= 1.3 && x > 2 && y > 2 && x < w - 3 && y < h - 3) ring.push(x, y); // 外环不得落进另一只眼
      }
  const lum = (img, i) => 0.299 * img[i] + 0.587 * img[i + 1] + 0.114 * img[i + 2];
  const sample = (img, x, y) => {
    const x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0, i = (y0 * w + x0) * 4;
    return (1 - fy) * ((1 - fx) * lum(img, i) + fx * lum(img, i + 4)) + fy * ((1 - fx) * lum(img, i + w * 4) + fx * lum(img, i + w * 4 + 4));
  };
  let best = { dx: 0, dy: 0, e: Infinity };
  for (let dy = -2; dy <= 2; dy += 0.25) for (let dx = -2; dx <= 2; dx += 0.25) {
    let e = 0; for (let k = 0; k < ring.length; k += 2) { const x = ring[k], y = ring[k + 1], d = lum(open, (y * w + x) * 4) - sample(closed, x + dx, y + dy); e += d * d; }
    if (e < best.e) best = { dx, dy, e };
  }
  return best; // 渲染时对 L7b 的 UV 偏移 (dx,dy)/(w,h)
}

/** 眼区 mask：差异像素(>8/255) 膨胀 4 px、羽化到 10 px，并限制在 1.3 倍眼椭圆内 */
export function buildBlinkMask(open, closed, w, h, thr = 8) {
  const seed = new Uint8Array(w * h);
  for (const c of [ANCHORS.eyeL, ANCHORS.eyeR])
    for (let y = Math.max(0, Math.floor(c[1] - EYE_RY)); y <= Math.min(h - 1, c[1] + EYE_RY); y++)
      for (let x = Math.max(0, Math.floor(c[0] - EYE_RX)); x <= Math.min(w - 1, c[0] + EYE_RX); x++) {
        if (ellipseNorm(x, y, c, EYE_RX, EYE_RY) > 1) continue;
        const i = (y * w + x) * 4;
        if (Math.max(Math.abs(open[i] - closed[i]), Math.abs(open[i + 1] - closed[i + 1]), Math.abs(open[i + 2] - closed[i + 2])) > thr) seed[y * w + x] = 1;
      }
  const d = distanceTo(seed, w, h), m = new Float32Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const e = Math.min(ellipseNorm(x, y, ANCHORS.eyeL, EYE_RX, EYE_RY), ellipseNorm(x, y, ANCHORS.eyeR, EYE_RX, EYE_RY));
    m[y * w + x] = (1 - smoothstep(4, 10, d[y * w + x])) * (1 - smoothstep(1.0, 1.3, e));
  }
  return m; // 存成单通道纹理 uMask
}

export const BLINK_FRAG = /* glsl */ `
precision mediump float;
varying vec2 vUV;
uniform sampler2D uL7, uL7h, uL7b, uMask;   // 睁眼、半闭、全闭、眼区 mask
uniform vec2 uShiftH, uShiftB;               // estimateShift 结果 / 画布尺寸
uniform vec3 uGainH, uGainB;                 // 外环均值色差校正
uniform float uBlink;                        // 0 睁 → 1 闭
void main(){
  vec4 a = texture2D(uL7, vUV);
  vec3 h = texture2D(uL7h, vUV + uShiftH).rgb + uGainH;
  vec3 c = texture2D(uL7b, vUV + uShiftB).rgb + uGainB;
  vec3 eye = uBlink < 0.5 ? mix(a.rgb, h, uBlink * 2.0) : mix(h, c, uBlink * 2.0 - 1.0);
  float m = texture2D(uMask, vUV).r;
  gl_FragColor = vec4(mix(a.rgb, eye * a.a, m), a.a);  // 预乘 alpha：眼区内 a.a≈1；alpha 只取 L7
}`;

/** 眨眼时间曲线：闭 70 ms、停 40 ms、睁 110 ms；间隔 2.5–6 s，15% 连眨 */
export class Blinker {
  constructor(rng = Math.random) { this.rng = rng; this.next = 1.5; this.t = -1; this.queue = 0; }
  update(dt) {
    if (this.t < 0) { this.next -= dt; if (this.next <= 0) { this.t = 0; this.queue = this.rng() < 0.15 ? 1 : 0; } return 0; }
    this.t += dt; const t = this.t;
    let v = t < 0.07 ? smoothstep(0, 0.07, t) : t < 0.11 ? 1 : t < 0.22 ? 1 - smoothstep(0.11, 0.22, t) : -1;
    if (v < 0) { this.t = -1; if (this.queue) { this.queue = 0; this.next = 0.08; } else this.next = 2.5 + 3.5 * this.rng(); v = 0; }
    return v;
  }
}

/* ============================================================
 * 8. 花层：连通域自动切 sprite + 分组 + 父节点挂接
 * ============================================================ */
export function segmentSprites(alpha, w, h, { thr = 0.08, bridge = 2, minArea = 12 } = {}) {
  const n = w * h, solid = new Uint8Array(n);
  for (let i = 0; i < n; i++) solid[i] = alpha[i] > thr ? 1 : 0;
  const near = distanceTo(solid, w, h), label = new Int32Array(n).fill(-1), stack = new Int32Array(n), sprites = [];
  for (let s = 0; s < n; s++) {
    if (near[s] > bridge || label[s] >= 0) continue;
    const id = sprites.length; let top = 0, area = 0, cx = 0, cy = 0, x0 = w, y0 = h, x1 = 0, y1 = 0;
    stack[top++] = s; label[s] = id;
    while (top) {
      const i = stack[--top], x = i % w, y = (i / w) | 0;
      if (solid[i]) { const a = alpha[i]; area += a; cx += x * a; cy += y * a; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const X = x + dx, Y = y + dy; if (X < 0 || Y < 0 || X >= w || Y >= h) continue;
        const j = Y * w + X; if (label[j] < 0 && near[j] <= bridge) { label[j] = id; stack[top++] = j; }
      }
    }
    sprites.push({ id, area, cx: area ? cx / area : 0, cy: area ? cy / area : 0, bbox: [x0, y0, x1, y1] });
  }
  return { sprites: sprites.filter((s) => s.area >= minArea), label };
}

/** 分组判定。layers：各层 alpha；bodySD：身体并集的外部距离场 */
export function classifySprite(s, label, l9, layers, bodySD, w) {
  const cnt = { L3: 0, L4a: 0, L4b: 0, L5: 0, L6: 0, L7: 0, L8: 0 }; let tot = 0;
  const [x0, y0, x1, y1] = s.bbox;
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const i = y * w + x; if (label[i] !== s.id || l9[i] <= 0.08) continue; tot++;
    for (const k in cnt) if (layers[k] && layers[k][i] > 0.5) cnt[k]++;
  }
  const f = (k) => (tot ? cnt[k] / tot : 0);
  if (f('L7') + f('L8') >= 0.5) return { group: 'B_head', parent: 'head' };
  if (f('L5') >= 0.5) return { group: 'B_chest', parent: 'chest' };      // 运行时再按 breastWeights 叠加软体位移
  if (f('L4a') >= 0.5) return { group: 'B_armL', parent: 'foreArmL' };
  if (f('L4b') >= 0.5) return { group: 'B_armR', parent: 'foreArmR' };
  if (f('L6') >= 0.5) return { group: 'B_ribbon', parent: 'pelvis' };
  if (f('L3') >= 0.5) return { group: 'B_hair', parent: 'head' };       // 运行时再采样后发网格位移
  if (s.area >= 3500) return { group: s.cy < 416 && s.cx < 900 ? 'F3' : 'F4', parent: null };
  if (s.area >= 350) return { group: 'F2', parent: null };
  const d = bodySD[Math.round(s.cy) * w + Math.round(s.cx)];
  return { group: d < 36 ? 'F5' : 'F1', parent: null };
}

export const FLOWER_GROUPS = {
  F1: { z: 0.15, amp: 2.0, rot: 2.0, period: [9, 13], click: 0.6, inherit: 0.0, phase: 0.0 },
  F2: { z: 0.30, amp: 2.5, rot: 1.5, period: [8, 11], click: 0.8, inherit: 0.0, phase: 0.25 },
  F3: { z: 0.45, amp: 1.8, rot: 1.2, period: [10, 14], click: 0.5, inherit: 0.0, phase: 0.0, bloom: 0.010 },
  F4: { z: 0.45, amp: 1.8, rot: 1.2, period: [11, 15], click: 0.5, inherit: 0.0, phase: 0.6, bloom: 0.010 },
  F5: { z: 0.55, amp: 3.5, rot: 3.0, period: [6, 9], click: 1.0, inherit: 0.6, phase: 0.4 },
};

export class FlowerField {
  /** sprites：segmentSprites 结果附加 classifySprite 的 group/parent */
  constructor(sprites, rng = Math.random) {
    this.items = sprites.map((s) => {
      const g = FLOWER_GROUPS[s.group];
      return { ...s, ph: TAU * (rng() + (g ? g.phase : 0)), period: g ? g.period[0] + rng() * (g.period[1] - g.period[0]) : 0,
        seed: rng() * 100, ox: 0, oy: 0, vx: 0, vy: 0, x: s.cx, y: s.cy, rot: 0, scale: 1 };
    });
  }
  /** 点击推散：径向冲量，120 px 衰减 */
  impulse(x, y, strength = 1) {
    for (const it of this.items) {
      const g = FLOWER_GROUPS[it.group]; if (!g) continue;
      const dx = it.cx - x, dy = it.cy - y, d = Math.hypot(dx, dy) || 1, j = 60 * strength * g.click * Math.exp(-d / 120);
      it.vx += (dx / d) * j; it.vy += (dy / d) * j;
    }
  }
  /** breastWAt(x,y) → [wl,wr]；hairDispAt(x,y) → [dx,dy] 由渲染层提供 */
  update(t, dt, rig, { breastWAt, hairDispAt } = {}) {
    const wr = TAU / 6;  // 推开后约 6 s 慢慢回位
    for (const it of this.items) {
      const g = FLOWER_GROUPS[it.group];
      if (g) {
        const c = curl(it.cx + it.seed * 37, it.cy, t * (TAU / it.period) * 0.35 + it.ph);
        const tx = g.amp * c[0] + g.inherit * rig.float.x, ty = g.amp * c[1] + g.inherit * rig.float.y;
        it.vx += (-wr * wr * (it.ox - tx) - 2 * wr * it.vx) * dt; it.vy += (-wr * wr * (it.oy - ty) - 2 * wr * it.vy) * dt;
        it.ox += it.vx * dt; it.oy += it.vy * dt;
        it.x = it.cx + it.ox; it.y = it.cy + it.oy;
        it.rot = (g.rot * Math.PI / 180) * Math.sin(TAU * t / it.period + it.ph);
        it.scale = 1 + (g.bloom || 0.006) * (0.5 + 0.5 * Math.sin(TAU * t / 6 + it.ph));
      } else {
        const m = rig.world[BONE_INDEX[it.parent]]; let [x, y] = mat.apply(m, it.cx, it.cy);
        if (it.group === 'B_chest' && breastWAt) { const [wl, wrr] = breastWAt(it.cx, it.cy); const d = rig.breast.sampleAt(it.cx, it.cy, wl, wrr); x += d[0]; y += d[1]; }
        if (it.group === 'B_hair' && hairDispAt) { const d = hairDispAt(it.cx, it.cy); x += d[0]; y += d[1]; }
        it.x = x; it.y = y; it.rot = mat.angle(m); it.scale = 1;
      }
    }
    return this.items; // 每项以 (cx,cy) 为 sprite 锚点，绘制到 (x,y)，旋转 rot，缩放 scale
  }
}

/* ============================================================
 * 9. 前景落花粒子（素材取自 L9 的完整单瓣）
 * ============================================================ */
export const PETAL_RAIN = {
  maxActive: 10, maxActiveGust: 14, maxActiveMobile: 5,
  rate: 0.9,                                   // 片/秒
  wind: { speed: 42, heading: 32 * Math.PI / 180, turb: 14, turbScale: 1 / 240 },
  gust: { every: [9, 15], dur: 1.6, windMul: 1.7, rateMul: 2.5 },
  fall: [0.07, 0.13],                          // 高度 1→0 的速率 /s，寿命约 6–12 s
  flutterAmp: [10, 24], flutterHz: [0.35, 0.8],
  spin: [0.3, 1.4], flipRate: [1.0, 3.2],
  water: { drift: 1.2, stay: [2.5, 5], fade: 1.4, ripple: { amp: 1.6, speed: 130, wavelength: 16, life: 0.9 } },
  body: { stay: [3, 6], fade: 1.0, maxLanded: 2 },
  faceAlpha: 0.35,
};

export class PetalRain {
  constructor({ textureCount, rng = Math.random, mobile = false } = {}) {
    this.rng = rng; this.n = textureCount; this.mobile = mobile; this.p = []; this.t = 0; this.emit = 0;
    this.gustT = -1; this.nextGust = 6 + rng() * 6;
  }
  _r(a) { return a[0] + (a[1] - a[0]) * this.rng(); }
  _spawn() {
    const r = this.rng, C = PETAL_RAIN, mode = r();
    // 45% 从上游边缘（上沿、左沿）进入；55% 在画面上游 2/3 区域、贴近镜头处淡入（俯视镜头下“从镜头前飘入”）
    const edge = mode < 0.45, top = r() < 0.65;
    const h0 = edge ? 0.55 + 0.45 * r() : 0.8 + 0.2 * r(), near = h0 > 0.85;
    const x = edge ? (top ? -60 + 960 * r() : -40) : -40 + 900 * r(), y = edge ? (top ? -40 : -40 + 600 * r()) : -40 + 640 * r();
    this.p.push({
      x, y, h: h0, fin: edge ? 0.6 : 0.9,
      tex: (r() * this.n) | 0, s0: near ? 1.35 + 0.35 * r() : h0 > 0.7 ? 1.0 + 0.3 * r() : 0.75 + 0.25 * r(),
      blur: near ? 1.2 + 1.2 * r() : 0, a: near ? 0.75 + 0.15 * r() : 0.9,
      fA: this._r(C.flutterAmp), fHz: this._r(C.flutterHz), fPh: TAU * r(),
      th: TAU * r(), om: (r() < 0.5 ? -1 : 1) * this._r(C.spin), fl: TAU * r(), flR: this._r(C.flipRate),
      fall: this._r(C.fall), state: 'air', timer: 0, alpha: 0, parent: null, lx: 0, ly: 0,
    });
  }
  /** env: { bodyAt(x,y)→bool, faceAt(x,y)→0..1 椭圆内程度, parentAt(x,y)→骨名|null, onRipple(x,y,amp,speed,wl,life) } */
  update(dt, env, rig) {
    const C = PETAL_RAIN; this.t += dt; const t = this.t;
    this.nextGust -= dt; if (this.nextGust <= 0 && this.gustT < 0) { this.gustT = 0; this.nextGust = this._r(C.gust.every); }
    let g = 0; if (this.gustT >= 0) { this.gustT += dt; g = Math.sin(Math.PI * Math.min(1, this.gustT / C.gust.dur)); if (this.gustT > C.gust.dur) this.gustT = -1; }
    const cap = this.mobile ? C.maxActiveMobile : g > 0 ? C.maxActiveGust : C.maxActive;
    this.emit += dt * C.rate * (1 + (C.gust.rateMul - 1) * g);
    while (this.emit >= 1) { this.emit -= 1; if (this.p.filter((q) => q.state === 'air').length < cap) this._spawn(); }
    const wm = 1 + (C.gust.windMul - 1) * g;
    const wx = Math.cos(C.wind.heading) * C.wind.speed * wm, wy = Math.sin(C.wind.heading) * C.wind.speed * wm;
    const px = -Math.sin(C.wind.heading), py = Math.cos(C.wind.heading);   // 垂直风向，用于摆动
    let landed = this.p.filter((q) => q.state === 'body').length;
    for (const q of this.p) {
      q.timer += dt;
      if (q.state === 'air') {
        const c = curl(q.x, q.y, t * 0.07, C.wind.turbScale), par = 0.55 + 0.45 * q.h;
        const fl = q.fA * TAU * q.fHz * Math.cos(TAU * q.fHz * t + q.fPh);
        q.x += (wx + C.wind.turb * c[0] + px * fl) * par * dt;
        q.y += (wy + C.wind.turb * c[1] + py * fl) * par * dt;
        q.fl += q.flR * dt; q.th += q.om * (1 + 0.5 * Math.abs(Math.sin(TAU * q.fHz * t + q.fPh))) * dt;
        q.h -= q.fall * (0.7 + 0.6 * Math.abs(Math.sin(q.fl))) * dt;    // 侧立时下落更快
        q.alpha = Math.min(1, q.timer / q.fin) * q.a;
        const face = env.faceAt ? env.faceAt(q.x, q.y) : 0;
        if (face > 0) q.alpha *= 1 - (1 - C.faceAlpha) * face;
        if (q.h <= 0) {
          q.h = 0; q.timer = 0;
          if (face > 0.2) q.state = 'fade';                          // 不落在脸上
          else if (env.bodyAt && env.bodyAt(q.x, q.y)) {
            if (landed < C.body.maxLanded && env.parentAt && rig) {
              const bone = env.parentAt(q.x, q.y); q.state = 'body'; landed++; q.stay = this._r(C.body.stay);
              q.parent = BONE_INDEX[bone] ?? BONE_INDEX.chest;
              const m = rig.world[q.parent], det = m[0] * m[3] - m[1] * m[2], X = q.x - m[4], Y = q.y - m[5];
              q.lx = (m[3] * X - m[2] * Y) / det; q.ly = (-m[1] * X + m[0] * Y) / det;   // 记录静止空间坐标
            } else q.state = 'fade';
          } else {
            q.state = 'water'; q.stay = this._r(C.water.stay);
            const R = C.water.ripple; env.onRipple && env.onRipple(q.x, q.y, R.amp, R.speed, R.wavelength, R.life);
          }
        }
        if (q.x > W + 80 || q.y > H + 80) q.state = 'dead';
      } else if (q.state === 'water') {
        const c = curl(q.x, q.y, t * 0.05); q.x += c[0] * C.water.drift * dt; q.y += c[1] * C.water.drift * dt; q.om *= Math.exp(-3 * dt); q.th += q.om * dt;
        if (q.timer > q.stay) { const k = clamp((q.timer - q.stay) / C.water.fade, 0, 1); q.alpha = q.a * (1 - k); q.sink = k; if (k >= 1) q.state = 'dead'; }
      } else if (q.state === 'body') {
        const m = rig.world[q.parent]; [q.x, q.y] = mat.apply(m, q.lx, q.ly);
        if (q.timer > q.stay) { const k = clamp((q.timer - q.stay) / C.body.fade, 0, 1); q.alpha = q.a * (1 - k); if (k >= 1) q.state = 'dead'; }
      } else if (q.state === 'fade') { q.alpha = Math.max(0, q.alpha - dt / 0.4); if (q.alpha <= 0) q.state = 'dead'; }
    }
    this.p = this.p.filter((q) => q.state !== 'dead');
    return this.p;
  }
  /** 渲染参数：按高度升序绘制（高处在上） */
  renderList() {
    return this.p.slice().sort((a, b) => a.h - b.h).map((q) => {
      const sc = q.s0 * (0.62 + 0.38 * q.h) * (q.sink ? 1 - 0.08 * q.sink : 1), cf = Math.cos(q.fl);
      return { tex: q.tex, x: q.x, y: q.y, rot: q.th, sx: sc * Math.max(0.18, Math.abs(cf)), sy: sc,
        back: cf < 0, alpha: q.alpha, blur: q.blur * q.h, dark: q.sink ? 0.15 * q.sink : 0 };
    });
  }
}
