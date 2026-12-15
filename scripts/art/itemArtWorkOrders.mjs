// 物品图出图工单的单一数据源：形制图（L1）与专图（L0）的 4×6（24 宫格）排版和每格英文提示词。
// docs/美术_物品图工单与提示词.md 与 scripts/art/itemArtWorkOrders.json 由
// scripts/art/buildItemArtWorkOrders.mjs 从这里生成；改提示词只改这里，再跑一次生成脚本。
// 出图、切图、登记的流程见生成出来的文档第一节。
import { createHash } from "node:crypto";
import { CATALOG } from "../../src/domain/data/items/catalog.js";
import { ADVENTURER_POOL } from "../../src/domain/data/adventurers/adventurers.js";
import { ADVENTURER_POOL_IP, FIXED_OC_REGISTRY } from "../../src/domain/data/adventurers/adventurersIP.js";
import { FORM_BY_ID, ITEM_FORMS, itemFormOf, tierBandOf } from "../../src/domain/data/items/itemForms.js";
import { FORM_ART, ITEM_FALLBACK_ART } from "../../src/domain/data/art/artManifest.js";
import PENDING from "./itemArtPending.json" with { type: "json" };

// 与 docs/美术_天烹录锅具坐骑与食酒补图提示词.md 同一套物品画风锚与版式，保证新旧物品图一个味道。
export const ITEM_STYLE_ANCHOR = `[STYLE ANCHOR · QUCUO INK-NIGHT v1]
Art for a quiet Chinese wuxia text adventure set in the Sichuan–Tibetan highlands.
Medium: hand-painted Chinese ink wash blended with dark mineral gouache on rough dark paper; strictly matte finish, dry matte mineral pigment, zero gloss, zero wet shine, zero specular highlights, visible dry-brush textures, soft edges, never glossy, never 3D, never photorealistic. Every vessel, metal, jade and cooked dish stays dry-painted and strictly matte with zero shiny reflection or oily sheen.
Palette: near-black ink (#0c0b09), charcoal (#1c1a16), weathered parchment (#d6ceb8), aged brass (#c9a96e), warm highlight (#d99b52), muted cinnabar red (#b23a32) and subtle jade green.
Always: no text, no letters, no calligraphy, no seal stamps, no watermark, no border.`;
export const ITEM_SHEET_FORMAT = "[FORMAT] One landscape sheet in strict 3:2 aspect ratio, strictly divided into a 4x6 grid (4 rows by 6 columns) of 24 equal square cells separated only by thin #0c0b09 gutters (Row 1: Cells 1-6, Row 2: Cells 7-12, Row 3: Cells 13-18, Row 4: Cells 19-24). Each cell is a single wuxia object shown as a still life from the front, centered, filling about 60% of the cell, lit by soft matte light from the upper left. Every cell's background is flat near-black #0c0b09 and the object's edges fade into it. Strictly no drawn grid lines, no cell borders, no cell numbers, and no text anywhere.";
export const ITEM_SHEET_AVOID = "[AVOID] no hands or people, no text, no readable characters, no numbers, no seal stamps, no glowing magic effects, no frames or border lines around cells, no grid lines, no shadows cast onto a floor, no gloss, no wet shine, no specular highlights, no shiny metal, glazed sheen, or oily highlights on vessels, jade, or dishes.";
export const ITEM_REFERENCE_LINE = "Match the painting style of the attached reference image exactly.";
const CHINESE_NOTE_LINE = "Each cell names one object in Chinese and adds a Chinese note about it. Paint only what can be seen in the note — shape, material, size, wear, small marks — and ignore any story or feeling in it.";

// 品阶档的做工语汇（设计稿 美术规范 一节）
export const BAND_EN = {
  凡: "plain everyday make — common materials, simple fittings, tool marks and honest wear",
  精: "fine workmanship — well-forged metal or well-cured leather, neat fittings with simple chased patterns, a soft patina from careful use",
  珍: "precious make — inlays of gold, silver, jade or turquoise where they suit the object, delicate engraving, rare materials, yet clearly carried and used",
};
export const BAND_SLUG = { 凡: "fan", 精: "jing", 珍: "zhen" };
// 食物不分品阶，三个变体按地域器皿区分
export const FOOD_VARIANT_EN = [
  "Tibetan highland style, served in a carved wooden bowl or a hammered copper pot",
  "Sichuan–Yunnan style, served in coarse glazed clay ware, a bamboo steamer or on a banana leaf",
  "Han Chinese style, served on a fine white porcelain plate or in a red lacquer food box",
];

// 每个形制的英文主体；数组里的第二、三项是同档第二个变体的轮廓差别（大类 6 张才用）。
export const FORM_EN = {
  "weapon.sword": ["a straight double-edged Chinese jian sword lying diagonally, scabbard beside it", "a slimmer jian with a ring pommel and a long silk tassel"],
  "weapon.saber": ["a single-edged Chinese dao saber, gently curved, with a round guard", "a broad-backed dao with a ring at the pommel and a cloth-wrapped grip"],
  "weapon.soft_whip": ["a coiled braided leather whip with a short wooden handle", "a coiled rope-dart: a long cord ending in a small iron weight"],
  "weapon.heavy_saber": ["a heavy long-handled two-handed saber with a wide chopping blade"],
  "weapon.curved_saber": ["a strongly curved short saber in a Tibetan-style sheath with metal bands"],
  "weapon.dagger": ["a short dagger with a narrow blade and a wrapped grip, beside its sheath"],
  "weapon.emei_pick": ["a pair of Emei piercers: short double-pointed steel rods with a finger ring in the middle"],
  "weapon.spear": ["a long spear with a leaf-shaped head and a red horsehair tassel below it, shown diagonally"],
  "weapon.lance": ["a long heavy lance with a narrow spike head and a reinforced socket, shown diagonally"],
  "weapon.fork": ["a long-handled hunting trident fork with three prongs, shown diagonally"],
  "weapon.axe": ["a broad-bladed axe on a short wooden haft"],
  "weapon.hammer": ["a war hammer with a square iron head on a wrapped wooden haft"],
  "weapon.vajra": ["a Tibetan vajra-headed ritual pestle, held upright, ribbed prongs at both ends"],
  "weapon.cudgel": ["a plain straight fighting staff, bound with metal rings at both ends, shown diagonally"],
  "weapon.monk_staff": ["a monk's tin staff with a ringed finial at the top, shown diagonally"],
  "weapon.needle": ["an open flat needle case showing rows of fine throwing needles"],
  "weapon.sleeve_arrow": ["a slim bamboo sleeve tube for spring-fired darts beside two short darts"],
  "weapon.bow": ["a strung recurve horn bow with a quiver of arrows beside it"],
  "weapon.crossbow": ["a hand crossbow with a wooden stock and a bronze trigger box"],
  "weapon.fan": ["a half-open folding fan with iron ribs"],
  "weapon.brush_ruler": ["a heavy iron writing brush and an iron ruler laid side by side, the kind used as fighting tools"],
  "weapon.lute": ["a pipa lute laid at an angle with its strings and tuning pegs"],
  "weapon.halberd": ["a Chinese ji halberd: a spear head with a crescent side blade on a long shaft, shown diagonally"],
  "weapon.mace": ["a segmented iron rod mace (jian bian) with a square cross-section and a short grip"],
  "weapon.knuckle": ["a pair of fighting gauntlets with iron knuckle plates"],
  "weapon.claw": ["an iron climbing claw on a coiled chain, three hooked fingers"],
  "weapon.dart": ["a small cloth laid open with a few throwing darts and star-shaped throwing irons"],
  "weapon.umbrella": ["a closed oil-paper umbrella with a reinforced iron tip, laid diagonally"],
  "weapon.wheel": ["a flat round throwing wheel with a sharpened rim and a central grip bar"],
  "weapon.firearm": ["an old matchlock hand cannon with a brass barrel and a wooden stock"],
  "weapon.cookware": ["a heavy kitchen cleaver and an iron ladle that clearly double as weapons"],
  "weapon.farm_tool": ["a short herb hoe and a pick with worn wooden handles"],
  "armor.soft_armor": ["a fitted padded vest of small sewn-in plates, folded on display", "a layered silk brocade under-robe folded neatly, faint woven pattern"],
  "armor.jacket": ["a short martial jacket with frog buttons and tied cuffs, folded", "a belted riding jacket with narrow sleeves, folded"],
  "armor.long_robe": ["a long scholar's robe with wide sleeves, folded with the collar on top", "a long travelling coat with a high collar, folded"],
  "armor.fur": ["a sleeveless fur-lined vest, fur showing at the collar and hem"],
  "armor.bracer": ["a pair of leather bracers with buckles, standing side by side"],
  "armor.monk_robe": ["a folded monk's patchwork robe and kasaya"],
  "armor.dress": ["a woman's padded jacket and pleated skirt, folded together"],
  "armor.tibetan_robe": ["a heavy Tibetan chuba robe with a broad trimmed hem, folded"],
  "armor.heavy_armor": ["a lamellar armor coat on a simple stand, rows of laced plates"],
  "armor.taoist_robe": ["a folded Taoist robe with a wide collar band and cloud hems"],
  "armor.leather_armor": ["a leather cuirass vest with riveted panels and side straps"],
  "armor.apron": ["a heavy work apron with pockets, hanging flat"],
  "armor.chest_mirror": ["a round polished metal chest mirror plate with leather straps"],
  "armor.cloak": ["a hooded travelling cloak, folded, hood on top"],
  "armor.headwear": ["a hat and a wrapped headcloth set side by side"],
  "armor.mail": ["a short shirt of riveted chain mail, folded"],
  "armor.boots": ["a pair of tall riding boots standing side by side"],
  "armor.greaves": ["a pair of shin guards with cloth leg wraps"],
  "accessory.charm": ["a protective charm: a knotted cord with a small pendant tablet and tassel", "a cloth amulet pouch on a braided cord"],
  "accessory.jade": ["a carved jade pendant on a silk cord with a tassel", "a round pierced disc pendant (bi) on a braided cord"],
  "accessory.sachet": ["a drawstring embroidered sachet with tassels", "a flat purse-shaped pouch with a toggle button"],
  "accessory.token": ["a waist token plaque on a cord, cast with a border pattern but no writing", "a narrow travel pass tablet of wood tied with cord"],
  "accessory.beads": ["a wrist mala of round beads with a guru bead and tassel", "a long prayer mala coiled in a loose spiral"],
  "accessory.bell": ["a small hand bell and a string of little bells on a cord"],
  "accessory.fang": ["a fang or horn pendant on a leather thong"],
  "accessory.hairpin": ["an ornamented hairpin laid diagonally"],
  "accessory.ring": ["a thumb ring and a finger ring set side by side"],
  "accessory.seal": ["a small square seal with a carved animal knob, its face turned away so no characters show"],
  "accessory.bangle": ["a bangle and a longevity lock pendant on a neck ring"],
  "accessory.mirror": ["a round bronze hand mirror shown from the decorated back, a tassel at the knob"],
  "accessory.earring": ["a pair of drop earrings laid side by side"],
  "accessory.mask": ["a carved face mask seen from the front, empty eyeholes"],
  "accessory.horse_gear": ["a horse riding whip and a stirrup laid together"],
  "accessory.pipe_flint": ["a long-stemmed tobacco pipe and a leather flint-striker pouch"],
  "accessory.prayer_wheel": ["a hand-held Tibetan prayer wheel with a weighted chain"],
  "accessory.map": ["a rolled hand-drawn map, half open, showing only mountain and river lines with no writing"],
  "misc.incense": ["incense sticks in a small holder beside a lump of resin", "a small clay oil lamp and a stoppered oil flask"],
  "misc.ore": ["a few rough ore lumps and a forged metal ingot", "a stack of hammered iron bars tied with cord"],
  "misc.herb": ["a bundle of dried medicinal herbs and roots tied with straw", "an open paper packet of sliced dried roots and flowers"],
  "misc.ledger": ["a thread-bound account book with a loose folded paper slipped in, no visible writing", "a folded deed paper with a red cord, no visible writing"],
  "misc.salve": ["a small glazed ointment pot with its lid off", "a stoppered ceramic medicine bottle beside a folded plaster"],
  "misc.pill": ["a porcelain pill bottle with a few round pills spilled beside it", "a small wooden box opened to show pills in wax shells"],
  "misc.sutra": ["a thread-bound book with a cloth cover, no visible writing", "a long Tibetan loose-leaf manuscript bound between wooden boards"],
  "misc.powder": ["a folded paper packet of medicine powder, opened", "a small gourd flask with powder spilling from its mouth"],
  "misc.wine": ["a sealed clay wine jar with a cloth cap tied by cord", "a lacquered wine gourd with a stopper on a cord"],
  "misc.gu": ["a small lidded clay pot with a centipede or scorpion beside it"],
  "misc.beast_part": ["a beast fang, a coil of dried sinew and a small gall bladder on a cloth"],
  "misc.tea": ["a pressed tea brick and a small tea bowl"],
  "misc.shard": ["a few broken fragments of bronze and pottery on a cloth"],
  "misc.letter": ["a sealed letter with a knotted red cord and a rolled note"],
  "misc.money": ["a pile of silver ingots and a string of copper cash"],
  "misc.talisman": ["a few yellow paper talismans with abstract red brush marks, no characters"],
  "misc.cloth": ["a folded bolt of cloth with a loose end and a skein of thread"],
  "misc.tool": ["a coil of rope, a small knife and a few everyday tools laid together"],
  "misc.key": ["an old iron key with a tassel"],
  "misc.box": ["a closed wooden casket with metal corner fittings and a small lock"],
  "food.meat_dish": ["a meat dish"], "food.soup": ["a pot or bowl of soup or stew"], "food.pastry": ["flatbreads, buns or cakes"],
  "food.sweet": ["a sweet dessert or candy"], "food.roast": ["roasted meat on skewers or a carving board"], "food.noodle": ["a bowl of noodles or rice noodles"],
  "food.feast": ["a spread of several dishes on a low table, seen from slightly above"], "food.fish_dish": ["a whole cooked fish dish"],
  "food.veg_dish": ["a vegetable, mushroom or tofu dish"], "food.rice": ["a bowl of rice or pilaf"], "food.ration": ["a cloth bag of travel rations with a dry flatbread"],
  "ingredient.wild_beast": ["a raw cut of game meat on a wooden board"], "ingredient.wild_fowl": ["a plucked game bird and a few eggs"],
  "ingredient.ice_fish": ["a fresh cold-lake fish on a slab of ice"], "ingredient.cliff_mushroom": ["a handful of wild mushrooms with earth on their stems"],
  "ingredient.wild_greens": ["a bundle of wild greens and bamboo shoots"], "ingredient.mystic_fruit": ["a few strange wild fruits on leaves"],
  "ingredient.exotic_spice": ["small heaps of dried peppers and spices on paper"], "ingredient.mystic_salt": ["a lump of pink rock salt and a small pile of crystals"],
  "ingredient.highland_butter": ["a pat of yak butter and a round of dried cheese"], "ingredient.aged_brew": ["a sealed old brewing jar and a cake of wine yeast"],
  "ingredient.venom_oddity": ["a dried venomous creature and a small poison bottle on a leaf"], "ingredient.otherworld_junk": ["an odd little object of unknown origin, part metal part bone"],
  "ingredient.grain": ["a small sack of grain spilling barley and beans"], "ingredient.condiment": ["a small sauce crock, a vinegar flask and an oil cruet"],
};
export const FALLBACK_EN = {
  weapon: "a long weapon tightly wrapped in plain cloth and tied with cord, its shape hidden",
  armor: "a neat stack of folded clothing tied with a cloth band, no detail of what it is",
  accessory: "a small brocade box, half open, its contents hidden in shadow",
  misc: "a plain hemp bundle tied shut at the neck",
  food: "a closed bamboo food box with a woven lid",
};

const COLS = 6;
const ROWS = 4;
const CHUNK = COLS * ROWS;
const chunk = (arr, n = CHUNK) => Array.from({ length: Math.ceil(arr.length / n) }, (_, i) => arr.slice(i * n, i * n + n));
const pad2 = (n) => String(n).padStart(2, "0");

// 版式校验码：工单号会因前面的批次登记后重新编号，不能单独用来认原图。
// 把工单号、网格和有序格位键一起做散列，重切时必须拿本版式生成的 `<工单号>-<校验码>` 原图。
export function layoutVersionOf(sheet) {
  const cells = sheet.cells.map((c) => [c.key, c.register || "", c.form || "", c.band || "", c.category || ""].join(":"));
  const payload = [sheet.id, sheet.cols, sheet.rows, ...cells].join("|");
  return createHash("sha256").update(payload).digest("hex").slice(0, 10);
}

// ── L1 形制图：每个形制按档位数补齐还缺的格子 ──
export function formCells() {
  const cells = [];
  for (const f of ITEM_FORMS) {
    if (f.cat === "recipe") continue;
    const en = FORM_EN[f.id];
    const have = FORM_ART[f.id] || {};
    if (f.cat === "food") {
      for (let v = 0; v < f.size; v += 1) {
        if ((have.凡 || []).length > v) continue;
        cells.push({ key: `form-${f.id.replace(".", "-")}-${v + 1}`, form: f.id, band: "凡", register: "FORM_ART",
          label: `${f.name}·变体${v + 1}`, en: `${en[0]}, ${FOOD_VARIANT_EN[v]}.` });
      }
      continue;
    }
    if (f.cat === "ingredient") {
      if (!(have.凡 || []).length) {
        cells.push({ key: `form-${f.id.replace(".", "-")}`, form: f.id, band: "凡", register: "FORM_ART", label: f.name, en: `${en[0]}, fresh and unprocessed.` });
      }
      continue;
    }
    const bands = f.size === 2 ? ["凡", "精"] : ["凡", "精", "珍"];
    const perBand = f.size === 6 ? 2 : 1;
    for (const band of bands) {
      for (let v = (have[band] || []).length; v < perBand; v += 1) {
        const shape = en[v] || en[0];
        cells.push({ key: `form-${f.id.replace(".", "-")}-${BAND_SLUG[band]}-${v + 1}`, form: f.id, band, register: "FORM_ART",
          label: `${f.name}·${band}${perBand > 1 ? `·变体${v + 1}` : ""}`, en: `${shape}; ${BAND_EN[band]}.` });
      }
    }
  }
  for (const [cat, en] of Object.entries(FALLBACK_EN)) {
    if (ITEM_FALLBACK_ART[cat]) continue;
    cells.push({ key: `fallback-${cat}`, form: null, band: null, register: "ITEM_FALLBACK_ART", category: cat, label: `兜底·${cat}`, en: `${en}.` });
  }
  return cells;
}

// ── L0 专图：itemArtPending.json 里的物品，每件一格 ──
const ITEM_SOURCE = (() => {
  const map = new Map();
  for (const it of CATALOG) map.set(it.name, { ...it });
  for (const oc of [...ADVENTURER_POOL, ...ADVENTURER_POOL_IP, ...FIXED_OC_REGISTRY]) {
    for (const e of [...(oc.carry || []), ...(oc.stealables?.equipment || []), ...(oc.stealables?.sundries || [])]) {
      const prev = map.get(e.name);
      if (!prev) map.set(e.name, { ...e, owner: oc.name });
      else if (!prev.owner) prev.owner = oc.name;
    }
  }
  return map;
})();

const PHASE_OF = { 橙红档: "P1", 传说神兵: "P1", 具名孤品: "P1", 人物锚定物: "P1", 节气英雄兵刃: "P1", 任务信物: "P1", 锅具: "P1", 食材: "P2", 菜肴: "P3" };
const PHASE_TITLE = { P1: "P1 重要物", P2: "P2 食材", P3: "P3 菜肴" };
const CAT_ORDER = ["weapon", "armor", "accessory", "misc", "food", "ingredient"];

function visibleNote(desc) {
  const text = String(desc || "").replace(/\s+/g, "");
  return text.length > 90 ? `${text.slice(0, 90)}…` : text;
}

export function namedCells() {
  const rows = Object.entries(PENDING).map(([name, why]) => {
    const it = ITEM_SOURCE.get(name) || { name };
    const form = itemFormOf(it) || null;
    const f = form && FORM_BY_ID[form];
    const band = tierBandOf(it.quality);
    return { name, why, phase: PHASE_OF[why] || "P1", it, form, cat: f?.cat || it.category || "misc", band };
  });
  rows.sort((a, b) => a.phase.localeCompare(b.phase)
    || CAT_ORDER.indexOf(a.cat) - CAT_ORDER.indexOf(b.cat)
    || (a.form || "").localeCompare(b.form || "")
    || a.name.localeCompare(b.name, "zh"));
  return rows.map((r) => {
    const shape = r.form && FORM_EN[r.form] ? FORM_EN[r.form][0] : "a single wuxia object";
    const make = r.cat === "food" || r.cat === "ingredient" ? "" : `; ${BAND_EN[r.band]}`;
    const note = visibleNote(r.it.desc);
    return {
      key: r.name, name: r.name, why: r.why, phase: r.phase, form: r.form, band: r.band, register: "ITEM_NAME_ART",
      owner: r.it.owner || null, label: r.name,
      en: `${shape}${make}. 「${r.name}」${note ? `：${note}` : ""}`,
    };
  });
}

function sheetPrompt(cells, { chineseNotes }) {
  const subjects = cells.map((c, i) => `Cell ${i + 1} (${c.label}): ${c.en}`);
  for (let i = cells.length; i < CHUNK; i += 1) subjects.push(`Cell ${i + 1}: empty, plain near-black.`);
  return [ITEM_STYLE_ANCHOR, "", ITEM_SHEET_FORMAT, ...(chineseNotes ? ["", CHINESE_NOTE_LINE] : []), "", "[SUBJECTS]", ...subjects, "", ITEM_SHEET_AVOID].join("\n");
}

export function buildItemArtSheets() {
  const sheets = [];
  const l1 = formCells();
  // L1 按大类分张，同一张里的东西光线与画法才统一
  const byCat = {};
  for (const c of l1) {
    const cat = c.form ? FORM_BY_ID[c.form].cat : "fallback";
    (byCat[cat] ||= []).push(c);
  }
  const L1_ORDER = ["weapon", "armor", "accessory", "misc", "food", "ingredient", "fallback"];
  const L1_SLUG = { weapon: "W", armor: "A", accessory: "J", misc: "M", food: "F", ingredient: "G", fallback: "X" };
  for (const cat of L1_ORDER) {
    chunk(byCat[cat] || []).forEach((cells, i) => {
      sheets.push({ id: `IF-${L1_SLUG[cat]}${pad2(i + 1)}`, layer: "L1", phase: "L1", title: `形制图·${cat}`, cols: COLS, rows: ROWS, cells, prompt: sheetPrompt(cells, { chineseNotes: false }) });
    });
  }
  const l0 = namedCells();
  for (const phase of ["P1", "P2", "P3"]) {
    const rows = l0.filter((c) => c.phase === phase);
    chunk(rows).forEach((cells, i) => {
      sheets.push({ id: `IN-${phase}-${pad2(i + 1)}`, layer: "L0", phase, title: PHASE_TITLE[phase], cols: COLS, rows: ROWS, cells, prompt: sheetPrompt(cells, { chineseNotes: true }) });
    });
  }
  return sheets.map((sheet) => ({ ...sheet, layoutVersion: layoutVersionOf(sheet) }));
}
