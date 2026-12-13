export default { quest: {
  xueshan_1_shuangjie_wenmen: {
    id: "xueshan_1_shuangjie_wenmen",
    type: "QT_TALK",
    title: "霜阶问门",
    giver: "陆寒枝",
    giverId: "resident_luhanzhi",
    localOnly: true,
    requiresFactionRep: { 雪山派: 0 },
    description: "初上雪山牌坊，大师兄陆寒枝横剑拦在「尘事止此」碑下：外客若非求学切磋，即刻下山。正僵持间，司库沈既白匆匆来报——从鱼定村雇脚夫送上山的半车盐巴草药，在白塔山道被土司府巡捕卡住了。",
    stages: [
      {
        id: "meet",
        giver: null,
        requireLocation: { district: "雪山派", inner: "山门" },
        playerHint: "登雪山牌坊，听听陆寒枝要拦你到几时。",
        description: "陆寒枝的钝锋剑没出鞘，人先挡在石阶正中：「雪山门规，尘事止此。」话音未落，沈既白一身风雪气跑上来：粮车被土司府巡捕扣在白塔山道下，林间还有狼影。",
        completionFlag: "quest_xs1_meet",
        onReach: { favorability: { "沈既白": 10 } },
      },
      {
        id: "escort",
        giver: null,
        requireLocation: { district: "后山平台" },
        playerHint: "去白塔山道下的后山平台接应雪山的粮车。",
        description: "两名土司府差役拦着鱼定村脚夫的骡车，张口就是新立的「雪岭过境税」。林子里还有恶狼在嗅着麻袋打转。",
        completionFlag: ["quest_xs1_pay", "quest_xs1_fight"],
        choices: [
          { flag: "quest_xs1_pay", label: "守戒绕道·垫银了税", resolve: "none", requiresMoney: 30, narration: "你想起陆寒枝「别惹事」的嘱咐，掏出三十两碎银按他们的规矩「完税」，差役掂着银子放行。脚夫老汉抹着汗直念叨：使不得，回山一定让沈司库把钱补给你。" },
          { flag: "quest_xs1_fight", label: "硬护脚夫·动手赶差", resolve: "combat", combatNpc: { name: "鱼定土司府差役", levelCap: 1, passerArt: "passer-manor-patrol" }, preBattle: "山路积雪未化，几名鱼定土司府差役正挥鞭驱赶脚夫、强扣粮袋。你大步跨前拦在驴车前，按刃冷眼直视这群嚣张差役。", aftermath: "差役们被打得抱头鼠窜，鞭子断在雪地里。脚夫们千恩万谢地扶起粮袋，雪山派弟子见状上前抱拳，对你路见不平的胆色颇为赞许。" },
        ],
        onReach: {
          items: [{ name: "雪山粮车盐草包", category: "misc", quality: "白", desc: "脚夫骡车上卸下的盐巴草药包，沈既白等着入库的那批。" }],
          byFlag: {
            quest_xs1_pay: { money: -30, flags: ["xueshan_q1_kept_rule"], favorability: { "陆寒枝": 15, "沈既白": -5 }, factionRep: { 雪山派: 20 } },
            quest_xs1_fight: { flags: ["xueshan_q1_helped_villager"], favorability: { "沈既白": 15, "陆寒枝": -5 }, factionRep: { 雪山派: 15, 鱼定村: 10, 鱼定土司府: -5 } },
          },
        },
      },
      {
        id: "report",
        giver: null,
        requireLocation: { district: "雪山派", inner: "雪山练功堂" },
        playerHint: "跟粮车回雪山练功堂复命。",
        description: "粮车进了练功堂，陆寒枝听完来龙去脉，抱剑沉默半晌：「……尘事止此碑没拦你，是山门欠你一个人情。」沈既白已经把热姜茶端了过来。",
        completionFlag: "quest_xs1_report",
        // 复命须货在手：盐草包没随粮车带上山，练功堂里无账可销。
        requiresItems: ["雪山粮车盐草包"],
        onReach: {
          consumeItems: ["雪山粮车盐草包"],
          money: 80,
          items: [{ name: "雪山姜枣干粮", fromCatalog: true }, { name: "雪山姜枣干粮", fromCatalog: true }],
        },
      },
    ],
    rewardText: "陆寒枝允许你在练功堂练剑，沈既白的商坊对你开了柜。雪山派的门，算是敲开了半扇。",
  },
  xueshan_2_hanji_tang: {
    id: "xueshan_2_hanji_tang",
    type: "QT_TALK",
    title: "寒疾一碗汤",
    giver: "呼延雪",
    giverId: "resident_huyanxue",
    localOnly: true,
    requiresQuestCompleted: "xueshan_1_shuangjie_wenmen",
    requiresFactionRep: { 雪山派: 15 },
    description: "呼延雪在内堂外拦下你，声音压得很低：师母的寒疾又重了，往常煎药要配的寒泉雪莲用完了。她求你悄悄跑一趟山洞深处采几株回来——别让大师兄知道是师母的病又犯了。",
    stages: [
      {
        id: "gather",
        giver: null,
        requireLocation: { district: "山洞" },
        playerHint: "去山洞深处采寒泉雪莲。",
        description: "山洞深处滴水成冰，寒泉边上几株雪莲开得正静。你采了三株揣进怀里，回程路上总觉得身后有白影跟着——像是只老白猿远远送了你一段。",
        completionFlag: "quest_xs2_gather",
        onReach: { items: [{ name: "寒泉雪莲", fromCatalog: true }] },
      },
      {
        id: "deliver",
        giver: null,
        requireLocation: { district: "雪山派", inner: "呼延雪居所" },
        playerHint: "把雪莲送去呼延雪居所。",
        description: "呼延雪接过雪莲时指尖都在抖，转身就去小灶上煎药。药香漫出来时她忽然说：「温泉那位姐姐……她或许知道师母的病怎么治。你要去见她吗？我替你引路。」",
        completionFlag: "quest_xs2_wenquan",
        // 送药须莲在手：寒泉雪莲没采到带回来，小灶上煎不出那碗药。
        requiresItems: ["寒泉雪莲"],
        onReach: {
          consumeItems: ["寒泉雪莲"],
          flags: ["xueshan_wenquan_unlocked"],
          favorability: { "呼延雪": 20, "何雨谢": 10 },
        },
      },
      {
        id: "report",
        giver: null,
        requireLocation: { district: "雪山派", inner: "内堂" },
        playerHint: "去内堂向何雨谢回话。",
        description: "药碗搁在炭炉边，何雨谢披着素狐裘慢慢坐直：「小青说你脚步比雪还轻……雪山派记下了。」她亲手给你盛了一碗姜枣雪莲汤，推到面前。",
        completionFlag: ["quest_xs2_lama", "quest_xs2_hanyu"],
        choices: [
          { flag: "quest_xs2_lama", label: "照喇嘛庙达摩药堂的温补方调理", resolve: "none", requiresItems: ["达摩驱寒膏"],
            narration: "你把达摩药堂求来的驱寒膏化进姜枣汤里。何雨谢喝了半碗，咳声慢慢稀了，她盯着药膏封蜡上的藏文看了很久：「庙里那位……还记得我。」" },
          { flag: "quest_xs2_hanyu", label: "请玄女以寒攻寒拔毒", resolve: "none",
            narration: "玄女在温泉畔护法，你按她的指点把寒玉髓引渡进何雨谢经脉。半炷香后师母额上冒出白霜，又一寸寸化成热汗——三十年的寒毒拔去了大半。" },
        ],
        onReach: {
          money: 150,
          favorability: { "何雨谢": 15, "呼延雪": 15 },
          factionRep: { 雪山派: 20 },
          items: [{ name: "雪山灵芝膏", fromCatalog: true }, { name: "雪山灵芝膏", fromCatalog: true }],
          byFlag: {
            quest_xs2_lama: { consumeItems: ["达摩驱寒膏"], factionRep: { 喇嘛庙: 12 }, flags: ["xueshan_lama_icebreak"] },
            quest_xs2_hanyu: { favorability: { "玄女": 20 }, flags: ["xueshan_heyuxie_cold_purged", "endgame_xueshan_heyuxie_full"] },
          },
        },
      },
    ],
    rewardText: "后山温泉的路从此为你敞开。玄女还在那块青石上坐着，像早知道你会来。",
  },
  xueshan_side_1_xuelian_jishi: {
    id: "xueshan_side_1_xuelian_jishi",
    type: "QT_TALK",
    title: "雪线采药与山下米",
    giver: "沈既白",
    giverId: "resident_shenjibai",
    localOnly: true,
    requiresFactionRep: { 雪山派: 5 },
    description: "沈既白在商坊柜台后愁眉不展：今年霜灾重，商坊存粮见底，山下鱼定村又因土司加征秋税米价飞涨。他备了一份采买单——要你随他下山跑一趟粮。",
    stages: [
      {
        id: "gather",
        giver: null,
        requireLocation: { district: "山洞" },
        playerHint: "先去山洞采几株寒泉雪莲充作换米本钱。",
        description: "采药这种事你如今已熟门熟路。两株雪莲到手，沈既白掂了掂，「够换半车糙米了」——可他脸上的愁色没散：土司巡捕在大路上设了卡。",
        completionFlag: "quest_xsz1_gather",
        onReach: { items: [{ name: "寒泉雪莲", fromCatalog: true }] },
      },
      {
        id: "route",
        giver: null,
        requireLocation: { district: "鱼定村" },
        playerHint: "随沈既白去鱼定村运粮，自己选一条回山的路。",
        description: "才旦老汉把糙米装上背架，压低声音：大路上巡捕抽三成，溪谷有条暗道能绕开，就是难走。沈既白看向你——粮食之外，玉泉寨牧民也断了粮。",
        completionFlag: ["quest_xsz1_secret", "quest_xsz1_tax"],
        choices: [
          { flag: "quest_xsz1_secret", label: "走暗道·分粮三成给玉泉寨", resolve: "none", narration: "你们踩着溪谷乱石把粮背上山，绕开税卡，又按沈既白的意思分出三成糙米送去玉泉寨。" },
          { flag: "quest_xsz1_tax", label: "走大路·照章纳税运全粮", resolve: "none", requiresMoney: 60, narration: "你们按章程缴了六十两过卡「雪岭税」。差役验完税票懒洋洋挥手放行，糙米一粒不少全数运上了山。" },
        ],
        onReach: {
          items: [{ name: "鱼定糙米背架", category: "misc", quality: "白", desc: "才旦老汉装上背架的糙米，商坊粮缸指着它过冬。" }],
          byFlag: {
            quest_xsz1_secret: { factionRep: { 雪山派: 10, 鱼定村: 10, 玉泉寨: 8, 鱼定土司府: -6 }, favorability: { "沈既白": 15 } },
            quest_xsz1_tax: { money: -60, factionRep: { 雪山派: 12, 鱼定土司府: 5 }, favorability: { "陆寒枝": 10, "沈既白": -5 } },
          },
        },
      },
      {
        id: "report",
        giver: null,
        requireLocation: { district: "雪山派", inner: "门派商坊" },
        playerHint: "回门派商坊交差。",
        description: "糙米入了库，沈既白在账本上记了一笔，又从暗格里摸出一只寒铁护腕塞给你：「别嫌薄——走山路的人，护腕比面子重要。」",
        completionFlag: "quest_xsz1_report",
        // 交差须粮在手：糙米没运回商坊入库，账本上记不了这一笔。
        requiresItems: ["鱼定糙米背架"],
        onReach: {
          consumeItems: ["鱼定糙米背架"],
          money: 100,
          items: [{ name: "寒铁护腕", fromCatalog: true }, { name: "雪山炒面干粮", fromCatalog: true }, { name: "雪山炒面干粮", fromCatalog: true }, { name: "雪山炒面干粮", fromCatalog: true }],
        },
      },
    ],
    rewardText: "商坊的粮缸满了，沈既白看你的眼神像看一个能托底的人。",
  },
  // ── 雪3·峨眉旧书与青城约（强跨势力：青城 + 峨眉）──
  xueshan_3_emei_jiushu: {
    id: "xueshan_3_emei_jiushu",
    type: "QT_TALK",
    title: "峨眉旧书与青城约",
    giver: "齐照野",
    giverId: "resident_qizhaoye",
    localOnly: true,
    requiresQuestCompleted: "xueshan_2_hanji_tang",
    requiresFactionRep: { 雪山派: 40 },
    description: "练功堂外，扫雪的独臂老人叫住了你：「何师母的病好了一半，我心里那桩旧事也该翻出来了——跟我到剑阁看个东西。」",
    stages: [
      {
        id: "pavilion",
        giver: null,
        requireLocation: { district: "雪山派", inner: "雪山练功堂" },
        playerHint: "去雪山练功堂找齐照野。",
        description: "齐照野拄着乌铁拐剑立在木桩阵里：「三十年前呼延大侠与老土司本是生死至交，还和青城青霞子订过十年论剑。何师母年轻时，也受过峨眉玄尘师太的救命之恩。这两封信物，你替我跑一趟——外头的人肯说实话。」他把玄铁旧剑阁钥塞进你手里：剑阁，从今天起为你开。",
        completionFlag: "quest_x3_entrusted",
        onReach: {
          flags: ["xueshan_sword_pavilion_unlocked"],
          items: [{ name: "峨眉青玉佩", fromCatalog: true }, { name: "雪山旧剑谱", category: "misc", quality: "蓝", desc: "齐照野托付的雪山旧剑谱，末页有三十年前论剑落款。" }],
          favorability: { "齐照野": 15 },
        },
      },
      {
        id: "qingcheng",
        giver: null,
        requireLocation: { district: "雅江", inner: "练功堂" },
        playerHint: "携雪山旧剑谱去雅江青城山练功堂，求见青霞子。",
        description: "青城山练功堂竹影如海。青霞子翻到旧剑谱末页的论剑落款，沉默良久，取笔写下一纸手书：「桑杰大侠生前曾密函青城，说曲措地契生变、恐有家贼。这话，我替雪山记了三十年。」",
        completionFlag: ["quest_x3_qing_full", "quest_x3_qing_quick"],
        // 求见须携谱：雪山旧剑谱不在身上，青霞子认不出你是替谁跑腿的。
        requiresItems: ["雪山旧剑谱"],
        choices: [
          { flag: "quest_x3_qing_full", label: "细问当年密函始末", resolve: "none", narration: "你听完青霞子讲完那段旧事，把《青城论剑旧证》仔细收进怀里——下一站，锦官城峨眉剑庐。" },
          { flag: "quest_x3_qing_quick", label: "拿了手书便起身", resolve: "none", narration: "青霞子见你收好封蜡手书便起身告辞，也不刻意挽留，只拂袖理了理道袍袖口，目光深沉地送你至殿门前，淡淡留下一句：「去罢，峨眉那一站水深莫测，你自己好生掂量。」" },
        ],
        onReach: {
          items: [{ name: "青城论剑旧证", fromCatalog: true }],
          factionRep: { 青城派: 15 },
        },
      },
      {
        id: "emei",
        giver: null,
        requireLocation: { district: "锦官城", inner: "峨眉剑庐" },
        playerHint: "去锦官城峨眉剑庐，以青玉佩为信物求证玄尘师太。",
        description: "峨眉剑庐青砖冷肃。守门弟子见了青玉佩上的剑痕，躬身引你入内。玄尘师太抚着玉佩旧痕长叹：「何师妹的寒疾，三十年了……雪山若有难，峨眉绝不坐视。」",
        completionFlag: ["quest_x3_emei_meet", "quest_x3_emei_relay"],
        // 入门须凭信：青玉佩不在身上，剑庐守门弟子不会放你进。
        requiresItems: ["峨眉青玉佩"],
        choices: [
          { flag: "quest_x3_emei_meet", label: "当面求教三十年前旧谊", resolve: "none", narration: "玄尘师太亲赠峨眉秘药清心冰露与求援玉牌：「告诉她，峨眉剑庐欠她一句问好。」" },
          { flag: "quest_x3_emei_relay", label: "托大弟子照微转呈信物", resolve: "none", narration: "照微接过青玉佩，只点了点头：「师太自会明白。」——双宗旧谊，你未能尽数求证。" },
        ],
        onReach: {
          byFlag: {
            quest_x3_emei_meet: { flags: ["xueshan_qingcheng_emei_bond"], items: [{ name: "清心冰露", fromCatalog: true }], factionRep: { 峨眉派: 15 } },
            quest_x3_emei_relay: { factionRep: { 峨眉派: 6 } },
          },
        },
      },
      {
        id: "report",
        giver: null,
        requireLocation: { district: "雪山派", inner: "寒玉旧剑阁" },
        playerHint: "回寒玉旧剑阁，向齐照野复命。",
        description: "两派铁证摊在寒玉石案上，齐照野独臂拄剑，许久没有说话。末了老人低声道：「原来崖底那一夜，不是土司背盟这么简单……师母该知道真相了。」",
        completionFlag: "quest_x3_report",
        // 复命须证在手：青城论剑旧证没带回来，寒玉石案上无铁证可摊。
        requiresItems: ["青城论剑旧证"],
        onReach: {
          money: 260,
          factionRep: { 雪山派: 25, 鱼定土司府: -8 },
          favorability: { "齐照野": 20, "何雨谢": 10 },
        },
      },
    ],
    rewardText: "青城与峨眉的旧证在手，雪山三十年的旧案，第一次有了翻案的底气。",
  },

  // ── 雪4·雪山崖底三十年（核心真相修正）──
} };
