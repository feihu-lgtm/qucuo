// 苏宛羁绊线（docs/_archive/羁绊NPC_苏宛设计.md §4/§5.3）：30/60/100 三档。
// description/narration 只作提示词交 AI 演绎（narrativeBeat 叙事先行），不是成品正文。
// 每段真实条件：地点（村口 / 玉石料场 / 苏记茶货铺）+ 苏宛此刻在场 + 段级好感门槛；
// 30 档破绽事件只认「帮她圆话」，「借破绽套近乎」不过关、不扣不发。
export default { quest: {
  suwan_bond: {
    id: "suwan_bond",
    type: "QT_TALK",
    title: "茶里的破绽",
    giver: "苏宛",
    localOnly: true,
    description: "天都镇苏记茶货铺的苏宛，是温掌柜场子里的牵线人。她招呼每个客人都用同一套，直到遇见你。",
    stages: [
      {
        id: "heard",
        giver: null,
        requireLocation: { district: "鱼定村", inner: "村口" },
        playerHint: "村口歇脚的马帮常说起天都镇的茶和石头，留心听听。",
        description: "事实要点：村口界石旁歇脚的马帮聊起天都镇苏记茶货铺——铺子开在玉器轩斜对面，卖普洱和滇红；铺里的苏宛常在玉器轩后院的赌石坊端茶看石，赌客们说她出价爽快、抬价蹊跷。只写传闻，不让苏宛本人出场。",
        completionFlag: "quest_suwan_heard",
      },
      {
        id: "pozhan",
        requireLocation: { district: "天都镇", inner: "玉石料场" },
        requiresFavor: { 苏宛: 30 },
        playerHint: "白天去天都镇玉石料场找苏宛，她这回像是有话没说圆。",
        description: "赌石坊内灯影昏黄，苏宛一边替你斟茶一边闲谈，话锋一转竟像是无意间说漏了某位熟客的私事——她眼尾余光不动声色地瞥向你，这原是她故意留下的破绽，往日寻常客人都爱借此顺杆套近乎。她端着茶盏微微笑着，静看你如何接这一句。",
        completionFlag: "quest_suwan_cover",
        choices: [
          { flag: "quest_suwan_cover", label: "帮她圆话", resolve: "none",
            narration: "事实要点：玩家没有利用破绽，反而帮她把话圆了回去；苏宛愣了一瞬，意识到骗不动这个人。设计稿原句可化用：「你这样，我怎么好意思继续骗你。」" },
          { flag: "quest_suwan_exploit", label: "借破绽套近乎", resolve: "none",
            rejectHint: "  选「借破绽套近乎」没过这一关：好感不变，任务不推进。" },
        ],
        onReach: { favorability: { 苏宛: 5 } },
      },
      {
        id: "dixi",
        requireLocation: { district: "天都镇", inner: "苏记茶货铺" },
        requiresFavor: { 苏宛: 60 },
        playerHint: "入夜去天都镇苏记茶货铺找苏宛。",
        description: "事实要点：苏宛在苏记茶货铺把干亲长辈温掌柜的营生底细告诉玩家——她在赌石坊和玉器轩之间牵线，把赌红了眼的客人引去玉器轩，赌石坊里有托儿暖局。她从此不再给玩家端那壶「招呼客人」的茶。",
        completionFlag: "quest_suwan_trust",
        onReach: { favorability: { 苏宛: 5 } },
      },
      {
        id: "bond",
        requireLocation: { district: "天都镇", inner: "苏记茶货铺" },
        requiresFavor: { 苏宛: 100 },
        playerHint: "羁绊已满，入夜再去苏记茶货铺见苏宛。",
        description: "事实要点：羁绊收束。苏宛承认玩家是她唯一一个不知道该用什么面孔对待的人，从此在赌石坊里站在玩家这边。",
        completionFlag: "quest_suwan_bond",
      },
    ],
  },
} };
