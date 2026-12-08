// COOK-10 八域常驻风物食材（ING-001 ~ ING-100，共 100 条）：云 12 / 贵 13 / 川 13 / 滇 13 / 藏 12 / 蒙 12 / 康 12 / 西域 13。
// 严格对齐 docs/设计稿_百味千肴与厨艺功法任务全集.md 第一章与 §5.1 Schema；并入 INGREDIENT_GOODS 与食材袋七分区。
const items = {
  // ── 云区（YUN）──
  "诺邓火腿": {
    name: "诺邓火腿", category: "misc", quality: "蓝", tags: ["食材", "肉", "YUN"],
    freshnessDays: null, basePrice: 6,
    desc: "大理诺邓千年盐井腌出的老腿，肉色暗红透油光，生切薄片便满口坚果鲜香。",
  },
  "建水草芽": {
    name: "建水草芽", category: "misc", quality: "绿", tags: ["食材", "菜", "YUN"],
    freshnessDays: 4, basePrice: 3,
    desc: "象牙般洁白脆嫩的水生嫩茎，折断自带清甜，吊清汤最显贵气。",
  },
  "松露黑菌": {
    name: "松露黑菌", category: "misc", quality: "紫", tags: ["食材", "菜", "YUN"],
    freshnessDays: 4, basePrice: 9,
    desc: "滇北松林泥下拱出的黑疙瘩，奇香钻鼻，削薄片热油一激便满堂生香。",
  },
  "青头菌": {
    name: "青头菌", category: "misc", quality: "绿", tags: ["食材", "菜", "YUN"],
    freshnessDays: 4, basePrice: 3,
    desc: "伞面青翠带裂纹，菌肉肥厚甘甜，无毒易烹，清炒煮汤皆宜。",
  },
  "饵丝": {
    name: "饵丝", category: "misc", quality: "白", tags: ["食材", "主食", "YUN"],
    freshnessDays: 4, basePrice: 1,
    desc: "熟米饵块切成细丝，比米线更柔韧挂汤，浇一勺卤帽便成早点。",
  },
  "鹤庆吹肝": {
    name: "鹤庆吹肝", category: "misc", quality: "绿", tags: ["食材", "肉", "YUN"],
    freshnessDays: null, basePrice: 3,
    desc: "吹胀风干的腌猪肝，切片凉拌酸辣脆爽，马帮下酒硬菜。",
  },
  "路南乳饼": {
    name: "路南乳饼", category: "misc", quality: "绿", tags: ["食材", "其他", "YUN"],
    freshnessDays: 5, basePrice: 3,
    desc: "鲜羊奶点酸压成的白方饼，煎到两面焦黄夹火腿同蒸，奶香浓厚。",
  },
  "曲靖韭菜花": {
    name: "曲靖韭菜花", category: "misc", quality: "白", tags: ["调味品", "调料", "YUN"],
    freshnessDays: null, basePrice: 2,
    desc: "鲜韭花配苤蓝丝辣椒腌透，脆辣鲜香，拌米线配白肉一绝。",
  },
  "昭通天麻": {
    name: "昭通天麻", category: "misc", quality: "蓝", tags: ["食材", "菜", "YUN"],
    freshnessDays: null, basePrice: 6,
    desc: "乌蒙山林野生冬麻，切片炖雪鸡老鸭，定风止晕、药膳上品。",
  },
  "玉溪油卤腐": {
    name: "玉溪油卤腐", category: "misc", quality: "白", tags: ["调味品", "调料", "YUN"],
    freshnessDays: null, basePrice: 2,
    desc: "菜籽油浸润的红方腐乳，绵密咸鲜带辣，抹饵块炖肉皆可吊味。",
  },
  "丽江雪桃": {
    name: "丽江雪桃", category: "misc", quality: "绿", tags: ["食材", "其他", "YUN"],
    freshnessDays: 7, basePrice: 4,
    desc: "霜降方熟的大红脆桃，果肉清甜带雪气，入甜羹或配鸭肉解腻。",
  },
  "洱海弓鱼": {
    name: "洱海弓鱼", category: "misc", quality: "蓝", tags: ["食材", "鱼", "YUN"],
    freshnessDays: 2, basePrice: 5,
    desc: "鳞细肉嫩、油脂丰腴的洱海名鱼，清蒸砂锅两相宜，江湖食客争尝。",
  },
  // ── 贵区（GUI）──
  "凯里红酸汤": {
    name: "凯里红酸汤", category: "misc", quality: "绿", tags: ["调味品", "调料", "GUI"],
    freshnessDays: null, basePrice: 3,
    desc: "野生毛辣果配红椒米酒封坛发酵，酸香醇厚开胃，贵州酸汤鱼的命根。",
  },
  "苗家白酸汤": {
    name: "苗家白酸汤", category: "misc", quality: "白", tags: ["调味品", "调料", "GUI"],
    freshnessDays: null, basePrice: 2,
    desc: "淘米水自然发酵的乳白清酸，酸而不冲，煮江鱼焯时蔬最提鲜。",
  },
  "黔地木姜子": {
    name: "黔地木姜子", category: "misc", quality: "白", tags: ["调味品", "调料", "GUI"],
    freshnessDays: null, basePrice: 2,
    desc: "山苍子鲜果与籽，拍碎透出霸道柠檬辛香，爱者如命，酸汤灵魂。",
  },
  "遵义糟辣椒": {
    name: "遵义糟辣椒", category: "misc", quality: "白", tags: ["调味品", "调料", "GUI"],
    freshnessDays: null, basePrice: 2,
    desc: "剁碎红椒加姜蒜米酒封坛，酸辣鲜亮，炒饭烧鱼一勺定调。",
  },
  "毕节水豆豉": {
    name: "毕节水豆豉", category: "misc", quality: "白", tags: ["调味品", "调料", "GUI"],
    freshnessDays: null, basePrice: 2,
    desc: "带拉丝鲜浆的湿发酵豆豉，拌糊辣椒折耳根，蘸水霸主。",
  },
  "贵阳脆哨": {
    name: "贵阳脆哨", category: "misc", quality: "绿", tags: ["食材", "肉", "GUI"],
    freshnessDays: 5, basePrice: 3,
    desc: "五花肉丁炼油加料炒到酥脆焦香，撒在面、粉、豆腐上瞬间提魂。",
  },
  "从江香猪": {
    name: "从江香猪", category: "misc", quality: "蓝", tags: ["食材", "肉", "GUI"],
    freshnessDays: 3, basePrice: 5,
    desc: "黔东南小香猪，皮薄骨细、肉质细嫩无腥，烤乳猪与白切皆为绝品。",
  },
  "织金竹荪": {
    name: "织金竹荪", category: "misc", quality: "蓝", tags: ["食材", "菜", "GUI"],
    freshnessDays: null, basePrice: 6,
    desc: "雪白网裙的菌中皇后，泡发后脆嫩吸汤，与火腿山珍同炖鲜掉眉毛。",
  },
  "黔北灰豆腐": {
    name: "黔北灰豆腐", category: "misc", quality: "白", tags: ["食材", "菜", "GUI"],
    freshnessDays: null, basePrice: 2,
    desc: "桐壳灰裹烘成干果状的小豆腐，下锅吸饱酸汤鼓胀爆汁。",
  },
  "安顺裹卷皮": {
    name: "安顺裹卷皮", category: "misc", quality: "白", tags: ["食材", "主食", "GUI"],
    freshnessDays: 3, basePrice: 1,
    desc: "薄如蝉翼的米浆蒸皮，卷上辣椒脆哨绿豆芽，凉吃爽滑筋道。",
  },
  "苗岭酸鱼": {
    name: "苗岭酸鱼", category: "misc", quality: "绿", tags: ["食材", "鱼", "GUI"],
    freshnessDays: null, basePrice: 4,
    desc: "稻田鲤鱼拌糯米辣椒封坛腌透，酸香微辣，油煎炭烤骨头都酥。",
  },
  "独山盐酸菜": {
    name: "独山盐酸菜", category: "misc", quality: "白", tags: ["调味品", "调料", "GUI"],
    freshnessDays: null, basePrice: 2,
    desc: "甜酒甜酸配青菜腌出的脆爽咸菜，酸甜微辣，炒肉扣肉最解腻。",
  },
  "刺梨果": {
    name: "刺梨果", category: "misc", quality: "绿", tags: ["食材", "其他", "GUI"],
    freshnessDays: 7, basePrice: 3,
    desc: "满身小刺的金黄野果，酸涩回甘生津，酿酒熬蜜做甜汤极佳。",
  },
  // ── 川区（CHU）──
  "自贡井盐": {
    name: "自贡井盐", category: "misc", quality: "绿", tags: ["调味品", "调料", "CHU"],
    freshnessDays: null, basePrice: 3,
    desc: "千年深井熬出的细白花盐，咸味纯正回甘，川菜盐帮菜的根骨。",
  },
  "郫县红油豆瓣": {
    name: "郫县红油豆瓣", category: "misc", quality: "绿", tags: ["调味品", "调料", "CHU"],
    freshnessDays: null, basePrice: 3,
    desc: "翻晒三年的陈年老豆瓣，色泽红褐油润，炒出红油满街飘香。",
  },
  "永川黑豆豉": {
    name: "永川黑豆豉", category: "misc", quality: "白", tags: ["调味品", "调料", "CHU"],
    freshnessDays: null, basePrice: 2,
    desc: "毛霉发酵的乌黑豆豉，豉香醇厚微甜，蒸排骨炒回锅一绝。",
  },
  "涪陵榨菜": {
    name: "涪陵榨菜", category: "misc", quality: "白", tags: ["食材", "菜", "CHU"],
    freshnessDays: null, basePrice: 1,
    desc: "青菜头风干腌制，脆嫩鲜咸，切丝吊清汤或配粥饭百搭。",
  },
  "乐山甜皮鸭胚": {
    name: "乐山甜皮鸭胚", category: "misc", quality: "绿", tags: ["食材", "肉", "CHU"],
    freshnessDays: 3, basePrice: 4,
    desc: "精选麻鸭卤透挂麦芽糖浆，炸出琥珀脆皮，甜咸交融不腻口。",
  },
  "川西老腊肉": {
    name: "川西老腊肉", category: "misc", quality: "绿", tags: ["食材", "肉", "CHU"],
    freshnessDays: null, basePrice: 4,
    desc: "柏树枝烟熏一冬的黑皮腊肉，肥肉透明如琥珀，炒蒜苗干笋绝配。",
  },
  "成都鲜毛肚": {
    name: "成都鲜毛肚", category: "misc", quality: "绿", tags: ["食材", "肉", "CHU"],
    freshnessDays: 2, basePrice: 3,
    desc: "水牛黑毛肚叶瓣分明，滚汤七上八下脆嫩化渣，火锅冒菜头牌。",
  },
  "简阳大耳羊": {
    name: "简阳大耳羊", category: "misc", quality: "蓝", tags: ["食材", "肉", "CHU"],
    freshnessDays: 3, basePrice: 5,
    desc: "肉嫩无膻、汤色奶白如脂，冬至一锅羊肉汤暖透蜀中江湖。",
  },
  "峨眉鲜竹笋": {
    name: "峨眉鲜竹笋", category: "misc", quality: "白", tags: ["食材", "菜", "CHU"],
    freshnessDays: 4, basePrice: 2,
    desc: "雨后春笋剥壳脆甜，清炒腊肉或炖老鸭汤，自带山林清气。",
  },
  "川北豌豆凉粉": {
    name: "川北豌豆凉粉", category: "misc", quality: "白", tags: ["食材", "主食", "CHU"],
    freshnessDays: 3, basePrice: 1,
    desc: "白豌豆磨浆熬凝，旋成细条浇红油蒜泥，滑溜爽口。",
  },
  "崇州红苕粉": {
    name: "崇州红苕粉", category: "misc", quality: "白", tags: ["食材", "主食", "CHU"],
    freshnessDays: null, basePrice: 1,
    desc: "纯红薯淀粉漏出的手工宽粉，久煮不烂、滑韧挂汁，酸辣粉与火锅必下。",
  },
  "四川泡青菜": {
    name: "四川泡青菜", category: "misc", quality: "白", tags: ["食材", "菜", "CHU"],
    freshnessDays: null, basePrice: 1,
    desc: "十年老母水坛里泡出的酸脆青菜，煮酸菜鱼、烧血旺全靠它提酸。",
  },
  "汉源红花椒油": {
    name: "汉源红花椒油", category: "misc", quality: "蓝", tags: ["调味品", "调料", "CHU"],
    freshnessDays: null, basePrice: 5,
    desc: "鲜红贡椒浸热菜籽油慢逼出香，麻香清亮不发苦，凉菜拌面点睛。",
  },
  // ── 滇区（DIA）──
  "傣家小米辣": {
    name: "傣家小米辣", category: "misc", quality: "白", tags: ["调味品", "调料", "DIA"],
    freshnessDays: 4, basePrice: 2,
    desc: "指节长的鲜红小辣子，辣度凶猛果香足，舂鸡脚拌撒撇离不得。",
  },
  "德宏缅芫荽": {
    name: "德宏缅芫荽", category: "misc", quality: "白", tags: ["调味品", "调料", "DIA"],
    freshnessDays: 4, basePrice: 2,
    desc: "锯齿长叶的大芫荽，香气比中原香菜浓烈三倍，烤鱼舂菜必放。",
  },
  "滇南柠檬叶": {
    name: "滇南柠檬叶", category: "misc", quality: "白", tags: ["调味品", "调料", "DIA"],
    freshnessDays: 4, basePrice: 2,
    desc: "撕开便漫出清冽柑橘青香，蒸鱼包烧去腥增鲜。",
  },
  "景颇鬼鸡料": {
    name: "景颇鬼鸡料", category: "misc", quality: "绿", tags: ["调味品", "调料", "DIA"],
    freshnessDays: null, basePrice: 3,
    desc: "秘配草果姜黄辣子拌盐，拌手撕乌骨鸡酸辣冲脑，江湖号称鬼鸡魂。",
  },
  "滇南苦撒汁": {
    name: "滇南苦撒汁", category: "misc", quality: "蓝", tags: ["调味品", "调料", "DIA", "荤"],
    freshnessDays: 2, basePrice: 5,
    desc: "牛苦肠熬出的墨绿苦汁，初入口苦极、回甘无穷，配米线生肉为滇南奇味。",
  },
  "勐海香竹筒": {
    name: "勐海香竹筒", category: "misc", quality: "白", tags: ["食材", "其他", "DIA"],
    freshnessDays: 7, basePrice: 2,
    desc: "鲜嫩甜竹筒，内壁带一层薄竹膜，装糯米或肉炭火烤熟自带清甜竹香。",
  },
  "滇西芭蕉花": {
    name: "滇西芭蕉花", category: "misc", quality: "白", tags: ["食材", "菜", "DIA"],
    freshnessDays: 4, basePrice: 2,
    desc: "剥去老瓣取嫩紫花蕊，微涩爽脆，炒腊肉或包烧极富热带山野气。",
  },
  "哀牢山竹虫": {
    name: "哀牢山竹虫", category: "misc", quality: "绿", tags: ["食材", "肉", "DIA"],
    freshnessDays: 3, basePrice: 4,
    desc: "竹节里养得白胖的竹蜂幼虫，油炸到金黄酥脆，满口高蛋白奶香。",
  },
  "版纳小糯玉米": {
    name: "版纳小糯玉米", category: "misc", quality: "白", tags: ["食材", "主食", "DIA"],
    freshnessDays: 4, basePrice: 1,
    desc: "颗粒细密软糯带甜，蒸煮烤食皆宜，常作傣宴主食。",
  },
  "澜沧江罗非鱼": {
    name: "澜沧江罗非鱼", category: "misc", quality: "白", tags: ["食材", "鱼", "DIA"],
    freshnessDays: 2, basePrice: 2,
    desc: "肉厚刺少，腹塞香茅小米辣用竹片夹烤，外焦里嫩。",
  },
  "滇南酸笋": {
    name: "滇南酸笋", category: "misc", quality: "白", tags: ["食材", "菜", "DIA"],
    freshnessDays: null, basePrice: 2,
    desc: "鲜嫩甜笋切丝封坛自然发酸，闻着冲鼻、煮鸡煮鱼酸鲜销魂。",
  },
  "红河棕包米": {
    name: "红河棕包米", category: "misc", quality: "绿", tags: ["食材", "菜", "DIA"],
    freshnessDays: 4, basePrice: 3,
    desc: "棕榈树花苞，形如鱼籽，微苦回甘，配宣威火腿与胡萝卜同炒一绝。",
  },
  "五仙百花蜜曲": {
    name: "五仙百花蜜曲", category: "misc", quality: "蓝", tags: ["曲", "基底与曲", "DIA"],
    freshnessDays: null, basePrice: 6,
    desc: "秘林野花酿引配药草制曲，可酿奇香果酒与解毒药酒。",
  },
  // ── 藏区（ZAN）──
  "拉萨金酥油": {
    name: "拉萨金酥油", category: "misc", quality: "绿", tags: ["调味品", "调料", "ZAN"],
    freshnessDays: null, basePrice: 4,
    desc: "牦牛奶反复搅打出的鹅黄酥油，奶脂浓醇，打茶揉糌粑煎饼皆不可少。",
  },
  "萨迦风干牦牛肉": {
    name: "萨迦风干牦牛肉", category: "misc", quality: "蓝", tags: ["食材", "肉", "ZAN"],
    freshnessDays: null, basePrice: 5,
    desc: "寒冬雪风自然抽干的牦牛肉条，纹路紧实，生嚼耐饥、炖煮愈香。",
  },
  "阿里藏羊排": {
    name: "阿里藏羊排", category: "misc", quality: "绿", tags: ["食材", "肉", "ZAN"],
    freshnessDays: 3, basePrice: 4,
    desc: "高寒草场散养藏羊，肋排肥瘦相间、毫无土膻，手抓烤炙皆为上品。",
  },
  "藏地人参果": {
    name: "藏地人参果", category: "misc", quality: "绿", tags: ["食材", "菜", "ZAN"],
    freshnessDays: null, basePrice: 4,
    desc: "高原蕨麻块根，煮熟淋酥油撒白糖，甘甜粉糯，藏宴吉祥头盘。",
  },
  "羊卓雍错裸鲤": {
    name: "羊卓雍错裸鲤", category: "misc", quality: "蓝", tags: ["食材", "鱼", "ZAN"],
    freshnessDays: 2, basePrice: 6,
    desc: "圣湖冷水慢长，无鳞细嫩鲜甜，需得高僧或渔隐默许方能取用。",
  },
  "藏北红景天": {
    name: "藏北红景天", category: "misc", quality: "蓝", tags: ["食材", "其他", "ZAN"],
    freshnessDays: null, basePrice: 6,
    desc: "雪线岩缝里的紫红药根，入茶入汤益气抗寒，抵御高原瘴气。",
  },
  "冬虫夏草": {
    name: "冬虫夏草", category: "misc", quality: "紫", tags: ["食材", "其他", "ZAN"],
    freshnessDays: null, basePrice: 12,
    desc: "雪域至宝，炖雪鸡或泡药酒，大补内力元气，江湖千金难求。",
  },
  "酥油奶渣": {
    name: "酥油奶渣", category: "misc", quality: "白", tags: ["食材", "其他", "ZAN"],
    freshnessDays: null, basePrice: 2,
    desc: "提炼酥油后余下的干酸奶块，越嚼越香，煮粥做甜点均可。",
  },
  "藏式血肠": {
    name: "藏式血肠", category: "misc", quality: "绿", tags: ["食材", "肉", "ZAN"],
    freshnessDays: 3, basePrice: 3,
    desc: "羊血拌青稞面与野生香料灌肠煮熟，切片煎烤外酥里嫩。",
  },
  "雅鲁藏布野葱": {
    name: "雅鲁藏布野葱", category: "misc", quality: "白", tags: ["调味品", "调料", "ZAN"],
    freshnessDays: 4, basePrice: 1,
    desc: "高原细叶野葱，辛香清冽，炝锅提鲜胜过平原大葱。",
  },
  "藏地甜茶砖": {
    name: "藏地甜茶砖", category: "misc", quality: "白", tags: ["基底", "基底与曲", "ZAN"],
    freshnessDays: null, basePrice: 2,
    desc: "紧压红茶砖，配鲜奶与红糖慢煮，拉萨茶馆里日日飘香。",
  },
  "岗巴黑青稞": {
    name: "岗巴黑青稞", category: "misc", quality: "绿", tags: ["基底", "基底与曲", "ZAN"],
    freshnessDays: null, basePrice: 3,
    desc: "稀有的紫黑色高原青稞，酿酒香气倍增，磨炒面做糌粑更醇厚。",
  },
  // ── 蒙区（MEN）──
  "锡林乌珠穆沁肥尾羊": {
    name: "锡林乌珠穆沁肥尾羊", category: "misc", quality: "蓝", tags: ["食材", "肉", "MEN"],
    freshnessDays: 3, basePrice: 6,
    desc: "吃百草喝碱泉长大的草原肥尾羊，脂肪雪白清香，手把肉与烤全羊天花板。",
  },
  "草原沙葱": {
    name: "草原沙葱", category: "misc", quality: "白", tags: ["食材", "菜", "MEN"],
    freshnessDays: 4, basePrice: 2,
    desc: "戈壁沙地野生的细葱，脆嫩清香无辣气，拌羊肉包饺子解腻第一。",
  },
  "蒙古炒米": {
    name: "蒙古炒米", category: "misc", quality: "白", tags: ["食材", "主食", "MEN"],
    freshnessDays: null, basePrice: 2,
    desc: "糜子蒸炒碾壳而成的金黄熟米，泡奶茶嚼着咯吱脆，马背干粮之王。",
  },
  "察哈尔奶豆腐": {
    name: "察哈尔奶豆腐", category: "misc", quality: "绿", tags: ["食材", "其他", "MEN"],
    freshnessDays: 5, basePrice: 3,
    desc: "鲜奶发酵熬压成块，微酸奶香醇厚，拔丝或泡奶茶皆妙。",
  },
  "草原黄油奶皮": {
    name: "草原黄油奶皮", category: "misc", quality: "绿", tags: ["调味品", "调料", "MEN"],
    freshnessDays: 5, basePrice: 4,
    desc: "慢火熬鲜奶结出的厚厚蜂窝奶皮，油润香甜，卷炒米吃入口即化。",
  },
  "漠北青砖茶": {
    name: "漠北青砖茶", category: "misc", quality: "白", tags: ["基底", "基底与曲", "MEN"],
    freshnessDays: null, basePrice: 2,
    desc: "紧压老青砖，熬咸奶茶的底子，解肉腻、通脾胃，草原一日不可无。",
  },
  "科尔沁风干牛肉": {
    name: "科尔沁风干牛肉", category: "misc", quality: "绿", tags: ["食材", "肉", "MEN"],
    freshnessDays: null, basePrice: 4,
    desc: "精选牛后腿顺纹风干炭烤，手撕成丝，耐嚼顶饿。",
  },
  "野韭菜花酱": {
    name: "野韭菜花酱", category: "misc", quality: "白", tags: ["调味品", "调料", "MEN"],
    freshnessDays: null, basePrice: 2,
    desc: "草原野韭花石臼捣碎盐渍，蘸白水手把羊肉，一口鲜透天灵。",
  },
  "漠北马奶引": {
    name: "漠北马奶引", category: "misc", quality: "绿", tags: ["曲", "基底与曲", "MEN"],
    freshnessDays: 5, basePrice: 4,
    desc: "皮囊发酵的酸马奶菌引，用以酿造烈而不燥的草原策格马奶酒。",
  },
  "草原口蘑": {
    name: "草原口蘑", category: "misc", quality: "蓝", tags: ["食材", "菜", "MEN"],
    freshnessDays: 4, basePrice: 5,
    desc: "草原蘑菇圈里长出的白伞厚肉蘑菇，鲜味极浓，炖羊排吊汤一绝。",
  },
  "驼峰掌": {
    name: "驼峰掌", category: "misc", quality: "紫", tags: ["食材", "肉", "MEN"],
    freshnessDays: 3, basePrice: 10,
    desc: "漠北商队罕见珍馐，胶质丰腴似玉，文火慢扒配高汤乃王庭御膳。",
  },
  "草原血肠米肠": {
    name: "草原血肠米肠", category: "misc", quality: "绿", tags: ["食材", "肉", "MEN"],
    freshnessDays: 3, basePrice: 3,
    desc: "羊血与荞麦糯米分灌羊肠，水煮切段蘸野韭花，草原迎客大礼。",
  },
  // ── 康区（KAN）──
  "雅安藏茶砖": {
    name: "雅安藏茶砖", category: "misc", quality: "白", tags: ["基底", "基底与曲", "KAN"],
    freshnessDays: null, basePrice: 2,
    desc: "茶马古道千年来背夫扛进康区的黑茶砖，茶汤红浓陈香，打酥油茶首选。",
  },
  "丹巴香猪腿": {
    name: "丹巴香猪腿", category: "misc", quality: "蓝", tags: ["食材", "肉", "KAN"],
    freshnessDays: null, basePrice: 5,
    desc: "美人谷烟熏陈年猪腿，皮黄肉红，切片清蒸或炖松茸鲜香扑鼻。",
  },
  "折多山虫草菌": {
    name: "折多山虫草菌", category: "misc", quality: "绿", tags: ["食材", "菜", "KAN"],
    freshnessDays: 4, basePrice: 4,
    desc: "雪线草甸上的野生菌，带淡淡草木清香，烤炖皆宜。",
  },
  "泸定仙桃干": {
    name: "泸定仙桃干", category: "misc", quality: "白", tags: ["食材", "其他", "KAN"],
    freshnessDays: null, basePrice: 2,
    desc: "大渡河峡谷晒制的桃干，酸甜有嚼劲，炖肉解腻或泡酒添果香。",
  },
  "康定苦荞面": {
    name: "康定苦荞面", category: "misc", quality: "白", tags: ["食材", "主食", "KAN"],
    freshnessDays: null, basePrice: 1,
    desc: "康巴高山苦荞磨粉，烙粑粑摊煎饼自带微苦清香，最解油腻。",
  },
  "雅江细鳞鱼": {
    name: "雅江细鳞鱼", category: "misc", quality: "绿", tags: ["食材", "鱼", "KAN"],
    freshnessDays: 2, basePrice: 3,
    desc: "急流冷水细鳞鱼，肉质如蒜瓣般紧弹，适合片鱼与铜锅清灼。",
  },
  "熊山野核桃仁": {
    name: "熊山野核桃仁", category: "misc", quality: "白", tags: ["食材", "其他", "KAN"],
    freshnessDays: null, basePrice: 2,
    desc: "剥壳带着琥珀涩衣的野核桃，油润生香，入酱、炖汤或做甜点酥馅。",
  },
  "理塘牦牛舌": {
    name: "理塘牦牛舌", category: "misc", quality: "绿", tags: ["食材", "肉", "KAN"],
    freshnessDays: 3, basePrice: 4,
    desc: "厚实弹嫩的高原牛舌，老卤切片或炭火厚切炙烤，马帮锅头最爱。",
  },
  "鱼定老酸菜": {
    name: "鱼定老酸菜", category: "misc", quality: "白", tags: ["食材", "菜", "KAN"],
    freshnessDays: null, basePrice: 1,
    desc: "高原圆根萝卜叶切碎封坛发酵，酸香清爽，煮坨坨肉和洋芋汤必备。",
  },
  "康巴圆根萝卜": {
    name: "康巴圆根萝卜", category: "misc", quality: "白", tags: ["食材", "菜", "KAN"],
    freshnessDays: 4, basePrice: 1,
    desc: "高原白皮圆根，霜打后甜脆多汁，炖牦牛骨头能吸满肉油。",
  },
  "炉城红花椒": {
    name: "炉城红花椒", category: "misc", quality: "绿", tags: ["调味品", "调料", "KAN"],
    freshnessDays: null, basePrice: 3,
    desc: "干热河谷日晒的红袍花椒，果香烈而麻度沉厚，配铜锅底料极佳。",
  },
  "雅江雪水冰糖": {
    name: "雅江雪水冰糖", category: "misc", quality: "白", tags: ["调味品", "调料", "KAN"],
    freshnessDays: null, basePrice: 2,
    desc: "清澈雪水熬出的多晶老冰糖，炒糖色红亮透彻、炖雪梨不发齁。",
  },
  // ── 西域（XIY）──
  "龟兹葡萄干": {
    name: "龟兹葡萄干", category: "misc", quality: "白", tags: ["食材", "其他", "XIY"],
    freshnessDays: null, basePrice: 2,
    desc: "晾房风干的无核绿葡萄，甜如蜜糖，入抓饭、甜馕与烤肉皆妙。",
  },
  "疏勒石榴籽": {
    name: "疏勒石榴籽", category: "misc", quality: "绿", tags: ["食材", "其他", "XIY"],
    freshnessDays: 7, basePrice: 3,
    desc: "宝石般透亮的红石榴，挤汁腌羊排或撒凉菜，酸甜爆汁。",
  },
  "焚风赤沙辣子": {
    name: "焚风赤沙辣子", category: "misc", quality: "绿", tags: ["调味品", "调料", "XIY"],
    freshnessDays: null, basePrice: 3,
    desc: "沙地烈日晒出的深红甜辣子，色泽艳丽、香而不苦，大盘鸡与馕坑烤肉魂。",
  },
  "胡商胡荽籽": {
    name: "胡商胡荽籽", category: "misc", quality: "白", tags: ["调味品", "调料", "XIY"],
    freshnessDays: null, basePrice: 2,
    desc: "炒香捣碎的芫荽籽，带柑橘木香，与孜然同用是丝路炙烤绝配。",
  },
  "敦煌锁阳": {
    name: "敦煌锁阳", category: "misc", quality: "蓝", tags: ["食材", "其他", "XIY"],
    freshnessDays: null, basePrice: 6,
    desc: "戈壁沙丘下的红褐肉质茎，切片炖羊或泡烈酒，大补气血硬功。",
  },
  "吐鲁番无花果干": {
    name: "吐鲁番无花果干", category: "misc", quality: "绿", tags: ["食材", "其他", "XIY"],
    freshnessDays: null, basePrice: 3,
    desc: "扁圆蜜甜的无花果干，炖羊肉既去膻又添温润果香。",
  },
  "喀什巴旦木": {
    name: "喀什巴旦木", category: "misc", quality: "白", tags: ["食材", "其他", "XIY"],
    freshnessDays: null, basePrice: 2,
    desc: "薄壳香脆的西域杏仁，捣碎撒在甜羹烤馕与抓饭顶上增香。",
  },
  "西域黄萝卜": {
    name: "西域黄萝卜", category: "misc", quality: "白", tags: ["食材", "菜", "XIY"],
    freshnessDays: 4, basePrice: 1,
    desc: "鹅黄清甜的西域胡萝卜，切粗条焖手抓饭，甜润不夺羊香。",
  },
  "高昌白面": {
    name: "高昌白面", category: "misc", quality: "白", tags: ["食材", "主食", "XIY"],
    freshnessDays: null, basePrice: 1,
    desc: "筋道极强的西域冬麦粉，打馕、拉条子、烤包子全靠这股筋骨。",
  },
  "瀚海黑羊尾油": {
    name: "瀚海黑羊尾油", category: "misc", quality: "绿", tags: ["调味品", "调料", "XIY", "荤"],
    freshnessDays: 5, basePrice: 3,
    desc: "炼出金黄清亮羊尾油，焖抓饭、刷烤串，满巷子都是霸道肉香。",
  },
  "天山冰川雪水": {
    name: "天山冰川雪水", category: "misc", quality: "绿", tags: ["基底", "基底与曲", "XIY"],
    freshnessDays: null, basePrice: 3,
    desc: "冰川融水封坛运来，和面拉条子筋道倍增，酿葡萄酒清冽甘甜。",
  },
  "丝路胡麻油": {
    name: "丝路胡麻油", category: "misc", quality: "白", tags: ["调味品", "调料", "XIY"],
    freshnessDays: null, basePrice: 2,
    desc: "亚麻籽压榨的浓香胡麻油，泼辣子拌拉面香气直钻鼻腔。",
  },
  "玛瑙葡萄曲": {
    name: "玛瑙葡萄曲", category: "misc", quality: "蓝", tags: ["曲", "基底与曲", "XIY"],
    freshnessDays: null, basePrice: 5,
    desc: "西域古法葡萄皮自然酵母曲，酿造琥珀色葡萄酒与西域果酿。",
  },
};

export default { item: items, itemGroup: { INGREDIENT_GOODS_2: Object.keys(items) } };
