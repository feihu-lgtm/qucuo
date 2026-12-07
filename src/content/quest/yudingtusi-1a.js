import { TS, at, catalog, F, FINALE_ROOM } from "./yudingtusi-1-shared.js";

export default { quest: {
  yudingtusi_1_xunshan_cuiliang: {
    id: "yudingtusi_1_xunshan_cuiliang",
    type: "QT_TALK",
    title: "巡山催粮",
    giver: "白玛次仁",
    giverId: "resident_baimaciren",
    localOnly: true,
    description: "秋粮入库前，巡捕营副统领白玛次仁要带人下鱼定村催缴欠粮。他缺个面生的帮手，许你一块土司府腰牌。",
    stages: [
      {
        id: "brief",
        requireLocation: at("军需司"),
        playerHint: "在军需司听白玛次仁交代催粮的差事。",
        description: "白玛次仁把一本卷了角的欠粮册拍在柜台上：「才旦家欠三石，大娘家欠两石，今天不交，明年地就别种了。」",
        completionFlag: "quest_ts1_brief",
        onReach: {
        },
      },
      {
        id: "collect",
        giver: null,
        requireLocation: at("村口·广场", "鱼定村"),
        playerHint: "在鱼定村广场催粮：铁腕催缴、自掏五十两垫付，或护着村民跟差役翻脸。",
        description: "差役把才旦家的粮仓门踹开，仓里只剩半袋发霉的青稞。才旦的老母亲跪在地上，白玛次仁的鞭子已经扬了起来。",
        completionFlag: ["quest_ts1_iron", "quest_ts1_pay", "quest_ts1_protect"],
        // 催缴须持册：欠粮册不在手，广场上一笔账都说不清。
        choices: [
          { flag: "quest_ts1_iron", label: "铁腕催缴", resolve: "none",
            narration: "你一把扛起那半袋青稞扔上粮车，又让差役去下一家。身后哭声一片，白玛次仁拍着你的肩膀大笑。" },
          { flag: "quest_ts1_pay", label: "自掏五十两垫付", resolve: "none", requiresMoney: 50,
            narration: "你把五十两银子塞进白玛次仁手里：「账我替他们平了。」白玛次仁掂了掂，收鞭走人；才旦家的人红着眼冲你磕头。" },
          { flag: "quest_ts1_protect", label: "护民抗差", resolve: "combat", combatNpc: { name: "巡捕营差役", levelCap: 2 }, preBattle: "村头粮垛前哭声一片，巡捕营差役挥着刀鞘蛮横催粮，见你挺身护在老弱身前，领头差役冷哼一声拔刀劈来。", aftermath: "巡捕营差役被你杀得阵脚大乱，只得空手骂骂咧咧地退走。乡亲们含泪向你道谢，但你也清楚，土司府的梁子从此算是结下了。" },
        ],
        onReach: {
          byFlag: {
            quest_ts1_iron: { factionRep: { [TS]: 18, 鱼定村: -12 }, money: 30, items: catalog("土司府云雷铜牌"), favorability: { 白玛次仁: 15 } },
            quest_ts1_pay: { factionRep: { [TS]: 10, 鱼定村: 8, 玉泉寨: 5 }, money: -50, items: [...catalog("土司府云雷铜牌"), ...catalog("双份税单抄本")], flags: ["flag_tusi_tax_discrepancy"], reputation: 3 },
            quest_ts1_protect: { factionRep: { [TS]: -20, 鱼定村: 18, 玉泉寨: 12, 黑风寨: 6 }, favorability: { 白玛次仁: -20, 梅朵: 10 }, reputation: 5 },
          },
        },
      },
    ],
    rewardText: "这一趟催粮，鱼定村和土司府都记住了你的脸。",
  },

  yudingtusi_2_caodian_anliang: {
    id: "yudingtusi_2_caodian_anliang",
    type: "QT_TALK",
    title: "草甸暗粮",
    giver: "格桑顿珠",
    giverId: "resident_gesangdunzhu",
    localOnly: true,
    requiresQuestCompleted: "yudingtusi_1_xunshan_cuiliang",
    requiresFactionRep: { [TS]: 15 },
    description: "催上来的秋粮少了三成。格桑顿珠查到有一批粮夜里被运去了大草甸深处，他怀疑府里有人在私通天龙教。",
    stages: [
      {
        id: "brief",
        requireLocation: at("护卫厅"),
        playerHint: "在护卫厅听格桑顿珠说暗粮的事。",
        description: "格桑顿珠压低声音：「运粮的车辙一路往西，到草甸深处就没了。我的人去了太扎眼，你替我走一趟。」",
        completionFlag: "quest_ts2_brief",
      },
      {
        id: "cache",
        giver: null,
        requireLocation: at("草甸深处", "大草甸"),
        playerHint: "在大草甸深处找到暗粮：收下封口费同流合污、留证潜伏，或一把火烧了。",
        description: "土坡后藏着十几辆粮车，看守的是红巾刀客。领头的认出你腰间的土司府铜牌，笑着抛来一袋银子：「管家的人？自己人。」",
        completionFlag: ["quest_ts2_join", "quest_ts2_evidence", "quest_ts2_burn"],
        choices: [
          { flag: "quest_ts2_join", label: "收下封口费", resolve: "none",
            narration: "你接住银袋揣进怀里，替他们把车辙扫平。回府的路上，你想好了该怎么跟格桑顿珠交差。" },
          { flag: "quest_ts2_evidence", label: "留证潜伏", resolve: "none",
            narration: "你装作收下银子，趁夜抄下粮车上的封条字号和押运人的名字，原封不动带回护卫厅。" },
          { flag: "quest_ts2_burn", label: "火烧暗粮", resolve: "combat", combatNpc: { name: "红巾刀客", levelCap: 3 }, preBattle: "大草甸隐蔽粮仓外，守仓的红巾刀客见你举着火把逼近，厉声大喝提刀扑上，火光映得刀锋一片血红。", aftermath: "红巾刀客尽数被你击溃，你反手将火把掷入暗粮堆中，冲天火光瞬间照亮夜空，土司府囤积的私粮化作滚滚浓烟。" },
        ],
        onReach: {
          byFlag: {
            quest_ts2_join: { factionRep: { [TS]: 25, 天龙教: 12, 青城派: -8 }, money: 80 },
            quest_ts2_evidence: { factionRep: { [TS]: 12 }, favorability: { 格桑顿珠: 20 }, items: [...catalog("藏红花活血膏", 2), ...catalog("唐门退墨药水"), ...catalog("血刀暗粮密信"), ...catalog("唐伯渊货单")] },
            quest_ts2_burn: { factionRep: { [TS]: -35, 天龙教: -20, 黑风寨: 25, 玉泉寨: 10, 青城派: 10 }, reputation: 8, items: [...catalog("血刀断刃"), ...catalog("唐伯渊货单")] },
          },
        },
      },
    ],
    rewardText: "暗粮的去向，格桑顿珠心里有了数；府里那位管家，从此看你的眼神也不一样了。",
  },

  yudingtusi_3_jiuqi_canyin: {
    id: "yudingtusi_3_jiuqi_canyin",
    type: "QT_TALK",
    title: "旧契残印",
    giver: "洛桑平措",
    giverId: "resident_luosangpingcuo",
    localOnly: true,
    requiresQuestCompleted: "yudingtusi_2_caodian_anliang",
    requiresFactionRep: { [TS]: 40 },
    description: "主簿洛桑平措夜里叫住你：三十年前老土司留下的一张地契原件就压在库房，鱼定村和玉泉寨的地权全系在它上面。",
    stages: [
      {
        id: "brief",
        requireLocation: at("档册文书房"),
        playerHint: "在档册文书房听洛桑平措说旧地契的事。",
        description: "洛桑平措把酥油灯拨暗：「那张契是假的，老土司当年就知道。原件在库房第三口铁箱底下，钥匙我有。」",
        completionFlag: "quest_ts3_brief",
      },
      {
        id: "vault",
        giver: null,
        requireLocation: at("库房"),
        playerHint: "去库房第三口铁箱里取出旧地契。",
        description: "铁箱底垫着一层油布，油布里裹着半张被火燎过的地契，落款处的朱印缺了一角，纸背有一行老土司的小字。",
        completionFlag: "quest_ts3_found",
        onReach: { items: catalog("旧地契残页") },
      },
      {
        id: "decide",
        requireLocation: at("档册文书房"),
        playerHint: "把残契带回档册文书房：抄录两份分给村寨、呈送桑杰朵杰，或当场销毁。",
        description: "洛桑平措盯着那行小字，手在发抖：「老土司当年……是想自己撕了它。」他把残契推回给你，「怎么处置，你定。」",
        completionFlag: ["quest_ts3_copy", "quest_ts3_present", "quest_ts3_burn"],
        // 处置须契在手：残契没从铁箱取出来带回来，文书房里无物可定。
        requiresItems: ["旧地契残页"],
        choices: [
          { flag: "quest_ts3_copy", label: "抄录双份", resolve: "none",
            narration: "你和洛桑平措连夜誊了两份，一份托人送去鱼定村长府，一份送去玉泉寨。原件放回铁箱，谁也没惊动。" },
          { flag: "quest_ts3_present", label: "呈送桑杰朵杰", resolve: "none",
            narration: "你把残契放上桑杰朵杰的书案。他盯着父亲的字看了很久，最后只说了一句：「你出去。」书架后那道窄门，却没再上锁。" },
          { flag: "quest_ts3_burn", label: "销毁原契", resolve: "none",
            narration: "你把残契凑到酥油灯上。火苗舔过朱印，三十年的旧账化成一缕青烟。洛桑平措别过脸去。" },
        ],
        onReach: {
          flags: ["tusi_secret_room"],
          byFlag: {
            quest_ts3_copy: { factionRep: { 鱼定村: 15, 玉泉寨: 15, 锦官城: 10 }, favorability: { 洛桑平措: 15 }, flags: ["flag_fake_deed_proved"], items: [...catalog("三十年原始地契拓本"), ...catalog("半角血书")] },
            quest_ts3_present: { factionRep: { [TS]: -40, 鱼定村: 20, 玉泉寨: 20 }, favorability: { 桑杰朵杰: 10, 梅朵: 15 }, reputation: 5, flags: ["flag_fake_deed_proved"], items: catalog("三十年原始地契拓本") },
            quest_ts3_burn: { factionRep: { [TS]: 35, 鱼定村: -20 }, money: 120, items: catalog("镇边虎纹玉佩") },
          },
        },
      },
    ],
    rewardText: "旧契的事了结了一半。桑杰朵杰书房后那道窄门，你如今知道怎么进了。",
  },

  yudingtusi_4_gushu_wenxin: {
    id: "yudingtusi_4_gushu_wenxin",
    type: "QT_TALK",
    title: "旧刃问心",
    giver: "格桑顿珠",
    giverId: "resident_gesangdunzhu",
    localOnly: true,
    requiresQuestCompleted: "yudingtusi_3_jiuqi_canyin",
    requiresFavor: { 格桑顿珠: 40 },
    description: "大战前夜，风雪漫天。格桑顿珠托人传话：巡捕营的矛头究竟朝外还是朝内，今夜得有个交代。",
    stages: [
      {
        id: "summon",
        requireLocation: at("护卫厅"),
        playerHint: "到护卫厅赴格桑顿珠的约，把三十年前的旧事摊开。",
        description: "格桑顿珠独自擦着长矛，火盆里的牛粪饼噼啪作响：「老土司死在雪山崖底那天，我就在山下。你手里那张残契，给我看看。」",
        completionFlag: "quest_ts4_summon",
      },
      {
        id: "ambush",
        requireLocation: at("护卫厅"),
        playerHint: "白玛次仁带弓弩手围了校场：并肩击退他，或替桑杰朵杰拿下格桑顿珠。",
        description: "校场四角亮起火把，白玛次仁奉陆福生密令率弓弩手围了上来：「格桑顿珠勾结外人、图谋不轨，拿下！」格桑顿珠把矛横在身前，看了你一眼。",
        completionFlag: ["quest_ts4_truth", "quest_ts4_regent", "quest_ts4_purge"],
        choices: [
          { flag: "quest_ts4_truth", label: "并肩击退白玛次仁", resolve: "combat", combatNpc: { name: "白玛次仁", levelCap: 4 }, preBattle: "古树林间暮雾森森，白玛次仁见真相败露，脸色阴沉如水，挥手率亲信拔刃围杀而来，企图将知情者尽数灭口。", aftermath: "白玛次仁捂着胸口踉跄退去，亲信死伤狼藉。你与同伴收刃立于古树之下，风过林梢，这场深藏多年的旧怨终于撕开了口子。" },
          { flag: "quest_ts4_regent", label: "击退白玛次仁·推举梅朵代管", resolve: "combat", requiresFavor: { 梅朵: 60 }, preBattle: "林中杀气骤起，白玛次仁怒极反笑，提兵直扑而来阻止梅朵上位。你横身挡在梅朵身前，与她并肩迎击强敌。", aftermath: "白玛次仁败退而去，众人纷纷望向神色坚毅的梅朵。在你的力挺下，梅朵接过重担，大局的走向就此改写。",
            combatNpc: { name: "白玛次仁", levelCap: 4 } },
          { flag: "quest_ts4_purge", label: "铁腕清营·拿下格桑顿珠", resolve: "combat",
          preBattle: "营盘内外火把通明，格桑顿珠见你铁腕清营，咬牙抽刀迎面厮杀，营中喊杀声四起，胜负全系于这一战。",
          aftermath: "格桑顿珠兵刃脱手跪地受缚，营中骚乱随之平息。你收刃环视四周，铁腕之下，再无人敢心存异志。",
            requiresFlag: ["quest_ts3_burn"], requiresFactionRep: { [TS]: 80 }, combatNpc: { name: "格桑顿珠", levelCap: 5 } },
        ],
        onReach: {
          byFlag: {
            quest_ts4_truth: {
              money: 400, items: catalog("点钢乌木镇边矛"), reputation: 20,
              factionRep: { [TS]: -40, 雪山派: 15, 喇嘛庙: 15, 玉泉寨: 15, 鱼定村: 15 },
              favorability: { 格桑顿珠: 30 }, flags: ["tusi_gesang_true_heir", "flag_gesang_neutralized"],
            },
            quest_ts4_regent: {
              money: 400, items: catalog("点钢乌木镇边矛"), reputation: 20,
              factionRep: { [TS]: -40, 雪山派: 15, 喇嘛庙: 15, 玉泉寨: 15, 鱼定村: 15 },
              favorability: { 格桑顿珠: 30, 梅朵: 10 }, flags: ["tusi_gesang_true_heir", "flag_gesang_neutralized", "flag_meiduo_regent"],
            },
            quest_ts4_purge: {
              money: 1200, items: catalog("巡边行走金印"), reputation: -25,
              factionRep: { [TS]: 40, 雪山派: -20, 黑风寨: -20, 玉泉寨: -20, 锦官城: -12 },
              favorability: { 桑杰朵杰: 20 },
            },
          },
        },
      },
    ],
    rewardText: "雪夜校场的火盆熄了。巡捕营的矛头朝哪儿，终局那天自见分晓。",
  },
} };
