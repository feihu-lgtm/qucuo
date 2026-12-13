// 开场卷首的两张图：创角时就悄悄预取，捏完人点「踏入曲措乡」时多半已在缓存里，
// 卷首不必黑屏等图。预取只发一次；失败不报错，卷首自己会再等一次（期间显示元朵朵转圈圈）。
const BASE = (import.meta.env && import.meta.env.BASE_URL) || "/";
// 【必须走 BASE_URL】Pages 部在 /qucuo/ 子路径下，写死 "/intro-1.webp" 会 404（见 repoGuards）。
export const INTRO_IMAGES = Object.freeze([BASE + "intro-1.webp", BASE + "intro-2.webp"]);

let started = null;

/** 解码一张图：成功或失败都 resolve（失败给 false），不抛 */
export function decodeImage(src) {
  return new Promise((resolve) => {
    if (typeof Image === "undefined") { resolve(false); return; }
    const img = new Image();
    img.decoding = "async";
    img.onload = () => {
      if (typeof img.decode === "function") img.decode().then(() => resolve(true), () => resolve(true));
      else resolve(true);
    };
    img.onerror = () => resolve(false);
    img.src = src;
  });
}

/** 创角时调用：预取两张卷首图（幂等）。卷首界面分片由 CharacterCreate 自己预取，免得这里与卷首互相引用成环 */
export function preloadOpening() {
  if (started) return started;
  started = Promise.all(INTRO_IMAGES.map(decodeImage));
  return started;
}
