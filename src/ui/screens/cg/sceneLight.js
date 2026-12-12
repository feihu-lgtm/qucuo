// Locate the strongest off-centre light on each side once at decode time.
// Only the halo moves; the original illustration stays in the compositor.
export function sceneLight({ currentTarget: image }) {
  if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
  const frame = image.parentElement;
  const probe = document.createElement("canvas");
  probe.width = 32;
  probe.height = 16;
  const ctx = probe.getContext("2d");
  if (!ctx) return;
  ctx.drawImage(image, 0, 0, 32, 16);
  const pixels = ctx.getImageData(0, 0, 32, 16).data;
  for (const side of [0, 1]) {
    let peak = 0, index = 0;
    for (let y = 0; y < 16; y++) {
      for (let x = 0; x < 10; x++) {
        const i = (32 * y + x + side * 22) * 4;
        const light = pixels[i] + pixels[i + 1] * 2 + pixels[i + 2];
        if (light > peak) { peak = light; index = i; }
      }
    }
    const x = (index / 4 % 32 + 0.5) / 32, y = (Math.floor(index / 128) + 0.5) / 16;
    frame.style.setProperty(`--light-${side}`, `${100 * x}% ${100 * y}%`);
    frame.style.setProperty(`--tone-${side}`, `rgb(${pixels[index]} ${pixels[index + 1]} ${pixels[index + 2]} / 0.16)`);
  }
}
