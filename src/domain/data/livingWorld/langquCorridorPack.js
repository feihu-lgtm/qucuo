// ARC-5：首个局势枢纽实体「狼曲与熊山口走走廊」（纯数据扩展包，零逻辑）。
// 连接真实权威势力（npcFactions.js）与固定拓扑据点（QUCUO_MAP），由 validateWorldPacks 静态门禁兜底。
// 阶段状态机、四条玩家介入路线（含第四条野路子 o_player_broker）与收敛规则由 corridorHub.js 消费。

export const LANGQU_CORRIDOR_HUB_ID = "hub_langqu_xiongshan_corridor";

export const langquCorridorPack = {
  id: "langqu_corridor",

  // ── 走廊配套世界状态断言 ────────────────────────────────────────────
  worldStates: [
    {
      id: "ws_langqu_chokepoint",
      label: "狼曲熊山走廊扼喉",
      when: {
        type: "hubStage",
        hubId: LANGQU_CORRIDOR_HUB_ID,
        in: ["chokepoint", "flashpoint"],
      },
    },
    {
      id: "ws_langqu_brokered",
      label: "走廊暗账分利通行",
      when: {
        type: "hubOptionDone",
        hubId: LANGQU_CORRIDOR_HUB_ID,
        optionId: "o_player_broker",
      },
    },
  ],

  // ── 走廊配套据点覆写 ────────────────────────────────────────────────
  districtOverrides: [
    {
      id: "ovr_dacaodian_corridor_brokered",
      district: "大草甸",
      when: ["ws_langqu_brokered"],
      priority: 7,
      patch: {
        descAppend: "熊山口税卡与狼曲暗哨各退半步，过路驮队递上暗记木牌便悄然放行，草场边多出几个记暗账的脚夫。",
        priceMod: { all: 0.96 },
      },
    },
  ],

  // ── 走廊配套局势卡 ──────────────────────────────────────────────────
  situations: [
    {
      id: "sit_corridor_toll",
      label: "熊山私税加码",
      durationDays: 4,
      priceMod: { all: 1.12, medicine: 1.15 },
      promptHint: "熊山口税卡盘查收紧，茶盐与草药过境先抽三成，脚商怨声载道。",
      rumorTemplate: "{district}一带听说熊山口又加了私税，驮队宁可绕道也不愿硬闯。",
      resolveTriggers: ["corridor_brokered", "blockade_lifted"],
    },
    {
      id: "sit_broker_truce",
      label: "走廊暗契通行",
      durationDays: 5,
      priceMod: { all: 0.94, medicine: 0.92 },
      promptHint: "黑白两道在狼曲与熊山口之间各收各的份子钱，商路反倒比官道还顺畅。",
      rumorTemplate: "有人给土司府和黑风寨搭了暗桥，{district}过货只要按暗账抽水，两边都不拦路。",
      resolveTriggers: [],
    },
  ],

  // ── 局势枢纽实体（ARC-5 核心表）────────────────────────────────────
  situationHubs: [
    {
      id: LANGQU_CORRIDOR_HUB_ID,
      name: "狼曲与熊山口走走廊",
      shortName: "狼曲熊山走廊",
      anchorDistrict: "大草甸",
      corridorDistricts: ["打箭炉", "鱼定村", "鱼定土司", "大草甸", "玉泉寨", "黑风寨"],
      badgeDistricts: ["大草甸", "鱼定村", "玉泉寨", "打箭炉", "鱼定土司", "黑风寨"],
      factions: [
        "鱼定土司府",
        "黑风寨",
        "玉泉寨",
        "打箭炉",
        "康巴马帮",
        "康巴武盟",
        "跑马山",
      ],
      rivalPairs: [
        ["鱼定土司府", "黑风寨"],
        ["鱼定土司府", "玉泉寨"],
        ["鱼定土司府", "鱼定村"],
      ],
      blockageSituations: ["sit_road_blockade", "sit_corridor_toll", "sit_herb_shortage", "sit_jianghu_alert"],
      caravanSquadId: "sq_chama_caravan",

      // 涉事势力与阵营对比（供大地图徽章与简报直读）
      sides: [
        {
          id: "side_tusi_toll",
          label: "税卡官道派",
          factions: ["鱼定土司府", "打箭炉"],
          stance: "借熊山口设卡抽厘，把控茶盐药材过境定价权",
        },
        {
          id: "side_langqu_outlaw",
          label: "狼曲草莽与牧户",
          factions: ["黑风寨", "玉泉寨"],
          stance: "扼守狼曲河谷暗道，顶回三成私税与封卡查抄",
        },
        {
          id: "side_kangba_guild",
          label: "康巴商武两道",
          factions: ["康巴马帮", "康巴武盟", "跑马山"],
          stance: "赶跑马会期前急着走货通马，谁让道通便买谁的账",
        },
      ],

      // 关键在籍人物（全部取自 RESIDENT_NPCS，用于死亡/离线/不在籍过滤）
      actors: [
        { npcId: "resident_luofusheng", name: "管家·陆福生", faction: "鱼定土司府", district: "鱼定土司", role: "税卡主事" },
        { npcId: "resident_basang", name: "巴桑", faction: "黑风寨", district: "黑风寨", role: "狼曲寨主" },
        { npcId: "resident_danzeng", name: "丹增", faction: "玉泉寨", district: "玉泉寨", role: "牧户头人" },
        { npcId: "resident_lancuo", name: "锅庄大掌柜兰措", faction: "打箭炉", district: "打箭炉", role: "锅庄财东" },
        { npcId: "resident_zhaba", name: "康巴总教头·扎巴", faction: "康巴武盟", district: "打箭炉", role: "护商武首" },
        { npcId: "resident_zongka", name: "调停客宗喀", faction: "康巴马帮", district: "打箭炉", role: "暗盘保人" },
      ],

      // 确定性阶段状态机
      stages: [
        { id: "dormant", label: "暗流潜伏", severity: "calm", summary: "熊山口税卡与狼曲游哨暂相安无事，商队尚可照常穿行。" },
        { id: "friction", label: "设卡抽厘", severity: "watch", summary: "熊山口加收过境私税，狼曲河谷游哨收紧，脚商开始绕路。" },
        { id: "chokepoint", label: "走廊扼喉", severity: "tense", summary: "熊山官道与狼曲暗道双双卡死，打箭炉茶药滞留、玉泉寨草料吃紧。" },
        { id: "flashpoint", label: "一触即发", severity: "critical", summary: "土司巡山兵与黑风游骑隔草甸对峙，随时火并封死整条走廊。" },
        { id: "resolved", label: "尘埃落定", severity: "settled", summary: "走廊格局暂已拍板，各方按新规行事。" },
      ],

      // 张力/商路通阻阈值、窗口期与冷静期
      thresholds: {
        tensionFriction: 45,
        tensionChokepoint: 65,
        tensionFlashpoint: 80,
        blockageFriction: 30,
        blockageChokepoint: 55,
        blockageFlashpoint: 75,
        durationDays: 10,
        cooldownDays: 5,
      },

      // 四条玩家介入路线（三条常规 + 第四条野路子 o_player_broker）
      options: [
        {
          id: "o_tusi_enforce",
          label: "替土司府押卡立威",
          kind: "regular",
          category: "faction",
          factions: ["鱼定土司府", "打箭炉"],
          requiredActors: ["resident_luofusheng"],
          optionalActors: ["resident_lancuo"],
          requirements: {
            minFactionRep: { 鱼定土司府: 10 },
          },
          summary: "帮陆福生稳住熊山口税卡、压住狼曲游哨，坐实官道抽厘规矩，换土司府与炉城锅庄人情。",
          effects: {
            rep: { 鱼定土司府: 14, 打箭炉: 6, 黑风寨: -12, 玉泉寨: -8 },
            power: { 鱼定土司府: 6, 黑风寨: -8 },
            tension: [["鱼定土司府", "黑风寨", -10], ["鱼定土司府", "玉泉寨", 6]],
            clearSituations: ["sit_road_blockade"],
            addSituations: ["sit_corridor_toll"],
            silverDelta: 20,
            resolutionLabel: "土司押卡控盘",
            eventTemplate: "少侠替鱼定土司府押住熊山口税卡，逼退狼曲游哨，走廊改按官道新税放行。",
          },
        },
        {
          id: "o_langqu_raid",
          label: "随狼曲好汉夜掀熊山卡",
          kind: "regular",
          category: "martial",
          factions: ["黑风寨", "玉泉寨"],
          requiredActors: ["resident_basang"],
          optionalActors: ["resident_danzeng"],
          requirements: {
            minStat: { 体魄: 6 },
          },
          summary: "趁夜同巴桑摸上熊山口拔掉私税哨卡，放开狼曲牧道与药材通道，与土司府撕破脸。",
          effects: {
            rep: { 黑风寨: 15, 玉泉寨: 10, 鱼定土司府: -16 },
            power: { 黑风寨: 6, 鱼定土司府: -10 },
            tension: [["鱼定土司府", "黑风寨", 14], ["鱼定土司府", "玉泉寨", -4]],
            clearSituations: ["sit_road_blockade", "sit_corridor_toll", "sit_herb_shortage"],
            addSituations: [],
            silverDelta: 0,
            resolutionLabel: "夜掀税卡破关",
            eventTemplate: "少侠随狼曲好汉夜掀熊山口私税卡，土司巡兵折损退守，牧道与山货通道暂得喘息。",
          },
        },
        {
          id: "o_caravan_escort",
          label: "携康巴马帮与武盟强开茶马道",
          kind: "regular",
          category: "trade",
          factions: ["康巴马帮", "康巴武盟", "跑马山"],
          requiredActors: ["resident_zhaba"],
          optionalActors: ["resident_lancuo", "resident_danzeng"],
          requirements: {
            minStat: { 魅力: 5 },
            minSilver: 60,
          },
          summary: "请扎巴挂康巴武盟镖旗、贴银打点马帮脚程，赶在跑马山会期前硬压两头让开商路。",
          effects: {
            rep: { 康巴马帮: 14, 康巴武盟: 12, 跑马山: 10, 打箭炉: 6 },
            power: { 康巴武盟: 4 },
            tension: [["鱼定土司府", "黑风寨", -8], ["鱼定土司府", "玉泉寨", -8]],
            clearSituations: ["sit_road_blockade", "sit_corridor_toll", "sit_herb_shortage"],
            addSituations: [],
            silverDelta: -60,
            resolutionLabel: "武盟护驮开道",
            eventTemplate: "少侠贴银请动康巴武盟与康巴马帮联手护驮，在跑马山会期前硬生生踏通熊山茶马道。",
          },
        },
        {
          id: "o_player_broker",
          label: "两头搭桥·暗吃走廊抽水",
          kind: "broker",
          category: "broker",
          factions: ["鱼定土司府", "黑风寨", "玉泉寨", "打箭炉", "康巴马帮"],
          requiredActors: ["resident_luofusheng", "resident_basang"],
          optionalActors: ["resident_zongka", "resident_lancuo", "resident_danzeng"],
          requirements: {
            minStat: { 智谋: 6 },
            minEitherRep: [
              { faction: "鱼定土司府", value: 0 },
              { faction: "黑风寨", value: 0 },
            ],
          },
          brokerConfig: {
            defaultMode: "dual_cut",
            modes: {
              dual_cut: {
                label: "阴阳暗账·两头抽水",
                baseCutSilver: 45,
                optionalActorBonusSilver: 10,
                rep: { 鱼定土司府: 5, 黑风寨: 5, 康巴马帮: 8, 打箭炉: 6, 玉泉寨: 4 },
                tensionDelta: -18,
                summary: "拿陆福生私抽三成税的账底压官道、拿打箭炉急货现银喂黑风寨，定下官一成、山半成、你落半成的阴阳暗账。",
              },
              bridge_truce: {
                label: "保人牵线·分账借道",
                baseCutSilver: 25,
                optionalActorBonusSilver: 8,
                rep: { 鱼定土司府: 8, 黑风寨: 8, 玉泉寨: 8, 康巴马帮: 10 },
                tensionDelta: -24,
                summary: "居中作保把土司府管控药材折进狼曲暗道分账，少吃一口抽水换黑白两道各欠你一笔人情。",
              },
            },
          },
          summary: "不站官道也不替山寨卖命，拿两家软肋与打箭炉急货撮合阴阳暗账——两边分钱让道，你居中吃抽水。",
          effects: {
            rep: { 鱼定土司府: 5, 黑风寨: 5, 康巴马帮: 8, 打箭炉: 6, 玉泉寨: 4 },
            power: {},
            tension: [["鱼定土司府", "黑风寨", -18], ["鱼定土司府", "玉泉寨", -12]],
            clearSituations: ["sit_road_blockade", "sit_corridor_toll", "sit_herb_shortage"],
            addSituations: ["sit_broker_truce"],
            silverDelta: 45,
            resolutionLabel: "两头搭桥暗账分利",
            eventTemplate: "少侠在土司府与黑风寨之间牵起阴阳暗账，熊山口与狼曲暗道各收份子放行，走廊商路悄然复通。",
          },
        },
      ],
    },
  ],
};
