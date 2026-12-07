export default { quest: {
  // ── 锦水断弦（锦官城浣花舫 × 桥洞鬼灯市，设计稿任务三） ──
  huanhua_1_jinshuiduanxian: {
    id: "huanhua_1_jinshuiduanxian",
    type: "QT_FETCH",
    title: "锦水断弦",
    giver: "苏清音",
    giverId: "resident_suqingyin",
    description: "浣花舫清倌魁首苏清音获悉亡父六年前获罪抄家时遗落的一枚《州判私印与断谱》流入了城南桥洞鬼灯市，而都事府师爷孙文墨正暗遣打手搜买毁证。",
    stages: [
      {
        id: "s1_half_coin",
        requireLocation: { district: "锦官城", inner: "绛纱留香阁" },
        playerHint: "先去绛纱留香阁向柳含烟打听桥洞鬼灯市的进门暗记，取一枚《缺角半文钱》。",
        description: "柳含烟念在苏清音平日待姐妹不薄，悄悄从妆匣底摸出一枚磨亮的半文制钱塞进你手心，指点你由锦官鬼市入口往东钻进老城排水桥洞。",
        collect: { item: "缺角半文钱", at: "锦官城·绛纱留香阁", quality: "绿", hint: "柳含烟妆台暗屉里备着的半枚铜钱" },
        onReach: {
          flags: ["jinguan_blackmarket_known"],
          favorability: { 柳含烟: 5 },
        },
        completionFlag: "quest_huanhua1_coin",
      },
      {
        id: "s2_hanjiu_deal",
        giver: null,
        requireLocation: { district: "锦官城", inner: "桥洞鬼灯集" },
        playerHint: "进入桥洞鬼灯集找鬼算子韩九交涉，花八十两真银当场买断，或击退孙文墨派来强抢毁证的暗桩。",
        description: "惨碧油灯下，鬼算子韩九正把装有州判私印的油布匣按在算盘后待价而沽，桥洞外已传来师爷暗桩逼近的脚步声。",
        completionFlag: ["quest_huanhua1_buy", "quest_huanhua1_fight"],
        choices: [
          {
            flag: "quest_huanhua1_buy",
            label: "拍出八十两雪花银当场买断（需银80两）",
            resolve: "none",
            requiresMoney: 80,
            payTo: "鬼算子韩九",
            narration: "【提示词要点】抢在暗桩进门前拍出八十两银，韩九收银交付装有州判私印与断谱的油布小匣，熄灯引玩家由水门撤离。",
          },
          {
            flag: "quest_huanhua1_fight",
            label: "击退强抢证物的师爷暗桩",
            resolve: "combat",
            preBattle: "溪畔竹影一晃，孙师爷派来灭口的暗桩自树后杀出，短刀泛着寒光直扑你怀中证物，杀意凛冽不容分说。",
            combatNpc: { name: "孙师爷灭口暗桩", levelCap: 3, hostile: true },
            aftermath: "【提示词要点】击退孙师爷暗桩后，韩九乐得顺水推舟把装有州判私印与断谱的油布小匣交予玩家带走。",
          },
        ],
        onReach: {
          items: [{ name: "州判私印与断谱", fromCatalog: true }],
          byFlag: {
            // 买断分支在此付账（requiresMoney 只闸不扣，onReach 单道落账防双扣）
            quest_huanhua1_buy: { money: -80 },
            quest_huanhua1_fight: { reputation: 4 },
          },
        },
      },
      {
        id: "s3_deliver_seal",
        giver: null,
        playerHint: "携《州判私印与断谱》回临江琵琶榭完璧归赵交予苏清音，或送去都事府交柳青鸢并案彻查。",
        description: "油布匣里除了苏父私印，还夹着半页六年前边饷亏空的原始签押残单，足以令孙文墨寝食难安。",
        deliver: { item: "州判私印与断谱", to: "苏清音" },
        completionFlag: ["quest_huanhua1_qingyin", "quest_huanhua1_qingyuan"],
        choices: [
          {
            flag: "quest_huanhua1_qingyin",
            label: "原匣完璧归还苏清音",
            resolve: "none",
            narration: "【提示词要点】苏清音捧回亡父私印与断谱动容良久，摘下腰间芙蓉软烟闺铜钥郑重交予玩家。",
          },
          {
            flag: "quest_huanhua1_qingyuan",
            label: "先呈都事府柳青鸢备案再还遗谱",
            resolve: "none",
            deliverTo: "柳青鸢",
            narration: "【提示词要点】柳青鸢收存边饷残单入青囊密档，遣人将私印与断谱护送回苏清音案头，两面俱全。",
          },
        ],
        onReach: {
          money: 70,
          byFlag: {
            quest_huanhua1_qingyin: {
              flags: ["huanhua_vip_patron"],
              favorability: { 苏清音: 25, 燕十三娘: 10 },
            },
            quest_huanhua1_qingyuan: {
              flags: ["huanhua_vip_patron"],
              factionRep: { 锦官城: 15 },
              favorability: { 苏清音: 15, 柳青鸢: 12 },
            },
          },
        },
      },
    ],
    rewardText: "琵琶榭弦音自此为你一人而转，江心最深处的芙蓉软烟闺亦随时为你留门。",
  },
} };
