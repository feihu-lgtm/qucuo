// 任务物守卫（三批常驻对齐共用，仅测试用——import node:fs，故放 src/tests/ 免进运行时打包）。
// 判定口径（调度定）：
//   任务相关 = CATALOG_INDEX 中的物品名，且满足任一——
//     ①在 src/content/quest/** 源文本中任意形式出现（子串命中，名字≥2字）
//     ②在 src/content/district/** 中作为 itemName 出现
//     ③物品 tags 含「任务」「信物」「印信」
//     ④unsellable: true
//   豁免 = 真实在售：src/domain/data/shops/shopCatalog*.js 与 marketFair.js 中出现的名字。
//     item/** 不得作为豁免来源（全物品名录，任务物本身就定义在那）。
//     在售豁免优先于 tag 判定——青稞酒 tags 带「信物」但确为在售通货（调度正例）。
import fs from "node:fs";
import process from "node:process";
import path from "node:path";
import { CATALOG_INDEX } from "../domain/data/items/catalog.js";

function walkJsFiles(dir, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, entry.name);
    if (entry.isDirectory()) walkJsFiles(p, out);
    else if (entry.name.endsWith(".js") && !entry.name.endsWith(".test.js")) out.push(p);
  }
  return out;
}

const TASK_TAGS = ["任务", "信物", "印信"];

function hasTaskTag(name) {
  const entry = CATALOG_INDEX[name];
  const tags = entry?.tags || [];
  return tags.some((t) => TASK_TAGS.some((k) => String(t).includes(k)));
}

/** 真实在售物品名集：shopCatalog* + marketFair（且不带任务/信物/印信 tags） */
export function collectShopItemNames(root = path.join(process.cwd(), "src")) {
  const names = new Set();
  const scanFile = (file) => {
    if (!fs.existsSync(file)) return;
    const src = fs.readFileSync(file, "utf8");
    // 条目级扫描：带 minRep 声望门坎的势力货不算「在售通货」（土司府云雷铜牌正例），豁免仅限平民货架
    for (const m of src.matchAll(/\{[^{}]*?name:\s*["']([^"']+)["'][^{}]*?\}/g)) {
      if (!/minRep/.test(m[0])) names.add(m[1]);
    }
    for (const m of src.matchAll(/\bc\(\s*["']([^"']+)["']\s*\)/g)) names.add(m[1]);
  };
  const shopsDir = path.join(root, "domain/data/shops");
  if (fs.existsSync(shopsDir)) {
    for (const f of fs.readdirSync(shopsDir)) {
      if (/shopCatalog.*\.js$/.test(f) && !f.endsWith(".test.js")) scanFile(path.join(shopsDir, f));
    }
  }
  scanFile(path.join(root, "plugins/dungeon/data/marketFair.js"));
  scanFile(path.join(root, "content/dungeon/marketFair.js"));
  return names;
}

let _questText = null;
function questText() {
  if (_questText != null) return _questText;
  const dir = path.join(process.cwd(), "src/content/quest");
  _questText = walkJsFiles(dir).map((f) => fs.readFileSync(f, "utf8")).join("\n");
  return _questText;
}

let _districtItemNames = null;
function districtItemNames() {
  if (_districtItemNames) return _districtItemNames;
  const dir = path.join(process.cwd(), "src/content/district");
  const names = new Set();
  for (const f of walkJsFiles(dir)) {
    const src = fs.readFileSync(f, "utf8");
    for (const m of src.matchAll(/itemName:\s*["']([^"']+)["']/g)) names.add(m[1]);
  }
  _districtItemNames = names;
  return names;
}

/**
 * 判定物品是否任务专属（出现在任务链且非真实在售）。
 * @param {string} itemName
 * @param {{shopItems?: Set<string>}} caches
 */
export function isQuestExclusiveItem(itemName, caches = {}) {
  if (!itemName || itemName.length < 2) return false;
  if (!CATALOG_INDEX[itemName]) return false; // 非名录物品不在此守卫范围
  const shopItems = caches.shopItems || collectShopItemNames();
  if (shopItems.has(itemName)) return false; // 真实在售豁免
  if (hasTaskTag(itemName)) return true;
  const entry = CATALOG_INDEX[itemName];
  if (entry?.unsellable === true) return true;
  if (questText().includes(itemName)) return true;
  if (districtItemNames().has(itemName)) return true;
  return false;
}
