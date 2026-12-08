export default { residentGroup: {
焚风渡: [
  {
    name: "摆渡老汉多吉", id: "resident_fenfeng_duoji", levelCap: 1,
    gender: "男",
    title: "焚风牛皮渡摆渡人",
    archetype: "gentle",
    archetypeLabel: "朴讷厚道",
    faction: "噶举山人",
    homeDistrict: "焚风渡",
    homeResident: true,
    lifeHistory: "他一辈子撑牛皮筏在狼曲急流上摆渡，哪处沙洲会在雨季沉没、哪道漩涡夜里最凶，他闭着眼都数得出来。渡钱只收半块茶砖或两文，落水的人他从不问身份先捞上岸。",
    fullBio: "他一辈子撑牛皮筏在狼曲急流上摆渡，哪处沙洲会在雨季沉没、哪道漩涡夜里最凶，他闭着眼都数得出来。渡钱只收半块茶砖或两文，落水的人他从不问身份先捞上岸。渡口的人都说，只要多吉的筏子还在河上，焚风渡就还算太平。",
    likes: "平稳的水面、岸边的白幡、过河人一声谢",
    hobby: "收筏后坐在河滩上补牛皮筏的缝线",
    tradeStyle: "渡钱死规矩，半块茶砖或两文；遇上身无分文的落难人，白渡",
    kungfu: {
      school: "摆渡木棓",
      moves: [
        { name: "撑篙点水", desc: "木棓猛点，借力扫向对手下盘" },
        { name: "急流晃筏", desc: "摇晃脚下令敌站立不稳" },
        { name: "牛皮护肩", desc: "以护肩硬受来招" },
        { name: "河风歇气", desc: "迎着河风歇口气，回复体力" },
      ],
    },
    stealables: {
      equipment: [
        { name: "防瘴紫苏囊", quality: "绿", desc: "摆渡时挂在船头的紫苏囊，江雾大时闻着醒神", slot: "equipment" },
        { name: "脚夫护肩", quality: "白", desc: "撑篙时垫肩的旧护肩", slot: "equipment" },
      ],
      sundries: [
        { name: "白牦牛酥油块", desc: "过河人抵渡钱留下的酥油块", slot: "bag" },
        { name: "止血散", desc: "捞人上岸时备着的止血散", slot: "bag" },
      ],
    },
    intimacy: { threshold: 60 },
    brief: "焚风牛皮渡摆渡人，熟知狼曲急流与沙洲",
    personality: "黝黑精瘦，撑着牛皮筏在干热河谷摆渡四十年，只收半块茶砖或两文渡钱。",
    carry: [
      { name: "乡勇木棓", category: "weapon", quality: "白" },
      { name: "脚夫护肩", category: "armor", quality: "白" },
      { name: "白幡口传信物", category: "accessory", quality: "绿" },
      { name: "白牦牛酥油块", category: "misc", quality: "白" },
      { name: "止血散", category: "misc", quality: "白" },
      { name: "酥油茶", category: "misc", quality: "白" },
      { name: "青稞饼", category: "misc", quality: "白" },
    ],
  },
  {
    name: "牧场头人仁青", id: "resident_renqing", levelCap: 2,
    gender: "男",
    title: "白牦牛官牧场头人",
    archetype: "chivalrous",
    archetypeLabel: "憨直护群",
    faction: "噶举山人",
    homeDistrict: "焚风渡",
    homeResident: true,
    lifeHistory: "他掌管白门寺产的千头纯白牦牛，力气大得能单手扳倒发狂的公牛。牧群是白门酥油灯料的来源，他把每一头牛都当自家人护着。",
    fullBio: "他掌管白门寺产的千头纯白牦牛，力气大得能单手扳倒发狂的公牛。牧群是白门酥油灯料的来源，他把每一头牛都当自家人护着。有盗牛贼趁夜摸进牧场，第二天被他捆成一串送到白门山阶下。",
    likes: "雪白的牦牛、满桶的酥油、草场上的晴天",
    hobby: "给每头小牦牛起名字，挨个记在牧场木牌上",
    tradeStyle: "酥油与牛肉按白门定价卖，从不抬价；想买纯白牦牛，得先告诉他拿去做什么",
    kungfu: {
      school: "康巴牧刀",
      moves: [
        { name: "厚背劈砍", desc: "厚背重刀当头劈下" },
        { name: "牛群冲阵", desc: "吆喝声惊得敌人手足无措" },
        { name: "暖氅裹身", desc: "白牦牛毛暖氅一裹挡开来招" },
        { name: "风干肉回力", desc: "嚼几口风干牦牛肉，回复体力" },
      ],
    },
    stealables: {
      equipment: [
        { name: "马帮路引", quality: "绿", desc: "赶牧群过关卡用的路引", slot: "equipment" },
        { name: "白牦牛毛暖氅", quality: "绿", desc: "用自家牦牛毛织的暖氅", slot: "equipment" },
      ],
      sundries: [
        { name: "狼曲沙金袋", desc: "替白门收的牧场租金沙", slot: "bag" },
        { name: "风干牦牛肉", desc: "他随身嚼的干肉", slot: "bag" },
      ],
    },
    intimacy: { threshold: 60 },
    brief: "白牦牛官牧场头人，掌管白门寺产牧群",
    personality: "憨厚爽直、力气奇大，最护着渡口千头纯白牦牛，也替白门筹措酥油灯料。",
    carry: [
      { name: "康巴厚背重刀", category: "weapon", quality: "绿" },
      { name: "白牦牛毛暖氅", category: "armor", quality: "绿" },
      { name: "马帮路引", category: "accessory", quality: "绿" },
      { name: "白牦牛酥油块", category: "misc", quality: "白" },
      { name: "风干牦牛肉", category: "misc", quality: "白" },
      { name: "焚风辟寒丹", category: "misc", quality: "蓝" },
      { name: "狼曲沙金袋", category: "misc", quality: "蓝" },
    ],
  },
  {
    name: "盘道人·白衣赤列", id: "resident_chilie", levelCap: 3,
    gender: "男",
    title: "百幡白石山门守门长老",
    archetype: "proud",
    archetypeLabel: "凛然盘问",
    faction: "噶举山人",
    homeDistrict: "焚风渡",
    homeResident: true,
    lifeHistory: "他执掌白门山阶的口传入门盘问，不管来者名头多大，都要先答清师承与来处。他认定口传之法只能入可信之耳，宁可错拒十人也不放过一个来路不明的。",
    fullBio: "他执掌白门山阶的口传入门盘问，不管来者名头多大，都要先答清师承与来处。他认定口传之法只能入可信之耳，宁可错拒十人也不放过一个来路不明的。山门前的白幡在风里猎猎作响，他站在幡下，一问一答之间就能看出来人有几分真心。",
    likes: "答得清楚的来客、白石山阶的整洁、风中不倒的白幡",
    hobby: "每日清晨清点山门的百面白幡，破了的亲手缝补",
    tradeStyle: "山门不做买卖；通过盘问的客人，他会赠一枚白幡信物为凭",
    kungfu: {
      school: "白门守山火焰刀",
      moves: [
        { name: "铜刀斩幡", desc: "火焰铜刀横斩，带起一道热风" },
        { name: "盘问慑心", desc: "一句厉声盘问，令敌心神动摇" },
        { name: "白袍卸劲", desc: "白袍一抖卸去来招" },
        { name: "辟寒调息", desc: "握紧辟寒火珠调息，回复内力" },
      ],
    },
    stealables: {
      equipment: [
        { name: "辟寒火珠", quality: "蓝", desc: "守山门时握在掌心御寒的火珠", slot: "equipment" },
        { name: "守塔僧的念珠", quality: "绿", desc: "盘道时一颗颗捻过的念珠", slot: "equipment" },
      ],
      sundries: [
        { name: "雪莲清毒丸", desc: "山门备着的清毒丸", slot: "bag" },
        { name: "焚风辟寒丹", desc: "守夜时服的辟寒丹", slot: "bag" },
      ],
    },
    intimacy: { threshold: 60 },
    brief: "百幡白石山门守门长老，执掌口传入门盘问",
    personality: "神色凛然、白袍如雪，不管来者名头多大，进了白门山阶先要盘问师承来处。",
    carry: [
      { name: "火焰铜刀", category: "weapon", quality: "蓝" },
      { name: "噶举单层白布衣", category: "armor", quality: "蓝" },
      { name: "白幡口传信物", category: "accessory", quality: "绿" },
      { name: "辟寒火珠", category: "accessory", quality: "蓝" },
      { name: "焚风辟寒丹", category: "misc", quality: "蓝" },
      { name: "白牦牛酥油块", category: "misc", quality: "白" },
      { name: "雪莲清毒丸", category: "misc", quality: "蓝" },
    ],
  },
  {
    name: "拜火二迦叶·灿莲", id: "resident_canlian", levelCap: 3,
    gender: "女",
    title: "拜火二迦叶·十六白柱敞院主持",
    archetype: "opportunist",
    archetypeLabel: "热烈急躁",
    faction: "噶举山人",
    homeDistrict: "焚风渡",
    homeResident: true,
    lifeHistory: "她主持十六白柱敞院，督导弟子吐纳拙火，性子急得像炉膛里的火。门下弟子谁畏寒缩手，她一巴掌下去便是热浪扑面。",
    fullBio: "她主持十六白柱敞院，督导弟子吐纳拙火，性子急得像炉膛里的火。门下弟子谁畏寒缩手，她一巴掌下去便是热浪扑面。她嘴上凶，弟子病了却是第一个守在床边熬药的；敞院里的弟子又怕她又服她。",
    likes: "吐纳得法的弟子、炉火正旺的清晨、雪山当归丸",
    hobby: "天未亮就绕着十六根白柱巡院，挨个检查弟子的呼吸",
    tradeStyle: "院里的丹药换给外客只收工本，但要先在敞院里站满一炷香不发抖",
    kungfu: {
      school: "二迦叶拙火掌",
      moves: [
        { name: "热浪掌", desc: "一掌拍出热浪扑面" },
        { name: "火气逼人", desc: "拙火外放，令敌燥热难当" },
        { name: "白柱回旋", desc: "绕柱回身避开来招" },
        { name: "当归补气", desc: "服一丸雪山当归丸，回复气血" },
      ],
    },
    stealables: {
      equipment: [
        { name: "辟寒火珠", quality: "蓝", desc: "督院时随身带的火珠", slot: "equipment" },
        { name: "噶举单层白布衣", quality: "蓝", desc: "拙火练成后只穿单层的白布衣", slot: "equipment" },
      ],
      sundries: [
        { name: "雪山当归丸", desc: "给畏寒弟子补身的丸药", slot: "bag" },
        { name: "藏红花活血丸", desc: "弟子练功受伤时分发的药丸", slot: "bag" },
      ],
    },
    intimacy: { threshold: 60 },
    brief: "十六白柱敞院主持弟子吐纳拙火的二迦叶",
    personality: "热情如火、性子急躁，最看不惯门下弟子畏寒偷懒，一巴掌下去便是热浪扑面。",
    carry: [
      { name: "三迦叶赤铜戒刀", category: "weapon", quality: "紫" },
      { name: "噶举单层白布衣", category: "armor", quality: "蓝" },
      { name: "辟寒火珠", category: "accessory", quality: "蓝" },
      { name: "焚风辟寒丹", category: "misc", quality: "蓝" },
      { name: "藏红花活血丸", category: "misc", quality: "绿" },
      { name: "白牦牛酥油块", category: "misc", quality: "白" },
      { name: "雪山当归丸", category: "misc", quality: "蓝" },
    ],
  },
  {
    name: "拜火大迦叶·燃灯", id: "resident_randeng", levelCap: 4,
    gender: "男",
    title: "三迦叶拜火武馆掌教",
    archetype: "proud",
    archetypeLabel: "声若洪钟",
    faction: "噶举山人",
    homeDistrict: "焚风渡",
    homeResident: true,
    lifeHistory: "他是三迦叶拜火武馆的掌教，眉梢一道灼痕是早年练大轮火焰刀时留下的。他常坐在青铜火盆旁，以无形刀气劈断风中白幡，弟子们看得目瞪口呆。",
    fullBio: "他是三迦叶拜火武馆的掌教，眉梢一道灼痕是早年练大轮火焰刀时留下的。他常坐在青铜火盆旁，以无形刀气劈断风中白幡，弟子们看得目瞪口呆。他说话声若洪钟，一声令下整座武馆都要跟着震一震。",
    likes: "青铜火盆里的旺火、断成两截的白幡、能接他三刀的人",
    hobby: "坐在火盆旁闭目运气，一坐就是半天",
    tradeStyle: "武馆的东西只赠门人；外客想换，先接他三刀",
    kungfu: {
      school: "三迦叶大轮火焰刀",
      moves: [
        { name: "大轮火焰刀", desc: "虚空一掌劈出无形热浪，三尺之外空气焦灼如刀锋裂甲。" },
        { name: "铜炉护体气", desc: "拙火内劲透体而出，兵刃砍来如撞烧红青铜。" },
        { name: "青铜鼓风劲", desc: "丹田真火骤然暴涨，下一式火焰刀气势翻倍。" },
        { name: "踏雪蒸衣", desc: "吸纳河谷焚风入脉，瞬息吐尽疲劳。" },
      ],
    },
    stealables: {
      equipment: [
        { name: "辟寒火珠", quality: "蓝", desc: "掌教常年握着的火珠", slot: "equipment" },
        { name: "噶举单层白布衣", quality: "蓝", desc: "他练功时穿的白布衣", slot: "equipment" },
      ],
      sundries: [
        { name: "七十味珍珠丸", desc: "武馆珍藏的丸药", slot: "bag" },
        { name: "狼曲沙金袋", desc: "武馆收的供养金沙", slot: "bag" },
      ],
    },
    intimacy: { threshold: 60 },
    brief: "三迦叶拜火武馆掌教，精擅大轮火焰刀",
    personality: "眉梢带灼痕，说话声若洪钟，常坐青铜火盆旁以无形刀气劈断风中白幡。",
    carry: [
      { name: "三迦叶赤铜戒刀", category: "weapon", quality: "紫" },
      { name: "火焰铜刀", category: "weapon", quality: "蓝" },
      { name: "噶举单层白布衣", category: "armor", quality: "蓝" },
      { name: "辟寒火珠", category: "accessory", quality: "蓝" },
      { name: "焚风辟寒丹", category: "misc", quality: "蓝" },
      { name: "七十味珍珠丸", category: "misc", quality: "紫" },
      { name: "狼曲沙金袋", category: "misc", quality: "蓝" },
    ],
  },
  {
    name: "拜火三迦叶·明空", id: "resident_mingkong", levelCap: 3,
    gender: "男",
    title: "拜火三迦叶·口传密授石室守室长老",
    archetype: "eccentric",
    archetypeLabel: "闭目寡言",
    faction: "噶举山人",
    homeDistrict: "焚风渡",
    homeResident: true,
    lifeHistory: "他守着口传密授石室，平生未曾留下半张纸质秘籍，所有绝学都是隔着青铜炉耳授。只听来人的呼吸，他就能分辨对方拙火练到了几成。",
    fullBio: "他守着口传密授石室，平生未曾留下半张纸质秘籍，所有绝学都是隔着青铜炉耳授。只听来人的呼吸，他就能分辨对方拙火练到了几成。他极少开口，一开口便是一句口诀；弟子们说，能让他多说三句话的人，必是可造之材。",
    likes: "石室的安静、匀长的呼吸声、炉中不灭的余火",
    hobby: "闭目坐在炉边，听石室外弟子们的呼吸",
    tradeStyle: "口诀不卖，只传给呼吸匀长的人",
    kungfu: {
      school: "口传拙火诀",
      moves: [
        { name: "隔炉耳授", desc: "一句口诀入耳，令敌心神动摇" },
        { name: "炉火铜刀", desc: "火焰铜刀隔炉斜斩" },
        { name: "闭目听息", desc: "闭目辨息，预判来招" },
        { name: "拙火回息", desc: "默运拙火，回复内力" },
      ],
    },
    stealables: {
      equipment: [
        { name: "燕羊胎石", quality: "绿", desc: "拜火坛前供过的胎石，摸着还有余温", slot: "equipment" },
        { name: "辟寒火珠", quality: "蓝", desc: "石室里放在炉边的火珠", slot: "equipment" },
      ],
      sundries: [
        { name: "天麻提气散", desc: "久坐耳授后提神用的药散", slot: "bag" },
        { name: "白牦牛酥油块", desc: "添进炉灯的酥油", slot: "bag" },
      ],
    },
    intimacy: { threshold: 60 },
    brief: "口传密授石室守室长老，隔炉耳授绝学",
    personality: "闭目寡言，只听呼吸就能分辨来人拙火火候，平生未曾留过半张纸质秘籍。",
    carry: [
      { name: "火焰铜刀", category: "weapon", quality: "蓝" },
      { name: "噶举单层白布衣", category: "armor", quality: "蓝" },
      { name: "白幡口传信物", category: "accessory", quality: "绿" },
      { name: "辟寒火珠", category: "accessory", quality: "蓝" },
      { name: "焚风辟寒丹", category: "misc", quality: "蓝" },
      { name: "白牦牛酥油块", category: "misc", quality: "白" },
      { name: "天麻提气散", category: "misc", quality: "绿" },
    ],
  },
  {
    name: "寻访使·楚臣", id: "resident_chuchen", levelCap: 2,
    gender: "男",
    title: "四大八小盘道廊执事·寻访使",
    archetype: "chivalrous",
    archetypeLabel: "见多识广",
    faction: "噶举山人",
    homeDistrict: "焚风渡",
    homeResident: true,
    lifeHistory: "他踏遍全康雪谷寻访各支派，司掌十二支派会盟信物，专门核对各路转世信物与门派换物名册。哪一支派丢了信物、谁家的名册对不上，他一眼便知。",
    fullBio: "他踏遍全康雪谷寻访各支派，司掌十二支派会盟信物，专门核对各路转世信物与门派换物名册。哪一支派丢了信物、谁家的名册对不上，他一眼便知。他走过的路比谁都多，讲起雪谷各寺的旧事来能讲一整夜。",
    likes: "对得上的会盟名册、远方寺院的消息、一壶热酥油茶",
    hobby: "在盘道廊里把各支派的信物一件件擦拭登记",
    tradeStyle: "信物不卖，只核对与转交；换物名册上的交易，他按会盟规矩公平裁断",
    kungfu: {
      school: "寻访使刀法",
      moves: [
        { name: "铜刀拦路", desc: "火焰铜刀横拦去路" },
        { name: "名册质问", desc: "翻出名册逐条质问，令敌心虚失措" },
        { name: "暖氅挡风", desc: "白牦牛毛暖氅一挡卸去来招" },
        { name: "酥油回力", desc: "抹一层酥油膏，回复体力" },
      ],
    },
    stealables: {
      equipment: [
        { name: "绣纹荷包", quality: "绿", desc: "寻访路上装盘缠的荷包，针脚是渡口人缝的", slot: "equipment" },
        { name: "白牦牛毛暖氅", quality: "绿", desc: "踏雪寻访时穿的暖氅", slot: "equipment" },
      ],
      sundries: [
        { name: "狼曲沙金袋", desc: "会盟收取的盟金", slot: "bag" },
        { name: "高原酥油膏", desc: "赶路时抹在脸上防风裂的酥油膏", slot: "bag" },
      ],
    },
    intimacy: { threshold: 60 },
    brief: "四大八小盘道廊执事，司掌十二支派会盟信物",
    personality: "足迹踏遍全康雪谷，见识广博，专门核对各路转世信物与门派换物名册。",
    carry: [
      { name: "火焰铜刀", category: "weapon", quality: "蓝" },
      { name: "白牦牛毛暖氅", category: "armor", quality: "绿" },
      { name: "白幡口传信物", category: "accessory", quality: "绿" },
      { name: "狼曲沙金袋", category: "misc", quality: "蓝" },
      { name: "白牦牛酥油块", category: "misc", quality: "白" },
      { name: "酥油茶", category: "misc", quality: "白" },
      { name: "高原酥油膏", category: "misc", quality: "白" },
    ],
  },
  {
    name: "转世法王·白衣少年", id: "resident_baiyishaonian", levelCap: 5,
    gender: "男",
    title: "指月断崖台噶举转世掌门",
    archetype: "devoted",
    archetypeLabel: "清冷超然",
    faction: "噶举山人",
    homeDistrict: "焚风渡",
    homeResident: true,
    lifeHistory: "他是噶举白门的转世掌门，常身着单衣立于断崖冷月之下，唱苍凉道歌。指月大手印已被他练至化境，白门上下对他敬若神明。",
    fullBio: "他是噶举白门的转世掌门，常身着单衣立于断崖冷月之下，唱苍凉道歌。指月大手印已被他练至化境，白门上下对他敬若神明。他不爱说话，只爱唱歌；断崖上的风有多冷，他的道歌就有多远。",
    likes: "断崖上的冷月、苍凉的道歌、白门的晨钟",
    hobby: "深夜在指月断崖上独自唱道歌",
    tradeStyle: "不做交易；能听懂他道歌的人，他会以一枚白幡信物相赠",
    kungfu: {
      school: "指月大手印",
      moves: [
        { name: "指月大手印", desc: "看似轻飘飘指向冷月的一指，落下时却封死天地所有退路。" },
        { name: "白幡御空卸", desc: "单层白布衣随风鼓荡，来招劲力尽被滑翔卸空。" },
        { name: "断崖道歌吟", desc: "托腮唱出一句苍凉道歌，乱人心神而自身灵台清明。" },
        { name: "冷月拙火息", desc: "临崖静立呼吸，冰火相济自复元气。" },
      ],
    },
    stealables: {
      equipment: [
        { name: "羊脂玉平安扣", quality: "绿", desc: "寻访使替他系上的平安扣，他从不解下", slot: "equipment" },
        { name: "辟寒火珠", quality: "蓝", desc: "他立于断崖时握着的火珠", slot: "equipment" },
      ],
      sundries: [
        { name: "七十味珍珠丸", desc: "白门为掌门备的丸药", slot: "bag" },
        { name: "焚风辟寒丹", desc: "断崖上守夜时服的辟寒丹", slot: "bag" },
      ],
    },
    intimacy: { threshold: 60 },
    brief: "指月断崖台上的十七岁噶举转世掌门",
    personality: "身着单衣立于断崖冷月之下，爱唱苍凉道歌，年纪虽轻却已将指月大手印练至化境。",
    carry: [
      { name: "三迦叶赤铜戒刀", category: "weapon", quality: "紫" },
      { name: "噶举单层白布衣", category: "armor", quality: "蓝" },
      { name: "辟寒火珠", category: "accessory", quality: "蓝" },
      { name: "白幡口传信物", category: "accessory", quality: "绿" },
      { name: "焚风辟寒丹", category: "misc", quality: "蓝" },
      { name: "七十味珍珠丸", category: "misc", quality: "紫" },
      { name: "白牦牛酥油块", category: "misc", quality: "白" },
    ],
  },
  {
    name: "仁杰洛布", id: "resident_renjieluobu", gender: "男", levelCap: 3, innerRoom: "渡口淘金集",
    title: "焚风渡沙金帮少帮主",
    archetype: "chivalrous",
    archetypeLabel: "豪爽狠决",
    faction: "沙金帮",
    homeDistrict: "焚风渡",
    homeResident: true,
    lifeHistory: "他掌管河谷黑市情报与买路金沙，起风时只要瞥一眼市集哪家的布幌先动，便知是哪路刀客进了渡口。他对落难好汉肯随手散金救急，对坏了规矩的过江龙则毫不留情。",
    likes: "守规矩的过路客、满袋的赤金沙、渡口集市的风",
    hobby: "蹲在淘金集的高处看风向和布幌",
    tradeStyle: "买路金沙按规矩收，消息按分量论价；对落难人分文不取",
    kungfu: {
      school: "沙金帮刀法",
      moves: [
        { name: "铜刀快斩", desc: "火焰铜刀快斩，一刀封喉" },
        { name: "金沙迷眼", desc: "扬出一把金沙，令敌双目刺痛" },
        { name: "鹿皮袋挡", desc: "甩出鹿皮袋挡下来招" },
        { name: "辟寒丹回气", desc: "服一颗辟寒丹，回复内力" },
      ],
    },
    stealables: {
      equipment: [
        { name: "马帮路引", quality: "绿", desc: "沙金帮发给过路马帮的路引", slot: "equipment" },
        { name: "白牦牛毛暖氅", quality: "绿", desc: "河谷夜风大时披的暖氅", slot: "equipment" },
      ],
      sundries: [
        { name: "狼曲沙金袋", desc: "他腰间那只装满赤金沙的鹿皮袋", slot: "bag" },
        { name: "焚风辟寒丹", desc: "渡口夜里御寒用的丹药", slot: "bag" },
      ],
    },
    intimacy: { threshold: 60 },
    brief: "焚风渡「沙金帮」少帮主，掌管河谷黑市情报与买路金沙",
    personality: "起风时只要瞥一眼市集哪家的布幌先动，便知是哪路刀客进了渡口。腰间常年挂着只装满赤金沙的鹿皮袋，对落难好汉肯随手散金救急，对坏了渡口规矩的过江龙则抽刀不留活口。",
    fullBio: "狼曲干热河谷淘金客与水手结义而成的「沙金帮」少帮主。看似在渡口市集拎着竹篓替摊贩传话，实则整个焚风渡的黑市暗盘、沙金折银与雇佣兵悬赏都归他一人调度。他与半山噶举白门互有默契，白门不问俗务的脏活累活，多半由他手下的沙金帮弟兄在河滩上替白门料理干净。",
    carry: [
      { name: "火焰铜刀", category: "weapon", quality: "蓝" },
      { name: "白牦牛毛暖氅", category: "armor", quality: "绿" },
      { name: "白幡口传信物", category: "accessory", quality: "绿" },
      { name: "马帮路引", category: "accessory", quality: "绿" },
      { name: "狼曲沙金袋", category: "misc", quality: "蓝" },
      { name: "焚风辟寒丹", category: "misc", quality: "蓝" },
      { name: "白牦牛酥油块", category: "misc", quality: "白" },
    ],
  },
  {
    name: "玉珍桑果", id: "resident_yuzhensangguo", gender: "女", faction: "噶举山人", levelCap: 3, innerRoom: "冰泉蒸衣池",
    title: "噶举白门俗家大师姐",
    archetype: "gentle",
    archetypeLabel: "护短爽利",
    homeDistrict: "焚风渡",
    homeResident: true,
    lifeHistory: "她是噶举白门的俗家大师姐，三息之内能以拙火真气蒸干冰甲。她在白石柱间披挂单衣时总留出一条迎风通道，方便师弟妹随时披衣出阵。",
    likes: "冰泉蒸衣池的热气、赤岩上的骨哨声、争气的师弟妹",
    hobby: "在冰泉蒸衣池边教师弟妹蒸干冰甲",
    tradeStyle: "白门的东西照价给，若是为了师弟妹来求药，她自掏腰包",
    kungfu: {
      school: "白门拙火掌",
      moves: [
        { name: "蒸衣热浪", desc: "拙火一掌，热浪逼人后退" },
        { name: "冰甲化雾", desc: "蒸起白雾，令敌目不能视" },
        { name: "迎风通道", desc: "侧身让开来招" },
        { name: "冰泉回息", desc: "浸手冰泉调息，回复内力" },
      ],
    },
    stealables: {
      equipment: [
        { name: "辟寒火珠", quality: "蓝", desc: "大师姐随身的火珠", slot: "equipment" },
        { name: "双鱼佩兰香囊", quality: "绿", desc: "莲座下修行时佩着的兰香囊", slot: "equipment" },
      ],
      sundries: [
        { name: "焚风辟寒丹", desc: "给初练拙火的师弟妹备的丹药", slot: "bag" },
        { name: "白牦牛酥油块", desc: "蒸衣池边备的酥油", slot: "bag" },
      ],
    },
    intimacy: { threshold: 60 },
    brief: "噶举白门俗家大师姐，三息之内能以拙火真气蒸干冰甲",
    personality: "在白石柱间披挂单衣时总留出一条迎风通道，方便同门师弟妹随时披衣出阵。收功后爱跃上谷中最烫的赤岩吹响骨哨，谁敢质疑白门女弟子的拙火火候，她一掌热浪便教对方连退三步。",
    fullBio: "噶举山人拜火二迦叶·灿莲座下首徒，白门年轻一辈功力最醇厚的俗家大师姐。常年镇守冰泉蒸衣池，替下山历练归来、身中雪山寒毒的同门逼毒疗伤。她将《三迦叶拙火功》练得炉火纯青，浸过刺骨寒泉的湿布僧衣拿在她手中，只需催动内息轻轻一抖，顷刻便化作白雾蒸干，连刀剑劈上去都会被暗劲震偏。",
    carry: [
      { name: "三迦叶赤铜戒刀", category: "weapon", quality: "紫" },
      { name: "噶举单层白布衣", category: "armor", quality: "蓝" },
      { name: "辟寒火珠", category: "accessory", quality: "蓝" },
      { name: "白幡口传信物", category: "accessory", quality: "绿" },
      { name: "焚风辟寒丹", category: "misc", quality: "蓝" },
      { name: "白牦牛酥油块", category: "misc", quality: "白" },
      { name: "酥油茶", category: "misc", quality: "白" },
    ],
  },
    {
      name: "阿卜杜", id: "resident_a_bu_du", innerRoom: "烈火铜锅肆", levelCap: 3,
      brief: "丝路商队馕王，拳劲刚猛，自带异域奇香货源",
      personality: "豪爽直率，汉语夹生却热情，谈起西域香料眼睛放光",
      gender: "男",
      title: "胡厨",
      archetype: "chivalrous",
      archetypeLabel: "粗犷",
      faction: "西域客（噶举山人）",
      homeDistrict: "焚风渡",
      homeResident: true,
      intimacy: { threshold: 60 },
      lifeHistory: "他随商队从西域一路东来，在焚风渡落脚支起馕坑。烤出的馕外脆里韧，夹着说不名的异域香气，渡口南北的客商都要带几个上路。他说中原的名茶和剑器是好东西，愿意拿西域秘料来换，价钱好商量。",
      fullBio: "他随商队从西域一路东来，在焚风渡落脚支起馕坑。烤出的馕外脆里韧，夹着说不名的异域香气，渡口南北的客商都要带几个上路。他说中原的名茶和剑器是好东西，愿意拿西域秘料来换，价钱好商量。",
      likes: "馕坑头一炉的热气，异域香料的辛香",
      hobby: "擦拭祖传的小银刀，眺望西边",
      tradeStyle: "以货易货最欢喜，中原名茶剑器都能谈",
      kungfu: {
        school: "西域刚拳",
        moves: [
          { name: "烈拳破阵", slot: "攻击", effect: "刚拳直进，劲道如火", desc: "刚拳直进，劲道如火" },
          { name: "馕坑铁壁", slot: "防御", effect: "铁板一横封住门户", desc: "铁板一横封住门户" },
          { name: "风沙迷步", slot: "回气", effect: "久走大漠练出的步法，错身即过", desc: "久走大漠练出的步法，错身即过" },
          { name: "狂沙怒意", slot: "状态", effect: "低吼一声，拳势更沉", desc: "低吼一声，拳势更沉" }
        ],
      },
      carry: [
        { name: "狼骨匕", category: "weapon", quality: "绿" },
        { name: "鱼定粗布短打", category: "armor", quality: "白" },
        { name: "虎乳牙", category: "accessory", quality: "蓝" },
        { name: "大草甸孜然", category: "misc", quality: "白" },
        { name: "二荆条辣椒", category: "misc", quality: "白" },
        { name: "青稞酒", category: "misc", quality: "白" },
        { name: "风干牦牛肉", category: "misc", quality: "白" },
      ],
      stealables: {
        equipment: [
          { name: "狼骨匕", quality: "绿", desc: "祖传的小银刀", slot: "equipment" }
        ],
        sundries: [
          { name: "大草甸孜然", category: "misc", quality: "白", slot: "bag", desc: "大草甸孜然——贴身收着的杂项" },
          { name: "二荆条辣椒", category: "misc", quality: "白", slot: "bag", desc: "二荆条辣椒——贴身收着的杂项" },
          { name: "青稞酒", category: "misc", quality: "白", slot: "bag", desc: "青稞酒——贴身收着的杂项" }
        ],
      },
    },
{
      name: "陈煲仔", id: "resident_rv_yue2", innerRoom: "皮筏客栈", levelCap: 2,
      brief: "煲仔陈——粤菜游方上手，佛山来的煲仔饭专户，锅巴金黄不焦",
      personality: "灶上人的脾气各不相同，陈煲仔最容不得别人说他手艺平庸",
      gender: "男",
      title: "粤菜游方上手",
      archetype: "proud",
      archetypeLabel: "挑剔煲",
      faction: "岭南厨行（游方）",
      homeDistrict: "焚风渡",
      homeResident: true,
      intimacy: { threshold: 60 },
      lifeHistory: "佛山来的煲仔饭专户，锅巴金黄不焦。他自岭南一路游方至此，清而不淡、鲜而不俗是他灶上的根。外人只当他是过客，行里人知道：能在粤菜一路排上号的，没有一个省油的灯。",
      fullBio: "佛山来的煲仔饭专户，锅巴金黄不焦。他自岭南一路游方至此，清而不淡、鲜而不俗是他灶上的根。外人只当他是过客，行里人知道：能在粤菜一路排上号的，没有一个省油的灯。",
      likes: "老火汤舀起时那一层清亮；佛山来的煲仔饭专这一路的讲究",
      hobby: "琢磨外地食材的本地替代；佛山来的煲仔饭专这一路的讲究",
      tradeStyle: "陈煲仔的规矩：合口味的多添一勺，不懂装懂的免谈",
      kungfu: {
        school: "煲仔陈粤菜锅铲功",
        moves: [
          { name: "煲仔陈翻锅手", slot: "攻击", effect: "锅铲带着灶火直进", desc: "锅铲带着灶火直进" },
          { name: "煲仔陈灶门守", slot: "防御", effect: "锅沿一横卸力", desc: "锅沿一横卸力" },
          { name: "煲仔陈烟障", slot: "状态", effect: "灶上蒸汽迷眼", desc: "灶上蒸汽迷眼" },
          { name: "煲仔陈歇火", slot: "回气", effect: "退灶调息", desc: "退灶调息" }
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
          { name: "二荆条辣椒", category: "misc", quality: "白", slot: "bag", desc: "二荆条辣椒——煲仔陈贴身的杂项" },
          { name: "青稞酒", category: "misc", quality: "白", slot: "bag", desc: "青稞酒——煲仔陈贴身的杂项" },
        ],
      },
    },
    {
      name: "梅雪菜", id: "resident_rv_zhe2", innerRoom: "烈火铜锅肆", levelCap: 2,
      brief: "雪菜梅——浙菜游方上手，宁波雪菜大汤黄鱼的老把式",
      personality: "灶上人的脾气各不相同，梅雪菜最容不得别人说他手艺平庸",
      gender: "男",
      title: "浙菜游方上手",
      archetype: "proud",
      archetypeLabel: "挑剔雪",
      faction: "钱塘厨行（游方）",
      homeDistrict: "焚风渡",
      homeResident: true,
      intimacy: { threshold: 60 },
      lifeHistory: "宁波雪菜大汤黄鱼的老把式。他自钱塘一路游方至此，小巧玲珑、鲜美滑嫩是他灶上的根。外人只当他是过客，行里人知道：能在浙菜一路排上号的，没有一个省油的灯。",
      fullBio: "宁波雪菜大汤黄鱼的老把式。他自钱塘一路游方至此，小巧玲珑、鲜美滑嫩是他灶上的根。外人只当他是过客，行里人知道：能在浙菜一路排上号的，没有一个省油的灯。",
      likes: "龙井新茶入菜的一缕清香；宁波雪菜大汤黄鱼这一路的讲究",
      hobby: "琢磨外地食材的本地替代；宁波雪菜大汤黄鱼这一路的讲究",
      tradeStyle: "梅雪菜的规矩：合口味的多添一勺，不懂装懂的免谈",
      kungfu: {
        school: "雪菜梅浙菜锅铲功",
        moves: [
          { name: "雪菜梅翻锅手", slot: "攻击", effect: "锅铲带着灶火直进", desc: "锅铲带着灶火直进" },
          { name: "雪菜梅灶门守", slot: "防御", effect: "锅沿一横卸力", desc: "锅沿一横卸力" },
          { name: "雪菜梅烟障", slot: "状态", effect: "灶上蒸汽迷眼", desc: "灶上蒸汽迷眼" },
          { name: "雪菜梅歇火", slot: "回气", effect: "退灶调息", desc: "退灶调息" }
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
          { name: "二荆条辣椒", category: "misc", quality: "白", slot: "bag", desc: "二荆条辣椒——雪菜梅贴身的杂项" },
          { name: "青稞酒", category: "misc", quality: "白", slot: "bag", desc: "青稞酒——雪菜梅贴身的杂项" },
        ],
      },
    },
    {
      name: "聂剁椒", id: "resident_rv_xh1", innerRoom: "皮筏客栈", levelCap: 1,
      brief: "剁椒聂——湘徽菜游方学徒，湘西山里出来的辣妹子，剁椒坛子不离身",
      personality: "灶上人的脾气各不相同，聂剁椒最容不得别人说他手艺平庸",
      gender: "女",
      title: "湘徽菜游方学徒",
      archetype: "proud",
      archetypeLabel: "沉稳剁",
      faction: "湘徽厨行（游方）",
      homeDistrict: "焚风渡",
      homeResident: true,
      intimacy: { threshold: 60 },
      lifeHistory: "湘西山里出来的辣妹子，剁椒坛子不离身。她自湘徽一路游方至此，腊肉火腿、重油重色是她灶上的根。外人只当她是过客，行里人知道：能在湘徽菜一路排上号的，没有一个省油的灯。",
      fullBio: "湘西山里出来的辣妹子，剁椒坛子不离身。她自湘徽一路游方至此，腊肉火腿、重油重色是她灶上的根。外人只当她是过客，行里人知道：能在湘徽菜一路排上号的，没有一个省油的灯。",
      likes: "腊肉切片时透出的琥珀纹；湘西山里出来的辣这一路的讲究",
      hobby: "向店中老师傅偷师；湘西山里出来的辣这一路的讲究",
      tradeStyle: "聂剁椒的规矩：合口味的多添一勺，不懂装懂的免谈",
      kungfu: {
        school: "剁椒聂湘徽菜锅铲功",
        moves: [
          { name: "剁椒聂翻锅手", slot: "攻击", effect: "锅铲带着灶火直进", desc: "锅铲带着灶火直进" },
          { name: "剁椒聂灶门守", slot: "防御", effect: "锅沿一横卸力", desc: "锅沿一横卸力" },
          { name: "剁椒聂烟障", slot: "状态", effect: "灶上蒸汽迷眼", desc: "灶上蒸汽迷眼" },
          { name: "剁椒聂歇火", slot: "回气", effect: "退灶调息", desc: "退灶调息" }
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
          { name: "二荆条辣椒", category: "misc", quality: "白", slot: "bag", desc: "二荆条辣椒——剁椒聂贴身的杂项" },
          { name: "青稞酒", category: "misc", quality: "白", slot: "bag", desc: "青稞酒——剁椒聂贴身的杂项" },
        ],
      },
    },
    // SMITHY-2 十八名匠：热风黑炉坊
    {
      "name": "沙蝎·艾力克",
      "id": "resident_shaxie_ailike",
      "levelCap": 4,
      "gender": "男",
      "title": "热风黑炉坊怪匠",
      "archetype": "opportunist",
      "archetypeLabel": "贪财守密",
      "faction": "热风黑炉坊",
      "homeDistrict": "焚风渡",
      "homeResident": true,
      "innerRoom": "热风黑炉坊",
      "lifeHistory": "在焚风渡暗巷开黑炉坊，打西域弯刀与锯齿匕，也接抹去兵刃印记的私活，问来路一概不答。",
      "fullBio": "在焚风渡暗巷开黑炉坊，打西域弯刀与锯齿匕，也接抹去兵刃印记的私活，问来路一概不答。铺里的独门手艺是抹去兵刃门派印记、黑市私改暗刃。",
      "likes": "现银、西域炽沙、不多嘴的客人",
      "hobby": "擦拭弯刀",
      "tradeStyle": "只收现银，私活另议",
      "kungfu": {
        "school": "沙蝎弯刀",
        "moves": [
          {
            "name": "弯刀回旋",
            "slot": "攻击",
            "effect": "沙蝎弯刀一路的弯刀回旋",
            "desc": "沙蝎弯刀一路的弯刀回旋"
          },
          {
            "name": "锯齿撕扯",
            "slot": "状态",
            "effect": "沙蝎弯刀一路的锯齿撕扯",
            "desc": "沙蝎弯刀一路的锯齿撕扯"
          },
          {
            "name": "锁甲硬抗",
            "slot": "防御",
            "effect": "沙蝎弯刀一路的锁甲硬抗",
            "desc": "沙蝎弯刀一路的锁甲硬抗"
          },
          {
            "name": "烈酒回气",
            "slot": "回气",
            "effect": "沙蝎弯刀一路的烈酒回气",
            "desc": "沙蝎弯刀一路的烈酒回气"
          }
        ]
      },
      "stealables": {
        "equipment": [
          {
            "name": "锯齿毒匕",
            "quality": "紫",
            "desc": "铺里自用的一件",
            "slot": "equipment"
          }
        ],
        "sundries": [
          {
            "name": "焚风炽沙",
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
      "brief": "热风黑炉坊的铁匠，抹去兵刃门派印记、黑市私改暗刃",
      "personality": "西域怪匠，蒙面只露一双金瞳，贪财守密，只认现银，不与胡厨阿卜杜同流",
      "carry": [
        {
          "name": "西域弯刀",
          "category": "weapon",
          "quality": "绿"
        },
        {
          "name": "锁子轻甲",
          "category": "armor",
          "quality": "紫"
        },
        {
          "name": "锦官验讫牙牌",
          "category": "accessory",
          "quality": "蓝"
        },
        {
          "name": "焚风炽沙",
          "category": "misc",
          "quality": "蓝"
        },
        {
          "name": "黑市消印酸",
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
],
} };
