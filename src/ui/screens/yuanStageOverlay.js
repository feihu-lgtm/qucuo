// 首页元朵朵花池：WebGL 之上的 2D Overlay。画三样东西，全部按同一焦点锁定布局换算到屏幕：
//   1. 点击涟漪的淡高光环（水底折射在 WebGL 水池着色器里，这里只补一圈克制的反光）；
//   2. FlowerField 的 84 朵独立浮花 / 贴身花瓣（每朵一张只含自身连通域的小图，彼此不重影）；
//   3. PetalRain 前景落花（翻到背面换暗背色，近镜头的虚化，入水后下沉变暗）。
// 不画任何调试信息。
const TAU = Math.PI * 2;

/** 每片落花预生成暗背色版本（翻面与下沉时用） */
export function preparePetals(images) {
  return images.map((img) => {
    const w = img.naturalWidth || img.width, h = img.naturalHeight || img.height;
    const dark = document.createElement("canvas");
    dark.width = w; dark.height = h;
    const ctx = dark.getContext("2d");
    ctx.drawImage(img, 0, 0);
    ctx.globalCompositeOperation = "source-atop";
    ctx.fillStyle = "rgba(48, 14, 26, 0.5)";
    ctx.fillRect(0, 0, w, h);
    return { img, dark, w, h };
  });
}

export function createOverlay(canvas) {
  const ctx = canvas && canvas.getContext ? canvas.getContext("2d") : null;
  if (!ctx) return null;
  const canFilter = "filter" in ctx;

  function resize(w, h) {
    const cw = Math.max(1, Math.round(w)), ch = Math.max(1, Math.round(h));
    if (canvas.width !== cw) canvas.width = cw;
    if (canvas.height !== ch) canvas.height = ch;
  }

  /** f: { layout, dpr, rings, flowers, art, petals, petalArt } */
  function draw(f) {
    const L = f.layout, d = f.dpr, k = d * L.s;
    const X = (x) => d * (L.s * x + L.ox), Y = (y) => d * (L.s * y + L.oy);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // 1. 涟漪反光环：两道同心细环，随扩散变淡
    ctx.lineWidth = Math.max(1, 1.1 * d);
    for (const r of f.rings || []) {
      const life = Math.max(0, 1 - r.age / r.life);
      if (life <= 0) continue;
      const rad = r.speed * r.age;
      for (const [m, a] of [[1, 0.16], [0.72, 0.09]]) {
        if (rad * m < 2) continue;
        ctx.strokeStyle = `rgba(255, 236, 214, ${(a * life * life).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(X(r.x), Y(r.y), rad * m * k, 0, TAU);
        ctx.stroke();
      }
    }

    // 2. 浮花：每朵绕自己的质心旋转缩放
    const art = f.art || [];
    (f.flowers || []).forEach((it, i) => {
      const a = art[i];
      if (!a) return;
      const c = Math.cos(it.rot) * it.scale * k, s = Math.sin(it.rot) * it.scale * k;
      ctx.setTransform(c, s, -s, c, X(it.x), Y(it.y));
      ctx.drawImage(a.canvas, -a.ox, -a.oy);
    });

    // 3. 落花：高处在上；sx 里带着翻转（侧立时变窄），背面换暗背色
    const pa = f.petalArt || [];
    for (const p of f.petals || []) {
      const t = pa[p.tex];
      if (!t || p.alpha <= 0.002) continue;
      const c = Math.cos(p.rot) * k, s = Math.sin(p.rot) * k;
      ctx.setTransform(c * p.sx, s * p.sx, -s * p.sy, c * p.sy, X(p.x), Y(p.y));
      ctx.globalAlpha = Math.min(1, p.alpha);
      const blur = canFilter && p.blur > 0.3 ? p.blur * k : 0;
      if (blur) ctx.filter = `blur(${blur.toFixed(1)}px)`;
      ctx.drawImage(p.back || p.dark > 0.05 ? t.dark : t.img, -t.w / 2, -t.h / 2);
      if (blur) ctx.filter = "none";
    }
    ctx.globalAlpha = 1;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
  }

  function clear() {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
  }

  return { resize, draw, clear };
}
