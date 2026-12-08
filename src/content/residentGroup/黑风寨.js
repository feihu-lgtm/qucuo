export default { residentGroup: {
黑风寨: [
    {
      name: "巴桑", id: "resident_basang", levelCap: 4,
      brief: "黑风寨首领，脸上有道旧疤",
      personality: "沉稳克制，寨规立得严，对手下心软，对土司府旧账耿耿于怀",
      gender: "男", title: "疤面寨主", archetype: "chivalrous", archetypeLabel: "沉稳",
      faction: "黑风寨", homeDistrict: "黑风寨", homeResident: true,
      intimacy: { threshold: 60 },
      lifeHistory: "黑风寨首领，脸上有道旧疤，是当年替人挡下横祸留下的。沉稳克制，寨规立得严，对手下心软。当年被土司府逼得落草，旧账一直记在心里，却从不在弟兄们面前失了分寸。",
      likes: "守规矩的人、清汤面、操练场上出汗的弟兄", hobby: "巡寨、磨刀、夜里独自看谷口的灯火", tradeStyle: "寨里的东西不外卖，救急可以商量",
      kungfu: { school: "黑风寨刀路", moves: [ { "name": "亢龙有悔", "effect": "寨主一掌轰出，刚极而后收，威势惊人。" }, { "name": "盘根错节", "effect": "扎根不退的守势，越缠越紧。" }, { "name": "擒龙控鹤", "effect": "大擒拿手一把锁住对手劲道。" }, { "name": "踞寨养锐", "effect": "盘踞歇力，养精蓄锐。" } ] },
      stealables: { equipment: [{ "name": "黑风断刃", "quality": "绿", "desc": "巴桑随身的家当", "slot": "equipment" },{ "name": "红缨枪", "quality": "绿", "desc": "巴桑随身的家当", "slot": "equipment" }], sundries: [{ "name": "黑风寨土烧", "desc": "巴桑随身带着的", "slot": "bag" }] },

      carry: [
        { name: "黑风断刃", category: "weapon", quality: "绿" },
        { name: "红缨枪", category: "weapon", quality: "绿" },
        { name: "黑风寨分发刀", category: "weapon", quality: "蓝" },
        { name: "马帮硬皮褂", category: "armor", quality: "绿" },
        { name: "黑风令", category: "accessory", quality: "白" },
        { name: "黑风寨土烧", category: "misc", quality: "绿" },
        { name: "风干牦牛肉", category: "misc", quality: "白" },
        { name: "熊山续骨膏", category: "misc", quality: "绿" },
      ],
      fullBio: `出身与旧账（总纲第五章·黑风寨）：巴桑原本是玉泉寨一户普通牧民家的
次子。那年家里的牦牛被土司府差役牵走抵税，父亲当场气病，不足半载离世。
巴桑没有走告官、也没有忍气吞声，他上了山，纠集了七八个跟他一样被逼到
绝境的人。第一次下山"借"回来的东西，只够全寨人吃三个月的糌粑。这笔
十年前戍边税逼死父亲的旧账，是他与土司府（尤其是管家）不共戴天的
根子。

其人（本轮完整设计）：三十出头，脸上有一道被土司府巡捕营砍的旧疤——
十年前上山那晚留下的。说话不多，做决定很快，从不虐杀。他有一条不成文
的寨规："不抢救命的口粮，不伤妇孺，不碰玉泉寨的人"（黑风寨从不打劫
自己的老乡）。真正的目标是土司府的税粮车队、锦官城的官家货运，以及
个别民愤极大的富商；玉泉寨、鱼定村这些普通百姓的商队，反而是黑风寨
"顺手"护送的对象——不收护送费，只是路过顺路，但商队主人心知肚明是
黑风寨罩着才平安过路。这是"义匪式"经营，不是典型山贼。

寨众与家人：黑风寨如今约四十余人，三分之一是当年一起上山的老人，
其余是陆续投奔来的（还不上税的、被管家手下打断腿赶出村的、也有个别
图财的江湖亡命徒——巴桑不喜欢这类人，赶不走，只能压着他们别做太过）。
内部有核心决策层（五六个老兄弟）、眼线、"刀口"（约二十名青壮），
还有跟着上山的老弱妇孺负责后勤。他有个妹妹卓央，没跟他上山，留在
玉泉寨嫁了人；巴桑每年托手下悄悄送东西，从不现身，卓央知道是谁送的，
从不声张也从不拒收。

对外关系：不共戴天于土司府，克制守护玉泉寨，与锦官城／都事保持
"雷声大雨点小"的默契。`,
    },
    {
      name: "卓央", id: "resident_zhuoyang", levelCap: 1,
      brief: "巴桑之妹，嫁在寨子边缘",
      personality: "话不多，惦记着哥哥，怕给他惹麻烦，收东西时手会抖",
      gender: "女", title: "寨主胞妹", archetype: "gentle", archetypeLabel: "怯软",
      faction: "黑风寨", homeDistrict: "黑风寨", homeResident: true,
      intimacy: { threshold: 60 },
      lifeHistory: "巴桑之妹，嫁在寨子边缘。话不多，一心惦记着哥哥，怕给他惹麻烦。收东西时手会抖，寨里人都知道她胆子小，也都护着她。", fullBio: "巴桑之妹，嫁在寨子边缘。话不多，一心惦记着哥哥，怕给他惹麻烦。收东西时手会抖，寨里人都知道她胆子小，也都护着她。",
      likes: "安稳日子、哥哥的平安、针线活", hobby: "缝补、腌菜、看寨口的云", tradeStyle: "针线上的活换些零碎，从不计较",
      kungfu: { school: "无门无派", moves: [{ "name": "慌乱挥挡", "effect": "急了胡乱挥挡，不成章法" }, { "name": "惊呼求援", "effect": "一声惊呼，寨里汉子闻声便至" }] },
      stealables: { equipment: [{ "name": "鱼定猎刀", "quality": "白", "desc": "卓央随身的家当", "slot": "equipment" },{ "name": "百褶皮围", "quality": "白", "desc": "卓央随身的家当", "slot": "equipment" }], sundries: [{ "name": "牦牛骨髓粉", "desc": "卓央随身带着的", "slot": "bag" }] },

      carry: [
        { name: "鱼定猎刀", category: "weapon", quality: "白" },
        { name: "百褶皮围", category: "armor", quality: "白" },
        { name: "村社护佑结", category: "accessory", quality: "白" },
        { name: "格桑花籽", category: "misc", quality: "白" },
        { name: "牦牛骨髓粉", category: "misc", quality: "白" },
        { name: "青稞饼", category: "misc", quality: "白" },
        { name: "老阿雅婶的止咳散", category: "misc", quality: "绿" },
      ],
    },
    {
      name: "彭措", id: "resident_pengcuo", levelCap: 3,
      brief: "寨里刀口的头目，演武坪的场子归他管",
      personality: "膀大腰圆，嗓门大心眼直，对练点到为止，最恨下黑手",
      gender: "男", title: "演武头目", archetype: "chivalrous", archetypeLabel: "粗豪",
      faction: "黑风寨", homeDistrict: "黑风寨", homeResident: true,
      intimacy: { threshold: 60 },
      lifeHistory: "寨里刀口的头目，演武坪的场子归他管。膀大腰圆，嗓门大心眼直，对练点到为止，最恨下黑手。寨里后生跟他练刀，挨的骂多，学的真东西也多。",
      likes: "痛快练刀、大碗喝茶、守规矩的后生", hobby: "磨刀、教后生、演武坪上压场子", tradeStyle: "教刀不收钱，一坛好茶就行",
      kungfu: { school: "黑风寨刀路", moves: [{ "name": "大开大阖", "effect": "刀势大开大阖，扎实无华" }, { "name": "演武点练", "effect": "习惯性的点到为止，收放自如" }] },
      stealables: { equipment: [{ "name": "厚背大砍刀", "quality": "蓝", "desc": "彭措随身的家当", "slot": "equipment" },{ "name": "黑风短矛", "quality": "绿", "desc": "彭措随身的家当", "slot": "equipment" }], sundries: [{ "name": "黑风寨金疮药", "desc": "彭措随身带着的", "slot": "bag" }] },

      carry: [
        { name: "厚背大砍刀", category: "weapon", quality: "蓝" },
        { name: "黑风短矛", category: "weapon", quality: "绿" },
        { name: "马帮硬皮褂", category: "armor", quality: "绿" },
        { name: "结绳护腕串", category: "accessory", quality: "绿" },
        { name: "黑风寨金疮药", category: "misc", quality: "绿" },
        { name: "苞谷酒", category: "misc", quality: "白" },
        { name: "风干牦牛肉", category: "misc", quality: "白" },
      ],
      fullBio: `彭措原是鹰曲马帮的趟子手，走镖时被管家私兵的暗算废了一条腿，
镖局不敢得罪土司府把他辞了。他拖着伤腿上黑风寨投奔巴桑，寨里人轮流
背他上的山。腿好后成了刀口里最稳的一个——对练从不下黑手，也不许
别人下。演武坪的场子归他管，新人入伙第一课都是他教的：「刀先收着，
规矩先记住。」`,
    },
    {
      name: "老阿雅婶", id: "resident_ayishen", levelCap: 1,
      brief: "寨里的伙房掌勺兼土郎中",
      personality: "嘴碎心软，见不得人挨饿带伤，念叨寨规比巴桑还勤",
      gender: "女", title: "伙房郎中", archetype: "gentle", archetypeLabel: "碎念",
      faction: "黑风寨", homeDistrict: "黑风寨", homeResident: true,
      intimacy: { threshold: 60 },
      lifeHistory: "寨里的伙房掌勺兼土郎中。嘴碎心软，见不得人挨饿带伤，念叨寨规比巴桑还勤。谁在外面打听寨里的事，她总能从送菜的、送水的嘴里先听到动静。",
      likes: "吃饱的娃娃、干净的灶台、寨里的太平", hobby: "念叨人、熬汤、打听外头的事", tradeStyle: "饭菜按人头分，穷的不收钱",
      kungfu: { school: "无门无派", moves: [{ "name": "滚汤泼洒", "effect": "一勺滚汤泼出去，谁敢近身" }, { "name": "大勺横扫", "effect": "掌勺的臂力不是白练的" }] },
      stealables: { equipment: [{ "name": "鱼定猎刀", "quality": "白", "desc": "老阿雅婶随身的家当", "slot": "equipment" },{ "name": "百褶皮围", "quality": "白", "desc": "老阿雅婶随身的家当", "slot": "equipment" }], sundries: [{ "name": "黑风寨金疮药", "desc": "老阿雅婶随身带着的", "slot": "bag" }] },

      carry: [
        { name: "鱼定猎刀", category: "weapon", quality: "白" },
        { name: "百褶皮围", category: "armor", quality: "白" },
        { name: "结绳护腕串", category: "accessory", quality: "绿" },
        { name: "黑风寨金疮药", category: "misc", quality: "绿" },
        { name: "黑风寨草药包", category: "misc", quality: "绿" },
        { name: "老阿雅婶的止咳散", category: "misc", quality: "绿" },
        { name: "青稞饼", category: "misc", quality: "白" },
      ],
      fullBio: `老阿雅婶的男人当年就是被牵去抵税的牦牛的主人之一，人没
回来。她上寨那年五十一，全寨人管她叫阿雅婶。大灶归她掌勺，金疮药、
止咳散都是她用熊山贝母和雪山枇杷叶碾的。寨规「不抢救命口粮」头一条
就是她提议刻上去的——她说饿死过人的村子，不该再造一个。`,
    },
    {
      name: "嘎则", id: "resident_gaze",
      brief: "养着一只白虎的少女",
      personality: "天真直接，跟雪团寸步不离，对外人先戒备后依赖",
      levelCap: 3,
      gender: "女", title: "养虎少女", archetype: "eccentric", archetypeLabel: "天真",
      faction: "黑风寨", homeDistrict: "黑风寨", homeResident: true,
      intimacy: { threshold: 60 },
      lifeHistory: "养着一只白虎的少女，性子像山里的风一样天真直接。跟雪团寸步不离，对外人先戒备后依赖。寨里人对她又敬又怕，只有她拿老虎当大猫养。", fullBio: "养着一只白虎的少女，性子像山里的风一样天真直接。跟雪团寸步不离，对外人先戒备后依赖。寨里人对她又敬又怕，只有她拿老虎当大猫养。",
      likes: "雪团、山里的花、给她带新玩意儿的人", hobby: "跟雪团玩、采花、数老虎的胡子", tradeStyle: "不懂买卖，拿山里捡的东西换好玩的",
      kungfu: { school: "无门无派", moves: [ { "name": "旋风扫叶", "effect": "带一身野劲横扫，招式稚拙却狠。" }, { "name": "抱残守缺", "effect": "护着雪团往后缩，谁近前谁挨爪。" }, { "name": "虎爪绝户", "effect": "雪团一声低吼扑抓，扰人心神。" }, { "name": "抱豹小憩", "effect": "搂着雪团喂几口肉干，自己顺势喘匀。" } ] },
      stealables: { equipment: [{ "name": "大草甸套索", "quality": "白", "desc": "嘎则随身的家当", "slot": "equipment" },{ "name": "格桑花染布衣", "quality": "绿", "desc": "嘎则随身的家当", "slot": "equipment" }], sundries: [{ "name": "虎糖草", "desc": "嘎则随身带着的", "slot": "bag" }] },

      carry: [
        { name: "大草甸套索", category: "weapon", quality: "白" },
        { name: "格桑花染布衣", category: "armor", quality: "绿" },
        { name: "格桑铃", category: "accessory", quality: "蓝" },
        { name: "虎乳牙", category: "accessory", quality: "蓝" },
        { name: "桂花糖", category: "misc", quality: "白" },
        { name: "格桑花籽", category: "misc", quality: "白" },
        { name: "虎糖草", category: "misc", quality: "绿" },
        { name: "狼曲冷水鱼", category: "misc", quality: "白" },
      ],
    },
    // 合稿·黑风寨「三、人物」原创角色补驻场。
    {
      name: "贡布", innerRoom: "打铁坡与药棚", id: "resident_gongbu", levelCap: 3,
      brief: "黑风寨二当家兼铁匠，原鱼定村老佃户",
      personality: "厚道直爽，嘴硬心软，护着寨里老弱；最恨彭老四那伙不守寨规的亡命徒",
      gender: "男", title: "厚道二当家", archetype: "chivalrous", archetypeLabel: "厚道",
      faction: "黑风寨铁匠坡", homeDistrict: "黑风寨", homeResident: true,
      intimacy: { threshold: 60 },
      lifeHistory: "黑风寨二当家兼铁匠，原是鱼定村老佃户，被租子逼得上了山。厚道直爽，嘴硬心软，护着寨里老弱；最恨彭老四那伙不守寨规的亡命徒。寨里的家伙什多半出自他的炉子。", fullBio: "黑风寨二当家兼铁匠，原是鱼定村老佃户，被租子逼得上了山。厚道直爽，嘴硬心软，护着寨里老弱；最恨彭老四那伙不守寨规的亡命徒。寨里的家伙什多半出自他的炉子。",
      likes: "旺火、好铁、守寨规的人", hobby: "打铁、修补农具、照看寨里的老人", tradeStyle: "铁活换粮，价钱公道",
      kungfu: { school: "铁匠把式", moves: [{ "name": "铁锤开碑", "effect": "抡锤如开碑，力大势沉" }, { "name": "炉前护挡", "effect": "护着身前一片，滴水不漏" }] },
      stealables: { equipment: [{ "name": "百炼锻铁锤", "quality": "蓝", "desc": "贡布随身的家当", "slot": "equipment" },{ "name": "焦边熟牛皮围裙", "quality": "绿", "desc": "贡布随身的家当", "slot": "equipment" }], sundries: [{ "name": "黑风寨土烧", "desc": "贡布随身带着的", "slot": "bag" }] },

      carry: [
        { name: "百炼锻铁锤", category: "weapon", quality: "蓝" },
        { name: "焦边熟牛皮围裙", category: "armor", quality: "绿" },
        { name: "旧铜算盘珠手串", category: "accessory", quality: "白" },
        { name: "黑风寨土烧", category: "misc", quality: "绿" },
        { name: "风干牦牛肉", category: "misc", quality: "白" },
        { name: "熊山续骨膏", category: "misc", quality: "绿" },
        { name: "牦牛粪饼", category: "misc", quality: "白" },
      ],
    },
    {
      name: "旺堆", innerRoom: "寨后岩洞", id: "resident_wangdui", levelCap: 2,
      brief: "黑风寨眼线头目兼暗库管事，马帮出身",
      personality: "嘴碎精明，滑不留手，看似贪财怕死，实则死忠于救过他命的巴桑",
      gender: "男", title: "滑头耳目", archetype: "opportunist", archetypeLabel: "精明",
      faction: "黑风寨眼线耳目", homeDistrict: "黑风寨", homeResident: true,
      intimacy: { threshold: 60 },
      lifeHistory: "黑风寨眼线头目兼暗库管事，马帮出身。嘴碎精明，滑不留手，看似贪财怕死，实则死忠于救过他命的巴桑。寨外三教九流的消息，没有比他耳朵更灵的。", fullBio: "黑风寨眼线头目兼暗库管事，马帮出身。嘴碎精明，滑不留手，看似贪财怕死，实则死忠于救过他命的巴桑。寨外三教九流的消息，没有比他耳朵更灵的。",
      likes: "灵通的消息、稳妥的退路、巴桑的赏识", hobby: "打听各路风声、清点暗库、跟人套话", tradeStyle: "消息有价，看人开价",
      kungfu: { school: "马帮把式", moves: [{ "name": "袖中短刺", "effect": "袖中藏刺，出手阴快" }, { "name": "滑身脱战", "effect": "滑不留手，闪避脱战说没就没" }] },
      stealables: { equipment: [{ "name": "马帮短弯匕", "quality": "绿", "desc": "旺堆随身的家当", "slot": "equipment" },{ "name": "双层暗袋羊皮袄", "quality": "绿", "desc": "旺堆随身的家当", "slot": "equipment" }], sundries: [{ "name": "黑风寨土烧", "desc": "旺堆随身带着的", "slot": "bag" }] },

      carry: [
        { name: "马帮短弯匕", category: "weapon", quality: "绿" },
        { name: "双层暗袋羊皮袄", category: "armor", quality: "绿" },
        { name: "三城脚夫铜腰牌", category: "accessory", quality: "蓝" },
        { name: "黑风寨土烧", category: "misc", quality: "绿" },
        { name: "青稞饼", category: "misc", quality: "白" },
        { name: "黑风寨草药包", category: "misc", quality: "绿" },
        { name: "酥油茶", category: "misc", quality: "白" },
      ],
    },
    {
      name: "彭老四", innerRoom: "寨内公共区", id: "resident_penglaosi", levelCap: 3,
      brief: "黑风寨亡命徒头目，外号铁爪鹞，主战逐利",
      personality: "贪婪暴躁，阴狠现实，视巴桑的寨规为妇人之仁，一心抢一票大的远走高飞",
      gender: "男", title: "铁爪鹞子", archetype: "opportunist", archetypeLabel: "阴狠",
      faction: "黑风寨亡命徒一伙", homeDistrict: "黑风寨", homeResident: true,
      intimacy: { threshold: 60 },
      lifeHistory: "黑风寨亡命徒头目，外号铁爪鹞，主战逐利。贪婪暴躁，阴狠现实，视巴桑的寨规为妇人之仁，一心抢一票大的远走高飞。寨里不服管的多半聚在他的窝棚后头。", fullBio: "黑风寨亡命徒头目，外号铁爪鹞，主战逐利。贪婪暴躁，阴狠现实，视巴桑的寨规为妇人之仁，一心抢一票大的远走高飞。寨里不服管的多半聚在他的窝棚后头。",
      likes: "横财、狠角色、大路货硬通货", hobby: "磨爪子、盘算下一票、跟同伙吹牛", tradeStyle: "见钱眼开，杀价心黑",
      kungfu: { school: "绿林路子", moves: [{ "name": "铁爪掏心", "effect": "五指成爪直取要害，阴狠毒辣" }, { "name": "鹞子翻身", "effect": "翻身扑击，快而刁钻" }] },
      stealables: { equipment: [{ "name": "血锈铁链钩", "quality": "蓝", "desc": "彭老四随身的家当", "slot": "equipment" },{ "name": "暗嵌铁片黑布衫", "quality": "绿", "desc": "彭老四随身的家当", "slot": "equipment" }], sundries: [{ "name": "黑风寨土烧", "desc": "彭老四随身带着的", "slot": "bag" }] },

      carry: [
        { name: "血锈铁链钩", category: "weapon", quality: "蓝" },
        { name: "暗嵌铁片黑布衫", category: "armor", quality: "绿" },
        { name: "沉甸甸的碎银荷包", category: "accessory", quality: "绿" },
        { name: "黑风寨土烧", category: "misc", quality: "绿" },
        { name: "风干牦牛肉", category: "misc", quality: "白" },
        { name: "狼曲冷水鱼", category: "misc", quality: "白" },
        { name: "黑风寨草药包", category: "misc", quality: "绿" },
      ],
    },
    {
      name: "鲁大碗", id: "resident_lu_dawan", innerRoom: "伙房", levelCap: 3,
      brief: "寨里伙房大头领，腌菜坛子比人还高，讲绿林规矩",
      personality: "粗中有细，面凶心热，认准的兄弟掏心窝子",
      gender: "男",
      title: "伙房头领",
      archetype: "chivalrous",
      archetypeLabel: "粗豪",
      faction: "黑风寨",
      homeDistrict: "黑风寨",
      homeResident: true,
      intimacy: { threshold: 60 },
      lifeHistory: "他原本是山下饭铺的墩子手，世道乱了就上了山。寨里几百号人的嚼谷都归他管，一坛老酸汤养了多年，酸得正派。他说绿林有绿林的规矩：抢来的钱粮分三份，伙房这份谁也别想克扣。",
      fullBio: "他原本是山下饭铺的墩子手，世道乱了就上了山。寨里几百号人的嚼谷都归他管，一坛老酸汤养了多年，酸得正派。他说绿林有绿林的规矩：抢来的钱粮分三份，伙房这份谁也别想克扣。",
      likes: "新开的腌菜坛子第一口酸，拼酒赢了的风光",
      hobby: "抱着坛子晒太阳，听寨里兄弟吹牛",
      tradeStyle: "山寨伙房不做买卖，讲义气什么都好说",
      kungfu: {
        school: "黑风拳路",
        moves: [
          { name: "大碗压顶", slot: "攻击", effect: "海碗大的拳头兜头砸下，酸汤都震得晃", desc: "海碗大的拳头兜头砸下，酸汤都震得晃" },
          { name: "坛影横封", slot: "防御", effect: "腌菜坛往身前一杵，刀砍上去只配崩口", desc: "腌菜坛往身前一杵，刀砍上去只配崩口" },
          { name: "伙房滑步", slot: "回气", effect: "常年提桶端锅，下盘又稳又活", desc: "常年提桶端锅，下盘又稳又活" },
          { name: "酸劲上头", slot: "状态", effect: "灌一口老酸汤，精神陡长", desc: "灌一口老酸汤，精神陡长" }
        ],
      },
      carry: [
        { name: "市集杀猪刀", category: "weapon", quality: "白" },
        { name: "鱼定粗布短打", category: "armor", quality: "白" },
        { name: "旧护身符", category: "accessory", quality: "绿" },
        { name: "黑风寨苞谷醋", category: "misc", quality: "白" },
        { name: "二荆条辣椒", category: "misc", quality: "白" },
        { name: "风干牦牛肉", category: "misc", quality: "白" },
        { name: "青稞酒", category: "misc", quality: "白" },
      ],
      stealables: {
        equipment: [
          { name: "市集杀猪刀", quality: "绿", desc: "伙房斩骨剁肉的大刀", slot: "equipment" }
        ],
        sundries: [
          { name: "黑风寨苞谷醋", category: "misc", quality: "白", slot: "bag", desc: "黑风寨苞谷醋——贴身收着的杂项" },
          { name: "二荆条辣椒", category: "misc", quality: "白", slot: "bag", desc: "二荆条辣椒——贴身收着的杂项" },
          { name: "风干牦牛肉", category: "misc", quality: "白", slot: "bag", desc: "风干牦牛肉——贴身收着的杂项" }
        ],
      },
    },
    // SMITHY-2 十八名匠：打铁坡铁作坊
    {
      "name": "黑风老匠·嘎玛",
      "id": "resident_heifeng_gama",
      "levelCap": 3,
      "gender": "男",
      "title": "打铁坡铁作坊铁匠",
      "archetype": "chivalrous",
      "archetypeLabel": "重义好酒",
      "faction": "打铁坡铁作坊",
      "homeDistrict": "黑风寨",
      "homeResident": true,
      "innerRoom": "打铁坡铁作坊",
      "lifeHistory": "在黑风寨打铁坡打了半辈子铁，鬼头刀、红缨枪、带刺护肩样样拿手，也能把断刃重新接上。",
      "fullBio": "在黑风寨打铁坡打了半辈子铁，鬼头刀、红缨枪、带刺护肩样样拿手，也能把断刃重新接上。铺里的独门手艺是断刃重接、加重改造。",
      "likes": "烈酒、讲义气的兄弟",
      "hobby": "喝酒划拳",
      "tradeStyle": "寨里兄弟白打，外人收酒钱",
      "kungfu": {
        "school": "黑风刀法",
        "moves": [
          {
            "name": "鬼头刀劈",
            "slot": "攻击",
            "effect": "黑风刀法一路的鬼头刀劈",
            "desc": "黑风刀法一路的鬼头刀劈"
          },
          {
            "name": "红缨枪挑",
            "slot": "状态",
            "effect": "黑风刀法一路的红缨枪挑",
            "desc": "黑风刀法一路的红缨枪挑"
          },
          {
            "name": "刺护肩撞",
            "slot": "防御",
            "effect": "黑风刀法一路的刺护肩撞",
            "desc": "黑风刀法一路的刺护肩撞"
          },
          {
            "name": "烈酒回气",
            "slot": "回气",
            "effect": "黑风刀法一路的烈酒回气",
            "desc": "黑风刀法一路的烈酒回气"
          }
        ]
      },
      "stealables": {
        "equipment": [
          {
            "name": "红缨铁枪",
            "quality": "绿",
            "desc": "铺里自用的一件",
            "slot": "equipment"
          }
        ],
        "sundries": [
          {
            "name": "黑风粗钢",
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
      "brief": "打铁坡铁作坊的铁匠，断刃重接、加重改造",
      "personality": "粗犷的义匪铁匠，重义好酒，打铁的手艺和喝酒的量一样大",
      "carry": [
        {
          "name": "厚背鬼头刀",
          "category": "weapon",
          "quality": "蓝"
        },
        {
          "name": "带刺铁护肩",
          "category": "armor",
          "quality": "蓝"
        },
        {
          "name": "锦官验讫牙牌",
          "category": "accessory",
          "quality": "蓝"
        },
        {
          "name": "黑风粗钢",
          "category": "misc",
          "quality": "绿"
        },
        {
          "name": "土烧淬火酒",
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
