export default { residentGroup: {
大草甸: [
    // ── 血刀门（大草甸·血刀营地·全员敌对）──
    {
      name: "厉天行", id: "resident_litianxing", levelCap: 5,
      gender: "男",
      title: "血刀门主",
      archetype: "lustful",
      archetypeLabel: "嗜血狂放",
      faction: "天龙教",
      homeDistrict: "大草甸",
      homeResident: true,
      lifeHistory: "他早年从天龙教外堂一路杀到血刀门主的位子，靠的是一本血刀大法和从不回头的狠劲。门下弟子不配有名字，只按入门先后排编号，他说名字是给活得长的人用的。",
      fullBio: "他早年从天龙教外堂一路杀到血刀门主的位子，靠的是一本血刀大法和从不回头的狠劲。门下弟子不配有名字，只按入门先后排编号，他说名字是给活得长的人用的。如今他把营地扎在大草甸深处，刀从不擦，说擦了就没味了；他看人只看两样：带没带兵器，敢不敢先出手。",
      likes: "刚开刃的长刀、草原上的血腥风、敢跟他对视的人",
      hobby: "夜里坐在营火边数门徒编号，点到谁谁就得出来走一趟",
      tradeStyle: "不做买卖，只做交换：拿命来换他手里的东西，或者拿东西来换你的命",
      kungfu: {
        school: "血刀大法",
        moves: [
          { name: "饮血三斩", desc: "三刀连劈，一刀比一刀重。第三刀劈下来的时候刀身是红的——前两刀的血还没干。" },
          { name: "血雾护体", desc: "他割了自己一刀。血雾化开，你的剑刺进去像刺进一团湿棉花。" },
          { name: "嗜血", desc: "他舔了一下刀背。眼睛红了。下一刀的重量翻一倍。" },
          { name: "啜血", desc: "他把手指上干涸的血痂抠下来吃了。气色好了。" },
        ],
      },
      stealables: {
        equipment: [
          { name: "天龙教主令", quality: "紫", desc: "他从天龙教带出来的旧令牌，背面刻着一道刀痕", slot: "equipment" },
          { name: "狼牙护心铜镜", quality: "紫", desc: "护心镜上留着三道刀印，都是他亲手砍的", slot: "equipment" },
        ],
        sundries: [
          { name: "虎骨酒", desc: "刀口舔血的人，每晚只喝一口虎骨酒", slot: "bag" },
          { name: "五步断肠散", desc: "刀上抹的药，门里只有他有", slot: "bag" },
        ],
      },
      intimacy: { threshold: 60 },
      brief: "血刀门主，四十岁，瘦，眼窝深陷",
      personality: "笑起来露一嘴黄牙；刀从不擦——「擦了就没味了」",
      carry: [
        { name: "饮血狂刀", category: "weapon", quality: "橙" },
        { name: "黑风寨牛皮重铠", category: "armor", quality: "紫" },
        { name: "虎乳牙", category: "accessory", quality: "蓝" },
        { name: "血刀大法", category: "misc", quality: "橙" },
        { name: "黑风寨土烧", category: "misc", quality: "绿" },
        { name: "金疮药", category: "misc", quality: "白" },
        { name: "风干牦牛肉", category: "misc", quality: "白" },
        // 门主也是血刀恶徒——缴信物同上门徒。
        { name: "血刀信物", category: "misc", quality: "绿" },
      ],
    },
    {
      name: "血刀门徒·初七", innerRoom: "血刀营地", id: "resident_xuedao_chuqi", levelCap: 2,
      gender: "男",
      title: "血刀门第七号门徒",
      archetype: "opportunist",
      archetypeLabel: "沉默伺机",
      faction: "天龙教",
      homeDistrict: "大草甸",
      homeResident: true,
      lifeHistory: "他入门那天恰逢初七，门主随口一句便成了他的编号，原先的名字他自己也不提了。他在营地里负责看守进出的人，总是第一个盯住来客的腰间。",
      fullBio: "他入门那天恰逢初七，门主随口一句便成了他的编号，原先的名字他自己也不提了。他在营地里负责看守进出的人，总是第一个盯住来客的腰间。他从不先开口，只看你身上带了什么；门主若点到他的编号，他提着断刃就走，从不问去哪。",
      likes: "磨得发亮的断刃、刚到手的血刀信物、门主的一句夸",
      hobby: "蹲在营门口用石头在地上刻编号，刻满了就抹掉重来",
      tradeStyle: "门主没发话前什么都不卖；私下里肯拿营里的旧兵刃换几块干粮",
      kungfu: {
        school: "血刀门入门刀·抢攻诀",
        moves: [
          { name: "断刃抢攻", desc: "断刃贴身抢攻，专找空门" },
          { name: "营门截路", desc: "横身截住去路，逼对手正面硬拼" },
          { name: "牛皮护身", desc: "缩身以熊皮坎肩硬挡" },
          { name: "营火喘息", desc: "蹲下喘口气，缓缓回复体力" },
        ],
      },
      stealables: {
        equipment: [
          { name: "黑铁狼牙吊坠", quality: "绿", desc: "门主赏的狼牙吊坠，他挂在脖子上从不摘", slot: "equipment" },
          { name: "结绳护腕串", quality: "绿", desc: "自己用筋绳编的护腕，勒得手腕发紫", slot: "equipment" },
        ],
        sundries: [
          { name: "铁蒺藜暗器", desc: "入门发的一把铁蒺藜，撒出去从不捡", slot: "bag" },
          { name: "官造青稞干粮", desc: "从过路商队手里抢来的干粮，舍不得一次用完", slot: "bag" },
        ],
      },
      intimacy: { threshold: 60 },
      brief: "血刀门徒，没有名字只有编号",
      personality: "不说话，只看你带没带兵器；带了就笑，不带也笑",
      carry: [
        { name: "黑风断刃", category: "weapon", quality: "绿" },
        { name: "熊皮坎肩", category: "armor", quality: "绿" },
        { name: "黑风寨木牌", category: "accessory", quality: "白" },
        { name: "牦牛骨扳指", category: "accessory", quality: "白" },
        { name: "黑风寨土烧", category: "misc", quality: "绿" },
        { name: "止血散", category: "misc", quality: "白" },
        { name: "青稞饼", category: "misc", quality: "白" },
        // 合稿「丐帮 7.1」：击杀血刀部恶徒可缴信物——门徒 carry 是写死的，
        // 不走 ROLE_TROPHY 兜底，信物要明写进随身物才掉得出来。
        { name: "血刀信物", category: "misc", quality: "绿" },
      ],
    },
    {
      name: "血刀门徒·十三", innerRoom: "血刀营地", id: "resident_xuedao_shisan", levelCap: 2,
      gender: "男",
      title: "血刀门十三号门徒",
      archetype: "eccentric",
      archetypeLabel: "木讷执拗",
      faction: "天龙教",
      homeDistrict: "大草甸",
      homeResident: true,
      lifeHistory: "他原是草甸边上的放羊娃，羊群被狼王叼走后无处可去，跟着血刀门进了营地。编号十三是他自己选的，说这个数没人要。",
      fullBio: "他原是草甸边上的放羊娃，羊群被狼王叼走后无处可去，跟着血刀门进了营地。编号十三是他自己选的，说这个数没人要。他见人就笑，带不带兵器都笑，旁人摸不清他到底想什么；营里只有他还偷偷记着放过的那几只羊的样子。",
      likes: "小羊羔、草甸上开的格桑花、一个人待着",
      hobby: "在营地后头用草叶编羊，编好一只放一只",
      tradeStyle: "不懂讨价，给什么收什么；只是谁要买他编的草羊，他死活不卖",
      kungfu: {
        school: "血刀门入门刀·笑刃诀",
        moves: [
          { name: "乱刃劈砍", desc: "不讲章法乱劈一气，反倒难以招架" },
          { name: "放羊鞭腿", desc: "放羊练出的长腿横扫，踢人膝弯" },
          { name: "笑脸卸力", desc: "嬉笑着退让半步，卸开来势" },
          { name: "草地躺息", desc: "往草里一躺，喘匀了气再起身" },
        ],
      },
      stealables: {
        equipment: [
          { name: "狼皮箭囊", quality: "绿", desc: "营里分给他的箭囊，他拿来装草叶", slot: "equipment" },
          { name: "牦牛骨扳指", quality: "白", desc: "放羊时戴的骨扳指，一直没摘", slot: "equipment" },
        ],
        sundries: [
          { name: "熊山猎哨", desc: "放牧时吹的猎哨，入了门只敢夜里摸一摸", slot: "bag" },
          { name: "牦牛奶疙瘩", desc: "放牧时偷揣的奶疙瘩，含一天不化", slot: "bag" },
        ],
      },
      intimacy: { threshold: 60 },
      goneFlags: ["quest_tian3_b", "quest_tian5l_purge"],
      brief: "血刀门徒，没有名字只有编号",
      personality: "不说话，只看你带没带兵器；带了就笑，不带也笑",
      carry: [
        { name: "黑风断刃", category: "weapon", quality: "绿" },
        { name: "熊皮坎肩", category: "armor", quality: "绿" },
        { name: "黑风寨木牌", category: "accessory", quality: "白" },
        { name: "牦牛骨扳指", category: "accessory", quality: "白" },
        { name: "黑风寨土烧", category: "misc", quality: "绿" },
        { name: "止血散", category: "misc", quality: "白" },
        { name: "青稞饼", category: "misc", quality: "白" },
        // 合稿「丐帮 7.1」：击杀血刀部恶徒可缴信物——门徒 carry 是写死的，
        // 不走 ROLE_TROPHY 兜底，信物要明写进随身物才掉得出来。
        { name: "血刀信物", category: "misc", quality: "绿" },
      ],
    },
    {
      name: "血刀门徒·廿三", innerRoom: "血刀营地", id: "resident_xuedao_niansan", levelCap: 2,
      gender: "男",
      title: "血刀门廿三号门徒",
      archetype: "proud",
      archetypeLabel: "阴冷记仇",
      faction: "天龙教",
      homeDistrict: "大草甸",
      homeResident: true,
      lifeHistory: "他本是锦官城一户镖局的趟子手，镖车在大草甸被劫，同伴尽死，只有他被血刀门捡了回去。他入门最晚，却最想爬上门主身边的位子。",
      fullBio: "他本是锦官城一户镖局的趟子手，镖车在大草甸被劫，同伴尽死，只有他被血刀门捡了回去。他入门最晚，却最想爬上门主身边的位子。营里人都说他夜里磨刃磨得最久；他记得每个瞧不起他的人，也记得那趟镖车是谁劫的。",
      likes: "锦官城的旧镖旗、比自己编号靠前的人倒下、安静的夜",
      hobby: "把劫镖那夜的路线在沙地上一遍遍画出来",
      tradeStyle: "锱铢必较，换东西必先看清成色；只肯跟锦官城来的人多说两句",
      kungfu: {
        school: "血刀门入门刀·回马诀",
        moves: [
          { name: "镖师回马", desc: "学自镖局的回马斩，佯退猛回" },
          { name: "记仇连斩", desc: "认准一人连斩不休" },
          { name: "镖车掩身", desc: "借车辕营帐遮挡来招" },
          { name: "夜磨定气", desc: "磨刃般缓慢呼吸，回复内力" },
        ],
      },
      stealables: {
        equipment: [
          { name: "三城脚夫铜腰牌", quality: "蓝", desc: "当年镖局发的腰牌，他一直贴身藏着", slot: "equipment" },
          { name: "老兵的护腕", quality: "绿", desc: "从死去同伴手上解下来的护腕", slot: "equipment" },
        ],
        sundries: [
          { name: "大草甸野蜂蜜", desc: "过境时从草甸树洞掏的蜂蜜", slot: "bag" },
          { name: "高原红景天", desc: "走长路备的红景天，嚼着不喘", slot: "bag" },
        ],
      },
      intimacy: { threshold: 60 },
      brief: "血刀门徒，没有名字只有编号",
      personality: "不说话，只看你带没带兵器；带了就笑，不带也笑",
      carry: [
        { name: "黑风断刃", category: "weapon", quality: "绿" },
        { name: "熊皮坎肩", category: "armor", quality: "绿" },
        { name: "黑风寨木牌", category: "accessory", quality: "白" },
        { name: "牦牛骨扳指", category: "accessory", quality: "白" },
        { name: "黑风寨土烧", category: "misc", quality: "绿" },
        { name: "止血散", category: "misc", quality: "白" },
        { name: "青稞饼", category: "misc", quality: "白" },
        // 合稿「丐帮 7.1」：击杀血刀部恶徒可缴信物——门徒 carry 是写死的，
        // 不走 ROLE_TROPHY 兜底，信物要明写进随身物才掉得出来。
        { name: "血刀信物", category: "misc", quality: "绿" },
      ],
    },
    {
      name: "虎王", id: "beast_tiger_king", levelCap: 5,
      gender: "雄",
      title: "熊山温泉山君",
      archetype: "proud",
      archetypeLabel: "凶威霸山",
      faction: "熊山野兽",
      homeDistrict: "大草甸",
      homeResident: true,
      lifeHistory: "它盘踞熊山温泉一带多年，温泉边的岩洞就是它的巢穴，周遭猎户都绕着那片林子走。猎户们说它额上的王字纹是被雷劈出来的，此后再没有人敢在温泉边设陷阱。",
      fullBio: "它盘踞熊山温泉一带多年，温泉边的岩洞就是它的巢穴，周遭猎户都绕着那片林子走。猎户们说它额上的王字纹是被雷劈出来的，此后再没有人敢在温泉边设陷阱。寻常人靠近温泉，它只消一声低吼便能把人逼退；只有闯过虎胆三重门的人，才见得到它真正出手。",
      likes: "温泉边晒得发烫的岩石、新鲜的鹿、无人打扰的清晨",
      hobby: "泡在温泉里眯眼打盹，尾巴一下下拍着水面",
      tradeStyle: "不通交易，领地就是一切；闯入者只能拿胆量换一条路",
      kungfu: {
        school: "山君虎威",
        moves: [
          { name: "猛虎跳涧", desc: "吊睛白额虎腾空扑落，势若跳涧，血盆大口直取咽喉。" },
          { name: "虎踞磐石", desc: "虎踞不动，你近身反被一记回扫巨爪掀翻。" },
          { name: "虎啸摄魄", desc: "一声虎啸震得山鸣谷应，摄人心魄手脚发软。" },
          { name: "舐爪养威", desc: "卧地舐爪，蓄养凶威。" },
        ],
      },
      stealables: {
        equipment: [
          { name: "巡检铜虎腰牌", quality: "蓝", desc: "不知哪个巡检丢在温泉边的铜腰牌", slot: "equipment" },
          { name: "玳瑁老花镜", quality: "蓝", desc: "镜腿咬断了一边，不知原主去了哪里", slot: "equipment" },
        ],
        sundries: [
          { name: "虎王牙", desc: "换下来的一颗旧牙，卡在温泉石缝里", slot: "bag" },
          { name: "狼曲冷水鱼", desc: "从温泉下游叼回来的冷水鱼，还没吃完", slot: "bag" },
        ],
      },
      intimacy: { threshold: 60 },
      beast: true, unlearnable: true,
      brief: "熊山温泉一带的吊睛白额巨虎",
      personality: "凶威慑人的山君，虎胆三重门的核心，寻常人近温泉便被逼退",
      guaranteedLoot: [
        { name: "虎胆", category: "misc", quality: "橙" },
        { name: "虎王牙", category: "misc", quality: "蓝" },
        { name: "虎王筋", category: "misc", quality: "蓝" },
      ],
    },
    {
      name: "狼王", id: "beast_wolf_king", levelCap: 4,
      gender: "雄",
      title: "大草甸独眼狼王",
      archetype: "opportunist",
      archetypeLabel: "狡黠凶戾",
      faction: "大草甸狼群",
      homeDistrict: "大草甸",
      homeResident: true,
      lifeHistory: "它在一场冬猎中被猎户射瞎了一只眼，从此对人记仇，带着狼群专挑落单的行人下手。当年草甸上土司府管家的独子，就是在暮色里被它咬死的。",
      fullBio: "它在一场冬猎中被猎户射瞎了一只眼，从此对人记仇，带着狼群专挑落单的行人下手。当年草甸上土司府管家的独子，就是在暮色里被它咬死的。它从不正面冲阵，总等狼群把猎物逼累了才扑上来；那只独眼在夜里反着幽光，见过的人都说忘不掉。",
      likes: "落单的行人、风雪夜、被它驯服的头狼们",
      hobby: "站在草甸高坡上对着月亮长嚎，召回四散的狼群",
      tradeStyle: "不通交易；只认得血的气味和退让的姿态",
      kungfu: {
        school: "独眼狼王群猎",
        moves: [
          { name: "饿狼扑食", desc: "银灰巨狼低伏骤起，一口咬向要害。" },
          { name: "伏地待扑", desc: "伏地不动只余独眼盯人，你一动它便扑咬反噬。" },
          { name: "独眼锁魂", desc: "那只独眼死死锁住你，教你脊背发凉不敢妄动。" },
          { name: "踞原嗥月", desc: "踞于草甸仰天长嗥，狼息渐匀。" },
        ],
      },
      stealables: {
        equipment: [
          { name: "狼牙骨哨", quality: "蓝", desc: "牧民传说能召狼的骨哨，曾挂在它颈上", slot: "equipment" },
          { name: "黑铁狼牙吊坠", quality: "绿", desc: "一位猎户的遗物，被它叼在嘴里很久", slot: "equipment" },
        ],
        sundries: [
          { name: "雪山雪鸡肉", desc: "叼回窝里的半只雪鸡，留给狼群", slot: "bag" },
          { name: "老猎户陷阱绳", desc: "当年套过它前腿的陷阱绳，被它咬断", slot: "bag" },
        ],
      },
      intimacy: { threshold: 60 },
      beast: true, unlearnable: true,
      brief: "大草甸深处的银灰独眼巨狼",
      personality: "独眼狡黠、凶戾难驯，正是当年在大草甸咬死管家独子的那头狼王",
      guaranteedLoot: [
        { name: "狼王牙", category: "misc", quality: "蓝" },
      ],
    },
    {
      name: "阿姆曲珍", id: "resident_amu_quzhen", innerRoom: "熊山口", levelCap: 3,
      brief: "熊山口的高原女屠户，陶炖罐不离火，劈兽骨如劈柴",
      personality: "爽朗粗粝，认死理，谁糟蹋粮食她跟谁说到底",
      gender: "女",
      title: "屠户灶娘",
      archetype: "gentle",
      archetypeLabel: "豪爽",
      faction: "鱼定土司府",
      homeDistrict: "大草甸",
      homeResident: true,
      intimacy: { threshold: 60 },
      lifeHistory: "她自小在熊山口跟着阿爸宰牛剥羊，一把劈骨斧使得比男人还稳。十年前捡了口破陶罐起灶煨汤，老汤养到如今没断过火，过路牧民都说熊山口的炊烟比帐篷还暖。",
      fullBio: "她自小在熊山口跟着阿爸宰牛剥羊，一把劈骨斧使得比男人还稳。十年前捡了口破陶罐起灶煨汤，老汤养到如今没断过火，过路牧民都说熊山口的炊烟比帐篷还暖。",
      likes: "老汤滚开的咕嘟声，大块肉大碗酒",
      hobby: "劈完骨头坐在罐边喝汤看雪山",
      tradeStyle: "以物易物，看不上银子，看得上趁手的斧头和好酒",
      kungfu: {
        school: "熊山屠户路子",
        moves: [
          { name: "劈骨开山", slot: "攻击", effect: "斧落如劈柴，骨断筋折", desc: "斧落如劈柴，骨断筋折" },
          { name: "老汤护体", slot: "防御", effect: "捧起热罐灌一口，气血翻涌稳如磐石", desc: "捧起热罐灌一口，气血翻涌稳如磐石" },
          { name: "雪坡滑步", slot: "回气", effect: "常年踩雪驮肉，滑开半步便让过刀锋", desc: "常年踩雪驮肉，滑开半步便让过刀锋" },
          { name: "屠户烈性", slot: "状态", effect: "越累越凶，眼里烧着牛粪火", desc: "越累越凶，眼里烧着牛粪火" }
        ],
      },
      carry: [
        { name: "狼骨匕", category: "weapon", quality: "绿" },
        { name: "熊皮坎肩", category: "armor", quality: "绿" },
        { name: "旧护身符", category: "accessory", quality: "绿" },
        { name: "风干牦牛肉", category: "misc", quality: "白" },
        { name: "熊山陶炖罐", category: "misc", quality: "白" },
        { name: "熊山花椒", category: "misc", quality: "绿" },
        { name: "贡措海盐", category: "misc", quality: "蓝" },
        { name: "青稞酒", category: "misc", quality: "白" },
      ],
      stealables: {
        equipment: [
          { name: "狼骨匕", quality: "绿", desc: "劈骨多年磨亮的重斧", slot: "equipment" }
        ],
        sundries: [
          { name: "风干牦牛肉", category: "misc", quality: "白", slot: "bag", desc: "风干牦牛肉——贴身收着的杂项" },
          { name: "熊山花椒", category: "misc", quality: "白", slot: "bag", desc: "熊山花椒——贴身收着的杂项" },
          { name: "贡措海盐", category: "misc", quality: "白", slot: "bag", desc: "贡措海盐——贴身收着的杂项" }
        ],
      },
    },
    {
      name: "巴特尔", id: "resident_ba_te_er", innerRoom: "断鞍古驿", levelCap: 4,
      brief: "康巴炙王，铁签穿全羊势如长枪，夜市炭烤架前没有排不到的队",
      personality: "豪迈好胜，输了认账赢了不狂，最烦人糟蹋烤肉",
      gender: "男",
      title: "炙王",
      archetype: "chivalrous",
      archetypeLabel: "豪迈",
      faction: "康巴武盟",
      homeDistrict: "大草甸",
      homeResident: true,
      intimacy: { threshold: 60 },
      lifeHistory: "他打记事起就在跑马会夜市帮人翻烤全羊，后来自己支起炭烤架，一串烤羊肉赢遍了草甸夜市。如今逢会必到，铁签一抖火星四溅，人说他的烤架前没有排不到的队，只有不够格的炭。",
      fullBio: "他打记事起就在跑马会夜市帮人翻烤全羊，后来自己支起炭烤架，一串烤羊肉赢遍了草甸夜市。如今逢会必到，铁签一抖火星四溅，人说他的烤架前没有排不到的队，只有不够格的炭。",
      likes: "炭火正旺时的第一串烤肉，马奶酒",
      hobby: "夜里磨刀签，听远处马蹄",
      tradeStyle: "先尝后买，不好吃不要钱，好吃就得按他的价",
      kungfu: {
        school: "康巴枪法",
        moves: [
          { name: "铁签穿云", slot: "攻击", effect: "铁签抖手刺出，势如长枪贯空", desc: "铁签抖手刺出，势如长枪贯空" },
          { name: "炙甲横挡", slot: "防御", effect: "翻转烤架铁盘格开兵刃，火星四溅", desc: "翻转烤架铁盘格开兵刃，火星四溅" },
          { name: "马背翻身", slot: "回气", effect: "牧民身手，一错步便滑出三尺", desc: "牧民身手，一错步便滑出三尺" },
          { name: "炭火催力", slot: "状态", effect: "往炭上啐一口酒，火起人狂", desc: "往炭上啐一口酒，火起人狂" }
        ],
      },
      carry: [
        { name: "狼骨匕", category: "weapon", quality: "绿" },
        { name: "氆氇藏袍", category: "armor", quality: "绿" },
        { name: "虎乳牙", category: "accessory", quality: "蓝" },
        { name: "大草甸孜然", category: "misc", quality: "白" },
        { name: "藏香猪五花", category: "misc", quality: "绿" },
        { name: "青稞酒", category: "misc", quality: "白" },
        { name: "风干牦牛肉", category: "misc", quality: "白" },
      ],
      stealables: {
        equipment: [
          { name: "狼骨匕", quality: "绿", desc: "穿全羊的铁签，也是兵器", slot: "equipment" }
        ],
        sundries: [
          { name: "大草甸孜然", category: "misc", quality: "白", slot: "bag", desc: "大草甸孜然——贴身收着的杂项" },
          { name: "藏香猪五花", category: "misc", quality: "绿", slot: "bag", desc: "藏香猪五花——贴身收着的杂项" },
          { name: "青稞酒", category: "misc", quality: "白", slot: "bag", desc: "青稞酒——贴身收着的杂项" }
        ],
      },
    },
    // SMITHY-2 十八名匠：马帮大车铁棚
    {
      "name": "铁掌·塔杰",
      "id": "resident_tiezhang_tajie",
      "levelCap": 3,
      "gender": "男",
      "title": "马帮随行铁匠",
      "archetype": "chivalrous",
      "archetypeLabel": "嗓音低沉",
      "faction": "马帮大车铁棚",
      "homeDistrict": "大草甸",
      "homeResident": true,
      "innerRoom": "马帮大车铁棚",
      "lifeHistory": "跟着马帮走茶马古道，钉马掌、修弩机、打冷锻短刀，大车走到哪，炉火就跟到哪。",
      "fullBio": "跟着马帮走茶马古道，钉马掌、修弩机、打冷锻短刀，大车走到哪，炉火就跟到哪。铺里的独门手艺是马蹄钉掌与马具快修。",
      "likes": "好马、热茶、讲义气的客人",
      "hobby": "给马钉掌",
      "tradeStyle": "马帮兄弟半价",
      "kungfu": {
        "school": "马帮短刀",
        "moves": [
          {
            "name": "短刀快斩",
            "slot": "攻击",
            "effect": "马帮短刀一路的短刀快斩",
            "desc": "马帮短刀一路的短刀快斩"
          },
          {
            "name": "马鞭抽击",
            "slot": "状态",
            "effect": "马帮短刀一路的马鞭抽击",
            "desc": "马帮短刀一路的马鞭抽击"
          },
          {
            "name": "毡帐护身",
            "slot": "防御",
            "effect": "马帮短刀一路的毡帐护身",
            "desc": "马帮短刀一路的毡帐护身"
          },
          {
            "name": "酥油茶回气",
            "slot": "回气",
            "effect": "马帮短刀一路的酥油茶回气",
            "desc": "马帮短刀一路的酥油茶回气"
          }
        ]
      },
      "stealables": {
        "equipment": [
          {
            "name": "长马鞭铁头",
            "quality": "蓝",
            "desc": "铺里自用的一件",
            "slot": "equipment"
          }
        ],
        "sundries": [
          {
            "name": "康巴冷锻条",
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
      "brief": "马帮大车铁棚的铁匠，马蹄钉掌与马具快修",
      "personality": "草原游方匠，随马帮游走，嗓音低沉，识字不多，常托人代笔写信",
      "carry": [
        {
          "name": "护商短弩",
          "category": "weapon",
          "quality": "绿"
        },
        {
          "name": "锦官坊标兵甲",
          "category": "armor",
          "quality": "蓝"
        },
        {
          "name": "防风铁火折",
          "category": "accessory",
          "quality": "白"
        },
        {
          "name": "康巴冷锻条",
          "category": "misc",
          "quality": "绿"
        },
        {
          "name": "马掌铁钉",
          "category": "misc",
          "quality": "白"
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
