// PR-4A 可学菜谱：19 道川西/藏边/市井名菜成菜（food）+ 19 份对应「XX配方」（食谱卷轴，背包点击使用解锁）
const LEARNABLE_SPECS = [
  {
    name: "狗不理包子", quality: "绿",
    hpRestore: 0.24, sixDimTemp: { 体魄: 1 }, buffDuration: 35,
    dishDesc: "十八道细褶捏得匀称，青稞发面松软回甜，咬开一包藏香猪鲜汁烫嘴生香，难怪连村口恶丐都揣着方子不撒手。",
    scrollDesc: "油纸包得严严实实的古早包子食谱，写着十八道褶的揉面发面与调馅秘诀，研读后可在灶台蒸制「狗不理包子」。",
  },
  {
    name: "麻婆豆腐", quality: "绿",
    hpRestore: 0.22, sixDimTemp: { 身法: 1 }, buffDuration: 30,
    dishDesc: "雅江嫩豆腐颤巍巍裹满锦官豆瓣红油，熊山花椒与牦牛肉臊子在滚汤里激出麻辣鲜香，烫口下饭最提精神。",
    scrollDesc: "锦官城老厨坊传出的麻婆豆腐食谱，详记勾三遍芡、烫豆腐不碎的手法，研读后可在灶台炒制「麻婆豆腐」。",
  },
  {
    name: "醪糟红糖汤圆", quality: "白",
    hpRestore: 0.20, sixDimTemp: { 魅力: 1 }, buffDuration: 30,
    dishDesc: "蜀南大米磨浆搓圆，下鱼定村醪糟与内江红糖滚出一碗甜香暖汤，入喉柔润，寒夜赶路喝一碗最舒坦。",
    scrollDesc: "川西市井灶台流传的甜汤食谱，载明醪糟下锅火候与红糖化浆分寸，研读后可在灶台炖制「醪糟红糖汤圆」。",
  },
  {
    name: "红糖冰粉", quality: "白",
    hpRestore: 0.16, sixDimTemp: { 悟性: 1 }, buffDuration: 30,
    dishDesc: "冰粉籽手搓凝成晶莹冻，浇满熬化了的内江红糖与安宁玫瑰花酱，入口清凉滑嫩，暑气烦闷一扫而空。",
    scrollDesc: "蜀地夏市消暑食谱，记着冰粉籽揉浆点水与熬糖秘诀，研读后可在灶台凉拌「红糖冰粉」。",
  },
  {
    name: "水煮牦牛肉", quality: "蓝",
    hpRestore: 0.28, sixDimTemp: { 体魄: 2 }, buffDuration: 35,
    dishDesc: "牦牛腱子片薄滑熟，铺上二荆条与汉源清溪花椒热油一泼，红亮滚烫、麻香直冲天灵，吃得浑身暖血沸腾。",
    scrollDesc: "川藏商路酒楼压箱底的食谱，讲透牦牛肉逆纹切片与泼油锁嫩的门道，研读后可在灶台炖制「水煮牦牛肉」。",
  },
  {
    name: "蒜泥白肉", quality: "绿",
    hpRestore: 0.20, sixDimTemp: { 身法: 1 }, buffDuration: 30,
    dishDesc: "藏香猪五花片得薄如蝉翼，蘸上雅江独蒜泥、天都镇酱油与二荆条红油，肥而不腻、蒜香利口。",
    scrollDesc: "江湖酒肆凉菜食谱，详写白肉煮制火候与独蒜擂汁比例，研读后可在灶台凉拌「蒜泥白肉」。",
  },
  {
    name: "香茅烤江鱼", quality: "绿",
    hpRestore: 0.22, sixDimTemp: { 身法: 2 }, buffDuration: 30,
    dishDesc: "狼曲冷水鱼腹中塞满拍碎的香茅草，抹贡措海盐上炭火炙烤，鱼皮焦脆、柠檬清香钻进雪白鱼肉里。",
    scrollDesc: "滇西马帮传来的烤鱼食谱，记着香茅去腥与炭火翻面时机，研读后可在灶台烤制「香茅烤江鱼」。",
  },
  {
    name: "干巴菌炒饭", quality: "蓝",
    hpRestore: 0.26, sixDimTemp: { 悟性: 2 }, buffDuration: 30,
    dishDesc: "干巴菌细撕洗净，随鸡蛋与蜀南大米在雅江菜籽油里旺火翻炒，米粒金黄分明，异香扑鼻十步可闻。",
    scrollDesc: "滇蜀山珍食谱，专解干巴菌择洗去沙与旺火逼香的窍门，研读后可在灶台炒制「干巴菌炒饭」。",
  },
  {
    name: "酸木瓜焖石斑", quality: "蓝",
    hpRestore: 0.28, sixDimTemp: { 根骨: 2 }, buffDuration: 35,
    dishDesc: "熊曲石斑鱼肉紧实带苔香，配酸木瓜与泡海椒同锅焖煮，果酸清冽、鲜辣回甘，连汤都能喝得一滴不剩。",
    scrollDesc: "山溪渔家秘传食谱，载明酸木瓜去涩提鲜与石斑控火之法，研读后可在灶台炖制「酸木瓜焖石斑」。",
  },
  {
    name: "宣威火腿蒸山药", quality: "蓝",
    hpRestore: 0.30, sixDimTemp: { 根骨: 2 }, buffDuration: 40,
    dishDesc: "玫瑰色宣威火腿薄片铺在熊山铁棍山药上，淋野葱油入笼猛蒸，咸鲜油脂渗进粉糯山药里，温补养元。",
    scrollDesc: "药膳坊抄录的蒸菜食谱，讲究火腿咸度平衡与山药蒸透不散，研读后可在灶台蒸制「宣威火腿蒸山药」。",
  },
  {
    name: "椒麻雪鸡", quality: "蓝",
    hpRestore: 0.24, sixDimTemp: { 身法: 2 }, buffDuration: 35,
    dishDesc: "雪山雪鸡白煮手撕，浇以汉源清溪花椒与野葱油现激的青麻汁，肉嫩鲜爽，麻味轻灵直透眉梢。",
    scrollDesc: "川西名厨私房食谱，详述雪鸡浸熟冰镇与青花椒擂汁之法，研读后可在灶台凉拌「椒麻雪鸡」。",
  },
  {
    name: "老卤藏猪蹄", quality: "绿",
    hpRestore: 0.24, sixDimTemp: { 体魄: 2 }, buffDuration: 45,
    dishDesc: "藏香猪五花蹄膀浸入酱油、花椒与内江红糖熬出的老卤中慢煨入骨，色泽红亮软糯，啃来胶香满口。",
    scrollDesc: "老字号卤坊传下的食谱，写明炒糖色与养卤汤的法门，研读后可在灶台卤制「老卤藏猪蹄」。",
  },
  {
    name: "雕梅扣肉", quality: "紫",
    hpRestore: 0.34, sixDimTemp: { 魅力: 2, 体魄: 1 }, buffDuration: 40,
    dishDesc: "藏香猪五花炸皮切片，夹入大理雕梅淋酱油野蜂蜜入笼久蒸，梅子酸甜化去肥腻，入口即化、唇齿留香。",
    scrollDesc: "大理与川西交汇的宴席大菜食谱，详录雕梅解腻与扣碗翻盘绝活，研读后可在灶台蒸制「雕梅扣肉」。",
  },
  {
    name: "青稞酥油煎饼", quality: "白",
    hpRestore: 0.18, sixDimTemp: { 根骨: 1 }, buffDuration: 30,
    dishDesc: "鱼定村青稞面混着牦牛奶酪烙成金黄薄饼，出锅淋一勺雪山野蜂蜜，外脆内香，马背行路最顶饿。",
    scrollDesc: "高原牧家早点食谱，记着青稞调糊与奶酪起酥的火候，研读后可在灶台煎制「青稞酥油煎饼」。",
  },
  {
    name: "芽菜脆哨饵块", quality: "白",
    hpRestore: 0.20, sixDimTemp: { 体魄: 1 }, buffDuration: 25,
    dishDesc: "饵块切条与叙府芽菜、藏香猪五花脆哨同炒，咸甜焦香裹着米韧劲，街边小摊最勾人肚肠。",
    scrollDesc: "市井早市流传的炒饵块食谱，讲清五花炼哨与芽菜提香火候，研读后可在灶台炒制「芽菜脆哨饵块」。",
  },
  {
    name: "松茸火腿清汤", quality: "紫",
    hpRestore: 0.36, sixDimTemp: { 悟性: 2, 根骨: 1 }, buffDuration: 40,
    dishDesc: "熊山松茸、宣威火腿与泡发锦官城干笋文火吊出琥珀清汤，只落几粒贡措海盐，鲜得通透、饮罢神清气爽。",
    scrollDesc: "名门寿宴压轴清汤食谱，载明三珍先后下锅与撇沫吊清之术，研读后可在灶台炖制「松茸火腿清汤」。",
  },
  {
    name: "野韭煎土豆饼", quality: "白",
    hpRestore: 0.18, sixDimTemp: { 身法: 1 }, buffDuration: 25,
    dishDesc: "玉泉寨土豆擦丝拌入鸡蛋与辛香大草甸野韭，平底少油煎到两面焦脆，野味十足。",
    scrollDesc: "山野农家小菜食谱，写着土豆去水与野韭切末留香的巧法，研读后可在灶台煎制「野韭煎土豆饼」。",
  },
  {
    name: "藏红花奶酪雪莲羹", quality: "紫",
    hpRestore: 0.38, sixDimTemp: { 悟性: 2, 魅力: 2 }, buffDuration: 45,
    dishDesc: "雪山雪莲瓣佐鲜牛奶、喇嘛庙藏红花与野蜂蜜文火慢炖，金丝浮雪、清苦回甘，乃雪域少见的滋补雅膳。",
    scrollDesc: "雪山高人留下的珍稀药膳食谱，记明藏红花浸色与雪莲入羹时机，研读后可在灶台炖制「藏红花奶酪雪莲羹」。",
  },
  {
    name: "绿豆醪糟冰酪", quality: "绿",
    hpRestore: 0.20, sixDimTemp: { 根骨: 1 }, buffDuration: 35,
    dishDesc: "起沙圆绿豆拌入鱼定村甜醪糟与鲜牦牛奶酪，冰爽绵密、豆香酒香奶香层层化开。",
    scrollDesc: "避暑雅集传出的冷膳食谱，记着绿豆煮沙不破皮与奶酪拌合秘诀，研读后可在灶台凉拌「绿豆醪糟冰酪」。",
  },
];

const items = {};
for (const s of LEARNABLE_SPECS) {
  items[s.name] = {
    name: s.name,
    category: "food",
    noRandomDrop: true,
    quality: s.quality,
    tags: ["食品", "菜肴"],
    consumable: {
      hpRestore: s.hpRestore,
      ...(s.sixDimTemp ? { sixDimTemp: s.sixDimTemp, buffDuration: s.buffDuration || 30 } : {}),
    },
    desc: s.dishDesc,
  };
  const scrollName = `${s.name}配方`;
  items[scrollName] = {
    name: scrollName,
    category: "misc",
    noRandomDrop: true,
    quality: s.quality,
    tags: ["食谱"],
    recipeName: s.name,
    desc: s.scrollDesc,
  };
}

export default { item: items, itemGroup: { RECIPE_GOODS: Object.keys(items) } };
