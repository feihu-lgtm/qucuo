// 猫儿姑娘·屋檐打地鼠 首页舞台引擎：载入 public/start-rig-maoer-roof/ 的 rig.json 与分层贴图，用 Canvas 2D 逐帧合成（场景核心见 maoerRoof/scene.js）。
// 画幅坐标与静态底图 start-rig-maoer-roof/maoer-roof-fallback.webp 完全对齐，布局沿用 cgStageLayout 的 maoerRoof 焦点锁定，首帧与底图重合、淡入无跳变。
// 接口与其他舞台同形（load / setActive / setVisible / setLayout / pointer / leave / lookAt / dispose）；拿不到 2D 上下文或资源出错都走 onFail。
import { createMaoerRoofScene } from "./maoerRoof/scene.js";

const RIG_DIR = "start-rig-maoer-roof/";
// 做像素级点按判定的图层
const HIT_KEYS = ["eavebell", "motuan", "paw", "fist", "earL", "earR", "earbell", "tail", "tailpuff", "tailbow", "torso"];
const STEP = 1 / 120;

export function createMaoerRoofStageEngine({ host, base = "/", onReady, onFail } = {}) {
  if (!host || typeof document === "undefined") return null;
  const dir = `${base}${RIG_DIR}`;
  const canvas = document.createElement("canvas");
  canvas.setAttribute("aria-hidden", "true");
  let ctx = null, scene = null, raf = 0, active = false, visible = true, layout = null, dpr = 1;
  let disposed = false, failed = false, prev = 0, acc = 0;

  const fail = () => { if (!disposed && !failed) { failed = true; cancelAnimationFrame(raf); raf = 0; if (onFail) onFail(); } };
  const size = () => {
    if (!layout) return;
    const w = Math.max(1, Math.round(layout.cw * dpr)), h = Math.max(1, Math.round(layout.ch * dpr));
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
  };
  // 画布坐标（1536×1024）→ 设备像素：s、ox、oy 是容器像素
  const view = () => (layout && layout.s > 0 ? [dpr * layout.s, 0, 0, dpr * layout.s, dpr * layout.ox, dpr * layout.oy] : [1, 0, 0, 1, 0, 0]);
  const render = () => { ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, canvas.width, canvas.height); scene.draw(ctx, view()); };
  const now = () => performance.now() / 1000;
  const frame = () => {
    raf = 0;
    if (disposed || failed || !scene) return;
    const t = now();
    acc += Math.min(0.1, t - prev); prev = t;
    while (acc >= STEP) { scene.step(STEP); acc -= STEP; }
    render();
    raf = requestAnimationFrame(frame);
  };
  const sync = () => {
    if (!scene || failed) return;
    if (active && visible) { if (!raf) { prev = now(); raf = requestAnimationFrame(frame); } }
    else { cancelAnimationFrame(raf); raf = 0; }
  };
  const decode = async (file) => { const img = new Image(); img.decoding = "async"; img.src = `${dir}${file}`; await img.decode(); return img; };

  async function load() {
    try {
      const res = await fetch(`${dir}rig.json`);
      if (!res.ok) throw new Error(`rig.json ${res.status}`);
      const manifest = await res.json();
      const all = [...manifest.layers, ...manifest.faces, ...(manifest.sprites || [])];
      const imgs = await Promise.all(all.map((l) => decode(l.file)));
      if (disposed) return;
      const images = {};
      all.forEach((l, i) => { images[l.key] = imgs[i]; });
      ctx = canvas.getContext("2d");
      if (!ctx) { fail(); return; }
      const alphaMaps = {};
      for (const k of HIT_KEYS) {
        const im = images[k]; if (!im) continue;
        const c = document.createElement("canvas"); c.width = im.width; c.height = im.height;
        const g = c.getContext("2d"); if (!g) continue;
        g.drawImage(im, 0, 0);
        const d = g.getImageData(0, 0, c.width, c.height).data, a = new Uint8Array(c.width * c.height);
        for (let i = 0; i < a.length; i++) a[i] = d[i * 4 + 3];
        alphaMaps[k] = { w: c.width, h: c.height, d: a };
      }
      scene = createMaoerRoofScene({ manifest, images, alphaMaps });
      host.appendChild(canvas);
      size();
      render();
      requestAnimationFrame(() => { if (!disposed && !failed && onReady) onReady(); });
      sync();
    } catch {
      fail();
    }
  }

  return {
    load,
    setActive(on) { active = !!on; sync(); },
    setVisible(on) { visible = !!on; sync(); },
    setLayout(l, d = 1) { layout = l; dpr = d; size(); if (scene && ctx && !raf) render(); },
    /** type：move / down；x,y 为画布坐标；kind：mouse / touch / pen */
    pointer(type, x, y) {
      if (!scene) return;
      if (type === "move") { scene.lookAt(x); return; }
      if (type === "down") scene.down(x, y);
    },
    /** 菜单联动：看向某个画布点（悬停首页按钮时传按钮中心），耳朵朝那边偏 */
    lookAt(x) { if (scene) scene.lookAt(x); },
    leave() { if (scene) scene.lookAt(null); },
    dispose() {
      disposed = true;
      cancelAnimationFrame(raf);
      raf = 0;
      scene = null;
      canvas.remove();
    },
  };
}
