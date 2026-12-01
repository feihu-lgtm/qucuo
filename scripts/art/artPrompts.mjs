// 夜色精修·素材生图模板的单一数据源。
// 画风锚、版式句、禁项只在这里写一次；docs/美术_夜色素材提示词.md 由
// scripts/art/buildArtPrompts.mjs 从这里生成，每条提示词都拼成可整段复制的完整文本。
// 改画风只改 STYLE_ANCHOR，再跑 `npm run art:prompts` 重新生成文档。
//
// 每个格子的 keys 是切图后的文件名（不含扩展名），也是游戏里按字段查图用的键：
// 地点按 room.name，人物按 npc.name，建筑按建筑类型键，物品按 category 加小类。
// 一格对应多个 keys 表示几个人共用一张（如三个血刀门徒）。keys 为空数组的格子留黑。

export const STYLE_ANCHOR = `[STYLE ANCHOR · QUCUO INK-NIGHT v1]
Art for a quiet Chinese wuxia text adventure set in the Sichuan–Tibetan highlands, where Han and Tibetan villages live side by side.
Medium: Chinese ink-wash painting with restrained mineral color, dry-brush strokes and soft ink bleeds, painted at night or deep dusk.
Palette: the ground is a flat warm near-black, exactly #0c0b09, and every edge of every picture fades softly into that near-black with no hard border. Forms are drawn in ink black and warm rice-paper white (#ece6d6). Color is sparse and muted: slate water-blue (#7fa3b0), pale moss green (#8fb57a), antique gold (#cfa95a), ochre and sand (#b9a68a). A single small touch of vermilion (#c8323a) is allowed only where the subject itself has it, such as a lantern, a prayer flag or a cord.
Light: low-key, one soft light source, large calm areas of darkness, high detail only on the subject.
Mood: restrained, still, a little cold, like a thread-bound book read by lamplight.
Rendering: flat 2D painting, no 3D render look, no photorealism, no glossy digital painting, no anime style, no chibi.
Always: no text, no letters, no calligraphy, no seal stamps, no signature, no watermark, no picture frame, no border, no UI elements.`;

export const REFERENCE_LINE = "Match the painting style of the attached reference image exactly.";

// 人物画风锚：照 R01 定稿（#632/#633 高清抠底立绘）的实际效果写——清晰勾线、平涂、亮部足、
// 主色加对比色。夜色锚写的是「低调、用色稀少」，用在人物上会跑出压暗、单一暖棕的图（#673、#679）。
export const PORTRAIT_ANCHOR = `[STYLE ANCHOR · QUCUO PORTRAIT v2]
Character portraits for a Chinese wuxia text adventure set in the Sichuan–Tibetan highlands, where Han and Tibetan people live side by side.
Medium: hand-drawn character illustration with confident, clean ink linework and cel-style flat color with one or two soft shading steps; crisp, readable shapes.
Color: rich, lively jewel tones. Each person has one main costume color and at least one clearly contrasting accent (for example crimson with turquoise, indigo with gold, white with copper, plum with amber), and warm natural skin tones that differ from person to person. Bright clean highlights on faces, hair, metal and beads, so the figure reads bright against the dark ground.
Light: one soft key light from the upper left and a gentle rim light on the far side.
Faces: full of character and clearly individual; age, face shape, build, skin, hair and expression follow each description exactly.
Rendering: 2D illustration, no 3D render look, no photorealism, no muddy brown overall tint, no chibi.
Always: no text, no letters, no calligraphy, no seal stamps, no signature, no watermark, no picture frame, no border, no UI elements.`;

export const PORTRAIT_FORMAT = "[FORMAT] One square sheet, 1024x1024, divided into a 3x3 grid of nine equal square cells with thin near-black gutters between them. Each cell holds one tight chest-up portrait: the head is large, about 40% of the cell width, the top of the hair close to the top edge of the cell, the shoulders filling the width of the cell, the body turned three-quarters. Each person holds or wears their signature object near the face or chest and has their own pose and expression; the nine people must look clearly different from each other in age, face, build, skin, hair and expression, never one repeated face. Every cell's background is flat near-black #0c0b09 so the figure can be cut out cleanly. Cells are numbered left to right, top to bottom.";
export const BEAST_FORMAT = "[FORMAT] One square sheet, 1024x1024, divided into a 3x3 grid of nine equal square cells with thin near-black gutters between them. Each cell holds one head-and-chest portrait of an animal in three-quarter view, eyes looking slightly to the left, the top of the head about 15% below the top of the cell, the chest cut by the bottom of the cell, all lit by the same soft light from the upper left. Every cell's background is flat near-black #0c0b09 and the animal's edges fade into it. Cells are numbered left to right, top to bottom.";
export const PORTRAIT_AVOID = "[AVOID] no names, labels or any text in the cells, no seal stamps, no frames around cells, no weapon pointed at the viewer, no blood, no nudity.";
export const PLACE_FORMAT = "[FORMAT] One landscape painting, 1536x1024, eye-level distant view. The subject sits in the middle band of the picture; the top 30% and bottom 30% are calm dark sky and dark ground so the picture can be cropped to a 2:1 banner. All edges fade into near-black #0c0b09.";
export const BUILDING_FORMAT = "[FORMAT] One landscape sheet, 1536x1024, divided into a 2x2 grid of four equal cells (each 768x512) with thin near-black gutters. Each cell is one eye-level view of a building's front or doorway at night, the subject centered, warm lamplight from inside, dark sky and ground around it. Every cell's background fades into near-black #0c0b09. Cells are numbered left to right, top to bottom.";
export const BUILDING_AVOID = "[AVOID] no signboards with readable characters, no text, no seal stamps, no people in close-up, no frames around cells.";
const ITEM_FORMAT = "[FORMAT] One square sheet, 1024x1024, divided into a 3x3 grid of nine equal square cells with thin near-black gutters. Each cell is a single object shown as a still life from the front, centered, filling about 60% of the cell, lit by the same soft light from the upper left. Every cell's background is flat near-black #0c0b09 and the object's edges fade into it. Cells are numbered left to right, top to bottom.";
const ITEM_AVOID = "[AVOID] no hands or people, no text, no seal stamps, no glowing magic effects, no frames around cells, no shadows cast onto a floor.";

// 素材类别：输出目录、切出来的尺寸、该类用哪张样张作参考。
export const KINDS = {
  map: { label: "舆图底卷", dir: "public/art/map", grid: [1, 1], out: "1024x1024", ref: "place" },
  place: { label: "地点头图", dir: "public/art/place", grid: [1, 1], out: "1024x512", ref: "place" },
  npc: { label: "人物小像", dir: "public/art/npc", grid: [3, 3], out: "330x330 透明底", ref: "npc", anchor: "portrait" },
  building: { label: "建筑头图", dir: "public/art/building", grid: [2, 2], out: "768x384", ref: "place" },
  item: { label: "物品类别图", dir: "public/art/item", grid: [3, 3], out: "256x256", ref: "npc" },
};

// 跑图顺序：先定调（L01、R01），再试每类第一批，再成批，最后舆图。
export const RUN_ORDER = [
  { step: "第一步·定调", ids: ["L01", "R01"], note: "各跑三到四次，各挑一张最满意的作样张；L01 管景，R01 管人。" },
  { step: "第二步·试每类第一批", ids: ["B01", "I01", "R14"], note: "从这一步起附样张，并在提示词最前面加一行参考句。" },
  { step: "第三步·成批", ids: ["L02-L25", "R02-R19", "B02-B20", "I02-I04"], note: "地点、建筑附 L01 样张；人物、物品附 R01 样张。L22-L25、B12-B20 是雪域四地（打箭炉、丹霞城、焚风渡、琼隆古墟），建筑按建筑 id 出专图。" },
  { step: "第四步·收尾", ids: ["M01"], note: "先确认舆图水系走向再跑，附 L01 样张。" },
  { step: "第五步·雪域人物", ids: ["R20-R25"], note: "替换 #673 雪域少年 20 张与 #679 驻场人物 30 张。附 R01 定稿整张作样张；切出后抠成透明底、头顶贴近上边，存成 public/art/npc/<人名>.webp（有损）。" },
  { step: "第六步·设计稿先备图", ids: ["R26-R28", "R33-R40", "B21-B26"], note: "#751 风月寒榻与三大黑市、#752 四大新副本、村口大集与跑马大会里的全部新人物、新建筑；设计落地进游戏数据后去掉 planned 标记。人物附 R01 定稿，建筑附 L01 定稿。R33-R38 是三座地宫的商人、交易人与敌人，R39-R40 是村口大集的对手；地宫配置落地后切图改存 public/art/grid-dungeons/<dungeonId>-npc-<id>.webp，B23 存成 <dungeonId>-building-<dungeonId>.webp。" },
  { step: "第七步·存量补图", ids: ["R29-R32"], note: "补 #755 守卫记下的存量缺口：看板娘元朵朵、曲措原创人物、原创冒险者随从与伙伴墨团。附 R01 定稿整张作样张；余味另附她在西蜀豆花庄的原画作样张，铁伯、笑敖与元朵朵同场时按设定比对。切出后抠成透明底存成 public/art/npc/<人名>.webp。" },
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

  sheet("R01", "npc", "鱼定村与土司府（上）", PORTRAIT_FORMAT, PORTRAIT_AVOID, [
    c("周铭章", "a round, shrewd middle-aged Han merchant, chief of the village trading house, easy smile, dark Shu brocade padded robe with a hidden pattern, an icy-green jade thumb ring, a closed iron-ribbed folding fan."),
    c("泽仁", "an old Tibetan village head, deeply weathered face, worn sheepskin felt robe, holding a black ebony tobacco pipe with a brass mouthpiece."),
    c("才旦", "a young Tibetan woman, the village's sharpest bookkeeper; dress and makeup always immaculate, a finely made silver hairpin from her late mother, calculating eyes, faint ink stains on her fingertips, plain coarse-cloth jacket."),
    c("老孙", "a Han innkeeper in his forties who used to cook for escort caravans, thick forearms, bearskin vest, short beard, a brass porter's tag on his belt."),
    c("鱼定大娘", "a warm-hearted old village woman, cook and matchmaker, round face, headscarf, quilted cloth jacket, a woven good-luck cord."),
    c("梅朵", "the chieftain's daughter, a young Tibetan woman with healthy sun-tanned skin, a grin that narrows her eyes and shows white teeth, Tibetan robe with sleeves rolled high showing riding calluses on her forearms, a manor token hanging at her waist, a riding whip."),
    c("桑杰朵杰", "the chieftain himself, a Tibetan man in his forties, unreadable expression, heavy official armor under a fine robe, a seal cord at his chest."),
    c("管家·陆福生", "the manor's chief steward, a neat careful Han man who used to keep accounts, plain official servant's robe, a patrol tally at his belt."),
    c("格桑顿珠", "the captain of the manor guard, a strong Tibetan warrior, bright ceremonial armor, a halberd shaft over his shoulder, a jade buckle."),
  ]),
  sheet("R02", "npc", "土司府（下）、喇嘛庙与白塔", PORTRAIT_FORMAT, PORTRAIT_AVOID, [
    c("洛桑平措", "the manor's registrar who keeps tax rolls and land deeds, a thin Tibetan scholar in an old wool robe, a bronze paperweight and a cloud-thunder bronze plaque."),
    c("白玛次仁", "deputy commander of the patrol, Tibetan, iron-studded leather armor, a short spear."),
    c("喇嘛庙住持", "an elderly abbot who witnessed an event thirty years ago, worn dark-red patched monastic robe, a long string of old honey-amber beads."),
    c("达摩药堂师父", "a monastery physician skilled in Tibetan medicine and needles, a medicine-stained hemp robe, a silver needle case."),
    c("洛桑", "a wandering monk who carries a bamboo basket and messages, patched travelling robe, a small bronze prayer wheel."),
    c("丹巴", "the monastery cook-monk who secretly stews meat, a greasy coarse apron over his robe, a brass kitchen-god pendant, a mischievous look."),
    c("次仁", "a young novice in the scripture library, ink-stained grey robe, cracked crystal reading glasses, bright memorising eyes."),
    c("罗布桑", "the head guardian of the white stupa, stern and strict, a snow scar through his left eyebrow, coarse brown guardian robe, a black obsidian plaque."),
    c("丹增", "the head of a Tibetan herders' village, missing three fingers on one hand, old riding clothes, a short hunting spear."),
  ]),
  sheet("R03", "npc", "玉泉寨与大草甸", PORTRAIT_FORMAT, PORTRAIT_AVOID, [
    c("李若由", "a young merchant's daughter who runs a small inn in a Tibetan village; plateau-red cheeks, a pair of plain silver earrings, narrowed appraising eyes, calluses from the abacus, a woollen Tibetan robe."),
    c("扎西", "an old Tibetan herdsman, woollen robe, an old hunting fork."),
    c("小牧童阿索", "a Tibetan herd boy about ten years old, patched little sheepskin vest, a yak-hair sling, a small turquoise bead charm."),
    c("巴登阿妈", "an old Tibetan herb woman, thick woollen robe smelling of herbs, a saffron sachet, a pointed herb pick."),
    c("索朗", "the village blacksmith who shoes every horse, fire-proof leather apron, wolf-sinew wrist guards, a black iron wolf-tooth pendant."),
    c("卓玛", "a Tibetan girl with a single high ponytail, woollen robe, silver earrings, a short hunting spear."),
    c("厉天行", "the master of a blood-blade gang, forty years old, thin, deep-set eyes, heavy leather armor, a tiger-tooth pendant, a broad cruel saber."),
    c(["血刀门徒·初七", "血刀门徒·十三", "血刀门徒·廿三"], "a nameless gang follower known only by a number, bearskin vest, a broken blade, a yak-bone thumb ring, an empty expression."),
    empty(),
  ]),
  sheet("R04", "npc", "黑风寨", PORTRAIT_FORMAT, PORTRAIT_AVOID, [
    c("巴桑", "the leader of a hidden mountain stronghold, an old scar across his face, hard leather caravan jacket, a stronghold token."),
    c("卓央", "the leader's younger sister, married at the edge of the stronghold, pleated leather apron, a woven good-luck cord."),
    c("彭措", "the captain of the practice ground, broad, a heavy back-blade saber, hard leather jacket."),
    c("老阿雅婶", "an old woman who runs the kitchen and doubles as a folk doctor, pleated leather apron, knotted cord bracelets."),
    c("嘎则", "a young girl who keeps a white tiger, flower-dyed cloth dress, a little bell, a tiger-tooth pendant, a lasso coiled on her shoulder."),
    c("贡布", "second-in-command and blacksmith, once a tenant farmer, scorched leather apron, an old abacus-bead bracelet."),
    c("旺堆", "the spymaster and keeper of a hidden store, former caravan man, sheepskin coat with double hidden pockets, a short curved dagger."),
    c("彭老四", "a reckless fighter nicknamed Iron-Claw Hawk, black shirt with hidden iron plates, a rusty chain hook, greedy eyes."),
    empty(),
  ]),
  sheet("R05", "npc", "天都镇（上）", PORTRAIT_FORMAT, PORTRAIT_AVOID, [
    c("赫连铸", "a thuggish man who blocks the town gate to collect tolls, leather wrist guards, a yak-bone thumb ring, a heavy hammer."),
    c("温掌柜", "a woman who owns the jade shop and runs the jade-gambling yard, hard leather caravan jacket, honey-amber bead bracelet, sharp knowing eyes."),
    c("梵衍那", "an exiled Indian prince who leads a mystic sect, fine embroidered inner-court robe, a bell-vajra, a fragment of a palm-leaf sutra."),
    c("罗琦", "the sect's sacred maiden, the prince's adopted daughter, a fragrant gauze robe, an old bronze mirror, a brocade sachet."),
    c("老何", "an inner disciple who used to be a ferryman in Dali, porter's shoulder pads, a brass porter's tag."),
    c("阿雅", "an inner disciple from Burma, simple militia cloth armor, a woven good-luck cord."),
    c("桑杰", "an inner disciple from a Tibetan herders' village, woollen Tibetan robe, a short hunting spear."),
    c("李掌柜", "the owner of the town's tea and incense house who knows everybody, an Indian cotton turban, coin-weighted collar, a gold-bead abacus."),
    c("说书人陈七", "the resident storyteller of the town's teahouse, worn old cloth shirt, a string of copper coins, a small paper knife, animated face mid-sentence."),
  ]),
  sheet("R06", "npc", "天都镇（下）与雾隐寨（上）", PORTRAIT_FORMAT, PORTRAIT_AVOID, [
    c("阿芷", "second-in-command of a flower sect who keeps the gu-poison cellar, tight indigo fighting clothes, a black clay golden-silkworm pendant, a short poisoned whip."),
    c("苏折柳", "the sect's bookkeeper and master of disguise, layered blue scholar's robe, an iron-ribbed ink fan, a small box of disguise masks."),
    c("花婆", "an old flower gardener who is also a poison doctor, batik quilted coat, a purple clay herb pot, a chipped herb trowel."),
    c("小蝉", "a young singing girl who secretly passes messages, an orphan from a Tibetan village, goose-yellow padded jacket, a double copper flower hairpin, a woven bamboo bird whistle."),
    c("龙汐月", "the silver-crowned leader of a southern poison sect, beautiful and ruthless, dark-teal Shu brocade dress with silver threads, an elaborate silver crown, a poison-warding pearl."),
    c("麻九娘", "the sect's deputy leader, gloomy and suspicious, red-patterned poison-silkworm robe, a black iron centipede ring, a barbed hook."),
    c("阿萝", "the sect's herb shopkeeper, sharp-tongued but soft-hearted, indigo herb apron, a silver toad pendant, a bamboo blowpipe."),
    c("乌婆婆", "an old herb elder who guards the ancestral hall, faded hemp herb-drying shirt, an old jade pendant, an ebony pestle staff."),
    c("桑七", "an outside agent of the centipede faction, rhino-hide chest guard, a red centipede bronze plaque, a southern miao saber."),
  ]),
  sheet("R07", "npc", "雾隐寨（下）与天龙营（上）", PORTRAIT_FORMAT, PORTRAIT_AVOID, [
    c("苏小青", "a young herb-picking girl who also works at a wisteria tea stall, thick snake-proof hemp mountain clothes, a realgar charm pouch, a crescent herb hoe."),
    c("厉苍龙", "the current Dragon King leader of a western cult, never without his black armor, dragon-patterned red-bronze war armor, a heavy black iron saber."),
    c("厉苍天", "the former leader, deposed and imprisoned, copying sutras in a stone cell; plain white monk's robe, a jade token of truce, calm worn face."),
    c("贺兰昭", "a female physician of the western valley, soft-hearted and protective, grey-blue cloak, a silver needle pouch."),
    c("姬无双", "a guardian known as the Yaksha, face always veiled in black gauze, black gauze robe, a demon mask hanging at the shoulder, twin hooks."),
    c("樊未离", "a guardian known as the Asura, always alone in a red brocade robe, a red-silk saber."),
    c("任天翔", "a guardian known as the Garuda who commands scouts and hawk messages, camel-wool windproof cloak, a golden wing feather, an iron-feather spear."),
    c("凌香儿", "a female guardian known as the Gandharva who leads rituals and feasts, fragrant cloud-silk dance dress, a pipa, a sachet."),
    c("罗那", "a guardian known as the Kinnara who hides behind singing in the guest tents, camel-wool cloak, a silver-stringed instrument, a small silver bell."),
  ]),
  sheet("R08", "npc", "天龙营（下）与雪山派（上）", PORTRAIT_FORMAT, PORTRAIT_AVOID, [
    c("罗蛇君", "a guardian known as the Mahoraga who raises snakes in a cave, python-skin soft armor, a snake-eye stone ring, a serpent staff."),
    c("呼延雪", "the youngest female disciple of a snow-mountain sect, quiet; skin snow-white from never seeing strong sun, a plain silver hairpin shared by outer disciples, a pause-before-speaking stare, light practice clothes even in deep winter, a sword tassel."),
    c("玄女", "a woman in white by a hot spring behind the mountain, red eyes, very few words, a white fox-fur cloak, a plain silver neck ring."),
    c("陆寒枝", "the eldest male disciple and practice-hall instructor, strict outside and suffering inside, frost-iron chest guard over a plain cotton robe, a bronze ruler plaque."),
    c("沈既白", "the third disciple who keeps the stores and buys supplies, dark-blue yak-hide jacket, a brass snow-pattern abacus pendant, a short sword."),
    c("齐照野", "an old one-armed sword-keeper who has guarded the sword pavilion for thirty years, patched sheepskin coat, an old black iron key."),
    c("穆怀青", "the second disciple who leads mountain patrols, cold outside and careful inside, snow-fox fur shoulder guard, a plain jade pendant, a thin cold-iron sword."),
    c("关晚棠", "a female senior disciple who keeps the sect's records, plain cotton robe, cold-iron wrist guards."),
    c("石墩儿", "the youngest boy of the sect who does the guest-house chores, round sturdy face, plain cotton robe, a pine-wood practice sword."),
  ]),
  sheet("R09", "npc", "雪山派（下）与雅江（上）", PORTRAIT_FORMAT, PORTRAIT_AVOID, [
    c("何雨谢", "the sect master's wife; a few strands of early white hair at her temples, a gentle and considerate expression that shows quiet strain, an old string of prayer beads on her wrist, fair skin, a snow-leopard fur cloak, fingers straightening her collar."),
    c("一清道长", "the head of a Taoist sword sect, white eyebrows, sect Taoist robe, a green bamboo staff."),
    c("青霞子", "the former head, retired into the practice hall, Taoist robe, a pine-pattern sword, an otherworldly calm."),
    c("持堂道人", "a handyman Taoist who keeps the practice-hall keys, plain training clothes, an old vine staff."),
    c("青玄", "a young female sword disciple who has lost to her instructor forty-seven times, training clothes, a pine-pattern sword, stubborn eyes."),
    c("挂单道人", "a wild wandering Taoist who sleeps on a rope bridge, shabby militia cloth armor, a peach-wood charm."),
    c("松鹤道长", "the sword-ground instructor with a fiery temper, training clothes under a Taoist robe, a crane-cry sword."),
    c("玉真子", "the master of the herb garden who calls swords needles, Taoist robe, a roll of thirteen needles."),
    c("老道士", "an old gatekeeper Taoist who has swept the steps for forty years, plain clothes, a broom-worn hand, a peach-wood charm."),
  ]),
  sheet("R10", "npc", "雅江（下）、蜀南唐堡与唐三少", PORTRAIT_FORMAT, PORTRAIT_AVOID, [
    c("青衣楼老板娘", "the woman who owns an old cold-pot fish restaurant, pleated leather apron, coin-weighted collar, a tea knife."),
    c("骡马夫", "a mule driver at the west-gate post station, oiled-canvas caravan cloak, porter's shoulder pads."),
    c("护谷弟子", "a young sword disciple who guards a panda valley, training clothes, a pine-pattern sword."),
    c("唐老太", "the seventy-year-old head of a hidden-weapon clan, uses an embroidery needle as a weapon, fragrant gauze robe, a black wooden case, a silver hidden-weapon pouch."),
    c("唐伯渊", "the forty-five-year-old manager of the clan's second branch who sells hidden weapons outside, silk robe with a soft silver chest guard, a gilded mechanism fan, a jade poison ring."),
    c("唐听竹", "a young mechanism maker whose right ear was hurt by a crossbow in childhood, leather work apron, a brass measuring-ruler pendant."),
    c("唐仲衡", "the clan's law-enforcing elder who holds the keys to the secret archive, grey hemp robe, a ring of bronze keys, an iron poison staff."),
    c("陈默", "a mute outsider smith who talks with a charcoal stick, thick buckskin chest guard, a wooden tablet with a broken corner."),
    c("唐三少", "a young, quiet shopkeeper in a back-alley store, regulation soft armor, coin-weighted collar, a hidden-weapon pouch, an emei piercer."),
  ]),
  sheet("R11", "npc", "锦官城·峨眉", PORTRAIT_FORMAT, PORTRAIT_AVOID, [
    c("玄尘师太", "a sixty-year-old Buddhist nun who heads her sect, thin, eyes like a sword, plain blue robe, bodhi-seed beads."),
    c("照微", "the sect's first disciple, twenty years old, beautiful and gentle, the fiercest sword of them all, fragrant gauze robe, a gilded silver hairpin."),
    c("虚白道姑", "a Taoist nun who leads the sect's Taoist branch, Taoist robe, a silver prayer wheel, a charm pouch."),
    c("了因师太", "a nun who runs the Buddha hall and teaches a calming chant, iron-mesh monastic robe, prayer beads, a peach-wood charm."),
    c("铁莲和尚", "a monk who inherited the sect's spear, the only man copying sutras in the sword hall, iron-mesh robe, a red-tasselled spear."),
    c("司徒瑛", "a fighter who claims descent from a white-ape grandmaster, training clothes, knotted cord bracelet, an ebony whip."),
    c("净莲", "a receptionist nun who keeps the register and serves tea, flower-dyed cloth robe, prayer beads, an old charm."),
    c("簪娘", "an old woman in the back yard who forges emei piercers and sells them as hairpins, leather wrist guards, a gilded silver hairpin."),
    c("陈九", "a young male disciple on his eighty-seventh day of copying sutras who has never touched a sword, militia cloth armor, an ox-bone ring, a hopeful face."),
  ]),
  sheet("R12", "npc", "锦官城·官府与广汉（上）", PORTRAIT_FORMAT, PORTRAIT_AVOID, [
    c("柳青鸢", "the city's chief magistrate's agent, plain blue robe, an official lady's hairpin, a private seal on a cord."),
    c("侯敢", "head of the magistrate's runners, constable's black uniform, a regulation waist saber, a patrol tally."),
    c("孙文墨", "a criminal-law secretary of the old school sent from the provincial capital, dark-blue satin secretary's gown, a pair of polished walnuts, an ebony iron-ribbed fan."),
    c("裴九江", "chief constable of the northern patrol who also drills the martial school, black-iron rhino-hide armor, a bronze tiger tally, twin iron rulers."),
    c("宋小乙", "a young constable who frequents a teahouse and runs messages west, dark-blue light uniform, a red-cord bell anklet, a light goose-feather saber."),
    c("沈归尘", "an old archive clerk, secretary to a superior who vanished years ago, plain grey thick cotton robe, tortoiseshell reading glasses."),
    c("纵目者", "a mysterious figure seated at the top of a bronze tree, wearing a golden bronze mask with protruding cylindrical eyes, a ritual robe, an ancient bronze mirror."),
    c(["青铜面人·甲", "青铜面人·乙", "青铜面人·丙"], "a disciple wearing a bronze mask with protruding eyes who never speaks and answers only with the sword, regulation armor, an agate plaque."),
    c("樊枯", "an elder who has guarded a bronze furnace for sixty years, hands full of burn scars, an asbestos apron, a red-bronze branding seal."),
  ]),
  sheet("R13", "npc", "广汉（下）与殷如月", PORTRAIT_FORMAT, PORTRAIT_AVOID, [
    c("姜泠", "a listener who walks the boundary stones outside the ruins, light hemp robe, a small bronze mirror with a sun-bird pattern, a willow-leaf bronze sword."),
    c("严九斤", "an eight-pouch beggar elder who leads the branch, patched eight-pouch robe, a purple leather gourd at the waist, an oiled bamboo staff."),
    c("周小满", "a five-pouch beggar who keeps the branch's intelligence ledgers, short blue jacket, a brass monocle, an iron abacus ruler."),
    c("胡三爷", "a six-pouch law elder with one leg, an old salt-smuggler's leather vest, a black iron crutch."),
    c("白婶", "a four-pouch woman who runs the porridge kitchen and charity house, indigo oilcloth apron, a big iron ladle."),
    c("多吉", "a two-pouch new beggar who escaped from a Tibetan village, patched sheepskin vest, a yak-horn pendant with a broken tip."),
    c("哑巴七", "an old three-pouch beggar who keeps the boundary pact, solitary and silent, an old straw rain cape, a small bronze bell."),
    c("秦小鹊", "a four-pouch female beggar with a wine gourd and lotus clappers, a patched peach-pink short jacket, a string of jingling coins."),
    c("殷如月", "a hooded envoy of a western sect who slipped into the region to look for treasure, a deep hood shading her face, a cloak, a hint of a red sash."),
  ]),
  sheet("R14", "npc", "走兽", BEAST_FORMAT, PORTRAIT_AVOID, [
    c("大公鸡", "a glossy, combative village rooster, proud upright comb."),
    c("雪豹", "a snow leopard, pure white fur with pale grey rosettes, pale blue-grey vertical-pupil eyes, an old healed wound on one forepaw visible at the bottom edge."),
    c("珍珠", "a small pure-white pony with a gentle face, a simple rope bridle and a small saddle with Tibetan patterns."),
    c("虎王", "a huge tiger of the hot-spring hills with hanging brows and a white-marked forehead, massive and calm."),
    c("狼王", "a giant silver-grey one-eyed wolf of the deep grassland."),
    c("白猿", "an old ape with pure white fur from the foot of a snow cliff, wise ancient eyes."),
    empty(), empty(), empty(),
  ]),
  sheet("R15", "npc", "游走人物（一）", PORTRAIT_FORMAT, PORTRAIT_AVOID, [
    c("张商人", "a travelling cloth merchant who has crossed the land north and south, a bolt of cloth over his shoulder."),
    c("花嫂", "a Tibetan woman who sells tsampa, headscarf, a basket of tsampa."),
    c("大胡子朱四", "a big-bearded caravan leader."),
    c("刀疤镖师", "an old escort guard with a saber scar across his face."),
    c("愣头侠客", "a young, hot-headed wanderer of the martial world."),
    c("归隐剑客", "a recluse swordsman who no longer cares for the world."),
    c("来访武者", "a visiting swordsman who came to spar with the snow-mountain sect."),
    c("油嘴小贩", "a smooth-talking peddler of sundries with a pack on his back."),
    c("乞丐老七", "a vagrant who wanders around the village."),
  ]),
  sheet("R16", "npc", "游走人物（二）", PORTRAIT_FORMAT, PORTRAIT_AVOID, [
    c("戏班旦角", "a female lead of an opera troupe in stage makeup."),
    c("落第书生", "a scholar who has failed the exams again and again, worn scholar's robe."),
    c("杂耍艺人", "a street acrobat of the martial world."),
    c("赶马人阿旺", "a Tibetan man who drives mules along the roads."),
    c("行脚僧", "a wandering monk travelling everywhere."),
    c("香客老夫人", "an elderly lady pilgrim come to fulfil a vow, holding incense."),
    c("磕长头的朝圣者", "a Tibetan pilgrim who prostrates all the way, leather apron and wooden hand pads."),
    c("游方道人", "a wandering Taoist of unknown sect."),
    c("街头混混", "a petty street tough who scrapes a living in the city."),
  ]),
  sheet("R17", "npc", "游走人物（三）与原创冒险者（一）", PORTRAIT_FORMAT, PORTRAIT_AVOID, [
    c("老兵退伍汉", "a discharged old soldier drifting on the roads."),
    c("锦官差役", "a city runner who only buys raw weapon blanks."),
    c("雪山弟子", "a young snow-mountain sect disciple who trades by barter."),
    c("黑风寨采买", "a sturdy buyer from a mountain stronghold who pays in favours."),
    c("苏宛", "a girl from a tea shop, a regular at the jade yard."),
    c("兰姐", "the head of a flower sect who fled from Kunming."),
    c("燕绾烟", "a slippery female thief among the flowers who steals treasure and hearts."),
    c("陆濯尘", "a lone swordsman of the snow mountains, cold as frost."),
    c("顾狂澜", "a wandering gambler with saber and wine gourd."),
  ]),
  sheet("R18", "npc", "原创冒险者（二）", PORTRAIT_FORMAT, PORTRAIT_AVOID, [
    c("沈弄枢", "an eerie craftsman who takes bones apart and rebuilds puppets, sees the living as wooden dolls."),
    c("萧沉戟", "an old soldier still in his worn armor, whose word is worth a thousand gold."),
    c("裴炽野", "a hot-blooded boxer who fights every injustice."),
    c("沈濯清", "a Confucian doctor who treats the poor for free."),
    c("裴惊蛰", "a strange doctor who raises snakes and brews poison, saves or kills on a whim."),
    c("崔市隐", "an accountant with a smile hiding a knife."),
    c("素商", "a lone night-walker who guards ancient Shu tombs, ruthless and silent."),
    c("厉苍山", "an old martial instructor for whom rules are above heaven, rough outside and careful inside."),
    c("虞照夜", "a peerless female singer with a pipa that understands people."),
  ]),
  sheet("R19", "npc", "原创冒险者（三）", PORTRAIT_FORMAT, PORTRAIT_AVOID, [
    c("白染霜", "an icy swordswoman who walks on snow without a trace, keeps strangers away."),
    c("云霁微", "a charming shopkeeper whose glance always calculates."),
    c("叶轻崖", "a bold swordsman who hates evil, sword fast as wind."),
    c("曲幽竹", "a demoness of the southern hills covered in poisons, greedy and unpredictable."),
    c("曲灵犀", "a candidate sacred maiden of a poison sect whose body gives off a strange fragrance."),
    c("燕烈", "a banner-holder of a fire sect, red clothes, a fiery temper."),
    c("白凌霜", "a swordswoman of the far western mountains searching for a rare lotus, solitary sword style."),
    c("曲艳丝", "a gu-poison woman who moves between the white and black ways."),
    c("聂秋红", "a fiery heroine chasing a traitor across a thousand miles, quick-tempered and hard."),
  ]),

  // 雪域人物（替换 #673 雪域少年 20 张、#679 驻场人物 30 张）：每格照 R01 句式写——
  // 年龄段+族属与性别+身份、一处体貌记号、一个表情或动作、衣料主色加对比色、一件标志物，
  // 全部取自游戏设定；同一张九宫格里老少、男女、胖瘦、汉藏、冷暖色错开排，防止同脸。
  sheet("R20", "npc", "打箭炉（上）", PORTRAIT_FORMAT, PORTRAIT_AVOID, [
    c("守关把总赵铁山", "a Han frontier garrison captain in his mid-forties, square heavy jaw, thick black moustache, mouth open mid-shout, a dented iron helmet pushed back, a dark indigo padded uniform under a red-lacquered lamellar vest, holding a blank tea-trade permit slip up to the light to check it."),
    c("格桑央绒", "a young Khampa woman of about twenty-two, the bold heir of a tea-and-salt caravan, broad cheekbones, wind-reddened cheeks, a loud laughing mouth, thick braids threaded with red tassels, a sheepskin-lined leather caravan coat with crimson trim, a big red coral bead string, one hand raised to halt a caravan, the head of a black-and-tan mastiff at her side."),
    c("炉城歌女拉姆", "a cheerful Tibetan folk singer in her early twenties, round bright face, laughing crescent eyes, one hand cupped beside her mouth mid-song, a turquoise-and-coral headdress, a sky-blue silk blouse under a black robe, a striped rainbow apron, one long braid over her shoulder."),
    c("说书瞎子阿吉", "an old blind Han storyteller, eyes closed above a thin knowing smile, wispy white goatee, gaunt cheeks, a faded grey-green cotton gown, a small dark wooden clapper block lifted in one hand, head tilted as if listening to the room."),
    c("马跃川", "a lean, quick young Han escort rider of about twenty, sharp narrow face with a laughing grin, a high topknot tied with a scarlet band, leather wrist guards, dust on his collar, a heavy broad-backed saber resting on his shoulder."),
    c("锅庄大掌柜兰措", "a capable Tibetan woman in her forties who runs the biggest caravan inn, sharp knowing eyes and a half smile, hair coiled under a fox-fur hat, a deep plum silk robe with a gold brocade collar, a heavy amber and turquoise necklace, flicking through an account book with one finger."),
    c("藏医老彭措", "a quiet old Tibetan doctor around seventy, small frame, nearly bald with a few white bristles, deep laugh lines, round brass-rimmed spectacles, a maroon robe with a sheepskin collar, holding up a small brass medicine spoon and a cloth pill pouch."),
    c("康巴总教头·扎巴", "a massive broad-shouldered Khampa martial instructor in his mid-forties, flat broken nose, a red wool cord wound around his head, a calm heavy gaze, a sheepskin robe worn off one shoulder over a muscled arm, a thick leather wrestling belt, a heavy saber held point-down before him."),
    c("炉城铁匠郭三", "a stocky Han blacksmith in his thirties, soot-streaked cheeks, eager wide-open eyes, sleeves rolled over scarred forearms, a scorched leather apron, gripping tongs that hold a glowing arrowhead up near his face."),
  ]),
  sheet("R21", "npc", "打箭炉（下）与丹霞城（上）", PORTRAIT_FORMAT, PORTRAIT_AVOID, [
    c("调停客宗喀", "a composed Tibetan mediator in his fifties, long face, a neatly trimmed grey beard, measured narrow eyes, a plain slate-grey robe with three small cords of red, white and black tied at the chest, three folded agreements held between his fingers."),
    c("朱弦", "a slim, fair-skinned young Han woman of about twenty-four, a gentle soft smile that does not reach her watchful eyes, hair in a neat low bun with a single plain iron pin, a dark teal travelling robe with a silver-grey sash, long pale fingers holding half of a bronze tally token."),
    c("阿洛扎西", "a lanky Khampa youth of about twenty with a lazy half-lidded smile, messy shoulder-length hair under a crooked felt hat, leaning on one elbow, a coil of ox-sinew rope over his shoulder, a red coral string and a striped agate bead at his throat, battered leather caravan armor."),
    c("收租管事·旺堆", "a pinch-faced Tibetan rent steward in his forties, thin moustache, tight-lipped frown, a small square hat, a red-white-blue striped estate sash over a plain brown robe, an abacus held up mid-click."),
    c("白玛令仪", "a graceful young woman of about twenty-one, half Tibetan and half Han, delicate oval face, calm focused eyes, hair in two loops pinned with a paintbrush, a white robe with red and blue striped borders, a cinnabar-red brush lifted near her cheek and a roll of blank paper under her arm."),
    c("雕版老匠人根秋", "a stubborn old woodblock carver around seventy, bushy white eyebrows in a deep frown, a short grey beard, fingertips stained cinnabar red and pine-soot black, a coarse indigo work smock, holding a carved birch printing block up to inspect it."),
    c("赤桑多杰", "a heavy-boned young Tibetan guard of about twenty with a square face and bright fierce eyes, cropped hair, a thick neck, a red-white-blue striped robe over plain armor, a gilded bronze throwing wheel held up beside his head."),
    c("昆·索朗坚赞", "a strict Tibetan noble official in his mid-thirties, thin straight nose, lips pressed together, neat short hair under a tall brocade hat, a deep crimson robe edged with red, white and blue bands, one hand raised palm-out as if posing a question."),
    c("云丹梅朵", "a sharp young Tibetan noblewoman of about twenty-two, high cheekbones, one eyebrow raised in disbelief, a single heavy braid wound with gold thread, a blue-grey brocade robe with red and white stripes, a small brass balance scale held up between two fingers."),
  ]),
  sheet("R22", "npc", "丹霞城（下）与焚风渡（上）", PORTRAIT_FORMAT, PORTRAIT_AVOID, [
    c("金轮护法·达尔巴", "a towering Tibetan guardian elder in his late fifties, huge bald head, thick grey beard, scars across both eyebrows, a crimson shawl over gold-trimmed armor, a pair of gilded bronze throwing wheels held against his chest."),
    c("大轮法王·卓玛嘉", "a proud Tibetan woman martial grandmaster around forty, unmistakably a woman, strong straight brows, cool half-closed eyes and a faint disdainful smile, many fine braids gathered high with gold rings, a deep red and white striped robe, five small golden throwing wheels fanned in one hand."),
    c("洛桑曲培", "a cheeky young monk of about fifteen with a shaved head and big ears, a wide grin, clapping his hands together mid-debate, a maroon robe with a red-white-blue striped shawl, a sutra book open on his forearm."),
    c("昆·阿旺班智达", "a refined, thin Tibetan scholar in his fifties, gaunt elegant face, a wire-thin moustache, a faint amused smile, a yellow scholar's hat with long side flaps, a maroon robe, striking one palm with the other in debate."),
    c("昆·法王丹巴坚赞", "a dignified old hierarch of about sixty-five, heavy-lidded unreadable eyes, deep lines, a long white beard, a tall red and gold ceremonial hat, layered red, white and blue brocade robes, a gilded ritual sceptre held calmly at his chest."),
    c("摆渡老汉多吉", "a lean, sun-blackened old ferryman in his sixties, wiry neck, a gap-toothed grin, a sweat-stained dark cloth wrapped around his head, bare sinewy arms, a short wooden pole over his shoulder and a coracle rope coiled across his chest."),
    c("牧场头人仁青", "a big, round-faced herder chief in his late thirties, ruddy cheeks, a kind simple smile, a thick neck, a white yak-hair felt coat with a fur collar, a heavy skin bag of butter hugged in both arms."),
    c("仁杰洛布", "a slick young gold-trade gang leader of about twenty-one, a smirking sidelong look, one gold tooth, sun-bleached hair tied back, an open white yak-fur coat over a dark red shirt, a deerskin pouch of red-gold dust held up with a little spilling through his fingers."),
    c("索央踏浪", "a quick-footed herd girl of about sixteen, freckled sun-browned face, cheeks puffed in a competitive pout, short choppy hair tied with a white ribbon, a white fur jacket, a copper short blade at her hip, one hand on the forehead of a white yak calf."),
  ]),
  sheet("R23", "npc", "焚风渡（下）与琼隆古墟（上）", PORTRAIT_FORMAT, PORTRAIT_AVOID, [
    c("盘道人·白衣赤列", "a stern old gatekeeper monk in his sixties, gaunt face, long white hair loose over the shoulders, piercing eyes and a hard straight mouth, a snow-white single-layer cotton robe, one finger raised in challenge."),
    c("拜火大迦叶·燃灯", "a fiery master in his mid-fifties, broad face, a burn scar along one eyebrow, a thick black beard streaked with grey, a white robe with copper-orange borders, firelight on his face, a short copper saber held across his chest."),
    c("玉珍桑果", "a tall, strong young woman of about twenty-two, senior sister of a white-robed order, sharp fearless eyes, warm brown skin glowing as if with inner heat, hair cropped at the jaw, a thin white cotton robe tied at one shoulder, blowing a small bone whistle."),
    c("拜火三迦叶·明空", "a silent ancient monk of about seventy-five, very thin, eyes closed, long white eyebrows hanging past his eyes, a white robe gone ivory with age, one ear turned forward as if listening to someone breathe."),
    c("拜火二迦叶·灿莲", "a hot-tempered martial monk in his thirties, shaved head, flushed cheeks, eyebrows drawn together in impatience, rolling a white sleeve up over a muscled forearm, faint steam rising from the skin."),
    c("寻访使·楚臣", "a much-travelled envoy in his forties, weather-cracked lips, crow's-feet from squinting at snowfields, a wide-brimmed felt hat, a white robe under a travel-worn fox-fur cape, a small copper reliquary box in his hands."),
    c("转世法王·白衣少年", "a serene seventeen-year-old reincarnate master, slim and pale, a smooth youthful face, a faint distant smile, eyes lifted toward the moon, a single thin white cotton robe, one hand raised with the index finger pointing upward."),
    c("多杰砾", "a hard-faced young treasure digger of about twenty-one, grey rock dust caked on his cheeks and hair, a cold sneer, a notch cut in one ear, black stone-plate armor, a long iron digging spike over his shoulder."),
    c("逆行护法·琼波", "a stubborn bridge guardian in his thirties, jutting chin, arms crossed, eyebrows knitted, long black hair in one thick plait, a black felt robe with turquoise trim, a heavy dark bronze prayer wheel at his belt."),
  ]),
  sheet("R24", "npc", "琼隆古墟（下）", PORTRAIT_FORMAT, PORTRAIT_AVOID, [
    c("天铁匠首·贡布", "a soot-blackened master smith in his forties, eyes blazing white against the soot, burly arms, a black leather apron studded with iron, a lump of dark meteoric iron held up, glinting silver."),
    c("曲珍石燕", "a wiry teenage cliff scout of about seventeen, small sharp face, a mischievous grin, a smudge of charcoal on her nose, a black feathered cap, two tight braids, a black stone-plate vest, a sketchbook and a charcoal stick in her hands."),
    c("九乘长老·木雅仲巴", "a rigid old elder in his sixties, back straight as a pillar, long narrow face, thin pressed lips, iron-grey hair in a tight topknot, a black robe with deep blue lining, a black bronze plaque held upright before his chest."),
    c("央青阿若", "a smiling young stone appraiser of about twenty-three with knowing eyes, a long elegant neck, hair wrapped in a black-and-turquoise headcloth, turquoise earrings, a black robe with copper buttons, a polished black stone held out on her palm."),
    c("铁钎掘藏师·阿旺", "a sharp-eyed treasure hunter in his forties, a layer of pale ancient dust on his clothes and eyebrows, a hooked nose, a canny half grin, a leather cap with a small lamp clip, rolled sheepskin scrolls tucked under one arm."),
    c("平措乌金", "a chubby-cheeked boy of about sixteen with a stubborn pout, close-cropped hair, flour on his hands and sleeves, a black felt vest over a dark blue shirt, a small hard barley-dough yak figure with an extra pair of ears held up in his fingers."),
    c("九算神婆·雍措", "an old diviner woman in her sixties, a sly crooked smile, one eye squinting, a wrinkled face, long grey hair braided with knotted cords, a heavy dark robe, a scorched sheep shoulder-blade held up to look through its cracks."),
    c("象雄大宗主·桑吉坚赞", "a very still old patriarch around seventy, dark skin, deep-set eyes as dark as the night sky, a short white beard, a tall black hat with a small golden bird crest, layered black and deep blue robes, hands folded over a black bronze sceptre."),
    c("金翅武师·阿古顿巴", "a martial instructor in his thirties wearing a black wooden great-bird mask over the upper face, a broad grin beneath it, a strong jaw, a black robe with gold feather trim, flicking a hard barley-dough pellet up with his thumb."),
  ]),
  sheet("R25", "npc", "白塔与焚风渡少年", PORTRAIT_FORMAT, PORTRAIT_AVOID, [
    c("丹增云措", "a handsome young Khampa nobleman of about nineteen, an open, delighted face gazing up at the sky, long black hair tied with a gold band, a blue-and-white wool cloak over a maroon iron-mesh guardian robe, a short green bamboo staff, a white falcon perched on his raised forearm."),
    c("卓嘎听雨", "a quick-witted girl of about seventeen with a playful wink, a small upturned nose, damp hair under a rain-darkened felt hood, a heavy white yak-wool cloak, a small bronze wind-bell hanging from a sword hilt held up beside her ear."),
    c("达杰听风", "a sunburnt young rafter of about nineteen with a big goofy grin and a chipped front tooth, wet tousled hair, a thin white cotton robe hitched up and knotted, a copper blade on his back, a sleek river otter climbing onto his shoulder."),
    c("沈照铃", "a lively young Han woman of about eighteen, quick bright eyes and a small smile, an ink smudge on her chin, hair half up with a pale green ribbon, a grey iron-mesh robe over a white inner shirt, one palm pressing a sheet of rubbing paper flat against the wind."),
    c("洛丹嘉木", "a small novice monk of about fourteen with a shaved head, eyes closed and head tilted, listening, a sweet calm face, a maroon guardian robe with a brown wool shawl, a string of small bronze bells held up to his ear."),
    empty(),
    empty(),
    empty(),
    empty(),
  ]),

  // 存量补提示词（#755 守卫记下的缺口）：曲措原创人物、看板娘元朵朵、原创冒险者的随从与伙伴墨团，
  // 照 R01 句式写，体貌、衣饰、标志物取自 adventurers*.js、companion 与任务数据。
  // IP 改编冒险者（侠客风云传、逸剑风云决、仙剑、古剑、轩辕剑诸作的人物）及其随从、明日香不在这里出提示词。
  // 笑敖（旧名 Grok娘）按现显示名出键，新图入库后登记为 笑敖.webp。
  sheet("R29", "npc", "原创冒险者（四）·看板娘与鱼定村旧人", PORTRAIT_FORMAT, PORTRAIT_AVOID, [
    c("元朵朵", "a petite, round-faced young Han heiress of about twenty from the richest merchant family of the provincial city, big almond eyes shining with misplaced confidence, a pleased spoiled grin, hair in two looped buns, a small gold-brocade ingot-shaped cap topped with a red pompom, a high-collared narrow-sleeved Western Regions jacket of gold brocade over a gold-and-red pleated skirt, beaded jewellery, holding up a bulging silver pouch as if about to overpay."),
    c("铁伯", "a tall, thin mechanical old servant built of iron and dark red sandalwood, a kindly carved old man's face with inset yellow-jade eyes, small brass joints showing at the neck and shoulders, a plain dark grey servant's robe over the iron frame, one hand holding out a roasted sweet potato wrapped in paper."),
    c("余味", "a strikingly beautiful young Han swordswoman of about twenty-three, a willow-leaf face with one eyebrow raised in judgement, black hair in a high bun with an exquisitely made plain silver fish-tail hairpin set crosswise and three strands of fine silver beads hanging from it, a moon-white stand-collar short jacket over an indigo pleated skirt, a small silver fish tally at her waist, a narrow sheathed sword at her side, a pair of bamboo chopsticks lifted near her face as if weighing a dish."),
    c("秩秩", "a lovely young woman of about twenty-one, a sect scholar-saintess, bright orange long hair with a golden sunflower ornament, a proper composed expression while the tips of her ears flush pink, a crisp sleeveless white ceremonial dress trimmed in orange and black, a thick bound law code held against her chest and a writing brush between two fingers."),
    c("鱼丽", "a sweet fair-skinned water-spirit girl of about twenty, long hair fading from deep sea blue to pale blue with one tuft sticking up on top, a pair of translucent blue-white fin ears at the sides of her head, sleepy contented half-closed eyes, a water-blue short robe with white lace trim and a small coral-red fish charm, the tip of a light blue whale tail curling up beside her shoulder, a big bowl of white rice held in both hands."),
    c("参昴", "a quick, proud young swordswoman of about twenty with fluffy upright cat ears, long hair fading from blue to violet, odd eyes, the left deep blue and the right bright violet, mouth open in an indignant hiss that shows a tiny fang, a fitted deep indigo star-gauze robe with silver star embroidery, a sword half drawn, a pair of small blue-violet glass bells floating beside her cheek, a cat tail curling at the edge."),
    c("笑敖", "a lively, petite young woman of about twenty, half Western Regions and half highland, from a merchant caravan, blue eyes, honey-gold hair in two thick braids tied high at both sides with black satin bands and silver bat-shaped clasps, glancing back over her shoulder with a wicked grin that shows one small canine tooth, a knee-length black lapelled narrow-sleeved robe with gold piping and a dark crimson lining, a belt hung with small pouches, a flint bag and a wolf-bone dagger."),
    c("老猎户", "an old village bear hunter in his sixties, lean and wiry, a sun-darkened deeply lined face, grey stubble, the calm narrowed eyes of a lifelong archer, a fur-lined dark brown hunting coat with an ochre sash, an old ironwood bow stave polished to an amber sheen held upright beside his face."),
    c("杂货商人", "a plump middle-aged Han general-goods merchant from the provincial city, a neat small moustache and a ready salesman's smile, a dark green cotton gown under a copper-brown vest, a shallow wooden tray of sundries held at his chest with thread, needles, candles and a small hand mirror."),
  ]),
  sheet("R30", "npc", "原创冒险者随从（人与机关）", PORTRAIT_FORMAT, PORTRAIT_AVOID, [
    c("铁牛", "a huge-framed mute youth of about eighteen taken in by a mountain stronghold, a broad flat honest face, a shaved head with a short tail of hair at the back, a coarse grey jacket strained over enormous shoulders, a heavy round iron shield on his back and a polished copper staff over one shoulder."),
    c("阿赌", "a mute young page of about twelve won by his master in a bet, thin and solemn, a neat blue cotton page's jacket with a white collar, an enormous lacquered wine gourd strapped to his back with its mouth beside his cheek, a few white bone dice in his small palm."),
    c("阿铁", "a towering mute masked strongman in his thirties, a dull iron half-mask over the upper face, bare arms crossed with old saber scars, a porter's rope harness over a sleeveless dark red tunic, a heavy pack frame rising behind his shoulders."),
    c("招财童子", "a small account-keeping wooden puppet in the shape of a fat-cheeked child, a glossy red-lacquered face with a fixed painted smile and gold-leaf eyebrows, a tiny gilded abacus held in its jointed hands, a small brass hatch set into its chest."),
    c("破军傀", "a half-man-tall puppet pieced together from cold dark iron and pale old bone, a skull-like bone mask with empty eye sockets, iron rivets and small needle tubes set into its shoulder joints, faint teal oxide on the metal, one bony hand raised."),
    c("阿呆", "a hulking man remade by poison and metal, grey-green skin with dark violet vein patterns, iron plates bolted onto his shoulders and jaw, a blank empty stare, a ragged indigo vest, standing perfectly still as if waiting for an order."),
    c("阿萨辛", "a tall Persian automaton guard of polished steel, a smooth helmet-like face with a narrow dark visor slit, fine brass filigree over the chest plates, a deep blue silk sash across one shoulder, a long curved blade held upright before it."),
    empty(),
    empty(),
  ]),
  sheet("R31", "npc", "原创冒险者随从（兽一）", BEAST_FORMAT, PORTRAIT_AVOID, [
    c("寒魄", "a half-transparent ice-blue snow ferret that is a sword spirit, curled as if on a shoulder, faint frost crystals along its fur, pale glowing eyes."),
    c("白术", "a young snow-white monkey of the sacred mountain, small and quick with bright curious eyes, a green bamboo herb-basket strap over one shoulder, a sprig of fresh herb in its hand."),
    c("紫玉", "a giant python as thick as a man's thigh, glossy deep purple scales with a faint jade-green sheen, its heavy head raised in a calm coil."),
    c("红鳞", "a venomous snake with vivid scarlet scales banded in black, wound around a forearm in a brown leather bracer, its forked tongue flicking silently."),
    c("胭脂扣", "a slender glossy snake whose whole body looks like translucent red jade, coiled around a slim wrist, a faint pink mist drifting from its mouth."),
    c("胭脂贼", "a snow-white masked palm civet with a jade-pale face, a long agile body and alert round dark eyes, a little earth on its paws from digging through tomb tunnels."),
    c("赤练金雕", "a fierce golden eagle raised by a mountain stronghold, heavy hooked beak, iron-hard talons gripping a leather glove, a pair of red-dyed jesses on its legs."),
    c("赤羽", "a fierce Western Regions saker falcon, sleek red-brown barred plumage, dark wide-set eyes, a small leather hood with a red tassel pushed back on its neck."),
    c("踏云", "a magnificent tall horse of the southern mountains, glossy dark bay coat with a white blaze, an intelligent calm eye, a red woven bridle."),
  ]),
  sheet("R32", "npc", "原创冒险者随从（兽二）、剑灵与熊猫墨团", BEAST_FORMAT, PORTRAIT_AVOID, [
    c("醉仙蝶", "a large gu butterfly with violet wings, seen from the front with wings half spread, a shimmer of pale glittering powder drifting from the wing edges."),
    c("霜影", "a polar snow leopard of pure white fur with almost no rosettes, sharp amber eyes, the black tip of its tail curled up into the frame."),
    c("黑云踏雪", "a massive one-eyed war dog, black coat with a white chest, a scarred muzzle and powerful jaws, an old leather collar, loyal and watchful."),
    c("素商的青鸟", "a ghostly dark green bird spirit rising from the hilt of an ancient Shu bronze short sword, its translucent wings spread, a soft green glow."),
    c("断雷", "a crimson thunder-light spirit coiling around the hilt of a heavy greatsword, its crackling glow faintly taking the shape of a beast's head."),
    c("霜魄", "a pale blue sword spirit rising from an ancient broken sword fragment, a misty translucent wisp with two bright points for eyes, a cold faint glow."),
    c("墨团", "a young giant panda that is the mountain spirit of a panda valley, round and fluffy, an innocent simple face, a thick stalk of bamboo hugged to its chest, much stronger than it knows."),
    empty(),
    empty(),
  ]),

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

  // —— 设计稿先备图（planned）：人物照 R01 规格、建筑照 L01 规格；落地进游戏数据后删掉 planned。——
  { ...sheet("R26", "npc", "设计稿·花池与浣花舫诸女", PORTRAIT_FORMAT, PORTRAIT_AVOID, [
    c("金母央金", "a commanding Khampa matron of about thirty-six with a broad sunlit face, sharp knowing eyes and a wry half-smile, thick braids wound with red silk and turquoise, a heavy brocade-trimmed sheepskin robe, a short silver-sheathed knife at her sash held up in one hand."),
    c("拉姆曲珍", "a calm young bath-house healer of about twenty-one with a round gentle face and steady eyes, hair pinned up under a plain blue cloth, sleeves rolled to the elbow, holding a wooden bowl of steaming herbal water against her chest."),
    c("达娃措姆", "a shy half-Han half-Tibetan singer of about nineteen with a delicate oval face and lowered eyes, two long braids with small silver beads, a pale green robe, a dragon-headed six-string lute held upright beside her cheek."),
    c("燕十三娘", "a striking Sichuan river-boss woman of about forty with phoenix eyes and an amused cool smile, hair in a high knot with a gold kingfisher-feather phoenix hairpin, a dark crimson brocade jacket, a folded oar-shaped iron fan in her hand."),
    c("苏清音", "a composed young courtesan musician of about twenty with a pale serious face and clear sad eyes, hair half up with a single white jade pin, a moon-white robe, a pear-shaped pipa held close with fingers resting on the strings."),
    c("柳含烟", "a playful young hostess of about twenty-two with peach-blossom eyes and a teasing grin, loose glossy hair with a red silk flower, a deep rose silk jacket, a small painted wine cup raised as if proposing a drinking game."),
    c("苏绛桃", "a bright-cheeked young maid of about nineteen with a round face and curious wide eyes, hair in two buns tied with pink ribbon, a peach-pink short jacket and apron, a bamboo basket of incense and powder boxes on her arm."),
    c("鬼手苏三娘", "a sharp-featured beggar-sect woman of about thirty-four with clever narrow eyes and a thin smile, hair in a neat falling-horse bun, an indigo patched but clean jacket, a lump of grey disguise clay pressed between her nimble fingers."),
    c("红衣阿史那", "a proud Western Regions swordswoman of about thirty with high cheekbones, kohl-lined amber eyes and a cold smile, a red gauze veil pushed back from dark wavy hair, a red silk armoured vest, a soft coiled sword at her waist held by the hilt."),
  ]), planned: "#751 #752" },
  { ...sheet("R27", "npc", "设计稿·黑市掮客与副本首领", PORTRAIT_FORMAT, PORTRAIT_AVOID, [
    c("独眼波钦", "a weathered Burmese-Yunnan caravan smuggler of about fifty with a black leather patch inlaid with turquoise over his left eye, a deeply lined brown face and a sly grin, a wrapped cloth turban, a black raven feather token held up between two fingers."),
    c("鬼算子韩九", "a thin former yamen clerk of about forty-eight with a long sallow face, hooded calculating eyes and a wispy goatee, a faded official blue robe, an abacus held against his chest under a dim paper lantern."),
    c("钱不空", "a stout beggar-sect elder of about fifty-two with a heavy jowly face, small shrewd eyes and a broad grin, a patched robe with seven cloth pouches, a cracked rice bowl full of silver ingots in one hand."),
    c("魏承恩", "a gaunt old palace treasury steward in his late sixties with a hawk nose, thin white beard and cold hooded eyes, a tarnished silver-scale court armour over a dark robe, a purple-gold dragon-coiled mace held upright."),
    c("唐百机", "a wild white-haired master craftsman in his early sixties with a furrowed brow and a manic grin, steel folding bracers with spring launchers on both forearms, a brass gear wheel held up beside his face."),
    c("铁臂王三", "a burly street performer in his late thirties with a big honest laugh, a shaved head and thick black eyebrows, a sleeveless brown vest showing huge arms, one iron-ringed forearm raised in a friendly challenge."),
    empty(), empty(), empty(),
  ]), planned: "#751 #752" },
  // R28 按 #752 第六章统一新建清单：旧稿的根敦在 main 上不存在，会场义诊由已有的洛桑驻场（R02 已有图），故删去。
  { ...sheet("R28", "npc", "设计稿·跑马会场与大集市井", PORTRAIT_FORMAT, PORTRAIT_AVOID, [
    c("阿依古丽", "a hearty innkeeper woman in her late thirties with a wide warm face, green-hazel eyes and a loud laugh, dark braids under an embroidered square cap, a red vest over a white blouse, a big copper teapot held up in one hand."),
    c("驯马老汉", "an old Tibetan horse trainer in his late sixties who keeps the festival stables, a leathery wind-cut face with a gap in his front teeth, a felt hat pushed far back, a worn sheepskin robe with a faded red sash, holding up a wooden scoop of black beans as if offering it to a horse."),
    c("澡堂老婆子", "a round old bath-house woman in her sixties, cheeks flushed red from steam, grey hair tied up in a damp blue cloth, sleeves rolled to the elbow, a coarse indigo apron, a long wooden ladle held over a steaming copper basin."),
    c("铁口老胡", "a fortune-teller at a village fair in his fifties, a long thin face with sly half-closed eyes and a sparse goatee, a faded indigo gown with a black skullcap, a bamboo tube of fortune sticks shaken beside his ear."),
    c("花脸猴子", "a wiry young street acrobat of about twenty-two, his face painted in bold red and white stage makeup, a cheeky upside-down grin, a tight ochre acrobat's suit with a green sash, a plate spinning on a stick balanced on one fingertip."),
    c("货郎阿牛", "a sturdy, honest young peddler of about twenty-five, a sunburnt round face and a shy smile, a straw hat hanging on his back, a blue headband, a brown cotton jacket, a shoulder pole across one shoulder and a small rattle drum lifted in his other hand."),
    c("打箭炉康巴教头", "a lean, hawk-faced Khampa fighting instructor in his late thirties from the gorge tea town, sharp cheekbones and a level challenging stare, long hair wound with a red cord into a crown, a dark maroon robe worn off one shoulder, a heavy thick-backed saber resting on that shoulder."),
    c("萨迦五轮弟子", "a square-jawed young disciple of a noble lineage of about twenty-four, a stern focused gaze, cropped hair, a robe banded in muted red, white and blue-grey, a bronze guardian plaque tied at his chest, one bronze throwing wheel held ready beside his face and more strapped across his back."),
    c("噶举白衣刀客", "a thin, quiet swordsman of a white-robed order in his early thirties, a frost-burned cheek, short-cropped hair, calm hard eyes, a single-layer white cotton robe, a red cord on one wrist, a short copper saber with a flame-shaped guard drawn and held low."),
  ]), planned: "#752" },
  // 三座地宫（#752 一至三章）：每宫一名商人、三名交易人、十三名敌人，敌人与交易人不进人物册。
  // 键名先用中文名；gridDungeonsC.js 落地后照现有地宫的口径改存 public/art/grid-dungeons/<dungeonId>-npc-<敌人 id>.webp。
  { ...sheet("R33", "npc", "设计稿·蜀王府地宫（上）商人、交易人与旧部官差", PORTRAIT_FORMAT, PORTRAIT_AVOID, [
    c("老石匠赵哑巴", "a mute old stonemason in his sixties who trades inside the crypt, a square weathered face, stone dust in his bushy eyebrows and short beard, a grey-brown hemp work coat with a faded red cord at the collar, a mason's chisel and mallet held up in his scarred hands instead of words."),
    c("落魄盗墓客", "a down-and-out tomb robber in his forties, gaunt and hollow-cheeked, nervous darting eyes, a torn dark cloak caked with drain mud, a rolled drainage map clutched against his chest."),
    c("六扇门伤探", "an injured undercover constable in his thirties, a bandage around his forehead and one arm in a cloth sling, a grim tired face, a plain dark blue jacket, holding out a small white porcelain pill bottle with his good hand."),
    c("当铺朝奉", "a sleek pawnshop clerk in his fifties, small round spectacles, a tidy moustache and a sour bargaining smile, a plum silk gown under a black vest, a little lacquered pill box raised between two fingers."),
    c("残甲持戟卫", "a soldier of the old princely guard in his forties, a hollow-eyed stubborn face, rusted red-lacquered lamellar armor with broken plates, a long halberd held upright beside him."),
    c("执灯巡库老卒", "a stooped old treasury watchman in his sixties, squinting watery eyes, a white stubble beard, a faded black-and-red palace livery coat, a brass palace lantern raised toward the viewer."),
    c("蜀王亲卫校尉", "a captain of the old prince's bodyguard in his late thirties, a stern scarred jaw, a gilded dragon-crested helmet, dark crimson armor studded with gold rivets, a long sword held across his shoulder."),
    c("都事府清查密探", "a secret inspector of the city administration in his thirties, a sharp narrow face with watchful eyes, a plain dove-grey robe, a thin iron ruler and a small closed ledger tucked under his arm."),
    c("六扇门守渠暗桩", "a young constable of about twenty-six posted in the drains, wet hair stuck to his forehead, a black oilcloth cape over his uniform, an iron truncheon in one hand and a coil of rope over his shoulder."),
  ]), planned: "#752" },
  { ...sheet("R34", "npc", "设计稿·蜀王府地宫（下）闯宫各路人", PORTRAIT_FORMAT, PORTRAIT_AVOID, [
    c("北衙铁尺总捕", "a wiry chief constable of the northern office in his fifties, a hard thin mouth and grizzled cropped beard, a dark blue constable's robe with a red-trimmed collar, a single heavy iron ruler held upright like a sword."),
    c("青城寻卷剑客", "a young Taoist swordsman of a mountain sect of about twenty-four, keen searching eyes, hair in a topknot under a small crown, a blue-grey Taoist robe, a pine-pattern sword at his shoulder and a rolled scroll tucked in his belt."),
    c("峨眉护宝女侠", "a stern, handsome swordswoman of a Buddhist mountain sect in her mid-twenties, hair in a tight bun, a pale plum robe with white trim, a short sword drawn and a small brocade-wrapped box held against her side."),
    c("唐门撬锁巧手", "a deft young locksmith of a hidden-weapon clan in his late twenties, a mischievous lopsided smile, a dark green close-fitting suit with many small pockets, a ring of slender lock picks fanned between his fingers."),
    c("锦官黑市盗宝贼", "a skinny city black-market thief in his twenties, a ratty grin and quick eyes, patched black clothes, a gilded wine vessel stuffed under one arm."),
    c("鬼市截胡悍匪", "a burly ambusher in his thirties, a thick black beard and a menacing glare, a brown fur-trimmed vest over bare arms, a heavy cleaver-like saber raised."),
    c("萨迦追档红衣使", "a relentless Tibetan envoy in his forties, a long calm face with a close-trimmed beard, a deep red robe with a red, white and blue-grey sash, a sealed leather document tube slung across his chest."),
    c("天龙夺甲护法", "a wild-haired guardian of a western cult in his thirties, fierce bulging eyes, black armor trimmed with gold dragon patterns, a heavy black iron mace over his shoulder."),
    empty(),
  ]), planned: "#752" },
  { ...sheet("R35", "npc", "设计稿·唐门天机阁（上）商人、交易人与阁中机师", PORTRAIT_FORMAT, PORTRAIT_AVOID, [
    c("断指老木匠鲁叔", "a gruff, kindly old carpenter in his sixties missing two fingers on his left hand, a creased face and bristly grey moustache, sawdust on a brown work smock, a hardwood wedge and a carpenter's square held up together."),
    c("泄洪洞飞贼", "a lithe young thief of about twenty-three, hair still wet from a flood culvert, a sly sideways smile, charcoal-grey tight clothes, a coiled rope with a small grappling hook over his shoulder."),
    c("五仙女客", "a composed woman of a southern poison sect in her late twenties, silver flower ornaments in her black hair, an indigo batik jacket with silver buttons, a small herb pouch held out on her palm."),
    c("唐门外姓伤兵", "a bitter wounded fighter of the clan's outer branch in his thirties, one forearm bound in stained cloth, a worn green leather vest, a broken crossbow held in his good hand."),
    c("百机学徒暗哨", "a nervous apprentice sentry of about nineteen, a thin freckled face, a leather cap fitted with a small brass lens over one eye, a grease-stained canvas apron, a bronze whistle raised to his lips."),
    c("水闸连弩手", "a broad-faced crossbowman in his thirties guarding a water gate, a dripping oilskin cape over light armor, a repeating crossbow braced against his shoulder."),
    c("机关木人操偶师", "an intense, thin puppeteer woman in her forties, sharp cheekbones and unblinking eyes, a dark plum robe, fingers threaded with fine silk control lines, a carved wooden puppet head hanging beside her face."),
    c("天机淬毒铁卫", "a heavy iron guard in his thirties, the face hidden behind a riveted iron half-mask, dark blue lamellar armor, a blade with a faint blue sheen held point down."),
    c("唐堡外姓执法手", "a severe law enforcer of the clan's outer families in his forties, a long joyless face and a thin moustache, a grey robe with black trim, a pair of iron manacles hanging from one hand."),
  ]), planned: "#752" },
  { ...sheet("R36", "npc", "设计稿·唐门天机阁（下）闯阁各路人", PORTRAIT_FORMAT, PORTRAIT_AVOID, [
    c("唐门千机女刺客", "a cold, beautiful assassin of a hidden-weapon clan in her late twenties, a black face veil pulled down under her chin, hair in a tight knot, a dark crimson fitted suit, a fan of fine needles held between her knuckles."),
    c("青城拆机剑客", "a broad, bearded Taoist swordsman of a mountain sect in his thirties, a confident grin, a blue-grey robe with rolled sleeves, a broken bronze gear in one hand and a sword in the other."),
    c("峨眉破邪女侠", "a fierce young lay disciple of a Buddhist mountain sect in her early twenties, bright angry eyes, hair in a single braid, a white robe with pale blue trim, a pair of emei piercers held crossed."),
    c("五仙偷方采毒客", "a sallow, furtive poison gatherer in his forties, a drooping moustache and shifty eyes, dark teal clothes, a bamboo herb basket on his back and a stolen recipe scroll half hidden in his sleeve."),
    c("丐帮三星探路汉", "a cheerful beggar-sect scout in his thirties, a broad sunburnt face and a gap-toothed grin, a patched robe with three cloth pouches, an oiled bamboo staff."),
    c("锦官黑市收图客", "a fat, sly black-market map buyer in his fifties, a small silk cap, heavy-lidded calculating eyes, a mustard-yellow silk gown, a rolled map in one hand and a silver ingot in the other."),
    c("萨迦工巧明学者", "a curious Tibetan scholar of mechanics in his forties, round brass-rimmed spectacles, ink on his fingertips, a maroon robe with a red, white and blue-grey sash, a small wooden gear model turned in his hands."),
    c("独行拆锁飞贼", "a lone lockbreaker woman of about twenty-five, a smirk and narrowed eyes, a black hood over one long braid, a dark brown leather vest, a thin steel lock pick held up to the light."),
    empty(),
  ]), planned: "#752" },
  { ...sheet("R37", "npc", "设计稿·伽罗香玉矿（上）商人、交易人与香堂中人", PORTRAIT_FORMAT, PORTRAIT_AVOID, [
    c("老矿把头周瘸子", "a leathery old mine foreman in his sixties who walks with a crutch, a lined face dusted with pale jade grit, a battered tin miner's lamp hanging at his chest, a small camphor sachet held up between two fingers."),
    c("私挖客", "a dirt-streaked illicit jade digger in his thirties, a nervous ingratiating grin, a ragged brown jacket, a short pick over his shoulder."),
    c("百花女侠", "a cool, elegant woman of a flower sect of about thirty, a pink peony pinned in her hair, a rose-pink robe with leaf-green trim, a small white porcelain pill bottle held near her cheek."),
    c("小香童", "a slight, shy young incense-shop helper of about eighteen, a smoke-smudged face and downcast eyes, a saffron-yellow apron over plain grey clothes, a small brass censer cradled in both hands."),
    c("欢喜堂护院武者", "a burly hall guard in his thirties, a shaved head and thick neck, an orange and maroon sash over a dark brown tunic, a heavy wooden cudgel held across his chest."),
    c("提炉散香使", "a thin incense bearer in his forties with half-lidded dreamy eyes, a crimson robe trimmed with gold, a brass censer swinging on a chain with sweet smoke curling up past his face."),
    c("天竺弯刀武僧", "a dark-skinned Indian warrior monk in his thirties, a shaved head and calm intense eyes, a saffron robe over one shoulder, strings of rudraksha beads, a curved blade held upright."),
    c("红纱魅影护法", "a poised female guardian in her late twenties, a red gauze veil across the lower half of her face, kohl-lined dark eyes, black hair in one long braid, a layered dark red robe, twin slim daggers crossed before her."),
    c("百花采香女侠", "a bright, cheerful young woman of a flower sect of about twenty, round cheeks and a quick smile, a lilac robe, a basket of fresh blossoms on her arm and a small pruning knife in her hand."),
  ]), planned: "#752" },
  { ...sheet("R38", "npc", "设计稿·伽罗香玉矿（下）闯矿各路人", PORTRAIT_FORMAT, PORTRAIT_AVOID, [
    c("百花金蚕暗卫", "a masked woman guard of a flower sect in her thirties, hard watchful eyes above a black cloth mask, close-fitting black clothes with gold thread at the cuffs, a tiny golden silkworm resting on one raised finger."),
    c("私挖盗玉悍客", "a brawny jade raider in his forties, a scarred face and shaved temples, a rope harness over one bare shoulder, a heavy pickaxe and a rough lump of green jade."),
    c("赌石疯魔矿匪", "a deranged jade-gambling bandit in his thirties, wild bloodshot eyes and a manic laugh, once-fine silk clothes now torn and dusty, a cracked jade boulder hugged to his chest."),
    c("锦官城便衣查税探", "a mild-faced plainclothes tax inspector in his forties, neat greying hair, a dark brown merchant's gown, a tiny abacus and a blank official tally token held close."),
    c("六扇门追银捕快", "a determined young constable of about twenty-six, square chin and thick eyebrows, a black constable's uniform with a red sash, a chain coiled in one hand and a waist saber."),
    c("雪山查案剑客", "a pale young swordsman of a snow-mountain sect of about twenty-two, cold narrow eyes, a white padded robe with ice-blue trim and a frost-fox collar, a thin sword and a small notebook held together."),
    c("峨眉清魔弟子", "a resolute lay disciple of a Buddhist mountain sect in her early twenties, a serious oval face, hair under a grey cloth cap, a grey robe with a string of wooden prayer beads, a short sword raised."),
    c("噶举白衣云游客", "a wandering white-robed practitioner in his forties, long matted hair tied up on his head, a gaunt peaceful face, a single thin white cotton robe with bare arms despite the cold, a small bone flute held to his lips."),
    empty(),
  ]), planned: "#752" },
  // 村口大集（#752 村口大集详设 2.5）：低危对手。铁伯（切磋）沿用铁伯的图，不另画。
  { ...sheet("R39", "npc", "设计稿·村口大集（人）", PORTRAIT_FORMAT, PORTRAIT_AVOID, [
    c("顺手牵羊小毛贼", "a skinny petty thief of about nineteen, a cheeky guilty grin, patched grey clothes too big for him, a stolen embroidered purse dangling from two fingers."),
    c("喝高了的酒蒙子", "a drunken villager in his forties, a red nose and flushed cheeks, eyes unfocused, an unbuttoned brown jacket, a clay wine jug tipped toward his mouth."),
    c("占道赖账恶霸", "a fat stall-blocking bully in his thirties, an arrogant sneer and a thick neck hung with a gaudy silver chain, an embroidered sky-blue jacket, a folding fan tapped against his palm."),
    c("江湖卖膏药骗子", "a smooth-talking quack in his fifties, a huge false smile and a waxed goatee, a faded yellow robe, a small clay jar of plaster held up high."),
    c("嘴硬的年轻愣头侠", "a stubborn young would-be hero of about twenty, a fresh black eye, chin lifted in defiance, a light blue robe with a torn sleeve, a cheap wooden-sheathed sword gripped tight."),
    c("玉泉寨赶集摔跤壮汉", "a big Tibetan wrestler from a herders' village in his late twenties, a broad friendly grin, robe sleeves tied at the waist, bare muscled arms and chest, a red wrestling sash."),
    c("黑风寨乔装买盐小喽啰", "a stronghold underling in his twenties badly disguised as a farmer, shifty eyes under an ill-fitting straw hat, a sack of salt over his shoulder, the hilt of a short blade showing under his jacket."),
    empty(),
    empty(),
  ]), planned: "#752" },
  { ...sheet("R40", "npc", "设计稿·村口大集（兽）", BEAST_FORMAT, PORTRAIT_AVOID, [
    c("村口霸道大公鸡", "a huge bullying village rooster puffed up to twice its size, golden-red feathers, a torn and battle-scarred comb, a furious glaring eye."),
    c("抢肉包子的野土狗王", "a scrappy yellow-brown stray dog, the king of the village strays, one ear torn, a steaming meat bun clamped in its grinning mouth."),
    empty(), empty(), empty(), empty(), empty(), empty(), empty(),
  ]), planned: "#752" },
  // 建筑：键名照设计稿的 buildingId；地宫入口按 gridDungeonArt 的口径用 dungeon id。描写取自设计稿的 desc。
  { ...sheet("B21", "building", "设计稿·天都镇花池与渡鸦暗市", BUILDING_FORMAT, BUILDING_AVOID, [
    c("brothel_tiandu_huachi", "a two-storey flat-roofed Khampa stone-and-timber compound beside a rushing river, eight vermilion square pillars hung with red, white and blue striped wool curtains, copper wind chimes at the eaves, firelight and a lute leaning on a cushion inside."),
    c("bath_tiandu_huachi", "the ground floor of a stone house opening onto a winding white granite pool fed by a hot spring, dried flower petals and herb bags floating on the steam, painted wooden screens with auspicious patterns around it."),
    c("inn_tiandu_huachi", "an upper-floor wing jutting out over a river bank, a heavy plank door ajar, thick red geometric wool carpets, a carved Tibetan bed with fluffy white wool quilts, a copper brazier of juniper glowing."),
    c("blackmarket_tiandu_uya", "a hidden plank walkway clinging to a cliff above a dark river, three oiled black yak-hair tents at its end, wooden crates with a tame black raven perched on one, lantern light through drifting steam."),
  ]), planned: "#751" },
  { ...sheet("B22", "building", "设计稿·锦官城浣花舫", BUILDING_FORMAT, BUILDING_AVOID, [
    c("brothel_jinguan_huanhua", "a three-storey vermilion carved waterside pavilion on a creek bank, rows of glazed lanterns along its flying eaves, brocade screens inside, a plank gangway leading to a painted pleasure boat on the black water."),
    c("teahouse_jinguan_pipa", "an octagonal waterside pavilion at the bow of a boat jutting into the river, bamboo blinds half raised, a rosewood zither table and two celadon crackle-glaze censers, a pipa leaning on a chair."),
    c("inn_jinguan_jiangsha", "the second-floor banquet gallery of a pleasure boat, a row of private rooms along a corridor with crimson gauze curtains at each door, silver wine ewers, fruit plates and a bronze pitch-pot on a low table."),
    c("bath_jinguan_lantang", "the stern cabin of a pleasure boat made into a bathing room, four cedar-wood tubs bound with brass hoops on grey brick, warm water scattered with orchid leaves and rose petals, a beast-shaped bronze censer breathing smoke."),
  ]), planned: "#751" },
  { ...sheet("B23", "building", "设计稿·四大新副本入口", BUILDING_FORMAT, BUILDING_AVOID, [
    c("jingguan_shuwang_crypt", "a dry stone well in the ruined courtyard of a burnt palace, broken carved dragon balustrades, a faint cold light rising from deep inside the well."),
    c("tangmen_tianji_pavilion", "a large wooden waterwheel beside a well mouth in a dense bamboo forest, bronze gears half-visible in the stonework, mist drifting between the stalks."),
    c("tiandu_jialuo_jade_mine", "a narrow ventilation shaft behind an incense shop's back cellar, a rope ladder going down into darkness, sweet smoke curling out, chips of green jade on the ground."),
    c("yuding_market_fair", "a festive wooden archway at a village square hung with coloured pennants and lanterns, rows of market stalls and a small opera stage beyond."),
  ]), planned: "#752" },
  { ...sheet("B24", "building", "设计稿·跑马大会会场（上）", BUILDING_FORMAT, BUILDING_AVOID, [
    c("inn_paoma_grand", "a three-storey flat-roofed stone and timber Khampa inn on a snowy slope, every window lit, horses tethered at the long front rail."),
    c("paoma_stable_feed", "a long felt-and-timber stable tent behind a racetrack, horses at a wooden feed trough, sacks of black beans stacked by the post, a single lantern hanging inside."),
    c("paoma_clinic", "a white felt tent with its flap rolled up, a low table of medicine jars and butter lamps inside, a monk's red cloak hanging by the entrance."),
    c("paoma_games", "an open lantern-lit ground with tall pots for arrow throwing, rings piled on a table, a small storyteller's stool and drum beside a bench."),
  ]), planned: "#752" },
  { ...sheet("B25", "building", "设计稿·锦官桥洞鬼灯市、丐帮九袋鬼墟与雪瑶寒榻室", BUILDING_FORMAT, BUILDING_AVOID, [
    c("blackmarket_jinguan_guideng", "stalls under an old stone arch bridge at the foot of the city wall, each lit by a single small greenish lamp, confiscated armour and wooden boxes sealed with paper strips on black cloth mats by a water channel."),
    c("blackmarket_gaibang_grand", "a dry ancient salt well ten zhang wide opening into a huge underground chamber, spiral wooden galleries on its walls lit by rows of oil lamps set in broken bowls, patched cloth awnings over crowded stalls at the bottom."),
    c("blackmarket_gaibang_services", "a side cave cut into the rock beside the great well, a square table covered with a dog-skin rug piled with mud-wrapped parcels, behind it a heavy blue-print cloth curtain and shelves of masks, wigs and dye pots."),
    c("xueyao_bed", "an icicle-hung crevice in a rock wall opening into a half-natural chamber of blue ice crystal, a wide bed carved from a single block of milky white jade with frost forming around it, white silk curtains, a thin line of moonlit snow light falling from a crack above; cold blue light instead of warm lamplight."),
  ]), planned: "#751" },
  { ...sheet("B26", "building", "设计稿·跑马大会会场（下）", BUILDING_FORMAT, BUILDING_AVOID, [
    c("paoma_inn_bath", "a warm bath chamber at the back of a Khampa inn on a snowy slope, a big wooden tub steaming under a low beam, a copper ladle and folded towels on a bench, a felt door curtain lit from inside."),
    empty(), empty(), empty(),
  ]), planned: "#752" },
];

// 景物（舆图、地点、建筑、物品）用夜色锚，人物用人物画风锚。
export function anchorFor(kind) {
  return KINDS[kind]?.anchor === "portrait" ? PORTRAIT_ANCHOR : STYLE_ANCHOR;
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
