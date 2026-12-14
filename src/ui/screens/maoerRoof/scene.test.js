// 猫儿姑娘·屋檐打地鼠场景核心：用真实 rig.json 的图层框、假贴图与全不透明点按图，验点按反应、图层切换与全收集鱼干雨
import { describe, expect, it } from "vitest";
import rig from "../../../../public/start-rig-maoer-roof/rig.json";
import { MAOER_KINDS, MAOER_WRIST_Y, blinkCurve, createMaoerRoofScene, ridgeAt } from "./scene.js";

const lcg = (seed = 7) => { let s = seed; return () => { s = (s * 1664525 + 1013904223) % 4294967296; return s / 4294967296; }; };
const images = {};
const alphaMaps = {};
for (const l of [...rig.layers, ...rig.faces]) {
  const [x0, y0, x1, y1] = l.box;
  images[l.key] = { key: l.key, width: x1 - x0, height: y1 - y0 };
  alphaMaps[l.key] = { w: x1 - x0, h: y1 - y0, d: new Uint8Array((x1 - x0) * (y1 - y0)).fill(255) };
}
images.fish = { key: "fish", width: 150, height: 150 };
const center = (key) => { const b = rig.layers.find((l) => l.key === key).box; return [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2]; };

function recorder() {
  const calls = [];
  let alpha = 1;
  return {
    calls,
    set globalAlpha(v) { alpha = v; },
    get globalAlpha() { return alpha; },
    setTransform() {}, save() {}, restore() {}, beginPath() {}, rect() {}, clip() { calls.push("clip"); },
    drawImage(img) { calls.push(`${img.key}@${alpha.toFixed(2)}`); },
  };
}
const drawn = (scene) => { const r = recorder(); scene.draw(r, [1, 0, 0, 1, 0, 0]); return r.calls; };
const keysOf = (calls) => calls.filter((c) => c !== "clip").map((c) => c.split("@")[0]);
const make = () => createMaoerRoofScene({ manifest: rig, images, alphaMaps, random: lcg() });
const run = (scene, sec) => { for (let i = 0; i < Math.round(sec * 120); i += 1) scene.step(1 / 120); };

describe("猫儿姑娘屋檐：首帧与互斥图层", () => {
  it("首帧先画虚化背景，再按 rig 顺序画；炸毛尾巴、握拳、平放前臂、飞机耳、胸前左手都不出现", () => {
    const keys = keysOf(drawn(make()));
    expect(keys[0]).toBe("bg");
    for (const k of ["tail", "paw", "armsleeveUp", "earL", "earR", "handL", "roof", "motuan"]) expect(keys).toContain(k);
    for (const k of ["tailpuff", "fist", "armrest", "earLflat", "earRflat", "chestHand"]) expect(keys).not.toContain(k);
  });

  it("眨眼曲线 0.09 秒合上、0.28 秒睁开；屋脊高度按画布 x 插值", () => {
    expect(blinkCurve(0)).toBe(0);
    expect(blinkCurve(0.1)).toBe(1);
    expect(blinkCurve(0.3)).toBe(0);
    expect(ridgeAt(400)).toBeGreaterThan(780);
    expect(ridgeAt(400)).toBeLessThan(810);
  });
});

describe("猫儿姑娘屋檐：点按反应", () => {
  it("点鼻子打喷嚏；0.45 秒内连点两下耳朵，竖耳换成飞机耳", () => {
    const s = make();
    expect(s.down(588, 460)).toBe("nose");
    expect(s.state.face).toBe("face_sneeze");
    run(s, 1);
    const [ex, ey] = center("earR");
    expect(s.down(ex, ey)).toBe("ear");
    run(s, 0.2);
    expect(s.down(ex, ey)).toBe("ear");
    run(s, 0.6);
    const keys = keysOf(drawn(s));
    expect(keys).toContain("earRflat");
  });

  it("点肉垫：只有腕线以上的手弹起（这一帧要裁成上下两段），前臂不动", () => {
    const s = make();
    const [px] = center("paw");
    expect(s.down(px, MAOER_WRIST_Y - 80)).toBe("pad");
    run(s, 0.03);
    expect(drawn(s).filter((c) => c.startsWith("paw@"))).toHaveLength(2);
  });

  it("爪子缩下去时换成平放的前臂，抬手袖子淡出", () => {
    const s = make();
    s.state.moles.paw.up = false;
    s.state.moles.paw.next = 99;
    run(s, 1);
    const keys = keysOf(drawn(s));
    expect(keys).toContain("armrest");
    expect(keys).not.toContain("armsleeveUp");
  });

  it("吐舌头时点中嘴：心心眼，左手从屋脊抬到胸口", () => {
    const s = make();
    s.setFace("blep", 1.5);
    expect(s.down(565, 489)).toBe("tongue");
    expect(s.state.face).toBe("face_heart");
    run(s, 1);
    const keys = keysOf(drawn(s));
    expect(keys).toContain("chestHand");
    expect(keys).not.toContain("handL");
    run(s, 3);
    expect(keysOf(drawn(s))).toContain("handL");
  });

  it("连戳胸口三下触发擒拿：爪子换成拳头", () => {
    const s = make();
    for (let i = 0; i < 3; i += 1) { expect(s.down(592, 700)).toBe("chest"); run(s, 0.1); }
    const keys = keysOf(drawn(s));
    expect(keys).toContain("fist");
    expect(keys).not.toContain("paw");
  });

  it("七样都点中过一遍：落 20 条鱼干，全部停在屋脊或瓦上", () => {
    const s = make();
    s.down(588, 460); run(s, 0.5);
    s.down(...center("earR")); run(s, 0.5);
    s.down(592, 700); run(s, 1.6);
    s.setFace("blep", 1.5); s.down(565, 489); run(s, 0.5);
    s.down(center("paw")[0], 460); run(s, 0.5);
    s.state.moles.tail.up = true; s.state.moles.tail.next = 99; run(s, 0.5);
    expect(s.down(...center("tail"))).toBe("tail"); run(s, 0.5);
    s.state.moles.motuan.up = true; s.state.moles.motuan.next = 99; run(s, 0.5);
    expect(s.down(...center("motuan"))).toBe("motuan");
    expect([...s.state.got].sort()).toEqual([...MAOER_KINDS].sort());
    expect(s.state.fishes).toHaveLength(20);
    run(s, 6);
    for (const f of s.state.fishes) {
      expect(f.rest).toBe(true);
      expect(f.y).toBeGreaterThan(700);
      expect(f.y).toBeLessThanOrEqual(1000);
    }
  });
});

describe("猫儿姑娘屋檐：局部形变", () => {
  const count = (calls, key) => calls.filter((c) => c.startsWith(`${key}@`)).length;

  it("戳胸口后躯干在两团椭圆里按小块重画，静下来后回到整张一画", () => {
    const s = make();
    run(s, 0.5);
    expect(count(drawn(s), "torso")).toBe(1);
    s.down(520, 690);
    run(s, 0.08);
    expect(count(drawn(s), "torso")).toBeGreaterThan(100);
    run(s, 6);
    expect(count(drawn(s), "torso")).toBe(1);
  });

  it("眨眼时只压眼睛层（逐行重画），眉鼻口层照常一画", () => {
    const s = make();
    s.state.blinkAt = 1e9;
    run(s, 0.2);
    s.state.blinkT = 0;
    run(s, 0.06);
    const calls = drawn(s);
    expect(count(calls, "featuresEyes")).toBeGreaterThan(20);
    expect(count(calls, "featuresRest")).toBe(1);
  });

  it("垂过屋脊的发丝逐行横摆；嘟嘴时表情贴片按行撑开两颊", () => {
    const s = make();
    run(s, 1);
    expect(count(drawn(s), "frontspill")).toBeGreaterThan(30);
    s.setFace("pout", 1.4);
    run(s, 0.4);
    expect(count(drawn(s), "face_pout")).toBeGreaterThan(20);
  });
});
