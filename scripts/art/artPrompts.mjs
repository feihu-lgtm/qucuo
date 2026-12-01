// 夜色精修·非人物素材生图模板的单一数据源（舆图、地点、建筑、物品）。
// 人物美术生图提示词已统一锁定并收口至 `scripts/art/r0xBaseline.json`（旧 R0x 历史基线），
// 本文件不再保留人物 v2 画风锚、重写版 R01–R19 或 R20–R30 人物批次。
// 画风锚、版式句、禁项只在这里写一次；docs/美术_夜色素材提示词.md 由
// scripts/art/buildArtPrompts.mjs 从这里与 scripts/art/r0xBaseline.mjs 共同生成。
// 改非人物画风只改 STYLE_ANCHOR，再跑 `npm run art:prompts` 重新生成文档。
//
// 每个格子的 keys 是切图后的文件名（不含扩展名），也是游戏里按字段查图用的键：
// 地点按 room.name，建筑按建筑类型键/建筑 id/家园设施 id，物品按 category 加小类。
// keys 为空数组的格子留黑。

export const STYLE_ANCHOR = `[STYLE ANCHOR · QUCUO INK-NIGHT v1]
Art for a quiet Chinese wuxia text adventure set in the Sichuan–Tibetan highlands, where Han and Tibetan villages live side by side.
Medium: Chinese ink-wash painting with restrained mineral color, dry-brush strokes and soft ink bleeds, painted at night or deep dusk.
Palette: the ground is a flat warm near-black, exactly #0c0b09, and every edge of every picture fades softly into that near-black with no hard border. Forms are drawn in ink black and warm rice-paper white (#ece6d6). Color is sparse and muted: slate water-blue (#7fa3b0), pale moss green (#8fb57a), antique gold (#cfa95a), ochre and sand (#b9a68a). A single small touch of vermilion (#c8323a) is allowed only where the subject itself has it, such as a lantern, a prayer flag or a cord.
Light: low-key, one soft light source, large calm areas of darkness, high detail only on the subject.
Mood: restrained, still, a little cold, like a thread-bound book read by lamplight.
Rendering: flat 2D painting, no 3D render look, no photorealism, no glossy digital painting, no anime style, no chibi.
Always: no text, no letters, no calligraphy, no seal stamps, no signature, no watermark, no picture frame, no border, no UI elements.`;

export const REFERENCE_LINE = "Match the painting style of the attached reference image exactly.";

export const PLACE_FORMAT = "[FORMAT] One landscape painting, 1536x1024, eye-level distant view. The subject sits in the middle band of the picture; the top 30% and bottom 30% are calm dark sky and dark ground so the picture can be cropped to a 2:1 banner. All edges fade into near-black #0c0b09.";
export const BUILDING_FORMAT = "[FORMAT] One landscape sheet, 1536x1024, divided into a 2x2 grid of four equal cells (each 768x512) with thin near-black gutters. Each cell is one eye-level view of a building's front or doorway at night, the subject centered, warm lamplight from inside, dark sky and ground around it. Every cell's background fades into near-black #0c0b09. Cells are numbered left to right, top to bottom.";
export const BUILDING_AVOID = "[AVOID] no signboards with readable characters, no text, no seal stamps, no people in close-up, no frames around cells.";
const ITEM_FORMAT = "[FORMAT] One square sheet, 1024x1024, divided into a 3x3 grid of nine equal square cells with thin near-black gutters. Each cell is a single object shown as a still life from the front, centered, filling about 60% of the cell, lit by the same soft light from the upper left. Every cell's background is flat near-black #0c0b09 and the object's edges fade into it. Cells are numbered left to right, top to bottom.";
const ITEM_AVOID = "[AVOID] no hands or people, no text, no seal stamps, no glowing magic effects, no frames around cells, no shadows cast onto a floor.";

// 非人物素材类别：输出目录、切出来的尺寸、该类用哪张样张作参考。
export const KINDS = {
  map: { label: "舆图底卷", dir: "public/art/map", grid: [1, 1], out: "1024x1024", ref: "place" },
  place: { label: "地点头图", dir: "public/art/place", grid: [1, 1], out: "1024x512", ref: "place" },
  building: { label: "建筑头图", dir: "public/art/building", grid: [2, 2], out: "768x384", ref: "place" },
  item: { label: "物品类别图", dir: "public/art/item", grid: [3, 3], out: "256x256", ref: "npc" },
};

// 跑图顺序：非人物继续沿用夜色锚；人物暂停新增，唯一基线见 scripts/art/r0xBaseline.json。
export const RUN_ORDER = [
  { step: "第一步·定调（非人物）", ids: ["L01"], note: "跑三到四次挑一张最满意的作样张，L01 管地点与建筑景物。" },
  { step: "第二步·试每类第一批", ids: ["B01", "I01"], note: "从这一步起附样张，并在提示词最前面加一行参考句。" },
  { step: "第三步·成批（非人物）", ids: ["L02-L25", "B02-B20", "B25", "I02-I04"], note: "地点、建筑附 L01 样张；物品附 R01 历史样张。L22-L25、B12-B20 是雪域四地（打箭炉、丹霞城、焚风渡、琼隆古墟），建筑按建筑 id 出专图。" },
  { step: "第四步·收尾", ids: ["M01"], note: "先确认舆图水系走向再跑，附 L01 样张。" },
  { step: "第五步·设计稿先备图（非人物建筑）", ids: ["B21-B24"], note: "#751/#752 新建筑设计稿先备图；人物生图暂停，唯一基线见 scripts/art/r0xBaseline.json。" },
];

const place = (id, key, subject, avoid, formatOverride) => ({
  id, kind: "place", title: key,
  format: formatOverride || PLACE_FORMAT,
  cells: [{ keys: [key], en: subject }],
  avoid,
});

const sheet = (id, kind, title, format, avoid, cells) => ({ id, kind, title, format, avoid, cells });
const c = (keys, en) => ({ keys: Array.isArray(keys) ? keys : [keys], en });
const empty = () => ({ keys: [], en: "empty, plain near-black." });

export const BATCHES = [
  {
    id: "M01", kind: "map", title: "舆图底卷",
    format: "[FORMAT] One square painting, 1024x1024, a top-down map view with north at the top, like an old ink-wash topographic scroll seen from directly above. No perspective tilt. The whole picture fades into near-black #0c0b09 at all four edges.",
    cells: [c("qucuo", `A highland region of western Sichuan, painted as terrain only.
Top third of the picture: a range of snow mountains drawn in pale rice-paper white over ink, the highest peak at about 42% from the left and 7% from the top; a deep cliff cave mouth at 25% left, 7% top; a hidden quiet valley at 25% left, 21% top; an open mountain terrace at 42% left, 21% top; a narrow mountain pass at 42% left, 36% top.
Middle band: a monastery slope above a stream at 42% left, 50% top. At 42% left, 64% top, three small streams meet: one comes straight down from the snow mountains in the north; one comes up from the southwest hills; after they meet, a single wider river flows southeast. A raised terrace at 25% left, 64% top. To the east the land drops into a green rainy lowland basin; at 75% left, 64% top two larger rivers meet among bamboo groves; at 92% left, 50% top a wide river beach; at 92% left, 64% top the end of a road leading out of the picture to the east.
Bottom third: a broad open grassland at 42% left, 79% top, lying between the two streams; the southeast-flowing river passes a small market area at 58% left, 79% top and ends in a calm clear lake at 58% left, 93% top that reflects the northern snow peaks; herders' pastures beside the southwest stream at 42% left, 93% top; a hidden scrub-covered gully at 25% left, 93% top; a windswept rocky pass at the far west, 8% left, 79% top; tall cliffs wrapped in faint purple mist at 75% left, 79% top; a sea of bamboo at 92% left, 79% top.
Water is slate water-blue (#7fa3b0) and is the only clearly colored element. Grassland is very muted moss green. Everything else is ink, rice-paper white and darkness.`)],
    avoid: "[AVOID] no buildings, no towns drawn in detail, no roads drawn as lines, no labels, no dots or markers, no compass rose, no grid, no scroll rollers or mounting, no paper texture outside the painted land.",
  },

  place("L01", "鱼定村", "A small highland village at night where three mountain streams meet over a stony shoal. A faded boundary stone stands at the village entrance. A few courtyards of mixed Han and Tibetan style, stone and timber, scattered along the slope; thin cooking smoke drifting low; one or two warm lamp-lit windows. The three streams catch faint slate-blue light.", "[AVOID] no people in close-up, no readable carving on the stone."),
  place("L02", "鱼定土司", "A chieftain's manor on a high stone terrace west of a village, at night. Thick rammed-earth walls, layered flat roofs, small wind chimes hanging from the eaves, a strict and orderly gate. Faint lamplight inside, the courtyard silent.", "[AVOID] no guards in close-up, no banners with writing."),
  place("L03", "喇嘛庙", "A Tibetan Buddhist monastery built on a high slope beside a mountain stream, overlooking a village below at night. Whitewashed walls with dark window frames, golden roof ornaments catching a little light, strings of prayer flags, butter-lamp glow from a hall.", "[AVOID] no monks in close-up, no readable script on the flags."),
  place("L04", "白塔", "A lone ancient white stupa standing at a mountain pass halfway up a snowy slope, at night. Its surface is mottled and worn; a narrow path passes beside it and continues up toward the snow mountains. Wind, cold, stillness.", "[AVOID] no figures."),
  place("L05", "后山平台", "A wide open mountain terrace on the way into the snow mountains, at night, with a sweeping view over dark valleys. A few horse-racing posts and a trampled track across the frozen ground hint at an annual horse race.", "[AVOID] no horses, no crowds."),
  place("L06", "雪山派", "A secluded martial sect hidden deep in a snow valley, at night. Plain timber halls half buried in snow, a cleared practice yard with wooden training posts, one narrow gate as the only way in. Quiet, austere, clean.", "[AVOID] no figures fighting, no banners with writing."),
  place("L07", "山洞", "The mouth of a deep, damp tunnel in a snowy cliff face, a secret passage through the mountain. Icicles at the lip of the cave, darkness inside, a faint cold draft suggested by drifting snow.", "[AVOID] no treasure, no figures."),
  place("L08", "顶峰", "The highest summit of a snow mountain range at night, eternal snow, wind tearing spindrift off the ridge, the whole valley region visible far below as dark folds of land with a few tiny streams.", "[AVOID] no climbers, no flags."),
  place("L09", "天都镇", "A small market town on the lower reach of a river at the edge of a grassland, in the evening. A street of timber shops with hanging lanterns, pack animals tied at posts, the noise of trade implied by many small lights. The river runs past behind the town.", "[AVOID] no readable signboards, no crowds in close-up."),
  place("L10", "大草甸", "A vast empty highland grassland lying between two streams, at night under a wide sky. Low rolling ground, wind-flattened grass, far off a pair of glinting eyes in the dark that could be a wolf. Open, exposed, a little dangerous.", "[AVOID] no clear animal figure, no tents."),
  place("L11", "玉泉寨", "A Tibetan herders' village beside a stream, guarding the water route toward a distant lake, in the evening. Stone houses with flat roofs, yak-hair tents at the edge, smoke and the silhouettes of cattle and sheep in pens.", "[AVOID] no people in close-up."),
  place("L12", "黑风寨", "A hidden settlement in a mountain gully at the end of a narrow path screened by thick shrubs, at night. It looks like an ordinary village: herbs drying on racks, a doorway with a woman's sewing basket. Only a rock wall with carved rules hints that this is not a normal place.", "[AVOID] no readable carving, no weapons on display."),
  place("L13", "贡措海", "A clear crystal lake at the far end of the region, at night, its still surface mirroring snow peaks and a dark forest. On the shore, a few weathered grave cairns of earlier generations. Silent and solemn.", "[AVOID] no boats, no figures."),
  place("L14", "雅江", "A walled Sichuan river city where two rivers meet, on a rainy evening. Green bamboo everywhere, wet flagstone streets shining, tiled roofs, a western gate opening toward the mountains.", "[AVOID] no readable signs."),
  place("L15", "广汉", "A wide river beach at night with something ancient buried under it: here and there the earth is broken and the green edge of a large bronze mask and the tip of a bronze tree branch show through the mud. Eerie, quiet, a faint metallic gleam.", "[AVOID] no full bronze figure, no people."),
  place("L16", "锦官城", "The great gate of a provincial city where the official road leads out into the wider world, at evening. A tall gate tower, the road running in, small lantern-lit figures of merchants and runners as tiny silhouettes far away.", "[AVOID] no readable plaque on the gate."),
  place("L17", "天龙营", "A windswept rocky pass at the western edge of the region, at dusk. Black-and-gold banners torn by fierce wind along the ridge, rows of leather tents and a tall stone platform beyond the pass, a second camp facing it across a ravine.", "[AVOID] no writing on banners, no battle."),
  place("L18", "雾隐寨", "Sheer green cliffs on a hidden southern mountain trail, wrapped in a faint purple miasma that never lifts. Stilt houses of wood hang from the cliff, joined by rattan rope bridges, a few lamps glowing in the mist. Humid, sweet-scented, dangerous.", "[AVOID] no insects in close-up."),
  place("L19", "蜀南唐堡", "A stern fortress of grey brick and iron-tiled roofs standing deep in a sea of bamboo at the end of a bamboo path, at night. A dark moat channel at its foot, small bronze bells on the eaves, a sense that every stone hides a mechanism.", "[AVOID] no figures, no weapons."),
  place("L20", "心灵之海", "A dreamlike shallow sea under a sun stuck on the horizon that never sets. Golden light covers everything; warm water only ankle-deep; far off, a white villa with its lights on. No wind, no birds, only slow waves like breathing. Keep the gold soft and low in saturation so it still sits on a dark interface.", "[AVOID] no figures, no boats.",
    "[FORMAT] One landscape painting, 1536x1024, eye-level distant view. The subject sits in the middle band of the picture; the top 30% and bottom 30% are soft so the picture can be cropped to a 2:1 banner. All edges fade into near-black #0c0b09. Exception to the anchor: this scene is not at night."),
  place("L21", "第三新东京市", "A city regrowing on ruins: scaffolding, freshly turned earth, laundry drying on balconies, a small child running. In the distance the sea is red and the sky is very blue. Painted in the same ink-wash manner as the rest.", "[AVOID] no recognisable characters, no giant robots, no logos.",
    "[FORMAT] One landscape painting, 1536x1024, eye-level distant view. The subject sits in the middle band of the picture; the top 30% and bottom 30% are soft so the picture can be cropped to a 2:1 banner. All edges fade into near-black #0c0b09. Exception to the anchor: this scene is in daylight."),
  // 雪域四地（#663）：按夜色规格画，与 L01-L21 同一画风锚，取代临时借用的 L09/L03/L11/L04。
  place("L22", "打箭炉", "A gorge city at night where two roaring white rivers meet and run straight through the town. Tall flat-roofed stone tower-houses line both banks, wooden waterwheels turn in the current, the glow of iron furnaces shows in a few doorways, and a great caravan inn courtyard has brick tea stacked under its eaves. A rope bridge hangs far upstream; dark mountains close in on both sides.", "[AVOID] no people in close-up, no readable signboards."),
  place("L23", "丹霞城", "A great walled city at night on a terrace of grey-white earth and dark red sandstone cliffs. Low streets of tenant farmers and woodblock carvers in the outer town climb toward a massive flat-roofed stone compound at the city's heart, its walls painted with broad horizontal bands of muted red, white and blue-grey. Dark barley fields surround the walls; a few lamps burn at the gate.", "[AVOID] no people in close-up, no readable carving."),
  place("L24", "焚风渡", "An old ferry crossing in a dry, warm river gorge at night, where a fast river runs between bare ochre slopes and never freezes. Yak-hide coracles are pulled up on a stony beach beside herders' cattle pens and gold panners' sluices. Halfway up the slope stands a pure white flat-roofed compound of white pillars, hundreds of white banners streaming in the wind and one great bronze fire bowl glowing.", "[AVOID] no people in close-up, no readable writing on the banners."),
  place("L25", "琼隆古墟", "A cliff-top city of black stone at night above a deep gorge. Narrow stone lanes cling to the mountainside; on the summit a flat-roofed black hall is held up by twelve square black stone pillars carved with great-bird motifs. Prayer wheels are set into the walls, smoke of burning juniper drifts over the roofs, and an iron chain bridge crosses the chasm below.", "[AVOID] no people in close-up, no swastika symbols, no readable carving."),

  sheet("B01", "building", "客栈、饭馆、茶馆、驿站", BUILDING_FORMAT, BUILDING_AVOID, [
    c("inn", "a two-storey timber inn with a lantern over the door and a stable yard to the side."),
    c("restaurant", "a small eatery with steam rising from the kitchen, a wine banner without writing, benches outside."),
    c("teahouse", "a teahouse with open shutters, low tables, a storyteller's empty chair at the back."),
    c("transport", "a post station with a hitching rail, saddled mules, a cart with a canvas cover."),
  ]),
  sheet("B02", "building", "武馆、镖局、铁匠铺、铸剑坊", BUILDING_FORMAT, BUILDING_AVOID, [
    c("wuguan", "the gate of a martial arts school opening onto a practice yard with wooden posts and a weapon rack."),
    c("escort", "an escort agency compound with loaded carts and a closed heavy gate."),
    c("smithy", "a blacksmith's open shop, the forge glowing orange-red, an anvil, horseshoes on the wall."),
    c("forge", "a sword forge, a long quenching trough, blades cooling on a rack, sparks drifting."),
  ]),
  sheet("B03", "building", "商行、粮行、成衣铺、珠宝行", BUILDING_FORMAT, BUILDING_AVOID, [
    c("shop", "a trading house with bales of tea and cloth stacked by the door."),
    c("grocery", "a grain shop with open sacks of barley and highland barley, wooden measures."),
    c("cloth", "a tailor's shop with robes hanging, bolts of cloth on shelves."),
    c("jewelry", "a jeweller's shop with turquoise, coral and silver pieces glinting in a glass-less wooden case."),
  ]),
  sheet("B04", "building", "钱庄、当铺、古玩店、黑市", BUILDING_FORMAT, BUILDING_AVOID, [
    c("bank", "a money house with a high counter behind bars and stacks of silver ingots."),
    c("pawn", "a pawnshop with a very high counter, a small window, pledged objects tagged on shelves behind."),
    c("antique", "an antique shop crowded with bronzes, porcelain and scrolls rolled up."),
    c("blackmarket", "a black market in a lantern-lit back alley, goods on cloth spread over the ground, hooded silhouettes."),
  ]),
  sheet("B05", "building", "药堂、医馆、大殿、藏经阁", BUILDING_FORMAT, BUILDING_AVOID, [
    c("medicine", "a medicine shop with a wall of small herb drawers, a scale, dried herbs hanging."),
    c("hospital", "a clinic with a treatment bed, needles laid on cloth, a pot of decoction on a stove."),
    c("temple", "the main hall of a Tibetan monastery, rows of butter lamps, a dim golden statue far inside."),
    c("library", "a scripture library with long wrapped sutra bundles on dark shelves, a single lamp."),
  ]),
  sheet("B06", "building", "赌坊、戏楼、告示榜、拍卖行", BUILDING_FORMAT, BUILDING_AVOID, [
    c("gambling", "a gambling house with dice bowls on tables and a crowd as dark silhouettes."),
    c("theater", "an opera house stage with a curtain, lanterns along the eaves."),
    c("bounty", "a public notice board under a small roof, papers pinned on it with no readable writing."),
    c("auction", "an auction hall about seventy percent full, an object on the stage still covered with red cloth."),
  ]),
  sheet("B07", "building", "玉石料场、门派商坊、拜师堂、鸽子笼", BUILDING_FORMAT, BUILDING_AVOID, [
    c("gamblestone", "a jade stone yard, rough jade boulders in rows, a cutting wheel, buyers' lamps."),
    c("sectshop", "a sect's shop inside a mountain gate selling the sect's own goods, plain and orderly."),
    c("sect_entry", "a hall for taking a master, a single empty seat at the head, incense smoke."),
    c("pigeon_coop", "a pigeon coop at a post station, rows of wooden cages, grey pigeons settling for the night."),
  ]),
  sheet("B08", "building", "烹饪台、库房、盛会、地宫", BUILDING_FORMAT, BUILDING_AVOID, [
    c("kitchen", "a stove with a burning firebox and an empty wok waiting for ingredients, spice jars around it."),
    c("chest", "a storeroom with wooden chests and sealed jars, a heavy lock on the door."),
    c("festival", "a festival ground at night with a wrestling stage, rows of lanterns and banners without writing."),
    c("dungeon", "the dark stone entrance of an underground palace sealed for centuries, a faint draft, broken carvings."),
  ]),
  // 家园设施：键名 = "home-" + 设施 id（domain/rules/map/homestead.js 的 HOMESTEAD_FEATURES），
  // 同一 id 在几处家园共用一张图；garden 在四处分别叫菜畦、松院、花坛、银杏院，画成通用小庭院。
  sheet("B25", "building", "雪瑶寒榻", BUILDING_FORMAT, BUILDING_AVOID, [
    c("xueyao_bed", "a hidden ice-crystal stone chamber with a wide bed carved from a single block of translucent white jade, frost forming on its surface, pale silk curtains, a thin beam of daylight."),
    empty(), empty(), empty(),
  ]),
  sheet("B09", "building", "家园（上）", BUILDING_FORMAT, BUILDING_AVOID, [
    c("home-cooking", "a home kitchen: a clay stove with embers still glowing in the firebox, an iron wok and a copper kettle on top, a chopping board beside it."),
    c("home-wine", "a cool half-underground stone cellar behind a kitchen, clay wine jars sealed with cloth, moss on their rims."),
    c("home-garden", "a small walled courtyard garden: a stone path, a few planted beds, one old tree with a bench beneath it, quiet and tended."),
    c("home-fireplace", "a fireplace in a sitting room with pine logs crackling, warm light spilling across the floorboards, a dusty cushioned chair."),
  ]),
  sheet("B10", "building", "家园（中）", BUILDING_FORMAT, BUILDING_AVOID, [
    c("home-telescope", "a brass telescope on a tripod by an open window, facing a misty mountain valley."),
    c("home-training", "a small practice yard with wooden training posts and a stone lock, the posts scarred by blades and fists, an old plum tree in bloom at the edge."),
    c("home-study", "a simple study: a writing desk with brush, ink stone and paper, a shelf with a few books on inner cultivation, one lamp."),
    c("home-library", "a library room in an old manor: tall shelves of thread-bound local gazetteers and rolled old maps, one volume open on the desk under a lamp."),
  ]),
  sheet("B11", "building", "家园（下）", BUILDING_FORMAT, BUILDING_AVOID, [
    c("home-guqin", "a guqin zither on a low table beneath a window, three of its strings broken and curling loose."),
    c("home-meditation", "a small household Buddhist hall: a white porcelain Guanyin figure, a censer of cold ash, a worn meditation cushion on the floor."),
    empty(), empty(),
  ]),
  // 雪域四地建筑专图（#663）：格号即建筑 id，切出后存成 public/art/building/<id>.webp，
  // 对上 BUILDING_ID_ART 的专图登记（优先于类型图）。仍是夜里平视门脸，四边渐隐进近黑。
  sheet("B12", "building", "打箭炉（上）", BUILDING_FORMAT, BUILDING_AVOID, [
    c("inn_dajianlu", "the largest caravan inn of a tea-trade town: a two-storey flat-roofed stone courtyard with a timber gallery, horses stabled and brick tea stacked on the ground floor, lamplight along the upper gallery."),
    c("restaurant_dajianlu", "a soup house with steam pouring out of the doorway, a big copper pot of yak-bone broth simmering over a fire just inside, low benches by the door."),
    c("teahouse_dajianlu", "a big flat-roofed teahouse held up by stone pillars, shutters open, long low tables with butter-tea churns and teapots set side by side."),
    c("transport_dajianlu", "an official tea-and-horse post station, a heavy iron-studded gate, fast horses and mules tied at the rails, packs of brick tea ready for loading."),
  ]),
  sheet("B13", "building", "打箭炉（中）", BUILDING_FORMAT, BUILDING_AVOID, [
    c("wuguan_dajianlu", "a martial yard at the foot of a mountain enclosed by huge square stone pillars, racks of heavy single-edged sabres and a packed-earth wrestling ring."),
    c("forge_dajianlu", "an old government forge whose bellows are driven by a river waterwheel, sparks lighting half a stone wall, bundles of heavy arrow shafts and a few metal throwing wheels on the bench."),
    c("shop_dajianlu", "a jewel trading house with a heavy woven wool curtain over the door; on the counter behind it, shallow trays of turquoise, red coral and banded agate beads."),
    c("medicine_dajianlu", "a highland medicine shop on a fur traders' street, pelts hanging outside the door, inside shelves of dried herbs and small cloth pill bags."),
  ]),
  sheet("B14", "building", "打箭炉（下）、丹霞城（上）", BUILDING_FORMAT, BUILDING_AVOID, [
    c("bounty_dajianlu", "a flat-roofed meeting hall held up by eight monolithic stone pillars, blank paper notices pinned along one wall, three banners of different muted colors at the door."),
    c("shop_danxiacheng", "an estate granary and store of red sandstone, open double doors showing sacks of barley, blocks of pink-red rock salt and rolls of woven wool cloth."),
    c("inn_danxiacheng", "a flat-roofed stone-pillared inn in a red-earth outer town, merchants' mules tied outside, a lamplit doorway."),
    c("library_sajia", "a woodblock printing workshop: racks of carved birch printing blocks, long benches, bowls of cinnabar-red ink, printed sheets drying on lines."),
  ]),
  sheet("B15", "building", "丹霞城（中）", BUILDING_FORMAT, BUILDING_AVOID, [
    c("sect_entry_sajia", "a massive flat-roofed stone city gate, the wall painted with broad horizontal bands of muted red, white and blue-grey, a dark fringe of dried tamarisk twigs along the parapet."),
    c("temple_sajia", "the main hall of a noble lineage: eight vermilion-painted monolithic stone pillars, a parapet of dark tamarisk twigs and small gilded victory banners on the roof, one empty stone seat inside."),
    c("wuguan_sajia", "a training hall whose stone pillars are scarred with deep cuts from spinning metal wheels, a rack of metal throwing wheels by the wall."),
    c("sectshop_sajia", "a side courtyard held up by twelve thick stone pillars where guardians' gear is issued: metal throwing wheels and ritual implements on plain shelves."),
  ]),
  sheet("B16", "building", "丹霞城（下）、焚风渡（上）", BUILDING_FORMAT, BUILDING_AVOID, [
    c("bounty_sajia", "a half-official magistrate's hall: a black lacquered judge's desk beside a rack of wooden disciplinary rods, ledgers stacked high, a single lamp."),
    c("chest_sajia", "a locked treasury room in a tower: iron-bound chests, a jade seal resting on a cushion, a stack of iron tally tablets, a heavy lock on the door."),
    c("inn_fenfengdu", "a ferry-side inn of stone and timber with a flat roof, yak-hide coracles leaning against its wall, warm light from the door."),
    c("shop_fenfengdu", "a riverside market on a stony beach where gold panners trade: sluice boxes, small balance scales, sacks of salt and knives laid out on a cloth."),
  ]),
  sheet("B17", "building", "焚风渡（中）", BUILDING_FORMAT, BUILDING_AVOID, [
    c("restaurant_fenfengdu", "a gorge tavern where a copper brazier never goes out, yak ribs roasting over the fire, jugs of barley spirit on the counter."),
    c("sect_entry_gaju", "a pure white flat-roofed mountain gate at the top of a long stone stair, a hundred white banners streaming in the wind."),
    c("wuguan_gaju", "a white training hall with a great bronze fire bowl blazing in the center, plain stone benches around it."),
    c("sectshop_gaju", "a long white-pillared cloister where white robes and short copper sabres are laid out on stone benches."),
  ]),
  sheet("B18", "building", "焚风渡（下）、琼隆古墟（上）", BUILDING_FORMAT, BUILDING_AVOID, [
    c("hospital_gaju", "a white stone pool fed by a snow spring, steam rising off the water into the cold night, folded wet robes on its rim."),
    c("temple_gaju", "a huge flat rock terrace jutting out over a gorge at the edge of a white compound, a cold moon above, one prayer cushion on the stone."),
    c("inn_qionglong", "a black stone guesthouse whose hearth always burns juniper and wormwood, smoke curling up from the flat roof, furs and ore sacks by the door."),
    c("shop_qionglong", "a stone-slab street market of an old highland people, white yak skulls hung over the doorways, lumps of ore, bone tools and barley sacks on display."),
  ]),
  sheet("B19", "building", "琼隆古墟（中）", BUILDING_FORMAT, BUILDING_AVOID.replace("no frames around cells.", "no frames around cells, no swastika symbols."), [
    c("forge_qionglong", "a mountain forge working dark meteoric iron, a glowing furnace cut into a black rock wall, a black nine-pronged iron ritual sceptre and long iron chisels on the anvil."),
    c("kitchen_benmen", "an estate storehouse kitchen where roasted-barley flour and butter are kneaded into hard dough figures shaped like small yaks, sacks and butter churns around."),
    c("sect_entry_benmen", "a flat-roofed black stone gate set with eighteen dark bronze prayer wheels, heavy iron gate leaves."),
    c("wuguan_benmen", "a black stone training ground with black wooden bird masks hanging on posts and deep claw marks gouged into wooden pillars."),
  ]),
  sheet("B20", "building", "琼隆古墟（下）", BUILDING_FORMAT, BUILDING_AVOID.replace("no frames around cells.", "no frames around cells, no swastika symbols."), [
    c("sectshop_benmen", "a vault of unearthed relics in black stone: rolled sheepskin scrolls, dark iron blades and carved animal masks on shelves."),
    c("library_benmen", "a divination tower room with scorched sheep shoulder-blades on a low table, knotted cords, a chart of nine squares on the wall and sheepskin scrolls in niches."),
    c("hospital_benmen", "a healing cave in black rock lit by butter lamps, mineral powders in stone bowls, a tray of long gold needles beside a low pallet."),
    c("temple_benmen", "a flat-roofed main hall held up by eight black monolithic pillars; inside, dimly lit, a dark bronze statue of a sage riding a great garuda bird."),
  ]),

  sheet("I01", "item", "兵器", ITEM_FORMAT, ITEM_AVOID, [
    c("weapon-sword", "a straight Chinese sword in its scabbard, laid diagonally."),
    c("weapon-saber", "a single-edged saber with a ring pommel."),
    c("weapon-spear", "a long spear head with a red tassel, the shaft running out of the cell."),
    c("weapon-staff", "a monk's staff with metal rings at the top."),
    c("weapon-whip", "a coiled soft whip with a bone handle."),
    c("weapon-hammer", "a heavy short-handled hammer."),
    c("weapon-hidden", "a small spread of hidden weapons, three-edged nails and thin needles on a cloth."),
    c("weapon-crossbow", "a compact hunting crossbow."),
    c("weapon-dagger", "a short dagger crossed with a pair of emei piercers."),
  ]),
  sheet("I02", "item", "护甲", ITEM_FORMAT, ITEM_AVOID, [
    c("armor-cloth", "a folded close-fitting cloth fighting jacket."),
    c("armor-leather", "a hard leather caravan vest."),
    c("armor-heavy", "a piece of heavy lamellar armor on a stand."),
    c("armor-taoist", "a folded Taoist robe with a plain crossed collar."),
    c("armor-monk", "a folded dark-red Tibetan monastic robe."),
    c("armor-fur", "a white fur cloak draped over a peg."),
    c("armor-apron", "a thick leather craftsman's apron with scorch marks."),
    c("armor-guard", "a pair of leather wrist guards and a shoulder pad."),
    c("armor-soft", "a thin soft armor vest of overlapping small plates, folded."),
  ]),
  sheet("I03", "item", "饰品", ITEM_FORMAT, ITEM_AVOID, [
    c("accessory-beads", "a string of old honey-amber prayer beads."),
    c("accessory-ring", "a jade thumb ring."),
    c("accessory-jade", "a carved jade pendant on a silk cord."),
    c("accessory-token", "a bronze waist token on a cord, its face blank."),
    c("accessory-charm", "a small knotted good-luck cord with a tiny wooden charm."),
    c("accessory-sachet", "an embroidered fragrance sachet."),
    c("accessory-hairpin", "a silver hairpin with a small flower."),
    c("accessory-fang", "a tiger-tooth pendant on a leather thong."),
    c("accessory-mirror", "a small round bronze mirror, back side with a bird pattern."),
  ]),
  sheet("I04", "item", "杂物", ITEM_FORMAT, ITEM_AVOID, [
    c("misc-pill", "a small porcelain pill bottle with two dark pills beside it."),
    c("misc-herb", "a bundle of dried mountain herbs tied with string."),
    c("misc-wine", "a clay wine jar sealed with cloth."),
    c("misc-food", "a half-empty cloth bag of highland barley and a round flatbread."),
    c("misc-sutra", "a wrapped long Tibetan sutra bundle."),
    c("misc-talisman", "two yellow paper talismans with abstract brush marks, no readable characters."),
    c("misc-key", "an old iron key."),
    c("misc-letter", "a folded invitation card with a red cord and a rolled letter."),
    c("misc-silver", "a few broken pieces of silver and a string of copper coins."),
  ]),

  { ...sheet("B21", "building", "设计稿·天都镇花池与渡鸦暗市", BUILDING_FORMAT, BUILDING_AVOID, [
    c("brothel_tiandu_huachi", "a tall Tibetan stone townhouse by a river, black-framed windows glowing gold, a lamplit hall inside hung with red woven rugs and a lute leaning on a cushion."),
    c("bath_tiandu_huachi", "a white stone bathhouse courtyard with a steaming round pool, wooden buckets and herb bundles hanging under the eaves, warm light through the steam."),
    c("inn_tiandu_huachi", "a small warm chamber with thick red carpets, low carved beds behind brocade curtains, a brass incense burner sending up a thin line of smoke."),
    c("blackmarket_tiandu_uya", "a hidden plank walkway over a dark water channel under stone arches, lantern-lit stalls with oiled-paper bundles, black raven feathers pinned on a post."),
  ]), planned: "#751" },
  { ...sheet("B22", "building", "设计稿·锦官城浣花舫与两处黑市", BUILDING_FORMAT, BUILDING_AVOID, [
    c("brothel_jinguan_huanhua", "a long painted pleasure boat moored at a stone embankment, curved roof hung with red lanterns, open lattice windows glowing over the black river."),
    c("blackmarket_jinguan_guideng", "stalls under an old stone arch bridge, each lit by a single small greenish lamp, confiscated armour and wooden boxes sealed with paper strips on mats."),
    c("blackmarket_gaibang_grand", "a wide dry well shaft opening into a huge underground chamber, patched cloth awnings over crowded stalls, rice bowls hung on ropes as shop signs."),
    c("blackmarket_gaibang_services", "a low reed-and-plank shed behind a wine cellar, a workbench with pots of coloured clay, wigs and cloth masks on pegs, a stack of mud-sealed parcels."),
  ]), planned: "#751" },
  { ...sheet("B23", "building", "设计稿·四大新副本入口", BUILDING_FORMAT, BUILDING_AVOID, [
    c("dungeon-shuwang-crypt", "a dry stone well in the ruined courtyard of a burnt palace, broken carved dragon balustrades, a faint cold light rising from deep inside the well."),
    c("dungeon-tangmen-tianji", "a large wooden waterwheel beside a well mouth in a dense bamboo forest, bronze gears half-visible in the stonework, mist drifting between the stalks."),
    c("dungeon-jialuo-jade-mine", "a narrow ventilation shaft behind an incense shop's back cellar, a rope ladder going down into darkness, sweet smoke curling out, chips of green jade on the ground."),
    c("dungeon-village-market", "a festive wooden archway at a village entrance hung with coloured pennants and lanterns, rows of market stalls and a small stage beyond."),
  ]), planned: "#752" },
  { ...sheet("B24", "building", "设计稿·跑马大会会场", BUILDING_FORMAT, BUILDING_AVOID, [
    c("inn_paoma_grand", "a three-storey flat-roofed stone and timber Khampa inn on a snowy slope, every window lit, horses tethered at the long front rail."),
    c("paoma_race_track", "a long dirt racecourse across a high meadow at dusk, lines of prayer flags on poles along both sides, a wooden judges' platform at the far end."),
    c("paoma_clinic", "a white felt tent with its flap rolled up, a low table of medicine jars and butter lamps inside, a monk's red cloak hanging by the entrance."),
    c("paoma_games", "an open lantern-lit ground with tall pots for arrow throwing, rings piled on a table, a small storyteller's stool and drum beside a bench."),
  ]), planned: "#752" },
];

// 非人物素材（舆图、地点、建筑、物品）统一使用夜色锚；人物提示词已锁定至 scripts/art/r0xBaseline.json。
export function anchorFor(kind) {
  if (!KINDS[kind]) {
    throw new Error(`Unsupported art kind in artPrompts.mjs: ${kind} (character portraits use scripts/art/r0xBaseline.mjs)`);
  }
  return STYLE_ANCHOR;
}

// 把一个批次拼成可整段复制给 GPT 的完整提示词。
export function renderPrompt(batch, { withReference = false } = {}) {
  const [cols, rows] = KINDS[batch.kind].grid;
  const subjects = cols * rows === 1
    ? `[SUBJECTS] ${batch.cells[0].en}`
    : ["[SUBJECTS]", ...batch.cells.map((cell, i) => `Cell ${i + 1}: ${cell.en}`)].join("\n");
  return [
    ...(withReference ? [REFERENCE_LINE] : []),
    anchorFor(batch.kind),
    batch.format,
    subjects,
    batch.avoid,
  ].join("\n");
}

// 格号表：第几格是谁（给人看的，不进提示词）。
export function rosterLine(batch) {
  const [cols, rows] = KINDS[batch.kind].grid;
  if (cols * rows === 1) return "";
  return "格号：" + batch.cells.map((cell, i) => `${i + 1} ${cell.keys.length ? cell.keys.join("、") : "空格"}`).join("，") + "。";
}
