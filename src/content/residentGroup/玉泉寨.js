export default { residentGroup: {
玉泉寨: [
    {
      name: "丹增", id: "resident_danzeng", levelCap: 2,
      brief: "玉泉寨村长，断了三根手指",
      personality: "不信佛信公道，话少但句句实在，对卓玛疼爱又无力庇护",
      gender: "男", title: "断指村长", archetype: "chivalrous", archetypeLabel: "刚直",
      faction: "玉泉寨", homeDistrict: "玉泉寨", homeResident: true,
      intimacy: { threshold: 60 },
      lifeHistory: "玉泉寨村长，当年进熊山围猎断了三根手指。不信佛信公道，寨里大小是非到他面前都要掰扯清楚。对卓玛疼爱又无力庇护，夜里常一个人坐在火塘边擦那杆旧猎矛。", fullBio: "玉泉寨村长，当年进熊山围猎断了三根手指。不信佛信公道，寨里大小是非到他面前都要掰扯清楚。对卓玛疼爱又无力庇护，夜里常一个人坐在火塘边擦那杆旧猎矛。",
      likes: "公道、火塘边的热茶、说到做到的人", hobby: "修陷阱绳、擦猎矛、巡寨边的小路", tradeStyle: "寨中公断从不偏私，一根手指的账都不肯含糊",
      kungfu: { school: "玉泉寨猎户路子", moves: [ { "name": "双龙取水", "effect": "双拳并出如双龙探水。" }, { "name": "落地生根", "effect": "下盘扎实如生根，推之不动。" }, { "name": "玄冥拂体", "effect": "一股阴寒拂过，扰乱对方气机。" }, { "name": "牧野调息", "effect": "牧野间盘坐调息。" } ] },
      stealables: { equipment: [{ "name": "狼曲短猎矛", "quality": "白", "desc": "丹增随身的家当", "slot": "equipment" },{ "name": "丹增旧骑装", "quality": "绿", "desc": "丹增随身的家当", "slot": "equipment" }], sundries: [{ "name": "高原红景天", "desc": "丹增随身带着的", "slot": "bag" }] },

      carry: [
        { name: "狼曲短猎矛", category: "weapon", quality: "白" },
        { name: "丹增旧骑装", category: "armor", quality: "绿" },
        { name: "马帮路引", category: "accessory", quality: "绿" },
        { name: "高原红景天", category: "misc", quality: "绿" },
        { name: "风干牦牛肉", category: "misc", quality: "白" },
        { name: "青稞酒", category: "misc", quality: "白" },
        { name: "牦牛骨髓粉", category: "misc", quality: "白" },
      ],
    },
    {
      name: "李若由", id: "resident_liruoyou", levelCap: 2,
      brief: "玉泉小栈的经营者，商人之女",
      personality: "初见只谈价格，语气精明现实，相处久了才露出重情重义的一面",
      gender: "女", title: "小栈掌柜", archetype: "opportunist", archetypeLabel: "精明",
      faction: "玉泉寨", homeDistrict: "玉泉寨", homeResident: true,
      intimacy: { threshold: 60 },
      lifeHistory: "玉泉小栈的经营者，商人之女，跟着马帮的队伍嫁到高原又守了下来。初见只谈价格，相处久了才知道她重情重义——住店的落魄人欠下的房钱，她的账本上一笔都没催过。", fullBio: "玉泉小栈的经营者，商人之女，跟着马帮的队伍嫁到高原又守了下来。初见只谈价格，相处久了才知道她重情重义——住店的落魄人欠下的房钱，她的账本上一笔都没催过。",
      likes: "旺铺、干净床单、爽利的客人", hobby: "盘账、晒被子、琢磨新菜色", tradeStyle: "开门七件事样样有价，熟人自会添一勺",
      kungfu: { school: "无门无派", moves: [{ "name": "护手钩架打", "effect": "藏银护手钩格架擒拿，守多于攻" }, { "name": "算盘珠弹", "effect": "算珠弹出打人面门，准头刁钻" }] },
      stealables: { equipment: [{ "name": "藏银护手钩", "quality": "绿", "desc": "李若由随身的家当", "slot": "equipment" },{ "name": "氆氇藏袍", "quality": "绿", "desc": "李若由随身的家当", "slot": "equipment" }], sundries: [{ "name": "参须茶包", "desc": "李若由随身带着的", "slot": "bag" }] },

      carry: [
        { name: "藏银护手钩", category: "weapon", quality: "绿" },
        { name: "氆氇藏袍", category: "armor", quality: "绿" },
        { name: "锦官验讫牙牌", category: "accessory", quality: "蓝" },
        { name: "参须茶包", category: "misc", quality: "白" },
        { name: "核桃糕", category: "misc", quality: "蓝" },
        { name: "酥油曲奇", category: "misc", quality: "绿" },
        { name: "忘忧散", category: "misc", quality: "绿" },
      ],
    },
    {
      name: "扎西", id: "resident_zhaxi",
      brief: "卓玛之父，玉泉寨老牧民",
      personality: "木讷少言，进过熊山猎虎，对女儿的婚事既盼又怕",
      levelCap: 2,
      gender: "男", title: "熊山老猎", archetype: "gentle", archetypeLabel: "木讷",
      faction: "玉泉寨", homeDistrict: "玉泉寨", homeResident: true,
      intimacy: { threshold: 60 },
      lifeHistory: "卓玛之父，玉泉寨老牧民，当年进过熊山猎虎。木讷少言，一天说不出十句话，手上的活却从没停过。对女儿的婚事既盼又怕，盼她有个依靠，又怕她嫁出去受委屈。", fullBio: "卓玛之父，玉泉寨老牧民，当年进过熊山猎虎。木讷少言，一天说不出十句话，手上的活却从没停过。对女儿的婚事既盼又怕，盼她有个依靠，又怕她嫁出去受委屈。",
      likes: "牦牛群、晴好的天、女儿的笑", hobby: "捻牛毛绳、修毡房、蹲在寨口看远山", tradeStyle: "以物易物的老规矩，秤平斗满",
      kungfu: { school: "玉泉寨猎户路子", moves: [ { "name": "白云出岫", "effect": "出手慢悠悠如白云出岫，却总在你破绽处。" }, { "name": "四两拨千", "effect": "老牧民的巧劲，四两拨千斤。" }, { "name": "冰蚕寒掌", "effect": "掌带贡措海的寒气，冻人气血。" }, { "name": "望湖养息", "effect": "望着贡措海静坐养息。" } ] },
      stealables: { equipment: [{ "name": "狼曲旧猎叉", "quality": "白", "desc": "扎西随身的家当", "slot": "equipment" },{ "name": "氆氇藏袍", "quality": "绿", "desc": "扎西随身的家当", "slot": "equipment" }], sundries: [{ "name": "老猎户陷阱绳", "desc": "扎西随身带着的", "slot": "bag" }] },

      carry: [
        { name: "狼曲旧猎叉", category: "weapon", quality: "白" },
        { name: "氆氇藏袍", category: "armor", quality: "绿" },
        { name: "马帮路引", category: "accessory", quality: "绿" },
        { name: "老猎户陷阱绳", category: "misc", quality: "白" },
        { name: "风干牦牛肉", category: "misc", quality: "白" },
        { name: "牦牛骨髓粉", category: "misc", quality: "白" },
        { name: "熊山松茸", category: "misc", quality: "白" },
      ],
    },
    {
      name: "小牧童阿索", id: "resident_aso", levelCap: 1,
      brief: "寨口牧场放牧的小牧童，泉1 委托人",
      personality: "淘气但机灵，牦牛走丢会急哭，吹得一口好口哨",
      gender: "男", title: "泉边牧童", archetype: "eccentric", archetypeLabel: "机灵",
      faction: "玉泉寨", homeDistrict: "玉泉寨", homeResident: true,
      intimacy: { threshold: 60 },
      lifeHistory: "寨口牧场放牧的小牧童，父母早亡，靠寨里人接济长大。淘气但机灵，牦牛走丢会急哭，吹得一口好口哨。寨里大人出远门，他总追着问外面的市镇是什么模样。", fullBio: "寨口牧场放牧的小牧童，父母早亡，靠寨里人接济长大。淘气但机灵，牦牛走丢会急哭，吹得一口好口哨。寨里大人出远门，他总追着问外面的市镇是什么模样。",
      likes: "糖块、口哨、牦牛群的头牛", hobby: "吹口哨、扔石子、数天上的鹰", tradeStyle: "拿放羊换糖，一勺酥油茶也能高兴半天",
      kungfu: { school: "无门无派", moves: [{ "name": "石子飞打", "effect": "放羊练出的石子，专打膝盖脚踝" }, { "name": "满地乱滚", "effect": "小孩子家满地翻滚闪避，滑不留手难被击中" }] },
      stealables: { equipment: [{ "name": "牛毛编织抛石索", "quality": "白", "desc": "小牧童阿索随身的家当", "slot": "equipment" },{ "name": "补丁小羊皮坎肩", "quality": "白", "desc": "小牧童阿索随身的家当", "slot": "equipment" }], sundries: [{ "name": "牦牛粪饼", "desc": "小牧童阿索随身带着的", "slot": "bag" }] },

      carry: [
        { name: "牛毛编织抛石索", category: "weapon", quality: "白" },
        { name: "补丁小羊皮坎肩", category: "armor", quality: "白" },
        { name: "绿松石护身小珠", category: "accessory", quality: "白" },
        { name: "小牧童的口哨", category: "misc", quality: "白" },
        { name: "风干牦牛肉", category: "misc", quality: "白" },
        { name: "牦牛粪饼", category: "misc", quality: "白" },
        { name: "青稞酒", category: "misc", quality: "白" },
      ],
    },
    {
      name: "巴登阿妈", id: "resident_badeng", levelCap: 2,
      brief: "草药棚的主人，玉泉寨的药婆",
      personality: "手硬心软，嘴上嫌病人麻烦，手上药从来没停过",
      gender: "女", title: "药棚婆子", archetype: "gentle", archetypeLabel: "慈硬",
      faction: "玉泉寨", homeDistrict: "玉泉寨", homeResident: true,
      intimacy: { threshold: 60 },
      lifeHistory: "草药棚的主人，玉泉寨的药婆。寨里人从跌打到难产都找她，手硬心软，嘴上嫌病人麻烦，手上药从来没停过。她的药棚后头晒着四季的草根树皮，哪一味在什么时辰采，她心里一本账。", fullBio: "草药棚的主人，玉泉寨的药婆。寨里人从跌打到难产都找她，手硬心软，嘴上嫌病人麻烦，手上药从来没停过。她的药棚后头晒着四季的草根树皮，哪一味在什么时辰采，她心里一本账。",
      likes: "晒透的药材、听话的病人、干净的绷带", hobby: "捣药、翻晒药材、记药性", tradeStyle: "药钱看着给，穷人记账上，从不真去讨",
      kungfu: { school: "藏地药医", moves: [{ "name": "药杵镇穴", "effect": "药杵点穴，止痛亦能制敌" }, { "name": "烟瘴驱散", "effect": "药烟一熏，迷乱自解" }] },
      stealables: { equipment: [{ "name": "精铁尖头采药镐", "quality": "白", "desc": "巴登阿妈随身的家当", "slot": "equipment" },{ "name": "药香熏纹厚氆氇袍", "quality": "绿", "desc": "巴登阿妈随身的家当", "slot": "equipment" }], sundries: [{ "name": "巴登跌打接骨膏", "desc": "巴登阿妈随身带着的", "slot": "bag" }] },

      carry: [
        { name: "精铁尖头采药镐", category: "weapon", quality: "白" },
        { name: "药香熏纹厚氆氇袍", category: "armor", quality: "绿" },
        { name: "藏红花活血香囊", category: "accessory", quality: "绿" },
        { name: "巴登跌打接骨膏", category: "misc", quality: "绿" },
        { name: "高原红景天", category: "misc", quality: "绿" },
        { name: "熊山松茸", category: "misc", quality: "白" },
        { name: "风干牦牛肉", category: "misc", quality: "白" },
      ],
    },
    {
      name: "索朗", id: "resident_suolang", levelCap: 3,
      brief: "寨门铁作棚的铁匠，给全寨打马掌",
      personality: "闷头打铁的汉子，信锤子不信嘴皮子，打得一手好牧刀",
      gender: "男", title: "寨门铁匠", archetype: "chivalrous", archetypeLabel: "闷硬",
      faction: "玉泉寨", homeDistrict: "玉泉寨", homeResident: true,
      intimacy: { threshold: 60 },
      lifeHistory: "寨门铁作棚的铁匠，给全寨打马掌。闷头打铁的汉子，信锤子不信嘴皮子，打得一手好牧刀。铁作棚的火一年四季不熄，他说火一熄，寨子的骨头就软了。", fullBio: "寨门铁作棚的铁匠，给全寨打马掌。闷头打铁的汉子，信锤子不信嘴皮子，打得一手好牧刀。铁作棚的火一年四季不熄，他说火一熄，寨子的骨头就软了。",
      likes: "好铁、旺火、懂行的主顾", hobby: "打刀、淬刀、收好铁料", tradeStyle: "好铁好价，手艺钱一文不让",
      kungfu: { school: "铁匠把式", moves: [{ "name": "抡锤重击", "effect": "打铁的重锤抡开，挡者披靡" }, { "name": "火钳锁拿", "effect": "火钳锁拿手腕，烫且狠" }] },
      stealables: { equipment: [{ "name": "重打马掌锻铁锤", "quality": "白", "desc": "索朗随身的家当", "slot": "equipment" },{ "name": "防火厚牛皮围裙甲", "quality": "绿", "desc": "索朗随身的家当", "slot": "equipment" }], sundries: [{ "name": "青稞酒", "desc": "索朗随身带着的", "slot": "bag" }] },

      carry: [
        { name: "重打马掌锻铁锤", category: "weapon", quality: "白" },
        { name: "防火厚牛皮围裙甲", category: "armor", quality: "绿" },
        { name: "黑铁狼牙吊坠", category: "accessory", quality: "绿" },
        { name: "狼筋护腕", category: "accessory", quality: "绿" },
        { name: "风干牦牛肉", category: "misc", quality: "白" },
        { name: "青稞酒", category: "misc", quality: "白" },
        { name: "牦牛骨髓粉", category: "misc", quality: "白" },
      ],
    },
    {
      name: "卓玛", innerRoom: "扎西/卓玛家", id: "resident_zhuoma", levelCap: 2,
      brief: "扎西之女，梳单马尾",
      personality: "直爽大方却不轻易求人，对外来人先戒备后交心",
      gender: "女", title: "单马尾姑娘", archetype: "proud", archetypeLabel: "直爽",
      faction: "玉泉寨", homeDistrict: "玉泉寨", homeResident: true,
      intimacy: { threshold: 60 },
      lifeHistory: "扎西之女，梳一条单马尾，是寨里后生里最出挑的姑娘。直爽大方却不轻易求人，对外来人先戒备后交心。放牛、挤奶、打酥油样样拿得起，心里藏着一桩不敢说与阿爸听的心事。", fullBio: "扎西之女，梳一条单马尾，是寨里后生里最出挑的姑娘。直爽大方却不轻易求人，对外来人先戒备后交心。放牛、挤奶、打酥油样样拿得起，心里藏着一桩不敢说与阿爸听的心事。",
      likes: "干净的水泉、诚实的人、自家的牦牛群", hobby: "打酥油、编辫子、在泉边洗衣裳", tradeStyle: "拿酥油奶渣换东西，实在价钱",
      kungfu: { school: "无门无派", moves: [{ "name": "牧鞭抽击", "effect": "牧鞭抽得又准又狠" }, { "name": "闪身避让", "effect": "身法灵动，闪避来招守身周全" }] },
      stealables: { equipment: [{ "name": "狼曲短猎矛", "quality": "白", "desc": "卓玛随身的家当", "slot": "equipment" },{ "name": "氆氇藏袍", "quality": "绿", "desc": "卓玛随身的家当", "slot": "equipment" }], sundries: [{ "name": "牦牛奶酪", "desc": "卓玛随身带着的", "slot": "bag" }] },

      carry: [
        { name: "狼曲短猎矛", category: "weapon", quality: "白" },
        { name: "氆氇藏袍", category: "armor", quality: "绿" },
        { name: "藏银耳坠", category: "accessory", quality: "白" },
        { name: "牦牛奶酪", category: "misc", quality: "绿" },
        { name: "卓玛的狼骨糖", category: "misc", quality: "蓝" },
        { name: "青稞酒", category: "misc", quality: "白" },
        { name: "酥油茶", category: "misc", quality: "白" },
      ],
    },
    {
      name: "江半渡", id: "resident_jiang_bandu", innerRoom: "狼曲篝火灶台", levelCap: 3,
      brief: "狼曲河滩摆渡的瘦高隐士，石板上烙饼，专考人轻功",
      personality: "寡言寡欲，眼里有山水，收徒先看脚下功夫",
      gender: "男",
      title: "摆渡人",
      archetype: "gentle",
      archetypeLabel: "隐士",
      faction: "玉泉寨",
      homeDistrict: "玉泉寨",
      homeResident: true,
      intimacy: { threshold: 60 },
      lifeHistory: "没人知道他从哪儿来，只知道他在狼曲河滩摆渡多年，渡钱随缘。他在河边支了块青石板烙饼，饼烙得极薄极香，却从不卖给心浮气躁的人。有人出高价买他的饼方，他指指河水说学会踩水再来。",
      fullBio: "没人知道他从哪儿来，只知道他在狼曲河滩摆渡多年，渡钱随缘。他在河边支了块青石板烙饼，饼烙得极薄极香，却从不卖给心浮气躁的人。有人出高价买他的饼方，他指指河水说学会踩水再来。",
      likes: "河风，薄饼，安静的水声",
      hobby: "赤脚踩滩练步法，看水鸟起落",
      tradeStyle: "渡钱随缘，饼不卖心浮气躁的人",
      kungfu: {
        school: "狼曲游身步",
        moves: [
          { name: "石板飞烙", slot: "攻击", effect: "烙饼的铁铲脱手飞出，快得看不清", desc: "烙饼的铁铲脱手飞出，快得看不清" },
          { name: "薄饼卸力", slot: "防御", effect: "身子一扁如饼贴石，掌力滑开", desc: "身子一扁如饼贴石，掌力滑开" },
          { name: "踏波无痕", slot: "回气", effect: "踩着水面碎石连点数步，人已在对岸", desc: "踩着水面碎石连点数步，人已在对岸" },
          { name: "静心观水", slot: "状态", effect: "心神沉入水声，气息绵长不绝", desc: "心神沉入水声，气息绵长不绝" }
        ],
      },
      carry: [
        { name: "狼骨匕", category: "weapon", quality: "绿" },
        { name: "鱼定粗布短打", category: "armor", quality: "白" },
        { name: "旧护身符", category: "accessory", quality: "绿" },
        { name: "鱼定村野葱油", category: "misc", quality: "白" },
        { name: "贡措海盐", category: "misc", quality: "蓝" },
        { name: "青稞酒", category: "misc", quality: "白" },
        { name: "风干牦牛肉", category: "misc", quality: "白" },
      ],
      stealables: {
        equipment: [
          { name: "狼骨匕", quality: "绿", desc: "撑船烙饼两用的竹篙", slot: "equipment" }
        ],
        sundries: [
          { name: "鱼定村野葱油", category: "misc", quality: "白", slot: "bag", desc: "鱼定村野葱油——贴身收着的杂项" },
          { name: "贡措海盐", category: "misc", quality: "白", slot: "bag", desc: "贡措海盐——贴身收着的杂项" },
          { name: "青稞酒", category: "misc", quality: "白", slot: "bag", desc: "青稞酒——贴身收着的杂项" }
        ],
      },
    },
{
      name: "杭小荷", id: "resident_rv_zhe1", innerRoom: "玉泉小栈", levelCap: 1,
      brief: "小荷杭——浙菜游方学徒，西湖边小酒馆出来的丫头，龙井虾仁刚入门",
      personality: "灶上人的脾气各不相同，杭小荷最容不得别人说他手艺平庸",
      gender: "女",
      title: "浙菜游方学徒",
      archetype: "proud",
      archetypeLabel: "沉稳小",
      faction: "钱塘厨行（游方）",
      homeDistrict: "玉泉寨",
      homeResident: true,
      intimacy: { threshold: 60 },
      lifeHistory: "西湖边小酒馆出来的丫头，龙井虾仁刚入门。她自钱塘一路游方至此，小巧玲珑、鲜美滑嫩是她灶上的根。外人只当她是过客，行里人知道：能在浙菜一路排上号的，没有一个省油的灯。",
      fullBio: "西湖边小酒馆出来的丫头，龙井虾仁刚入门。她自钱塘一路游方至此，小巧玲珑、鲜美滑嫩是她灶上的根。外人只当她是过客，行里人知道：能在浙菜一路排上号的，没有一个省油的灯。",
      likes: "龙井新茶入菜的一缕清香；西湖边小酒馆出来这一路的讲究",
      hobby: "向店中老师傅偷师；西湖边小酒馆出来这一路的讲究",
      tradeStyle: "杭小荷的规矩：合口味的多添一勺，不懂装懂的免谈",
      kungfu: {
        school: "小荷杭浙菜锅铲功",
        moves: [
          { name: "小荷杭翻锅手", slot: "攻击", effect: "锅铲带着灶火直进", desc: "锅铲带着灶火直进" },
          { name: "小荷杭灶门守", slot: "防御", effect: "锅沿一横卸力", desc: "锅沿一横卸力" }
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
          { name: "二荆条辣椒", category: "misc", quality: "白", slot: "bag", desc: "二荆条辣椒——小荷杭贴身的杂项" },
          { name: "青稞酒", category: "misc", quality: "白", slot: "bag", desc: "青稞酒——小荷杭贴身的杂项" },
        ],
      },
    },
    {
      name: "郑海蛎", id: "resident_rv_min1", innerRoom: "寨场酥油茶棚", levelCap: 1,
      brief: "海蛎郑——闽菜游方学徒，泉州海边来的后生，海蛎煎摊前练的手",
      personality: "灶上人的脾气各不相同，郑海蛎最容不得别人说他手艺平庸",
      gender: "男",
      title: "闽菜游方学徒",
      archetype: "proud",
      archetypeLabel: "沉稳海",
      faction: "八闽厨行（游方）",
      homeDistrict: "玉泉寨",
      homeResident: true,
      intimacy: { threshold: 60 },
      lifeHistory: "泉州海边来的后生，海蛎煎摊前练的手。他自八闽一路游方至此，汤路最广、糟香独到是他灶上的根。外人只当他是过客，行里人知道：能在闽菜一路排上号的，没有一个省油的灯。",
      fullBio: "泉州海边来的后生，海蛎煎摊前练的手。他自八闽一路游方至此，汤路最广、糟香独到是他灶上的根。外人只当他是过客，行里人知道：能在闽菜一路排上号的，没有一个省油的灯。",
      likes: "红糟开坛时扑鼻的醇香；泉州海边来的后生这一路的讲究",
      hobby: "向店中老师傅偷师；泉州海边来的后生这一路的讲究",
      tradeStyle: "郑海蛎的规矩：合口味的多添一勺，不懂装懂的免谈",
      kungfu: {
        school: "海蛎郑闽菜锅铲功",
        moves: [
          { name: "海蛎郑翻锅手", slot: "攻击", effect: "锅铲带着灶火直进", desc: "锅铲带着灶火直进" },
          { name: "海蛎郑灶门守", slot: "防御", effect: "锅沿一横卸力", desc: "锅沿一横卸力" }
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
          { name: "二荆条辣椒", category: "misc", quality: "白", slot: "bag", desc: "二荆条辣椒——海蛎郑贴身的杂项" },
          { name: "青稞酒", category: "misc", quality: "白", slot: "bag", desc: "青稞酒——海蛎郑贴身的杂项" },
        ],
      },
    },
    // SMITHY-2 十八名匠：寨门铁作棚
    {
      "name": "阿木兰",
      "id": "resident_amulan",
      "levelCap": 3,
      "gender": "女",
      "title": "寨门铁作棚铁匠",
      "archetype": "gentle",
      "archetypeLabel": "笑眼实在",
      "faction": "寨门铁作棚",
      "homeDistrict": "玉泉寨",
      "homeResident": true,
      "innerRoom": "寨门铁作棚",
      "lifeHistory": "玉泉寨寨门铁作棚的铁匠，猎叉、套袖、短弓、药锄都会做，寨民的镰刀她从不收钱。",
      "fullBio": "玉泉寨寨门铁作棚的铁匠，猎叉、套袖、短弓、药锄都会做，寨民的镰刀她从不收钱。铺里的独门手艺是猎具与防兽护具改造、免费修补农具厨刀。",
      "likes": "梅朵、山泉水、勤快的人",
      "hobby": "帮寨民修农具",
      "tradeStyle": "寨民免费，外人按件",
      "kungfu": {
        "school": "猎叉法",
        "moves": [
          {
            "name": "猎叉突刺",
            "slot": "攻击",
            "effect": "猎叉法一路的猎叉突刺",
            "desc": "猎叉法一路的猎叉突刺"
          },
          {
            "name": "铁套袖格挡",
            "slot": "状态",
            "effect": "猎叉法一路的铁套袖格挡",
            "desc": "猎叉法一路的铁套袖格挡"
          },
          {
            "name": "短弓射击",
            "slot": "防御",
            "effect": "猎叉法一路的短弓射击",
            "desc": "猎叉法一路的短弓射击"
          },
          {
            "name": "山泉回气",
            "slot": "回气",
            "effect": "猎叉法一路的山泉回气",
            "desc": "猎叉法一路的山泉回气"
          }
        ]
      },
      "stealables": {
        "equipment": [
          {
            "name": "防狼铁套袖",
            "quality": "绿",
            "desc": "铺里自用的一件",
            "slot": "equipment"
          }
        ],
        "sundries": [
          {
            "name": "玉泉山矿铁",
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
      "brief": "寨门铁作棚的铁匠，猎具与防兽护具改造、免费修补农具厨刀",
      "personality": "笑眼弯弯，束发斜插野山花，憨厚实在，爱帮寨民免费打镰刀，敬重梅朵",
      "carry": [
        {
          "name": "猎山短叉",
          "category": "weapon",
          "quality": "绿"
        },
        {
          "name": "防狼铁套袖",
          "category": "armor",
          "quality": "绿"
        },
        {
          "name": "锦官验讫牙牌",
          "category": "accessory",
          "quality": "蓝"
        },
        {
          "name": "玉泉山矿铁",
          "category": "misc",
          "quality": "白"
        },
        {
          "name": "山泉磨石",
          "category": "misc",
          "quality": "绿"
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
