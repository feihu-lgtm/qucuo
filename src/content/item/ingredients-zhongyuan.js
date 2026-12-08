// COOK-14 中原五大食脉常驻风物食材（ING-101 ~ ING-150，共 50 条）：
// 汴梁豫地 10 / 齐鲁胶东 10 / 淮扬江南 10 / 关中秦晋 10 / 岭南楚湘 10。
// 严格对齐 docs/设计稿_百味千肴与厨艺功法任务全集.md 第六章 §6.1 与 §6.5；并入 INGREDIENT_GOODS 与食材袋七分区。
const items = {
  // ── A. 汴梁豫菜与黄河产区（ING-101 ~ ING-110）──
  "黄河金鳞大鲤": {
    name: "黄河金鳞大鲤", category: "misc", quality: "蓝", tags: ["食材", "鱼", "ZH_YU"],
    freshnessDays: 2, basePrice: 6,
    desc: "金鳞红尾、肉质细嫩无泥腥，汴梁糖醋焙面鲤鱼的唯一正主。",
  },
  "铁棍怀山药干": {
    name: "铁棍怀山药干", category: "misc", quality: "绿", tags: ["食材", "菜", "ZH_YU"],
    freshnessDays: null, basePrice: 3,
    desc: "焦作温县沙土晒制的怀山药片，久炖不散，比熊山鲜山药更宜长途囤存。",
  },
  "开封老坛甜面酱": {
    name: "开封老坛甜面酱", category: "misc", quality: "白", tags: ["调味品", "调料", "ZH_YU"],
    freshnessDays: null, basePrice: 2,
    desc: "面粉自然发酵晒透，酱红发亮、甜鲜醇厚，京酱爆炒与蘸大葱皆妙。",
  },
  "驻马店小磨香油": {
    name: "驻马店小磨香油", category: "misc", quality: "绿", tags: ["调味品", "调料", "ZH_YU"],
    freshnessDays: null, basePrice: 3,
    desc: "石磨慢研的白芝麻油，淋一滴在汤面便满屋醇香，凉拌点睛。",
  },
  "洛阳牡丹鲜花瓣": {
    name: "洛阳牡丹鲜花瓣", category: "misc", quality: "绿", tags: ["食材", "其他", "ZH_YU"],
    freshnessDays: 4, basePrice: 4,
    desc: "谷雨采下的洛阳白牡丹瓣，焯水入燕菜高汤，清香雅致。",
  },
  "道口老卤香料包": {
    name: "道口老卤香料包", category: "misc", quality: "绿", tags: ["调味品", "调料", "ZH_YU"],
    freshnessDays: null, basePrice: 3,
    desc: "陈皮砂仁草果八角配齐的百年烧鸡卤包，一包可养一锅传世老卤。",
  },
  "信阳固始老鹅": {
    name: "信阳固始老鹅", category: "misc", quality: "绿", tags: ["食材", "肉", "ZH_YU"],
    freshnessDays: 3, basePrice: 4,
    desc: "散养水田老鹅，肉紧脂香，块炖铁锅或卤制皆为硬菜。",
  },
  "河南红薯粉皮": {
    name: "河南红薯粉皮", category: "misc", quality: "白", tags: ["食材", "主食", "ZH_YU"],
    freshnessDays: null, basePrice: 1,
    desc: "晶莹筋道的宽拉皮，凉拌芥末或烩大锅菜最吸油香。",
  },
  "灵宝大红枣": {
    name: "灵宝大红枣", category: "misc", quality: "白", tags: ["食材", "其他", "ZH_YU"],
    freshnessDays: null, basePrice: 2,
    desc: "皮薄肉厚、核小甜润，蒸扣碗、炖老鸭、酿甜酒皆宜。",
  },
  "禹州白芷胡椒粉": {
    name: "禹州白芷胡椒粉", category: "misc", quality: "白", tags: ["调味品", "调料", "ZH_YU"],
    freshnessDays: null, basePrice: 2,
    desc: "白胡椒配禹州白芷现磨，胡辣汤里那一股冲鼻暖辛全靠它。",
  },

  // ── B. 齐鲁鲁菜与胶东产区（ING-111 ~ ING-120）──
  "胶东干海参": {
    name: "胶东干海参", category: "misc", quality: "紫", tags: ["食材", "鱼", "ZH_LU"],
    freshnessDays: null, basePrice: 10,
    desc: "刺粗肉厚的渤海刺参，泡发三日弹糯吸汤，葱烧海参镇席至宝。",
  },
  "章丘甜杆大葱": {
    name: "章丘甜杆大葱", category: "misc", quality: "白", tags: ["食材", "菜", "ZH_LU"],
    freshnessDays: 5, basePrice: 2,
    desc: "葱白尺余、脆甜不辣，炝锅爆肉炸葱油，鲁菜灵魂半壁江山。",
  },
  "德州扒鸡胚": {
    name: "德州扒鸡胚", category: "misc", quality: "绿", tags: ["食材", "肉", "ZH_LU"],
    freshnessDays: 3, basePrice: 4,
    desc: "肥嫩童子鸡抹蜜过油定型，入老汤文火焖透，一抖即脱骨。",
  },
  "烟台干贝瑶柱": {
    name: "烟台干贝瑶柱", category: "misc", quality: "蓝", tags: ["食材", "鱼", "ZH_LU"],
    freshnessDays: null, basePrice: 6,
    desc: "扇贝柱日晒成琥珀色，撕丝吊高汤鲜味胜过十斤老骨。",
  },
  "山东老黄酱": {
    name: "山东老黄酱", category: "misc", quality: "白", tags: ["调味品", "调料", "ZH_LU"],
    freshnessDays: null, basePrice: 2,
    desc: "黄豆大缸日晒酿成，咸香浓烈，炸酱、爆鸡丁、焖鱼头一绝。",
  },
  "乐陵金丝小枣": {
    name: "乐陵金丝小枣", category: "misc", quality: "白", tags: ["食材", "其他", "ZH_LU"],
    freshnessDays: null, basePrice: 2,
    desc: "掰开拉出金黄糖丝，做枣泥糕与八宝甜饭甜而不腻。",
  },
  "胶东鲜鲍干": {
    name: "胶东鲜鲍干", category: "misc", quality: "紫", tags: ["食材", "鱼", "ZH_LU"],
    freshnessDays: null, basePrice: 9,
    desc: "晒透的溏心干鲍，砂锅老鸡火腿慢煨，软糯弹牙。",
  },
  "济南奶汤蒲菜": {
    name: "济南奶汤蒲菜", category: "misc", quality: "绿", tags: ["食材", "菜", "ZH_LU"],
    freshnessDays: 4, basePrice: 3,
    desc: "大明湖嫩香蒲心，洁白清脆，入奶汤清烩宛如白玉。",
  },
  "鲁地精肥大肠": {
    name: "鲁地精肥大肠", category: "misc", quality: "绿", tags: ["食材", "肉", "ZH_LU"],
    freshnessDays: 2, basePrice: 3,
    desc: "反复揉洗极净的肥厚猪大肠，焯卤炸套一气呵成，九转大肠正料。",
  },
  "即墨老黄酒曲": {
    name: "即墨老黄酒曲", category: "misc", quality: "绿", tags: ["曲", "基底与曲", "ZH_LU"],
    freshnessDays: null, basePrice: 4,
    desc: "黍米陈酿古法麦曲，酒窖酿出琥珀焦香老酒，去腥吊鲜无双。",
  },

  // ── C. 淮扬苏浙与江南产区（ING-121 ~ ING-130）──
  "金华两头乌火腿": {
    name: "金华两头乌火腿", category: "misc", quality: "蓝", tags: ["食材", "肉", "ZH_HY"],
    freshnessDays: null, basePrice: 7,
    desc: "三年陈火腿中段，皮黄肉红如玛瑙，清炖腌笃鲜与蜜汁火方必备。",
  },
  "镇江三年香醋": {
    name: "镇江三年香醋", category: "misc", quality: "绿", tags: ["调味品", "调料", "ZH_HY"],
    freshnessDays: null, basePrice: 3,
    desc: "糯米固态分层发酵，色浓微甜不刺喉，蟹粉与糖醋菜点睛。",
  },
  "绍兴花雕陈曲": {
    name: "绍兴花雕陈曲", category: "misc", quality: "蓝", tags: ["曲", "基底与曲", "ZH_HY"],
    freshnessDays: null, basePrice: 5,
    desc: "鉴湖古法酒药，既可入酒窖酿女儿红，又能直入醉蟹东坡肉。",
  },
  "阳澄湖蟹粉膏": {
    name: "阳澄湖蟹粉膏", category: "misc", quality: "紫", tags: ["食材", "鱼", "ZH_HY"],
    freshnessDays: 2, basePrice: 10,
    desc: "秋风起时现拆的满罐蟹黄蟹肉，金红油润，烩狮子头豆腐一勺封神。",
  },
  "太湖银鱼干": {
    name: "太湖银鱼干", category: "misc", quality: "绿", tags: ["食材", "鱼", "ZH_HY"],
    freshnessDays: null, basePrice: 4,
    desc: "通体雪白无骨无刺，炒鸡蛋或烩莼菜羹鲜嫩如云。",
  },
  "西湖鲜莼菜": {
    name: "西湖鲜莼菜", category: "misc", quality: "蓝", tags: ["食材", "菜", "ZH_HY"],
    freshnessDays: 3, basePrice: 5,
    desc: "叶背裹着晶莹胶质的嫩水芽，滑溜清冽，配鲈鱼火腿成江南名汤。",
  },
  "高邮双黄咸鸭蛋": {
    name: "高邮双黄咸鸭蛋", category: "misc", quality: "绿", tags: ["食材", "其他", "ZH_HY"],
    freshnessDays: null, basePrice: 3,
    desc: "筷子一扎冒红油的咸蛋黄，焗南瓜、拌豆腐、包粽子咸香起沙。",
  },
  "淮扬内酯软豆腐": {
    name: "淮扬内酯软豆腐", category: "misc", quality: "白", tags: ["食材", "菜", "ZH_HY"],
    freshnessDays: 3, basePrice: 2,
    desc: "细嫩如凝脂的白豆腐，切文思豆腐万丝不粘连的唯一选材。",
  },
  "杭州龙井嫩茶芽": {
    name: "杭州龙井嫩茶芽", category: "misc", quality: "蓝", tags: ["基底", "基底与曲", "ZH_HY"],
    freshnessDays: null, basePrice: 5,
    desc: "明前嫩绿雀舌，烹龙井虾仁清香沁脾，亦可泡茶解腻。",
  },
  "扬州清炖河虾仁": {
    name: "扬州清炖河虾仁", category: "misc", quality: "绿", tags: ["食材", "鱼", "ZH_HY"],
    freshnessDays: 2, basePrice: 4,
    desc: "现剥晶莹青虾仁，弹脆清甜，清炒滑溜皆显淮扬功底。",
  },

  // ── D. 关中秦晋与西北中原产区（ING-131 ~ ING-140）──
  "山西五年老陈醋": {
    name: "山西五年老陈醋", category: "misc", quality: "绿", tags: ["调味品", "调料", "ZH_QJ"],
    freshnessDays: null, basePrice: 3,
    desc: "熏醅陈酿五年，挂碗浓黑、酸香绵长，过油肉与醋泼面之魂。",
  },
  "岐山秦椒辣面": {
    name: "岐山秦椒辣面", category: "misc", quality: "白", tags: ["调味品", "调料", "ZH_QJ"],
    freshnessDays: null, basePrice: 2,
    desc: "关中线椒石碾粗面，热油一泼红亮喷香，油泼面与臊子面必备。",
  },
  "潼关死面千层胚": {
    name: "潼关死面千层胚", category: "misc", quality: "白", tags: ["食材", "主食", "ZH_QJ"],
    freshnessDays: 3, basePrice: 1,
    desc: "盘丝卷酥的死面饼胚，炭炉烤到掉渣，夹腊汁肉嘎吱作响。",
  },
  "陕西富平霜柿饼": {
    name: "陕西富平霜柿饼", category: "misc", quality: "白", tags: ["食材", "其他", "ZH_QJ"],
    freshnessDays: null, basePrice: 2,
    desc: "挂满白霜的溏心柿饼，煎黄桂柿子饼或炖甜汤软糯流蜜。",
  },
  "晋北黄米面": {
    name: "晋北黄米面", category: "misc", quality: "白", tags: ["食材", "主食", "ZH_QJ"],
    freshnessDays: null, basePrice: 1,
    desc: "黏软金黄的黍子面，炸油糕蒸年糕，蘸红糖奶皮满口香甜。",
  },
  "陕北横山羊腩": {
    name: "陕北横山羊腩", category: "misc", quality: "绿", tags: ["食材", "肉", "ZH_QJ"],
    freshnessDays: 3, basePrice: 4,
    desc: "吃地椒草长大的陕北山羊，清炖不膻、奶汤鲜醇，羊肉泡馍正材。",
  },
  "关中臊子老醋汁": {
    name: "关中臊子老醋汁", category: "misc", quality: "白", tags: ["调味品", "调料", "ZH_QJ"],
    freshnessDays: null, basePrice: 2,
    desc: "多种香料慢熬的酸香老醋汁，浇在煎汤面里酸辣开胃。",
  },
  "宁夏中宁枸杞": {
    name: "宁夏中宁枸杞", category: "misc", quality: "白", tags: ["食材", "其他", "ZH_QJ"],
    freshnessDays: null, basePrice: 2,
    desc: "粒大肉厚、久泡不沉，炖鸡炖羊泡药酒补眼功养内力。",
  },
  "汉中米皮浆": {
    name: "汉中米皮浆", category: "misc", quality: "白", tags: ["食材", "主食", "ZH_QJ"],
    freshnessDays: 2, basePrice: 1,
    desc: "籼米石磨浓浆，上笼现蒸成柔韧热米皮，浇红油豆芽爽滑无比。",
  },
  "平遥老缸酱牛肉": {
    name: "平遥老缸酱牛肉", category: "misc", quality: "绿", tags: ["食材", "肉", "ZH_QJ"],
    freshnessDays: null, basePrice: 4,
    desc: "盐硝腌透、老汤慢煮的酱牛腱，切薄片透红如玛瑙，下酒极品。",
  },

  // ── E. 岭南楚湘粤闽产区（ING-141 ~ ING-150）──
  "新会十年老陈皮": {
    name: "新会十年老陈皮", category: "misc", quality: "蓝", tags: ["调味品", "调料", "ZH_LN"],
    freshnessDays: null, basePrice: 6,
    desc: "晒足十年的广陈皮，柑香沉厚，炖老鸭煲红豆沙、蒸鱼去腥一绝。",
  },
  "阳江黑豆豉王": {
    name: "阳江黑豆豉王", category: "misc", quality: "白", tags: ["调味品", "调料", "ZH_LN"],
    freshnessDays: null, basePrice: 2,
    desc: "颗粒乌亮松软，配排骨、蒸鱼腩、炒苦瓜豉香四溢。",
  },
  "广东广式腊肠": {
    name: "广东广式腊肠", category: "misc", quality: "绿", tags: ["食材", "肉", "ZH_LN"],
    freshnessDays: null, basePrice: 4,
    desc: "肥瘦三七配玫瑰露酒灌制，焖煲仔饭油脂渗满锅巴，甜咸浓香。",
  },
  "潮汕手打牛肉丸": {
    name: "潮汕手打牛肉丸", category: "misc", quality: "绿", tags: ["食材", "肉", "ZH_LN"],
    freshnessDays: 3, basePrice: 4,
    desc: "铁棒千锤打出的弹牙牛丸，落地能弹三寸，清汤火锅一绝。",
  },
  "湖南樟树港辣椒": {
    name: "湖南樟树港辣椒", category: "misc", quality: "蓝", tags: ["食材", "菜", "ZH_LN"],
    freshnessDays: 4, basePrice: 5,
    desc: "皮薄肉脆、前期微辣后段香甜，炒五花肉一盘千金难换。",
  },
  "浏阳红坛剁辣椒": {
    name: "浏阳红坛剁辣椒", category: "misc", quality: "白", tags: ["调味品", "调料", "ZH_LN"],
    freshnessDays: null, basePrice: 2,
    desc: "鲜红朝天椒加蒜盐封坛剁制，蒸鱼头鲜辣透骨。",
  },
  "湘西烟熏腊猪脸": {
    name: "湘西烟熏腊猪脸", category: "misc", quality: "绿", tags: ["食材", "肉", "ZH_LN"],
    freshnessDays: null, basePrice: 4,
    desc: "茶籽壳与柏枝熏透的腊猪头肉，切片爆炒蒜苗辣椒油润生香。",
  },
  "福建古田银耳": {
    name: "福建古田银耳", category: "misc", quality: "白", tags: ["食材", "菜", "ZH_LN"],
    freshnessDays: null, basePrice: 2,
    desc: "泡发如雪莲绽放，慢炖出浓稠胶质，冰糖雪梨莲子羹必备。",
  },
  "闽南古法红糟": {
    name: "闽南古法红糟", category: "misc", quality: "绿", tags: ["调味品", "调料", "ZH_LN"],
    freshnessDays: null, basePrice: 3,
    desc: "红曲酿酒余下的绯红酒糟，烧排骨、爆海鲜、醉鸡色艳酒香。",
  },
  "广式沙姜粉": {
    name: "广式沙姜粉", category: "misc", quality: "白", tags: ["调味品", "调料", "ZH_LN"],
    freshnessDays: null, basePrice: 2,
    desc: "山奈根茎晒干磨粉，自带独特辛暖幽香，焗走地鸡蘸白切肉之魂。",
  },
};

export default { item: items, itemGroup: { INGREDIENT_GOODS_ZHONGYUAN: Object.keys(items) } };
