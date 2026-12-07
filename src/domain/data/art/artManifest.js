// 美术素材登记表：游戏按字段查图，查到的才显示，查不到就只显示文字。
// 文件放在 public/art/<类>/<文件名>.webp（地点、建筑 600×300 的 2:1；舆图 1024 方；一律 webp，不入库 png），
// 这里只登记「谁有图、文件叫什么」。
// 新图入库：把切好的 webp 放进对应目录，再在下面登记一行；scripts/art/artManifest.test.js 会核对
// 登记的名字在游戏数据里真实存在、登记的文件确实在目录里。
// 每日随机过路人不用姓名登记：randomPassers.js 的身份模板控制 public/art/passer 下的图。
//
// 键的口径与 scripts/art/artPrompts.mjs 的格子 keys 一致：
//   PLACE_ART       外层据点名（QUCUO_MAP 的键）→ 文件名
//   BUILDING_ART    建筑类型（BUILDING_TYPE 的值）→ 文件名
//   BUILDING_ID_ART 个别建筑专图（建筑 id）→ 文件名，优先于类型图；给后山温泉、令狐冲墓这类
//                   用通用类型图会画错的地方单独配图
//   HOME_ART        家园设施 id（HOMESTEAD_FEATURES 里的 id）→ 文件名
//   ROOM_ART        外层据点名 → 内层房间显示名 → 文件名，放 public/art/room/（左栏位置模块在房间描写旁显示）
//   ITEM_NAME_ART    具名物品 → 文件名；同名不同物品时用「名称:品质」，优先于 ITEM_ART 的通用图。
//   MAP_ART         舆图底卷（M01）文件名，放 public/art/map/；没有就为 null，大地图只用代码画

export const PLACE_ART = Object.freeze({
  "鱼定村": "L01",
  "鱼定土司": "L02",
  "喇嘛庙": "L03",
  "白塔": "L04",
  "后山平台": "L05",
  "雪山派": "L06",
  "山洞": "L07",
  "顶峰": "L08",
  "天都镇": "L09",
  "大草甸": "L10",
  "玉泉寨": "L11",
  "黑风寨": "L12",
  "贡措海": "L13",
  "雅江": "L14",
  "广汉": "L15",
  "锦官城": "L16",
  "天龙营": "L17",
  "雾隐寨": "L18",
  "蜀南唐堡": "L19",
  "心灵之海": "L20",
  "第三新东京市": "L21",
  "打箭炉": "L22",
  "丹霞城": "L23",
  "焚风渡": "L24",
  "琼隆古墟": "L25",
});

export const BUILDING_ART = Object.freeze({
  antique: "antique",
  auction: "auction",
  bank: "bank",
  blackmarket: "blackmarket",
  bounty: "bounty",
  chest: "chest",
  cloth: "cloth",
  dungeon: "dungeon",
  escort: "escort",
  festival: "festival",
  forge: "forge",
  gamblestone: "gamblestone",
  gambling: "gambling",
  grocery: "grocery",
  hospital: "hospital",
  inn: "inn",
  jewelry: "jewelry",
  kitchen: "kitchen",
  library: "library",
  medicine: "medicine",
  pawn: "pawn",
  pigeon_coop: "pigeon_coop",
  restaurant: "restaurant",
  sect_entry: "sect_entry",
  sectshop: "sectshop",
  shop: "shop",
  smithy: "smithy",
  teahouse: "teahouse",
  temple: "temple",
  theater: "theater",
  transport: "transport",
  wuguan: "wuguan",
  xueyao_bed: "xueyao_bed",
});

export const BUILDING_ID_ART = Object.freeze({
  transport_dajianlu: "transport_dajianlu",
  forge_dajianlu: "forge_dajianlu",
  teahouse_dajianlu: "teahouse_dajianlu",
  wuguan_dajianlu: "wuguan_dajianlu",
  inn_dajianlu: "inn_dajianlu",
  shop_dajianlu: "shop_dajianlu",
  restaurant_dajianlu: "restaurant_dajianlu",
  medicine_dajianlu: "medicine_dajianlu",
  bounty_dajianlu: "bounty_dajianlu",
  shop_danxiacheng: "shop_danxiacheng",
  library_sajia: "library_sajia",
  inn_danxiacheng: "inn_danxiacheng",
  sect_entry_sajia: "sect_entry_sajia",
  bounty_sajia: "bounty_sajia",
  sectshop_sajia: "sectshop_sajia",
  wuguan_sajia: "wuguan_sajia",
  temple_sajia: "temple_sajia",
  chest_sajia: "chest_sajia",
  inn_fenfengdu: "inn_fenfengdu",
  shop_fenfengdu: "shop_fenfengdu",
  restaurant_fenfengdu: "restaurant_fenfengdu",
  sect_entry_gaju: "sect_entry_gaju",
  wuguan_gaju: "wuguan_gaju",
  sectshop_gaju: "sectshop_gaju",
  hospital_gaju: "hospital_gaju",
  temple_gaju: "temple_gaju",
  inn_qionglong: "inn_qionglong",
  shop_qionglong: "shop_qionglong",
  forge_qionglong: "forge_qionglong",
  kitchen_benmen: "kitchen_benmen",
  sect_entry_benmen: "sect_entry_benmen",
  wuguan_benmen: "wuguan_benmen",
  sectshop_benmen: "sectshop_benmen",
  library_benmen: "library_benmen",
  hospital_benmen: "hospital_benmen",
  temple_benmen: "temple_benmen",
});

// 内层房间专图：外层据点名 → 房间显示名 → 文件名（public/art/room/）。只登记有图的房间；
// 没登记的房间不显示图，外层据点图不受影响。
export const ROOM_ART = Object.freeze({
  "打箭炉": Object.freeze({
    "炉城东关": "dajianlu-01",
    "折多索桥": "dajianlu-04",
    "溜溜云亭": "dajianlu-07",
  }),
  "丹霞城": Object.freeze({
    "丹霞外城街": "danxiacheng-01",
    "三十六石柱大院": "danxiacheng-08",
    "龙象般若石窟": "danxiacheng-10",
    "班智达辩经坛": "danxiacheng-11",
  }),
  "焚风渡": Object.freeze({
    "焚风牛皮渡": "fenfengdu-01",
    "白牦牛官牧场": "fenfengdu-03",
    "十六白柱敞院": "fenfengdu-07",
    "口传密授石室": "fenfengdu-09",
  }),
  "琼隆古墟": Object.freeze({
    "对转铁索桥": "qionglong-01",
    "十二黑石柱王院": "qionglong-07",
  }),
});

// 家园设施图：HOMESTEAD_FEATURES 的设施 id → 文件名；library 与 BUILDING_ART 的
// 建筑类型 library 共用同一张图（清单 art/building/library.webp）。没登记的不显示图。
export const HOME_ART = Object.freeze({
  cooking: "home-cooking",
  fireplace: "home-fireplace",
  garden: "home-garden",
  guqin: "home-guqin",
  library: "library",
  meditation: "home-meditation",
  study: "home-study",
  telescope: "home-telescope",
  training: "home-training",
  wine: "home-wine",
});

export const MAP_ART = "qucuo";

export const NPC_ART = Object.freeze([
  "一清道长","七彩","上官虹","东方未明","严九斤","丹增","丹巴","乌婆婆","乌鸦","乐无异","乞丐老七","了因师太","于小雪","云天河","云无月","云霁微","秩秩","参昴","鱼丽","仙音","仙音的青鸟","任天翔","任清璇","何雨谢","侯敢","元朵朵","兰姐","关晚棠","净莲","凌香儿","凤鸣","刀疤镖师","北洛","卓央","卓玛","南宫煌","卫紫绫","厉天行","厉苍天","厉苍山","厉苍龙","史燕","叶轻崖","司徒瑛","吕仙儿","周小满","周铭章","呼延雪","哑奴","哑巴七","唐三少","唐仲衡","唐伯渊","唐听竹","唐老太","唐雪见","商葶苧","喇嘛庙住持","嘎则","墨团","墨童","多吉","大公鸡","大桃子","大胡子朱四","太岁","姜云凡","姜泠","姬无双","孙文墨","宋小乙","寒魄","小哼","小牧童阿索","小石头","小虎煞","小蝉","小野猪","山寨喽啰","崔市隐","巴桑","巴登阿妈","幽光灵蛾","张商人","归隐剑客","彭措","彭老四","影奴","愣头侠客","戏班旦角","才旦","扎西","护谷弟子","抱剑童子","拓跋玉儿","招财童子","持堂道人","挂单道人","探路灵鼠","断雷","无名暗卫","无尘","旺堆","明日香","景天","曲幽竹","曲灵犀","曲艳丝","木人桩改","杂耍艺人","杂货商人","李掌柜","李若由","李逍遥","来访武者","松鹤道长","林月如","柳梦璃","柳青鸢","柷敔灵卵","格桑顿珠","桑七","桑杰","桑杰朵杰","梅朵","梵衍那","楚绘","樊未离","樊枯","次仁","欧阳雪","段履霜","殷如月","江小彤","沈弄枢","沈归尘","沈既白","沈湘芸","沈澜","沈濯清","油嘴小贩","泽仁","洛桑","洛桑平措","温掌柜","游方道人","灵蛇","照微","燕未还","燕烈","燕绾烟","狼王","玄女","玄尘师太","玄甲赤骥","玉真子","王小虎","王蓉","珍珠","瑶姬","白凌霜","白婶","白术","白染霜","白猿","白玛次仁","百里屠苏","石墩儿","破军傀","磕长头的朝圣者","秦小鹊","秦红殇","穆怀青","符鬼","管家·陆福生","簪娘","素商","素商的青鸟","索朗","紫灵梦貘","紫玉","紫萱","红莲","红葵","红鳞","纪纹","纵目者","罗布桑","罗琦","罗蛇君","罗那","老仆阿福","老何","老兵退伍汉","老孙","老猎户","老道士","老阿雅婶","老齐","聂秋红","肉包","胡三爷","胭脂扣","胭脂贼","花婆","花嫂","花楹","苍青","苏宛","苏小青","苏折柳","荀杳杳","许明月","荆棘","药王幽魂","药童小九","萧沉戟","落第书生","蓝婷","薇霓","虎王","虚白道姑","虞照夜","血刀门徒·初七","血刀门徒·十三","血刀门徒·廿三","行脚僧","街头混混","裴九江","裴惊蛰","裴炽野","说书人陈七","谷月轩","贡布","贺兰昭","赤瞳貂","赤碳","赤练","赤练金雕","赤羽","赫连铸","赵灵儿","赵雅儿","赶马人阿旺","越今朝","越祈","踏云","达摩药堂师父","醉仙蝶","醉花","采药童子","金冠灵蛇","铁伯","铁牛","铁莲和尚","锦官力士","锦官差役","闻人羽","阿呆","阿奴","阿紫","阿翔","阿芷","阿萝","阿萨辛","阿财","阿赌","阿铁","阿雅","阿飞","陆寒枝","陆濯尘","陈九","陈靖仇","陈飞狐","陈默","隐龙卫","雪女之影","雪山弟子","雪山银豹","雪豹","霜华剑魄","霜影","霜魄","青玄","青衣楼老板娘","青铜偃甲","青铜面人·丙","青铜面人·乙","青铜面人·甲","青霞子","韩菱纱","顾狂澜","风吹雪","风晴雪","食蛊鸟","馋鸡偃甲","香客老夫人","骡马夫","魇兽幼体","鱼定大娘","麻九娘","黑云踏雪","黑风寨采买","黑骨","齐丽","齐照野","龙汐月","龙葵","柳含烟","金母央金","拉姆曲珍","达娃措姆","燕十三娘","苏清音","苏绛桃","鬼手苏三娘","白栖雪","夏明珠","红衣阿史那","欢喜堂护院武者","红纱魅影护法","天竺弯刀武僧","百花采香女侠","提炉散香使","百花金蚕暗卫","私挖盗玉悍客","赌石疯魔矿匪","老矿把头周瘸子","峨眉清魔弟子","锦官城便衣查税探","百花女侠","六扇门追银捕快","噶举白衣云游客","小香童","雪山查案剑客","私挖客","独眼波钦","受伤的六扇门暗探","钱不空","魏承恩","鬼算子韩九","落魄盗墓客","老石匠赵哑巴","当铺朝奉","残甲持戟卫","执灯巡库老卒","峨眉护宝女侠","蜀王亲卫校尉","青城寻卷剑客","北衙铁尺总捕","都事府清查密探","唐门撬锁巧手","六扇门守渠暗桩","锦官黑市盗宝贼","唐百机","五仙女客","鬼市截胡悍匪","独行拆锁飞贼","萨迦追档红衣使","断指老木匠鲁叔","天龙夺甲护法","唐门外姓伤兵","百机学徒暗哨","唐门千机女刺客","水闸连弩手","机关木人操偶师","天机淬毒铁卫","峨眉破邪女侠","唐堡外姓执法手","青城拆机剑客","唐堡巡阁机括手","五仙偷方采毒客","铁臂王三","套近乎的糖画师","铁口老胡","花脸猴子","换山货的牧民","货郎阿牛","收旧货的货郎","顺手牵羊小毛贼","喝高了的酒蒙子","占道赖账恶霸","江湖卖膏药骗子","嘴硬的年轻愣头侠","玉泉寨赶集摔跤壮汉","黑风寨乔装买盐小喽啰","村口霸道大公鸡","抢肉包子的野土狗王","踏峡骢","追风獒","巡江獭","踏雪犊","黑羽燕","穿云隼","日轮雀","探岩铁鼹","小鱼干傀儡","黑曜小犬","双子星铃","丹青引","听雨铃","阿依古丽","丐帮三星探路汉","驯马老汉","锦官黑市收图客","澡堂老婆子","萨迦工巧明学者","阿墨","笑敖","余味","陈狐飞","福贵","苗沧溟",
  "阿洛扎西", "朱弦", "马跃川", "格桑央绒",
  "洛桑曲培", "云丹梅朵", "赤桑多杰", "白玛令仪",
  "仁杰洛布", "玉珍桑果", "达杰听风", "索央踏浪",
  "平措乌金", "央青阿若", "多杰砾", "曲珍石燕",
  "洛丹嘉木", "沈照铃", "丹增云措", "卓嘎听雨",
  "守关把总赵铁山", "炉城铁匠郭三", "说书瞎子阿吉", "炉城歌女拉姆", "藏医老彭措", "调停客宗喀", "康巴总教头·扎巴", "锅庄大掌柜兰措",
  "收租管事·旺堆", "雕版老匠人根秋", "昆·索朗坚赞", "金轮护法·达尔巴", "昆·阿旺班智达", "大轮法王·卓玛嘉", "昆·法王丹巴坚赞",
  "摆渡老汉多吉", "牧场头人仁青", "盘道人·白衣赤列", "拜火大迦叶·燃灯", "拜火三迦叶·明空", "寻访使·楚臣", "转世法王·白衣少年", "拜火二迦叶·灿莲",
  "逆行护法·琼波", "天铁匠首·贡布", "九乘长老·木雅仲巴", "铁钎掘藏师·阿旺", "九算神婆·雍措", "象雄大宗主·桑吉坚赞", "金翅武师·阿古顿巴",
  "立春·折柳剑", "雨水·青箬笠", "惊蛰·丰隆环", "春分·玄鸟戟", "清明·杏雨伞", "谷雨·雀舌刃", "立夏·沧海蛟", "小满·浮金算", "芒种·麦秋刀", "夏至·胡旋刃", "小暑·湘妃扇", "大暑·流火鞭", "立秋·霜雁刀", "处暑·苍山铃", "白露·蒹葭露", "秋分·锦瑟摇", "寒露·惊鸿箭", "霜降·朔风刀", "立冬·玄熊裘", "小雪·迦楼罗", "大雪·天狼刃", "冬至·琉璃灯", "小寒·疏影枝", "大寒·北海鲸", "折多雪", "摩尼珠", "霜蹄铃", "照雪刃", "玄翎甲", "浣花针", "鹤鸣皋", "山鬼谣", "沧浪客", "曼陀罗", "薜荔客", "浪淘沙", "瑶池玉", "贺兰霜", "玄水盾", "朱明火", "楼兰沙", "紧那罗", "雪满弓", "玉门霜", "浮屠影", "翠微刃", "优昙华", "须弥客", "采绿谣", "玄冥斧", "寒星铳", "银羽剑", "琉璃瞳", "怒海铳",
  // 风月所九人（Item #36，R0x 轻纱九宫格 1–9 格）
  "阮曼殊", "素蘅", "仁青央宗", "顾醉棠", "饴蝶", "阿凛", "格桑赤措", "谢铃枝", "云酡",  // 第二波：苏唐（三档）、苏酥（常服+v3）与十五位厨侠常服
  "苏唐", "苏酥",
  "阿姆曲珍", "孟三娘", "冷霜华", "格桑旺姆", "鲁大碗", "江半渡", "谢竹溪", "巴特尔",
  "扎西铁肩", "白砚舟", "贡布桑", "阿卜杜", "醉半城", "唐无味", "古玄衣",
]);

// 立绘变体：同一 NPC 按节气/生辰/情境换用的替换立绘，文件放 public/art/npc/<名字>·<键>.webp。
// 键 NPC 显示名 → 变体键 → 文件名；默认主立绘仍是 NPC_ART 里的同名文件，查不到变体自动回落。
// 变体怎么挑见 domain/rules/npc/npcArtVariant.js；变体文件名不登记进 NPC_ART（它们不是独立 NPC）。
export const NPC_ART_VARIANTS = Object.freeze({
  "白栖雪": Object.freeze({
    "立春": "白栖雪·立春",
    "雨水": "白栖雪·雨水",
    "惊蛰": "白栖雪·惊蛰",
    "春分": "白栖雪·春分",
    "清明": "白栖雪·清明",
    "谷雨": "白栖雪·谷雨",
    "立夏": "白栖雪·立夏",
    "小满": "白栖雪·小满",
    "芒种": "白栖雪·芒种",
    "夏至": "白栖雪·夏至",
    "小暑": "白栖雪·小暑",
    "大暑": "白栖雪·大暑",
    "立秋": "白栖雪·立秋",
    "处暑": "白栖雪·处暑",
    "白露": "白栖雪·白露",
    "秋分": "白栖雪·秋分",
    "寒露": "白栖雪·寒露",
    "霜降": "白栖雪·霜降",
    "立冬": "白栖雪·立冬",
    "小雪": "白栖雪·小雪",
    "大雪": "白栖雪·大雪",
    "冬至": "白栖雪·冬至",
    "小寒": "白栖雪·小寒",
    "大寒": "白栖雪·大寒",
    "睡衣": "白栖雪·睡衣",
    "温泉": "白栖雪·温泉",
    "雪夜": "白栖雪·雪夜",
  }),
  "夏明珠": Object.freeze({
    "立春": "夏明珠·立春",
    "雨水": "夏明珠·雨水",
    "惊蛰": "夏明珠·惊蛰",
    "春分": "夏明珠·春分",
    "清明": "夏明珠·清明",
    "谷雨": "夏明珠·谷雨",
    "立夏": "夏明珠·立夏",
    "小满": "夏明珠·小满",
    "芒种": "夏明珠·芒种",
    "夏至": "夏明珠·夏至",
    "小暑": "夏明珠·小暑",
    "大暑": "夏明珠·大暑",
    "立秋": "夏明珠·立秋",
    "处暑": "夏明珠·处暑",
    "白露": "夏明珠·白露",
    "秋分": "夏明珠·秋分",
    "寒露": "夏明珠·寒露",
    "霜降": "夏明珠·霜降",
    "立冬": "夏明珠·立冬",
    "小雪": "夏明珠·小雪",
    "大雪": "夏明珠·大雪",
    "冬至": "夏明珠·冬至",
    "小寒": "夏明珠·小寒",
    "大寒": "夏明珠·大寒",
    "睡衣": "夏明珠·睡衣",
    "温泉": "夏明珠·温泉",
    "雪夜": "夏明珠·雪夜",
  }),
  "元朵朵": Object.freeze({
    "立春": "元朵朵·立春",
    "雨水": "元朵朵·雨水",
    "惊蛰": "元朵朵·惊蛰",
    "春分": "元朵朵·春分",
    "清明": "元朵朵·清明",
    "谷雨": "元朵朵·谷雨",
    "立夏": "元朵朵·立夏",
    "小满": "元朵朵·小满",
    "芒种": "元朵朵·芒种",
    "夏至": "元朵朵·夏至",
    "小暑": "元朵朵·小暑",
    "大暑": "元朵朵·大暑",
    "立秋": "元朵朵·立秋",
    "处暑": "元朵朵·处暑",
    "白露": "元朵朵·白露",
    "秋分": "元朵朵·秋分",
    "寒露": "元朵朵·寒露",
    "霜降": "元朵朵·霜降",
    "立冬": "元朵朵·立冬",
    "小雪": "元朵朵·小雪",
    "大雪": "元朵朵·大雪",
    "冬至": "元朵朵·冬至",
    "小寒": "元朵朵·小寒",
    "大寒": "元朵朵·大寒",
    "v3蒙眼1": "元朵朵·v3蒙眼1",
    "v3蒙眼2": "元朵朵·v3蒙眼2",
    "v3蒙眼3": "元朵朵·v3蒙眼3",
    "v3蒙眼4": "元朵朵·v3蒙眼4",
    "v3蒙眼5": "元朵朵·v3蒙眼5",
    "v3蒙眼6": "元朵朵·v3蒙眼6",
    "v3蒙眼7": "元朵朵·v3蒙眼7",
    "v3蒙眼8": "元朵朵·v3蒙眼8",
    "v3蒙眼9": "元朵朵·v3蒙眼9",
    "生辰": "元朵朵·生辰",
    "军装": "元朵朵·军装",
    "盛唐": "元朵朵·盛唐",
    "娘娘装": "元朵朵·娘娘装",
    "男友衣": "元朵朵·男友衣",
    "西洋宫装": "元朵朵·西洋宫装",
    "游侠": "元朵朵·游侠",
    "水着": "元朵朵·水着",
    "夸聪明": "元朵朵·夸聪明",
    "一贫如洗": "元朵朵·一贫如洗",
    "第一桶金": "元朵朵·第一桶金",
    "深夜温柔": "元朵朵·深夜温柔",
  }),
});

export const ITEM_ART = Object.freeze(["accessory-beads","accessory-charm","accessory-fang","accessory-hairpin","accessory-jade","accessory-mirror","accessory-ring","accessory-sachet","accessory-token","armor-apron","armor-cloth","armor-fur","armor-guard","armor-heavy","armor-leather","armor-monk","armor-soft","armor-taoist","misc-food","misc-herb","misc-key","misc-letter","misc-pill","misc-silver","misc-sutra","misc-talisman","misc-wine","weapon-crossbow","weapon-dagger","weapon-hammer","weapon-hidden","weapon-saber","weapon-spear","weapon-staff","weapon-sword","weapon-whip"]);

export const ITEM_NAME_ART = Object.freeze({
  "萨迦金铜飞轮": "萨迦金铜飞轮",
  "日月五轮": "日月五轮",
  "昆氏金刚法杵": "昆氏金刚法杵",
  "康巴厚背重刀": "康巴厚背重刀",
  "武侯破甲重弩": "武侯破甲重弩",
  "火焰铜刀": "火焰铜刀",
  "三迦叶赤铜戒刀": "三迦叶赤铜戒刀",
  "天铁掘藏钢钎": "天铁掘藏钢钎",
  "天铁九股黑杵": "天铁九股黑杵",
  "大鹏裂石爪套": "大鹏裂石爪套",
  "三色花纹法袍": "三色花纹法袍",
  "白玛草护法软甲": "白玛草护法软甲",
  "康巴牛皮马帮甲": "康巴牛皮马帮甲",
  "噶举单层白布衣": "噶举单层白布衣",
  "白牦牛毛暖氅": "白牦牛毛暖氅",
  "象雄黑石片甲": "象雄黑石片甲",
  "黑门法王氅": "黑门法王氅",
  "萨迦三色护法牌": "萨迦三色护法牌",
  "白幡口传信物": "白幡口传信物",
  "左旋雍仲黑铜牌": "左旋雍仲黑铜牌",
  "黑木琼鸟面具": "黑木琼鸟面具",
  "九眼天珠:紫": "九眼天珠",
  "辟寒火珠": "辟寒火珠",
  "八思巴玉印拓片": "八思巴玉印拓片",
  "左旋黑铜转经轮": "左旋黑铜转经轮",
  "羊肩胛卜骨挂坠": "羊肩胛卜骨挂坠",
  "康定红珊瑚串": "康定红珊瑚串",
  "朱砂印经残卷": "朱砂印经残卷",
  "雅州边茶砖": "雅州边茶砖",
  "康定红酒": "康定红酒",
  "白牦牛酥油块": "白牦牛酥油块",
  "青稞铁朵玛": "青稞铁朵玛",
  "狼曲沙金袋": "狼曲沙金袋",
  "焚风辟寒丹": "焚风辟寒丹",
  "中阴还魂散": "中阴还魂散",
});

export const QUEST_ART = Object.freeze(["baihuamen_1_huajiufengbo","baihuamen_2_guyinganxiang","baihuamen_3_shixinyudu","baihuamen_4_wuxianjiuan","baihuamen_5_hualuotusi","baihuamen_rank_yinmeiling","baihuamen_rank_zunke","baihuamen_side_1_tuimozhang","baihuamen_side_2_shishuzudecha","baihuamen_side_3_duanyucaique","blackmarket_1_powancangjin","bounty_bandit","bounty_daluma","bounty_wolves3","divine_budongmingwang","divine_dizang","divine_huxiao","divine_niepanyin","divine_shuangtianyue","emei_1_xichengshiyao","emei_2_fodaoshilian","emei_3_minjiangjiuyue","emei_4_jianchujinding","emei_cangjian_yinjian","emei_sub1_chaojingbashiba","emei_sub2_baiyuanshiyuan","emei_sub3_duanzanzhuihen","eq_awang_tiandu","eq_lama_xingjiao","eq_lizhang_tiandu","eq_zhangshang_yuquan","eq_zhuoma_goncuo","eq_zhusi_yiding","finale_neutral_baihua","finale_neutral_huanxi","finale_neutral_lama","finale_neutral_xueshan","gaibang_1_yiwanxizhou","gaibang_2_taomindejiaoyin","gaibang_3_zhangmuhedui","gaibang_4_jiuenyuxinzhai","gaibang_5_shiliudagouzhen","gaibang_join_xiaokao","gaibang_s1_xujiejiuyue","gaibang_s2_jianluyiyao","gaibang_s3_jiuguiduzu","gaze_1_mitu","gaze_2_xiashan","gaze_3_buhuan","he_yuxie_line","heifengzhai_1_wolu_yufei","heifengzhai_2_meimeidexiaoxi","heifengzhai_3_5_jieyao","heifengzhai_3_shangshan","heifengzhai_4_guanjiadetongjiling","heifengzhai_5_langyanjiuzhang","hidden_all_collect_line","huachi_1_fuhuaanqu","huanhua_1_jinshuiduanxian","huanxijiao_1_xiangzhongyi","huanxijiao_2_biwuzhaoxian","huanxijiao_3_guanjiadetanzi","huanxijiao_4_jinguanchengdeanxian","huanxijiao_5_guanjiadetuxi","huanxijiao_6_juezhanqianye","huanxijiao_6a_bangguanjia","huanxijiao_6b_bangfanyanna","huanxijiao_dive_1_caimaixiangliao","huanxijiao_dive_2_paomahuideyaoqing","huanxijiao_dive_3_gongyangyishi","huanxijiao_dive_4_yaobobiandegushi","huanxijiao_dive_5_dizidegusi","hunter_learn_quest","jinguancheng_guan1_xinren","jinguancheng_guan2_guitu","jinguancheng_guan2a_toukao","jinguancheng_guan2b_zhongli","jinguancheng_zhi2_tianduanxian","jinguancheng_zhi3_hongmotuming","lamamiao_1_xianghuoanying","lamamiao_2_canjuanjiuhui","lamamiao_3_xuenihongzhua","lamamiao_4_digongwenxin","lamamiao_5_zhongmingsanshinian","lamamiao_side_1_xueshancaoyao","lamamiao_side_2_jiumenraodao","lamamiao_side_3_dixiayaorou","lanjie_line","paoma_prep_caidan","paoma_prep_meiduo","paoma_saima","paoma_shejian","paoma_wubi","paoma_ziye","qingcheng_1_taogongdao","qingcheng_2_maoming","qingcheng_3_jianyue","qingcheng_4_shanmen_jueze","qingcheng_5_songfeng_xidu","qingcheng_side1_sishibabai","qingcheng_side2_yijianweizhen","qingcheng_side3_taijiechen","sanxingpai_1_xujiejiuyue","sanxingpai_2_sanmianjianzhen","sanxingpai_3_tongyinxuanji","sanxingpai_4_sanshinianjiushi","sanxingpai_5_jinwupowang","sanxingpai_side_1_xuwaijiuyao","sanxingpai_side_2_chiluhuo","sanxingpai_side_3_shenniaocanye","snow_leopard_quest","tangmen_1_anxianglaike","tangmen_2_tuimoqingjiang","tangmen_3_zhulintingfeng","tangmen_4_wuxianhuohuan","tangmen_5_jiaguichujian","tangmen_s1_yajiangtieyin","tangmen_s2_duanertingji","tangmen_s3_qingchengjiuzhen","tianlong_1_caodianxueshui","tianlong_2_xifengruying","tianlong_3_shishixunzong","tianlong_4_xueqitunchuan","tianlong_4_zhigeanhuo","tianlong_5_baiqizhige","tianlong_5_tieqitatu","tianlong_z1_yechaxiyan","tianlong_z2_xiuluogong","tigerside_16_fenzang","tigerside_17_qinshi","tigerside_18_heidian","tigerside_19_yirong","tigerside_20_fengkou","tusiline_2_xueshan_dizi","tusiline_3_zuihua","tusiline_4_husong","tusiline_5_daifu","tutorial_four_estates","village1_lubujianbuping","village2_jieshixiajiu","village3_zanghan_hunshi","village4_zahuoshangren_jinhuonan","village5_laolieshu_chuanren","village6_jieshichongli","wuxianjiao_1_zilanwenjing","wuxianjiao_2_dudianyiying","wuxianjiao_3_shijiejiuhen","wuxianjiao_4_chiwujiaoyi","wuxianjiao_5_yingguandingtan","wuxianjiao_side_1_shujinxiangnang","wuxianjiao_side_2_ext_yaofang","wuxianjiao_side_2_xueshanhanlu","wuxianjiao_side_3_shigujianghu","xian2_10_yinju","xian2_6_mixin","xian2_7_jiadiqi","xian2_8_tingyu","xian2_9_yupei","xueshan_1_shuangjie_wenmen","xueshan_2_hanji_tang","xueshan_3_emei_jiushu","xueshan_4_yadi_zhenxiang","xueshan_5_pojie_chushan","xueshan_side_1_xuelian_jishi","xueshan_side_2_hongtong_baiyuan","xueshan_side_3_shuangtian_wenjian","xueshan_xueyao_jiuhan","yudingcun_side1_yushan_chuhuan","yudingcun_side2_shuangshui_ka","yudingcun_side3_ye_song_chaomian","yudingtusi_1_xunshan_cuiliang","yudingtusi_2_caodian_anliang","yudingtusi_3_jiuqi_canyin","yudingtusi_4_gushu_wenxin","yudingtusi_5_dou_dizhu","yudingtusi_side1_paoma_yishi","yudingtusi_side2_anu_xunyuan","yudingtusi_side3_qiangwai_qingke","yuquanzhai_1_mumutongdemaoniu","yuquanzhai_2_liruoyoudeshangduizhang","yuquanzhai_3_danzengdemabian","yuquanzhai_4_zhuomadeqingkejiu","yuquanzhai_5_gongcuohaideyueding","yuquanzhai_6_langquyimeng","zhaxi_line"]);

// v0.24.20「更清凉」V3 立绘名册：27 位女侠有 <名字>·v3.webp，三档开关到 v3 时顶替；
// 男侠与未登记者按回退链落清凉/常服（art.js 漏斗）。
export const NPC_ART_V3 = Object.freeze([
  "雨水·青箬笠", "春分·玄鸟戟", "谷雨·雀舌刃", "小满·浮金算", "夏至·胡旋刃", "大暑·流火鞭", "处暑·苍山铃", "秋分·锦瑟摇", "霜降·朔风刀",
  "小雪·迦楼罗", "冬至·琉璃灯", "大寒·北海鲸", "摩尼珠", "照雪刃", "浣花针", "山鬼谣", "曼陀罗", "浪淘沙",
  "瑶池玉", "玄水盾", "楼兰沙", "雪满弓", "翠微刃", "优昙华", "采绿谣", "寒星铳", "琉璃瞳",  "苏唐", "苏酥",
]);
export const NPC_ART_V3_SET = new Set(NPC_ART_V3);

// 元朵朵 V3 红金蒙眼 9 姿态变体池（键稳定，全部轮换展示）
export const YUANDUODUO_V3_BLINDFOLD = Object.freeze([
  "元朵朵·v3蒙眼1", "元朵朵·v3蒙眼2", "元朵朵·v3蒙眼3",
  "元朵朵·v3蒙眼4", "元朵朵·v3蒙眼5", "元朵朵·v3蒙眼6",
  "元朵朵·v3蒙眼7", "元朵朵·v3蒙眼8", "元朵朵·v3蒙眼9",
]);

// 私密限定变体键（2026-12-07 bug 修）：这些键的立绘只在「实际私密场景」放行展示——
// 深夜、高好感、情侣关系、地点名一律不算私密（判据见 npcArtVariant.isPrivateMoment：
// 本回合真实闺房/亲密心账）。显式 override 与立绘档位（artTier=v3）同样不绕过这张表。
// 未登记的名字无私密键，行为不变。此为资源-场景限制：美术与文案不删不改。
export const NPC_ART_PRIVATE_VARIANTS = Object.freeze({
  "元朵朵": Object.freeze([
    "深夜温柔",
    "v3蒙眼1", "v3蒙眼2", "v3蒙眼3", "v3蒙眼4", "v3蒙眼5", "v3蒙眼6", "v3蒙眼7", "v3蒙眼8", "v3蒙眼9",
  ]),
});

// v0.24.18 全局「轻量版」立绘名册：登记者有 <名字>·lite.webp，开关开时在 art.js 漏斗顶替主立绘
export const NPC_ART_LITE = Object.freeze([
  "立春·折柳剑", "雨水·青箬笠", "惊蛰·丰隆环", "春分·玄鸟戟", "清明·杏雨伞", "谷雨·雀舌刃", "立夏·沧海蛟", "小满·浮金算", "芒种·麦秋刀", "夏至·胡旋刃", "小暑·湘妃扇", "大暑·流火鞭", "立秋·霜雁刀", "处暑·苍山铃", "白露·蒹葭露", "秋分·锦瑟摇", "寒露·惊鸿箭", "霜降·朔风刀", "立冬·玄熊裘", "小雪·迦楼罗", "大雪·天狼刃", "冬至·琉璃灯", "小寒·疏影枝", "大寒·北海鲸", "折多雪", "摩尼珠", "霜蹄铃", "照雪刃", "玄翎甲", "浣花针", "鹤鸣皋", "山鬼谣", "沧浪客", "曼陀罗", "薜荔客", "浪淘沙", "瑶池玉", "贺兰霜", "玄水盾", "朱明火", "楼兰沙", "紧那罗", "雪满弓", "玉门霜", "浮屠影", "翠微刃", "优昙华", "须弥客", "采绿谣", "玄冥斧", "寒星铳", "银羽剑", "琉璃瞳", "怒海铳",
  "苏唐",
]);

// 暗流恶徒立绘（V01–V54）：与 OUTLAW_LOOKS 一一对应，文件放 public/art/outlaw/<id>.webp。
// 过路恶徒（makeTransientOutlaw 产物）带 lookId 命中即出图。
export const OUTLAW_ART = Object.freeze([
  "V01", "V02", "V03", "V04", "V05", "V06", "V07", "V08", "V09", "V10",
  "V11", "V12", "V13", "V14", "V15", "V16", "V17", "V18", "V19", "V20",
  "V21", "V22", "V23", "V24", "V25", "V26", "V27", "V28", "V29", "V30",
  "V31", "V32", "V33", "V34", "V35", "V36", "V37", "V38", "V39", "V40",
  "V41", "V42", "V43", "V44", "V45", "V46", "V47", "V48", "V49", "V50",
  "V51", "V52", "V53", "V54",
]);
