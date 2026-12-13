// 雨中朵朵舞台引擎：载入 public/start-rig-duoduo-rain/ 的贴图与 rig.json，建 WebGL2 舞台，
// 对外提供与余味引擎同形的接口（load / setActive / setVisible / setLayout / pointer / leave / lookAt / dispose）。
// 没有 WebGL2、资源出错、上下文丢失都走 onFail，由组件露出静态底图。
import { createStage } from "./duoduoRain/scene.js";

const RIG_DIR = "start-rig-duoduo-rain/";
const HOLD_MS = 2500; // 触屏点按后视线保持多久再缓回

function readAlpha(img) {
  const c = document.createElement("canvas");
  c.width = img.width; c.height = img.height;
  const x = c.getContext("2d", { willReadFrequently: true });
  x.drawImage(img, 0, 0);
  return x.getImageData(0, 0, img.width, img.height).data;
}

export function createDuoduoRainStageEngine({ host, base = "/", onReady, onFail } = {}) {
  if (!host || typeof document === "undefined") return null;
  const dir = `${base}${RIG_DIR}`;
  const canvas = document.createElement("canvas");
  canvas.setAttribute("aria-hidden", "true");
  let stage = null, manifest = null, canopy = null;
  let active = false, visible = true, layout = null, dpr = 1, disposed = false, failed = false, holdTimer = 0;
  const fail = () => { if (!disposed && !failed) { failed = true; if (stage) stage.stop(); if (onFail) onFail(); } };
  const sync = () => { if (!stage) return; if (active && visible) stage.start(); else stage.stop(); };
  canvas.addEventListener("webglcontextlost", (e) => { e.preventDefault(); fail(); });

  async function load() {
    try {
      const res = await fetch(`${dir}rig.json`);
      if (!res.ok) throw new Error(`rig.json ${res.status}`);
      manifest = await res.json();
      const images = {};
      await Promise.all(manifest.layers.map(async (l) => {
        const im = new Image();
        im.decoding = "async";
        im.src = `${dir}${l.file}`;
        await im.decode();
        images[l.key] = im;
      }));
      if (disposed) return;
      host.appendChild(canvas);
      stage = createStage({ canvas, manifest, images, alphaCanvas: readAlpha });
      if (!stage) { canvas.remove(); fail(); return; }
      const box = manifest.layers.find((l) => l.key === "L02_U1_canopy").box;
      const img = images.L02_U1_canopy;
      canopy = { box, img, a: readAlpha(img) };
      if (layout) stage.setLayout(layout, dpr);
      stage.render(0);
      requestAnimationFrame(() => { if (!disposed && !failed && onReady) onReady(); });
      sync();
    } catch {
      fail();
    }
  }

  const onCanopy = (x, y) => {
    if (!canopy) return false;
    const { box, img, a } = canopy, k = img.width / (box[2] - box[0]);
    const px = Math.floor((x - box[0]) * k), py = Math.floor((y - box[1]) * k);
    if (px < 0 || py < 0 || px >= img.width || py >= img.height) return false;
    return a[4 * (py * img.width + px) + 3] > 128;
  };
  const inEllipse = (x, y, e) => ((x - e.c[0]) / e.r[0]) ** 2 + ((y - e.c[1]) / e.r[1]) ** 2 < 1;
  const look = (x, y) => { if (stage) { stage.rig.look((x - 1040) / 700, (y - 620) / 450, true); stage.rig.parallax((x - 1360) / 1360, (y - 765) / 765); } };

  return {
    load,
    setActive(v) { active = !!v; sync(); },
    setVisible(v) { visible = !!v; sync(); },
    setLayout(l, d = 1) { layout = l; dpr = d; if (stage && l) stage.setLayout(l, d); },
    /** type：move / down；x,y 为画布坐标；kind：mouse / touch / pen */
    pointer(type, x, y, kind = "mouse") {
      if (!stage) return;
      if (type === "move") { look(x, y); return; }
      if (type !== "down") return;
      if (kind !== "mouse") {
        look(x, y);
        clearTimeout(holdTimer);
        holdTimer = setTimeout(() => { if (stage) stage.rig.leave(); }, HOLD_MS);
      }
      const A = manifest.anchors;
      if (inEllipse(x, y, A.faceHit)) stage.rig.tapFace();
      else if (A.chestHit && inEllipse(x, y, A.chestHit)) stage.rig.tapChest();
      else if (onCanopy(x, y)) stage.rig.shakeUmbrella();
      else stage.rig.tapBody();
    },
    /** 菜单联动：看向某个画布点（悬停首页按钮时传按钮中心） */
    lookAt(x, y) { look(x, y); },
    leave() { if (stage) stage.rig.leave(); },
    dispose() {
      disposed = true;
      clearTimeout(holdTimer);
      if (stage) stage.dispose();
      stage = null;
      canvas.remove();
    },
  };
}
