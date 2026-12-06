export default { quest: {
  // ── 余味评鉴游历线（KITCHEN-3 PR-A，设计稿 §12.2 第 11 批·十八厨侠谱余味线）──
  // 真实据点+真实 NPC（余味 adv_yu_wei，锦官城人），全部走「去某地→真做菜（requiresCook 段级下厨闸
  // 读 cookMeal 实际 cook.score）→回发布者处复命」推进；只预制事实与提示词种子，正文 AI 写。
  // 鱼尾银簪簪星只升不降：星账由确定性纯函数 awardYuweiStars 落 世界.灶艺.余味星（见 chefRoster.js）。
  yuwei_1_pingjian: {
    id: "yuwei_1_pingjian",
    type: "QT_TALK",
    title: "三江食评",
    giver: null,  // 余味为冒险者池人物（adv_yu_wei），非常驻表——比照 sutang_1_xibian 以null发布、首段醉仙楼相遇
    description: "峨眉出来的食评大家余味游历至锦官城，鬓边一排素银鱼尾簪——评一家簪一星，三星封顶。她在醉仙楼放话：川菜一脉若有人能在三地灶上连出三个上品，她亲自登门写评。",
    stages: [
      {
        id: "s1_meet",
        description: "余味在醉仙楼临窗坐着，面前一本翻旧的食评册子，从川西写到川南。她抬筷点了点册上空白处：成都平原的席面她见得多，要看的是山水之间的真灶火。去见她，接下这趟三江食评。",
        playerHint: "去锦官城醉仙楼见余味——她在等一个敢接食评的灶上人。",
        completionFlag: "quest_yuwei1_met",
        requireLocation: { district: "锦官城", inner: "醉仙楼" },
        onReach: { exp: 2, favorability: { "余味": 8 } },
      },
      {
        id: "s2_dajiange",
        description: "第一评，茶马古道打箭炉。藏汉两口的锅庄灶上，酥油与辣椒同锅——余味要看的不是精致，是这口锅能不能压住高原的风。去大锅庄总号掌灶，做出上品菜。",
        playerHint: "去打箭炉大锅庄总号·灶房下厨——做出上品菜，第一评才算数；做完回锦官城醉仙楼复命。",
        completionFlag: "quest_yuwei1_dajiange",
        requireLocation: { district: "锦官城", inner: "醉仙楼" },
        requiresCook: { district: "打箭炉", inner: "大锅庄总号·灶房", minTier: "上品" },
        onReach: { exp: 3, favorability: { "余味": 10 } },
      },
      {
        id: "s2b_fengfeng",
        description: "第二评，焚风渡烈火铜锅肆。戈壁风口上的铜锅涮煮，火烈水滚，最考火候分寸。余味食评册上这一页空了许多年——她说焚风渡的菜要么太糙要么太柴，就看你这一锅。",
        playerHint: "去焚风渡烈火铜锅肆·灶房下厨——做出上品菜；做完回锦官城醉仙楼复命。",
        completionFlag: "quest_yuwei1_fenfeng",
        requireLocation: { district: "锦官城", inner: "醉仙楼" },
        requiresCook: { district: "焚风渡", inner: "烈火铜锅肆·灶房", minTier: "上品" },
        onReach: { exp: 3, favorability: { "余味": 10 } },
      },
      {
        id: "s3_pin",
        description: "第三评，回锦官城本地压轴。余味把食评册推到桌中央，鬓边鱼尾银簪在烛火下一字排开：三地连评若都成了，她亲手为灶上簪星。去醉仙楼·后厨做压轴上品，再回席前听她落笔。",
        playerHint: "去醉仙楼·后厨掌灶做压轴上品菜，做完回醉仙楼席前受评——簪星只升不降，一星一星攒。",
        completionFlag: "quest_yuwei1_pin",
        requireLocation: { district: "锦官城", inner: "醉仙楼" },
        requiresCook: { district: "锦官城", inner: "醉仙楼·后厨", minTier: "上品" },
        isCgMoment: true,
        onReach: { exp: 5, reputation: 12, favorability: { "余味": 25 }, flags: ["yuwei_pin_first"] },
      },
    ],
    rewardText: "余味的食评册上添了新一页，鬓边鱼尾银簪少了一支——灶上人的名头随她的评点传出三江。",
  },
} };
