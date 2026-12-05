// 体貌库预设、开局八立绘对应体貌与灵兽化形体貌档案（纯数据与纯函数）
// ============================================================================
// 对齐 bodyProfile.js 十二项字段（公开 7 + 私密 5）、public/portraits/player/ 八张预制立绘、
// PR PR238 成年女子硬口径（ADULT_HUMAN_FORM）与游戏内置 ■模式 写作规则。
import { BODY_FIELDS, INTIMATE_FIELDS, PUBLIC_FIELDS, emptyBodyProfile } from "./bodyProfile.js";

// 开局 8 张预制立绘（public/portraits/player/），每张一一对应一套成年人十二项体貌。
export const PLAYER_PORTRAIT_PRESETS = Object.freeze([
  Object.freeze({
    id: "male",
    file: "male.webp",
    name: "藏剑游侠",
    defaultGender: "男",
    tag: "男 · 沉稳剑客 · 30岁",
    profile: Object.freeze({
      height: "一米八四，肩宽背厚，站定如孤峰压阵，身量比寻常汉子高出半头",
      build: "久历风霜练出的结实精悍身板，宽肩厚背，八块腹肌如凿石刻纹，人鱼线深陷进胯骨",
      face: "浓眉深目，眼角带一点历经世事的浅纹，蓄修剪利落的短须胡茬，左耳嵌一枚小银钉",
      skin: "高原风日晒出的深麦色，脖颈与指节泛着暖褐光泽，掌心与虎口磨着厚实剑茧",
      hair: "乌黑微卷长发随手高束作凌乱丸子髻，额前与鬓角垂着几缕不羁碎卷",
      voice: "低沉沙哑，语速稳缓，凑近耳畔开口时带明显的胸腔低鸣",
      clothing: "黑底金纹藏式长袍内搭素白交领中衣，胸前斜挂金铜松石红穗挂坠，背后负黑金缠柄长剑",
      scars: "左肩胛与肋侧留着几道陈年剑痕，早已养作浅白细纹",
      scent: "冷铁、旧剑油、陈年松烟混着高原暖热阳气，贴近颈侧能闻到一点淡烈酒味",
      intimate: "屁股厚实紧绷、收得极稳极有力道；胯下阳具修长粗硕，勃起约七寸余、柱身微翘且青筋盘虬，龟头饱满滚烫；底下囊袋紧实沉坠，两颗蛋蛋圆大饱满；体表常年燥热，单手便能稳稳托住对方腰臀",
      sensitive: "后颈发际皮肤比背脊更细嫩，热气拂过便骤然起一层细栗；胸口肌理厚实滚烫，掌心慢揉胸侧时胸腔压出低沉闷喘；下腹腹肌收得紧实，指尖顺着人鱼线往下划会本能绷硬；后腰窝深陷有力，被扣住按揉时肩背骤沉、呼吸彻底压低",
      habit: "习惯不动声色把控全局节奏，先护稳对方再步步深入，事后会用温热大掌替人拢衣暖手",
    }),
  }),
  Object.freeze({
    id: "female",
    file: "female.webp",
    name: "紫袍花商",
    defaultGender: "女",
    tag: "女 · 雍容花商 · 24岁",
    profile: Object.freeze({
      height: "身量高挑，腰细颈长，仪态端雅从容，举手投足自带压场风度",
      build: "年满十八岁以上的成年丰润沙漏身段，胸脯高耸盈握，细腰平腹带着浅淡软肉，胯宽臀大而曲线饱满",
      face: "鹅蛋脸，琥珀凤眼微挑含笑，唇色明艳，眉心点一枚蓝宝松石花钿，成熟妩媚而不轻浮",
      skin: "温润暖白的象牙瓷肌，双颊带浅桃红晕，颈侧与胸口肌肤细滑暖热",
      hair: "浓密乌发高盘云髻，插金钗步摇、垂两串细长金珠流苏，耳际落几缕柔卷碎发",
      voice: "清润带一点慵懒柔媚的鼻音，说话不疾不徐，故意放轻尾音时极勾人心神",
      clothing: "紫金织花宽袖华袍内衬白金绣纹抹胸，颈间垂细链，耳戴长金流苏坠，手执竹骨长杆",
      scars: "周身光洁细腻，唯右锁骨下方一点极淡的朱砂小痣",
      scent: "西蜀名香、沉水檀木混着一缕微甜桂花脂粉气，贴身温热后越发醇厚醉人",
      intimate: "双乳如熟透雪梨般丰硕软弹、乳晕浅粉、乳尖挺翘敏感；大而肉厚的蜜桃屁股饱满沉软、揉捏极易陷指泛红；腿心花穴肥厚紧致，微绽时粉嫩湿热，芳草稀疏柔软",
      sensitive: "胸口肌肤细滑暖热、弧度饱满，指腹沿着胸侧慢揉时很快透出一片浅红；后腰窝深软纤细，掌心一扣上去便顺势塌腰发软；小腹温润平坦，轻抚打圈时呼吸会骤然乱成细碎轻喘；臀侧圆润弹手、大腿内侧细嫩滚烫，稍一揉捏双腿便会下意识合拢轻颤",
      habit: "表面八面玲珑占尽主动，亲密时擅长反客为主与慢声撩拨，情绪上头时才会泄出低软娇吟",
    }),
  }),
  Object.freeze({
    id: "other",
    file: "other.webp",
    name: "朔风刀客",
    defaultGender: "其他",
    tag: "中性 · 孤冷刀客 · 25岁",
    profile: Object.freeze({
      height: "一米七九，身形清瘦修长，披氅负刀立在雪风里如一截冷硬松干",
      build: "常年独行练出的修长窄骨架，肩平腰极细，六块薄腹肌与人鱼线紧韧干净，毫无冗余赘肉",
      face: "清瘦冷峻的侧颜，眉峰锐利、眼尾狭长，眸色沉静疏离，左耳一点细小银钉",
      skin: "风雪吹出的浅麦偏冷肤色，指节修长骨感，常年偏凉",
      hair: "乌黑半长散乱碎发垂过肩颈，戴黑金竹篾斗笠，发梢与帽檐常落着碎雪",
      voice: "清冷偏低、少言寡语，气息偏凉，贴近低语时带一丝克制不住的微哑",
      clothing: "玄黑暗金纹厚大氅沾着雪沫，内衬紧身黑劲装，背负金装缠柄长刀与暗红刀穗",
      scars: "左臂外侧与侧腹有两道旧刀伤，平时全藏在厚氅与紧身中衣之下",
      scent: "凛冽雪水、冷铁刀鞘与干草药气，褪去外氅贴近后带一点淡苦松脂味",
      intimate: "窄翘紧实的修长屁股肌理分明，体表偏凉而贴合久了极烫；脱去玄甲后锁骨、薄腹肌一路收束进胯间（微凉修长的私处轮廓，贴暖后迅速反差充血发烫）",
      sensitive: "后颈与耳根平日发凉，贴近吹气或轻咬会迅速发烫泛红；脊椎沟细长深刻，指尖顺着脊骨一路滑到腰窝时整片背脊骤然绷直；侧腰紧韧无赘肉，被从身后扣住会本能反压住对方手腕；髋侧与大腿内侧极怕慢揉，久贴后体温骤升、呼吸发哑",
      habit: "平日拒人千里，一旦交付信任便极度专注偏执，嘴上极少开口、动作却收得又紧又深",
    }),
  }),
  Object.freeze({
    id: "preset1",
    file: "preset1.webp",
    name: "暗巷飞贼",
    defaultGender: "男",
    tag: "男 · 灵巧飞贼 · 22岁",
    profile: Object.freeze({
      height: "一米七七，腿长身轻，斜倚墙根时自带一股漫不经心的少年野气",
      build: "极轻盈灵活的精瘦少年身板，窄腰薄肌，六块腹肌清瘦紧致，下腹平紧有劲",
      face: "轮廓利落，琥珀眼眸狡黠带笑，嘴角常勾着挑衅似的弧度，笑露半颗虎牙，左耳垂银蓝细坠",
      skin: "健康匀称的浅麦肤色，皮肤紧致光滑，指尖灵活极擅挑拨细微机关",
      hair: "蓬松乌黑碎卷短发，额前碎发微乱，发尾贴在耳后与脖颈",
      voice: "清亮带点促狭尾音，说话轻快油滑，真正动情时却会急促失控、尾音发抖",
      clothing: "藏青金纹连帽斗篷劲装、胸前系银饰搭扣，双手戴黑皮露指手套与黑金护腕",
      scars: "右锁骨外侧一道细短划痕，是早年翻墙躲暗器留下的",
      scent: "夜风、细皮革手套与一点微辛香料气，贴近颈窝是干净温热的青年体味",
      intimate: "翘臀小巧紧实、线条利落好掐；胯下鸡巴约六寸半、细韧劲挺且向上翘得很高，包皮薄净、龟头敏锐红润；蛋蛋圆润弹手藏在紧凑囊袋里，一碰便跟着小腹微微提缩",
      sensitive: "喉结线条利落，指腹轻顶或轻吻时立刻上下滚动、笑声卡壳；胸口薄而紧实，被掌心压揉时心跳快得隔着皮肉直撞；腹肌瘦削分明、小腹滚烫，被按住压在身下时反而越绷越硬；大腿内侧皮肤极嫩，稍一慢蹭便会笑意全乱、喘息急促",
      habit: "爱嘴硬挑衅、先动手试探逗弄，偏爱贴耳说荤话看对方反应，真被压制反制时格外兴奋",
    }),
  }),
  Object.freeze({
    id: "preset2",
    file: "preset2.webp",
    name: "红袍女猎手",
    defaultGender: "女",
    tag: "女 · 高原猎手 · 21岁",
    profile: Object.freeze({
      height: "一米六七，身姿矫健舒展，背弓立于草甸时如一只警觉灵鹿",
      build: "年满十八岁以上的成年健美少女身段，胸脯紧实饱满，腰腹练出清晰马甲线与紧致腰窝，长腿健美有劲",
      face: "眉眼明丽英气，琥珀大眼清亮敏锐，双颊带浅淡高原红与几点细雀斑，唇色润红",
      skin: "高原日光晒出的暖蜜健康肤色，触手紧致弹韧，常年带着阳光烘出的暖意",
      hair: "乌黑长发编成数条细长麻花辫垂在胸前，发间缠细金链，额心垂松石红宝额饰与长耳坠",
      voice: "清脆爽朗、直来直去，羞恼时音调会骤然收低，情动时呼吸滚烫急促",
      clothing: "绛红金绣斗篷配藏式皮甲护臂，内衬素白高领软衫，背负羽箭筒与硬弓，腰悬松石短坠",
      scars: "左小臂内侧有弦抽出的浅淡旧印，其余肌肤健康光洁",
      scent: "青草、风干红松、牛皮箭囊与阳光晒暖的清甜体香",
      intimate: "双乳不算过分硕大却极挺翘紧实、小巧红豆挺硬敏感；蜜色屁股紧实上翘、拍上去弹力十足；腿心窄紧柔韧、蚌肉紧抿，动情时骤然涌出热润蜜水",
      sensitive: "后颈晒得偏暖，被拨开碎发轻吻时肩头立刻轻抖；胸口紧实饱满、弹性极足，指腹压揉胸侧时眼尾迅速泛红；后腰窝深而有劲，被双手托扣着往上提时会像拉满弓一样弓背绷紧；臀侧结实翘挺、大腿内侧紧致滚烫，慢揉之下双腿力道会一点点松垮发软",
      habit: "性子直爽不绕弯，喜欢把人拉进怀里贴紧取暖，情浓时会像拉满弓一样绷紧腰背回应",
    }),
  }),
  Object.freeze({
    id: "preset3",
    file: "preset3.webp",
    name: "灵猫行客",
    defaultGender: "其他",
    tag: "中性 · 黑白猫耳 · 20岁",
    profile: Object.freeze({
      height: "一米六六，身形轻盈修长，步态无声带猫科特有的柔韧慵懒",
      build: "年满十八岁以上的成年清瘦柔韧身段，四肢修长，腰软极细带浅薄腹沟，步态无声",
      face: "五官精致带几分清冷野气，琥珀金瞳亮泽如猫目，鼻尖小巧，神情时而警觉时而黏人",
      skin: "浅暖白皙肤色，触手细腻温热，耳后与尾根肌肤最嫩",
      hair: "黑白挑染的蓬松乱短发，头顶立着一对黑白花纹大猫耳，身后翘着一条黑白斑纹长猫尾",
      voice: "清软微哑，平日语调懒散简短，舒服时喉咙里会忍不住发出细密猫科呼噜低鸣",
      clothing: "白底金纹敞领兜帽短袍，胸口微敞挂多层细金链，斜背黑金皮带，双腕缠黑金护腕",
      scars: "周身无疤，后腰尾根与黑白猫尾衔接处生着一圈极细软的黑白绒毛",
      scent: "晒过太阳的干爽毛绒味混着一点微甜琥珀与暖奶香",
      intimate: "浑圆小巧的粉白软屁股上端紧连黑白长猫尾根，掐揉尾根便会主动抬臀贴靠；身躯柔韧轻软易留红痕，私处粉嫩紧致且极怕湿热磨蹭",
      sensitive: "猫耳耳根毛绒温热，指腹顺毛轻挠时会眯起金瞳、喉间溢出细密呼噜；后腰窝凹陷细软、往下紧连尾根，掌心打圈按揉时整段腰脊会本能塌低轻颤；小腹薄软白皙，贴上去揉压时尾巴会死死卷住对方手腕；大腿内侧细嫩怕痒，轻蹭几下便会主动往怀里蹭靠",
      habit: "嘴上傲娇警觉、身体却极爱被顺毛与贴贴，情动时猫耳向后抿平、主动拿脑袋和尾巴蹭人求欢",
    }),
  }),
  Object.freeze({
    id: "preset4",
    file: "preset4.webp",
    name: "短发飒侠",
    defaultGender: "女",
    tag: "女 · 短发飒侠 · 22岁",
    profile: Object.freeze({
      height: "一米七零，身姿挺拔利落，斜倚栏杆叼草看人时自带一股野性张力",
      build: "年满十八岁以上的成年健美紧实女体，肩背有漂亮肌肉线条，下腹隐现四块浅腹肌与马甲线，臀腿紧翘有力",
      face: "轮廓明朗带点英气，琥珀猫眼斜睨人时锐利勾人，小麦色面庞，唇间常叼着一根青草茎",
      skin: "健康匀亮的小麦蜜色，裸露在外的肩臂紧致光滑，触手温热极富弹性",
      hair: "齐耳乌黑碎短发，利落贴着下颌，双耳垂一对红蓝松石长流苏耳坠",
      voice: "爽脆带一点微哑磁性，笑起来坦荡野气，动情时压低嗓子喘息极有反差感",
      clothing: "无袖黑金高领劲装露出结实蜜色双臂，上臂束黑金臂环，肩挂松石珊瑚珠链、腰缠金链宝石带",
      scars: "右肩外侧一道浅淡擦痕，反衬出几分野性利落",
      scent: "揉碎青草茎的清苦、暖阳晒过的健康汗香与淡松石铜饰气",
      intimate: "小麦蜜色挺翘双乳饱满聚拢、乳尖深粉硬挺；一双圆实挺翘的运动屁股线高而紧绷、夹力十足；下腹耻丘平整白虎光滑，一线紧实嫩穴极具咬合劲道",
      sensitive: "肩窝与颈侧线条紧实，被衔咬或掐住时反而眼神发亮、呼吸滚烫；胸侧饱满紧绷，掌心用力揉压时胸口起伏愈发剧烈；后腰窝深陷带薄肌，被从后扣紧时会主动顶腰迎合较劲；臀侧与大腿内侧紧实有弹劲，越是重手按揉越会收紧腿根缠住对方",
      habit: "直球强势、不爱矫揉造作，喜欢直接按住对方抢占节奏，体力充沛、热衷近身较劲般的亲密拉扯",
    }),
  }),
  Object.freeze({
    id: "preset5",
    file: "preset5.webp",
    name: "怀表异客",
    defaultGender: "男",
    tag: "男 · 怀表异客 · 23岁",
    profile: Object.freeze({
      height: "一米七九，身形清拔匀称，披着藏式织锦大氅仍透着一股异世书卷气",
      build: "清瘦匀停的成年青年体格，腹肌虽薄却线条分明，腰身窄瘦耐看，手指修长干净",
      face: "清俊温和，架一副细金丝圆眼镜，琥珀眼眸透着好奇与审视，鼻梁挺直，左耳戴细耳钉",
      skin: "偏暖白皙，常年少经粗活的细腻皮肤，耳尖与脖颈极易泛红",
      hair: "蓬松微卷黑短发，刘海轻落眉梢与镜框上方",
      voice: "清润温和、条理分明，带着与古人略有不同的从容语调，慌乱或情动时尾音会明显发紧",
      clothing: "敞领白衬衫内搭松石红珠长串，外披蓝金红织锦藏式大氅，腕戴雕花银镯，手握黑金壳怀表",
      scars: "周身几无旧疤，唯右手食指侧有一层长期握笔留下的极浅薄茧",
      scent: "干净棉布、淡皂角清香混着一丝怀表铜壳的微涩金属气",
      intimate: "白皙瘦削而微翘的圆润屁股，掐按极易泛红；腿间鸡巴白净匀长约六寸、柱身笔直光滑，顶端粉润微湿；两颗蛋蛋小巧光滑藏在薄嫩微凉的囊袋里，贴暖后迅速坠松",
      sensitive: "后颈与锁骨窝皮肤白薄，轻吻慢蹭很快便透出成片绯红；胸口清瘦细腻，指尖顺着胸骨往下划时呼吸骤然发紧；小腹平薄紧致，掌心贴上去按揉时整个人会不自觉缩紧腰腹；大腿内侧常年偏凉却极敏感，一碰便会耳尖通红、连话都说不连贯",
      habit: "平日克制守礼、习惯观察记录，真正卸下防备后却极重细节与耐心，偏爱温声低语与细密安抚",
    }),
  }),
]);

// 额外江湖通用体貌库模板（6 套），可在创角与体貌面板里自由混搭套用。
export const BODY_PRESETS = Object.freeze([
  Object.freeze({
    id: "frontier_wanderer",
    name: "边地行客",
    tag: "男 · 高挑精瘦 · 22岁",
    profile: Object.freeze({
      height: "一米八三，肩宽腿长，站在客栈门框下略显高挑，站姿松弛却不塌腰",
      build: "常年走山路练出的精瘦骨架，背阔腰窄，八块腹肌与深峭人鱼线一贯到底，下腹紧收无赘肉",
      face: "眉骨偏高，眼尾微长，平日神色淡静，笑时右颊带一点浅纹，下颌线利落",
      skin: "高原风日晒出的浅蜜色，指节与掌心磨着一层薄茧，锁骨下方肤色略浅一档",
      hair: "乌黑半长发，用旧牛皮绳低束在脑后，额角几缕碎发总压不住",
      voice: "中低音，语速偏慢，凑近耳边说话时带一点胸腔共振的沙哑",
      clothing: "藏青粗布短打配灰褐束腰，领口常松开一扣，袖口挽至小臂，腰间挂皮囊与短刃",
      scars: "左肋下方有一道三寸淡白旧刀痕，右肩胛留着早年翻山擦出的浅疤",
      scent: "平日是干松枝与旧革的清苦气，出汗后混出一点温热的草木与日光味",
      intimate: "臀肉紧瘦弹手、毫无松垮；胯间鸡巴修直长约七寸半、色泽偏深且柱身韧热，龟头棱角分明；囊袋偏紧，两颗蛋蛋沉实饱满；修整利落的黑耻毛顺着腹线一路收束下去",
      sensitive: "后颈与侧颈皮肤紧致偏暖，最怕贴近轻吹或轻咬；脊椎沟修长笔直，指尖沿着脊骨滑到后腰窝时腰背会骤然绷硬；腹肌线条清瘦利落、下腹常年发烫，掌心慢压时会本能收紧腰腹稳住气息；大腿内侧肌理紧实，贴身摩擦久了呼吸会彻底沉哑",
      habit: "习惯由自己稳住节奏，喜欢一手托住对方后颈或腰窝拉近距离，事后会替对方披衣理发",
    }),
  }),
  Object.freeze({
    id: "shuxi_scholar",
    name: "蜀西清客",
    tag: "男 · 修长文雅 · 21岁",
    profile: Object.freeze({
      height: "一米七八，身段清拔匀停，着长衫时更显腰细腿长",
      build: "看似文弱清瘦，实则内藏桩功韧劲，肩背平直，腹肌薄实平整，窄腰清瘦修长",
      face: "鼻梁清直，眼瞳漆黑沉静，唇色偏淡，不说话时带几分疏离书卷气",
      skin: "久居城郭的冷白肤色，手背青筋细淡，耳垂与脖颈极易在温热时泛红",
      hair: "墨发顺滑及肩，半束以素色竹簪，余发垂在颈侧",
      voice: "清润平缓，尾音带川西官话的轻软，克制越久越容易在气短时泄出一声低叹",
      clothing: "鸦青细棉长袍外罩素色比甲，腰带系得规整，解开系带即可敞开前襟",
      scars: "左腕内侧有一枚早年试剑留下的淡红点痕，其余肌肤光洁",
      scent: "淡墨、冷茶与雨后青竹气，贴近颈窝能闻到一丝温润皂角清香",
      intimate: "肤白微翘的紧致屁股，捏上去偏软却内里带韧；腿间鸡巴冷白修长约六寸、青脉淡青可见，平日微凉而充血后硬得发烫笔挺；两颗蛋蛋饱满匀称藏在薄软囊袋里",
      sensitive: "喉结细挺冷白，指腹摩挲或轻吻时呼吸瞬间乱成碎喘；胸口白皙清瘦、微凉如玉，被掌心烘热慢揉很快浮出浅粉；细腰收得极窄、小腹平薄，扣住髋侧按揉时整截腰身都会细细发颤；大腿内侧细腻怕冷，贴合滚烫掌心时反差极重、极易失守",
      habit: "表面克制礼数周全，真正贴近后掌控欲却很强，偏爱慢声低语与细细摩挲",
    }),
  }),
  Object.freeze({
    id: "snow_hero",
    name: "雪岭豪客",
    tag: "男 · 魁梧厚实 · 24岁",
    profile: Object.freeze({
      height: "一米八八，骨架宽大挺拔，站在人群里高出大半个头，压迫感极强",
      build: "宽肩厚背，胸膛与上臂肌肉饱满结实，八块腹肌块垒深重如铁铸，公狗腰粗壮有力",
      face: "浓眉阔目，轮廓深邃硬朗，笑起来爽朗直白，唇边常留一层极浅的青茬",
      skin: "长期日晒风吹出的古铜色，皮肤紧致偏糙，胸口与前臂带着高原热意",
      hair: "黑发粗硬微卷，高束成马尾或编作粗辫垂在背后",
      voice: "洪亮浑厚，贴近耳畔低笑时震得人心口发麻",
      clothing: "敞领藏袍配宽皮带，常褪下一只袖子束在腰间，露出结实小臂与半侧肩线",
      scars: "右眉尾一道短疤，左胸近肩处留有旧箭伤淡印",
      scent: "烈酒、酥油茶烟火气混着浓烈的暖热阳气，靠近便觉周身被烘暖",
      intimate: "圆厚结实的大屁股肌肉紧绷，夹紧时几乎掐不动；胯间鸡巴粗重骇人，足有八寸出头、柱身巨脉怒张滚烫，伞状龟头硕大沉重；底下囊袋宽沉，一对大蛋蛋坠在胯心沉甸甸晃动",
      sensitive: "后颈发际厚实滚烫，被抓挠或轻咬肩窝时胸腔会滚出低沉闷笑；胸口宽阔饱满、胸肌紧绷有弹性，揉捏胸侧时反而愈发亢奋；腰腹粗壮紧实、腹肌块垒分明，指尖顺着肋侧滑向腰窝时浑身肌肉会骤然鼓劲；大腿肌肉强健厚实，被慢蹭腿内侧时动作会立刻变得又沉又猛",
      habit: "动作大开大合却懂得托稳对方不让吃痛，喜欢直接把人托抱起来换姿态，直球热烈",
    }),
  }),
  Object.freeze({
    id: "swordswoman",
    name: "青锋女侠",
    tag: "女 · 高挑利落 · 22岁",
    profile: Object.freeze({
      height: "一米七二，腿长腰直，持剑而立时如一株挺拔青竹",
      build: "成年女子匀称紧实的高挑身段，肩线平直，腰细而腹平收出干净马甲线，一双长腿笔直有力",
      face: "眉峰利落，杏眼清亮带冷意，鼻梁挺直，神情成熟沉稳，不笑时拒人千里",
      skin: "象牙白底色带一点练武晒出的暖调，虎口与指腹有薄剑茧，触手细腻紧致",
      hair: "乌黑长发高束马尾，以素布发带缠紧，奔走间发尾扫过肩背",
      voice: "清脆干脆，语调偏冷，被逗急或动情时尾音会发紧发颤",
      clothing: "月白交领劲装束黑绸宽腰带，下摆开衩便于踢腿，领口扣得严实",
      scars: "右肩后侧有一道浅淡剑划痕，锁骨外侧点着一颗极小的淡褐痣",
      scent: "冷冽山泉水气混着青竹叶与微淡桂花油香",
      intimate: "白皙挺立的中等酥胸形状端正、乳尖浅粉弹性极佳；圆润高翘的紧致屁股线条分明；腿间粉嫩花穴紧若未开，常年微凉而湿透后吸缠极紧",
      sensitive: "后颈清冷细直，被从背后贴近吻住时嘴上发硬、耳根却先烧红；胸口匀称挺拔、触手紧致微凉，慢揉之下很快泛起一层薄红；后腰窝极深、小腹平坦紧收，被掌心扣住腰窝贴揉时身段会一点点磨软；臀侧利落紧翘、大腿内侧笔直柔韧，一经按揉便会又恼又软地夹紧",
      habit: "平日嘴硬逞强不肯先低头，贴身时却容易被慢节奏磨软身段，情浓时会抓紧对方肩背衣料",
    }),
  }),
  Object.freeze({
    id: "jingguan_lady",
    name: "锦城娇客",
    tag: "女 · 纤细丰润 · 21岁",
    profile: Object.freeze({
      height: "一米六零，身姿纤秀玲珑，站在高大男子身前只到对方胸口，身高差鲜明",
      build: "成年女子的细巧骨架，肩窄腰软，小腹平坦白嫩，胯臀却反差地圆润肉感",
      face: "鹅蛋脸，眉眼温婉含水，睫毛浓密，唇瓣饱满偏粉，神态柔润落落大方",
      skin: "瓷白细嫩，脸颊与膝弯透着浅粉血色，稍一用力按压便容易留下红印",
      hair: "柔顺黑长发挽作半披云髻，发间簪一枚小玉钗，散开时能铺满整个肩背",
      voice: "温软清甜，尾音微微上挑，言谈从容娇柔，贴耳低唤时极易让人心软",
      clothing: "藕粉或鹅黄对襟襦裙，外罩轻纱薄衫，系带轻软一扯即松，走动间裙裾轻摆",
      scars: "周身无疤，唯左腰侧有一颗米粒大小的朱砂小红痣",
      scent: "温甜的杏花蜜香混着淡奶甜体香，靠近颈侧气息越发馥郁",
      intimate: "一对饱满白嫩的软玉胸脯撑满双掌、乳尖粉嫩娇小；瓷白丰软的屁股又圆又肉，一揉便凹出指印泛红；腿心幽谷窄嫩多汁，稍撩便泥泞不堪",
      sensitive: "后颈与颈侧瓷白细嫩，呼吸掠过便会缩着肩泛起浅粉；胸口丰润绵软，稍一用力揉捏便容易留下红印、溢出细弱轻喘；腰窝浅软、小腹温热柔嫩，掌心覆上去慢揉时整个人都会软进怀里；臀侧饱满滑腻、大腿内侧与膝弯极嫩，指腹一触便会轻颤着勾起小腿",
      habit: "喜欢主动往对方怀里钻，偏爱被托抱、被细密亲吻与哄着引导，动情时会用小腿轻勾对方腰侧",
    }),
  }),
  Object.freeze({
    id: "mist_enchantress",
    name: "雾林艳客",
    tag: "女 · 丰腴冶丽 · 23岁",
    profile: Object.freeze({
      height: "一米六七，身姿婀娜舒展，步态带天然的摇曳风情",
      build: "丰满妖娆的成年沙漏身段，酥胸极丰而腰肢塌得纤细柔软，丰胯大臀摇曳生姿",
      face: "眉眼狭长微挑，眼尾自带一丝绯色，唇形丰艳，神情成熟妩媚，笑起来既懒又勾人",
      skin: "温润如暖玉的象牙蜜肤，肩头与大腿触感绵软滑腻，自带一层微暖体温",
      hair: "浓密乌黑长卷发披散至腰际，发间编进两缕细银链与红绒线",
      voice: "慵懒带一点沙甜鼻音，说话不疾不徐，故意压低声音时极具挑逗感",
      clothing: "绛红或墨绿斜襟短衫配百褶长裙，银项圈与细腰链贴肤轻响，衣领微敞露出一截锁骨",
      scars: "右侧胯骨上方纹着一朵巴掌大的暗红曼陀罗花纹，线条延伸到腰际",
      scent: "沉香、野兰与微甜酒酿气，出汗后体香更沉更醉人",
      intimate: "沉甸甸一对熟美丰乳极富肉感、乳沟深邃、乳晕偏深玫瑰色；大而肉厚的水蜜桃屁股弹性丰沛；饱满阴唇微翻含春、密水丰沛，芳草修成细软一撮",
      sensitive: "后颈与胸口肌肤温润如暖玉，指腹顺着饱满胸侧慢划很快便烫得发软；细腰极软、腰窝深陷，被扣住提拉时腰肢会顺势折出夸张弧度；小腹绵软温热、髋侧圆润，掌心打圈按揉时眼尾绯色更浓；臀侧丰满弹手、大腿内侧滑腻滚烫，揉捏间气息会彻底沉醉散乱",
      habit: "偏爱反客为主掌握主动权，喜欢跨坐俯身逗弄对方，看对方失控时会轻笑挑衅，节奏张弛有度",
    }),
  }),
]);

export const ALL_BODY_PRESETS = Object.freeze([...PLAYER_PORTRAIT_PRESETS, ...BODY_PRESETS]);

export const BODY_SNIPPET_GROUPS = Object.freeze([
  Object.freeze({
    id: "abs",
    label: "腹肌腰腹",
    field: "build",
    items: Object.freeze([
      "八块腹肌如凿石刻纹，人鱼线深陷进胯骨",
      "精瘦薄肌六块腹肌分明，收成一把紧窄公狗腰",
      "四块浅腹肌连着利落马甲线，下腹平紧有劲",
      "纤腰柔软平坦，小腹白嫩微暖、一按便轻颤塌腰",
      "宽肩厚背配块垒分明的铁铸腹肌，腰胯力道极足",
    ]),
  }),
  Object.freeze({
    id: "butt",
    label: "屁股臀形",
    field: "intimate",
    items: Object.freeze([
      "一对浑圆肉厚的大蜜桃屁股弹性十足，一揉便陷指泛红",
      "屁股紧实上翘如满弓，臀瓣线条分明且夹力极强",
      "瘦削微翘的紧致窄屁股，单手就能一把兜住掐紧",
      "白嫩柔软的雪臀肉感极重，伏身晃动时波浪惊人",
    ]),
  }),
  Object.freeze({
    id: "cock",
    label: "鸡巴尺寸",
    field: "intimate",
    items: Object.freeze([
      "胯间鸡巴约七寸余、粗硕劲挺，柱身青筋盘虬且龟头饱满滚烫",
      "胯下那话儿约六寸半、细韧笔挺且向上高高翘起，顶端红润敏感",
      "腿间一根足有八寸出头的巨物沉重骇人，充血后怒张滚烫",
      "胯间鸡巴冷白修长约六寸、青脉微现，平时偏凉贴暖即硬烫",
      "约五寸半匀称劲实，包皮薄净、柱身微弯恰能抵蹭深处",
    ]),
  }),
  Object.freeze({
    id: "balls",
    label: "蛋蛋囊袋",
    field: "intimate",
    items: Object.freeze([
      "底下囊袋紧实沉坠，两颗大蛋蛋圆润沉重、随动作轻轻撞击",
      "囊袋紧凑收拢贴腹，一对蛋蛋圆弹饱满、一触便跟着提缩",
      "薄软白净的囊袋托着双蛋，贴暖之后迅速松垂发烫",
      "沉甸甸的双卵蛋半掩在修整利落的黑耻毛里，喘息时紧跟着提抖",
    ]),
  }),
  Object.freeze({
    id: "chest_vulva",
    label: "胸乳私处",
    field: "intimate",
    items: Object.freeze([
      "胸脯丰硕软弹盈握，浅粉乳晕上的乳尖一含便挺硬",
      "挺翘紧实的中等双乳几乎不坠，小巧红豆格外敏感怕吮",
      "胸肌宽厚紧实，两粒深色乳粒一掐便惹出低沉闷喘",
      "腿心一线粉嫩白虎嫩穴紧若未开，稍一逗弄便涌出热润蜜水",
      "饱满花唇微翻含春，蜜水丰沛粘腻、咬合吸吮极紧",
    ]),
  }),
]);

export const BODY_TAG_POOL = Object.freeze({
  height: Object.freeze(["一米六零纤秀玲珑", "一米六七匀称丰润", "一米七二长腿高挑", "一米八三宽肩长腿", "一米八八魁梧压人"]),
  build: Object.freeze([
    "八块腹肌如凿石刻纹，人鱼线深陷进胯骨",
    "精瘦薄肌六块腹肌分明，收成一把紧窄公狗腰",
    "四块浅腹肌连着利落马甲线，下腹平紧有劲",
    "丰胸细腰、胯宽臀翘，腰腹柔韧无赘肉",
    "宽肩厚背配块垒分明的铁铸腹肌，臂力过人",
  ]),
  face: Object.freeze(["眉眼清冷、眼尾微挑", "温婉含水、唇色偏粉", "轮廓硬朗、下颌利落", "五官明艳、神采张扬"]),
  skin: Object.freeze(["冷白如雪、易泛薄红", "瓷白柔嫩、轻按留印", "浅蜜紧致、带高原暖意", "温润暖玉、触手滑腻"]),
  hair: Object.freeze(["及腰银白长发", "栗色高马尾", "乌黑半长低束", "长卷发编细银链", "顺滑黑发挽素簪"]),
  voice: Object.freeze(["清冷简短、动情发颤", "温软娇柔、尾音上挑", "明朗懒散、带鼻音轻哼", "低沉沙哑、贴耳共振"]),
  clothing: Object.freeze(["半透雪纹薄纱配金链", "贴身短束衣罩轻纱小衣", "交领劲装束宽腰带", "对襟襦裙、系带易松", "敞领藏袍配皮腰带"]),
  scars: Object.freeze(["左肋旧刀痕", "锁骨小痣", "腰侧朱砂痣", "肩腰隐现天然兽纹", "胯骨暗红花纹"]),
  scent: Object.freeze(["雪松冷香混微甜冷麝香", "青草阳光与淡奶甜气", "冷茶墨香混皂角味", "沉香野兰与微醺酒气"]),
  intimate: Object.freeze([
    "胯间鸡巴约七寸余、粗硕劲挺，柱身青筋盘虬且龟头饱满滚烫",
    "胯下那话儿约六寸半、细韧高翘，包皮薄净、顶端红润敏感",
    "底下囊袋紧实沉坠，两颗大蛋蛋圆润沉重、随动作轻轻晃垂",
    "一对浑圆肉厚的大蜜桃屁股弹性十足，一揉便陷指泛红",
    "瘦削紧致而上翘的窄屁股，单手就能一把兜住掐紧",
    "一对丰硕软弹蜜桃双乳盈握，腿心一线白虎粉嫩紧致多汁",
  ]),
  sensitive: Object.freeze(["后颈发烫、轻吻即颤", "胸口饱满紧实、慢揉泛红", "腰窝深陷、扣住便塌腰发软", "腹肌紧收、划过下腹骤然绷硬", "小腹温软、按揉即呼吸发乱", "臀侧圆润弹手、大腿内侧一触轻颤", "兽耳耳根与尾根、顺毛即溢低鸣"]),
  habit: Object.freeze(["外冷内热、偏爱被掌控慢磨", "直球黏人、爱贴贴讨赏", "习惯主导节奏、反客为主", "事后喜欢依偎理毛或替人披衣"]),
});

// 灵兽伙伴化形为年满十八岁以上成年女子后的十二项体貌档案。
export function defaultPortraitIdForGender(gender) {
  if (gender === "男") return "male";
  if (gender === "女") return "female";
  return "other";
}

export function getPortraitPreset(id) {
  return PLAYER_PORTRAIT_PRESETS.find((item) => item.id === id)
    || HERO54_PORTRAIT_PRESETS.find((item) => item.id === id)
    || PLAYER_PORTRAIT_PRESETS[0];
}


// v0.24.18 五十四侠客双版本立绘捏人预设：图在 public/art/npc/（artNpc 标记走 npc 路径），
// 无 profile —— 私密与体貌绑定留 v0.24.19，applyBodyPreset 对无 profile 预设天然安全跳过。
export const HERO54_PORTRAIT_PRESETS = Object.freeze([
  Object.freeze({ id: "h54_01", artNpc: "立春·折柳剑", file: "立春·折柳剑.webp", liteFile: "立春·折柳剑·lite.webp", name: "立春·折柳剑", defaultGender: "男", tag: "男 · 剑客" }),
  Object.freeze({ id: "h54_02", artNpc: "雨水·青箬笠", file: "雨水·青箬笠.webp", liteFile: "雨水·青箬笠·lite.webp", v3File: "雨水·青箬笠·v3.webp", name: "雨水·青箬笠", defaultGender: "女", tag: "女 · 暗器" }),
  Object.freeze({ id: "h54_03", artNpc: "惊蛰·丰隆环", file: "惊蛰·丰隆环.webp", liteFile: "惊蛰·丰隆环·lite.webp", name: "惊蛰·丰隆环", defaultGender: "男", tag: "男 · 铜环" }),
  Object.freeze({ id: "h54_04", artNpc: "春分·玄鸟戟", file: "春分·玄鸟戟.webp", liteFile: "春分·玄鸟戟·lite.webp", v3File: "春分·玄鸟戟·v3.webp", name: "春分·玄鸟戟", defaultGender: "女", tag: "女 · 长戟" }),
  Object.freeze({ id: "h54_05", artNpc: "清明·杏雨伞", file: "清明·杏雨伞.webp", liteFile: "清明·杏雨伞·lite.webp", name: "清明·杏雨伞", defaultGender: "男", tag: "男 · 伞剑" }),
  Object.freeze({ id: "h54_06", artNpc: "谷雨·雀舌刃", file: "谷雨·雀舌刃.webp", liteFile: "谷雨·雀舌刃·lite.webp", v3File: "谷雨·雀舌刃·v3.webp", name: "谷雨·雀舌刃", defaultGender: "女", tag: "女 · 短刃" }),
  Object.freeze({ id: "h54_07", artNpc: "立夏·沧海蛟", file: "立夏·沧海蛟.webp", liteFile: "立夏·沧海蛟·lite.webp", name: "立夏·沧海蛟", defaultGender: "男", tag: "男 · 长枪" }),
  Object.freeze({ id: "h54_08", artNpc: "小满·浮金算", file: "小满·浮金算.webp", liteFile: "小满·浮金算·lite.webp", v3File: "小满·浮金算·v3.webp", name: "小满·浮金算", defaultGender: "女", tag: "女 · 算盘" }),
  Object.freeze({ id: "h54_09", artNpc: "芒种·麦秋刀", file: "芒种·麦秋刀.webp", liteFile: "芒种·麦秋刀·lite.webp", name: "芒种·麦秋刀", defaultGender: "男", tag: "男 · 刀客" }),
  Object.freeze({ id: "h54_10", artNpc: "夏至·胡旋刃", file: "夏至·胡旋刃.webp", liteFile: "夏至·胡旋刃·lite.webp", v3File: "夏至·胡旋刃·v3.webp", name: "夏至·胡旋刃", defaultGender: "女", tag: "女 · 弯刀" }),
  Object.freeze({ id: "h54_11", artNpc: "小暑·湘妃扇", file: "小暑·湘妃扇.webp", liteFile: "小暑·湘妃扇·lite.webp", name: "小暑·湘妃扇", defaultGender: "男", tag: "男 · 折扇" }),
  Object.freeze({ id: "h54_12", artNpc: "大暑·流火鞭", file: "大暑·流火鞭.webp", liteFile: "大暑·流火鞭·lite.webp", v3File: "大暑·流火鞭·v3.webp", name: "大暑·流火鞭", defaultGender: "女", tag: "女 · 长鞭" }),
  Object.freeze({ id: "h54_13", artNpc: "立秋·霜雁刀", file: "立秋·霜雁刀.webp", liteFile: "立秋·霜雁刀·lite.webp", name: "立秋·霜雁刀", defaultGender: "男", tag: "男 · 刀客" }),
  Object.freeze({ id: "h54_14", artNpc: "处暑·苍山铃", file: "处暑·苍山铃.webp", liteFile: "处暑·苍山铃·lite.webp", v3File: "处暑·苍山铃·v3.webp", name: "处暑·苍山铃", defaultGender: "女", tag: "女 · 铃索" }),
  Object.freeze({ id: "h54_15", artNpc: "白露·蒹葭露", file: "白露·蒹葭露.webp", liteFile: "白露·蒹葭露·lite.webp", name: "白露·蒹葭露", defaultGender: "男", tag: "男 · 剑客" }),
  Object.freeze({ id: "h54_16", artNpc: "秋分·锦瑟摇", file: "秋分·锦瑟摇.webp", liteFile: "秋分·锦瑟摇·lite.webp", v3File: "秋分·锦瑟摇·v3.webp", name: "秋分·锦瑟摇", defaultGender: "女", tag: "女 · 暗器" }),
  Object.freeze({ id: "h54_17", artNpc: "寒露·惊鸿箭", file: "寒露·惊鸿箭.webp", liteFile: "寒露·惊鸿箭·lite.webp", name: "寒露·惊鸿箭", defaultGender: "男", tag: "男 · 弓箭" }),
  Object.freeze({ id: "h54_18", artNpc: "霜降·朔风刀", file: "霜降·朔风刀.webp", liteFile: "霜降·朔风刀·lite.webp", v3File: "霜降·朔风刀·v3.webp", name: "霜降·朔风刀", defaultGender: "女", tag: "女 · 刀客" }),
  Object.freeze({ id: "h54_19", artNpc: "立冬·玄熊裘", file: "立冬·玄熊裘.webp", liteFile: "立冬·玄熊裘·lite.webp", name: "立冬·玄熊裘", defaultGender: "男", tag: "男 · 掌法" }),
  Object.freeze({ id: "h54_20", artNpc: "小雪·迦楼罗", file: "小雪·迦楼罗.webp", liteFile: "小雪·迦楼罗·lite.webp", v3File: "小雪·迦楼罗·v3.webp", name: "小雪·迦楼罗", defaultGender: "女", tag: "女 · 爪法" }),
  Object.freeze({ id: "h54_21", artNpc: "大雪·天狼刃", file: "大雪·天狼刃.webp", liteFile: "大雪·天狼刃·lite.webp", name: "大雪·天狼刃", defaultGender: "男", tag: "男 · 刀客" }),
  Object.freeze({ id: "h54_22", artNpc: "冬至·琉璃灯", file: "冬至·琉璃灯.webp", liteFile: "冬至·琉璃灯·lite.webp", v3File: "冬至·琉璃灯·v3.webp", name: "冬至·琉璃灯", defaultGender: "女", tag: "女 · 暗器" }),
  Object.freeze({ id: "h54_23", artNpc: "小寒·疏影枝", file: "小寒·疏影枝.webp", liteFile: "小寒·疏影枝·lite.webp", name: "小寒·疏影枝", defaultGender: "男", tag: "男 · 剑客" }),
  Object.freeze({ id: "h54_24", artNpc: "大寒·北海鲸", file: "大寒·北海鲸.webp", liteFile: "大寒·北海鲸·lite.webp", v3File: "大寒·北海鲸·v3.webp", name: "大寒·北海鲸", defaultGender: "女", tag: "女 · 重剑" }),
  Object.freeze({ id: "h54_25", artNpc: "折多雪", file: "折多雪.webp", liteFile: "折多雪·lite.webp", name: "折多雪", defaultGender: "男", tag: "男 · 刀客" }),
  Object.freeze({ id: "h54_26", artNpc: "摩尼珠", file: "摩尼珠.webp", liteFile: "摩尼珠·lite.webp", v3File: "摩尼珠·v3.webp", name: "摩尼珠", defaultGender: "女", tag: "女 · 念珠" }),
  Object.freeze({ id: "h54_27", artNpc: "霜蹄铃", file: "霜蹄铃.webp", liteFile: "霜蹄铃·lite.webp", name: "霜蹄铃", defaultGender: "男", tag: "男 · 链锤" }),
  Object.freeze({ id: "h54_28", artNpc: "照雪刃", file: "照雪刃.webp", liteFile: "照雪刃·lite.webp", v3File: "照雪刃·v3.webp", name: "照雪刃", defaultGender: "女", tag: "女 · 刀客" }),
  Object.freeze({ id: "h54_29", artNpc: "玄翎甲", file: "玄翎甲.webp", liteFile: "玄翎甲·lite.webp", name: "玄翎甲", defaultGender: "男", tag: "男 · 枪盾" }),
  Object.freeze({ id: "h54_30", artNpc: "浣花针", file: "浣花针.webp", liteFile: "浣花针·lite.webp", v3File: "浣花针·v3.webp", name: "浣花针", defaultGender: "女", tag: "女 · 飞针" }),
  Object.freeze({ id: "h54_31", artNpc: "鹤鸣皋", file: "鹤鸣皋.webp", liteFile: "鹤鸣皋·lite.webp", name: "鹤鸣皋", defaultGender: "男", tag: "男 · 剑客" }),
  Object.freeze({ id: "h54_32", artNpc: "山鬼谣", file: "山鬼谣.webp", liteFile: "山鬼谣·lite.webp", v3File: "山鬼谣·v3.webp", name: "山鬼谣", defaultGender: "女", tag: "女 · 爪法" }),
  Object.freeze({ id: "h54_33", artNpc: "沧浪客", file: "沧浪客.webp", liteFile: "沧浪客·lite.webp", name: "沧浪客", defaultGender: "男", tag: "男 · 剑客" }),
  Object.freeze({ id: "h54_34", artNpc: "曼陀罗", file: "曼陀罗.webp", liteFile: "曼陀罗·lite.webp", v3File: "曼陀罗·v3.webp", name: "曼陀罗", defaultGender: "女", tag: "女 · 毒掌" }),
  Object.freeze({ id: "h54_35", artNpc: "薜荔客", file: "薜荔客.webp", liteFile: "薜荔客·lite.webp", name: "薜荔客", defaultGender: "男", tag: "男 · 软鞭" }),
  Object.freeze({ id: "h54_36", artNpc: "浪淘沙", file: "浪淘沙.webp", liteFile: "浪淘沙·lite.webp", v3File: "浪淘沙·v3.webp", name: "浪淘沙", defaultGender: "女", tag: "女 · 刀客" }),
  Object.freeze({ id: "h54_37", artNpc: "瑶池玉", file: "瑶池玉.webp", liteFile: "瑶池玉·lite.webp", v3File: "瑶池玉·v3.webp", name: "瑶池玉", defaultGender: "女", tag: "女 · 剑器" }),
  Object.freeze({ id: "h54_38", artNpc: "贺兰霜", file: "贺兰霜.webp", liteFile: "贺兰霜·lite.webp", name: "贺兰霜", defaultGender: "男", tag: "男 · 刀客" }),
  Object.freeze({ id: "h54_39", artNpc: "玄水盾", file: "玄水盾.webp", liteFile: "玄水盾·lite.webp", v3File: "玄水盾·v3.webp", name: "玄水盾", defaultGender: "女", tag: "女 · 盾法" }),
  Object.freeze({ id: "h54_40", artNpc: "朱明火", file: "朱明火.webp", liteFile: "朱明火·lite.webp", name: "朱明火", defaultGender: "男", tag: "男 · 刀客" }),
  Object.freeze({ id: "h54_41", artNpc: "楼兰沙", file: "楼兰沙.webp", liteFile: "楼兰沙·lite.webp", v3File: "楼兰沙·v3.webp", name: "楼兰沙", defaultGender: "女", tag: "女 · 弯刀" }),
  Object.freeze({ id: "h54_42", artNpc: "紧那罗", file: "紧那罗.webp", liteFile: "紧那罗·lite.webp", name: "紧那罗", defaultGender: "男", tag: "男 · 乐武" }),
  Object.freeze({ id: "h54_43", artNpc: "雪满弓", file: "雪满弓.webp", liteFile: "雪满弓·lite.webp", v3File: "雪满弓·v3.webp", name: "雪满弓", defaultGender: "女", tag: "女 · 弓箭" }),
  Object.freeze({ id: "h54_44", artNpc: "玉门霜", file: "玉门霜.webp", liteFile: "玉门霜·lite.webp", name: "玉门霜", defaultGender: "男", tag: "男 · 剑客" }),
  Object.freeze({ id: "h54_45", artNpc: "浮屠影", file: "浮屠影.webp", liteFile: "浮屠影·lite.webp", name: "浮屠影", defaultGender: "男", tag: "男 · 掌法" }),
  Object.freeze({ id: "h54_46", artNpc: "翠微刃", file: "翠微刃.webp", liteFile: "翠微刃·lite.webp", v3File: "翠微刃·v3.webp", name: "翠微刃", defaultGender: "女", tag: "女 · 短刃" }),
  Object.freeze({ id: "h54_47", artNpc: "优昙华", file: "优昙华.webp", liteFile: "优昙华·lite.webp", v3File: "优昙华·v3.webp", name: "优昙华", defaultGender: "女", tag: "女 · 拂尘" }),
  Object.freeze({ id: "h54_48", artNpc: "须弥客", file: "须弥客.webp", liteFile: "须弥客·lite.webp", name: "须弥客", defaultGender: "男", tag: "男 · 拳法" }),
  Object.freeze({ id: "h54_49", artNpc: "采绿谣", file: "采绿谣.webp", liteFile: "采绿谣·lite.webp", v3File: "采绿谣·v3.webp", name: "采绿谣", defaultGender: "女", tag: "女 · 暗器" }),
  Object.freeze({ id: "h54_50", artNpc: "玄冥斧", file: "玄冥斧.webp", liteFile: "玄冥斧·lite.webp", name: "玄冥斧", defaultGender: "男", tag: "男 · 巨斧" }),
  Object.freeze({ id: "h54_51", artNpc: "寒星铳", file: "寒星铳.webp", liteFile: "寒星铳·lite.webp", v3File: "寒星铳·v3.webp", name: "寒星铳", defaultGender: "女", tag: "女 · 火铳" }),
  Object.freeze({ id: "h54_52", artNpc: "银羽剑", file: "银羽剑.webp", liteFile: "银羽剑·lite.webp", name: "银羽剑", defaultGender: "男", tag: "男 · 剑客" }),
  Object.freeze({ id: "h54_53", artNpc: "琉璃瞳", file: "琉璃瞳.webp", liteFile: "琉璃瞳·lite.webp", v3File: "琉璃瞳·v3.webp", name: "琉璃瞳", defaultGender: "女", tag: "女 · 瞳术" }),
  Object.freeze({ id: "h54_54", artNpc: "怒海铳", file: "怒海铳.webp", liteFile: "怒海铳·lite.webp", name: "怒海铳", defaultGender: "男", tag: "男 · 火铳" }),
]);

// artNpc 预设走 public/art/npc/ 路径；按立绘档位三档回退（v0.24.20）：
//   tier "v3" 有 v3File 用 v3File，无则落 liteFile，再无落常服 file；"lite" 同理取 liteFile；"normal" 常服。
// 旧参 lite 布尔兼容（true 等价 tier "lite"）。
export function portraitPresetUrl(preset, base = "/", { lite = false, tier = null } = {}) {
  if (preset?.artNpc) {
    const t = tier || (lite ? "lite" : "normal");
    let file = preset.file;
    if (t === "v3" && preset.v3File) file = preset.v3File;
    else if ((t === "v3" || t === "lite") && preset.liteFile) file = preset.liteFile;
    return `${base}art/npc/${encodeURIComponent(file)}`;
  }
  return `${base}portraits/player/${preset.file}`;
}

export function applyBodyPreset(currentProfile, preset, { includeIntimate = false } = {}) {
  const base = { ...emptyBodyProfile(), ...(currentProfile || {}) };
  if (!preset?.profile) return base;
  const fields = includeIntimate ? BODY_FIELDS : PUBLIC_FIELDS;
  for (const field of fields) {
    if (preset.profile[field.key] != null) base[field.key] = preset.profile[field.key];
  }
  return base;
}

export function appendBodyTag(currentValue, tag) {
  const cleanTag = String(tag || "").trim();
  if (!cleanTag) return String(currentValue || "");
  const cur = String(currentValue || "").trim();
  if (!cur) return cleanTag;
  if (cur.includes(cleanTag)) return cur;
  const sep = /[，。、；]$/.test(cur) ? "" : "，";
  return `${cur}${sep}${cleanTag}`;
}

