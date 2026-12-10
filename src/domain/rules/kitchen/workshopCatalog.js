// 起灶统一 W1-G：小屋五大工坊 × 50 工艺大类核心数据（纯静态数据与只读查询，零副作用）。
// 五坊：酒窖（cellar）/ 菜畦（garden）/ 檐下晾腊（eaves）/ 灶角老卤（braise）/ 冷窖乳酪甜品（coldcellar），
// 每坊 10 门工艺大类，共 50 门。所有数值、分区与标签口径与 pouch.js / cellarBrewing.js 对齐。

export const WORKSHOP_OUTPUT_KINDS = Object.freeze(["wine", "ingredient", "preserved", "braised", "dessert"]);

export const WORKSHOPS = Object.freeze([
  Object.freeze({
    id: "cellar",
    name: "酒窖",
    shortName: "酒窖",
    slotCap: 3,
    beatUnit: "日",
    phases: Object.freeze(["封坛", "起酵", "转醇", "陈酿"]),
    tendVerb: "搅曲封泥",
    defaultOutputKind: "wine",
    rooms: Object.freeze(["灶房", "溪边小屋"]),
    agingBonusCap: 10,
    desc: "溪边小屋灶房后半地下石窖，恒温阴凉，酿酒、陈醋、晒露皆宜。",
  }),
  Object.freeze({
    id: "garden",
    name: "菜畦",
    shortName: "菜畦",
    slotCap: 3,
    beatUnit: "日",
    phases: Object.freeze(["下种", "抽芽", "拔节", "挂实"]),
    tendVerb: "松土浇水",
    defaultOutputKind: "ingredient",
    rooms: Object.freeze(["菜园子", "溪边小屋", "灶房"]),
    agingBonusCap: 4,
    desc: "门前溪畔菜畦，引雪水润土，时蔬菌菇花草皆可栽种，焦糊沤肥可育奇珍。",
  }),
  Object.freeze({
    id: "eaves",
    name: "檐下晾腊",
    shortName: "晾腊",
    slotCap: 3,
    beatUnit: "日",
    phases: Object.freeze(["腌渍", "吹风", "熏晒", "收干"]),
    tendVerb: "翻面拂烟",
    defaultOutputKind: "preserved",
    rooms: Object.freeze(["灶房", "溪边小屋"]),
    agingBonusCap: 8,
    desc: "屋檐通风挂架配柏枝熏笼，腌肉灌肠、风干牛羊、晒菌泡菜一应俱全。",
  }),
  Object.freeze({
    id: "braise",
    name: "灶角老卤",
    shortName: "老卤",
    slotCap: 3,
    beatUnit: "日",
    phases: Object.freeze(["起汤", "浸味", "收卤", "醇厚"]),
    tendVerb: "撇沫续香",
    defaultOutputKind: "braised",
    rooms: Object.freeze(["灶房", "溪边小屋"]),
    agingBonusCap: 12,
    desc: "灶角文火老卤坛，红卤白卤糟醉药膳皆可慢养，越浸越入骨。",
  }),
  Object.freeze({
    id: "coldcellar",
    name: "冷窖乳酪甜品",
    shortName: "冷窖",
    slotCap: 3,
    beatUnit: "日",
    phases: Object.freeze(["调浆", "凝酪", "冰镇", "回甘"]),
    tendVerb: "搅冰匀酪",
    defaultOutputKind: "dessert",
    rooms: Object.freeze(["灶房", "溪边小屋"]),
    agingBonusCap: 6,
    desc: "石窖深处寒泉冰格，凝乳打酥、冰粉凉糕、花露甜羹皆于此成型。",
  }),
]);

export const WORKSHOP_IDS = Object.freeze(WORKSHOPS.map((w) => w.id));
export const WORKSHOP_BY_ID = Object.freeze(Object.fromEntries(WORKSHOPS.map((w) => [w.id, w])));

const craft = (workshopId, id, name, spec) => Object.freeze({
  id,
  workshopId,
  name,
  baseBeats: 3,
  minMaterials: 1,
  maxMaterials: 4,
  preferredZones: Object.freeze(["其他"]),
  keywords: Object.freeze([]),
  outputKind: WORKSHOP_BY_ID[workshopId].defaultOutputKind,
  outputTags: Object.freeze(["食品"]),
  requiresDistiller: false,
  instantNeigong: false,
  difficulty: 2,
  shelfDays: null,
  ...spec,
});

export const WORKSHOP_CRAFTS = Object.freeze([
  // ── 1. 酒窖（10 工艺大类）──
  craft("cellar", "cellar_rice_wine", "甜酿米酒", {
    baseBeats: 2, minMaterials: 2, maxMaterials: 4, preferredZones: Object.freeze(["基底与曲", "调料"]),
    keywords: Object.freeze(["大米", "青稞", "甜酒曲", "醪糟", "蜂蜜"]), outputTags: Object.freeze(["酒", "米酒"]),
    instantNeigong: true, difficulty: 1,
  }),
  craft("cellar", "cellar_yellow_wine", "麦曲黄酒", {
    baseBeats: 4, minMaterials: 2, maxMaterials: 4, preferredZones: Object.freeze(["基底与曲", "调料"]),
    keywords: Object.freeze(["麦曲", "青稞", "大米", "麦芽", "花雕", "老黄酒曲"]), outputTags: Object.freeze(["酒", "黄酒"]),
    difficulty: 3,
  }),
  craft("cellar", "cellar_cloudy_wine", "大曲浊酒", {
    baseBeats: 3, minMaterials: 2, maxMaterials: 4, preferredZones: Object.freeze(["基底与曲"]),
    keywords: Object.freeze(["大曲", "青稞", "大米", "麦芽"]), outputTags: Object.freeze(["酒", "浊酒"]),
    difficulty: 2,
  }),
  craft("cellar", "cellar_tibetan_wine", "藏曲青稞酒", {
    baseBeats: 3, minMaterials: 2, maxMaterials: 4, preferredZones: Object.freeze(["基底与曲", "其他"]),
    keywords: Object.freeze(["藏曲", "青稞", "雪莲"]), outputTags: Object.freeze(["酒", "米酒", "藏酿"]),
    difficulty: 3,
  }),
  craft("cellar", "cellar_distilled_baijiu", "蒸馏烈酒", {
    baseBeats: 5, minMaterials: 2, maxMaterials: 4, preferredZones: Object.freeze(["基底与曲"]),
    keywords: Object.freeze(["大曲", "藏曲", "青稞", "大米", "麦芽"]), outputTags: Object.freeze(["酒", "白酒"]),
    requiresDistiller: true, difficulty: 4,
  }),
  craft("cellar", "cellar_medicinal_wine", "药材泡酒", {
    baseBeats: 6, minMaterials: 2, maxMaterials: 5, preferredZones: Object.freeze(["基底与曲", "其他", "菜"]),
    keywords: Object.freeze(["麦曲", "雪莲", "藏红花", "山药", "蜂蜜"]), outputTags: Object.freeze(["酒", "药酒"]),
    difficulty: 4,
  }),
  craft("cellar", "cellar_fruit_wine", "花果露酒", {
    baseBeats: 4, minMaterials: 2, maxMaterials: 4, preferredZones: Object.freeze(["基底与曲", "调料", "其他"]),
    keywords: Object.freeze(["玫瑰", "雕梅", "酸木瓜", "蜂蜜", "甜酒曲"]), outputTags: Object.freeze(["酒", "果酒"]),
    difficulty: 2,
  }),
  craft("cellar", "cellar_vinegar_brew", "谷物陈醋", {
    baseBeats: 5, minMaterials: 2, maxMaterials: 4, preferredZones: Object.freeze(["基底与曲", "调料"]),
    keywords: Object.freeze(["青稞", "大米", "麦芽", "醋", "红糖"]), outputTags: Object.freeze(["调味品", "腌卤"]),
    outputKind: "preserved", difficulty: 3,
  }),
  craft("cellar", "cellar_soy_ferment", "豆麦晒露酱油", {
    baseBeats: 6, minMaterials: 2, maxMaterials: 4, preferredZones: Object.freeze(["基底与曲", "调料", "其他"]),
    keywords: Object.freeze(["豆豉", "海盐", "麦曲", "麦芽"]), outputTags: Object.freeze(["调味品", "腌卤"]),
    outputKind: "preserved", difficulty: 4,
  }),
  craft("cellar", "cellar_tea_wine", "焙茶酒酿", {
    baseBeats: 4, minMaterials: 2, maxMaterials: 4, preferredZones: Object.freeze(["基底与曲", "其他", "调料"]),
    keywords: Object.freeze(["茶", "甜酒曲", "蜂蜜", "藏红花"]), outputTags: Object.freeze(["酒", "茶酒"]),
    difficulty: 3,
  }),

  // ── 2. 菜畦（10 工艺大类）──
  craft("garden", "garden_leafy", "时令绿叶菜", {
    baseBeats: 2, minMaterials: 1, maxMaterials: 3, preferredZones: Object.freeze(["菜", "调料"]),
    keywords: Object.freeze(["野韭", "蕨菜", "折耳根", "葱"]), outputTags: Object.freeze(["食材", "菜"]),
    instantNeigong: true, difficulty: 1, shelfDays: 4,
  }),
  craft("garden", "garden_root", "根茎块薯", {
    baseBeats: 3, minMaterials: 1, maxMaterials: 3, preferredZones: Object.freeze(["菜", "其他"]),
    keywords: Object.freeze(["土豆", "山药", "独蒜", "萝卜"]), outputTags: Object.freeze(["食材", "菜"]),
    difficulty: 2, shelfDays: 6,
  }),
  craft("garden", "garden_chili_spice", "辛香椒类", {
    baseBeats: 3, minMaterials: 1, maxMaterials: 3, preferredZones: Object.freeze(["调料", "菜"]),
    keywords: Object.freeze(["辣椒", "花椒", "香茅", "孜然"]), outputTags: Object.freeze(["调味品", "食材"]),
    difficulty: 2, shelfDays: null,
  }),
  craft("garden", "garden_mushroom", "阴棚菌菇", {
    baseBeats: 4, minMaterials: 1, maxMaterials: 4, preferredZones: Object.freeze(["菜"]),
    keywords: Object.freeze(["松茸", "蘑菇", "鸡枞", "干巴菌", "见手青"]), outputTags: Object.freeze(["食材", "菜"]),
    difficulty: 3, shelfDays: 4,
  }),
  craft("garden", "garden_grain", "谷麦杂粮", {
    baseBeats: 4, minMaterials: 1, maxMaterials: 3, preferredZones: Object.freeze(["基底与曲", "主食", "其他"]),
    keywords: Object.freeze(["青稞", "大米", "麦芽", "绿豆"]), outputTags: Object.freeze(["食材", "基底"]),
    difficulty: 2, shelfDays: null,
  }),
  craft("garden", "garden_bean_pod", "豆荚藤蔓", {
    baseBeats: 3, minMaterials: 1, maxMaterials: 3, preferredZones: Object.freeze(["菜", "其他"]),
    keywords: Object.freeze(["绿豆", "豆腐", "豆瓣", "豆豉"]), outputTags: Object.freeze(["食材", "菜"]),
    difficulty: 2, shelfDays: 5,
  }),
  craft("garden", "garden_flower_herb", "食用花草", {
    baseBeats: 5, minMaterials: 1, maxMaterials: 4, preferredZones: Object.freeze(["其他", "调料", "菜"]),
    keywords: Object.freeze(["雪莲", "藏红花", "玫瑰", "桂花", "海苔花"]), outputTags: Object.freeze(["食材", "花草"]),
    difficulty: 4, shelfDays: 5,
  }),
  craft("garden", "garden_bamboo_shoot", "溪边春笋", {
    baseBeats: 3, minMaterials: 1, maxMaterials: 3, preferredZones: Object.freeze(["菜"]),
    keywords: Object.freeze(["熊猫笋", "干笋", "竹"]), outputTags: Object.freeze(["食材", "菜"]),
    difficulty: 2, shelfDays: 4,
  }),
  craft("garden", "garden_fruit_melon", "瓜果浆果", {
    baseBeats: 4, minMaterials: 1, maxMaterials: 3, preferredZones: Object.freeze(["其他", "调料"]),
    keywords: Object.freeze(["雕梅", "酸木瓜", "冰粉籽", "蜂蜜"]), outputTags: Object.freeze(["食材", "果蔬"]),
    difficulty: 3, shelfDays: 5,
  }),
  craft("garden", "garden_compost_mutant", "焦糊沤肥奇栽", {
    baseBeats: 5, minMaterials: 2, maxMaterials: 4, preferredZones: Object.freeze(["菜", "其他", "调料"]),
    keywords: Object.freeze(["焦炭", "雪莲", "松茸", "野韭", "★"]), outputTags: Object.freeze(["食材", "奇珍"]),
    difficulty: 5, shelfDays: 7,
  }),

  // ── 3. 檐下晾腊（10 工艺大类）──
  craft("eaves", "eaves_cured_pork", "川味腊肉", {
    baseBeats: 5, minMaterials: 2, maxMaterials: 4, preferredZones: Object.freeze(["肉", "调料"]),
    keywords: Object.freeze(["五花", "海盐", "花椒", "酱油", "辣椒"]), outputTags: Object.freeze(["食材", "肉", "腌卤"]),
    difficulty: 3,
  }),
  craft("eaves", "eaves_sausage", "麻辣香肠", {
    baseBeats: 4, minMaterials: 2, maxMaterials: 5, preferredZones: Object.freeze(["肉", "调料"]),
    keywords: Object.freeze(["五花", "花椒", "辣椒", "海盐", "红糖"]), outputTags: Object.freeze(["食材", "肉", "腌卤"]),
    difficulty: 3,
  }),
  craft("eaves", "eaves_air_beef", "高原风干肉", {
    baseBeats: 4, minMaterials: 2, maxMaterials: 4, preferredZones: Object.freeze(["肉", "调料"]),
    keywords: Object.freeze(["牦牛", "黄羊", "孜然", "海盐", "辣椒"]), outputTags: Object.freeze(["食材", "肉", "腌卤"]),
    difficulty: 2,
  }),
  craft("eaves", "eaves_ham", "盐腌火腿", {
    baseBeats: 7, minMaterials: 2, maxMaterials: 4, preferredZones: Object.freeze(["肉", "调料"]),
    keywords: Object.freeze(["火腿", "五花", "海盐", "花椒"]), outputTags: Object.freeze(["食材", "肉", "腌卤"]),
    difficulty: 5,
  }),
  craft("eaves", "eaves_dried_fish", "檐下腊鱼", {
    baseBeats: 4, minMaterials: 2, maxMaterials: 4, preferredZones: Object.freeze(["鱼", "调料"]),
    keywords: Object.freeze(["冷水鱼", "江团", "裂腹鱼", "石斑", "海盐", "花椒"]), outputTags: Object.freeze(["食材", "鱼", "腌卤"]),
    difficulty: 3,
  }),
  craft("eaves", "eaves_dried_duck", "樟茶板鸭", {
    baseBeats: 5, minMaterials: 2, maxMaterials: 4, preferredZones: Object.freeze(["肉", "调料"]),
    keywords: Object.freeze(["雪鸡", "海盐", "花椒", "香茅", "酱油"]), outputTags: Object.freeze(["食材", "肉", "腌卤"]),
    difficulty: 4,
  }),
  craft("eaves", "eaves_dried_mushroom", "晒制干菌", {
    baseBeats: 3, minMaterials: 1, maxMaterials: 4, preferredZones: Object.freeze(["菜"]),
    keywords: Object.freeze(["松茸", "干巴菌", "鸡枞", "蘑菇", "笋"]), outputTags: Object.freeze(["食材", "菜", "腌卤"]),
    difficulty: 2,
  }),
  craft("eaves", "eaves_pickled_veg", "坛口泡腌菜", {
    baseBeats: 3, minMaterials: 2, maxMaterials: 4, preferredZones: Object.freeze(["菜", "调料"]),
    keywords: Object.freeze(["芽菜", "泡海椒", "蕨菜", "海盐", "醋", "独蒜"]), outputTags: Object.freeze(["调味品", "菜", "腌卤"]),
    difficulty: 2,
  }),
  craft("eaves", "eaves_candied_fruit", "蜜饯果脯", {
    baseBeats: 3, minMaterials: 2, maxMaterials: 4, preferredZones: Object.freeze(["其他", "调料"]),
    keywords: Object.freeze(["雕梅", "酸木瓜", "蜂蜜", "红糖", "玫瑰"]), outputTags: Object.freeze(["食品", "甜", "腌卤"]),
    difficulty: 2,
  }),
  craft("eaves", "eaves_soy_bean_paste", "晒酱豆瓣豆豉", {
    baseBeats: 6, minMaterials: 2, maxMaterials: 4, preferredZones: Object.freeze(["调料", "其他"]),
    keywords: Object.freeze(["豆瓣", "豆豉", "辣椒", "海盐", "菜籽油"]), outputTags: Object.freeze(["调味品", "腌卤"]),
    difficulty: 4,
  }),

  // ── 4. 灶角老卤（10 工艺大类）──
  craft("braise", "braise_five_spice", "五香红卤", {
    baseBeats: 3, minMaterials: 2, maxMaterials: 5, preferredZones: Object.freeze(["肉", "调料"]),
    keywords: Object.freeze(["酱油", "花椒", "五花", "牦牛", "红糖", "老卤"]), outputTags: Object.freeze(["菜肴", "腌卤"]),
    difficulty: 2,
  }),
  craft("braise", "braise_spicy_red", "麻辣红油卤", {
    baseBeats: 3, minMaterials: 2, maxMaterials: 5, preferredZones: Object.freeze(["肉", "调料"]),
    keywords: Object.freeze(["辣椒", "花椒", "菜籽油", "豆瓣", "雪鸡"]), outputTags: Object.freeze(["菜肴", "腌卤"]),
    difficulty: 3,
  }),
  craft("braise", "braise_white_brine", "潮川白卤", {
    baseBeats: 3, minMaterials: 2, maxMaterials: 4, preferredZones: Object.freeze(["肉", "调料"]),
    keywords: Object.freeze(["海盐", "雪鸡", "野葱油", "花椒", "香茅"]), outputTags: Object.freeze(["菜肴", "腌卤"]),
    difficulty: 3,
  }),
  craft("braise", "braise_aged_mother", "十年老汤续卤", {
    baseBeats: 5, minMaterials: 2, maxMaterials: 5, preferredZones: Object.freeze(["肉", "调料"]),
    keywords: Object.freeze(["老卤", "酱油", "保宁醋", "牦牛", "五花", "冰糖"]), outputTags: Object.freeze(["菜肴", "腌卤"]),
    difficulty: 5,
  }),
  craft("braise", "braise_tea_smoke", "茶香熏卤", {
    baseBeats: 4, minMaterials: 2, maxMaterials: 5, preferredZones: Object.freeze(["肉", "调料", "其他"]),
    keywords: Object.freeze(["雪鸡", "五花", "红糖", "酱油", "茶"]), outputTags: Object.freeze(["菜肴", "腌卤"]),
    difficulty: 4,
  }),
  craft("braise", "braise_drunken_lees", "糟卤醉浸", {
    baseBeats: 2, minMaterials: 2, maxMaterials: 4, preferredZones: Object.freeze(["鱼", "肉", "其他", "调料"]),
    keywords: Object.freeze(["醪糟", "花雕", "海盐", "冷水鱼", "雪鸡"]), outputTags: Object.freeze(["菜肴", "腌卤"]),
    instantNeigong: true, difficulty: 3,
  }),
  craft("braise", "braise_offal_beef", "牦牛杂碎重卤", {
    baseBeats: 4, minMaterials: 2, maxMaterials: 5, preferredZones: Object.freeze(["肉", "调料"]),
    keywords: Object.freeze(["牦牛", "黄羊", "花椒", "豆瓣", "酱油"]), outputTags: Object.freeze(["菜肴", "腌卤"]),
    difficulty: 4,
  }),
  craft("braise", "braise_tofu_veg", "素卤豆干菌", {
    baseBeats: 2, minMaterials: 2, maxMaterials: 4, preferredZones: Object.freeze(["菜", "调料"]),
    keywords: Object.freeze(["豆腐", "干笋", "松茸", "蘑菇", "酱油", "海盐"]), outputTags: Object.freeze(["菜肴", "腌卤", "素"]),
    instantNeigong: true, difficulty: 2,
  }),
  craft("braise", "braise_medicinal_broth", "药膳滋补卤", {
    baseBeats: 5, minMaterials: 2, maxMaterials: 5, preferredZones: Object.freeze(["肉", "其他", "菜", "调料"]),
    keywords: Object.freeze(["雪莲", "藏红花", "山药", "雪鸡", "蜂蜜"]), outputTags: Object.freeze(["菜肴", "腌卤", "药膳"]),
    difficulty: 4,
  }),
  craft("braise", "braise_sweet_soy", "蜜汁酱卤", {
    baseBeats: 3, minMaterials: 2, maxMaterials: 4, preferredZones: Object.freeze(["肉", "调料"]),
    keywords: Object.freeze(["蜂蜜", "红糖", "酱油", "保宁醋", "五花"]), outputTags: Object.freeze(["菜肴", "腌卤", "甜"]),
    difficulty: 3,
  }),

  // ── 5. 冷窖乳酪甜品（10 工艺大类）──
  craft("coldcellar", "cold_yak_cheese", "高原牦牛奶酪", {
    baseBeats: 4, minMaterials: 1, maxMaterials: 4, preferredZones: Object.freeze(["其他", "调料"]),
    keywords: Object.freeze(["牛奶", "牦牛奶酪", "海盐", "蜂蜜"]), outputTags: Object.freeze(["食品", "乳酪"]),
    difficulty: 3,
  }),
  craft("coldcellar", "cold_milk_fan", "云南乳扇奶皮", {
    baseBeats: 3, minMaterials: 1, maxMaterials: 4, preferredZones: Object.freeze(["其他", "调料"]),
    keywords: Object.freeze(["牛奶", "乳扇", "玫瑰", "蜂蜜", "醋"]), outputTags: Object.freeze(["食品", "乳酪", "甜"]),
    difficulty: 3,
  }),
  craft("coldcellar", "cold_butter_ghee", "酥油提炼", {
    baseBeats: 3, minMaterials: 1, maxMaterials: 3, preferredZones: Object.freeze(["其他", "调料"]),
    keywords: Object.freeze(["牛奶", "牦牛奶酪", "海盐"]), outputTags: Object.freeze(["调味品", "乳酪"]),
    difficulty: 2,
  }),
  craft("coldcellar", "cold_yogurt_curd", "酸奶酪浆", {
    baseBeats: 2, minMaterials: 1, maxMaterials: 4, preferredZones: Object.freeze(["其他", "调料"]),
    keywords: Object.freeze(["牛奶", "蜂蜜", "红糖", "玫瑰"]), outputTags: Object.freeze(["食品", "乳酪", "甜"]),
    instantNeigong: true, difficulty: 2,
  }),
  craft("coldcellar", "cold_ice_jelly", "手搓冰粉凉糕", {
    baseBeats: 2, minMaterials: 1, maxMaterials: 4, preferredZones: Object.freeze(["其他", "调料", "主食"]),
    keywords: Object.freeze(["冰粉籽", "红糖", "玫瑰", "蜂蜜", "大米"]), outputTags: Object.freeze(["食品", "甜", "冷饮"]),
    instantNeigong: true, difficulty: 1,
  }),
  craft("coldcellar", "cold_rice_pudding", "冰镇醪糟甜羹", {
    baseBeats: 2, minMaterials: 2, maxMaterials: 4, preferredZones: Object.freeze(["其他", "调料", "基底与曲"]),
    keywords: Object.freeze(["醪糟", "红糖", "玫瑰", "鸡蛋", "蜂蜜"]), outputTags: Object.freeze(["食品", "甜", "冷饮"]),
    instantNeigong: true, difficulty: 2,
  }),
  craft("coldcellar", "cold_bean_paste", "绿豆沙与冰沙", {
    baseBeats: 3, minMaterials: 1, maxMaterials: 4, preferredZones: Object.freeze(["其他", "调料"]),
    keywords: Object.freeze(["绿豆", "红糖", "蜂蜜", "牛奶"]), outputTags: Object.freeze(["食品", "甜", "冷饮"]),
    difficulty: 2,
  }),
  craft("coldcellar", "cold_flower_jelly", "花露冻膏", {
    baseBeats: 3, minMaterials: 2, maxMaterials: 4, preferredZones: Object.freeze(["其他", "调料"]),
    keywords: Object.freeze(["玫瑰", "雪莲", "藏红花", "蜂蜜", "冰粉籽"]), outputTags: Object.freeze(["食品", "甜", "冷饮"]),
    difficulty: 4,
  }),
  craft("coldcellar", "cold_nut_crisp", "蜜糖酥酪点心", {
    baseBeats: 3, minMaterials: 2, maxMaterials: 4, preferredZones: Object.freeze(["其他", "调料", "主食"]),
    keywords: Object.freeze(["牦牛奶酪", "蜂蜜", "红糖", "鸡蛋", "饵块"]), outputTags: Object.freeze(["食品", "甜", "点心"]),
    difficulty: 3,
  }),
  craft("coldcellar", "cold_tea_cream", "寒泉茶酪", {
    baseBeats: 4, minMaterials: 2, maxMaterials: 4, preferredZones: Object.freeze(["其他", "调料"]),
    keywords: Object.freeze(["牛奶", "蜂蜜", "藏红花", "玫瑰", "茶"]), outputTags: Object.freeze(["食品", "甜", "乳酪"]),
    difficulty: 4,
  }),
]);

export const CRAFT_BY_ID = Object.freeze(Object.fromEntries(WORKSHOP_CRAFTS.map((c) => [c.id, c])));
export const CRAFTS_BY_WORKSHOP = Object.freeze(
  Object.fromEntries(WORKSHOP_IDS.map((wid) => [wid, Object.freeze(WORKSHOP_CRAFTS.filter((c) => c.workshopId === wid))])),
);

export const workshopOf = (workshopId) => WORKSHOP_BY_ID[workshopId] || null;
export const craftOf = (craftId) => CRAFT_BY_ID[craftId] || null;
export const craftsOfWorkshop = (workshopId) => CRAFTS_BY_WORKSHOP[workshopId] || [];
