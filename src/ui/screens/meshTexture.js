export function loadImage(src, signal) {
  return new Promise((resolve, reject) => {
    signal.throwIfAborted();
    const img = new Image();
    const abort = () => { img.src = ""; reject(signal.reason); };
    signal.addEventListener("abort", abort, { once: true });
    img.decoding = "async";
    img.onload = () => { signal.removeEventListener("abort", abort); resolve(img); };
    img.onerror = () => { signal.removeEventListener("abort", abort); reject(new Error(`image failed: ${src}`)); };
    img.src = src;
  });
}

// Rest coordinates are source pixels, not the displaced vertex positions. Keep a
// one-texel filtering gutter and exactly the same UVs for the closed-eye pass.
export function uploadMeshTexture(gl, mesh, image, blink) {
  const { rest, uv } = mesh;
  const w = image.naturalWidth, h = image.naturalHeight;
  const upload = (source) => ({ base: gl.texture(source), blink: blink && gl.texture(blink) });
  if (!w || !h) return upload(image);
  let left = w, top = h, right = 0, bottom = 0;
  for (let i = 0; i < rest.length; i += 2) {
    left = Math.min(left, rest[i]); right = Math.max(right, rest[i]);
    top = Math.min(top, rest[i + 1]); bottom = Math.max(bottom, rest[i + 1]);
  }
  const x = Math.max(0, Math.floor(left) - 1), y = Math.max(0, Math.floor(top) - 1);
  const width = Math.min(w, Math.ceil(right) + 1) - x, height = Math.min(h, Math.ceil(bottom) + 1) - y;
  if (width === w && height === h) return upload(image);
  const canvas = document.createElement("canvas");
  canvas.width = width; canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return upload(image);
  ctx.globalCompositeOperation = "copy";
  const crop = (src) => {
    ctx.drawImage(src, x, y, width, height, 0, 0, width, height);
    return gl.texture(canvas);
  };
  for (let i = 0; i < rest.length; i += 2) {
    uv[i] = (rest[i] - x) / width;
    uv[i + 1] = (rest[i + 1] - y) / height;
  }
  const result = { base: crop(image), blink: blink && crop(blink) };
  canvas.width = canvas.height = 0;
  return result;
}
