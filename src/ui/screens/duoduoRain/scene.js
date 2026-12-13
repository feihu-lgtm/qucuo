// 雨中朵朵 · 首页雨景舞台（Live2D 式网格蒙皮）：骨骼与共享权重场、物理、三层雨与伞沿滴水、雨势循环、交互。依赖 live2d/kit.js。
// 所有坐标为原画布像素 2720×1530；rig 清单与贴图由 MANIFEST / IMAGES 提供。
import {
  TAU, DEG, clamp, smooth, soft, lerp, FixedStep, Spring, Pendulum, Chain, AccTracker, OneEuro,
  setRot, mul, applyX, applyY, buildMesh, packWeights, program, layoutXf, createSkinRenderer,
} from '../live2d/kit.js';

export const W = 2720, H = 1530;
// ---------- 骨骼 ----------
export const B = { ROOT: 0, CAM: 1, CHEST: 2, HEAD: 3, IRIS: 4, HAND: 5, UMB: 6, LA: 7, LB: 10, BT: 13, EL1: 15, EL2: 16, ER1: 17, ER2: 18, PIN: 19, MAN: 20, MANU: 21 };
export const NB = 22;
const CH = {
  LA: { b: B.LA, n: 3, root: [1000, 880], tip: [1050, 1530], f: [1.0, 0.85, 0.7], z: 0.38, cap: [2, 3.5, 5] },
  LB: { b: B.LB, n: 3, root: [720, 900], tip: [640, 1530], f: [1.2, 1.0, 0.85], z: 0.38, cap: [2, 3.5, 5] },
  BT: { b: B.BT, n: 2, root: [600, 900], tip: [520, 1530], f: [0.6, 0.5], z: 0.45, cap: [1.5, 2.5] },
};
const CHAIN_KEYS = ['LA', 'LB', 'BT'];
const WIRE = new Float32Array([0.2, 0.9, 1.0, 0.55]);
const JAW = [[870, 900], [885, 800], [950, 808], [1020, 820], [1090, 832], [1150, 836], [1165, 828], [1170, 1010]];
function ycut(x) {
  if (x < JAW[0][0]) return 900;
  if (x > JAW[JAW.length - 1][0]) return 1010;
  for (let i = 0; i < JAW.length - 1; i++) {
    const [x0, y0] = JAW[i], [x1, y1] = JAW[i + 1];
    if (x <= x1) return y0 + (y1 - y0) * ((x - x0) / Math.max(1, x1 - x0));
  }
  return 1010;
}
/** 头部共享权重：头部、躯干、垂发三层在颈缝处调用同一函数，位移完全一致 */
export const headW = (x, y) => { const yc = ycut(x); return 1 - smooth(yc - 5, yc + 35, y); };

function chainW(c, x, y, scale, list) {
  const s = clamp((y - c.root[1]) / (c.tip[1] - c.root[1]), 0, 0.9999), f = s * c.n, j = Math.floor(f), fr = f - j;
  let wj = 1;
  if (j > 0 && fr < 0.25) { const t = smooth(-0.25, 0.25, fr); list.push([c.b + j - 1, scale * (1 - t)]); wj = t; }
  if (j < c.n - 1 && fr > 0.75) { const t = smooth(0.75, 1.25, fr); list.push([c.b + j + 1, scale * t]); wj *= 1 - t; }
  list.push([c.b + j, scale * wj]);
}
/** 发丝运动场：按 x 软分区给三条链，后发、垂发、头部发梢共用 */
function hairField(x, y, scale, list) {
  const wA = smooth(860, 940, x), wB = smooth(560, 650, x) * (1 - wA), wT = 1 - wA - wB;
  if (wA > 1e-3) chainW(CH.LA, x, y, scale * wA, list);
  if (wB > 1e-3) chainW(CH.LB, x, y, scale * wB, list);
  if (wT > 1e-3) chainW(CH.BT, x, y, scale * wT, list);
}
const ellW = (x, y, cx, cy, rx, ry) => { const d = ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2; return d >= 1 ? 0 : (1 - d) * (1 - d); };
/** 软体权重：椭圆内 (1-d²)²，再乘偏下的斜坡（上缘贴着胸廓，下半部晃得最多） */
const lobeW = (x, y, c, r) => ellW(x, y, c[0], c[1], r[0], r[1]) * smooth(-0.75, 0.55, (y - c[1]) / r[1]);

export function makeWeightFns(A) {
  const rest = A.restHand, [bL, bR] = A.eyeBand;
  const lidW = (x, y) => {
    let w = 0;
    for (const [x0, y0, x1, y1] of [bL, bR]) {
      const yc = (y0 + y1) / 2 + 2;
      const wx = smooth(x0 - 4, x0 + 18, x) * (1 - smooth(x1 - 18, x1 + 4, x));
      w = Math.max(w, wx * smooth(y0 - 14, y0 + 6, y) * (1 - smooth(yc - 4, yc + 4, y)));
    }
    return w;
  };
  const faceW = (x, y) => Math.max(0, 1 - ((x - 1090) / 240) ** 2 - ((y - 600) / 250) ** 2) ** 1.5;
  const one = (b) => (x, y, bi, bw) => { bi[0] = b; bw[0] = 1; };
  const L = [];
  const fns = {
    L00_B0_forest: one(B.CAM),
    L01_B1_swordsman: (x, y, bi, bw) => { const u = 1 - smooth(600, 680, y); packWeights([[B.MANU, u], [B.MAN, 1 - u]], bi, bw); },
    L02_U1_canopy: one(B.UMB),
    L03_W1_backhair: (x, y, bi, bw) => { L.length = 0; const h = headW(x, y); L.push([B.HEAD, h]); hairField(x, y, 1 - h, L); packWeights(L, bi, bw); },
    L04_W2_torso: (x, y, bi, bw, ex) => {
      const h = headW(x, y);
      const hand = smooth(rest[0] - 30, rest[0] + 6, x) * smooth(rest[1] - 30, rest[1] + 6, y) * (1 - smooth(rest[2] - 6, rest[2] + 30, x));
      const grip = smooth(1492, 1518, x) * smooth(1222, 1250, y);   // 新握伞手底下的躯干
      const st = Math.max(hand, grip);                                // 两只手所在处钉死不动
      packWeights([[B.ROOT, st], [B.HEAD, h * (1 - st)], [B.CHEST, (1 - h) * (1 - st)]], bi, bw);
      const k = (1 - st) * (1 - h);
      ex[1] = k * lobeW(x, y, A.chestA, A.chestR[0]); ex[2] = k * lobeW(x, y, A.chestB, A.chestR[1]);
    },
    L05_W3_locks: (x, y, bi, bw) => { L.length = 0; const h = headW(x, y); L.push([B.HEAD, h]); hairField(x, y, 1 - h, L); packWeights(L, bi, bw); },
    L06_P1_pole: one(B.UMB),
    L07_W4s_sclera: (x, y, bi, bw, ex) => { bi[0] = B.HEAD; bw[0] = 1; ex[0] = faceW(x, y); },
    L08_W4c_iris: (x, y, bi, bw, ex) => { bi[0] = B.IRIS; bw[0] = 1; ex[0] = faceW(x, y); },
    L09_W4_head: (x, y, bi, bw, ex) => {
      L.length = 0; const h = headW(x, y); L.push([B.HEAD, h]); hairField(x, y, 1 - h, L); packWeights(L, bi, bw);
      ex[0] = faceW(x, y) * h; ex[3] = lidW(x, y);
    },
    L_W4b_blink: (x, y, bi, bw, ex) => { bi[0] = B.HEAD; bw[0] = 1; ex[0] = faceW(x, y); },
    L09b_U1f_canopyFront: one(B.UMB),   // 伞纸前沿：在头发之前，随伞走，不随头发
    L10_A1_pinTassel: one(B.PIN), L11_A2_earL1: one(B.EL1), L12_A2_earL2: one(B.EL2), L13_A3_earR1: one(B.ER1), L14_A3_earR2: one(B.ER2),
    L15_H1_hand: one(B.ROOT),   // 握伞手不动
  };
  return fns;
}
export const MESH_STEP = {
  L00_B0_forest: 680, L01_B1_swordsman: 40, L02_U1_canopy: 48, L03_W1_backhair: 28, L04_W2_torso: 22, L05_W3_locks: 20, L06_P1_pole: 40,
  L07_W4s_sclera: 12, L08_W4c_iris: 8, L09_W4_head: 16, L_W4b_blink: 12, L09b_U1f_canopyFront: 48, L10_A1_pinTassel: 20, L11_A2_earL1: 30, L12_A2_earL2: 30,
  L13_A3_earR1: 30, L14_A3_earR2: 30, L15_H1_hand: 20,
};
export const DRAW_ORDER = [
  'L00_B0_forest', '#far', '#splash', 'L01_B1_swordsman', '#mandrip', '#mid', 'L02_U1_canopy', '#drip', 'L03_W1_backhair', 'L04_W2_torso',
  'L05_W3_locks', 'L06_P1_pole', 'L09_W4_head', 'L_W4b_blink', 'L09b_U1f_canopyFront', 'L10_A1_pinTassel', 'L11_A2_earL1',
  'L12_A2_earL2', 'L13_A3_earR1', 'L14_A3_earR2', 'L15_H1_hand', '#near',
];

// ---------- 参数槽（物理状态，渲染时在两步之间插值） ----------
const P_ = { dy: 0, rot: 1, cs: 2, hRot: 3, hDy: 4, gx: 5, gy: 6, ix: 7, iy: 8, umb: 9, handY: 10, laX: 11, laY: 12, lbX: 13, lbY: 14,
  LA: 15, LB: 18, BT: 21, el1: 23, el2: 24, er1: 25, er2: 26, pin: 27, blink: 28, lid: 29, parX: 30, parY: 31, manDy: 32, manU: 33, rainI: 34, bright: 35 };
const NP = 36;

export class DuoduoRig {
  constructor(A, { reduced = false, rng = Math.random } = {}) {
    this.A = A; this.R = reduced ? 0.3 : 1; this.rng = rng; this.t = 0;
    this.cur = new Float32Array(NP); this.prev = new Float32Array(NP); this.out = new Float32Array(NP);
    this.settle = new Spring(1.1, 0.55); this.tilt = new Spring(0.9, 0.5); this.nod = new Spring(1.0, 0.55); this.lift = new Spring(0.8, 0.5);
    this.umb = new Spring(0.55, 0.45);
    this.lobe = [new Spring(1.9, 0.2), new Spring(1.8, 0.18), new Spring(2.1, 0.2), new Spring(2.0, 0.18)];
    this.yaw = new Spring(0.8, 0.6); this.prevPh = 0;
    this.ch = { LA: new Chain([217, 217, 216], CH.LA.f, CH.LA.z, CH.LA.cap, 1.2), LB: new Chain([210, 210, 210], CH.LB.f, CH.LB.z, CH.LB.cap, 1.2), BT: new Chain([315, 315], CH.BT.f, CH.BT.z, CH.BT.cap, 1.0) };
    this.pd = { el1: new Pendulum(95, 1.1, 0.38, 6, 0.6, 0.4), el2: new Pendulum(90, 1.6, 0.30, 10, 0.6, 1.3), er1: new Pendulum(90, 1.1, 0.38, 6, 0.6, 2.2),
      er2: new Pendulum(100, 1.6, 0.30, 10, 0.6, 3.1), pin: new Pendulum(140, 0.9, 0.45, 5, 0.8, 4.0) };
    this.acc = { chest: new AccTracker(), chestPt: new AccTracker(), head: new AccTracker(), el1: new AccTracker(), el2: new AccTracker(), er1: new AccTracker(), er2: new AccTracker(), pin: new AccTracker(), lA: new AccTracker(), lB: new AccTracker(), lT: new AccTracker() };
    this.gazeT = [0, 0]; this.gaze = [0, 0]; this.inside = false; this.sacc = [0, 0]; this.saccT = [0, 0]; this.nextSacc = 1.5;
    this.parT = [0, 0]; this.par = [0, 0]; this.nextBlink = 2.2; this.blinkT = -1; this.dbl = false;
    this.rainOverride = null; this.cool = 0;
    this.M = new Float32Array(6 * NB); this.tmp = new Float32Array(12);
    this.chainList = [['LA', this.acc.lA], ['LB', this.acc.lB], ['BT', this.acc.lT]];
    this.step(1 / 120); this.prev.set(this.cur);
  }
  // ----- 输入 -----
  look(nx, ny, inside = true) { this.gazeT[0] = clamp(nx, -1, 1); this.gazeT[1] = clamp(ny, -1, 1); this.inside = inside; }
  leave() { this.gazeT[0] = this.gazeT[1] = 0; this.inside = false; this.parT[0] = this.parT[1] = 0; }
  parallax(nx, ny) { this.parT[0] = this.R < 1 ? 0 : clamp(nx, -1, 1); this.parT[1] = this.R < 1 ? 0 : clamp(ny, -1, 1); }
  blink() { if (this.blinkT < 0) this.blinkT = 0; }
  tapFace() { this.blink(); this.tilt.kick((this.rng() < 0.5 ? -1 : 1) * 0.8 * DEG * this.tilt.w); }
  tapChest() { const L = this.lobe; L[1].kick(150 * this.R + 25); L[3].kick(135 * this.R + 22); L[0].kick(-35); L[2].kick(35); this.settle.kick(6); }
  tapBody() { if (this.cool <= 0) { this.settle.kick(18 * this.R); this.lobe[1].kick(40 * this.R); this.lobe[3].kick(36 * this.R); this.cool = 0.55; } }
  shakeUmbrella() { this.umb.kick(0.5 * DEG * this.umb.w * 1.6); this.shake = true; }
  startGame() { this.nod.kick(6 * this.nod.w); this.umb.kick(-0.3 * DEG * this.umb.w); this.shake = true; }
  // ----- 由参数求骨骼（插值后的参数或当前参数） -----
  bones(P, k = 1, M = this.M) {
    const A = this.A, t = this.tmp;
    setRot(M, 0, 0, 0, 0);
    setRot(M, 6 * B.CAM, 0, 0, 0, -6 * P[P_.parX], -3 * P[P_.parY]);
    // 胸廓：绕 (1180,1530) 微转，再纵向缩放（以 y=1530 为基线）并整体上提
    const cs = k * P[P_.cs], dy = k * P[P_.dy];
    t[0] = 1; t[1] = 0; t[2] = 0; t[3] = 1 + cs; t[4] = 0; t[5] = -1530 * cs + dy;
    setRot(t, 6, k * P[P_.rot], 1180, 1530); mul(M, 6 * B.CHEST, t, 6, t, 0);
    setRot(t, 0, k * P[P_.hRot], A.headPivot[0], A.headPivot[1], 0, k * P[P_.hDy]);
    mul(M, 6 * B.HEAD, M, 6 * B.CHEST, t, 0);
    setRot(t, 0, 0, 0, 0, k * P[P_.ix], k * P[P_.iy]); mul(M, 6 * B.IRIS, M, 6 * B.HEAD, t, 0);
    setRot(M, 6 * B.HAND, 0, 0, 0, 0, 0);   // 手不动：伞只绕握伞点转
    setRot(t, 0, k * P[P_.umb], A.G[0], A.G[1]); mul(M, 6 * B.UMB, M, 6 * B.HAND, t, 0);
    for (const key of CHAIN_KEYS) {
      const c = CH[key];
      for (let j = 0; j < c.n; j++) {
        const px = c.root[0] + (c.tip[0] - c.root[0]) * j / c.n, py = c.root[1] + (c.tip[1] - c.root[1]) * j / c.n;
        setRot(t, 0, k * P[P_[key] + j], px, py);
        mul(M, 6 * (c.b + j), M, 6 * (j === 0 ? B.HEAD : c.b + j - 1), t, 0);
      }
    }
    this._pend(M, k, B.EL1, B.HEAD, P[P_.el1], A.earL.pivot1); this._pend(M, k, B.EL2, B.EL1, P[P_.el2], A.earL.pivot2);
    this._pend(M, k, B.ER1, B.HEAD, P[P_.er1], A.earR.pivot1); this._pend(M, k, B.ER2, B.ER1, P[P_.er2], A.earR.pivot2);
    this._pend(M, k, B.PIN, B.HEAD, P[P_.pin], A.pinTassel);
    setRot(M, 6 * B.MAN, 0, 0, 0, -4 * P[P_.parX], -2 * P[P_.parY] + k * P[P_.manDy]);
    setRot(t, 0, k * P[P_.manU], 2080, 1060); mul(M, 6 * B.MANU, M, 6 * B.MAN, t, 0);
    return M;
  }
  _pend(M, k, b, parent, ang, p) { const t = this.tmp; setRot(t, 0, k * ang, p[0], p[1]); mul(M, 6 * b, M, 6 * parent, t, 0); }
  _hp(M, b, p, tr, h) { tr.push(applyX(M, 6 * b, p[0], p[1]), applyY(M, 6 * b, p[0], p[1]), h); }
  // ----- 物理一步 -----
  step(h) {
    const c = this.cur, R = this.R, A = this.A; this.prev.set(c); this.t += h; const t = this.t; this.cool -= h;
    const ph = (t / 4.6) % 1, breath = ph < 0.4 ? 0.5 - 0.5 * Math.cos(Math.PI * ph / 0.4) : 0.5 + 0.5 * Math.cos(Math.PI * (ph - 0.4) / 0.6);
    const n1 = Math.sin(TAU * 0.13 * t + 0.7) * 0.6 + Math.sin(TAU * 0.29 * t + 2.1) * 0.4;
    const sway = R * (0.3 * Math.sin(TAU * 0.045 * t) + 0.2 * Math.sin(TAU * 0.071 * t + 1.3) + 0.12 * n1);
    this.settle.step(0, h); this.tilt.step(0, h); this.nod.step(0, h); this.lift.step(0, h);
    c[P_.dy] = -1.8 * R * breath + 0.6 * sway + this.settle.x; c[P_.cs] = 0.0035 * R * breath; this.yaw.step(this.yaw.w * this.yaw.w * 0.6 * DEG * this.gaze[0], h); c[P_.rot] = 0.2 * DEG * sway + this.yaw.x;
    // 视线：进入 0.35s、离开 0.8s；待机小扫视
    const tau = this.inside ? 0.35 : 0.8, kg = 1 - Math.exp(-h / tau);
    this.gaze[0] += (this.gazeT[0] - this.gaze[0]) * kg; this.gaze[1] += (this.gazeT[1] - this.gaze[1]) * kg;
    this.nextSacc -= h;
    if (this.nextSacc <= 0) { this.saccT[0] = (this.rng() - 0.5) * 0.24; this.saccT[1] = (this.rng() - 0.5) * 0.12; this.nextSacc = 1.2 + this.rng() * 2.0; }
    const ks = 1 - Math.exp(-h / 0.04); this.sacc[0] += (this.saccT[0] - this.sacc[0]) * ks; this.sacc[1] += (this.saccT[1] - this.sacc[1]) * ks;
    const gx = this.gaze[0], gy = this.gaze[1];
    c[P_.hRot] = (0.6 * R * Math.sin(TAU * 0.09 * t) * 0.6 + 0.4 * sway + 1.2 * gx) * DEG + this.tilt.x;
    c[P_.hDy] = this.nod.x; c[P_.gx] = 2.5 * gx; c[P_.gy] = 1.2 * gy;
    c[P_.ix] = 0; c[P_.iy] = 0;  // 眼球不转（避免恐怖谷），只保留头部与面部的微转
    // 伞：风噪驱动 + 冲量；手随肩
    const wind = R * 0.08 * DEG * (0.7 * Math.sin(TAU * 0.11 * t + 0.4) + 0.3 * Math.sin(TAU * 0.23 * t + 2.0));
    this.umb.step(this.umb.w * this.umb.w * wind, h); c[P_.umb] = soft(this.umb.x, 0.35 * DEG); c[P_.handY] = this.lift.x;
    // 胸部软体
    {
      const M0 = this.bones(c, 1), cx = 1275, cy = 1305;
      this.acc.chestPt.push(applyX(M0, 6 * B.CHEST, cx, cy), applyY(M0, 6 * B.CHEST, cx, cy), h);
    }
    const ax = this.acc.chestPt.ax, ay = this.acc.chestPt.ay;
    const L = this.lobe, kc = 0.15 * L[1].w * L[1].w;
    if (this.prevPh < 0.4 && ph >= 0.4) { L[1].kick(28 * R); L[3].kick(24 * R); }   // 吸气到顶，轻轻一弹
    this.prevPh = ph;
    L[0].step(-2.5 * ax + kc * (L[2].x - L[0].x), h); L[1].step(-1.2 * ay + kc * (L[3].x - L[1].x), h);
    L[2].step(-2.5 * ax + kc * (L[0].x - L[2].x), h); L[3].step(-1.2 * ay + kc * (L[1].x - L[3].x), h);
    const sag = 0.35 * Math.max(0, sway) + 0.4 * Math.max(0, this.settle.x);
    c[P_.laX] = soft(L[0].x, 5); c[P_.laY] = soft(L[1].x + sag, 14); c[P_.lbX] = soft(L[2].x, 5); c[P_.lbY] = soft(L[3].x + sag, 14);
    // 头部变换 → 各枢轴加速度
    const M = this.bones(c, 1);
    const windHair = R * 30 * Math.sin(TAU * 0.17 * t + 1.1);
    for (let q = 0; q < 3; q++) {
      const key = this.chainList[q][0], tr = this.chainList[q][1]; this._hp(M, B.HEAD, CH[key].root, tr, h); this.ch[key].step(tr.ax + windHair, tr.ay, h);
      for (let j = 0; j < CH[key].n; j++) c[P_[key] + j] = this.ch[key].angle(j);
    }
    this._hp(M, B.HEAD, A.earL.pivot1, this.acc.el1, h); this.pd.el1.step(this.acc.el1.ax, this.acc.el1.ay, t, h, R);
    this._hp(M, B.EL1, A.earL.pivot2, this.acc.el2, h); this.pd.el2.step(this.acc.el2.ax, this.acc.el2.ay, t, h, R);
    this._hp(M, B.HEAD, A.earR.pivot1, this.acc.er1, h); this.pd.er1.step(this.acc.er1.ax, this.acc.er1.ay, t, h, R);
    this._hp(M, B.ER1, A.earR.pivot2, this.acc.er2, h); this.pd.er2.step(this.acc.er2.ax, this.acc.er2.ay, t, h, R);
    this._hp(M, B.HEAD, A.pinTassel, this.acc.pin, h); this.pd.pin.step(this.acc.pin.ax, this.acc.pin.ay, t, h, R);
    c[P_.el1] = this.pd.el1.angle; c[P_.el2] = this.pd.el2.angle; c[P_.er1] = this.pd.er1.angle; c[P_.er2] = this.pd.er2.angle; c[P_.pin] = this.pd.pin.angle;
    // 眨眼：间隔 2–7s 对数正态，15% 连眨；闭 70ms、停 40ms、睁 140ms
    this.nextBlink -= h;
    if (this.blinkT < 0 && this.nextBlink <= 0) {
      this.blinkT = 0; this.dbl = this.rng() < 0.15;
      const g = Math.sqrt(-2 * Math.log(1 - this.rng() * 0.999)) * Math.cos(TAU * this.rng());
      this.nextBlink = clamp(Math.exp(Math.log(3.8) + 0.35 * g), 2, 7);
    }
    let bl = 0;
    if (this.blinkT >= 0) {
      const u = (this.blinkT += h);
      bl = u < 0.07 ? u / 0.07 : u < 0.11 ? 1 : u < 0.25 ? 1 - (u - 0.11) / 0.14 : 0;
      bl = bl * bl * (3 - 2 * bl);
      if (u >= 0.25) { this.blinkT = -1; if (this.dbl) { this.dbl = false; this.nextBlink = 0.12; } }
    }
    c[P_.blink] = bl; c[P_.lid] = Math.min(bl / 0.55, 1);
    // 视差
    const kp = 1 - Math.exp(-h / (this.inside ? 0.35 : 0.8)); this.par[0] += (this.parT[0] - this.par[0]) * kp; this.par[1] += (this.parT[1] - this.par[1]) * kp;
    c[P_.parX] = this.par[0]; c[P_.parY] = this.par[1];
    // 男子
    const mph = (t / 5.2) % 1; c[P_.manDy] = -0.8 * R * (0.5 - 0.5 * Math.cos(TAU * mph)); c[P_.manU] = R * 0.1 * DEG * Math.sin(TAU * 0.07 * t + 0.5);
    // 雨势：细雨 → 骤雨 → 雨歇，90s 一周期
    c[P_.rainI] = this.rainOverride != null ? this.rainOverride : rainCurve((t % 90) / 90);
    c[P_.bright] = 0.03 * (1 - smooth(0.12, 0.4, c[P_.rainI]));
  }
  /** 渲染用：两步之间按 alpha 插值 */
  lerpOut(alpha) { const a = this.prev, b = this.cur, o = this.out; for (let i = 0; i < NP; i++) o[i] = a[i] + (b[i] - a[i]) * alpha; return o; }
  static get P() { return P_; }
}
const RAIN_KEYS = [[0, 0.5], [0.3, 0.5], [0.45, 1.6], [0.66, 1.6], [0.82, 0.15], [0.94, 0.15], [1, 0.5]];
export function rainCurve(p) {
  for (let i = 0; i < RAIN_KEYS.length - 1; i++) {
    const [a, va] = RAIN_KEYS[i], [b, vb] = RAIN_KEYS[i + 1];
    if (p <= b) { const u = (p - a) / (b - a); return va + (vb - va) * (0.5 - 0.5 * Math.cos(Math.PI * u)); }
  }
  return 0.5;
}

// ---------- 粒子：伞沿滴水、男子伞滴水、地面溅水 ----------
export class Particles {
  constructor(rim, manRim, rng = Math.random, cap = 24) {
    this.rng = rng; this.cap = cap;
    this.em = rim.map(([x, y]) => ({ x, y, r: 0, grow: 1.5 + rng() * 3.5, age: rng() * 3 }));
    this.mem = manRim.map(([x, y]) => ({ x, y, r: 0, grow: 2 + rng() * 4, age: rng() * 4 }));
    this.fall = []; this.mfall = []; this.spl = [];
    this.data = { drip: new Float32Array(8 * 64), man: new Float32Array(8 * 32), spl: new Float32Array(8 * 32) };
    this.counts = { drip: 0, man: 0, spl: 0 };
  }
  step(h, I, umbM, manM, shake) {
    const rng = this.rng, g = 9000;
    this._grow(this.em, this.fall, 6, umbM, shake, h, I); this._grow(this.mem, this.mfall, 4, manM, false, h, I);
    this._fly(this.fall, h); this._fly(this.mfall, h);
    if (shake) for (let k = 0; k < 10 && this.fall.length < 48; k++) {
      const e = this.em[(rng() * this.em.length) | 0]; const x = applyX(umbM, 0, e.x, e.y), y = applyY(umbM, 0, e.x, e.y);
      this.fall.push({ x, y, px: x, py: y, vx: (rng() - 0.2) * 420, vy: -rng() * 300, r: 2 + rng() * 2.5 });
    }
    // 溅水：路面与石墙顶，每秒 6–10 个 × 雨势
    let n = (6 + 4 * rng()) * I * h; while (n > 0) { if (rng() < n) { const wall = rng() < 0.3; this.spl.push({ x: wall ? 2330 + rng() * 380 : 2100 + rng() * 620, y: wall ? 1070 + rng() * 20 : 1250 + rng() * 270, age: 0 }); } n -= 1; }
    for (let i = this.spl.length - 1; i >= 0; i--) { this.spl[i].age += h; if (this.spl[i].age > 0.18) this.spl.splice(i, 1); }
    if (this.spl.length > 32) this.spl.splice(0, this.spl.length - 32);
  }
  _grow(list, out, maxR, M, burst, h, I) {
    const rng = this.rng;
    for (const e of list) {
      e.age += h * (0.5 + I);
      e.r = 1.5 + (maxR - 1.5) * clamp(e.age / e.grow, 0, 1);
      if (e.age >= e.grow || (burst && e.age > 0.3 * e.grow)) {
        if (out.length < this.cap) {
          const x = applyX(M, 0, e.x, e.y), y = applyY(M, 0, e.x, e.y);
          out.push({ x, y, px: x, py: y, vx: burst ? (rng() - 0.3) * 260 : 0, vy: burst ? -60 * rng() : 40, r: e.r });
        }
        e.age = 0; e.grow = 1.5 + rng() * 3.5; e.r = 1.5;
      }
    }
  }
  _fly(arr, h) {
    for (let i = arr.length - 1; i >= 0; i--) {
      const p = arr[i]; p.px = p.x; p.py = p.y; p.vy += 9000 * h; p.vx *= 1 - 1.5 * h; p.vy = Math.min(p.vy, 2600);
      p.x += p.vx * h; p.y += p.vy * h; if (p.y > H + 30) arr.splice(i, 1);
    }
  }
  /** 写入点精灵数据（x, y, size, alpha, stretch, kind, 0, 0），位置按 alpha 插值 */
  pack(alpha, umbM, manM) {
    const put = (buf, i, x, y, s, a, st, kind) => { const o = 8 * i; buf[o] = x; buf[o + 1] = y; buf[o + 2] = s; buf[o + 3] = a; buf[o + 4] = st; buf[o + 5] = kind; };
    let i = 0; const d = this.data.drip;
    for (const e of this.em) { if (i >= 64) break; put(d, i++, applyX(umbM, 0, e.x, e.y), applyY(umbM, 0, e.x, e.y) + e.r * 0.6, e.r, 0.85, 1, 0); }
    for (const p of this.fall) { if (i >= 64) break; const vy = Math.abs(p.vy); put(d, i++, lerp(p.px, p.x, alpha), lerp(p.py, p.y, alpha), p.r, 0.8, clamp(vy / 1500, 1, 3), 0); }
    this.counts.drip = i; i = 0; const m = this.data.man;
    for (const e of this.mem) { if (i >= 32) break; put(m, i++, applyX(manM, 0, e.x, e.y), applyY(manM, 0, e.x, e.y) + e.r * 0.5, e.r, 0.55, 1, 2); }
    for (const p of this.mfall) { if (i >= 32) break; put(m, i++, lerp(p.px, p.x, alpha), lerp(p.py, p.y, alpha), p.r, 0.5, clamp(Math.abs(p.vy) / 1500, 1, 3), 2); }
    this.counts.man = i; i = 0; const s = this.data.spl;
    for (const p of this.spl) { const u = p.age / 0.18, sc = 0.4 + 0.6 * smooth(1250, 1530, p.y); put(s, i++, p.x, p.y, (12 + 16 * u) * sc, (1 - u) * 0.6, 1, 1); }
    this.counts.spl = i;
  }
}

// ---------- 雨、雾、粒子着色器 ----------
const FULL_VS = `#version 300 es
const vec2 P[3]=vec2[3](vec2(-1.,-1.),vec2(3.,-1.),vec2(-1.,3.)); void main(){ gl_Position=vec4(P[gl_VertexID],0.,1.); }`;
const RAIN_FS = `#version 300 es
precision highp float;
uniform vec4 uMap; uniform float uT; uniform vec4 uP; uniform vec4 uQ; uniform vec4 uDry; uniform float uFog; uniform float uI;
out vec4 o;
float hash(float n){ return fract(sin(n*127.1)*43758.5453); }
float vnoise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  float a=hash(i.x+i.y*57.), b=hash(i.x+1.+i.y*57.), c=hash(i.x+(i.y+1.)*57.), d=hash(i.x+1.+(i.y+1.)*57.);
  return mix(mix(a,b,f.x),mix(c,d,f.x),f.y); }
void main(){
  vec2 cp = vec2((gl_FragCoord.x - uMap.z)/uMap.x, (uMap.w - gl_FragCoord.y)/uMap.y);
  float ang = 0.0698; vec2 q = vec2(cp.x*cos(ang) - cp.y*sin(ang), cp.x*sin(ang) + cp.y*cos(ang));
  float cell=uP.x, len=uP.y, speed=uP.z, wid=uP.w, alpha=uQ.x, dens=uQ.y*uI, seed=uQ.z;
  float col=floor(q.x/cell), h=hash(col+seed), h2=hash(col*1.7+seed+3.1), h3=hash(col*2.3+seed+7.7);
  float v=0.;
  if(h < clamp(dens,0.,1.)){
    float period = len*(2.5+5.*h3); float sp=speed*(0.8+0.4*h2);
    float y = mod(q.y - uT*sp + h2*997., period);
    float body = smoothstep(0., len*0.3, y)*(1.-smoothstep(len*0.55, len, y));
    float off = (h-0.5)*0.5*cell; float x = abs(q.x - (col+0.5)*cell - off);
    float aa = fwidth(q.x)*0.8;
    float across = 1.-smoothstep(wid*0.5, wid*0.5+aa+0.5, x);
    v = body*across*(0.55+0.45*h2);
  }
  float dry = 1.;
  if(uDry.z>0.){ vec2 d=(cp-uDry.xy)/uDry.zw; dry=smoothstep(0.7,1.25,length(d)); }
  float a = v*alpha*dry;
  vec3 col3 = vec3(0.86,0.9,0.94)*a;
  float fog=0.;
  if(uFog>0.){ float band=smoothstep(2050.,2350.,cp.x)*smoothstep(650.,900.,cp.y)*(1.-smoothstep(1150.,1450.,cp.y));
    fog = uFog*band*(0.5+0.5*vnoise(cp*0.004+vec2(uT*0.012,uT*0.004))); }
  o = vec4(col3 + vec3(0.78,0.8,0.8)*fog, a*0.55 + fog);
}`;
const PT_VS = `#version 300 es
precision highp float;
layout(location=0) in vec4 aA; layout(location=1) in vec4 aB; uniform vec4 uXf; uniform float uPx;
out float vA; out float vS; out float vK;
void main(){ vec2 c=aA.xy*uXf.xy+uXf.zw; gl_Position=vec4(c.x,-c.y,0.,1.); gl_PointSize=max(2.,aA.z*2.*aB.x*uPx+2.); vA=aA.w; vS=aB.x; vK=aB.y; }`;
const PT_FS = `#version 300 es
precision highp float;
in float vA; in float vS; in float vK; out vec4 o;
void main(){
  vec2 p = gl_PointCoord*2.-1.;
  if(vK>0.5 && vK<1.5){ float r=length(p); float ring=smoothstep(0.55,0.75,r)*(1.-smoothstep(0.8,1.,r)); float a=ring*vA; o=vec4(vec3(0.85,0.88,0.9)*a,a*0.7); return; }
  // 水滴：上窄下圆，内部几乎透明，靠亮边、高光和底部暗弧表现玻璃感
  float taper = 1.0 + 0.55*clamp(-p.y, 0., 1.);
  vec2 e = vec2(p.x*vS*1.1*taper, p.y); float r = length(e);
  float body = 1.-smoothstep(0.78, 0.98, r);
  float rim = smoothstep(0.5, 0.92, r)*body;
  float spec = 1.-smoothstep(0., 0.26, length(e-vec2(-0.28,-0.2)));
  float shade = smoothstep(0.25, 0.85, p.y)*body;
  float soft = vK>1.5 ? 0.55 : 1.;
  float a = (body*0.10 + rim*0.32 + spec*0.55 + shade*0.12)*vA*soft;
  vec3 c = (vec3(0.97)*(rim*0.32 + spec*0.55) + vec3(0.62,0.66,0.68)*body*0.10 + vec3(0.18,0.2,0.2)*shade*0.12)*vA*soft;
  o = vec4(c, a);
}`;

export function createFx(gl) {
  const rain = program(gl, FULL_VS, RAIN_FS, ['uMap', 'uT', 'uP', 'uQ', 'uDry', 'uFog', 'uI']);
  const pts = program(gl, PT_VS, PT_FS, ['uXf', 'uPx']);
  const vao = gl.createVertexArray(); const vb = gl.createBuffer();
  gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, 4 * 8 * 64, gl.DYNAMIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 32, 0);
  gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 32, 16); gl.bindVertexArray(null);
  const empty = gl.createVertexArray();
  // 三层雨：按原图实测（偏竖直约 4°，长度中位 34px、p90 73px），占比 60/35/5
  const LAYERS = { far: { P: [14, 32, 1800, 2.0], Q: [0.10, 0.55, 11], dry: 0, fog: 0.06 }, mid: { P: [22, 52, 2600, 3.0], Q: [0.14, 0.42, 23], dry: 0, fog: 0 }, near: { P: [70, 130, 4200, 6.0], Q: [0.08, 0.22, 37], dry: 1, fog: 0 } };
  function rainPass(name, L, dpr, T, I) {
    const c = LAYERS[name]; gl.useProgram(rain.p);
    gl.uniform4f(rain.u.uMap, L.s * dpr, L.s * dpr, L.ox * dpr, (L.ch - L.oy) * dpr);
    gl.uniform1f(rain.u.uT, T % 1024); gl.uniform4fv(rain.u.uP, c.P); gl.uniform4f(rain.u.uQ, c.Q[0], c.Q[1], c.Q[2], 0);
    gl.uniform4f(rain.u.uDry, 1040, 620, c.dry ? 330 : 0, 400); gl.uniform1f(rain.u.uFog, c.fog); gl.uniform1f(rain.u.uI, I);
    gl.bindVertexArray(empty); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.bindVertexArray(null);
  }
  function points(buf, count, xf, pxScale) {
    if (!count) return; gl.useProgram(pts.p); gl.uniform4fv(pts.u.uXf, xf); gl.uniform1f(pts.u.uPx, pxScale);
    gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferSubData(gl.ARRAY_BUFFER, 0, buf.subarray(0, 8 * count));
    gl.drawArrays(gl.POINTS, 0, count); gl.bindVertexArray(null);
  }
  return { rainPass, points };
}

// ---------- 雨声：WebAudio 粉噪声带通合成，无音频文件 ----------
export class RainAudio {
  constructor() { this.ctx = null; this.on = false; }
  start() {
    if (this.ctx) { this.ctx.resume(); this.on = true; return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    const ctx = this.ctx = new AC(); const n = ctx.sampleRate * 4, buf = ctx.createBuffer(1, n, ctx.sampleRate), d = buf.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    for (let i = 0; i < n; i++) { const w = Math.random() * 2 - 1; b0 = 0.99886 * b0 + w * 0.0555179; b1 = 0.99332 * b1 + w * 0.0750759; b2 = 0.969 * b2 + w * 0.153852; b3 = 0.8665 * b3 + w * 0.3104856; b4 = 0.55 * b4 + w * 0.5329522; b5 = -0.7616 * b5 - w * 0.016898; d[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11; b6 = w * 0.115926; }
    const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true;
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1400; bp.Q.value = 0.55;
    const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 300;
    this.gain = ctx.createGain(); this.gain.gain.value = 0;
    src.connect(bp).connect(hp).connect(this.gain).connect(ctx.destination); src.start(); this.on = true;
  }
  stop() { if (this.ctx) this.ctx.suspend(); this.on = false; }
  intensity(I) { if (this.ctx && this.on) this.gain.gain.setTargetAtTime(0.05 + 0.22 * clamp(I / 1.6, 0, 1), this.ctx.currentTime, 0.4); }
  plinks(n = 6) {
    if (!this.ctx || !this.on) return; const ctx = this.ctx;
    for (let i = 0; i < n; i++) {
      const t0 = ctx.currentTime + 0.12 + Math.random() * 0.45, o = ctx.createOscillator(), g = ctx.createGain();
      o.frequency.value = 1700 + Math.random() * 1100; o.type = 'sine';
      g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(0.06, t0 + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.09);
      o.connect(g).connect(ctx.destination); o.start(t0); o.stop(t0 + 0.1);
    }
  }
}

// ---------- 构图：16:9 画布 cover 进视口，焦点在脸与握伞点之间 ----------
export function layout(cw, ch, menuW = 0) {
  const portrait = ch > cw;
  const s = Math.max(cw / W, ch / H) * (portrait ? 1.0 : 1.0);
  const fx = portrait ? 1080 : 1150, fy = portrait ? 700 : 760;
  const tx = portrait ? 0.5 : Math.max(0.3, ((cw - menuW) / 2) / cw), ty = portrait ? 0.42 : 0.5;
  const ox = clamp(tx * cw - fx * s, cw - W * s, 0), oy = clamp(ty * ch - fy * s, ch - H * s, 0);
  return { s, ox, oy, cw, ch };
}

// ---------- 引擎 ----------
export function createStage({ canvas, manifest, images, alphaCanvas, opts = {} }) {
  const R = createSkinRenderer(canvas); if (!R) return null;
  const { gl } = R; const fx = createFx(gl); const A = manifest.anchors;
  const reduced = !!opts.reduced; const rig = new DuoduoRig(A, { reduced });
  const fns = makeWeightFns(A); const layers = {};
  for (const l of manifest.layers) {
    const img = images[l.key]; if (!img) continue;
    const [x0, y0, x1, y1] = l.box, ac = alphaCanvas(img), sx = img.width / (x1 - x0), sy = img.height / (y1 - y0);
    const alphaAt = (x, y) => { const px = Math.floor((x - x0) * sx), py = Math.floor((y - y0) * sy); if (px < 0 || py < 0 || px >= img.width || py >= img.height) return 0; return ac[4 * (py * img.width + px) + 3]; };
    const pins = l.key.includes('earL1') ? [A.earL.pivot1] : l.key.includes('earL2') ? [A.earL.pivot2] : l.key.includes('earR1') ? [A.earR.pivot1] : l.key.includes('earR2') ? [A.earR.pivot2] : l.key.includes('pinTassel') ? [A.pinTassel] : [];
    const m = buildMesh({ box: l.box, step: MESH_STEP[l.key] || 24, texBox: l.box, alphaAt: l.key === 'L00_B0_forest' ? () => 255 : alphaAt, weightFn: fns[l.key], pins });
    layers[l.key] = { h: R.mesh(m), tex: R.texture(img), verts: m.n };
  }
  const pt = new Particles(manifest.rim, manifest.manRim);
  const BA = new Float32Array(4 * 32), BT = new Float32Array(2 * 32), EX = new Float32Array(8), MZ = new Float32Array(8);
  const stepper = new FixedStep(120, 8); let L = null, dpr = 1, raf = 0, last = 0, running = false;
  const dbg = { wire: false, stress: false, magenta: false }; const P = DuoduoRig.P;
  const stats = { ms: 0, frames: 0, verts: Object.values(layers).reduce((s, l) => s + l.verts, 0) };
  const audio = new RainAudio(); let simT = 0;
  const umbV = rig.M.subarray(6 * B.UMB, 6 * B.UMB + 6), manV = rig.M.subarray(6 * B.MANU, 6 * B.MANU + 6);
  const stepFn = (h) => { rig.step(h); simT += h; const shake = rig.shake; rig.shake = false; rig.bones(rig.cur); pt.step(h, rig.cur[P.rainI], umbV, manV, shake); };
  function packBones(M) {
    for (let i = 0; i < NB; i++) { BA[4 * i] = M[6 * i]; BA[4 * i + 1] = M[6 * i + 1]; BA[4 * i + 2] = M[6 * i + 2]; BA[4 * i + 3] = M[6 * i + 3]; BT[2 * i] = M[6 * i + 4]; BT[2 * i + 1] = M[6 * i + 5]; }
  }
  function render(alpha) {
    const t0 = performance.now();
    const Pi = rig.lerpOut(alpha), k = dbg.stress ? 2 : 1, M = rig.bones(Pi, k); packBones(M);
    EX[0] = k * Pi[P.gx]; EX[1] = k * Pi[P.gy]; EX[2] = k * Pi[P.laX]; EX[3] = k * Pi[P.laY]; EX[4] = k * Pi[P.lbX]; EX[5] = k * Pi[P.lbY]; EX[6] = 0; EX[7] = 10 * Pi[P.lid];
    const xf = layoutXf(L); const I = Pi[P.rainI];
    pt.pack(alpha, umbV, manV);
    R.begin(dbg.magenta ? 1 : 0, 0, dbg.magenta ? 1 : 0);
    const wire = dbg.wire ? WIRE : null; const br = 1 + Pi[P.bright];
    for (const key of DRAW_ORDER) {
      if (dbg.magenta && (key[0] === '#' || key === 'L00_B0_forest' || key === 'L01_B1_swordsman')) continue;
      if (key === '#far' || key === '#mid' || key === '#near') { if (!reduced) fx.rainPass(key.slice(1), L, dpr, simT, I); continue; }
      if (key === '#drip') { fx.points(pt.data.drip, pt.counts.drip, xf, L.s * dpr); continue; }
      if (key === '#mandrip') { fx.points(pt.data.man, pt.counts.man, xf, L.s * dpr); continue; }
      if (key === '#splash') { if (!reduced) fx.points(pt.data.spl, pt.counts.spl, xf, L.s * dpr); continue; }
      const ly = layers[key]; if (!ly) continue;
      const a = key === 'L_W4b_blink' ? smooth(0.55, 0.95, Pi[P.blink]) : 1; if (a < 0.002) continue;
      R.draw(ly.h, ly.tex, xf, BA, BT, EX, key === 'L00_B0_forest' ? br : a, wire); // 附加场权重只在相应层的顶点上非零
    }
    stats.ms = stats.ms * 0.95 + (performance.now() - t0) * 0.05; stats.frames++;
  }
  function frame(ts) {
    raf = 0; if (!running) return;
    const dt = last ? (ts - last) / 1000 : 1 / 60; last = ts;
    const alpha = stepper.advance(dt, stepFn);
    audio.intensity(rig.cur[P.rainI]); render(alpha);
    raf = requestAnimationFrame(frame);
  }
  const api = {
    rig, dbg, stats, audio, layers,
    setLayout(l, d) { L = l; dpr = d; R.resize(Math.round(l.cw * d), Math.round(l.ch * d)); if (!running) render(0); },
    start() { if (running || reduced) { if (reduced) render(0); return; } running = true; last = 0; stepper.reset(); raf = requestAnimationFrame(frame); },
    stop() { running = false; if (raf) cancelAnimationFrame(raf); raf = 0; },
    toCanvas(cx, cy) { return [(cx - L.ox) / L.s, (cy - L.oy) / L.s]; },
    toScreen(x, y) { return [x * L.s + L.ox, y * L.s + L.oy]; },
    render, dispose() { api.stop(); R.dispose(); },
  };
  return api;
}
