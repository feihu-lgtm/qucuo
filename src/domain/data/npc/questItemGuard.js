// 任务物守卫纯函数（三批常驻对齐共用）：扫 src/content/quest/** 递归收集物品名——
// name:"x" 字段写法 ∪ c("x") 助手写法 ∪ 「x」正文引用；shopCatalog*/item/**/marketFair
// 在售通货豁免。判定 stealables 条目是否任务专属物（玩家可偷/讨绕过任务，红线）。
import fs from "node:fs";
import path from "node:path";

function walkJsFiles(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, entry.name);
    if (entry.isDirectory()) walkJsFiles(p, out);
    else if (entry.name.endsWith(".js") && !entry.name.endsWith(".test.js")) out.push(p);
  }
  return out;
}

/** 任务物名全集：quest/** 递归，name:"x" ∪ c("x") ∪ 「x」 */
export function collectQuestItemNames(questDir = path.join(process.cwd(), "src/content/quest")) {
  const names = new Set();
  for (const file of walkJsFiles(questDir)) {
    const src = fs.readFileSync(file, "utf8");
    for (const m of src.matchAll(/name:\s*["']([^"']+)["']/g)) names.add(m[1]);
    for (const m of src.matchAll(/\bc\(\s*["']([^"']+)["']\s*\)/g)) names.add(m[1]);
    for (const m of src.matchAll(/「([^」\n]{1,20})」/g)) names.add(m[1]);
  }
  return names;
}

/** 在售通货名集：shopCatalog* / item/** / marketFair 里出现的物品名 */
export function collectShopItemNames(root = path.join(process.cwd(), "src")) {
  const names = new Set();
  const scan = (dir) => {
    if (!fs.existsSync(dir)) return;
    for (const file of walkJsFiles(dir)) {
      const base = path.basename(file);
      const inScope = /shopCatalog/.test(base) || /marketFair/.test(base) || file.includes(`${path.sep}item${path.sep}`);
      if (!inScope) continue;
      const src = fs.readFileSync(file, "utf8");
      for (const m of src.matchAll(/name:\s*["']([^"']+)["']/g)) names.add(m[1]);
    }
  };
  scan(path.join(root, "content"));
  scan(path.join(root, "domain"));
  return names;
}

/**
 * 判定物品名是否任务专属（在任务物集且不在售）。
 * @param {string} itemName
 * @param {{questItems?: Set<string>, shopItems?: Set<string>}} caches 可复用集合，免重复扫盘
 */
export function isQuestExclusiveItem(itemName, caches = {}) {
  const questItems = caches.questItems || collectQuestItemNames();
  const shopItems = caches.shopItems || collectShopItemNames();
  return questItems.has(itemName) && !shopItems.has(itemName);
}
