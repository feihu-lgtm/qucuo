export default { quest: {
  // ── 浮花暗渠（天都花池 × 渡鸦暗市，设计稿任务一） ──
  huachi_1_fuhuaanqu: {
    id: "huachi_1_fuhuaanqu",
    type: "QT_MYSTERY",
    title: "浮花暗渠",
    giver: "金母央金",
    giverId: "resident_jinmuyangjin",
    description: "天都镇花池的白石药汤近两日无故泛起苦杏腥气，泡汤的马帮客纷纷起疹。金母央金怀疑有人在后山引泉石槽或泄水暗渠里偷倒违禁药渣，坏了花池招牌。",
    stages: [
      {
        id: "s1_check_spring",
        requireLocation: { district: "天都镇", inner: "白石花汤池" },
        playerHint: "去白石花汤池找拉姆曲珍查验泉眼沉淀的药渣。",
        description: "拉姆曲珍从进水铜网里捞出一团黏腻的黑红草渣，闻着既非百花暖棚的蛊草，倒掺着缅甸老山檀与火硝味；达娃措姆也证实昨夜窗外水渠有绿灯晃动。",
        collect: { item: "进水口的黑红药渣", at: "天都镇·白石花汤池", quality: "白", hint: "汤池进水铜网边捞出的那团药渣" },
        completionFlag: "quest_huachi1_slag",
      },
      {
        id: "s2_ask_chenqi",
        giver: null,
        requireLocation: { district: "天都镇", inner: "天都行脚楼" },
        playerHint: "带着《进水口的黑红药渣》去天都行脚楼请包打听「说书人陈七」辨认外路脚夫底细。",
        description: "说书人陈七捻起半撮药渣凑鼻一嗅，压低声音指了指后槽马厩方向，说昨夜刚住进来的缅北生面孔脚夫靴底正沾着同款老山檀硝泥。",
        deliver: { item: "进水口的黑红药渣", to: "说书人陈七" },
        completionFlag: "quest_huachi1_chenqi",
      },
      {
        id: "s3_catch_culprit",
        giver: null,
        requireLocation: { district: "天都镇", inner: "天都行脚楼" },
        playerHint: "在行脚楼后槽堵住偷洗毒包的缅北私贩，逼问暗渠来路。",
        description: "缩在马槽边烘靴子的缅北私贩见行藏败露，按住短刀便想翻窗逃往后渠。",
        completionFlag: ["quest_huachi1_fight", "quest_huachi1_bluff"],
        choices: [
          {
            flag: "quest_huachi1_fight",
            label: "当场出手擒拿私贩",
            resolve: "combat",
            preBattle: "暗渠边水汽腥凉，偷洗毒货的私贩听见脚步声惊慌回头，眼见退路被断，索性拔出尖刀嘶吼着朝你猛扑过来。",
            combatNpc: { name: "偷洗毒货的私贩", levelCap: 2, hostile: true },
            aftermath: "【提示词要点】私贩战败伏法，搜出渡鸦黑羽，招供赃银藏于花池水渠暗埠石槽下。",
          },
          {
            flag: "quest_huachi1_bluff",
            label: "搬出独眼波钦的名号诈他束手",
            resolve: "none",
            narration: "【提示词要点】点破对方背着渡鸦暗市私洗毒包坏了独眼波钦规矩，私贩骇然交出渡鸦黑羽并供出赃银藏于花池水渠暗埠石槽下。",
          },
        ],
        onReach: {
          items: [{ name: "渡鸦黑羽", fromCatalog: true }],
          flags: ["tiandu_blackmarket_known"],
        },
      },
      {
        id: "s4_collect_bag",
        giver: null,
        requireLocation: { district: "天都镇", inner: "花池水渠暗埠" },
        playerHint: "凭黑羽由朗玛弦堂后厨下入花池水渠暗埠，搜出私贩藏匿的《私贩赔礼银袋》。",
        description: "漫天温热药雾中，你在泄水石槽背后的暗格里摸到了那只沉甸甸的油布银袋。",
        collect: { item: "私贩赔礼银袋", at: "天都镇·花池水渠暗埠", quality: "绿", hint: "暗埠泄水石槽背后藏着的私贩银袋" },
        completionFlag: "quest_huachi1_bag",
      },
      {
        id: "s5_settle_channel",
        giver: null,
        playerHint: "带着《私贩赔礼银袋》回朗玛弦堂交金母央金整顿水脉，或西行入鹰曲栈道暗集交独眼波钦清理门户。",
        description: "水渠污源已清，这袋赔礼赃银既可交金母央金立威，亦可送进暗集卖独眼波钦一个人情。",
        deliver: { item: "私贩赔礼银袋", to: "金母央金" },
        completionFlag: ["quest_huachi1_jinmu", "quest_huachi1_boqin"],
        choices: [
          {
            flag: "quest_huachi1_jinmu",
            label: "交予金母央金重整花池",
            resolve: "none",
            narration: "【提示词要点】金母央金收下银袋拍案定规，宣称玩家往后在花池享八折礼遇，拉姆与达娃敬酒致谢。",
          },
          {
            flag: "quest_huachi1_boqin",
            label: "携袋入暗集交独眼波钦清理门户",
            resolve: "none",
            deliverTo: "独眼波钦",
            narration: "【提示词要点】独眼波钦验罢银袋露赞许色，抛来一枚黑市压胜铜筹，认玩家作渡鸦暗市熟客。",
          },
        ],
        onReach: {
          money: 45,
          byFlag: {
            quest_huachi1_jinmu: {
              flags: ["huachi_vip"],
              favorability: { 金母央金: 15, 拉姆曲珍: 15, 达娃措姆: 15 },
              reputation: 4,
            },
            quest_huachi1_boqin: {
              flags: ["tiandu_bm_vip"],
              items: [{ name: "黑市压胜铜筹", fromCatalog: true }],
              favorability: { 金母央金: 8 },
            },
          },
        },
      },
    ],
    rewardText: "花池汤泉重归澄澈，后厨底下的鹰曲渡鸦暗市也自此向你敞开。",
  },
} };
