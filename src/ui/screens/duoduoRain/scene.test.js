// 雨中朵朵场景物理：可复现、握伞手钉死、胸会软弹、长时间运行不漂移
import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { DuoduoRig, makeWeightFns, rainCurve } from "./scene.js";
import { applyX, applyY } from "../live2d/kit.js";

const rig = JSON.parse(fs.readFileSync(path.resolve(__dirname, "../../../../public/start-rig-duoduo-rain/rig.json"), "utf8"));
const A = rig.anchors;
const H = 1 / 120;
const seeded = (s) => () => (s = (s * 16807) % 2147483647) / 2147483647;
const P = DuoduoRig.P;

function disp(fns, layer, r, M, x, y) {
  const bi = new Float32Array(4), bw = new Float32Array(4), ex = new Float32Array(4);
  fns[layer](x, y, bi, bw, ex);
  let X = 0, Y = 0;
  for (let i = 0; i < 4; i++) { X += bw[i] * applyX(M, bi[i] * 6, x, y); Y += bw[i] * applyY(M, bi[i] * 6, x, y); }
  const c = r.cur; X += ex[1] * c[P.laX] + ex[2] * c[P.lbX]; Y += ex[1] * c[P.laY] + ex[2] * c[P.lbY];
  return Math.hypot(X - x, Y - y);
}

describe("雨中朵朵场景", () => {
  it("同一随机种子两次运行逐步一致", () => {
    const a = new DuoduoRig(A, { rng: seeded(3) }), b = new DuoduoRig(A, { rng: seeded(3) });
    for (let i = 0; i < 1200; i++) { a.step(H); b.step(H); }
    expect(Array.from(a.cur)).toEqual(Array.from(b.cur));
  });

  it("握伞手在待机、点胸、点身体、开始游戏时都不动；胸部会软弹", () => {
    const fns = makeWeightFns(A);
    for (const act of [null, "tapChest", "tapBody", "startGame"]) {
      const r = new DuoduoRig(A, { rng: seeded(7) });
      for (let i = 0; i < 600; i++) r.step(H);
      if (act) r[act]();
      let hand = 0, chest = 0;
      for (let i = 0; i < 600; i++) {
        r.step(H); const M = r.bones(r.cur);
        hand = Math.max(hand, disp(fns, "L15_H1_hand", r, M, 1640, 1400));
        chest = Math.max(chest, disp(fns, "L04_W2_torso", r, M, A.chestA[0], A.chestA[1] + 60));
      }
      expect(hand).toBe(0);
      expect(chest).toBeGreaterThan(0.5);
    }
  });

  it("加速模拟一小时后输入归零，五秒内回到静止位置", () => {
    const rnd = seeded(11), r = new DuoduoRig(A, { rng: rnd }), ref = new DuoduoRig(A, { rng: seeded(11) });
    for (let i = 0; i < 120 * 3600; i++) { if (i % 2400 === 0) { r.look(rnd() * 2 - 1, rnd() * 2 - 1); r.tapFace(); r.shakeUmbrella(); } r.step(H); }
    r.leave(); r.R = 0; ref.R = 0;
    for (let i = 0; i < 600; i++) { r.step(H); ref.step(H); }
    const Ma = Float32Array.from(r.bones(r.cur)), Mb = ref.bones(ref.cur);
    let d = 0;
    for (const [x, y, b] of [[1000, 560, 3], [A.G[0], A.G[1], 6], [833, 940, 16]]) d = Math.max(d, Math.hypot(applyX(Ma, b * 6, x, y) - applyX(Mb, b * 6, x, y), applyY(Ma, b * 6, x, y) - applyY(Mb, b * 6, x, y)));
    expect(d).toBeLessThan(0.05);
    expect(Array.from(r.cur).some(Number.isNaN)).toBe(false);
  }, 60000);

  it("雨势循环在细雨、骤雨、雨歇之间，首尾相接", () => {
    for (let p = 0; p <= 1; p += 0.01) { const v = rainCurve(p); expect(v).toBeGreaterThanOrEqual(0.15 - 1e-9); expect(v).toBeLessThanOrEqual(1.6 + 1e-9); }
    expect(rainCurve(0)).toBeCloseTo(rainCurve(1), 6);
  });
});
