// 余味酒楼夜窗 120Hz 物理核心：固定步长、解析 IK、软组织权重、待机零位移（L0 楼宇 / L5 窗栏 / 双肘）、
// 掌托头骨、执箸两段 IK 闭合、双峰耦合弹簧、挂坠单摆限幅与点击重心微调。
import { describe, expect, it } from "vitest";
import {
  YUWEI_W, YUWEI_H, YUWEI_ANCHORS as P, YuweiRig, ik2, evalLobeWeight, applyXf, len, sub, v,
  deformL0, deformL1, deformL2, deformL3, deformL4, deformP1, smoothstep, soft, wrap,
} from "./yuweiRigCore.js";

const DEG = Math.PI / 180;
// 线性同余伪随机：眨眼节奏可复现
const seeded = (seed = 7) => { let s = seed >>> 0; return () => ((s = (1664525 * s + 1013904223) >>> 0) / 4294967296); };
const run = (rig, seconds, dt = 1 / 60) => { for (let t = 0; t < seconds; t += dt) rig.update(dt); return rig.out; };
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

describe("基础工具", () => {
  it("画布 1248×832；soft 有界且小量近似线性；wrap 落在 (-π, π]；smoothstep 端点与单调", () => {
    expect([YUWEI_W, YUWEI_H]).toEqual([1248, 832]);
    for (const x of [-100, -3, 0, 3, 100]) expect(Math.abs(soft(x, 2))).toBeLessThanOrEqual(2);
    expect(soft(0.01, 2)).toBeCloseTo(0.01, 4);
    for (const a of [-7, -Math.PI, 0, 4, 10]) { const w = wrap(a); expect(w).toBeGreaterThan(-Math.PI - 1e-9); expect(w).toBeLessThanOrEqual(Math.PI + 1e-9); }
    expect(smoothstep(0, 1, -1)).toBe(0); expect(smoothstep(0, 1, 2)).toBe(1); expect(smoothstep(0, 1, 0.5)).toBeCloseTo(0.5);
    expect(smoothstep(0, 1, 0.3)).toBeLessThan(smoothstep(0, 1, 0.6));
  });
});

describe("ik2 两段解析 IK", () => {
  it("可达目标：腕点到肘恰为 L1、到目标恰为 L2；bend 符号决定肘弯方向", () => {
    const E = v(0, 0), T = v(120, 40), L1 = 90, L2 = 70;
    for (const bend of [1, -1]) {
      const Wp = ik2(E, T, L1, L2, bend);
      expect(len(sub(Wp, E))).toBeCloseTo(L1, 6);
      expect(len(sub(T, Wp))).toBeCloseTo(L2, 6);
    }
    const up = ik2(E, T, L1, L2, 1), down = ik2(E, T, L1, L2, -1);
    expect(Math.sign((T.x * up.y - T.y * up.x))).not.toBe(Math.sign((T.x * down.y - T.y * down.x)));
  });
  it("够不着 / 太近：夹到可达域内，不出 NaN", () => {
    for (const T of [v(1000, 0), v(0.001, 0), v(0, 0)]) {
      const Wp = ik2(v(0, 0), T, 90, 70, 1);
      expect(Number.isFinite(Wp.x) && Number.isFinite(Wp.y)).toBe(true);
      expect(len(Wp)).toBeCloseTo(90, 6);
    }
  });
});

describe("evalLobeWeight 软组织权重", () => {
  it("椭圆外为 0、处处在 [0, 1]、中心偏下比偏上大（下垂方向更软）", () => {
    expect(evalLobeWeight(650 + 56, 585, 650, 585, 56, 48)).toBe(0);
    expect(evalLobeWeight(0, 0, 650, 585, 56, 48)).toBe(0);
    for (let x = 590; x <= 710; x += 7) for (let y = 530; y <= 640; y += 7) {
      const w = evalLobeWeight(x, y, 650, 585, 56, 48);
      expect(w).toBeGreaterThanOrEqual(0); expect(w).toBeLessThanOrEqual(1);
    }
    expect(evalLobeWeight(650, 605, 650, 585, 56, 48)).toBeGreaterThan(evalLobeWeight(650, 565, 650, 585, 56, 48));
  });
});

describe("YuweiRig 固定步长", () => {
  it("构造即有输出；按 1/120 s 吃时间，超大 dt 最多补 8 步，负 dt 不动", () => {
    const rig = new YuweiRig({ random: seeded() });
    expect(rig.out).toBeTruthy();
    const t0 = rig.t;
    rig.update(1 / 60);
    expect(rig.t - t0).toBeCloseTo(2 / 120, 9);
    const t1 = rig.t;
    rig.update(5);
    expect(Math.round((rig.t - t1) * 120)).toBe(8);
    const t2 = rig.t;
    rig.update(-1);
    expect(rig.t).toBe(t2);
  });
  it("同种子同输入逐步一致（帧率无关：30fps 与 60fps 推进同样时长结果相同）", () => {
    const a = new YuweiRig({ random: seeded(3) }), b = new YuweiRig({ random: seeded(3) });
    for (let i = 0; i < 90; i += 1) a.update(1 / 30);
    for (let i = 0; i < 180; i += 1) b.update(1 / 60);
    // 浮点累加可能让其中一边差最后一步：补齐到同一步数再比
    while (Math.round(a.t * 120) < Math.round(b.t * 120)) a.update(1 / 120);
    while (Math.round(b.t * 120) < Math.round(a.t * 120)) b.update(1 / 120);
    expect(Math.round(a.t * 120)).toBe(Math.round(b.t * 120));
    expect(a.out.bones.HEAD.theta).toBeCloseTo(b.out.bones.HEAD.theta, 9);
    expect(a.out.lobeA.y).toBeCloseTo(b.out.lobeA.y, 9);
  });
  it("长时间运行全部输出有限、有界：软组织 |x|≤1、|y|≤2.3，发尾 ≤3，挂坠不超过各自限幅", () => {
    const rig = new YuweiRig({ random: seeded(11) });
    rig.pointer({ x: 0.9, y: -0.8 });
    for (let i = 0; i < 1200; i += 1) {
      if (i % 90 === 0) rig.click();
      const o = rig.update(1 / 60);
      for (const lobe of [o.lobeA, o.lobeB]) { expect(Math.abs(lobe.x)).toBeLessThanOrEqual(1); expect(Math.abs(lobe.y)).toBeLessThanOrEqual(2.3); }
      expect(Math.abs(o.hairTip.x)).toBeLessThanOrEqual(3); expect(Math.abs(o.hairTip.y)).toBeLessThanOrEqual(3);
      for (const [k, pd] of Object.entries(o.pend)) {
        const lim = Math.max(rig.pd[k].loDeg, rig.pd[k].hiDeg) * DEG;
        expect(Number.isFinite(pd.angle)).toBe(true);
        expect(Math.abs(pd.angle)).toBeLessThanOrEqual(lim + 1e-9);
      }
      expect(o.blink).toBeGreaterThanOrEqual(0); expect(o.blink).toBeLessThanOrEqual(1);
      expect(o.lanternGlow).toBeGreaterThan(0.95); expect(o.lanternGlow).toBeLessThan(1.05);
    }
  });
});

describe("待机零位移与骨骼约束", () => {
  const idle = () => run(new YuweiRig({ random: seeded() }), 6);

  it("L0 楼宇：无指针时视差偏移恰为 0，任意点原样返回（不缩放）", () => {
    const o = idle();
    expect(o.bgOffset.x).toBeCloseTo(0, 12); expect(o.bgOffset.y).toBeCloseTo(0, 12);
    for (const [x, y] of [[0, 0], [624, 416], [1248, 832]]) {
      const p = deformL0(x, y, o);
      expect(p.x).toBeCloseTo(x, 9); expect(p.y).toBeCloseTo(y, 9);
    }
  });
  it("L0 视差有界（±4 / ±2 px）且两个平移量与距离无关——整体平移不缩放", () => {
    const rig = new YuweiRig({ random: seeded() });
    rig.pointer({ x: 1, y: 1 });
    const o = run(rig, 6);
    expect(Math.abs(o.bgOffset.x)).toBeLessThanOrEqual(4 + 1e-9); expect(Math.abs(o.bgOffset.y)).toBeLessThanOrEqual(2 + 1e-9);
    const a = deformL0(10, 10, o), b = deformL0(1200, 800, o);
    expect(b.x - a.x).toBeCloseTo(1190, 9); expect(b.y - a.y).toBeCloseTo(790, 9);
  });
  it("双肘钉在窗栏上：待机全程 L2 两肘位移 < 0.01px（即 0px）；连点重心微调时仍在亚像素（< 0.1px）；L3 执箸肘恒为支点", () => {
    const rig = new YuweiRig({ random: seeded() });
    const elbowDrift = (o) => Math.max(...[P.elbowChop, P.elbowChin].map((E) => dist(deformL2(E.x, E.y, o), E)));
    for (let i = 0; i < 600; i += 1) {
      const o = rig.update(1 / 60);
      expect(elbowDrift(o)).toBeLessThan(0.01);
      expect(dist(deformL3(P.elbowChop.x, P.elbowChop.y, o), P.elbowChop)).toBeLessThan(1e-9);
    }
    for (let i = 0; i < 600; i += 1) {
      if (i % 40 === 0) rig.click();
      const o = rig.update(1 / 60);
      expect(elbowDrift(o)).toBeLessThan(0.1);
      expect(dist(deformL3(P.elbowChop.x, P.elbowChop.y, o), P.elbowChop)).toBeLessThan(1e-9);
    }
  });
  it("栏杆以下（y ≥ 690）的衣料不随胸腔起伏；栏杆玉佩挂点不动", () => {
    const o = idle();
    for (const x of [300, 520, 900]) { const p = deformL2(x, 760, o); expect(p.y).toBeCloseTo(760, 6); expect(p.x).toBeCloseTo(x, 6); }
    const k = deformP1(P.railKnot.x, P.railKnot.y, o);
    expect(dist(k, P.railKnot)).toBeLessThan(1e-9);
  });
  it("掌托头骨：头部变换以掌心为支点，掌心落在前臂转动后的位置上", () => {
    const o = idle();
    const palm = applyXf(o.bones.FORE_CHIN, P.palm);
    expect(dist(applyXf(o.bones.HEAD, P.palm), palm)).toBeLessThan(1e-9);
    // 头顶相对掌心的距离保持（刚体），L1 后发跟同一根头骨
    expect(len(sub(applyXf(o.bones.HEAD, P.headTop), palm))).toBeCloseTo(len(sub(P.headTop, P.palm)), 9);
    const h = deformL1(P.headTop.x, 200, o), r = applyXf(o.bones.HEAD, v(P.headTop.x, 200));
    expect(dist(h, r)).toBeLessThan(1e-9); // y=200 < 260，发尾权重为 0
  });
  it("执箸两段 IK 闭合：箸尖始终贴在（随头转动的）唇尖，前臂与手掌长度不变", () => {
    const rig = new YuweiRig({ random: seeded() });
    rig.pointer({ x: -0.7, y: 0.6 });
    for (let i = 0; i < 480; i += 1) {
      const o = rig.update(1 / 60);
      const lip = { x: applyXf(o.bones.HEAD, P.lipTip).x + 0.9 * o.gazeWarp.x, y: applyXf(o.bones.HEAD, P.lipTip).y + 0.9 * o.gazeWarp.y };
      const wrist = applyXf(o.bones.FORE_CHOP, P.wristChop);
      const tip = applyXf(o.bones.HAND_CHOP, P.lipTip);
      expect(dist(tip, lip)).toBeLessThan(1e-6);
      expect(dist(wrist, P.elbowChop)).toBeCloseTo(rig.L1, 6);
      expect(dist(tip, wrist)).toBeCloseTo(rig.L2, 6);
    }
  });
  it("L4 头部：掌心附近（<25px）不吃视线形变，只跟头骨走", () => {
    const rig = new YuweiRig({ random: seeded() });
    rig.pointer({ x: 1, y: 1 });
    const o = run(rig, 4);
    const p = deformL4(P.palm.x + 5, P.palm.y, o), r = applyXf(o.bones.HEAD, v(P.palm.x + 5, P.palm.y));
    expect(dist(p, r)).toBeLessThan(1e-9);
  });
});

describe("交互与节奏", () => {
  it("点击：全身重心先下沉再回弹（settle 弹簧），带动双峰软组织与耳坠起荡；冷却期内连点只算一次", () => {
    const rig = new YuweiRig({ random: seeded() });
    run(rig, 5);
    const lobe0 = rig.out.lobeA.y, ear0 = rig.out.pend.earVL.angle;
    rig.click();
    const v0 = rig.settle.vel.y;
    rig.click(); rig.click();
    expect(rig.settle.vel.y).toBe(v0);
    let maxSink = 0, maxLobe = 0, maxEar = 0;
    for (let i = 0; i < 90; i += 1) {
      const o = rig.update(1 / 60);
      maxSink = Math.max(maxSink, rig.settle.d.y);
      maxLobe = Math.max(maxLobe, Math.abs(o.lobeA.y - lobe0));
      maxEar = Math.max(maxEar, Math.abs(o.pend.earVL.angle - ear0));
    }
    expect(maxSink).toBeGreaterThan(0.5);
    expect(maxLobe).toBeGreaterThan(0.05);
    expect(maxEar).toBeGreaterThan(0);
    run(rig, 12);
    expect(Math.abs(rig.settle.d.y)).toBeLessThan(0.05); // 衰减回位
  });
  it("双峰耦合：两侧弹簧频率不同、互相牵引，不会完全同相", () => {
    const rig = new YuweiRig({ random: seeded() });
    run(rig, 3); rig.click();
    let diff = 0;
    for (let i = 0; i < 120; i += 1) { const o = rig.update(1 / 60); diff = Math.max(diff, Math.abs(o.lobeA.y - o.lobeB.y)); }
    expect(diff).toBeGreaterThan(1e-4);
  });
  it("指针：死区内不动；视线与视差平滑跟随；离开后缓回正中；减少动效时视差恒为 0", () => {
    const rig = new YuweiRig({ random: seeded() });
    rig.pointer({ x: 0.05, y: -0.05 });
    expect(rig.gazeT).toEqual({ x: 0, y: 0 });
    rig.pointer({ x: 1, y: 0 });
    rig.update(1 / 60);
    const early = rig.out.bgOffset.x;
    run(rig, 4);
    expect(rig.out.bgOffset.x).toBeLessThan(early);
    expect(rig.out.bgOffset.x).toBeCloseTo(-4, 1);
    rig.pointer(null);
    run(rig, 8);
    expect(Math.abs(rig.out.bgOffset.x)).toBeLessThan(0.01);
    const calm = new YuweiRig({ reducedMotion: true, random: seeded() });
    calm.pointer({ x: 1, y: 1 });
    run(calm, 4);
    expect(calm.out.bgOffset.x).toBeCloseTo(0, 12); expect(calm.out.bgOffset.y).toBeCloseTo(0, 12);
    calm.setReducedMotion(false); calm.pointer({ x: 1, y: 1 }); run(calm, 4);
    expect(calm.out.bgOffset.x).toBeLessThan(-3);
  });
  it("眨眼：自动周期 3.5–6s（偶有连眨）；triggerBlink 立即眨一次并在 0.28s 内睁回", () => {
    const rig = new YuweiRig({ random: seeded(5) });
    let blinks = 0, prev = 0;
    for (let i = 0; i < 60 * 30; i += 1) {
      const b = rig.update(1 / 60).blink;
      if (b > 0.5 && prev <= 0.5) blinks += 1;
      prev = b;
    }
    expect(blinks).toBeGreaterThanOrEqual(5);
    expect(blinks).toBeLessThanOrEqual(12);
    const r2 = new YuweiRig({ random: () => 0.99 });
    r2.triggerBlink();
    const seen = [];
    for (let i = 0; i < 40; i += 1) seen.push(r2.update(1 / 120).blink);
    expect(Math.max(...seen)).toBe(1);
    expect(seen[seen.length - 1]).toBe(0);
  });
});
