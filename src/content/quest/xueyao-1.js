export default { quest: {
  // ── 瑶榻旧寒（雪山派雪瑶床解锁线，设计稿任务二；外客与本门弟子皆可走通） ──
  xueshan_xueyao_jiuhan: {
    id: "xueshan_xueyao_jiuhan",
    type: "QT_FETCH",
    title: "瑶榻旧寒",
    giver: "何雨谢",
    giverId: "resident_heyuxie",
    description: "入冬后雪山派师母何雨谢三十年前在雪瑶床上落下的肺腑旧寒再度发作，案头旧医案记明须以打箭炉烈性藏药配绝顶霜蕊温养瑶榻地脉方能根除。",
    stages: [
      {
        id: "s1_case_notes",
        requireLocation: { district: "雪山派", inner: "内堂" },
        playerHint: "在雪山派内堂向何雨谢取阅案头药炉边的《寒玉温脉旧方》。",
        description: "何雨谢掩口轻咳，指着内堂药炉旁老掌门留下的泛黄旧方，托你下山去打箭炉番市皮毛街请藏医老彭措配一味红景天拙火散，再登顶峰采一株伴冰霜蕊。",
        collect: { item: "寒玉温脉旧方", at: "雪山派·内堂", quality: "白", hint: "内堂药炉旁压着的旧药方抄纸" },
        completionFlag: "quest_xueyao1_rx",
      },
      {
        id: "s2_dajianlu_herb",
        giver: null,
        requireLocation: { district: "打箭炉", inner: "番市皮毛街" },
        playerHint: "将《寒玉温脉旧方》交给打箭炉番市皮毛街坐堂的藏医老彭措，配取雪域红景天拙火散。",
        description: "老彭措对着旧方唏嘘半晌，认出这是当年雪山派救人损己的方子，分文未多收便替你研好一包滚烫赤红的拙火药散。",
        deliver: { item: "寒玉温脉旧方", to: "藏医老彭措" },
        onReach: {
          items: [{ name: "雪域红景天拙火散", fromCatalog: true }],
          factionRep: { 雪山派: 5 },
        },
        completionFlag: "quest_xueyao1_pengcuo",
      },
      {
        id: "s3_summit_frost",
        giver: null,
        requireLocation: { district: "顶峰", inner: "峰道入口" },
        playerHint: "登上雪山顶峰的峰道入口，在背阴冰岩下采摘《千年雪线霜蕊》。",
        description: "罡风如刀，你在冻裂的青石缝间护住那株晶莹如玉的霜蕊连根采入木匣。",
        collect: { item: "千年雪线霜蕊", at: "顶峰·峰道入口", quality: "蓝", hint: "冰岩迎风处那株半透明的霜花蕊" },
        completionFlag: "quest_xueyao1_frost",
      },
      {
        id: "s4_deliver_heyuxie",
        giver: null,
        requireLocation: { district: "雪山派", inner: "内堂" },
        playerHint: "带着采齐的《千年雪线霜蕊》回雪山派内堂交予师母何雨谢。",
        description: "何雨谢服下药引，呼延雪陪侍在侧替师母顺气，沉积三十载的寒意终得纾解。何雨谢感念你奔走风雪，命玄女自此不再拦你进出后山温泉东崖的雪瑶寒榻室。",
        deliver: { item: "千年雪线霜蕊", to: "何雨谢" },
        completionFlag: "quest_xueyao1_done",
        onReach: {
          money: 60,
          factionRep: { 雪山派: 20 },
          favorability: { 何雨谢: 20, 呼延雪: 15, 关晚棠: 10 },
          reputation: 5,
        },
      },
    ],
    rewardText: "后山温泉东壁的雪瑶寒榻室已向你敞开，独卧伐髓或携知己同榻合气皆可自便。",
  },
} };
