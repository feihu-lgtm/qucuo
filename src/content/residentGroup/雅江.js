export default { residentGroup: {
雅江: [
    {
      name: "一清道长", id: "resident_yiqing", levelCap: 5,
      gender: "男",
      title: "青城派掌门",
      archetype: "proud",
      archetypeLabel: "沉静后发",
      faction: "青城派",
      homeDistrict: "雅江",
      homeResident: true,
      lifeHistory: "他是青城派掌门，白眉，一根青竹杖从不离手。他话极少且慢，后发制人，从不先出手；弟子犯错他只看一眼，被看的人自己就认了。",
      fullBio: "他是青城派掌门，白眉，一根青竹杖从不离手。他话极少且慢，后发制人，从不先出手；弟子犯错他只看一眼，被看的人自己就认了。青城弟子说，掌门一年说的话，不如松鹤道长一天骂的多。",
      likes: "后山的松涛、安静的练功堂、自己认错的弟子",
      hobby: "清晨拄着青竹杖沿后山小径慢慢走一圈",
      tradeStyle: "青城的东西不卖，只赠有缘人",
      kungfu: {
        school: "青城掌门杖法",
        moves: [
          { name: "松涛三千剑", desc: "剑势一起满院落叶自然向外飘散——不是风吹的。三千剑归一式，看似缓慢从容，剑尖入水不溅水花。" },
          { name: "离堆分水", desc: "闭着眼。剑横身前如离堆横江，来力到此自然分为两股，从身侧滑过。他不需要看。" },
          { name: "六字诀·深淘滩", desc: "呼吸变深变慢，周身气机如宝瓶口蓄水——越蓄越沉，下一剑的重量是之前的三倍。" },
          { name: "玄门吐纳", desc: "青竹杖点地，阖目一呼一吸，白眉微动。气自还。" },
        ],
      },
      stealables: {
        equipment: [
          { name: "离堆水则牌", quality: "蓝", desc: "青城掌门的水则牌", slot: "equipment" },
          { name: "青城符箓袋", quality: "绿", desc: "掌门随身的符箓袋", slot: "equipment" },
        ],
        sundries: [
          { name: "竹青宣", desc: "掌门写字用的宣纸", slot: "bag" },
          { name: "薄荷醒神叶", desc: "他嚼来醒神的薄荷叶", slot: "bag" },
        ],
      },
      intimacy: { threshold: 60 },
      brief: "青城派掌门，白眉，一根青竹杖",
      personality: "话极少且慢，后发制人，从不先出手；弟子犯错他只看一眼，被看的人自己就认了",
      carry: [
        { name: "青竹杖", category: "weapon", quality: "紫" },
        { name: "青城道袍", category: "armor", quality: "蓝" },
        { name: "离堆水则牌", category: "accessory", quality: "蓝" },
        { name: "青城符箓袋", category: "accessory", quality: "绿" },
        { name: "青城老酒", category: "misc", quality: "绿" },
        { name: "竹青宣", category: "misc", quality: "蓝" },
        { name: "薄荷醒神叶", category: "misc", quality: "白" },
      ],
    },
    {
      name: "青霞子", id: "resident_qingxiazi", levelCap: 5,
      gender: "男",
      title: "青城前代掌门",
      archetype: "eccentric",
      archetypeLabel: "洞察寡言",
      faction: "青城派",
      homeDistrict: "雅江",
      homeResident: true,
      lifeHistory: "他是青城前代掌门，隐在练功堂里不问事。他看人比看剑久，说话总在你开口之前就答了。",
      fullBio: "他是青城前代掌门，隐在练功堂里不问事。他看人比看剑久，说话总在你开口之前就答了。他不收徒也不指点，只在你练错时轻轻咳一声；被他咳过的人，后来都练对了。",
      likes: "练功堂的角落、练对的那一式、一盏清茶",
      hobby: "坐在练功堂角落里看弟子们练剑",
      tradeStyle: "不做交易；他给的东西，都是你还没开口就已经放在桌上了",
      kungfu: {
        school: "青城松纹剑",
        moves: [
          { name: "龙盘虎踞", desc: "剑势一沉一起。前半式如龙蟠不动，剑尖低垂几乎触地；后半式如虎踞扑落，起落之间只一个呼吸。伤害不算出奇，出奇的是他这一剑从来不打空。" },
          { name: "观清", desc: "他不看剑，看人。看你肩怎么沉、腕怎么翻、后脚怎么碾地——等你剑到时，他的剑已经在那儿等了半息。「你的剑早就告诉我它要去哪了。」" },
          { name: "云海翻腾", desc: "剑走大扇面，自左肩兜到右膝再翻上来，满堂剑气如青城山云海翻涌。对手辨不清剑从哪一面来，眼前尽是白影。" },
          { name: "百景归一", desc: "收剑，闭眼。堂中那面水磨铜镜里映出他一动不动的影子，连衣角都不飘。再睁眼时气已归元。" },
        ],
      },
      stealables: {
        equipment: [
          { name: "离堆水则牌", quality: "蓝", desc: "他传位前用的水则牌", slot: "equipment" },
          { name: "青城符箓袋", quality: "绿", desc: "他留在身边的旧符箓袋", slot: "equipment" },
        ],
        sundries: [
          { name: "竹青宣", desc: "他抄经用的宣纸", slot: "bag" },
          { name: "薄荷醒神叶", desc: "练功堂里常备的薄荷叶", slot: "bag" },
        ],
      },
      intimacy: { threshold: 60 },
      brief: "青城前代掌门，隐在练功堂不问事",
      personality: "看人比看剑久，说话总在你开口之前就答了；不收徒也不指点，只在你练错时轻轻咳一声",
      carry: [
        // 一柄很旧的蓝档剑——红档的人不靠剑，这是他自己的说法
        { name: "松纹剑", category: "weapon", quality: "蓝" },
        { name: "青城道袍", category: "armor", quality: "蓝" },
        { name: "离堆水则牌", category: "accessory", quality: "蓝" },
        { name: "青城符箓袋", category: "accessory", quality: "绿" },
        { name: "青城老酒", category: "misc", quality: "绿" },
        { name: "竹青宣", category: "misc", quality: "蓝" },
        { name: "薄荷醒神叶", category: "misc", quality: "白" },
      ],
    },
    {
      name: "持堂道人", id: "resident_chitang", levelCap: 1,
      gender: "男",
      title: "练功堂杂务道人",
      archetype: "devoted",
      archetypeLabel: "记性过人",
      faction: "青城派",
      homeDistrict: "雅江",
      homeResident: true,
      lifeHistory: "他管着练功堂的钥匙和七星桩，话少记性好。每个弟子上次练到第几式、香灰上的脚印有多深，他都记得；他从不评价，只报数。",
      fullBio: "他管着练功堂的钥匙和七星桩，话少记性好。每个弟子上次练到第几式、香灰上的脚印有多深，他都记得；他从不评价，只报数。弟子们背后叫他活账本；掌门问起谁练得怎样，他张口就是一串数。",
      likes: "整齐的七星桩、香灰上清晰的脚印、按时来练功的弟子",
      hobby: "夜里一根根检查七星桩有没有松动",
      tradeStyle: "练功堂的物件不外借；弟子要领新符箓，得先报上次练到第几式",
      kungfu: {
        school: "七星桩杖法",
        moves: [
          { name: "古藤杖点", desc: "古藤杖点向膝弯" },
          { name: "报数乱心", desc: "一串数目报出，令敌心神恍惚" },
          { name: "七星桩步", desc: "踏七星桩避开来招" },
          { name: "青稞饼回力", desc: "吃一口青稞饼，回复体力" },
        ],
      },
      stealables: {
        equipment: [
          { name: "桃木平安牌", quality: "白", desc: "挂在练功堂门口的平安牌", slot: "equipment" },
          { name: "青城符箓袋", quality: "绿", desc: "他给弟子分发符箓用的袋子", slot: "equipment" },
        ],
        sundries: [
          { name: "止血散", desc: "练功堂里备着的止血散", slot: "bag" },
          { name: "青稞饼", desc: "他随身的干粮", slot: "bag" },
        ],
      },
      intimacy: { threshold: 60 },
      brief: "管练功堂钥匙和七星桩的杂务道人",
      personality: "话少记性好，记得每个弟子上次练到第几式、香灰上的脚印有多深；从不评价，只报数",
      carry: [
        { name: "古藤杖", category: "weapon", quality: "白" },
        { name: "青城练气服", category: "armor", quality: "绿" },
        { name: "青城符箓袋", category: "accessory", quality: "绿" },
        { name: "桃木平安牌", category: "accessory", quality: "白" },
        { name: "青稞饼", category: "misc", quality: "白" },
        { name: "酥油茶", category: "misc", quality: "白" },
        { name: "止血散", category: "misc", quality: "白" },
      ],
    },
    {
      name: "青玄", id: "resident_qingxuan", levelCap: 2,
      gender: "女",
      title: "青城剑坪女弟子",
      archetype: "proud",
      archetypeLabel: "不服输",
      faction: "青城派",
      homeDistrict: "雅江",
      homeResident: true,
      lifeHistory: "她是青城剑坪的女弟子，输给松鹤道长四十七次，被打翻了就自己爬起来接着来。她说话冲，第四十八次之前谁劝都没用。",
      fullBio: "她是青城剑坪的女弟子，输给松鹤道长四十七次，被打翻了就自己爬起来接着来。她说话冲，第四十八次之前谁劝都没用。剑坪上的弟子都知道，青玄每天都是最早来、最晚走的那个。",
      likes: "剑坪上的晨露、赢下松鹤道长那一天、熊山续骨膏",
      hobby: "天不亮就去剑坪对着木桩练剑",
      tradeStyle: "不做交易；想要她的东西，在剑坪上赢她一场",
      kungfu: {
        school: "青城剑坪松纹剑",
        moves: [
          { name: "松纹快剑", desc: "松纹剑快刺连环" },
          { name: "不服硬顶", desc: "咬牙硬顶，逼得敌人后退" },
          { name: "翻身再起", desc: "被打翻立刻翻身避开来招" },
          { name: "续骨膏回气", desc: "抹一层续骨膏，回复气血" },
        ],
      },
      stealables: {
        equipment: [
          { name: "青城符箓袋", quality: "绿", desc: "剑坪弟子的符箓袋", slot: "equipment" },
          { name: "青城练气服", quality: "绿", desc: "她练剑时穿的练气服", slot: "equipment" },
        ],
        sundries: [
          { name: "熊山续骨膏", desc: "她摔伤时敷的续骨膏", slot: "bag" },
          { name: "蜜渍青梅", desc: "输一场罚自己不许吃，青梅一直攒着没动", slot: "bag" },
        ],
      },
      intimacy: { threshold: 60 },
      brief: "剑坪女弟子，输给松鹤道长四十七次",
      personality: "话冲，不服输，被打翻了自己爬起来接着来；第四十八次之前谁劝都没用",
      carry: [
        { name: "松纹剑", category: "weapon", quality: "蓝" },
        { name: "青城练气服", category: "armor", quality: "绿" },
        { name: "青城符箓袋", category: "accessory", quality: "绿" },
        { name: "熊山续骨膏", category: "misc", quality: "绿" },
        { name: "金疮药", category: "misc", quality: "白" },
        { name: "青稞饼", category: "misc", quality: "白" },
        { name: "熊猫笋", category: "misc", quality: "白" },
      ],
    },
    {
      name: "挂单道人", id: "resident_guadan", levelCap: 0,
      gender: "男",
      title: "安澜索桥野道士",
      archetype: "opportunist",
      archetypeLabel: "爱吹嘘",
      faction: "散人",
      homeDistrict: "雅江",
      homeResident: true,
      lifeHistory: "他在安澜索桥上蹭住，自称在武当学过十年，其实连青城剑法十二式都使不利索。被人拆穿他就笑，笑完接着吹。",
      fullBio: "他在安澜索桥上蹭住，自称在武当学过十年，其实连青城剑法十二式都使不利索。被人拆穿他就笑，笑完接着吹。桥上的过客都爱听他吹牛，听完了笑着给他扔两个铜板。",
      likes: "愿意听他吹牛的人、桥上的风、扔来的铜板",
      hobby: "坐在索桥中间给过客讲他在武当的事",
      tradeStyle: "他卖的平安牌说是开过光的，价钱随口报；被拆穿了就打个对折",
      kungfu: {
        school: "野道棓法",
        moves: [
          { name: "木棓乱打", desc: "乡勇木棓胡乱打出" },
          { name: "吹牛唬人", desc: "一通吹嘘，令敌心神恍惚" },
          { name: "桥上闪躲", desc: "在索桥上左晃右闪避开来招" },
          { name: "炒面回力", desc: "吃一口酥油炒面，回复体力" },
        ],
      },
      stealables: {
        equipment: [
          { name: "桃木平安牌", quality: "白", desc: "他说是开过光的平安牌", slot: "equipment" },
          { name: "牦牛骨扳指", quality: "白", desc: "他说是武当师父送的扳指", slot: "equipment" },
        ],
        sundries: [
          { name: "青稞饼", desc: "过客施舍的青稞饼", slot: "bag" },
          { name: "酥油炒面", desc: "他蹭来的炒面", slot: "bag" },
        ],
      },
      intimacy: { threshold: 60 },
      brief: "在安澜索桥上蹭住的野道士",
      personality: "自称在武当学过十年，其实连青城剑法十二式都使不利索；被拆穿就笑，笑完接着吹",
      carry: [
        { name: "乡勇木棓", category: "weapon", quality: "白" },
        { name: "乡勇布甲", category: "armor", quality: "白" },
        { name: "桃木平安牌", category: "accessory", quality: "白" },
        { name: "牦牛骨扳指", category: "accessory", quality: "白" },
        { name: "青稞酒", category: "misc", quality: "白" },
        { name: "青稞饼", category: "misc", quality: "白" },
        { name: "酥油炒面", category: "misc", quality: "白" },
      ],
    },
    {
      name: "松鹤道长", id: "resident_songhe", levelCap: 4,
      gender: "男",
      title: "青城派剑坪教习",
      archetype: "chivalrous",
      archetypeLabel: "性烈护徒",
      faction: "青城派",
      homeDistrict: "雅江",
      homeResident: true,
      lifeHistory: "他是青城派剑坪教习，性烈如火，嗓门大脾气急。一剑把弟子拍翻再拉起来，接着问「知道为什么摔吗」；骂得凶，护得也凶。",
      fullBio: "他是青城派剑坪教习，性烈如火，嗓门大脾气急。一剑把弟子拍翻再拉起来，接着问「知道为什么摔吗」；骂得凶，护得也凶。外人欺负青城弟子，他第一个拔剑；弟子们挨他骂，心里却都服他。",
      likes: "知道自己为什么摔的弟子、鹤鸣剑出鞘的声音、剑坪上的晨练",
      hobby: "清晨在剑坪上一个人练鹤鸣剑",
      tradeStyle: "不做交易；青城弟子受了欺负，他替人讨回来",
      kungfu: {
        school: "青城鹤鸣剑",
        moves: [
          { name: "鹤鸣九皋", desc: "剑出如鹤唳，一声清啸剑已到。大开大阖不似青城绵柔风格，倒有北派剑法的凌厉——一剑把人拍翻再拉起来。" },
          { name: "松鹤亮翅", desc: "剑身一横一抖，如鹤展翅，来力被翅风弹开。他教弟子时最爱用这招接——接完就说「知道为什么摔吗」。" },
          { name: "青城鹤舞", desc: "步法忽左忽右如鹤踱步，对手判断不了他下一剑从哪来。性烈的人使出的身法反而最飘忽。" },
          { name: "鹤息归元", desc: "收剑立定，长呼一口气，像鹤收翅。" },
        ],
      },
      stealables: {
        equipment: [
          { name: "青城符箓袋", quality: "绿", desc: "教习的符箓袋", slot: "equipment" },
          { name: "青城道袍", quality: "蓝", desc: "他见客时穿的道袍", slot: "equipment" },
        ],
        sundries: [
          { name: "熊山续骨膏", desc: "给摔伤弟子敷的续骨膏", slot: "bag" },
          { name: "止血散", desc: "剑坪上备着的止血散", slot: "bag" },
        ],
      },
      intimacy: { threshold: 60 },
      brief: "青城派剑坪教习，性烈如火",
      personality: "嗓门大脾气急，一剑把弟子拍翻再拉起来，接着问「知道为什么摔吗」；骂得凶护得也凶",
      carry: [
        { name: "鹤鸣剑", category: "weapon", quality: "紫" },
        { name: "青城练气服", category: "armor", quality: "绿" },
        { name: "青城道袍", category: "armor", quality: "蓝" },
        { name: "青城符箓袋", category: "accessory", quality: "绿" },
        { name: "青城老酒", category: "misc", quality: "绿" },
        { name: "熊山续骨膏", category: "misc", quality: "绿" },
        { name: "止血散", category: "misc", quality: "白" },
      ],
    },
    {
      name: "玉真子", id: "resident_yuzhenzi", levelCap: 3,
      gender: "男",
      title: "青城派药圃主事",
      archetype: "gentle",
      archetypeLabel: "斯文内敛",
      faction: "青城派",
      homeDistrict: "雅江",
      homeResident: true,
      lifeHistory: "他是青城派药圃主事，管剑叫针，斯文慢条斯理。他给药不给方子；出手比松鹤还快，但从不说自己快。",
      fullBio: "他是青城派药圃主事，管剑叫针，斯文慢条斯理。他给药不给方子；出手比松鹤还快，但从不说自己快。药圃里的草药都是他亲手种的；弟子们病了，他配的药总是刚好够吃好。",
      likes: "药圃里的新芽、配得刚好的药、安静的午后",
      hobby: "在药圃里给草药松土浇水",
      tradeStyle: "药按工本收，方子不外传",
      kungfu: {
        school: "青城十三针",
        moves: [
          { name: "药王十三针", desc: "他管剑叫针。十三剑连刺如针灸取穴，每一剑都点在对手劲力最薄处——不是大力出奇迹，是认得准。" },
          { name: "望闻问切", desc: "不急着挡。先看，先听，先摸清对手的脉——然后一剑切在病根上。" },
          { name: "禁方", desc: "剑尖连点三处，封住对手一条经脉的运气通路。他管这叫开方子——「这副药你吃了，三天内别运功。」" },
          { name: "药圃调息", desc: "从袖中摸出一片干叶子含在嘴里，嚼了两下，气就顺了。" },
        ],
      },
      stealables: {
        equipment: [
          { name: "青城符箓袋", quality: "绿", desc: "药圃主事的符箓袋", slot: "equipment" },
          { name: "青城道袍", quality: "蓝", desc: "他配药时穿的道袍", slot: "equipment" },
        ],
        sundries: [
          { name: "熊山参片", desc: "他常备的参片", slot: "bag" },
          { name: "大理白药", desc: "药圃里珍藏的白药", slot: "bag" },
        ],
      },
      intimacy: { threshold: 60 },
      brief: "青城派药圃主事，管剑叫针",
      personality: "斯文慢条斯理，给药不给方子；出手比松鹤还快，但从不说自己快",
      carry: [
        { name: "十三针囊", category: "weapon", quality: "蓝" },
        { name: "青城道袍", category: "armor", quality: "蓝" },
        { name: "青城符箓袋", category: "accessory", quality: "绿" },
        { name: "竹叶青蛇胆", category: "misc", quality: "蓝" },
        { name: "熊山参片", category: "misc", quality: "绿" },
        { name: "大理白药", category: "misc", quality: "绿" },
        { name: "蛇药", category: "misc", quality: "绿" },
      ],
    },
    {
      name: "老道士", id: "resident_laodaoshi", levelCap: 1,
      gender: "男",
      title: "伏龙观看门道士",
      archetype: "devoted",
      archetypeLabel: "耳背执着",
      faction: "青城派",
      homeDistrict: "雅江",
      homeResident: true,
      lifeHistory: "他在伏龙观看门，扫了四十年台阶，耳背，答话总慢半拍且经常答错。李冰治水的碑文他却能一字不差背下来。",
      fullBio: "他在伏龙观看门，扫了四十年台阶，耳背，答话总慢半拍且经常答错。李冰治水的碑文他却能一字不差背下来。来伏龙观的客人问路，他答非所问；问起李冰治水，他能讲一整天。",
      likes: "扫干净的台阶、李冰治水的碑文、来观里上香的人",
      hobby: "扫完台阶后坐在碑前默背碑文",
      tradeStyle: "观里的平安牌按香火钱给，多少不论",
      kungfu: {
        school: "伏龙观匕法",
        moves: [
          { name: "骨匕刺击", desc: "狼骨匕疾刺" },
          { name: "答非所问", desc: "答非所问，令敌摸不着头脑" },
          { name: "扫帚护身", desc: "抄起扫帚挡下来招" },
          { name: "薄荷醒神", desc: "嚼一片薄荷叶，回复内力" },
        ],
      },
      stealables: {
        equipment: [
          { name: "桃木平安牌", quality: "白", desc: "伏龙观的平安牌", slot: "equipment" },
          { name: "青城符箓袋", quality: "绿", desc: "他看门时挂在腰间的符箓袋", slot: "equipment" },
        ],
        sundries: [
          { name: "薄荷醒神叶", desc: "他嚼来醒神的薄荷叶", slot: "bag" },
          { name: "青稞饼", desc: "看门时的干粮", slot: "bag" },
        ],
      },
      intimacy: { threshold: 60 },
      brief: "伏龙观看门的老道，扫了四十年台阶",
      personality: "耳背，答话总慢半拍且经常答错，但李冰治水的碑文能一字不差背下来",
      carry: [
        { name: "青城练气服", category: "armor", quality: "绿" },
        { name: "狼骨匕", category: "weapon", quality: "绿" },
        { name: "桃木平安牌", category: "accessory", quality: "白" },
        { name: "青城符箓袋", category: "accessory", quality: "绿" },
        { name: "青稞饼", category: "misc", quality: "白" },
        { name: "酥油茶", category: "misc", quality: "白" },
        { name: "薄荷醒神叶", category: "misc", quality: "白" },
      ],
    },
    {
      name: "青衣楼老板娘", id: "resident_qingyilou_laobanniang", levelCap: 1,
      gender: "女",
      title: "江门街冷锅鱼老字号当家",
      archetype: "opportunist",
      archetypeLabel: "嘴快手快",
      faction: "江门街冷锅鱼老字号",
      homeDistrict: "雅江",
      homeResident: true,
      lifeHistory: "她是江门街冷锅鱼老字号的当家，嘴快手更快，一边骂人一边给你添菜。最近为花椒断货急得在街上来回走。",
      fullBio: "她是江门街冷锅鱼老字号的当家，嘴快手更快，一边骂人一边给你添菜。最近为花椒断货急得在街上来回走。街坊都说她刀子嘴豆腐心；谁家孩子饿了，她都给端一碗鱼汤。",
      likes: "上好的熊山花椒、满座的客人、街坊的夸奖",
      hobby: "天不亮就去江边挑鱼",
      tradeStyle: "菜价公道，熟客多送一勺汤；谁能弄来上好花椒，她免费请一桌",
      kungfu: {
        school: "点苍茶刀",
        moves: [
          { name: "茶刀片鱼", desc: "点苍茶刀快片" },
          { name: "骂声震耳", desc: "一通骂，令敌心神动摇" },
          { name: "围裙护身", desc: "百褶皮围挡下来招" },
          { name: "鱼汤回力", desc: "喝一口鱼汤，回复体力" },
        ],
      },
      stealables: {
        equipment: [
          { name: "铜钱压襟", quality: "白", desc: "她压围裙用的铜钱压襟", slot: "equipment" },
          { name: "百褶皮围", quality: "白", desc: "她掌勺时系的皮围", slot: "equipment" },
        ],
        sundries: [
          { name: "熊山花椒", desc: "她最后一包存货", slot: "bag" },
          { name: "甜奶茶", desc: "她给街坊孩子备的奶茶", slot: "bag" },
        ],
      },
      intimacy: { threshold: 60 },
      brief: "江门街冷锅鱼老字号的当家",
      personality: "嘴快手更快，一边骂人一边给你添菜；最近为花椒断货急得在街上来回走",
      carry: [
        { name: "点苍茶刀", category: "weapon", quality: "绿" },
        { name: "百褶皮围", category: "armor", quality: "白" },
        { name: "铜钱压襟", category: "accessory", quality: "白" },
        { name: "冷锅鱼", category: "misc", quality: "绿" },
        { name: "熊山花椒", category: "misc", quality: "绿" },
        { name: "青城老酒", category: "misc", quality: "绿" },
        { name: "甜奶茶", category: "misc", quality: "白" },
      ],
    },
    {
      name: "骡马夫", id: "resident_luomafu", levelCap: 0,
      gender: "男",
      title: "西城门驿站骡马夫",
      archetype: "eccentric",
      archetypeLabel: "话密真假掺",
      faction: "西城门驿站",
      homeDistrict: "雅江",
      homeResident: true,
      lifeHistory: "他在西城门驿站赶骡子，话密，一开口就是路上见闻，真假掺着说。给钱就带路，不给钱也说三句。",
      fullBio: "他在西城门驿站赶骡子，话密，一开口就是路上见闻，真假掺着说。给钱就带路，不给钱也说三句。驿站的人说，他的话一半能信；可哪一半能信，只有他自己知道。",
      likes: "健壮的骡子、驿站的热炕、愿意听他说路上见闻的人",
      hobby: "在驿站槽边给骡子刷毛，边刷边自言自语",
      tradeStyle: "带路按里程收钱，讲见闻不收钱",
      kungfu: {
        school: "骡马夫刀法",
        moves: [
          { name: "杀猪刀砍", desc: "市集杀猪刀猛砍" },
          { name: "骡蹄乱踢", desc: "吆喝骡子乱踢，令敌手忙脚乱" },
          { name: "斗篷护身", desc: "油布斗篷挡下来招" },
          { name: "青稞饼回力", desc: "吃一口青稞饼，回复体力" },
        ],
      },
      stealables: {
        equipment: [
          { name: "牦牛骨扳指", quality: "白", desc: "他赶骡时戴的扳指", slot: "equipment" },
          { name: "马帮油布斗篷", quality: "白", desc: "下雨时披的斗篷", slot: "equipment" },
        ],
        sundries: [
          { name: "青稞饼", desc: "路上的干粮", slot: "bag" },
          { name: "酥油炒面", desc: "驿站给的炒面", slot: "bag" },
        ],
      },
      intimacy: { threshold: 60 },
      brief: "西城门驿站赶骡子的",
      personality: "话密，一开口就是路上见闻，真假掺着说；给钱就带路，不给钱也说三句",
      carry: [
        { name: "市集杀猪刀", category: "weapon", quality: "白" },
        { name: "马帮油布斗篷", category: "armor", quality: "白" },
        { name: "脚夫护肩", category: "armor", quality: "白" },
        { name: "牦牛骨扳指", category: "accessory", quality: "白" },
        { name: "青稞酒", category: "misc", quality: "白" },
        { name: "青稞饼", category: "misc", quality: "白" },
        { name: "酥油炒面", category: "misc", quality: "白" },
      ],
    },
    {
      name: "墨团", innerRoom: "熊猫谷", id: "resident_motuan", levelCap: 3,
      gender: "雄",
      title: "熊猫谷黑白熊猫",
      archetype: "gentle",
      archetypeLabel: "憨厚不争",
      faction: "熊猫谷",
      homeDistrict: "雅江",
      homeResident: true,
      lifeHistory: "它是熊猫谷里一身黑白的熊猫，抱着竹子不撒手。它不急、不闪、不取巧，见生人先啃完手里的笋再说；力气大得自己都不知道。",
      likes: "新鲜的熊猫笋、晒太阳的大石头、蹲下来陪它的人",
      hobby: "抱着竹子在谷口的大石头上晒太阳",
      tradeStyle: "它不懂买卖；只认蹲下来陪它的人",
      kungfu: {
        school: "墨团熊掌",
        moves: [
          { name: "山灵一掌", desc: "它坐着没动，只抬起前掌按下来。碗口粗的冷箭竹从中折断，断口毛糙——不是被劈断的，是被压塌的。它没有用力。它不知道自己在用力。" },
          { name: "滚", desc: "它翻了个身，四脚朝天，肚皮朝着你。看上去毫无防备，实则那身皮毛底下是一层厚得离谱的脂肪与筋腱。你尽管打——手疼的是你，它可能还会伸个懒腰。" },
          { name: "抱竹子", desc: "它抱住一根竹子，坐下来，开始啃。啃得很专心，眼睛都不看你。你以为它不打了，甚至有点想走。然后它把啃剩的那半截竹子抡了过来。" },
          { name: "打盹", desc: "它趴下了。闭眼了。打呼了。三个呼吸之后翻身起来，伤好了大半，还打了个哈欠。" },
        ],
      },
      stealables: {
        equipment: [
          { name: "桃木平安牌", quality: "白", desc: "护谷弟子挂在它脖子上的平安牌", slot: "equipment" },
          { name: "旧护身符", quality: "绿", desc: "护谷弟子系在它竹窝边的旧护身符", slot: "equipment" },
        ],
        sundries: [
          { name: "熊山松茸", desc: "它从竹林边刨出来的松茸，啃一口就丢着玩", slot: "bag" },
          { name: "竹叶青蛇胆", desc: "它在竹林里扒出来的蛇胆", slot: "bag" },
        ],
      },
      intimacy: { threshold: 60 },
      beast: true, cannotSpeak: true, companionCandidate: true, affectionable: true,
      brief: "熊猫谷里一身黑白的熊猫，抱着竹子不撒手",
      personality: "不急、不闪、不取巧，见生人先啃完手里的笋再说；力气大得自己都不知道",
      fullBio: `熊猫谷护谷弟子都认得它，叫它墨团——一身黑白，眼圈墨得像打翻了砚台。
它前些日子从谷里溜出去，一路晃到东城门码头，吓散了一船商客，是护谷弟子把它领回来的。
回谷以后它不肯吃东西，也不认人，整日抱着一根竹子蹲在谷口。
它不通人言，喜怒全看动作：蹭你衣角是认你，背过身去是不理你。`,
    },
    {
      name: "护谷弟子", id: "resident_huguidizi", levelCap: 2,
      gender: "男",
      title: "熊猫谷值守青城弟子",
      archetype: "gentle",
      archetypeLabel: "规矩憨直",
      faction: "青城派",
      homeDistrict: "雅江",
      homeResident: true,
      lifeHistory: "他在熊猫谷值守，见人先讲规矩：别喂、别追、别捡它挑剩的笋。讲完自己蹲下来，看熊猫能看半个时辰。",
      fullBio: "他在熊猫谷值守，见人先讲规矩：别喂、别追、别捡它挑剩的笋。讲完自己蹲下来，看熊猫能看半个时辰。谷里的熊猫每一只他都认得，连墨团哪天胃口不好他都知道。",
      likes: "熊猫谷的竹林、守规矩的游客、墨团啃笋的声音",
      hobby: "蹲在竹林边看熊猫啃笋",
      tradeStyle: "谷里的东西不卖；想进谷看熊猫，先听他讲完规矩",
      kungfu: {
        school: "护谷松纹剑",
        moves: [
          { name: "松纹剑刺", desc: "松纹剑疾刺" },
          { name: "规矩喝止", desc: "一声喝止，令敌一时愣住" },
          { name: "竹林闪身", desc: "闪身入竹林避开来招" },
          { name: "金疮药回气", desc: "敷一层金疮药，回复气血" },
        ],
      },
      stealables: {
        equipment: [
          { name: "青城符箓袋", quality: "绿", desc: "护谷弟子的符箓袋", slot: "equipment" },
          { name: "青城练气服", quality: "绿", desc: "值守时穿的练气服", slot: "equipment" },
        ],
        sundries: [
          { name: "艾草止血贴", desc: "给熊猫换竹席时划破手，随身带着这个", slot: "bag" },
          { name: "金疮药", desc: "被熊猫抓伤时敷的药", slot: "bag" },
        ],
      },
      intimacy: { threshold: 60 },
      brief: "熊猫谷值守的青城弟子",
      personality: "见人先讲规矩：别喂、别追、别捡它挑剩的笋；讲完自己蹲下来看熊猫看半个时辰",
      carry: [
        { name: "青城练气服", category: "armor", quality: "绿" },
        { name: "松纹剑", category: "weapon", quality: "蓝" },
        { name: "青城符箓袋", category: "accessory", quality: "绿" },
        { name: "熊猫笋", category: "misc", quality: "白" },
        { name: "竹叶青蛇胆", category: "misc", quality: "蓝" },
        { name: "金疮药", category: "misc", quality: "白" },
        { name: "青稞饼", category: "misc", quality: "白" },
      ],
    },
    {
      name: "谢竹溪", id: "resident_xie_zhuxi", innerRoom: "青衣楼", levelCap: 4,
      brief: "青衣楼雅客，薄刀片江鱼如青竹剑影，百味大比常胜亚军",
      personality: "清雅自持，胜负心藏在袖子底下，谈起刀工就停不下来",
      gender: "男",
      title: "蒸客",
      archetype: "gentle",
      archetypeLabel: "清雅",
      faction: "雅江",
      homeDistrict: "雅江",
      homeResident: true,
      intimacy: { threshold: 60 },
      lifeHistory: "他本是游学的书生，路过雅江吃了一回蒸江鱼，就此丢下书本拜入灶下。一柄薄刀使得像剑，片出来的鱼片能照见人影。百味大比连年亚军，他嘴上说不急，心里憋着一口气要赢柳含烟一回。",
      fullBio: "他本是游学的书生，路过雅江吃了一回蒸江鱼，就此丢下书本拜入灶下。一柄薄刀使得像剑，片出来的鱼片能照见人影。百味大比连年亚军，他嘴上说不急，心里憋着一口气要赢柳含烟一回。",
      likes: "头一锅出笼的蒸鱼，雨后竹林的清气",
      hobby: "擦拭薄刀，临帖练腕力",
      tradeStyle: "只换不卖——拿剑谱、稀罕河鲜来换他的蒸方",
      kungfu: {
        school: "青竹剑法",
        moves: [
          { name: "竹影连环", slot: "攻击", effect: "薄刀连削带片，如竹枝扫雪", desc: "薄刀连削带片，如竹枝扫雪" },
          { name: "蒸笼雾障", slot: "防御", effect: "掀笼白雾腾起，遮住身形", desc: "掀笼白雾腾起，遮住身形" },
          { name: "竹枝轻点", slot: "回气", effect: "足尖一点如竹梢点水，飘然后撤", desc: "足尖一点如竹梢点水，飘然后撤" },
          { name: "匠心守一", slot: "状态", effect: "心神凝于刀尖，破绽尽敛", desc: "心神凝于刀尖，破绽尽敛" }
        ],
      },
      carry: [
        { name: "竹编蒸笼（三层）", category: "misc", quality: "绿" },
        { name: "狼骨匕", category: "weapon", quality: "绿" },
        { name: "鱼定粗布短打", category: "armor", quality: "白" },
        { name: "旧护身符", category: "accessory", quality: "绿" },
        { name: "雪山雪鸡肉", category: "misc", quality: "绿" },
        { name: "熊山松茸", category: "misc", quality: "白" },
        { name: "雅江菜籽油", category: "misc", quality: "白" },
        { name: "贡措海盐", category: "misc", quality: "蓝" },
      ],
      stealables: {
        equipment: [
          { name: "狼骨匕", quality: "绿", desc: "薄得照见人影的片刀", slot: "equipment" }
        ],
        sundries: [
          { name: "雪山雪鸡肉", category: "misc", quality: "绿", slot: "bag", desc: "雪山雪鸡肉——贴身收着的杂项" },
          { name: "熊山松茸", category: "misc", quality: "蓝", slot: "bag", desc: "熊山松茸——贴身收着的杂项" },
          { name: "雅江菜籽油", category: "misc", quality: "白", slot: "bag", desc: "雅江菜籽油——贴身收着的杂项" }
        ],
      },
    },
{
      name: "谭蒸鲜", id: "resident_rv_yue3", innerRoom: "青衣楼", levelCap: 3,
      brief: "蒸鲜谭——粤菜游方名手，顺德厨行出身，蒸鱼火候按秒算",
      personality: "灶上人的脾气各不相同，谭蒸鲜最容不得别人说他手艺平庸",
      gender: "男",
      title: "粤菜游方名手",
      archetype: "proud",
      archetypeLabel: "耿直蒸",
      faction: "岭南厨行（游方）",
      homeDistrict: "雅江",
      homeResident: true,
      intimacy: { threshold: 60 },
      lifeHistory: "顺德厨行出身，蒸鱼火候按秒算。他自岭南一路游方至此，清而不淡、鲜而不俗是他灶上的根。外人只当他是过客，行里人知道：能在粤菜一路排上号的，没有一个省油的灯。",
      fullBio: "顺德厨行出身，蒸鱼火候按秒算。他自岭南一路游方至此，清而不淡、鲜而不俗是他灶上的根。外人只当他是过客，行里人知道：能在粤菜一路排上号的，没有一个省油的灯。",
      likes: "老火汤舀起时那一层清亮；顺德厨行出身，蒸这一路的讲究",
      hobby: "收罗各地菜谱残页；顺德厨行出身，蒸这一路的讲究",
      tradeStyle: "谭蒸鲜的规矩：合口味的多添一勺，不懂装懂的免谈",
      kungfu: {
        school: "蒸鲜谭粤菜锅铲功",
        moves: [
          { name: "蒸鲜谭翻锅手", slot: "攻击", effect: "锅铲带着灶火直进", desc: "锅铲带着灶火直进" },
          { name: "蒸鲜谭灶门守", slot: "防御", effect: "锅沿一横卸力", desc: "锅沿一横卸力" },
          { name: "蒸鲜谭烟障", slot: "状态", effect: "灶上蒸汽迷眼", desc: "灶上蒸汽迷眼" },
          { name: "蒸鲜谭歇火", slot: "回气", effect: "退灶调息", desc: "退灶调息" }
        ],
      },
      carry: [
        { name: "市集杀猪刀", category: "weapon", quality: "白" },
        { name: "鱼定粗布短打", category: "armor", quality: "白" },
        { name: "旧护身符", category: "accessory", quality: "绿" },
        { name: "二荆条辣椒", category: "misc", quality: "白" },
        { name: "青稞酒", category: "misc", quality: "白" },
        { name: "风干牦牛肉", category: "misc", quality: "白" },
        { name: "藏香猪五花", category: "misc", quality: "绿" },
      ],
      stealables: {
        equipment: [
          { name: "市集杀猪刀", quality: "绿", desc: "贴身的厨刀", slot: "equipment" }
        ],
        sundries: [
          { name: "二荆条辣椒", category: "misc", quality: "白", slot: "bag", desc: "二荆条辣椒——蒸鲜谭贴身的杂项" },
          { name: "青稞酒", category: "misc", quality: "白", slot: "bag", desc: "青稞酒——蒸鲜谭贴身的杂项" },
        ],
      },
    },
    {
      name: "范糖鲤", id: "resident_rv_su2", innerRoom: "青衣楼", levelCap: 2,
      brief: "糖鲤范——苏菜游方上手，无锡帮厨，糖醋鲤鱼酸甜两分明",
      personality: "灶上人的脾气各不相同，范糖鲤最容不得别人说他手艺平庸",
      gender: "男",
      title: "苏菜游方上手",
      archetype: "proud",
      archetypeLabel: "挑剔糖",
      faction: "江南厨行（游方）",
      homeDistrict: "雅江",
      homeResident: true,
      intimacy: { threshold: 60 },
      lifeHistory: "无锡帮厨，糖醋鲤鱼酸甜两分明。他自江南一路游方至此，刀工精细、浓而不腻是他灶上的根。外人只当他是过客，行里人知道：能在苏菜一路排上号的，没有一个省油的灯。",
      fullBio: "无锡帮厨，糖醋鲤鱼酸甜两分明。他自江南一路游方至此，刀工精细、浓而不腻是他灶上的根。外人只当他是过客，行里人知道：能在苏菜一路排上号的，没有一个省油的灯。",
      likes: "糖醋收汁时的琥珀色；无锡帮厨，糖醋鲤这一路的讲究",
      hobby: "琢磨外地食材的本地替代；无锡帮厨，糖醋鲤这一路的讲究",
      tradeStyle: "范糖鲤的规矩：合口味的多添一勺，不懂装懂的免谈",
      kungfu: {
        school: "糖鲤范苏菜锅铲功",
        moves: [
          { name: "糖鲤范翻锅手", slot: "攻击", effect: "锅铲带着灶火直进", desc: "锅铲带着灶火直进" },
          { name: "糖鲤范灶门守", slot: "防御", effect: "锅沿一横卸力", desc: "锅沿一横卸力" },
          { name: "糖鲤范烟障", slot: "状态", effect: "灶上蒸汽迷眼", desc: "灶上蒸汽迷眼" },
          { name: "糖鲤范歇火", slot: "回气", effect: "退灶调息", desc: "退灶调息" }
        ],
      },
      carry: [
        { name: "市集杀猪刀", category: "weapon", quality: "白" },
        { name: "鱼定粗布短打", category: "armor", quality: "白" },
        { name: "旧护身符", category: "accessory", quality: "绿" },
        { name: "二荆条辣椒", category: "misc", quality: "白" },
        { name: "青稞酒", category: "misc", quality: "白" },
        { name: "风干牦牛肉", category: "misc", quality: "白" },
        { name: "藏香猪五花", category: "misc", quality: "绿" },
      ],
      stealables: {
        equipment: [
          { name: "市集杀猪刀", quality: "绿", desc: "贴身的厨刀", slot: "equipment" }
        ],
        sundries: [
          { name: "二荆条辣椒", category: "misc", quality: "白", slot: "bag", desc: "二荆条辣椒——糖鲤范贴身的杂项" },
          { name: "青稞酒", category: "misc", quality: "白", slot: "bag", desc: "青稞酒——糖鲤范贴身的杂项" },
        ],
      },
    },
    // SMITHY-2 十八名匠：江岸船铁铺
    {
      "name": "江小五",
      "id": "resident_jiangxiaowu",
      "levelCap": 4,
      "gender": "女",
      "title": "江岸船铁铺铁匠",
      "archetype": "eccentric",
      "archetypeLabel": "江上行话",
      "faction": "江岸船铁铺",
      "homeDistrict": "雅江",
      "homeResident": true,
      "innerRoom": "江岸船铁铺",
      "lifeHistory": "在雅江老渡口开船铁铺，短斧、分水刺、鱼叉、防滑抓钩样样拿手，渔家船工的活计从不推辞。",
      "fullBio": "在雅江老渡口开船铁铺，短斧、分水刺、鱼叉、防滑抓钩样样拿手，渔家船工的活计从不推辞。铺里的独门手艺是防潮防滑改造、修补船桨勾索。",
      "likes": "江鱼、桐油、肯听她讲江的客人",
      "hobby": "在渡口钓鱼",
      "tradeStyle": "渔民船工半价，外客照价",
      "kungfu": {
        "school": "分水刺法",
        "moves": [
          {
            "name": "分水突刺",
            "slot": "攻击",
            "effect": "分水刺法一路的分水突刺",
            "desc": "分水刺法一路的分水突刺"
          },
          {
            "name": "鱼叉横扫",
            "slot": "状态",
            "effect": "分水刺法一路的鱼叉横扫",
            "desc": "分水刺法一路的鱼叉横扫"
          },
          {
            "name": "油布挡浪",
            "slot": "防御",
            "effect": "分水刺法一路的油布挡浪",
            "desc": "分水刺法一路的油布挡浪"
          },
          {
            "name": "江风回气",
            "slot": "回气",
            "effect": "分水刺法一路的江风回气",
            "desc": "分水刺法一路的江风回气"
          }
        ]
      },
      "stealables": {
        "equipment": [
          {
            "name": "防潮油布皮甲",
            "quality": "蓝",
            "desc": "铺里自用的一件",
            "slot": "equipment"
          }
        ],
        "sundries": [
          {
            "name": "防锈桐油漆",
            "desc": "随身带着的锻材",
            "slot": "bag"
          },
          {
            "name": "金疮药",
            "desc": "打铁烫伤时敷的药",
            "slot": "bag"
          }
        ]
      },
      "intimacy": {
        "threshold": 60
      },
      "brief": "江岸船铁铺的铁匠，防潮防滑改造、修补船桨勾索",
      "personality": "扎双麻花辫、穿水靠短衫，满口江上行话，爱用桦树皮写信，说铁和船一样怕潮",
      "carry": [
        {
          "name": "三股鱼叉",
          "category": "weapon",
          "quality": "蓝"
        },
        {
          "name": "防潮油布皮甲",
          "category": "armor",
          "quality": "蓝"
        },
        {
          "name": "防滑铁抓钩",
          "category": "accessory",
          "quality": "紫"
        },
        {
          "name": "防锈桐油漆",
          "category": "misc",
          "quality": "蓝"
        },
        {
          "name": "沉江旧锚铁",
          "category": "misc",
          "quality": "紫"
        },
        {
          "name": "金疮药",
          "category": "misc",
          "quality": "白"
        },
        {
          "name": "青稞饼",
          "category": "misc",
          "quality": "白"
        }
      ]
    },
]
} };
