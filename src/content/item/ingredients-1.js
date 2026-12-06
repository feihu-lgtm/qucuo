// COOK-2 食材袋：西蜀豆花庄（feihu-lgtm/xishu-douhuazhuang@922d494 src/data.js INGREDIENTS）移植的食材调料进物品名录。
// 已在名录里的 7 条（熊山花椒、贡措海盐、熊山松茸、狼曲冷水鱼、雪山雪鸡肉、牦牛奶酪、熊猫笋）不重复登记；蒸馏器归锅具谱。
// 品阶按原价折算（1–2 白、3–5 绿、6 以上蓝）；desc 用原产地典故；标签带食材袋分区。
const items = {
  "锦官豆瓣酱": {
    name: "锦官豆瓣酱", category: "misc", quality: "白", tags: ["调味品", "调料"],
    desc: "咸鲜微辣回甜，晒足一年方出缸，锦官城菜的底子。",
  },
  "雅江菜籽油": {
    name: "雅江菜籽油", category: "misc", quality: "白", tags: ["调味品", "调料"],
    desc: "青香微辛，冷榨而成，青衣楼冷锅鱼就用这个油。",
  },
  "雪山野蜂蜜": {
    name: "雪山野蜂蜜", category: "misc", quality: "绿", tags: ["调味品", "调料"],
    desc: "甜带松脂气，量极少，何雨谢一年只收两罐。",
  },
  "大草甸孜然": {
    name: "大草甸孜然", category: "misc", quality: "白", tags: ["调味品", "调料"],
    desc: "辛香暖人，马帮从西域带回，跑马会烤肉必备。",
  },
  "黑风寨苞谷醋": {
    name: "黑风寨苞谷醋", category: "misc", quality: "白", tags: ["调味品", "调料"],
    desc: "酸得粗粝，苞谷酒糟二次发酵，巴桑说酸得正。",
  },
  "喇嘛庙藏红花": {
    name: "喇嘛庙藏红花", category: "misc", quality: "蓝", tags: ["调味品", "调料"],
    desc: "微苦暖香，能染色，入药入膳两用，佛前的东西不浪费。",
  },
  "天都镇酱油": {
    name: "天都镇酱油", category: "misc", quality: "白", tags: ["调味品", "调料"],
    desc: "咸鲜焦香，黄豆晒制，孟铁匠打铁间隙翻缸。",
  },
  "鱼定村野葱油": {
    name: "鱼定村野葱油", category: "misc", quality: "白", tags: ["调味品", "调料"],
    desc: "辛甜葱香浓，鱼定大娘春天熬的，一罐用半年。",
  },
  "青城山蕨菜": {
    name: "青城山蕨菜", category: "misc", quality: "白", tags: ["食材", "菜"],
    desc: "嫩滑微涩，青城后山所产，松鹤道长说练完剑吃这个清火。",
  },
  "熊山铁棍山药": {
    name: "熊山铁棍山药", category: "misc", quality: "白", tags: ["食材", "菜"],
    desc: "粉糯黏液多，熊山北坡沙土里挖，一杆下去三尺深。",
  },
  "雪山雪莲瓣": {
    name: "雪山雪莲瓣", category: "misc", quality: "蓝", tags: ["食材", "其他"],
    desc: "清苦回甘冰凉，雪山顶峰雪莲心里采，何雨谢一年只许采三瓣。",
  },
  "贡措海苔花": {
    name: "贡措海苔花", category: "misc", quality: "白", tags: ["食材", "菜"],
    desc: "鲜而微腥，贡措海浅滩石上刮的，丹增说那是湖底长上来的头发。",
  },
  "大草甸野韭": {
    name: "大草甸野韭", category: "misc", quality: "白", tags: ["食材", "菜"],
    desc: "辛香冲鼻，比家韭冲三倍，春天头茬最嫩。",
  },
  "青衣江团鱼": {
    name: "青衣江团鱼", category: "misc", quality: "绿", tags: ["食材", "鱼"],
    desc: "肉厚无刺胶质重，冷锅鱼的正主，青衣楼一天用二十条。",
  },
  "贡措海裂腹鱼": {
    name: "贡措海裂腹鱼", category: "misc", quality: "绿", tags: ["食材", "鱼"],
    desc: "肉紧微咸自带盐味，贡措海深处，一年只吃一次是丹增的规矩。",
  },
  "熊曲石斑": {
    name: "熊曲石斑", category: "misc", quality: "白", tags: ["食材", "鱼"],
    desc: "肉嫩带苔香，熊曲急流石下，老孙钓的，一年只有两个月肥。",
  },
  "牦牛腱子肉": {
    name: "牦牛腱子肉", category: "misc", quality: "白", tags: ["食材", "肉"],
    desc: "纤维粗肉味浓，玉泉寨牧民散养，炖三时辰才烂，急不得。",
  },
  "藏香猪五花": {
    name: "藏香猪五花", category: "misc", quality: "绿", tags: ["食材", "肉"],
    desc: "脂香带松果味，雪山派后山散养，吃松果野菌长大，烤起来满山香。",
  },
  "大草甸黄羊腿": {
    name: "大草甸黄羊腿", category: "misc", quality: "绿", tags: ["食材", "肉"],
    desc: "肉紧膻味轻，跑马大会烤全羊用的就是这个。",
  },
  "牛奶": {
    name: "牛奶", category: "misc", quality: "白", tags: ["食材", "其他"],
    desc: "鱼定村家家户户养的乳牛产的，一大早现挤，还温着，奶皮子厚。",
  },
  "鸡蛋": {
    name: "鸡蛋", category: "misc", quality: "白", tags: ["食材", "其他"],
    desc: "灶房后头那几只芦花鸡下的，个头不大，蛋黄却红得发亮。",
  },
  "鱼定村青稞": {
    name: "鱼定村青稞", category: "misc", quality: "白", tags: ["基底", "基底与曲"],
    desc: "粗嚼劲足微甜，糌和青稞饼的原料。也是酿青稞酒的底子，高原的酒都从它来。",
  },
  "玉泉寨土豆": {
    name: "玉泉寨土豆", category: "misc", quality: "白", tags: ["食材", "菜"],
    desc: "粉沙煮烂即化，不挑地，石头缝也长。",
  },
  "雅江嫩豆腐": {
    name: "雅江嫩豆腐", category: "misc", quality: "白", tags: ["食材", "菜"],
    desc: "嫩豆香易碎，青衣江的水点的卤，别处做不出。",
  },
  "大草甸蘑菇": {
    name: "大草甸蘑菇", category: "misc", quality: "白", tags: ["食材", "菜"],
    desc: "鲜肉厚伞大，雨后草坡上的白伞，不能生吃。",
  },
  "锦官城干笋": {
    name: "锦官城干笋", category: "misc", quality: "白", tags: ["食材", "菜"],
    desc: "脆吸味耐煮，雅江鲜笋晒干运来，泡发要一夜。",
  },
  "二荆条辣椒": {
    name: "二荆条辣椒", category: "misc", quality: "白", tags: ["调味品", "调料"],
    desc: "川西二荆条，辣得香不辣得燥，回口还带一点甜。",
  },
  "汉源清溪花椒": {
    name: "汉源清溪花椒", category: "misc", quality: "绿", tags: ["调味品", "调料"],
    desc: "贡椒，唐代就进贡的那种，麻得正，不苦不涩。",
  },
  "泡海椒": {
    name: "泡海椒", category: "misc", quality: "白", tags: ["调味品", "调料"],
    desc: "老坛泡足一年的海椒，鱼香味的魂，剁碎了油一激就出香。",
  },
  "保宁醋": {
    name: "保宁醋", category: "misc", quality: "绿", tags: ["调味品", "调料"],
    desc: "阆中麸醋，酸得柔和回甜，跟苞谷醋两路子，这个温柔。",
  },
  "潼川豆豉": {
    name: "潼川豆豉", category: "misc", quality: "白", tags: ["调味品", "调料"],
    desc: "豆豉乌黑发亮，豉香浓，回锅肉离了它就不对。",
  },
  "叙府芽菜": {
    name: "叙府芽菜", category: "misc", quality: "白", tags: ["调味品", "调料"],
    desc: "宜宾芽菜，咸甜脆嫩，燃面、咸烧白都靠它吊味。",
  },
  "玫瑰花酱": {
    name: "玫瑰花酱", category: "misc", quality: "绿", tags: ["调味品", "调料"],
    desc: "昆明安宁玫瑰舂的酱，甜里带花香，蘸乳扇是一绝。",
  },
  "酸木瓜": {
    name: "酸木瓜", category: "misc", quality: "白", tags: ["调味品", "调料"],
    desc: "滇西酸木瓜，煮鱼酸汤的酸是果酸，不是醋酸，清香。",
  },
  "香茅草": {
    name: "香茅草", category: "misc", quality: "白", tags: ["调味品", "调料"],
    desc: "傣家香茅，手一拍就出柠檬香，烤鱼包肉都用它。",
  },
  "单山蘸水": {
    name: "单山蘸水", category: "misc", quality: "白", tags: ["调味品", "调料"],
    desc: "昆明单山蘸水，辣椒面配了十几种香料，蘸什么都香。",
  },
  "雅江独蒜": {
    name: "雅江独蒜", category: "misc", quality: "白", tags: ["调味品", "其他"],
    desc: "独头蒜，辣而不冲，蒜泥白肉的魂，一瓣顶三瓣。",
  },
  "鱼定村醪糟": {
    name: "鱼定村醪糟", category: "misc", quality: "绿", tags: ["调味品", "其他"],
    desc: "糯米酒酿，甜润带酒香，醪糟汤圆、糟香菜的底子。",
  },
  "宣威火腿": {
    name: "宣威火腿", category: "misc", quality: "绿", tags: ["食材", "肉"],
    desc: "滇腿，切开是玫瑰色，咸香吊汤第一，切片空口吃也行。",
  },
  "见手青": {
    name: "见手青", category: "misc", quality: "绿", tags: ["食材", "菜"],
    desc: "牛肝菌，手一摸就青，必须炒透——炒不透就见小人。",
  },
  "鸡枞菌": {
    name: "鸡枞菌", category: "misc", quality: "绿", tags: ["食材", "菜"],
    desc: "蚁巢上长的，鲜得掉眉毛，撕丝炸油鸡枞能香一罐。",
  },
  "干巴菌": {
    name: "干巴菌", category: "misc", quality: "绿", tags: ["食材", "菜"],
    desc: "其貌不扬一身褶子，异香，云南人拿它当宝贝。",
  },
  "大理乳扇": {
    name: "大理乳扇", category: "misc", quality: "绿", tags: ["食材", "其他"],
    desc: "牛奶拉成扇，烤到鼓泡蘸玫瑰糖，白族人的甜。",
  },
  "石屏豆腐": {
    name: "石屏豆腐", category: "misc", quality: "白", tags: ["食材", "菜"],
    desc: "井水点的豆腐，烤到鼓泡包浆，外焦里嫩。",
  },
  "饵块": {
    name: "饵块", category: "misc", quality: "白", tags: ["食材", "主食"],
    desc: "大米舷的，烧饵块抹上酱，昆明人的一天从它开始。",
  },
  "过桥米线": {
    name: "过桥米线", category: "misc", quality: "白", tags: ["食材", "主食"],
    desc: "米线细白，汤要滚，料自己往下烫，讲究个顺序。",
  },
  "折耳根": {
    name: "折耳根", category: "misc", quality: "白", tags: ["食材", "菜"],
    desc: "鱼腥草，爱的人爱死，恨的人绕道，凉拌最凶。",
  },
  "雕梅": {
    name: "雕梅", category: "misc", quality: "绿", tags: ["食材", "其他"],
    desc: "大理雕梅，用刀雕出纹的梅子，酸甜开胃，炖肉解腻。",
  },
  "绿豆": {
    name: "绿豆", category: "misc", quality: "白", tags: ["食材", "其他"],
    desc: "圆绿豆，煮汤起沙，夏天一锅绿豆汤最解暑。",
  },
  "内江红糖": {
    name: "内江红糖", category: "misc", quality: "白", tags: ["调味品", "调料"],
    desc: "内江红糖，甜得厚，凉糕冰粉少不了它。",
  },
  "冰粉籽": {
    name: "冰粉籽", category: "misc", quality: "白", tags: ["食材", "其他"],
    desc: "冰粉籽手搓出浆，点成冰粉，颤巍巍一碗清凉。",
  },
  "蜀南大米": {
    name: "蜀南大米", category: "misc", quality: "白", tags: ["基底", "基底与曲"],
    desc: "蜀南大米，蒸饭粒粒分明，豆花饭的底。蒸熟了拌曲，就是蜀地酒的根。",
  },
  "麦芽": {
    name: "麦芽", category: "misc", quality: "绿", tags: ["基底", "基底与曲"],
    desc: "大麦发芽、晾晒成芽，麦香浓醇，酿麦酒、做麦芽糖的底子。北地酒坊多用此物。",
  },
  "甜酒曲": {
    name: "甜酒曲", category: "misc", quality: "白", tags: ["曲", "基底与曲"],
    desc: "根霉小曲，米酒快酿的引子，蜀地酒坊家家灶头备着一包。",
  },
  "麦曲": {
    name: "麦曲", category: "misc", quality: "绿", tags: ["曲", "基底与曲"],
    desc: "麦子发霉制曲，黄酒的糖化发酵全靠它，越陈的曲越香。",
  },
  "大曲": {
    name: "大曲", category: "misc", quality: "绿", tags: ["曲", "基底与曲"],
    desc: "小麦踩成的大块曲，烧酒的引子——蒸馏酒是打箭炉马帮带回的新货，蜀地人起初嫌它烈。",
  },
  "藏曲": {
    name: "藏曲", category: "misc", quality: "绿", tags: ["曲", "基底与曲"],
    desc: "藏地青稞酒曲，掺了高原野花，玉泉寨牧人冬春蒸青稞就靠它。",
  },
  "竹签": {
    name: "竹签", category: "misc", quality: "白", tags: ["食材", "其他"],
    desc: "削尖的竹签，穿肉穿菜，烤串的家伙什。",
  },
  // 食材袋扩容：背篓 +20 份（鱼定村货郎有卖），马帮驮袋 +40 份（茶马商队交好以上相赠，COOK-6 接线）
  "背篓": {
    name: "背篓", category: "misc", quality: "白", tags: ["行囊", "扩容"],
    desc: "鱼定村竹篾编的背篓，背带磨得油亮，往里一码能多装二十份山货菜蔬。",
  },
  "马帮驮袋": {
    name: "马帮驮袋", category: "misc", quality: "蓝", tags: ["行囊", "扩容"],
    desc: "茶马商队用的牛皮驮袋，左右两兜搭在鞍上，能多驮四十份料，跑一趟炉城都不嫌沉。",
  },
};

export default { item: items, itemGroup: { INGREDIENT_GOODS: Object.keys(items) } };
