// 首页元朵朵花池舞台引擎：把 rigCore（物理）、yuanStagePrep（一次性准备）、yuanStageGL（WebGL）与
// yuanStageOverlay（2D 叠层）串起来，对 React 只暴露 setLayout / setActive / setVisible / pointer / dispose。
// 渲染循环只在「当前是不色版 + 页面可见 + 资源就绪」时跑；任何一项不满足立刻停 rAF、暂停水池视频。
// 水池优先用 l0-loop.mp4（muted + playsInline + loop），自动播放被拦、加载失败或省流量时无声回退 l0-bg.webp。
import {
  W, H, BONE_INDEX, U_AXIS, V_AXIS, ANCHORS, YuanRig, Blinker, FlowerField, PetalRain, mat, curl, skin, smoothstep, breastWeights,
} from "./yuanduoduoRigCore.js";
import { prepareStage, RIG_LAYERS, RIG_DIR, EXTRA_FILES, PETAL_FILES, FREE, ZONE } from "./yuanStagePrep.js";
import { loadImage, uploadMeshTexture } from "./meshTexture.js";
import { createStageGL, MAX_RIPPLES } from "./yuanStageGL.js";
import { createOverlay, preparePetals } from "./yuanStageOverlay.js";

export const BREAST_INTENSITY = 1.25;
const FLOW_SCALE = 1 / 220;
const HAIR_FLOW = RIG_LAYERS.find((l) => l.key === "L3").flow;
const PARENT_OF_ZONE = { [ZONE.skirt]: "pelvis", [ZONE.armL]: "foreArmL", [ZONE.armR]: "foreArmR", [ZONE.torso]: "chest", [ZONE.head]: "head" };
const BODY_ZONES = new Set([ZONE.armL, ZONE.armR, ZONE.torso, ZONE.head]);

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

/** 逐帧顶点：L5 先软胸变形再蒙皮；L7 五官伪 3D 微偏；各层按自由度叠加过阻尼水波流场 */
export function deformMesh(m, rig, t) {
  let src = m.rest;
  if (m.breast) { rig.breast.deform(m.rest, m.breast, m.tmp); src = m.tmp; }
  else if (m.face) {
    const du = 2.2 * rig.head.y, dv = 1.2 * rig.head.p;
    const sx = du * U_AXIS[0] + dv * V_AXIS[0], sy = du * U_AXIS[1] + dv * V_AXIS[1];
    for (let i = 0; i < m.n; i++) { m.tmp[2 * i] = m.rest[2 * i] + m.face[i] * sx; m.tmp[2 * i + 1] = m.rest[2 * i + 1] + m.face[i] * sy; }
    src = m.tmp;
  }
  skin(src, m.weights, rig.world, m.pos);
  if (m.free && m.flow) {
    const { amp, speed, seed } = m.flow, tt = t * speed + seed;
    for (let i = 0; i < m.n; i++) {
      const f = m.free[i];
      if (f < 0.01) continue;
      const c = curl(m.rest[2 * i] + seed * 37, m.rest[2 * i + 1], tt, FLOW_SCALE);
      m.pos[2 * i] += amp * f * c[0]; m.pos[2 * i + 1] += amp * f * c[1];
    }
  }
  return m.pos;
}

const ellipse = (x, y) => { const R = ANCHORS.faceROI; return Math.hypot((x - R.c[0]) / R.rx, (y - R.c[1]) / R.ry); };

/** host：舞台容器。两块画布每次新建、dispose 时移除——StrictMode 重挂或上下文丢失后不会拿到已 lose 的旧上下文 */
export function createLiveStageEngine({ host, base = "/", mobile = false, onReady, onFail, rng = Math.random, loopOpts } = {}) {
  if (!host || typeof document === "undefined") return null;
  const glCanvas = document.createElement("canvas"), fxCanvas = document.createElement("canvas");
  glCanvas.className = "start-live-stage-gl"; fxCanvas.className = "start-live-stage-fx";
  const gl = createStageGL(glCanvas);
  if (!gl) return null;
  const overlay = createOverlay(fxCanvas);
  host.append(glCanvas, fxCanvas);
  const ctrl = new AbortController();
  const url = (f) => `${base}${RIG_DIR}${f}`;
  const S = { layout: null, dpr: 1, active: true, visible: true, ready: false, failed: false, disposed: false };
  let prep, handles = [], tex = {}, rig, blinker, flowers, rain, petalArt = [], env, shadowTex, video = null, videoTex = null;
  let useVideo = false, lastVT = -1, time = 0, mouseResetAt = 0;
  const ripples = [];

  const loop = createLoop(tick, loopOpts);
  function sync() {
    const run = S.active && S.visible && S.ready && !S.failed && !S.disposed && !!S.layout;
    if (run) loop.start(); else loop.stop();
    if (video) { if (run && useVideo) video.play().catch(() => { useVideo = false; }); else video.pause(); }
  }
  function fail(err) {
    if (S.disposed || (err && err.name === "AbortError")) return;
    S.failed = true; sync();
    if (onFail) onFail(err);
  }

  function addRipple(x, y, amp, speed, wl, life, ring) {
    ripples.push({ x, y, t0: time, amp, speed, wl, life, ring, age: 0 });
    while (ripples.length > MAX_RIPPLES) ripples.shift();
  }

  function startVideo() {
    const conn = typeof navigator !== "undefined" ? navigator.connection : null;
    if (conn && conn.saveData) return;
    const v = document.createElement("video");
    v.muted = true; v.defaultMuted = true; v.loop = true; v.playsInline = true; v.preload = "auto";
    v.setAttribute("muted", ""); v.setAttribute("playsinline", ""); v.setAttribute("webkit-playsinline", "");
    v.addEventListener("error", () => { useVideo = false; });
    v.addEventListener("playing", () => { useVideo = true; });
    v.src = url(EXTRA_FILES.video);
    video = v; videoTex = gl.texture(null);
    useVideo = true; // 先乐观地试；play() 被拒或 error 时退回静态水池
    sync();
  }

  async function load() {
    try {
      const keys = RIG_LAYERS.map((l) => l.key);
      const files = [...RIG_LAYERS.map((l) => l.file), EXTRA_FILES.blink, EXTRA_FILES.flowers, EXTRA_FILES.bg, ...PETAL_FILES];
      const imgs = await Promise.all(files.map((f) => loadImage(url(f), ctrl.signal)));
      if (ctrl.signal.aborted) return;
      const images = Object.fromEntries(keys.map((k, i) => [k, imgs[i]]));
      images.blink = imgs[keys.length]; images.flowers = imgs[keys.length + 1];
      tex.bg = gl.texture(imgs[keys.length + 2]);
      prep = await prepareStage(images, { signal: ctrl.signal });
      if (ctrl.signal.aborted) return;
      for (const m of prep.meshes) {
        const pair = uploadMeshTexture(gl, m, images[m.key], m.key === "L7" ? images.blink : null);
        tex[m.key] = pair.base;
        if (pair.blink) tex.blink = pair.blink;
      }
      shadowTex = gl.texture(prep.shadow);
      handles = prep.meshes.map((m) => gl.mesh(m));
      rig = new YuanRig({ breast: { intensity: BREAST_INTENSITY } });
      blinker = new Blinker(rng);
      flowers = new FlowerField(prep.flowers.sprites, rng);
      rain = new PetalRain({ textureCount: PETAL_FILES.length, rng, mobile });
      petalArt = overlay ? preparePetals(imgs.slice(keys.length + 3)) : [];
      env = {
        bodyAt: (x, y) => prep.zones.at(x, y) !== ZONE.water,
        faceAt: (x, y) => 1 - smoothstep(0.8, 1.25, ellipse(x, y)),
        parentAt: (x, y) => PARENT_OF_ZONE[prep.zones.at(x, y)] || "pelvis",
        onRipple: (x, y, amp, speed, wl, life) => addRipple(x, y, amp, speed, wl, life, true),
      };
      S.ready = true;
      if (S.layout) tick(1 / 60);
      if (onReady) onReady();
      startVideo();
      sync();
    } catch (err) {
      fail(err);
    }
  }

  const hooks = {
    breastWAt: (x, y) => breastWeights(x, y, prep.fieldsAt(x, y)),
    hairDispAt: (x, y) => {
      const f = FREE.L3(x, y), c = curl(x + HAIR_FLOW.seed * 37, y, time * HAIR_FLOW.speed + HAIR_FLOW.seed, FLOW_SCALE);
      return [HAIR_FLOW.amp * f * c[0], HAIR_FLOW.amp * f * c[1]];
    },
  };

  function tick(dt) {
    if (!S.ready || !S.layout || S.disposed) return;
    time += dt;
    if (mouseResetAt && time > mouseResetAt) { rig.setMouse(0, 0); mouseResetAt = 0; }
    rig.update(dt);
    const blink = blinker.update(dt);
    for (const h of handles) deformMesh(h.m, rig, time);
    const items = flowers.update(time, dt, rig, hooks);
    rain.update(dt, env, rig);
    for (let i = ripples.length - 1; i >= 0; i--) { const r = ripples[i]; r.age = time - r.t0; if (r.age > r.life) ripples.splice(i, 1); }

    let water = tex.bg;
    if (video && useVideo && video.readyState >= 2) {
      if (video.currentTime !== lastVT) { lastVT = video.currentTime; if (!gl.updateTexture(videoTex, video)) useVideo = false; }
      if (useVideo && lastVT >= 0) water = videoTex;
    }
    const fr = rig.world[BONE_INDEX.floatRoot], corners = new Float32Array(8);
    [[0, 0], [W, 0], [0, H], [W, H]].forEach(([x, y], i) => { const p = mat.apply(fr, x, y); corners[2 * i] = p[0] + 5; corners[2 * i + 1] = p[1] + 8; });
    const layers = [];
    for (const h of handles) {
      layers.push({ handle: h, tex: tex[h.m.key], alpha: 1 });
      if (h.m.key === "L7" && blink > 0) layers.push({ handle: h, tex: tex.blink, alpha: smoothstep(0.15, 0.85, blink), shared: true });
    }
    if (!gl.frame({ layout: S.layout, water, ripples, shadow: { tex: shadowTex, corners, alpha: 0.42 }, layers })) { fail(new Error("webgl context lost")); return; }
    if (overlay) overlay.draw({ layout: S.layout, dpr: S.dpr, rings: ripples.filter((r) => r.ring), flowers: items, art: prep.flowers.art, petals: rain.renderList(), petalArt });
  }

  return {
    setLayout(layout, dpr = 1) {
      S.layout = layout; S.dpr = dpr;
      if (!layout || S.disposed) return;
      gl.resize(layout.cw * dpr, layout.ch * dpr);
      if (overlay) overlay.resize(layout.cw * dpr, layout.ch * dpr);
      if (S.ready && !loop.isRunning() && !S.failed) tick(0); // 停播时改尺寸也补一帧，淡入淡出不露空画布
      sync();
    },
    setActive(on) { S.active = !!on; sync(); },
    setVisible(on) { S.visible = !!on; sync(); },
    /** kind: "down" | "move"；x, y 为 1248×832 画布坐标 */
    pointer(kind, x, y, type = "mouse") {
      if (!S.ready || S.failed || !S.active) return;
      if (kind === "move") { rig.setMouse((x / W) * 2 - 1, (y / H) * 2 - 1); return; }
      const zone = prep.zones.at(x, y);
      if (type !== "mouse") { rig.setMouse((x / W) * 2 - 1, (y / H) * 2 - 1); mouseResetAt = time + 2.5; }
      if (BODY_ZONES.has(zone)) { rig.nudge(0.5); flowers.impulse(x, y, 0.45); return; }
      addRipple(x, y, 3.2, 150, 18, 1.6, zone === ZONE.water);
      flowers.impulse(x, y, 1);
      rig.pushFrom(x, y, 0.6);
    },
    isRunning: () => loop.isRunning(),
    dispose() {
      if (S.disposed) return;
      S.disposed = true;
      ctrl.abort();
      loop.dispose();
      if (video) { video.pause(); video.removeAttribute("src"); try { video.load(); } catch { /* 已卸载的媒体元素 */ } video = null; }
      if (overlay) overlay.clear();
      gl.dispose();
      glCanvas.remove(); fxCanvas.remove();
    },
    load,
  };
}
