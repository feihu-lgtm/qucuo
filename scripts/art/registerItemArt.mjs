// 把一张工单已切出的物品图登记进 src/domain/data/art/artManifest.js，并刷新待出清单与工单。
//   node scripts/art/registerItemArt.mjs <工单号> [<工单号> ...]
// 只登记 public/art/item/ 里真实存在的格；跳过、没切的格原样留在下一轮工单里。
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import path from "node:path";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const MANIFEST = path.join(root, "src/domain/data/art/artManifest.js");
const PENDING_TEST = path.join(root, "scripts/art/itemArtRequired.test.js");
const orders = JSON.parse(readFileSync(path.join(root, "scripts/art/itemArtWorkOrders.json"), "utf8"));
const { FORM_ART, ITEM_FALLBACK_ART, ITEM_NAME_ART } = await import(path.join(root, "src/domain/data/art/artManifest.js"));

const ids = process.argv.slice(2);
if (!ids.length) { console.error("用法：node scripts/art/registerItemArt.mjs <工单号> ..."); process.exit(1); }

const formArt = Object.fromEntries(Object.entries(FORM_ART).map(([k, v]) => [k, Object.fromEntries(Object.entries(v).map(([b, l]) => [b, [...l]]))]));
const fallback = { ...ITEM_FALLBACK_ART };
const named = [];
let added = 0;
for (const id of ids) {
  const sheet = orders.find((s) => s.id === id);
  if (!sheet) { console.error(`找不到工单 ${id}`); process.exit(1); }
  for (const cell of sheet.cells) {
    if (!existsSync(path.join(root, "public/art/item", `${cell.key}.webp`))) continue;
    if (cell.register === "FORM_ART") {
      const tiers = (formArt[cell.form] ||= {});
      const list = (tiers[cell.band] ||= []);
      if (!list.includes(cell.key)) { list.push(cell.key); added += 1; }
    } else if (cell.register === "ITEM_FALLBACK_ART") {
      if (fallback[cell.category] !== cell.key) { fallback[cell.category] = cell.key; added += 1; }
    } else if (!Object.hasOwn(ITEM_NAME_ART, cell.key) && !named.includes(cell.key)) {
      named.push(cell.key);
      added += 1;
    }
  }
}

const q = (s) => JSON.stringify(s);
const BANDS = ["凡", "精", "珍"];
const formBlock = Object.entries(formArt).map(([form, tiers]) => {
  const parts = BANDS.filter((b) => tiers[b]?.length).map((b) => `${b}: [${tiers[b].map(q).join(", ")}]`);
  return `  ${q(form)}: { ${parts.join(", ")} },`;
}).join("\n");
const fallbackBlock = Object.entries(fallback).map(([cat, file]) => `  ${cat}: ${q(file)},`).join("\n");

let src = readFileSync(MANIFEST, "utf8");
const replaceBlock = (text, head, body) => {
  const i = text.indexOf(head);
  const j = text.indexOf("});", i);
  return `${text.slice(0, i)}${head}${body ? `\n${body}\n` : ""}${text.slice(j)}`;
};
src = replaceBlock(src, "export const FORM_ART = Object.freeze({", formBlock);
src = replaceBlock(src, "export const ITEM_FALLBACK_ART = Object.freeze({", fallbackBlock);
if (named.length) {
  const head = "export const ITEM_NAME_ART = Object.freeze({";
  const i = src.indexOf(head);
  const j = src.indexOf("});", i);
  src = `${src.slice(0, j)}${named.map((n) => `  ${q(n)}: ${q(n)},`).join("\n")}\n${src.slice(j)}`;
}
writeFileSync(MANIFEST, src);

execFileSync("node", [path.join(root, "scripts/art/writeItemArtPending.mjs")], { stdio: "inherit" });
const pendingLen = Object.keys(JSON.parse(readFileSync(path.join(root, "scripts/art/itemArtPending.json"), "utf8"))).length;
const test = readFileSync(PENDING_TEST, "utf8").replace(/const PENDING_CAP = \d+;/, `const PENDING_CAP = ${pendingLen};`);
writeFileSync(PENDING_TEST, test);
execFileSync("node", [path.join(root, "scripts/art/buildItemArtWorkOrders.mjs")], { stdio: "inherit" });
console.log(`登记 ${added} 格；待出专图剩 ${pendingLen} 件`);
