// 猫儿姑娘·屋檐打地鼠 首页舞台的场景核心（框架无关、无 DOM）：图层变换、弹簧物理、地鼠节奏、表情切换、点按判定、鱼干雨。
// 坐标一律是 1536×1024 原画布像素（与 public/start-rig-maoer-roof/rig.json 与静态底图同一构图）。
// 渲染只用 Canvas 2D 的 setTransform / drawImage / clip，节点端（node-canvas）也能逐帧离线渲染演示视频。
// 拼层要点：
//   · 身体上的图层（躯干、袖子、头发、双手、垂过屋脊的发丝）呼吸幅度完全一致——补丁层横跨多层，幅度不同就会开缝；
//   · 竖起的前臂锁在袖子里与袖子同动；点肉垫只让手腕红绑带以上的手以腕线为轴向上弹，腕线本身不动，接口不开缝；
//   · 猫耳排在头顶发与刘海下面（发丝盖住耳根），转轴取耳朵冒出头发处；压耳是竖耳与手绘飞机耳交叉淡入；
//   · 爪子缩下时换上「平放前臂」与「放手袖子」，竖起时盖上「抬手袖子」；心心眼时左手从屋脊抬到胸口。
// 局部形变（不拆层、不留洞）：只在小区域里把贴图切成小块或细条按位移场重画，区域外照原样画，位移在区域边缘归零，所以与周围图层无缝：
//   · 胸口软体：两团各一组弹簧，位移场在两团椭圆内，抹胸上沿以上的肌肤与抹胸一起颤，椭圆外纹丝不动；
//   · 垂过屋脊的发丝随风摆：只摆屋脊以下那一截，越往下摆得越开，屋脊上沿处位移为零；
//   · 嘟嘴时两颊外鼓：表情贴片按行横向撑开，越近腮部撑得越多；
//   · 眨眼先压眼睑：五官拆成眉鼻口与两只眼两层，只把眼睛层按行向下眼睑线压扁（露出下面干净的眼皮），眉毛不动，压到一半再淡入闭眼贴片。

export const MAOER_ANCHORS = Object.freeze({
  head: [514, 590], earL: [453, 213], earR: [716, 236], earBell: [715, 215],
  ribbon: [420, 160], tailRoot: [952, 651], tailBell: [920, 362], eaveBell: [157, 164],
  motuan: [1482, 815], nose: [588, 460], mouth: [565, 489], chest: [592, 700], face: [575, 420],
});
// 手腕红绑带下沿：线以上的手可以弹，线以下的前臂与袖子锁死
export const MAOER_WRIST_Y = 592;
// 屋脊上沿（每 64px 一点），鱼干落点用
const RIDGE = [786, 784, 781, 792, 792, 793, 794, 795, 796, 797, 798, 798, 799, 800, 801, 802, 802, 752, 754, 765, 775, 786, 797, 808];
export const MAOER_TAIL_SLOTS = Object.freeze([[0, 0], [250, 150], [430, 170]]);
// 七样都点中过一遍算全收集
export const MAOER_KINDS = Object.freeze(["ear", "nose", "chest", "tongue", "pad", "tail", "motuan"]);
const FACE_PRIORITY = Object.freeze({ blink: 0, blep: 1, smug: 2, pout: 3, sneeze: 4, startle: 5, heart: 6 });
const FISH_COUNT = 20;

export const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
export function ridgeAt(x) {
  const i = clamp(x / 64, 0, RIDGE.length - 1.001), a = Math.floor(i);
  return RIDGE[a] + (RIDGE[a + 1] - RIDGE[a]) * (i - a);
}
/** 眨眼曲线：0.09 秒合上、停 0.04 秒、0.15 秒睁开（与余味同一节奏） */
export function blinkCurve(u) {
  const b = u < 0.09 ? u / 0.09 : u < 0.13 ? 1 : u < 0.28 ? 1 - (u - 0.13) / 0.15 : 0;
  return b * b * (3 - 2 * b);
}
const smooth01 = (x) => { const v = clamp((x - 0.15) / 0.7, 0, 1); return v * v * (3 - 2 * v); };

// ---------- 2D 仿射：[a,b,c,d,e,f]，x' = a·x + c·y + e，y' = b·x + d·y + f ----------
export const I = () => [1, 0, 0, 1, 0, 0];
export function mul(m, n) {
  return [m[0] * n[0] + m[2] * n[1], m[1] * n[0] + m[3] * n[1], m[0] * n[2] + m[2] * n[3], m[1] * n[2] + m[3] * n[3],
    m[0] * n[4] + m[2] * n[5] + m[4], m[1] * n[4] + m[3] * n[5] + m[5]];
}
export const tr = (m, x, y) => mul(m, [1, 0, 0, 1, x, y]);
export const sc = (m, sx, sy) => mul(m, [sx, 0, 0, sy, 0, 0]);
export function rot(m, deg) { const r = (deg * Math.PI) / 180, c = Math.cos(r), s = Math.sin(r); return mul(m, [c, s, -s, c, 0, 0]); }
export const rotAbout = (m, deg, p) => tr(rot(tr(m, p[0], p[1]), deg), -p[0], -p[1]);
export function inv(m) {
  const det = m[0] * m[3] - m[1] * m[2] || 1e-12;
  return [m[3] / det, -m[1] / det, -m[2] / det, m[0] / det, (m[2] * m[5] - m[3] * m[4]) / det, (m[1] * m[4] - m[0] * m[5]) / det];
}
export const apply = (m, x, y) => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];

class Spring {
  constructor(k, c, x = 0) { this.k = k; this.c = c; this.x = x; this.v = 0; this.t = x; }
  step(h) { const a = -this.k * (this.x - this.t) - this.c * this.v; this.v += a * h; this.x += this.v * h; }
  kick(v) { this.v += v; }
}

/**
 * manifest：rig.json（layers / faces，各带 key 与 box）；images：key → 可 drawImage 的对象；
 * alphaMaps：key → { w, h, d: Uint8Array }，做像素级点按判定的图层（耳朵、尾巴、爪子、墨团、风铃、躯干）。
 * random 可注入（测试与离线视频用固定序列）。onSound(kind) 可选：点中时回调，舞台自己决定要不要发声。
 */
export function createMaoerRoofScene({ manifest, images, alphaMaps = {}, random = Math.random, reduced = false, onSound } = {}) {
  const A = MAOER_ANCHORS;
  const box = {};
  for (const l of manifest.layers) box[l.key] = l.box;
  for (const f of manifest.faces) box[f.key] = f.box;
  const order = manifest.layers.map((l) => l.key);
  const face = (name) => manifest.faces.find((f) => f.key.endsWith(`_${name}`))?.key || null;
  const rnd = (a, b) => a + random() * (b - a);
  const sound = (k) => { if (onSound) onSound(k); };

  const S = {
    t: 0, breath: 0,
    head: new Spring(60, 9), earL: new Spring(170, 11), earR: new Spring(170, 11), flat: new Spring(90, 14),
    earBell: new Spring(40, 2.2), eaveBell: new Spring(18, 0.9), ribbon: new Spring(30, 3),
    tailSwing: new Spring(40, 4), tailPop: new Spring(160, 18, 1), tailBell: new Spring(50, 2.5),
    pawPop: new Spring(220, 20, 1), pawSquish: new Spring(260, 14), motPop: new Spring(160, 16, 1),
    motTumble: new Spring(70, 9), puff: new Spring(140, 16),
    bust: [new Spring(150, 5.5), new Spring(190, 5.2), new Spring(140, 6), new Spring(175, 5.6)], // 左 x、左 y、右 x、右 y，右侧略慢
    face: null, faceA: 0, faceUntil: 0, blinkAt: 2.2, blinkT: -1, heartA: 0,
    tailSlot: 0, tailPuffUntil: 0, grabUntil: 0, chestHits: [], earClickAt: -9, flatUntil: 0,
    moles: {
      tail: { up: true, next: rnd(3, 5), downAt: -9 },
      paw: { up: true, next: rnd(3.5, 6), downAt: -9 },
      motuan: { up: true, next: rnd(4, 7), downAt: -9 },
      tongue: { up: false, next: rnd(5, 8), downAt: -9 },
    },
    got: new Set(), fishes: [], purr: false,
  };
  const springs = [S.head, S.earL, S.earR, S.flat, S.earBell, S.eaveBell, S.ribbon, S.tailSwing, S.tailPop, S.tailBell,
    S.pawPop, S.pawSquish, S.motPop, S.motTumble, S.puff, ...S.bust];

  function setFace(name, dur) {
    const key = face(name); if (!key) return;
    const pr = (k) => FACE_PRIORITY[k.slice(k.lastIndexOf("_") + 1)] ?? 0;
    if (S.face && S.face !== key && S.t < S.faceUntil && pr(S.face) > pr(key)) return;
    S.face = key; S.faceUntil = S.t + dur; S.blinkT = -1;
  }
  const faceOn = (name) => S.face === face(name) && S.t < S.faceUntil;

  function collect(kind) {
    if (S.got.has(kind)) return;
    S.got.add(kind);
    if (S.got.size === MAOER_KINDS.length && !S.fishes.length) {
      // 全收集：一阵鱼干雨落在屋脊和瓦上，她心心眼、左手抬到胸口，之后眯眼呼噜
      for (let i = 0; i < FISH_COUNT; i++) {
        const x = rnd(200, 1450), low = random() < 0.35;
        S.fishes.push({ x, y: -70 - rnd(0, 900), vy: rnd(0, 150), rot: rnd(-3, 3), vr: rnd(-5, 5), s: rnd(0.6, 1.05),
          floor: low ? rnd(880, 1000) : ridgeAt(x) - rnd(6, 22), rest: false, bounced: 0 });
      }
      S.purr = true; setFace("heart", 2.8); sound("all");
    }
  }

  // ---------- 变换 ----------
  const bodyM = () => tr(I(), 0, S.breath);
  const headM = () => rotAbout(tr(I(), 0, S.breath), S.head.x + (reduced ? 0 : Math.sin(S.t * 0.45) * 0.35), A.head);
  const earM = (side) => {
    const p = side === "L" ? A.earL : A.earR, sgn = side === "L" ? -1 : 1, sp = side === "L" ? S.earL : S.earR;
    return rotAbout(headM(), sp.x + sgn * 14 * clamp(S.flat.x, 0, 1), p);
  };
  const tailM = () => {
    const [dx, dy] = MAOER_TAIL_SLOTS[S.tailSlot];
    const m = tr(I(), dx, dy + (1 - clamp(S.tailPop.x, -0.2, 1.3)) * 640);
    return rotAbout(m, S.tailSwing.x + (reduced ? 0 : Math.sin(S.t * 1.1) * 3.5), A.tailRoot);
  };
  const pawM = () => tr(I(), 0, S.breath + (1 - clamp(S.pawPop.x, -0.2, 1.3)) * 520);
  const pawHandM = () => { const g = Math.max(0, S.pawSquish.x); return tr(sc(tr(pawM(), 0, MAOER_WRIST_Y), 1, 1 + g), 0, -MAOER_WRIST_Y); };
  const motM = () => rotAbout(tr(I(), 0, (1 - clamp(S.motPop.x, -0.2, 1.3)) * 175), S.motTumble.x, A.motuan);
  const torsoM = bodyM;
  const kickBust = (ly, ry, lx = 0, rx = 0) => { S.bust[1].kick(ly); S.bust[3].kick(ry); S.bust[0].kick(lx); S.bust[2].kick(rx); };
  const LAYER_M = {
    tail: tailM, tailpuff: tailM, tailbow: tailM, tailbell: () => rotAbout(tailM(), S.tailBell.x, A.tailBell),
    backhair: bodyM, hairbun: headM, ribbon: () => rotAbout(headM(), S.ribbon.x, A.ribbon),
    torso: torsoM, chestHand: torsoM, sleeves: bodyM, locks: bodyM, armsleeve: bodyM, armsleeveUp: bodyM,
    handL: bodyM, frontspill: bodyM, armrest: bodyM,
    faceskin: headM, featuresRest: headM, featuresEyes: headM, haircap: headM, bangs: headM, hairpin: headM,
    earL: () => earM("L"), earR: () => earM("R"),
    earLflat: () => rotAbout(headM(), -10 * (1 - clamp(S.flat.x, 0, 1)), A.earL),
    earRflat: () => rotAbout(headM(), 10 * (1 - clamp(S.flat.x, 0, 1)), A.earR),
    earbell: () => rotAbout(earM("R"), S.earBell.x, A.earBell),
    paw: pawM, fist: pawM, motuan: motM, eavebell: () => rotAbout(I(), S.eaveBell.x, A.eaveBell),
  };
  const lastM = {};
  const matrixOf = (k) => (LAYER_M[k] || I)();

  function layerAlpha(k) {
    const f = clamp(S.flat.x, 0, 1), pop = clamp(S.pawPop.x, 0, 1);
    if (k === "earL" || k === "earR") return 1 - smooth01(f);
    if (k === "earLflat" || k === "earRflat") return smooth01(f);
    if (k === "armrest") return clamp((0.55 - pop) / 0.4, 0, 1);
    if (k === "armsleeveUp") return clamp((pop - 0.9) / 0.08, 0, 1);
    if (k === "chestHand") return S.heartA;
    if (k === "handL") return 1 - S.heartA;
    return 1;
  }

  // ---------- 模拟 ----------
  function mole(name, h) {
    const mo = S.moles[name];
    mo.next -= h;
    if (mo.next > 0) return;
    mo.up = !mo.up;
    if (name === "tongue") {
      if (mo.up) { setFace("blep", 1.5); mo.next = 1.5; } else mo.next = rnd(5, 9);
      return;
    }
    if (!mo.up) { mo.downAt = S.t; mo.next = rnd(1.4, 3.2); }
    else { mo.next = rnd(2.4, 4.5); if (name === "tail") S.tailSlot = Math.floor(random() * MAOER_TAIL_SLOTS.length); }
  }

  function step(h) {
    S.t += h;
    S.breath = reduced ? 0 : Math.sin(S.t * 1.6) * 0.9;
    for (const n of ["tail", "paw", "motuan", "tongue"]) mole(n, h);
    S.tailPop.t = S.moles.tail.up ? 1 : 0;
    S.pawPop.t = S.moles.paw.up || S.t < S.grabUntil ? 1 : 0;
    S.motPop.t = S.moles.motuan.up ? 1 : 0;
    S.flat.t = S.t < S.flatUntil ? 1 : 0;
    S.puff.t = faceOn("pout") ? 1 : 0;
    // 每次吸气起头，胸口轻轻一颠
    const br = Math.sin(S.t * 1.6);
    if (!reduced && S.lastBreath < 0 && br >= 0) kickBust(-14, -12);
    S.lastBreath = br;
    if (!reduced && random() < h * 0.25) (random() < 0.5 ? S.earL : S.earR).kick(rnd(-60, 60));
    if (!reduced && random() < h * 0.12) S.eaveBell.kick(rnd(-6, 6));
    for (const sp of springs) sp.step(h);
    S.earBell.kick(-S.earR.v * h * 0.8); S.tailBell.kick(-S.tailSwing.v * h * 1.2); S.ribbon.kick(-S.head.v * h * 2);
    if (S.motPop.x < 0.05 && !S.moles.motuan.up) S.motTumble.t = 0;
    const want = S.face && S.t < S.faceUntil ? 1 : 0;
    S.faceA += (want - S.faceA) * Math.min(1, h * (want ? 22 : 14));
    if (!want && S.faceA < 0.01) S.faceA = 0;
    const heart = faceOn("heart") ? 1 : 0;
    S.heartA += (heart - S.heartA) * Math.min(1, h * (heart ? 9 : 6));
    if (S.blinkT >= 0) { S.blinkT += h; if (S.blinkT > 0.3) S.blinkT = -1; }
    else if (!want && S.faceA < 0.05) {
      S.blinkAt -= h;
      if (S.blinkAt <= 0) { S.blinkT = 0; S.blinkAt = S.purr ? rnd(1.6, 2.6) : random() < 0.15 ? 0.35 : rnd(3.5, 6); }
    }
    for (const f of S.fishes) {
      if (f.rest) continue;
      f.vy += 2400 * h; f.y += f.vy * h; f.rot += f.vr * h;
      if (f.y > f.floor) {
        f.y = f.floor; f.vy *= -0.3; f.vr *= 0.4; f.bounced += 1;
        if (f.bounced === 1) sound("fish");
        if (Math.abs(f.vy) < 60) { f.rest = true; f.rot = rnd(-0.35, 0.35) + (random() < 0.5 ? Math.PI : 0); }
      }
    }
  }

  // ---------- 局部形变的位移场（画布坐标） ----------
  const BUST = [{ c: [497, 668], r: [78, 62] }, { c: [612, 663], r: [80, 62] }];
  const BUST_REGION = [410, 590, 700, 760];
  const bustField = (x, y) => {
    let dx = 0, dy = 0;
    BUST.forEach((b, i) => {
      const u = (x - b.c[0]) / b.r[0], v = (y - b.c[1]) / b.r[1], q = 1 - (u * u + v * v);
      if (q <= 0) return;
      const w = q * q;
      dx += S.bust[i * 2].x * w; dy += S.bust[i * 2 + 1].x * w;
    });
    return [dx, dy];
  };
  const bustMoving = () => S.bust.some((sp) => Math.abs(sp.x) > 0.06);
  // 垂过屋脊的发丝：屋脊上沿（约 792）以下才摆，到 970 摆幅最大
  const hairDx = (y) => {
    const w = clamp((y - 792) / 178, 0, 1), e = w * w * (3 - 2 * w);
    return e * (2.6 * Math.sin(S.t * 1.25 + y * 0.013) + 1.1 * Math.sin(S.t * 0.62 + y * 0.031));
  };
  // 两只眼：x 范围、上缘、下眼睑线
  const EYES = [{ x0: 464, x1: 560, top: 375, lo: 421 }, { x0: 596, x1: 678, top: 391, lo: 434 }];
  // 嘟嘴鼓腮：脸中线与腮部行段
  const CHEEK = { cx: 575, y0: 430, y1: 560, peak: 505 };

  // ---------- 绘制 ----------
  function draw(ctx, view) {
    const put = (key, m, a) => {
      const img = images[key], b = box[key];
      if (!img || !b || a <= 0.003) return;
      const t = mul(view, m);
      ctx.setTransform(t[0], t[1], t[2], t[3], t[4], t[5]);
      ctx.globalAlpha = a;
      ctx.drawImage(img, b[0], b[1]);
      lastM[key] = m;
    };
    const drawPaw = (key, a) => {
      const img = images[key], b = box[key];
      if (!img || !b || a <= 0.003) return;
      const base = pawM(), split = S.pawPop.x > 0.97 && S.pawSquish.x > 0.002;
      const set = (m) => { const t = mul(view, m); ctx.setTransform(t[0], t[1], t[2], t[3], t[4], t[5]); };
      ctx.save(); ctx.globalAlpha = a; set(base);
      if (split) {
        ctx.beginPath(); ctx.rect(b[0] - 50, MAOER_WRIST_Y, b[2] - b[0] + 100, 1000); ctx.clip();
        ctx.drawImage(img, b[0], b[1]); ctx.restore();
        ctx.save(); ctx.globalAlpha = a; set(base);
        ctx.beginPath(); ctx.rect(b[0] - 50, -1000, b[2] - b[0] + 100, MAOER_WRIST_Y + 1001); ctx.clip();
        set(pawHandM());
      }
      ctx.drawImage(img, b[0], b[1]); ctx.restore();
      lastM[key] = base;
    };
    const setM = (m) => { const t = mul(view, m); ctx.setTransform(t[0], t[1], t[2], t[3], t[4], t[5]); };
    // 区域外照原样画：整图减去若干矩形（evenodd 裁切）
    // 裁掉的洞比形变区小 2px：洞边的抗锯齿细线落在形变区里，被上面重画的块盖住；区域边缘位移为零，两遍画的像素一致，不出重影
    const drawOutside = (img, b, rects) => {
      ctx.save(); ctx.beginPath(); ctx.rect(b[0] - 2, b[1] - 2, b[2] - b[0] + 4, b[3] - b[1] + 4);
      for (const r of rects) ctx.rect(r[0] + 2, r[1] + 2, r[2] - r[0] - 4, r[3] - r[1] - 4);
      ctx.clip("evenodd"); ctx.drawImage(img, b[0], b[1]); ctx.restore();
    };
    // 小块按二维位移场重画（块与块各多画 1px，免得露缝）
    function warpTiles(key, m, a, R, cell, field) {
      const img = images[key], b = box[key]; if (!img || !b || a <= 0.003) return;
      setM(m); ctx.globalAlpha = a; lastM[key] = m;
      const r = [Math.max(R[0], b[0]), Math.max(R[1], b[1]), Math.min(R[2], b[2]), Math.min(R[3], b[3])];
      drawOutside(img, b, [r]);
      // 每块的四条边按边中点取位移，左右相邻块共用竖边、上下相邻块共用横边，拼起来严丝合缝；再各外扩 0.5px 盖住抗锯齿缝
      for (let y = r[1]; y < r[3]; y += cell) for (let x = r[0]; x < r[2]; x += cell) {
        const w = Math.min(cell, r[2] - x), h = Math.min(cell, r[3] - y), cx = x + w / 2, cy = y + h / 2;
        const xl = x + field(x, cy)[0], xr = x + w + field(x + w, cy)[0], yt = y + field(cx, y)[1], yb = y + h + field(cx, y + h)[1];
        ctx.drawImage(img, x - b[0], y - b[1], w, h, xl - 0.5, yt - 0.5, xr - xl + 1, yb - yt + 1);
      }
    }
    // 细条按行横移（发丝摆动）
    function warpRows(key, m, a, y0, y1, step, dxOf) {
      const img = images[key], b = box[key]; if (!img || !b || a <= 0.003) return;
      setM(m); ctx.globalAlpha = a; lastM[key] = m;
      const r0 = Math.max(y0, b[1]), r1 = Math.min(y1, b[3]), w = b[2] - b[0];
      drawOutside(img, b, [[b[0], r0, b[2], r1]]);
      for (let y = r0; y < r1; y += step) {
        const h = Math.min(step + 1, r1 - y);
        ctx.drawImage(img, 0, y - b[1], w, h, b[0] + dxOf(y + step / 2), y, w, h);
      }
    }
    // 两只眼按行向下眼睑线压扁：p=0 原样，p→1 全压到眼睑线
    function squashEyes(m, p) {
      const img = images.featuresEyes, b = box.featuresEyes; if (!img || !b) return;
      setM(m); ctx.globalAlpha = 1; lastM.featuresEyes = m;
      const rects = EYES.map((e) => [e.x0, e.top, e.x1, e.lo]);
      drawOutside(img, b, rects);
      const map = (e, y) => e.lo - (e.lo - y) * (1 - p);
      for (const e of EYES) for (let y = e.top; y < e.lo; y += 2) {
        const d0 = map(e, y), d1 = map(e, Math.min(y + 2, e.lo));
        ctx.drawImage(img, e.x0 - b[0], y - b[1], e.x1 - e.x0, Math.min(2, e.lo - y), e.x0, d0, e.x1 - e.x0, Math.max(0.4, d1 - d0 + 0.5));
      }
    }
    // 表情贴片按行横向撑开（嘟嘴鼓腮），腮部行撑得最多、上下两端归零
    function puffCheeks(key, m, a, k) {
      const img = images[key], b = box[key]; if (!img || !b) return;
      setM(m); ctx.globalAlpha = a; lastM[key] = m;
      const c = CHEEK, r0 = Math.max(c.y0, b[1]), r1 = Math.min(c.y1, b[3]), w = b[2] - b[0];
      drawOutside(img, b, [[b[0], r0, b[2], r1]]);
      for (let y = r0; y < r1; y += 3) {
        const t = y < c.peak ? (y - c.y0) / (c.peak - c.y0) : (c.y1 - y) / (c.y1 - c.peak), s1 = 1 + k * Math.sin(Math.PI / 2 * clamp(t, 0, 1));
        const h = Math.min(4, r1 - y);
        ctx.drawImage(img, 0, y - b[1], w, h, c.cx + (b[0] - c.cx) * s1, y, w * s1, h);
      }
    }
    ctx.save();
    put("bg", I(), 1);
    const puff = S.t < S.tailPuffUntil, fist = S.t < S.grabUntil;
    for (const k of order) {
      if (k === "bg") continue;
      if ((k === "tail" && puff) || (k === "tailpuff" && !puff) || (k === "paw" && fist) || (k === "fist" && !fist)) continue;
      if (k === "paw" || k === "fist") { drawPaw(k, layerAlpha(k)); continue; }
      const m = matrixOf(k);
      if (k === "torso" && bustMoving()) warpTiles(k, m, layerAlpha(k), BUST_REGION, 8, bustField);
      else if (k === "frontspill" && !reduced) warpRows(k, m, layerAlpha(k), 792, 975, 3, hairDx);
      else if (k === "featuresEyes" && S.blinkT >= 0 && !(S.faceA > 0.5)) squashEyes(m, 0.55 * blinkCurve(S.blinkT));
      else put(k, m, layerAlpha(k));
      if (k === "featuresEyes") {
        if (S.faceA > 0 && S.face) {
          if (S.face === face("pout") && S.puff.x > 0.02) puffCheeks(S.face, m, S.faceA, 0.045 * S.puff.x);
          else put(S.face, m, S.faceA);
        }
        const bk = face("blink");
        // 眼睑先压到一半，闭眼贴片才淡入
        if (bk && S.blinkT >= 0 && !(S.faceA > 0.5)) put(bk, m, clamp((blinkCurve(S.blinkT) - 0.45) / 0.45, 0, 1));
      }
    }
    const fish = images.fish;
    if (fish) for (const f of S.fishes) {
      const c = Math.cos(f.rot) * f.s, s = Math.sin(f.rot) * f.s, t = mul(view, [c, s, -s, c, f.x, f.y]);
      ctx.setTransform(t[0], t[1], t[2], t[3], t[4], t[5]); ctx.globalAlpha = 1;
      ctx.drawImage(fish, -fish.width / 2, -fish.height / 2);
    }
    ctx.restore();
  }

  // ---------- 点按 ----------
  function hitLayer(key, x, y) {
    const m = lastM[key] || matrixOf(key), a = alphaMaps[key], b = box[key];
    if (!a || !b) return false;
    const [px, py] = apply(inv(m), x, y), lx = Math.round(px - b[0]), ly = Math.round(py - b[1]);
    if (lx < 0 || ly < 0 || lx >= a.w || ly >= a.h) return false;
    return a.d[ly * a.w + lx] > 60;
  }
  const near = (x, y, p, r) => (x - p[0]) ** 2 + (y - p[1]) ** 2 < r * r;

  /** 点按（画布坐标）；返回点中的部位名，空点返回 null */
  function down(x, y) {
    S.head.kick(rnd(-8, 8));
    if (hitLayer("eavebell", x, y)) { S.eaveBell.kick(rnd(60, 90) * (random() < 0.5 ? -1 : 1)); sound("bell"); return "bell"; }
    if (S.motPop.x > 0.5 && hitLayer("motuan", x, y)) {
      S.motTumble.t = 85; S.moles.motuan.up = false; S.moles.motuan.downAt = S.t; S.moles.motuan.next = rnd(2.5, 4);
      setFace("startle", 0.9); collect("motuan"); sound("motuan"); return "motuan";
    }
    const pawKey = S.t < S.grabUntil ? "fist" : "paw";
    if (S.pawPop.x > 0.5 && hitLayer(pawKey, x, y)) {
      S.pawSquish.kick(2.2); S.moles.paw.next = Math.max(S.moles.paw.next, 1.2); collect("pad"); sound("pad"); return "pad";
    }
    for (const side of ["R", "L"]) {
      if (hitLayer(`ear${side}`, x, y) || (side === "R" && hitLayer("earbell", x, y))) {
        (side === "L" ? S.earL : S.earR).kick(side === "L" ? -260 : 260); S.earBell.kick(rnd(-120, 120));
        if (S.t - S.earClickAt < 0.45) S.flatUntil = S.t + 1.3;
        S.earClickAt = S.t; collect("ear"); sound("ear"); return "ear";
      }
    }
    const [hx, hy] = apply(inv(headM()), x, y);
    if (faceOn("blep") && near(hx, hy, A.mouth, 34)) {
      // 抓住舌头：她化成心心眼，左手抬到胸口
      setFace("heart", 1.9); S.moles.tongue.up = false; S.moles.tongue.next = rnd(6, 9); collect("tongue"); sound("tongue"); return "tongue";
    }
    if (near(hx, hy, A.nose, 26)) { setFace("sneeze", 0.75); S.head.kick(-25); S.flatUntil = S.t + 0.5; collect("nose"); return "nose"; }
    if (S.tailPop.x > 0.5 && (hitLayer("tail", x, y) || hitLayer("tailpuff", x, y) || hitLayer("tailbow", x, y))) {
      S.tailPuffUntil = S.t + 0.9; S.tailSwing.kick(rnd(-80, 80)); setFace("startle", 0.9);
      S.moles.tail.next = 0.5; collect("tail"); sound("tail"); return "tail";
    }
    const dx = (x - A.chest[0]) / 170, dy = (y - A.chest[1]) / 95;
    if (dx * dx + dy * dy < 1 && hitLayer("torso", x, y)) {
      const side = x < A.chest[0] ? -1 : 1;
      kickBust(side < 0 ? 130 : 95, side < 0 ? 95 : 130, -18 * side, 18 * side); setFace("pout", 1.4); S.flatUntil = S.t + 1.2; collect("chest");
      S.chestHits = S.chestHits.filter((t) => S.t - t < 1.4); S.chestHits.push(S.t);
      if (S.chestHits.length >= 3) { // 擒拿：连戳三下，爪子竖起握拳一扣
        S.chestHits = []; S.grabUntil = S.t + 1.0; S.moles.paw.up = true; S.moles.paw.next = 2.2;
        S.pawSquish.kick(2.6); S.head.kick(-40); setFace("startle", 0.35); S.pendingPout = S.t + 0.36; sound("grab");
      }
      return "chest";
    }
    if (near(hx, hy, A.face, 150)) { S.blinkT = 0; S.head.kick(rnd(-30, 30)); return "face"; }
    // 点空：刚缩下去的地方被点到，她偷笑
    const missed = (name, key, dx0 = 0) => {
      const mo = S.moles[name], b = box[key];
      if (!b || mo.up || S.t - mo.downAt > 3.5) return false;
      return x > b[0] + dx0 - 30 && x < b[2] + dx0 + 30 && y > b[1] - 30 && y < 800;
    };
    if (missed("tail", "tail", MAOER_TAIL_SLOTS[S.tailSlot][0]) || missed("paw", "paw") || missed("motuan", "motuan")) {
      setFace("smug", 1.3); return "miss";
    }
    return null;
  }

  function pendingStep() { if (S.pendingPout && S.t >= S.pendingPout) { S.pendingPout = 0; setFace("pout", 1.0); } }

  return {
    state: S,
    step(h) { step(h); pendingStep(); },
    draw,
    down,
    /** 鼠标悬停（画布坐标 x）或看向某点：两只耳朵朝那边偏一点；null 回正 */
    lookAt(x) { const bias = x == null ? 0 : clamp((x - A.face[0]) / 600, -1, 1) * 4; S.earL.t = bias; S.earR.t = bias; },
    setFace,
  };
}
