export default { quest: {
  // ── 破碗藏金（游走小贩街头可接 × 丐帮九袋鬼墟引路线，设计稿任务四） ──
  // 首段不设地点锁与抉择：凡油嘴小贩在场，面板 ❢ 与自由打字 questAdvanceCandidates 均可自然接取。
  blackmarket_1_powancangjin: {
    id: "blackmarket_1_powancangjin",
    type: "QT_FETCH",
    title: "破碗藏金",
    giver: "油嘴小贩",
    giverId: "pool_pian_zi",
    description: "油嘴小贩替广汉丐帮九袋鬼墟捎带的一只夹层货郎箱，在途经大草甸熊山口时被两骑血刀部散卒连担劫走。箱底封着半本地下暗市对账牌，丢了便要砸断双腿。",
    stages: [
      {
        id: "s1_peddler_plea",
        playerHint: "在各镇街头遇到愁眉苦脸的油嘴小贩时，向他问清夹层货担被劫的原委。",
        description: "油嘴小贩四下瞅见无人注意，苦着脸拍了拍空扁担，求你去大草甸熊山口替他夺回那只带莲花暗锁的夹层木箱，事成保你直通川藏最大暗市。",
        completionFlag: "quest_bm1_accept",
      },
      {
        id: "s2_meadow_box",
        giver: null,
        requireLocation: { district: "大草甸", inner: "熊山口" },
        playerHint: "前往大草甸熊山口，击败劫道游卒或抛出一壶《青稞酒》引开他们，夺回《小贩的夹层木箱》。",
        description: "熊山口背风石凹里，两名血刀部游卒正拿刀背猛砸那只包铁木箱，却怎么也撬不开苏三娘设下的机关暗锁。",
        completionFlag: ["quest_bm1_fight", "quest_bm1_wine"],
        choices: [
          {
            flag: "quest_bm1_fight",
            label: "出手击退游卒夺回木箱",
            resolve: "combat",
            preBattle: "草甸乱石后铁撬咯吱作响，几名血刀游卒正贪婪地撬着藏金木箱，听见风声猛地回头，抽出血色弯刀狞笑着扑将上来。",
            combatNpc: { name: "撬箱的血刀游卒", levelCap: 3, hostile: true },
            aftermath: "【提示词要点】击退血刀游卒后，从石凹夺回完好无损的包铁夹层木箱。",
          },
          {
            flag: "quest_bm1_wine",
            label: "抛出一壶青稞酒引开游卒顺走木箱（需青稞酒）",
            resolve: "none",
            requiresItems: ["青稞酒"],
            narration: "【提示词要点】掷出青稞酒引开两名争酒的血刀游卒，趁隙提走包铁夹层木箱掠出熊山口。",
          },
        ],
        onReach: {
          items: [{ name: "小贩的夹层木箱", fromCatalog: true }],
          byFlag: {
            quest_bm1_wine: { consumeItems: ["青稞酒"] },
          },
        },
      },
      {
        id: "s3_west_gate_token",
        giver: null,
        requireLocation: { district: "广汉", inner: "三星镇西口集市" },
        requiresItems: ["小贩的夹层木箱"],
        playerHint: "提着夹层木箱赶赴广汉三星镇西口集市，向秦小鹊或哑巴七验看箱锁换取《破碗莲花签》。",
        description: "哑巴七低头看了眼木箱底部的莲花暗扣，膝头竹板笃笃轻敲两下，从破蓑衣里摸出一支油亮竹签指了指西边断墙根下的狗洞。",
        collect: { item: "破碗莲花签", at: "广汉·三星镇西口集市", quality: "绿", hint: "老槐树断墙边交验木箱换得的莲花竹签" },
        onReach: {
          flags: ["gaibang_blackmarket_known", "peddler_trusted"],
        },
        completionFlag: "quest_bm1_token",
      },
      {
        id: "s4_deliver_qianbukong",
        giver: null,
        requireLocation: { district: "广汉", inner: "百衲鬼墟·万货旱井" },
        playerHint: "钻过断墙狗洞进入百衲鬼墟·万货旱井，将《小贩的夹层木箱》亲手交予七袋长老钱不空。",
        description: "百盏牛油破碗灯下，钱不空咔哒一声拨开箱底机括验罢暗牌，哈哈大笑拍着算盘认下你这个朋友，苏三娘也从隔壁偏窟探出头来冲你抛了枚压胜铜筹。",
        deliver: { item: "小贩的夹层木箱", to: "钱不空" },
        completionFlag: "quest_bm1_done",
        onReach: {
          money: 90,
          items: [{ name: "黑市压胜铜筹", fromCatalog: true }],
          factionRep: { 丐帮三星分舵: 20 },
          favorability: { 钱不空: 15, 鬼手苏三娘: 15 },
          reputation: 4,
        },
      },
    ],
    rewardText: "全图游走小贩的夹层暗格已永久向你敞开，川藏第一大黑市「九袋鬼墟」自此认你作灰道上宾。",
  },
} };
