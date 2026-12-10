// 专属浪漫 CG 的剧本与提示词（src/copy/cg/）：与 ../loadCopy.js 同构——vite 下走 import.meta.glob 编译期内联，
// 纯 node（测试、门禁脚本）走 fs。方案 A 典藏剧本按设计稿第五节豁免为固定演出，只许放在这个目录。
const isNode = typeof globalThis.process?.versions?.node === "string";
const viteFiles = isNode
  ? null
  : import.meta.glob("./*.txt", { eager: true, query: "?raw", import: "default" });

/** 读一段 CG 文案；没有这个文件时返回 null（调用方据此判断这个 cgId 有没有剧本） */
export function loadCgCopy(name) {
  if (!isNode) return viteFiles[`./${name}`] ?? null;
  const fs = globalThis.process?.getBuiltinModule?.("node:fs");
  if (!fs) return null;
  const url = new URL(`./${name}`, import.meta.url);
  // 一律按路径字符串读：jsdom 测试里全局 URL 是 jsdom 的实现，fs 不认它的对象；非 file: 地址按仓库根目录拼回
  const path = decodeURIComponent(url.pathname);
  const target = url.protocol === "file:" ? path : `${globalThis.process.cwd()}${path}`;
  try { return fs.readFileSync(target, "utf8"); } catch { return null; }
}
