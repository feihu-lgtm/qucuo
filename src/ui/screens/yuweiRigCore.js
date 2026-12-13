// 余味酒楼夜窗 Live2D 120Hz 稳态约束、双峰软组织与挂坠钟摆物理核心（1248×832 画布坐标系）
export const YUWEI_W = 1248;
export const YUWEI_H = 832;

const DEG = Math.PI / 180;
const TAU = Math.PI * 2;

export const v = (x, y) => ({ x, y });
export const add = (a, b) => v(a.x + b.x, a.y + b.y);
export const sub = (a, b) => v(a.x - b.x, a.y - b.y);
export const mul = (a, k) => v(a.x * k, a.y * k);
export const len = (a) => Math.hypot(a.x, a.y);
export const ang = (a) => Math.atan2(a.y, a.x);
export const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
export const soft = (x, A) => A * Math.tanh(x / A);
export const smoothstep = (e0, e1, x) => {
  const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
};
export const rotAbout = (p, c, t) => {
  const s = Math.sin(t);
  const k = Math.cos(t);
  const dx = p.x - c.x;
  const dy = p.y - c.y;
  return v(c.x + dx * k - dy * s, c.y + dx * s + dy * k);
};
export const applyXf = (xf, p) => add(rotAbout(p, xf.pivot, xf.theta), xf.t);

export const YUWEI_ANCHORS = {
  elbowChop: v(423, 662),
  wristChop: v(455, 423),
  lipTip: v(638, 329),
  elbowChin: v(821, 586),
  palm: v(707, 334),
  chest: v(714, 520),
  headTop: v(600, 110),
  lobeA: v(650, 550),
  lobeB: v(775, 530),
  chestPendant: v(715, 561),
  tasselVL: v(447, 175),
  tasselVR: v(711, 49),
  earVL: v(600, 325),
  earVR: v(776, 244),
  railKnot: v(668, 644),
};

export function ik2(E, T, L1, L2, bend) {
  const d = sub(T, E);
  const D = Math.min(Math.max(len(d), Math.abs(L1 - L2) + 1e-3), L1 + L2 - 1e-3);
  const c = (L1 * L1 + D * D - L2 * L2) / (2 * L1 * D);
  const a = ang(d) + bend * Math.acos(Math.max(-1, Math.min(1, c)));
  return v(E.x + L1 * Math.cos(a), E.y + L1 * Math.sin(a));
}

export function evalLobeWeight(x, y, cx, cy, rx, ry) {
  const dx = (x - cx) / rx;
  const dy = (y - cy) / ry;
  const r2 = dx * dx + dy * dy;
  if (r2 >= 1) return 0;
  return (1 - r2) * (1 - r2) * smoothstep(-0.6, 0.8, dy);
}

class Spring2 {
  constructor(f, zeta) {
    this.f = f;
    this.zeta = zeta;
    this.d = v(0, 0);
    this.vel = v(0, 0);
  }
  get w() { return TAU * this.f; }
  step(drive, h) {
    const w = this.w;
    this.vel.x += (-w * w * this.d.x - 2 * this.zeta * w * this.vel.x + drive.x) * h;
    this.vel.y += (-w * w * this.d.y - 2 * this.zeta * w * this.vel.y + drive.y) * h;
    this.d.x += this.vel.x * h;
    this.d.y += this.vel.y * h;
  }
  impulse(dv) {
    this.vel.x += dv.x;
    this.vel.y += dv.y;
  }
}

class Pendulum {
  constructor(L, f, zeta, windDeg, loDeg, hiDeg, seed = 0) {
    this.L = L;
    this.w0 = TAU * f;
    this.zeta = zeta;
    this.windDeg = windDeg;
    this.loDeg = loDeg;
    this.hiDeg = hiDeg;
    this.th = 0;
    this.om = 0;
    this.ph = seed;
  }
  step(acc, t, h, scale = 1) {
    const w2 = this.w0 * this.w0;
    const wind = scale * this.windDeg * DEG * w2 *
      (0.7 * Math.sin(0.82 * t + this.ph) + 0.3 * Math.sin(2.3 * t + 2 * this.ph));
    const a = -((w2 * this.L + acc.y) * Math.sin(this.th) + acc.x * Math.cos(this.th)) / this.L
      - 2 * this.zeta * this.w0 * this.om + wind;
    this.om += a * h;
    this.th += this.om * h;
  }
  get angle() {
    return this.th >= 0 ? soft(this.th, this.hiDeg * DEG) : soft(this.th, this.loDeg * DEG);
  }
}

class Acc {
  constructor() {
    this.p0 = null;
    this.p1 = null;
    this.a = v(0, 0);
  }
  push(p, h) {
    if (this.p0 && this.p1) {
      const raw = mul(add(sub(p, mul(this.p1, 2)), this.p0), 1 / (h * h));
      this.a = add(mul(this.a, 0.7), mul(raw, 0.3));
    }
    this.p0 = this.p1;
    this.p1 = p;
    return this.a;
  }
}

export class YuweiRig {
  constructor({ reducedMotion = false, random = Math.random } = {}) {
    this.t = 0;
    this.accum = 0;
    this.h = 1 / 120;
    this.cooldown = 0;
    this.reducedMotion = !!reducedMotion;
    this.random = random;
    this.settle = new Spring2(1.1, 0.55);
    this.lobeA = new Spring2(1.85, 0.36);
    this.lobeB = new Spring2(2.0, 0.39);
    this.hair = new Spring2(1.4, 0.45);
    this.pd = {
      tasselVL: new Pendulum(89, 1.0, 0.12, 1.0, 4, 4, 0.4),
      tasselVR: new Pendulum(58, 1.15, 0.12, 1.0, 4, 4, 1.9),
      earVL: new Pendulum(89, 1.3, 0.16, 0.6, 3, 1.5, 2.7),
      earVR: new Pendulum(36, 1.6, 0.16, 0.6, 1.5, 3, 4.1),
      rail: new Pendulum(190, 0.55, 0.06, 0.55, 1.4, 1.4, 5.2),
    };
    this.trk = {
      chest: new Acc(),
      head: new Acc(),
      tVL: new Acc(),
      tVR: new Acc(),
      eVL: new Acc(),
      eVR: new Acc(),
    };
    const P = YUWEI_ANCHORS;
    this.L1 = len(sub(P.wristChop, P.elbowChop));
    this.L2 = len(sub(P.lipTip, P.wristChop));
    this.bend = Math.sign(wrap(ang(sub(P.wristChop, P.elbowChop)) - ang(sub(P.lipTip, P.elbowChop)))) || 1;
    this.gazeT = v(0, 0);
    this.gaze = v(0, 0);
    this.parT = v(0, 0);
    this.par = v(0, 0);
    this.inside = false;
    this.nextBlink = 2.4;
    this.blinkT = -1;
    this.dbl = false;
    this.out = null;
    this.step(this.h);
  }

  setReducedMotion(flag) {
    this.reducedMotion = !!flag;
    if (this.reducedMotion) this.parT = v(0, 0);
  }

  pointer(n) {
    const dz = (x) => (Math.abs(x) < 0.1 ? 0 : Math.sign(x) * Math.min(1, (Math.abs(x) - 0.1) / 0.9));
    this.inside = !!n;
    const p = n ? v(dz(n.x), dz(n.y)) : v(0, 0);
    this.gazeT = p;
    this.parT = this.reducedMotion ? v(0, 0) : p;
  }

  click() {
    if (this.cooldown <= 0) {
      this.settle.impulse(v(0, this.reducedMotion ? 6 : 18));
      this.cooldown = 0.55;
    }
  }

  triggerBlink() {
    this.blinkT = 0;
  }

  update(dt) {
    this.accum += Math.min(Math.max(0, dt), 8 * this.h);
    while (this.accum >= this.h) {
      this.step(this.h);
      this.accum -= this.h;
    }
    return this.out;
  }

  step(h) {
    const P = YUWEI_ANCHORS;
    this.t += h;
    this.cooldown -= h;
    const t = this.t;
    const R = this.reducedMotion ? 0.3 : 1;

    const ph = (t / 4.6) % 1;
    const breath = ph < 0.4
      ? 0.5 - 0.5 * Math.cos((Math.PI * ph) / 0.4)
      : 0.5 + 0.5 * Math.cos((Math.PI * (ph - 0.4)) / 0.6);
    const sway = R * (0.3 * Math.sin(TAU * 0.045 * t) + 0.2 * Math.sin(TAU * 0.071 * t + 1.3));
    this.settle.step(v(0, 0), h);
    const sink = this.settle.d.y;
    const shoulderDy = -1.65 * R * breath + 0.55 * sway + sink;
    const CHEST = { theta: 0, pivot: P.chest, t: v(0, shoulderDy) };

    const thChin = (0.18 * R * breath - 0.22 * sway + 0.12 * sink) * DEG;
    const FORE_CHIN = { theta: thChin, pivot: P.elbowChin, t: v(0, 0) };
    const palm = rotAbout(P.palm, P.elbowChin, thChin);

    this.gaze = add(this.gaze, mul(sub(this.gazeT, this.gaze), 1 - Math.exp(-h / 0.55)));
    const roll = (R * (0.64 * Math.sin(TAU * 0.13 * t) + 0.19 * Math.sin(1.73 * t)) + 0.22 * sway + 0.4 * this.gaze.x) * DEG;
    const HEAD = { theta: thChin + roll, pivot: P.palm, t: sub(palm, P.palm) };
    const gazeWarp = v(2.0 * this.gaze.x, 1.0 * this.gaze.y);

    const lip = add(applyXf(HEAD, P.lipTip), mul(gazeWarp, 0.9));
    const Wp = ik2(P.elbowChop, lip, this.L1, this.L2, this.bend);
    const FORE_CHOP = {
      theta: wrap(ang(sub(Wp, P.elbowChop)) - ang(sub(P.wristChop, P.elbowChop))),
      pivot: P.elbowChop,
      t: v(0, 0),
    };
    const HAND_CHOP = {
      theta: wrap(ang(sub(lip, Wp)) - ang(sub(P.lipTip, P.wristChop))),
      pivot: P.wristChop,
      t: sub(Wp, P.wristChop),
    };

    const aC = this.trk.chest.push(v(0, shoulderDy), h);
    const kc = 0.15 * this.lobeA.w * this.lobeA.w;
    const cA = mul(sub(this.lobeB.d, this.lobeA.d), kc);
    const cB = mul(sub(this.lobeA.d, this.lobeB.d), kc);
    // 吸气时胸廓抬升，软组织滞后跟上；重心减速时由惯性回弹，不另叠循环振荡。
    const lift = -1.9 * R * breath;
    const drive = (s, coupling) => v(coupling.x, coupling.y + lift * s.w * s.w - aC.y);
    this.lobeA.step(drive(this.lobeA, cA), h);
    this.lobeB.step(drive(this.lobeB, cB), h);
    const lobe = (s) => v(soft(s.d.x, 1.0), soft(s.d.y, 2.3));

    const aH = this.trk.head.push(applyXf(HEAD, P.headTop), h);
    this.hair.step(mul(aH, -0.9), h);

    const piv = {
      tasselVL: applyXf(HEAD, P.tasselVL),
      tasselVR: applyXf(HEAD, P.tasselVR),
      earVL: applyXf(HEAD, P.earVL),
      earVR: applyXf(HEAD, P.earVR),
      rail: P.railKnot,
    };
    this.pd.tasselVL.step(this.trk.tVL.push(piv.tasselVL, h), t, h, R);
    this.pd.tasselVR.step(this.trk.tVR.push(piv.tasselVR, h), t, h, R);
    this.pd.earVL.step(this.trk.eVL.push(piv.earVL, h), t, h, R);
    this.pd.earVR.step(this.trk.eVR.push(piv.earVR, h), t, h, R);
    this.pd.rail.step(v(0, 0), t, h, R);

    const tau = this.inside ? 0.35 : 0.8;
    this.par = add(this.par, mul(sub(this.parT, this.par), 1 - Math.exp(-h / tau)));

    this.nextBlink -= h;
    if (this.blinkT < 0 && this.nextBlink <= 0) {
      this.blinkT = 0;
      this.dbl = this.random() < 0.15;
      this.nextBlink = 3.5 + this.random() * 2.5;
    }
    let blink = 0;
    if (this.blinkT >= 0) {
      const u = (this.blinkT += h);
      blink = u < 0.09 ? u / 0.09 : u < 0.13 ? 1 : u < 0.28 ? 1 - (u - 0.13) / 0.15 : 0;
      blink = blink * blink * (3 - 2 * blink);
      if (u >= 0.28) {
        this.blinkT = -1;
        if (this.dbl) {
          this.dbl = false;
          this.nextBlink = 0.12;
        }
      }
    }

    const lanternGlow = 1 + R * (0.028 * Math.sin(TAU * 0.19 * t) + 0.012 * Math.sin(TAU * 0.43 * t + 1.4));
    // 同一阵穿堂风先过发梢再带动纱袖；相位在物理步计算，避免逐顶点求三角函数。
    const gust = R * (0.72 + 0.28 * Math.sin(0.83 * t));
    const wind = {
      left: gust * (5.8 * Math.sin(1.55 * t) + 1.7 * Math.sin(3.3 * t)),
      right: gust * (4.6 * Math.sin(1.55 * t - 1.1) + 1.4 * Math.sin(2.8 * t)),
      cuffL: gust * 4.8 * Math.sin(1.55 * t - 0.68),
      cuffR: gust * 4.1 * Math.sin(1.55 * t - 1.95),
      fringe: gust * 2.6 * Math.sin(2.45 * t - 1.4) + soft(this.pd.rail.om * 12, 2),
    };
    const pk = (k) => ({ pivot: piv[k], angle: this.pd[k].angle });
    this.out = {
      bones: { CHEST, FORE_CHIN, HEAD, FORE_CHOP, HAND_CHOP },
      lobeA: lobe(this.lobeA),
      lobeB: lobe(this.lobeB),
      hairTip: v(soft(this.hair.d.x, 3), soft(this.hair.d.y, 3)),
      wind,
      gazeWarp,
      lanternGlow,
      pend: {
        tasselVL: pk("tasselVL"),
        tasselVR: pk("tasselVR"),
        earVL: pk("earVL"),
        earVR: pk("earVR"),
        rail: pk("rail"),
      },
      bgOffset: v(-4 * this.par.x, -2 * this.par.y),
      blink,
    };
  }
}

export function deformL0(x, y, o) {
  return v(x + o.bgOffset.x, y + o.bgOffset.y);
}

export function deformL1(x, y, o) {
  const p = applyXf(o.bones.HEAD, v(x, y));
  const tipW = smoothstep(260, 620, y);
  const side = smoothstep(480, 820, x);
  const drift = o.wind.left * (1 - side) + o.wind.right * side;
  return v(p.x + (o.hairTip.x + drift) * tipW, p.y + (o.hairTip.y - drift * 0.28) * tipW);
}

export function deformL2(x, y, o) {
  const dRE = Math.hypot(x - 423, y - 662);
  const dLE = Math.hypot(x - 821, y - 586);
  const pin = Math.max(1 - smoothstep(28, 120, dRE), 1 - smoothstep(28, 120, dLE));
  const wRail = smoothstep(690, 560, y);
  const wChest = Math.max(0, (1 - pin) * wRail);

  // 下颌下方先跟头部，再沿颈长过渡到锁骨，避免托腮手与呼吸重复牵拉。
  const inNeckX = 1 - smoothstep(62, 105, Math.abs(x - 668));
  const wHead = inNeckX * (1 - smoothstep(358, 458, y));

  const forearmX = 722 + 0.4 * (y - 334);
  const inChinHand = (1 - smoothstep(33, 65, Math.abs(x - forearmX))) * (1 - smoothstep(490, 585, y));
  const wChin = inChinHand * (1 - wHead);

  const dC = sub(applyXf(o.bones.CHEST, v(x, y)), v(x, y));
  const dH = sub(applyXf(o.bones.HEAD, v(x, y)), v(x, y));
  const dF = sub(applyXf(o.bones.FORE_CHIN, v(x, y)), v(x, y));
  const wC = wChest * (1 - wHead - wChin);

  let dx = dC.x * wC + dH.x * wHead + dF.x * wChin;
  let dy = dC.y * wC + dH.y * wHead + dF.y * wChin;

  const free = (1 - pin) * (1 - wChin);
  const { lobeA, lobeB, chestPendant } = YUWEI_ANCHORS;
  const wA = free * evalLobeWeight(x, y, lobeA.x, lobeA.y, 92, 94) * 1.65;
  const wB = free * evalLobeWeight(x, y, lobeB.x, lobeB.y, 83, 88) * 1.65;
  const dPend = Math.hypot(x - chestPendant.x, y - chestPendant.y);
  const wPend = (1 - smoothstep(0, 38, dPend)) * 0.3;
  dx += o.lobeA.x * (wA + wPend) + o.lobeB.x * (wB + wPend);
  dy += o.lobeA.y * (wA + wPend) + o.lobeB.y * (wB + wPend);
  // 只动外缘薄纱，避开肘部、手掌与窗框接缝。
  const silk = (1 - pin) * wRail * smoothstep(435, 570, y);
  const flutter = silk * ((1 - smoothstep(290, 398, x)) * o.wind.cuffL + smoothstep(875, 994, x) * o.wind.cuffR);
  dx += flutter;
  dy -= flutter * 0.72;
  return v(x + dx, y + dy);
}

export function deformL3(x, y, o) {
  const wHand = 1 - smoothstep(410, 485, y);
  const wFore = 1 - wHand;
  const dF = sub(applyXf(o.bones.FORE_CHOP, v(x, y)), v(x, y));
  const dH = sub(applyXf(o.bones.HAND_CHOP, v(x, y)), v(x, y));
  return v(x + dF.x * wFore + dH.x * wHand, y + dF.y * wFore + dH.y * wHand);
}

const L4_PEND_REGIONS = [
  { key: "tasselVL", x0: 415, x1: 475, y0: 175, y1: 285 },
  { key: "tasselVR", x0: 690, x1: 740, y0: 49, y1: 125 },
  { key: "earVL", x0: 575, x1: 625, y0: 325, y1: 425 },
  { key: "earVR", x0: 755, x1: 800, y0: 244, y1: 300 },
];

export function deformL4(x, y, o) {
  let p = applyXf(o.bones.HEAD, v(x, y));
  const dFace = Math.hypot((x - 635) / 85, (y - 255) / 85);
  const dPalm = Math.hypot(x - 707, y - 334);
  const wFace = Math.max(0, 1 - dFace * dFace) * smoothstep(25, 65, dPalm);
  p = v(p.x + o.gazeWarp.x * wFace, p.y + o.gazeWarp.y * wFace);

  for (const reg of L4_PEND_REGIONS) {
    if (x >= reg.x0 && x <= reg.x1 && y >= reg.y0 && y <= reg.y1) {
      const pd = o.pend[reg.key];
      const w = smoothstep(reg.y0, reg.y0 + 18, y);
      p = rotAbout(p, pd.pivot, pd.angle * w);
    }
  }
  return p;
}

export function deformP1(x, y, o) {
  const pd = o.pend.rail;
  const tLen = Math.max(0, Math.min(1, (y - 644) / 188));
  const extra = tLen > 0.6 ? (tLen - 0.6) * 1.5 : 0;
  const p = rotAbout(v(x, y), pd.pivot, pd.angle * (1 + extra));
  p.x += smoothstep(768, 832, y) * o.wind.fringe;
  return p;
}
