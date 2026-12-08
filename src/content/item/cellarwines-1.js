// COOK-7A 溪边酒窖十八成品酒+酸败酒：全部经 cellarBrewing 确定性配方产出。
// tags 沿用现有酒类口径：正餐酒 ["酒","食品"]、药酒系 ["酒","药酒"]（三菜一酒/夜话/战前餐通道同认）。
const items = {
  // ── 12 本酿（无需蒸馏器）──
  "溪边青稞米酒": { name: "溪边青稞米酒", category: "misc", noRandomDrop: true, quality: "白", tags: ["酒", "食品", "米酒"], consumable: { hpRestore: 0.08 }, desc: "鱼定村青稞下甜酒曲快酿，乳白微甜，配醪糟红糖羹最稳。" },
  "青稞黄酒": { name: "青稞黄酒", category: "misc", noRandomDrop: true, quality: "绿", tags: ["酒", "食品"], consumable: { hpRestore: 0.1 }, desc: "麦曲慢发酵，酒色琥珀，醇厚挂喉，泡药引子也使得。" },
  "青稞浊酒": { name: "青稞浊酒", category: "misc", noRandomDrop: true, quality: "白", tags: ["酒", "食品"], consumable: { hpRestore: 0.08 }, desc: "大曲不蒸馏的本酿，浊而冲，马帮汉子就爱这口糙劲。" },
  "藏家青稞酒": { name: "藏家青稞酒", category: "misc", noRandomDrop: true, quality: "绿", tags: ["酒", "食品", "米酒"], consumable: { hpRestore: 0.1 }, desc: "藏曲带高原野花香气，酸甜清亮，玉泉寨冬春的待客酒。" },
  "糯米甜酒": { name: "糯米甜酒", category: "misc", noRandomDrop: true, quality: "白", tags: ["酒", "食品", "米酒"], consumable: { hpRestore: 0.08 }, desc: "蜀南大米下甜酒曲，甜润绵软——米酒配甜，甜点席面压舱石。" },
  "蜀南黄酒": { name: "蜀南黄酒", category: "misc", noRandomDrop: true, quality: "绿", tags: ["酒", "食品"], consumable: { hpRestore: 0.1 }, desc: "米香麦曲味，温一壶下肚四肢发暖，泡药酒的上等底。" },
  "米香浊酒": { name: "米香浊酒", category: "misc", noRandomDrop: true, quality: "白", tags: ["酒", "食品"], consumable: { hpRestore: 0.08 }, desc: "大曲米酿未馏，米糟香冲鼻，庄稼人解乏的粗酒。" },
  "藏式米酒": { name: "藏式米酒", category: "misc", noRandomDrop: true, quality: "绿", tags: ["酒", "食品", "米酒"], consumable: { hpRestore: 0.1 }, desc: "藏曲点化蜀南米，清甜里透一丝野花香，别具一格。" },
  "麦芽甜酿": { name: "麦芽甜酿", category: "misc", noRandomDrop: true, quality: "白", tags: ["酒", "食品", "米酒"], consumable: { hpRestore: 0.08 }, desc: "麦芽糖化快酿，甜如麦芽糖化了水，孩子闻着都馋。" },
  "麦芽黄酒": { name: "麦芽黄酒", category: "misc", noRandomDrop: true, quality: "绿", tags: ["酒", "食品"], consumable: { hpRestore: 0.1 }, desc: "北地酒坊的路子，麦香厚重，越陈越醇。" },
  "麦烧浊酒": { name: "麦烧浊酒", category: "misc", noRandomDrop: true, quality: "白", tags: ["酒", "食品"], consumable: { hpRestore: 0.08 }, desc: "大曲麦酿未馏，辛辣直冲，赶考书生不敢沾的烈糙。" },
  "藏曲麦酒": { name: "藏曲麦酒", category: "misc", noRandomDrop: true, quality: "绿", tags: ["酒", "食品", "米酒"], consumable: { hpRestore: 0.1 }, desc: "藏曲野花配麦芽糖香，高原与平原在坛子里握手。" },
  // ── 6 蒸馏系（须锦官城蒸馏器）──
  "青稞烧刀子": { name: "青稞烧刀子", category: "misc", noRandomDrop: true, quality: "蓝", tags: ["酒", "食品"], consumable: { hpRestore: 0.12, sixDimTemp: { 体魄: 1 }, buffDuration: 20 }, desc: "天锅蒸馏出的烈货，入喉一线火烧到胃——泡药酒的头号底子。" },
  "蜀南烧酒": { name: "蜀南烧酒", category: "misc", noRandomDrop: true, quality: "蓝", tags: ["酒", "食品"], consumable: { hpRestore: 0.12, sixDimTemp: { 体魄: 1 }, buffDuration: 20 }, desc: "米香烧烈，绵里藏针，打箭炉马帮拿它当硬通货。" },
  "麦香烧酒": { name: "麦香烧酒", category: "misc", noRandomDrop: true, quality: "蓝", tags: ["酒", "食品"], consumable: { hpRestore: 0.12, sixDimTemp: { 体魄: 1 }, buffDuration: 20 }, desc: "麦曲烧酒，北地凛冽，一碗下去寒气散半。" },
  "高原烈酒": { name: "高原烈酒", category: "misc", noRandomDrop: true, quality: "蓝", tags: ["酒", "食品"], consumable: { hpRestore: 0.12, sixDimTemp: { 体魄: 2 }, buffDuration: 20 }, desc: "藏曲青稞再经天锅，烈得像雪线风，康巴汉子也要眯眼。" },
  "固本药酒": { name: "固本药酒", category: "misc", noRandomDrop: true, quality: "蓝", tags: ["酒", "药酒"], consumable: { hpRestore: 0.15, sixDimTemp: { 根骨: 1, 体魄: 1 }, buffDuration: 30 }, desc: "黄酒底蒸馏提醇泡药材，温补固本，战前饮一盏气血绵长。" },
  "清风药酒": { name: "清风药酒", category: "misc", noRandomDrop: true, quality: "蓝", tags: ["酒", "药酒"], consumable: { energyRestore: 3, dispel: true }, desc: "药香清冽，解乏散瘴，行路人葫芦里常备的一口。" },
  // ── COOK-14 中原名曲本酿（即墨老黄酒曲 / 绍兴花雕陈曲）──
  "即墨老黄酒": { name: "即墨老黄酒", category: "misc", noRandomDrop: true, quality: "蓝", tags: ["酒", "食品"], consumable: { hpRestore: 0.12, sixDimTemp: { 根骨: 1 }, buffDuration: 25 }, desc: "即墨老黄酒曲配麦芽慢酿陈化，酒色琥珀带焦香，温饮暖胃吊鲜。" },
  "绍兴花雕女儿红": { name: "绍兴花雕女儿红", category: "misc", noRandomDrop: true, quality: "蓝", tags: ["酒", "食品"], consumable: { hpRestore: 0.14, sixDimTemp: { 魅力: 1, 悟性: 1 }, buffDuration: 25 }, desc: "绍兴花雕陈曲配蜀南大米封坛陈酿，醇厚绵甜，江南醉蟹与雅集上选。" },
  // ── 错期变味产物 ──
  "酸败酒": { name: "酸败酒", category: "misc", noRandomDrop: true, quality: "白", tags: ["酒"], consumable: { hpRestore: 0.01 }, desc: "起了白醭的酸水，酒气全失，只剩一股醋味——错期未起的下场。" },
};
export default { item: items, itemGroup: { CELLAR_WINES: Object.keys(items) } };
