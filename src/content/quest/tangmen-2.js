// 唐门主线唐2～唐5与支线唐支1～唐支3（合稿「唐门·五」）。
// 唐3 选与唐伯渊交易即落 flag_tangmen_dark_line，唐4/唐5 就此锁死，终局走唐门向土司府卖毒弩的恶线。
// 清理门户类奖励里写明 青城派: 0，是为挡住 factionRepDeltas 对唐门死对头的自动联动。
// 合稿里「对某 NPC 好感 ≥ N」「无伤通关」这类条件引擎还没有对应判定，只按唐门声誉与前置任务卡。
const c = (name, count = 1) => Array.from({ length: count }, () => ({ name, fromCatalog: true }));

export default { quest: {
  tangmen_2_tuimoqingjiang: {
    id: "tangmen_2_tuimoqingjiang",
    type: "QT_TALK",
    localOnly: true,
    title: "褪墨旧账",
    giver: "唐老太",
    giverId: "resident_tanglaotai",
    requiresQuestCompleted: "tangmen_1_anxianglaike",
    requiresFactionRep: { 唐门: 15 },
    description: "唐老太看完唐三少的引荐信，笑眯眯地说：三十年前那瓶褪墨青浆卖给了谁，宗谱铁室里有账，你去翻翻。",
    stages: [
      {
        id: "s1_audience",
        requireLocation: { district: "蜀南唐堡", inner: "竹影正堂" },
        playerHint: "进竹影正堂拜见唐老太，把三瓣竹印的事说清楚。",
        description: "唐老太把绣花针别回鬓边：「宗谱铁室的钥匙在仲衡身上。你去，他会开门。」",
        completionFlag: "quest_tang2_s1",
      },
      {
        id: "s2_ledger",
        giver: null,
        requireLocation: { district: "蜀南唐堡", inner: "宗谱铁室" },
        playerHint: "随唐仲衡下宗谱机密楼底层铁室，翻出三十年前的旧账。",
        description: "账页早已泛黄：曲措土司府账房陆福生亲笔按印，购走褪墨青浆三瓶。近五年又有五瓶，批条落款是唐伯渊。",
        completionFlag: "quest_tang2_s2",
        collect: { item: "三十年前褪墨旧账抄本", at: "蜀南唐堡·宗谱铁室", quality: "绿", hint: "铁室泛黄账堆里陆福生按印的那册" },
      },
      {
        id: "s3_report",
        requireLocation: { district: "蜀南唐堡", inner: "竹影正堂" },
        playerHint: "回竹影正堂：账本只呈唐老太，还是誊副本给才旦或柳青鸢作土司府罪证，你定。",
        description: "正堂静得听得见炭盆噼啪声，那本字字触目的旧账摊在唐老太膝头。她枯瘦的指尖缓缓划过墨行，素来挂在嘴角的慈和笑意一点点褪尽，半晌沉默不语，只抬起深不见底的双眼望向你，静候你如何呈报此事。",
        deliver: { item: "三十年前褪墨旧账抄本", to: "唐老太", keep: true },
        completionFlag: ["quest_tang2_a", "quest_tang2_b"],
        choices: [
          { flag: "quest_tang2_a", label: "账本只呈唐老太，家丑不外扬", resolve: "none" },
          { flag: "quest_tang2_b", label: "誊一份副本交给才旦或柳青鸢作罪证", resolve: "none" },
        ],
        onReach: {
          money: 200,
          factionRep: { 唐门: 20, 鱼定土司府: -10, 青城派: 0 },
          byFlag: {
            quest_tang2_a: { factionRep: { 唐门: 5 }, favorability: { 唐老太: 10 } },
            quest_tang2_b: { factionRep: { 鱼定村: 10, 锦官城: 8 }, flags: ["flag_tangmen_ink_proof"] },
          },
        },
      },
    ],
    rewardText: "得 200 两、旧账抄本，唐门声誉 +20、鱼定土司府 -10；只呈唐老太再 +5 唐门，交出副本则鱼定村 +10、锦官城 +8。",
  },

  tangmen_3_zhulintingfeng: {
    id: "tangmen_3_zhulintingfeng",
    type: "QT_TALK",
    localOnly: true,
    title: "竹林听风",
    giver: "唐听竹",
    giverId: "resident_tangtingzhu",
    requiresQuestCompleted: "tangmen_2_tuimoqingjiang",
    requiresFactionRep: { 唐门: 35 },
    description: "唐听竹在演武坪边压低嗓子：二房今夜要从吊桥暗渠口运出一批图纸，押送的是唐伯渊养的死士。",
    stages: [
      {
        id: "s1_ambush",
        giver: null,
        requireLocation: { district: "蜀南唐堡", inner: "吊桥暗渠口" },
        playerHint: "夜里去吊桥暗渠口截下运图纸的死士。",
        description: "骤风掠过竹桥，翠影微晃之际三枚泛着蓝光的透骨钉无声破空，擦着你耳畔「咄咄咄」钉入背后木柱，尾羽犹自震颤。林间杀机四伏，是硬截死士还是另谋脱身，全看你此刻决断。",
        completionFlag: "quest_tang3_ambush",
        choices: [
          { flag: "quest_tang3_ambush", label: "截下押图死士", resolve: "combat", combatNpc: { name: "二房死士", levelCap: 4, hostile: true }, preBattle: "竹桥风急，三枚透骨钉擦耳钉入木柱，二房死士自竹影间无声杀出，招招直奔要害，显然奉了死令不留活口。", aftermath: "死士重伤倒地仍死咬牙关，你迅速从其怀中搜出藏匿的布防秘图。竹林重归寂静，只剩风叶沙沙作响，你收好图纸速返唐堡。" },
        ],
        onReach: { items: c("铁莲子", 2) },
      },
      {
        id: "s2_verdict",
        giver: null,
        requireLocation: { district: "蜀南唐堡", inner: "竹影正堂" },
        playerHint: "图纸在手：当堂呈给唐老太揭穿二房，还是私下交还唐伯渊换他的封口重金，你定。",
        description: "正堂回廊灯影幽微，唐伯渊一袭锦袍负手立在廊柱下，手里折扇不紧不慢地轻摇，见你踏步而来竟毫不意外，反而勾唇淡笑开口试探——是当堂呈图还是与他暗中交易，气氛悬停于此，等你表态。",
        collect: { item: "二房机括图纸", at: "蜀南唐堡·吊桥暗渠口", quality: "绿", hint: "撤离前从死士尸身上搜出那卷图纸" },
        deliver: { item: "二房机括图纸", to: "唐老太", keep: true },
        completionFlag: ["quest_tang3_a", "quest_tang3_b"],
        choices: [
          { flag: "quest_tang3_a", label: "当堂呈图，帮唐三少揭穿二房", resolve: "none" },
          { flag: "quest_tang3_b", label: "私下交还图纸，收唐伯渊的封口钱", resolve: "none" },
        ],
        onReach: {
          byFlag: {
            quest_tang3_a: { money: 250, factionRep: { 唐门: 20, 青城派: 0 }, favorability: { 唐听竹: 20, 唐三少: 10 } },
            quest_tang3_b: { money: 800, items: c("鎏金机关折扇（仿品）"), factionRep: { 唐门: 15, 青城派: -8 }, favorability: { 唐三少: -40, 唐伯渊: 20 }, flags: ["flag_tangmen_dark_line", "flag_tangmen_sells_tusi"] },
          },
        },
      },
    ],
    rewardText: "当堂呈图得 250 两，唐门声誉 +20，唐听竹好感 +20；与唐伯渊交易得 800 两和仿制折扇，唐门 +15、青城派 -8、唐三少好感 -40，此后唐门深局与宗祠清查便再无缘介入，终局时唐门亦会向土司府出售毒弩。",
  },

  tangmen_4_wuxianhuohuan: {
    id: "tangmen_4_wuxianhuohuan",
    type: "QT_TALK",
    localOnly: true,
    title: "蛊器暗流",
    giver: "唐老太",
    giverId: "resident_tanglaotai",
    requiresQuestCompleted: "tangmen_3_zhulintingfeng",
    requiresFactionRep: { 唐门: 55 },
    blockedByFlags: ["flag_tangmen_dark_line"],
    description: "唐老太递来一枚玄竹密令：伯渊和五仙教叛党麻九娘在换东西，一边是蛊，一边是唐门的机括。截下来。",
    stages: [
      {
        id: "s1_order",
        requireLocation: { district: "蜀南唐堡", inner: "竹影正堂" },
        playerHint: "在竹影正堂领唐老太的玄竹密令。",
        description: "唐老太把密令塞进你掌心：「试毒暗阁给你开着，进去前先吃药。」",
        completionFlag: "quest_tang4_s1",
        onReach: { items: c("玄竹密令") },
      },
      {
        id: "s2_trade",
        giver: null,
        requireLocation: { district: "雾隐寨", inner: "银铃吊脚集" },
        playerHint: "去雾隐寨银铃吊脚集截下唐伯渊和麻九娘交割的蛊盒。",
        description: "吊脚集背街的竹楼下，麻九娘的毒使正把一只紫铜蛊盒递出去，接货的人腰间挂着三瓣竹印。",
        completionFlag: "quest_tang4_trade",
        choices: [
          { flag: "quest_tang4_trade", label: "截下交割的毒使", resolve: "combat", combatNpc: { name: "麻九娘的毒使", levelCap: 4, hostile: true }, preBattle: "幽暗林地间药雾浮动，麻九娘的毒使见交易被撞破，尖笑一声扬手撒出五彩毒粉，抽刃护着蛊盒扑将上来。", aftermath: "毒使被你击倒在地，蛊盒骨碌碌滚到脚边。你屏息用布帕裹住蛊盒收起，林间残毒随风散去，这桩暗中勾结的铁证已然到手。" },
        ],
        collect: { item: "紫铜蛊盒", at: "雾隐寨·银铃吊脚集", quality: "蓝", hint: "毒使脱手落在竹楼背街的那只" },
      },
      {
        id: "s3_box",
        giver: null,
        requiresItems: ["紫铜蛊盒"],
        playerHint: "蛊盒交给龙汐月或兰姐当场销毁，还是带回唐堡给唐老太研究，你定。",
        description: "幽暗油灯照在紫檀蛊盒上，盒盖封蜡处赫然并排压着两枚暗红私章——一枚刻着麻九娘的赤蜈印记，另一枚竟是唐伯渊的私人印信。这烫手之物是当场销毁还是带回追查，正待你拿主意。",
        completionFlag: ["quest_tang4_a", "quest_tang4_b"],
        choices: [
          { flag: "quest_tang4_a", label: "交给龙汐月或兰姐当场销毁", resolve: "none" },
          { flag: "quest_tang4_b", label: "带回唐堡给唐老太研究", resolve: "none" },
        ],
        onReach: {
          consumeItems: ["紫铜蛊盒"],
          money: 350,
          items: c("百花净毒露", 2),
          factionRep: { 唐门: 25, 青城派: 0 },
          byFlag: {
            quest_tang4_a: { factionRep: { 百花门: 15, 五仙教: 15 } },
            quest_tang4_b: { items: c("冰魄解蛊散", 2), factionRep: { 唐门: 10, 五仙教: -5 } },
          },
        },
      },
    ],
    rewardText: "得 350 两、百花净毒露×2，唐门声誉 +25；销毁蛊盒则百花门、五仙教各 +15，带回研究再得冰魄解蛊散×2、唐门 +10、五仙教 -5。",
  },

  tangmen_5_jiaguichujian: {
    id: "tangmen_5_jiaguichujian",
    type: "QT_TALK",
    localOnly: true,
    title: "家法断机",
    giver: "唐老太",
    giverId: "resident_tanglaotai",
    requiresQuestCompleted: "tangmen_4_wuxianhuohuan",
    requiresFactionRep: { 唐门: 80 },
    blockedByFlags: ["flag_tangmen_dark_line"],
    description: "罪证齐了。唐老太召集各房，要当着宗祠开家法。唐伯渊却把唐堡吊桥机关锁死了。",
    stages: [
      {
        id: "s1_vent",
        giver: null,
        requireLocation: { district: "蜀南唐堡", inner: "外姓竹坞" },
        playerHint: "随陈默从外姓竹坞的淬火排烟暗道绕进内院。",
        description: "铸房角落炉灰尚暖，陈默左右扫视确认无人后，抓起一根焦炭条蹲身在灰堆里迅速划出几道曲折线条，压低声音指给你看：那条早年废弃的排烟暗道蜿蜒穿墙，竟直通戒备森严的正堂后廊。",
        completionFlag: "quest_tang5_vent",
      },
      {
        id: "s2_duel",
        requireLocation: { district: "蜀南唐堡", inner: "竹影正堂" },
        playerHint: "冲进竹影正堂，当着各房拿下唐伯渊。",
        description: "宗祠内烛火骤暗，唐伯渊退无可退，脸上的儒雅伪装彻底撕裂。他猛地「啪」一声合拢折扇遥遥一点，十二枚细如牛毛的淬毒暗针化作寒雾直罩你面门，大战一触即发。",
        completionFlag: "quest_tang5_duel",
        choices: [
          { flag: "quest_tang5_duel", label: "当堂拿下唐伯渊", resolve: "combat", combatNpc: { name: "唐伯渊", levelCap: 4, hostile: true }, preBattle: "宗祠烛火摇曳，唐伯渊见退路已绝，合扇冷笑，十二枚牛毛细针骤然洒向面门，趁势欺身拼死一搏。", aftermath: "折扇啪嗒坠地，唐伯渊踉跄跪倒在祖宗牌位前，脸色惨白再无往日从容。唐老太端坐高堂神色冷峻，各房众人屏息噤声，只待家法落定。" },
        ],
      },
      {
        id: "s3_law",
        requireLocation: { district: "蜀南唐堡", inner: "竹影正堂" },
        playerHint: "家法怎么开，你定：当众处决唐伯渊，或废去武功囚禁铁室。",
        description: "宗祠肃静无声，唐老太端坐高堂，缓缓拈起一枚寒光微闪的绣花针轻放在你手边几案上，浑浊却锐利的目光凝视着你，声音不大却字字千钧：「唐门里的家务事，这回你说了算。」满堂屏息，静候你定夺。",
        completionFlag: ["quest_tang5_a", "quest_tang5_b"],
        choices: [
          { flag: "quest_tang5_a", label: "当众处决唐伯渊", resolve: "none" },
          { flag: "quest_tang5_b", label: "废去武功，囚禁宗谱铁室", resolve: "none" },
        ],
        onReach: {
          money: 600,
          items: c("破甲连弩信物"),
          factionRep: { 唐门: 35, 鱼定土司府: -20, 青城派: 5 },
          flags: ["ally_tangmen_confirmed"],
          byFlag: {
            quest_tang5_a: { favorability: { 唐老太: 10 } },
            quest_tang5_b: { favorability: { 唐三少: 10, 唐仲衡: 10 } },
          },
        },
      },
    ],
    rewardText: "得 600 两、破甲连弩信物，唐门声誉 +35、鱼定土司府 -20、青城派 +5；唐门终局结盟，届时派破甲连弩队助阵。",
  },

  tangmen_s1_yajiangtieyin: {
    id: "tangmen_s1_yajiangtieyin",
    type: "QT_TALK",
    localOnly: true,
    title: "哑匠的铁印",
    giver: "陈默",
    giverId: "resident_chenmo",
    requiresQuestCompleted: "tangmen_1_anxianglaike",
    requiresFactionRep: { 唐门: 15 },
    description: "陈默在木牌上写：我打的毒针胚，被本家子弟刻上自己的字号去领赏。",
    stages: [
      {
        id: "s1_proof",
        requireLocation: { district: "蜀南唐堡", inner: "外姓竹坞" },
        playerHint: "在外姓竹坞的废料堆里翻出陈默的铁印胚模作证。",
        description: "炉灰底下压着一块胚模，背面是外姓工坊的暗记，正面被人磨去了一半。",
        completionFlag: "quest_tangs1_proof",
      },
      {
        id: "s2_settle",
        giver: null,
        requireLocation: { district: "蜀南唐堡" },
        playerHint: "拿胚模找唐仲衡按宗规申诉，还是直接找那几个本家子弟教训一顿，你定。",
        description: "檐下细雨敲打青瓦，陈默沉默着把那块磨得发亮的木牌缓缓翻过面来，背面刀刻力透木背，只端端正正写着「公道」二字。他抬眼望向你，眼底藏着压抑许久的不甘，静等你决定按宗规申诉还是亲手替他讨回颜面。",
        collect: { item: "陈默的铁印胚模", at: "蜀南唐堡·外姓竹坞", quality: "白", hint: "废料堆炉灰底下压着的那块，翻出来随身带好" },
        deliver: { item: "陈默的铁印胚模", to: "陈默", keep: true },
        completionFlag: ["quest_tangs1_a", "quest_tangs1_b"],
        choices: [
          { flag: "quest_tangs1_a", label: "找唐仲衡按宗规申诉", resolve: "none" },
          { flag: "quest_tangs1_b", label: "找冒功的本家子弟教训一顿", resolve: "combat", combatNpc: { name: "冒功的本家子弟", levelCap: 2 }, preBattle: "廊下那名冒功的本家子弟见你找上门来，非但不认账反而梗着脖子冷嘲热讽，挥拳便欲先下手为强。", aftermath: "那子弟被打得鼻青脸肿、再不敢嘴硬，当众结结巴巴认了冒领功劳的丑事。陈默站在一旁虽未多言，眼底却终于松了一口气。" },
        ],
        onReach: {
          money: 100,
          factionRep: { 唐门: 10, 青城派: 0 },
          favorability: { 陈默: 25 },
          byFlag: {
            quest_tangs1_a: { favorability: { 唐仲衡: 15 } },
            quest_tangs1_b: { money: 30, favorability: { 唐伯渊: -15 } },
          },
        },
      },
    ],
    rewardText: "得 100 两，唐门声誉 +10，陈默好感 +25；按宗规申诉唐仲衡好感 +15，动手教训再得 30 两、唐伯渊好感 -15。",
  },

  tangmen_s2_duanertingji: {
    id: "tangmen_s2_duanertingji",
    type: "QT_TALK",
    localOnly: true,
    title: "断耳听机",
    giver: "唐听竹",
    giverId: "resident_tangtingzhu",
    requiresQuestCompleted: "tangmen_1_anxianglaike",
    requiresFactionRep: { 唐门: 25 },
    description: "唐听竹改了一具千机木人，自己听不见机簧响，要人进去替她试一回。",
    stages: [
      {
        id: "s1_trial",
        requireLocation: { district: "蜀南唐堡", inner: "千机演武坪" },
        playerHint: "去千机演武坪闯唐听竹改的千机木人阵。",
        description: "暗室机括轰然启动，数尊包铁千机木人关节咔咔转动着踏步合围，黑沉沉的袖底悄然弹出一排密密麻麻的暗器小孔，齐刷刷锁定了你的身形——闯阵还是退避，只在一念之间。",
        completionFlag: "quest_tangs2_trial",
        choices: [
          { flag: "quest_tangs2_trial", label: "闯千机木人阵", resolve: "combat", combatNpc: { name: "千机木人", levelCap: 3 }, preBattle: "演武暗室机括轰鸣，千机木人关节咔咔转动，袖底一排细孔齐齐对准你的身形，寒芒微吐间率先发动连环攻势。", aftermath: "最后一道机括崩断，千机木人僵立原地不再动弹，木屑落了一地。唐听竹自暗格后鼓掌走出，笑道这千机阵你闯得干净利落。" },
        ],
        onReach: {
          money: 150,
          items: c("淬竹袖箭"),
          factionRep: { 唐门: 15, 青城派: 0 },
          favorability: { 唐听竹: 25 },
        },
      },
    ],
    rewardText: "得 150 两、淬竹袖箭，唐门声誉 +15，唐听竹好感 +25。",
  },

  tangmen_s3_qingchengjiuzhen: {
    id: "tangmen_s3_qingchengjiuzhen",
    type: "QT_TALK",
    localOnly: true,
    title: "青城旧针",
    giver: "唐老太",
    giverId: "resident_tanglaotai",
    requiresQuestCompleted: "tangmen_2_tuimoqingjiang",
    requiresFactionRep: { 唐门: 40, 青城派: 0 },
    description: "青城药圃有弟子中了倒钩青针，那针三十年前就停用了。唐老太配了解药，要你送去，顺便查是谁还留着旧针。",
    stages: [
      {
        id: "s0_fetch",
        requireLocation: { district: "蜀南唐堡", inner: "竹影正堂" },
        playerHint: "在竹影正堂领唐老太配好的三转青霜散。",
        description: "唐老太把一只冰凉的药匣推过案面：「倒钩青针的毒，只有这帖三转青霜散解得。送去青城药圃，亲手交给玉真子——别假手于人。」",
        completionFlag: "quest_tangs3_fetch",
        onReach: { items: [{ name: "三转青霜散", fromCatalog: true }] },
      },
      {
        id: "s1_cure",
        giver: null,
        requireLocation: { district: "雅江", inner: "药圃" },
        playerHint: "把三转青霜散亲手送到青城药圃玉真子手上救人。",
        description: "荒屋干草上，那名中了暗针的青城弟子双唇发乌、冷汗浸透道袍，却在瞥见你手中唐门药匣的瞬间双目圆睁，咬牙撑着地面仍想挣扎拔剑，防备与敌意写满整张苍白面孔。",
        collect: { item: "三转青霜散", at: "蜀南唐堡·竹影正堂", quality: "蓝", hint: "药若失手毁损，回竹影正堂向唐老太再讨一副" },
        deliver: { item: "三转青霜散", to: "玉真子" },
        completionFlag: "quest_tangs3_cure",
      },
      {
        id: "s2_traitor",
        giver: null,
        playerHint: "循着倒钩青针的来路，拿下当年叛出唐门的余党。",
        description: "那人熬不过刑，招出半册毒经藏在试毒暗阁的暗格里，封皮上还有唐门的三瓣竹印。",
        completionFlag: "quest_tangs3_traitor",
        choices: [
          { flag: "quest_tangs3_traitor", label: "拿下叛门余党", resolve: "combat", combatNpc: { name: "叛门余党", levelCap: 3, hostile: true }, preBattle: "破庙残垣间，叛门余党见无路可逃，眼露凶光抽刃反扑，袖底毒针齐发，妄图拉你垫背。", aftermath: "叛门余党被你悉数拿下缚住手脚，熬不住盘问终于咬牙招出那半册毒经就藏在试毒暗阁的暗格里——封皮上还留着唐门的三瓣竹印。山风渐歇，你记下暗阁方位，只待前去取出典籍再作定夺。" },
        ],

      },
      {
        id: "s3_book",
        giver: null,
        playerHint: "半册毒经交还唐老太，还是交给玉真子作青城的凭据，你定。",
        description: "发黄的半册古籍静静躺在案上，书页间夹着两派三百年恩怨的是非源头。屋内烛火摇曳，唐门与青城各自的执念皆系于此——究竟交予哪一方，局势悬停于此，全凭你一念定夺。",
        collect: { item: "半册毒经", at: "蜀南唐堡·试毒暗阁", quality: "蓝", hint: "叛门余党藏在试毒暗阁暗格里的那半册" },
        deliver: { item: "半册毒经", to: "唐老太", keep: true },
        completionFlag: ["quest_tangs3_a", "quest_tangs3_b"],
        choices: [
          { flag: "quest_tangs3_a", label: "毒经交还唐老太", resolve: "none" },
          { flag: "quest_tangs3_b", label: "毒经交给玉真子", resolve: "none", deliverTo: "玉真子" },
        ],
        onReach: {
          money: 220,
          items: [...c("熊胆解毒丸", 3), ...c("青城与唐门停战书简")],
          byFlag: {
            quest_tangs3_a: { factionRep: { 唐门: 15, 青城派: 10 } },
            quest_tangs3_b: { factionRep: { 青城派: 20, 唐门: 5 } },
          },
        },
      },
    ],
    rewardText: "得 220 两、熊胆解毒丸×3、停战书简；毒经交还唐老太则唐门 +15、青城派 +10，交给玉真子则青城派 +20、唐门 +5。",
  },
} };
