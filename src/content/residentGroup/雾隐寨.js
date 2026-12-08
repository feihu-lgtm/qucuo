export default { residentGroup: {
雾隐寨: [
    {
      name: "龙汐月", id: "resident_longxiyue", levelCap: 4,
      gender: "女",
      title: "五仙教银冠教主",
      archetype: "lustful",
      archetypeLabel: "娇艳决断",
      faction: "五仙教",
      homeDistrict: "雾隐寨",
      homeResident: true,
      lifeHistory: "她接任教主那年，先代圣母把五灵银冠亲手戴在她头上，教中长老一半服气一半观望。她用三年时间把赤蜈派以外的几支都收拢在银冠之下，对背叛者从不留第二次机会。",
      fullBio: "她接任教主那年，先代圣母把五灵银冠亲手戴在她头上，教中长老一半服气一半观望。她用三年时间把赤蜈派以外的几支都收拢在银冠之下，对背叛者从不留第二次机会。她明快直率，说话带几分娇憨与狡黠，护短护得出名；可一旦有人背叛，她看人的眼神冷得像毒蛇。如今她最头疼的，是副教主麻九娘步步逼宫。",
      likes: "新采的山花、精巧的苗银首饰、肯为她说真话的人",
      hobby: "在祖灵殿后的花圃里亲手照看五毒花草",
      tradeStyle: "教中宝物绝不外卖；外乡人若有诚意，她愿以解瘴药换消息，换多换少全看她心情",
      kungfu: {
        school: "五仙银冠秘传",
        moves: [
          { name: "银鳞缠丝鞭", desc: "银鳞鞭缠颈一勒，鞭梢带毒" },
          { name: "五灵迷蛊", desc: "袖中五灵蛊一放，令敌神志恍惚" },
          { name: "银冠护身", desc: "五灵避毒珠护体，百毒不侵并卸去来力" },
          { name: "金蚕回元", desc: "服下金蚕解厄丹，缓缓疗伤回复气血" },
        ],
      },
      stealables: {
        equipment: [
          { name: "圣母五灵银冠", quality: "橙", desc: "先代圣母传下的银冠，是教主之位的凭证", slot: "equipment" },
          { name: "苗银花丝耳坠", quality: "蓝", desc: "她最喜欢的一对耳坠，银丝细得像蛛网", slot: "equipment" },
        ],
        sundries: [
          { name: "孔雀胆酒", desc: "银冠教主的酒，别人喝一口就倒", slot: "bag" },
          { name: "百花蛊香囊", desc: "贴身的香囊，里头养着一只认主的小蛊", slot: "bag" },
        ],
      },
      intimacy: { threshold: 60 },
      brief: "五仙教现任银冠教主，娇艳而决断狠辣",
      personality: "明快直率、爱美喜俏，说话带几分少女的娇憨与狡黠；骨子里护短且决断狠辣，面对背叛时眼神冷如毒蛇",
      carry: [
        { name: "银鳞缠丝鞭", category: "weapon", quality: "紫" },
        { name: "黛青蜀锦银缕裙", category: "armor", quality: "紫" },
        { name: "圣母五灵银冠", category: "accessory", quality: "橙" },
        { name: "五灵避毒珠", category: "accessory", quality: "紫" },
        { name: "金蚕解厄丹", category: "misc", quality: "橙" },
        { name: "化瘴清露", category: "misc", quality: "蓝" },
        { name: "清瘴丸", category: "misc", quality: "绿" },
      ],
    },
    {
      name: "麻九娘", id: "resident_majiuniang", levelCap: 4,
      gender: "女",
      title: "五仙教副教主·赤蜈派首领",
      archetype: "opportunist",
      archetypeLabel: "阴鸷多疑",
      faction: "五仙教·赤蜈派",
      homeDistrict: "雾隐寨",
      homeResident: true,
      lifeHistory: "她在赤蜈派熬了半辈子才坐上首领之位，自认资历远在龙汐月之上，却眼看着银冠落到别人头上。她表面尊称教主，暗中拉拢长老、囤积毒账，步步逼宫。",
      fullBio: "她在赤蜈派熬了半辈子才坐上首领之位，自认资历远在龙汐月之上，却眼看着银冠落到别人头上。她表面尊称教主，暗中拉拢长老、囤积毒账，步步逼宫。她极重资历权势，说话字字带刺；手下桑七替她跑外事，她却连桑七也只信七分。",
      likes: "赤蜈派的老规矩、别人对她低头、厚厚一叠毒账",
      hobby: "深夜在赤蜈堂里一页页誊抄三方毒账",
      tradeStyle: "明面上按教规办事，暗里样样都能卖，只是价钱高得吓人，还要先抓你一个把柄",
      kungfu: {
        school: "赤蜈毒功",
        moves: [
          { name: "血蜈倒刺钩", desc: "倒刺钩勾肉撕扯，伤口淬毒" },
          { name: "赤蜈软鞭", desc: "软鞭缠身，令敌筋软无力" },
          { name: "赤纹蚕袍", desc: "毒蚕袍硬受来招，反震毒气" },
          { name: "断肠回息", desc: "以毒攻毒压住伤势，回复内力" },
        ],
      },
      stealables: {
        equipment: [
          { name: "金蚕母蛊囊", quality: "橙", desc: "赤蜈派首领的蛊囊，养着一只母蛊", slot: "equipment" },
          { name: "翡翠毒液扳指", quality: "紫", desc: "扳指里藏着一滴剧毒，握手就能下毒", slot: "equipment" },
        ],
        sundries: [
          { name: "金蚕解厄丹", desc: "养蛊的人自己也得备着的解厄丹", slot: "bag" },
          { name: "孔雀胆封喉吹箭", desc: "袖里那支吹箭，见血就封喉", slot: "bag" },
        ],
      },
      intimacy: { threshold: 60 },
      goneFlags: ["quest_wx5_crown", "quest_wx5_crown_full"],
      brief: "五仙教副教主兼赤蜈派首领，阴鸷多疑",
      personality: "阴鸷多疑、野心勃勃，极重资历权势；表面尊称龙汐月为「教主」，实则字字带刺、步步逼宫",
      carry: [
        { name: "血蜈倒刺钩", category: "weapon", quality: "紫" },
        { name: "赤纹毒蚕袍", category: "armor", quality: "紫" },
        { name: "赤蜈玄铁扳指", category: "accessory", quality: "紫" },
        { name: "赤蜈软鞭", category: "weapon", quality: "紫" },
        { name: "五步断肠散", category: "misc", quality: "蓝" },
        { name: "蛇药粉", category: "misc", quality: "绿" },
        { name: "金蚕解厄丹", category: "misc", quality: "橙" },
      ],
    },
    {
      name: "阿萝", id: "resident_aluo", levelCap: 2,
      gender: "女",
      title: "百蛊药房掌柜·银冠近侍",
      archetype: "eccentric",
      archetypeLabel: "嘴毒心软",
      faction: "五仙教·百蛊药房",
      homeDistrict: "雾隐寨",
      homeResident: true,
      lifeHistory: "她是龙汐月从寨外瘴林里捡回来的孤女，跟着教主长大，后来被派去打理百蛊药房。她对外乡人天生带三分捉弄与防备，药房里的活虫陶罐常被她拿来吓唬胆小的汉子。",
      fullBio: "她是龙汐月从寨外瘴林里捡回来的孤女，跟着教主长大，后来被派去打理百蛊药房。她对外乡人天生带三分捉弄与防备，药房里的活虫陶罐常被她拿来吓唬胆小的汉子。她嘴上不饶人，可谁真中了瘴毒，她总是第一个熬药的；教主身边若有风吹草动，她比谁都紧张。",
      likes: "会叫的银蟾、教主夸她、看外乡人被虫罐吓一跳",
      hobby: "给药房里每只蛊虫起名字，按名字喂药",
      tradeStyle: "药价看人定：对教主的朋友打折，对瞧不起苗人的翻倍，但从不卖假药",
      kungfu: {
        school: "百蛊药房吹箭",
        moves: [
          { name: "碧竹吹箭", desc: "竹筒一吹，细箭封喉" },
          { name: "虫罐惊心", desc: "掀开陶罐放出活虫，吓得敌人手忙脚乱" },
          { name: "围裙挡针", desc: "靛蓝围裙一抖，挡下飞针暗器" },
          { name: "银蟾露息", desc: "饮一口银蟾露，回复内力" },
        ],
      },
      stealables: {
        equipment: [
          { name: "银蟾鸣露坠", quality: "蓝", desc: "挂在腰间的银蟾坠，遇毒会鸣", slot: "equipment" },
          { name: "苗银暗器囊", quality: "蓝", desc: "装吹箭的小囊，绣着她自己的名字", slot: "equipment" },
        ],
        sundries: [
          { name: "蛇药", desc: "药房里配的蛇药，嘴毒心软的那种软", slot: "bag" },
          { name: "蛇药粉", desc: "随身带的蛇药，见人被咬就撒", slot: "bag" },
        ],
      },
      intimacy: { threshold: 60 },
      brief: "百蛊药房掌柜兼银冠近侍，嘴毒心软",
      personality: "嘴毒心软、护主心切，对外乡人天然带三分戏弄与防备，最爱拿活虫陶罐吓唬胆小的江湖汉子",
      carry: [
        { name: "碧竹吹箭筒", category: "weapon", quality: "蓝" },
        { name: "靛蓝百草围裙甲", category: "armor", quality: "绿" },
        { name: "银蟾鸣露坠", category: "accessory", quality: "蓝" },
        { name: "碧竹吹箭", category: "weapon", quality: "绿" },
        { name: "清瘴丸", category: "misc", quality: "绿" },
        { name: "蛇药粉", category: "misc", quality: "绿" },
        { name: "化瘴清露", category: "misc", quality: "蓝" },
      ],
    },
    {
      name: "乌婆婆", id: "resident_wupopo", levelCap: 4,
      gender: "女",
      title: "五仙教百草长老",
      archetype: "gentle",
      archetypeLabel: "沉静守道",
      faction: "五仙教·祖灵殿",
      homeDistrict: "雾隐寨",
      homeResident: true,
      lifeHistory: "她守祖灵殿已有三代教主之久，一生秉持医毒同源的古道，教中半数药方出自她手。看着两派争权，她痛心却不愿动刀兵，只把旧方子一张张抄好藏进殿梁。",
      fullBio: "她守祖灵殿已有三代教主之久，一生秉持医毒同源的古道，教中半数药方出自她手。看着两派争权，她痛心却不愿动刀兵，只把旧方子一张张抄好藏进殿梁。她沉静寡言，恪守祖训；有人来问药，她先问病，再问心，最后才开方子。",
      likes: "晒干的百草、安静的祖灵殿、肯学医的后辈",
      hobby: "在殿后石臼里一下下捣药，从晨到昏",
      tradeStyle: "药分文不取，只要求病人许诺不拿她的方子去害人",
      kungfu: {
        school: "百草医毒同源",
        moves: [
          { name: "乌木药杵", desc: "药杵直点要穴，力透筋骨" },
          { name: "百草迷烟", desc: "撒出百草粉，令敌头昏眼花" },
          { name: "祖殿静立", desc: "立于殿前寸步不移，硬挡来招" },
          { name: "百草续命", desc: "敷上百草续命膏，疗伤回复气血" },
        ],
      },
      stealables: {
        equipment: [
          { name: "紫泥百草壶", quality: "紫", desc: "煎了几十年百草的紫泥壶", slot: "equipment" },
          { name: "藏银银针囊", quality: "蓝", desc: "装着一套银针，针尾刻着百草纹", slot: "equipment" },
        ],
        sundries: [
          { name: "雪山当归", desc: "祖灵殿药柜里最贵的一味", slot: "bag" },
          { name: "虎糖草", desc: "守殿夜里嚼的甜草根", slot: "bag" },
        ],
      },
      intimacy: { threshold: 60 },
      brief: "五仙教百草长老，祖灵殿守殿老妪",
      personality: "沉静寡言、恪守祖训，秉持「医毒同源」的古道；对教内权争痛心却不愿动刀兵",
      carry: [
        { name: "乌木药杵杖", category: "weapon", quality: "蓝" },
        { name: "麻布晒药旧衫", category: "armor", quality: "蓝" },
        { name: "百草老玉佩", category: "accessory", quality: "紫" },
        { name: "化瘴清露", category: "misc", quality: "蓝" },
        { name: "蛇药粉", category: "misc", quality: "绿" },
        { name: "清瘴丸", category: "misc", quality: "绿" },
        { name: "金蚕解厄丹", category: "misc", quality: "橙" },
      ],
    },
    {
      name: "桑七", id: "resident_sangqi", levelCap: 2,
      gender: "男",
      title: "赤蜈堂外事执事",
      archetype: "opportunist",
      archetypeLabel: "贪利狠绝",
      faction: "五仙教",
      homeDistrict: "雾隐寨",
      homeResident: true,
      lifeHistory: "他原是川西马帮里一个押货的，因私吞货款被逐，投奔赤蜈派后替麻九娘跑外事。他深信江湖上只有银子和拳头靠得住，对麻九娘唯命是从，暗地里却早就备好了卷款跑路的后手。",
      fullBio: "他原是川西马帮里一个押货的，因私吞货款被逐，投奔赤蜈派后替麻九娘跑外事。他深信江湖上只有银子和拳头靠得住，对麻九娘唯命是从，暗地里却早就备好了卷款跑路的后手。寨外的买卖、收买、灭口，多半经他的手；他算盘打得比谁都精，也比谁都怕死。",
      likes: "白花花的银子、能保命的退路、麻九娘的赏赐",
      hobby: "把私藏的银两换成金子，埋在寨外三处不同的树下",
      tradeStyle: "什么都能谈，只要价钱合适；成交后翻脸也快，交易最好当面点清",
      kungfu: {
        school: "赤蜈外堂刀法",
        moves: [
          { name: "饮瘴苗刀", desc: "苗刀带瘴，斩出伤口难愈" },
          { name: "吹箭偷袭", desc: "趁人不备吹出毒箭，令敌麻痹" },
          { name: "犀皮护胸", desc: "犀皮护胸硬挡一击" },
          { name: "蛇药压伤", desc: "嚼下蛇药，缓缓回复气血" },
        ],
      },
      stealables: {
        equipment: [
          { name: "冰种翡翠扳指", quality: "蓝", desc: "谈硬事时套在拇指上的扳指", slot: "equipment" },
          { name: "沉甸甸的碎银荷包", quality: "绿", desc: "腰间常挂的荷包，里头碎银叮当响", slot: "equipment" },
        ],
        sundries: [
          { name: "熊山活血药膏", desc: "办完硬事回来敷的活血药膏", slot: "bag" },
          { name: "缅甸蛇酒", desc: "走南路带回来的蛇酒，泡了三年", slot: "bag" },
        ],
      },
      intimacy: { threshold: 60 },
      brief: "赤蜈堂外事执事，麻九娘心腹",
      personality: "贪财好利、行事狠绝，深信江湖上只有银子和拳头靠得住；对麻九娘唯命是从，暗中留了卷款跑路的后手",
      carry: [
        { name: "饮瘴苗刀", category: "weapon", quality: "蓝" },
        { name: "马帮犀皮护胸", category: "armor", quality: "蓝" },
        { name: "赤蜈铜牌", category: "accessory", quality: "绿" },
        { name: "五步断肠散", category: "misc", quality: "蓝" },
        { name: "碧竹吹箭", category: "weapon", quality: "绿" },
        { name: "蛇药粉", category: "misc", quality: "绿" },
        { name: "清瘴丸", category: "misc", quality: "绿" },
      ],
    },
    {
      name: "苏小青", id: "resident_suxiaoqing", levelCap: 2,
      gender: "女",
      title: "五仙教采药女",
      archetype: "gentle",
      archetypeLabel: "朴实机灵",
      faction: "五仙教·采药堂",
      homeDistrict: "雾隐寨",
      homeResident: true,
      lifeHistory: "她是寨子边上采药人家的女儿，熟悉瘴林里每一条暗径，也会说川西官话。她在藤花茶棚帮工换些米钱，对教中杀伐心怀畏惧，只盼教主平平安安。",
      fullBio: "她是寨子边上采药人家的女儿，熟悉瘴林里每一条暗径，也会说川西官话。她在藤花茶棚帮工换些米钱，对教中杀伐心怀畏惧，只盼教主平平安安。谁帮过她一次，她就记一辈子；外乡人若迷了路，她会悄悄领他们走出瘴林。",
      likes: "雨后冒头的药草、藤花茶棚的热茶、教主的笑",
      hobby: "把采来的药草按颜色排在竹匾上晾晒",
      tradeStyle: "药草按山里的老价卖，从不多收；对救过她的人，药草白送",
      kungfu: {
        school: "采药山径",
        moves: [
          { name: "药锄挖脚", desc: "月牙药锄贴地挖向脚踝" },
          { name: "紫苏迷香", desc: "撒出紫苏粉，令敌喷嚏连连心神不宁" },
          { name: "林间藏身", desc: "闪进藤蔓之后，避开来招" },
          { name: "山泉回息", desc: "喝一口山泉，回复体力" },
        ],
      },
      stealables: {
        equipment: [
          { name: "藏红花香囊", quality: "绿", desc: "采药时挂在腰上的香囊", slot: "equipment" },
          { name: "雄黄平安荷包", quality: "绿", desc: "教主赏她的荷包，她舍不得用", slot: "equipment" },
        ],
        sundries: [
          { name: "山阴清瘴丹", desc: "进瘴地前含一粒", slot: "bag" },
          { name: "祛瘴花茶", desc: "她在茶棚学会的花茶，常分给迷路的人", slot: "bag" },
        ],
      },
      intimacy: { threshold: 60 },
      brief: "五仙教采药女，兼在藤花茶棚做工",
      personality: "朴实机灵、知恩图报，既懂川西官话又熟瘴林暗径；对教中杀伐心怀畏惧，只盼教主平平安安",
      carry: [
        { name: "月牙小药锄", category: "weapon", quality: "白" },
        { name: "厚麻防蛇行山服", category: "armor", quality: "白" },
        { name: "雄黄平安荷包", category: "accessory", quality: "绿" },
        { name: "清瘴丸", category: "misc", quality: "绿" },
        { name: "蛇药粉", category: "misc", quality: "绿" },
        { name: "化瘴清露", category: "misc", quality: "蓝" },
        { name: "防瘴紫苏囊", category: "accessory", quality: "绿" },
      ],
    },
{
      name: "艾香柳", id: "resident_rv_dian1", innerRoom: "银铃吊脚集", levelCap: 1,
      brief: "香草艾——滇菜游方学徒，苍山脚下长大的白族姑娘，认得三百种山茅野菜",
      personality: "灶上人的脾气各不相同，艾香柳最容不得别人说他手艺平庸",
      gender: "女",
      title: "滇菜游方学徒",
      archetype: "proud",
      archetypeLabel: "沉稳香",
      faction: "滇南厨行（游方）",
      homeDistrict: "雾隐寨",
      homeResident: true,
      intimacy: { threshold: 60 },
      lifeHistory: "苍山脚下长大的白族姑娘，认得三百种山茅野菜。她自滇南一路游方至此，山珍入馔、酸辣开胃是她灶上的根。外人只当她是过客，行里人知道：能在滇菜一路排上号的，没有一个省油的灯。",
      fullBio: "苍山脚下长大的白族姑娘，认得三百种山茅野菜。她自滇南一路游方至此，山珍入馔、酸辣开胃是她灶上的根。外人只当她是过客，行里人知道：能在滇菜一路排上号的，没有一个省油的灯。",
      likes: "雨季头一茬菌子的泥土气；苍山脚下长大的白这一路的讲究",
      hobby: "向店中老师傅偷师；苍山脚下长大的白这一路的讲究",
      tradeStyle: "艾香柳的规矩：合口味的多添一勺，不懂装懂的免谈",
      kungfu: {
        school: "香草艾滇菜锅铲功",
        moves: [
          { name: "香草艾翻锅手", slot: "攻击", effect: "锅铲带着灶火直进", desc: "锅铲带着灶火直进" },
          { name: "香草艾灶门守", slot: "防御", effect: "锅沿一横卸力", desc: "锅沿一横卸力" },
          { name: "香草艾烟障", slot: "状态", effect: "灶上蒸汽迷眼", desc: "灶上蒸汽迷眼" },
          { name: "香草艾歇火", slot: "回气", effect: "退灶调息", desc: "退灶调息" }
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
          { name: "二荆条辣椒", category: "misc", quality: "白", slot: "bag", desc: "二荆条辣椒——香草艾贴身的杂项" },
          { name: "青稞酒", category: "misc", quality: "白", slot: "bag", desc: "青稞酒——香草艾贴身的杂项" },
        ],
      },
    },
    {
      name: "碧罗札", id: "resident_rv_dian2", innerRoom: "紫岚藤桥", levelCap: 2,
      brief: "石锅碧——滇菜游方上手，大理来的石锅厨子，过桥米线的汤能从天亮煨到天黑",
      personality: "灶上人的脾气各不相同，碧罗札最容不得别人说他手艺平庸",
      gender: "男",
      title: "滇菜游方上手",
      archetype: "proud",
      archetypeLabel: "挑剔石",
      faction: "滇南厨行（游方）",
      homeDistrict: "雾隐寨",
      homeResident: true,
      intimacy: { threshold: 60 },
      lifeHistory: "大理来的石锅厨子，过桥米线的汤能从天亮煨到天黑。他自滇南一路游方至此，山珍入馔、酸辣开胃是他灶上的根。外人只当他是过客，行里人知道：能在滇菜一路排上号的，没有一个省油的灯。",
      fullBio: "大理来的石锅厨子，过桥米线的汤能从天亮煨到天黑。他自滇南一路游方至此，山珍入馔、酸辣开胃是他灶上的根。外人只当他是过客，行里人知道：能在滇菜一路排上号的，没有一个省油的灯。",
      likes: "雨季头一茬菌子的泥土气；大理来的石锅厨子这一路的讲究",
      hobby: "琢磨外地食材的本地替代；大理来的石锅厨子这一路的讲究",
      tradeStyle: "碧罗札的规矩：合口味的多添一勺，不懂装懂的免谈",
      kungfu: {
        school: "石锅碧滇菜锅铲功",
        moves: [
          { name: "石锅碧翻锅手", slot: "攻击", effect: "锅铲带着灶火直进", desc: "锅铲带着灶火直进" },
          { name: "石锅碧灶门守", slot: "防御", effect: "锅沿一横卸力", desc: "锅沿一横卸力" },
          { name: "石锅碧烟障", slot: "状态", effect: "灶上蒸汽迷眼", desc: "灶上蒸汽迷眼" },
          { name: "石锅碧歇火", slot: "回气", effect: "退灶调息", desc: "退灶调息" }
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
          { name: "二荆条辣椒", category: "misc", quality: "白", slot: "bag", desc: "二荆条辣椒——石锅碧贴身的杂项" },
          { name: "青稞酒", category: "misc", quality: "白", slot: "bag", desc: "青稞酒——石锅碧贴身的杂项" },
        ],
      },
    },
    {
      name: "鲍红糟", id: "resident_rv_min4", innerRoom: "银铃吊脚集", levelCap: 4,
      brief: "红糟鲍——闽菜游方名师，福州红糟菜名手，糟香透骨",
      personality: "灶上人的脾气各不相同，鲍红糟最容不得别人说他手艺平庸",
      gender: "男",
      title: "闽菜游方名师",
      archetype: "proud",
      archetypeLabel: "热辣红",
      faction: "八闽厨行（游方）",
      homeDistrict: "雾隐寨",
      homeResident: true,
      intimacy: { threshold: 60 },
      lifeHistory: "福州红糟菜名手，糟香透骨。他自八闽一路游方至此，汤路最广、糟香独到是他灶上的根。外人只当他是过客，行里人知道：能在闽菜一路排上号的，没有一个省油的灯。",
      fullBio: "福州红糟菜名手，糟香透骨。他自八闽一路游方至此，汤路最广、糟香独到是他灶上的根。外人只当他是过客，行里人知道：能在闽菜一路排上号的，没有一个省油的灯。",
      likes: "红糟开坛时扑鼻的醇香；福州红糟菜名手，这一路的讲究",
      hobby: "调教投缘的后生晚辈；福州红糟菜名手，这一路的讲究",
      tradeStyle: "鲍红糟的规矩：合口味的多添一勺，不懂装懂的免谈",
      kungfu: {
        school: "红糟鲍闽菜锅铲功",
        moves: [
          { name: "红糟鲍翻锅手", slot: "攻击", effect: "锅铲带着灶火直进", desc: "锅铲带着灶火直进" },
          { name: "红糟鲍灶门守", slot: "防御", effect: "锅沿一横卸力", desc: "锅沿一横卸力" },
          { name: "红糟鲍烟障", slot: "状态", effect: "灶上蒸汽迷眼", desc: "灶上蒸汽迷眼" },
          { name: "红糟鲍歇火", slot: "回气", effect: "退灶调息", desc: "退灶调息" }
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
          { name: "二荆条辣椒", category: "misc", quality: "白", slot: "bag", desc: "二荆条辣椒——红糟鲍贴身的杂项" },
          { name: "青稞酒", category: "misc", quality: "白", slot: "bag", desc: "青稞酒——红糟鲍贴身的杂项" },
        ],
      },
    },
    {
      name: "汪一挑", id: "resident_rv_xh4", innerRoom: "紫岚藤桥", levelCap: 4,
      brief: "一挑汪——湘徽菜游方名师，徽州一品锅传承人，挑着全套家什走四方",
      personality: "灶上人的脾气各不相同，汪一挑最容不得别人说他手艺平庸",
      gender: "男",
      title: "湘徽菜游方名师",
      archetype: "proud",
      archetypeLabel: "热辣一",
      faction: "湘徽厨行（游方）",
      homeDistrict: "雾隐寨",
      homeResident: true,
      intimacy: { threshold: 60 },
      lifeHistory: "徽州一品锅传承人，挑着全套家什走四方。他自湘徽一路游方至此，腊肉火腿、重油重色是他灶上的根。外人只当他是过客，行里人知道：能在湘徽菜一路排上号的，没有一个省油的灯。",
      fullBio: "徽州一品锅传承人，挑着全套家什走四方。他自湘徽一路游方至此，腊肉火腿、重油重色是他灶上的根。外人只当他是过客，行里人知道：能在湘徽菜一路排上号的，没有一个省油的灯。",
      likes: "腊肉切片时透出的琥珀纹；徽州一品锅传承人这一路的讲究",
      hobby: "调教投缘的后生晚辈；徽州一品锅传承人这一路的讲究",
      tradeStyle: "汪一挑的规矩：合口味的多添一勺，不懂装懂的免谈",
      kungfu: {
        school: "一挑汪湘徽菜锅铲功",
        moves: [
          { name: "一挑汪翻锅手", slot: "攻击", effect: "锅铲带着灶火直进", desc: "锅铲带着灶火直进" },
          { name: "一挑汪灶门守", slot: "防御", effect: "锅沿一横卸力", desc: "锅沿一横卸力" },
          { name: "一挑汪烟障", slot: "状态", effect: "灶上蒸汽迷眼", desc: "灶上蒸汽迷眼" },
          { name: "一挑汪歇火", slot: "回气", effect: "退灶调息", desc: "退灶调息" }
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
          { name: "二荆条辣椒", category: "misc", quality: "白", slot: "bag", desc: "二荆条辣椒——一挑汪贴身的杂项" },
          { name: "青稞酒", category: "misc", quality: "白", slot: "bag", desc: "青稞酒——一挑汪贴身的杂项" },
        ],
      },
    },
    // SMITHY-2 十八名匠：银鳞锻银坊
    {
      "name": "蓝银儿",
      "id": "resident_lanyiner",
      "levelCap": 4,
      "gender": "女",
      "title": "银鳞锻银坊银匠",
      "archetype": "proud",
      "archetypeLabel": "娇俏嘴硬",
      "faction": "银鳞锻银坊",
      "homeDistrict": "雾隐寨",
      "homeResident": true,
      "innerRoom": "银鳞锻银坊",
      "lifeHistory": "在雾隐寨锻银，苗银软鞭、银钩、防毒银针都是她的手艺。",
      "fullBio": "在雾隐寨锻银，苗银软鞭、银钩、防毒银针都是她的手艺。铺里的独门手艺是银器试毒镀层、精修银鳞缠丝鞭。",
      "likes": "纯银、五仙信物、龙汐月",
      "hobby": "打银花",
      "tradeStyle": "五仙门人不收工钱，外人看心情",
      "kungfu": {
        "school": "苗银鞭法",
        "moves": [
          {
            "name": "银鞭缠绕",
            "slot": "攻击",
            "effect": "苗银鞭法一路的银鞭缠绕",
            "desc": "苗银鞭法一路的银鞭缠绕"
          },
          {
            "name": "银钩回拉",
            "slot": "状态",
            "effect": "苗银鞭法一路的银钩回拉",
            "desc": "苗银鞭法一路的银钩回拉"
          },
          {
            "name": "银护指挡毒",
            "slot": "防御",
            "effect": "苗银鞭法一路的银护指挡毒",
            "desc": "苗银鞭法一路的银护指挡毒"
          },
          {
            "name": "百草汤回气",
            "slot": "回气",
            "effect": "苗银鞭法一路的百草汤回气",
            "desc": "苗银鞭法一路的百草汤回气"
          }
        ]
      },
      "stealables": {
        "equipment": [
          {
            "name": "防毒银护指",
            "quality": "紫",
            "desc": "铺里自用的一件",
            "slot": "equipment"
          }
        ],
        "sundries": [
          {
            "name": "五灵银砂",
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
      "brief": "银鳞锻银坊的铁匠，银器试毒镀层、精修银鳞缠丝鞭",
      "personality": "靛蓝苗裙缀满响银铃，笑意娇俏却嘴硬护短，只认龙汐月或五仙信物",
      "carry": [
        {
          "name": "苗银软鞭",
          "category": "weapon",
          "quality": "紫"
        },
        {
          "name": "锦官坊标兵甲",
          "category": "armor",
          "quality": "蓝"
        },
        {
          "name": "防毒银护指",
          "category": "accessory",
          "quality": "紫"
        },
        {
          "name": "五灵银砂",
          "category": "misc",
          "quality": "紫"
        },
        {
          "name": "试毒纯银针",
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
