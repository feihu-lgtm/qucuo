// 物品形制标注：生成 src/domain/data/items/itemFormAssign.json（物品名 → form）。
// 来源：catalog 全部条目、OC 冒险者的 stealables（不在 catalog）、NPC 随身旧匿名池。
// 先用名字规则（itemForms.js 的同一套表，再跨大类补查）粗分，再由 itemFormOverrides.json
// 逐条覆盖——覆盖表是模型与人工审过的结论，优先级最高。规则分不出、覆盖表也没有的，
// 脚本报错退出，不许落空：新物品入 catalog 时请在覆盖表补一行。
//   node scripts/art/labelItemForms.mjs          重写 itemFormAssign.json
//   node scripts/art/labelItemForms.mjs --check  只校验，结果与现有文件不一致即退出码 1
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { CATALOG } from "../../src/domain/data/items/catalog.js";
import { ADVENTURER_POOL } from "../../src/domain/data/adventurers/adventurers.js";
import { ADVENTURER_POOL_IP, FIXED_OC_REGISTRY } from "../../src/domain/data/adventurers/adventurersIP.js";
import { FORM_BY_ID, guessFormFromName } from "../../src/domain/data/items/itemForms.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.resolve(here, "../../src/domain/data/items/itemFormAssign.json");
const OVERRIDES = JSON.parse(readFileSync(path.resolve(here, "itemFormOverrides.json"), "utf8"));

// 旧匿名池（npcCarry.js CARRIED_ITEM_POOL）只 18 个名字，直接写在覆盖表里。
const INGREDIENT_RULES = [
  [/毒|蝎|蛇|蜈|蟾/, "ingredient.venom_oddity"],
  [/盐/, "ingredient.mystic_salt"],
  [/酒曲|麦曲|大曲|藏曲|^曲|麦芽|甜酒曲|醪糟|酒/, "ingredient.aged_brew"],
  [/酥油|牛奶|奶|乳扇|乳饼|乳|酪/, "ingredient.highland_butter"],
  [/酱|醋|豉|豆瓣|腐乳|卤腐|油$|菜籽油|葱油|蜂蜜|红糖|糖|芽菜|蘸水|泡海椒|花酱/, "ingredient.condiment"],
  [/花椒|辣椒|二荆条|孜然|香茅|藏红花|八角|桂皮|草果|豆蔻|木姜子|陈皮|胡椒|香料/, "ingredient.exotic_spice"],
  [/菌|菇|蘑|松茸|松露|见手青|鸡枞|干巴/, "ingredient.cliff_mushroom"],
  [/鱼|虾|蟹|海参|鳝|团鱼|海苔/, "ingredient.ice_fish"],
  [/鸡|鸭|鹅|禽|雉|蛋/, "ingredient.wild_fowl"],
  [/肉|腿|腱|蹄|五花|排骨|牦牛|羊|猪|兔|鹿|肝|腊|火腿/, "ingredient.wild_beast"],
  [/果|桃|梅|枣|莓|木瓜|梨|杏|柿|核桃|莲子|花瓣|雪莲/, "ingredient.mystic_fruit"],
  [/青稞|米$|大米|糯米|麦|面|粉$|豆$|绿豆|苞谷|玉米|荞|饵块|饵丝|米线|籽|土豆/, "ingredient.grain"],
  [/菜|笋|蕨|韭|葱|蒜|姜|山药|豆腐|芽|萝卜|瓜|天麻|草/, "ingredient.wild_greens"],
];

const CROSS = ["weapon", "armor", "accessory", "misc", "food"];
const hasTag = (it, ...ts) => (it.tags || []).some((t) => ts.includes(t));
function artCatOf(it) {
  if (/配方|秘方|食谱/.test(it.name)) return "recipe";
  if (hasTag(it, "食材", "调料", "调味品")) return "ingredient";
  if (it.category === "food" || (it.category === "misc" && hasTag(it, "菜肴", "菜", "食品"))) return "food";
  if (it.category === "sundry") return "misc";
  return it.category;
}
function ruleForm(it) {
  const cat = artCatOf(it);
  if (cat === "recipe") return "recipe";
  if (cat === "ingredient") {
    for (const [re, f] of INGREDIENT_RULES) if (re.test(it.name)) return f;
    return null;
  }
  const own = guessFormFromName(it.name, cat);
  if (own) return own;
  if (cat === "food") return guessFormFromName(it.name, "misc");
  for (const c of CROSS) if (c !== cat) {
    const f = guessFormFromName(it.name, c);
    if (f && f !== "recipe") return f;
  }
  return null;
}

// OC stealables 的游戏内大类与 npcCarry.js ocEquipCat 同一张表（只用来挑规则表）。
const EQUIP_CAT = [
  [/裙|甲|袍|衣|装|裤|靴|帽|冠|披风|衫|蓑/, "armor"],
  [/珮|佩|坠|簪|镯|环|戒|珠|钗|钿|链|坠|缨|络|串/, "accessory"],
  [/刀|剑|鞭|爪|钩|匕|刃|杖|弓|锤|锏|枪|矛|戟|槊|棍|叉|斧|钺|判官笔|判官|飞针|袖箭|弩|暗器|铁扇/, "weapon"],
];
const ocEquipCat = (n) => (/弓弦/.test(n) ? "accessory" : (EQUIP_CAT.find(([re]) => re.test(n))?.[1] || "accessory"));

const items = new Map();
const add = (it) => { if (it?.name && !items.has(it.name)) items.set(it.name, it); };
for (const it of CATALOG) add(it);
for (const oc of [...ADVENTURER_POOL, ...ADVENTURER_POOL_IP, ...FIXED_OC_REGISTRY]) {
  for (const e of oc.stealables?.equipment || []) add({ ...e, category: ocEquipCat(e.name) });
  for (const d of oc.stealables?.sundries || []) add({ ...d, category: "misc" });
}
for (const name of Object.keys(OVERRIDES)) add({ name, category: "misc" });

const out = {};
const missing = [];
const bad = [];
for (const [name, it] of [...items].sort(([a], [b]) => a.localeCompare(b, "zh"))) {
  const form = Object.hasOwn(OVERRIDES, name) ? OVERRIDES[name] : ruleForm(it);
  if (!form) { missing.push(`${name}（${it.category}）${String(it.desc || "").slice(0, 30)}`); continue; }
  if (!FORM_BY_ID[form]) { bad.push(`${name} → ${form}`); continue; }
  out[name] = form;
}
if (bad.length) { console.error(`覆盖表里有不存在的形制：\n${bad.join("\n")}`); process.exit(1); }
if (missing.length) {
  console.error(`有 ${missing.length} 件分不出形制，请在 scripts/art/itemFormOverrides.json 补上：\n${missing.join("\n")}`);
  process.exit(1);
}
const text = `${JSON.stringify(out, null, 1)}\n`;
if (process.argv.includes("--check")) {
  const now = readFileSync(OUT, "utf8");
  if (now !== text) { console.error("itemFormAssign.json 与标注结果不一致，请重跑 node scripts/art/labelItemForms.mjs"); process.exit(1); }
  console.log(`itemFormAssign.json 一致，共 ${Object.keys(out).length} 件`);
} else {
  writeFileSync(OUT, text);
  console.log(`已写入 ${Object.keys(out).length} 件`);
}
