// 第六档流光的四个数（仿西蜀豆花庄的分层流光：静止渐变字 + 辉光呼吸 + 扫光带，只动位移、缩放、透明度）。
// 生成那件东西时由 AI 定这四个数，存在物品、菜或人物身上（字段 glow）；AI 没给或越界时按名字散列出一组固定的数兜底，
// 所以同一件东西每次打开都一样，两件第六档的东西各不相同。纯函数，各层可读。
//   h 主色相 0–48（朱红到金黄，保住第六档偏红金的印象）
//   o 副色相相对主色相的偏移 -20–40
//   d 方向：h 横扫 / v 纵落 / r 放射
//   t 周期秒数 2.5–6（呼吸与扫光共用）
export const GLOW_RANGE = Object.freeze({ h: [0, 48], o: [-20, 40], t: [2.5, 6] });
export const GLOW_DIRS = Object.freeze(["h", "v", "r"]);
const DIR_WORDS = Object.freeze({ 横: "h", 横扫: "h", 纵: "v", 纵落: "v", 放射: "r", 射: "r", h: "h", v: "v", r: "r" });

const inRange = (n, [lo, hi]) => Number.isFinite(n) && n >= lo && n <= hi;

/** 校验 AI 给的四个数；任一项缺失或越界返回 null（交给散列兜底，不半截采用） */
export function normalizeGlow(raw) {
  if (!raw || typeof raw !== "object") return null;
  const h = Number(raw.h);
  const o = Number(raw.o);
  const t = Number(raw.t);
  const d = DIR_WORDS[String(raw.d ?? "").trim()];
  if (!inRange(h, GLOW_RANGE.h) || !inRange(o, GLOW_RANGE.o) || !inRange(t, GLOW_RANGE.t) || !d) return null;
  return Object.freeze({ h: Math.round(h), o: Math.round(o), d, t: Math.round(t * 10) / 10 });
}

function hash32(text) {
  let x = 0x811c9dc5;
  for (const ch of String(text || "")) { x ^= ch.codePointAt(0); x = Math.imul(x, 0x01000193) >>> 0; }
  return x >>> 0;
}

/** 按名字散列出一组固定的数（同名恒同，不吃 Math.random） */
export function glowFromSeed(seed) {
  const x = hash32(seed);
  const pick = (shift, lo, hi) => lo + ((x >>> shift) % (hi - lo + 1));
  return Object.freeze({
    h: pick(0, 0, 48),
    o: pick(6, -20, 40),
    d: GLOW_DIRS[(x >>> 12) % 3],
    t: pick(16, 25, 60) / 10,
  });
}

/** 一件东西的流光：先认身上 AI 定的 glow，不合规就按名字兜底 */
export function glowOf(entity, seed = entity?.name) {
  return normalizeGlow(entity?.glow) || glowFromSeed(seed);
}

/** 解析说书人交回的 ⟦流光：主色相,副偏移,方向,周期⟧；格式不对返回 null */
const GLOW_MARK_RE = /⟦流光[:：]\s*([-\d.]+)\s*[,，]\s*([-\d.]+)\s*[,，]\s*([^,，⟧\s]+)\s*[,，]\s*([\d.]+)\s*⟧/;
export function parseGlowMark(text) {
  const m = String(text || "").match(GLOW_MARK_RE);
  if (!m) return null;
  return normalizeGlow({ h: m[1], o: m[2], d: m[3], t: m[4] });
}
export const GLOW_MARK_STRIP_RE = /⟦流光[:：][^⟧]*⟧/g;
