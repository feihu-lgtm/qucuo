export default { district: {
大草甸: {
    anchor: "草甸边缘",
    rooms: {
      草甸边缘: {
        x: 0, y: 0,
        desc: "夹在鹰曲与狼曲之间的莽莽荒野入口，地貌开阔、视线通透。",
        exits: { n: "熊山口", s: "草甸深处", e: "断鞍古驿" },
      },
      断鞍古驿: {
        x: 1, y: 0,
        desc: "歪斜的旧驿旗柱旁露出一截塌棚石阶，地下粮窖风声呼啸，不时有持刀江湖客钻出暗洞。",
        exits: { d: "古驿炙棚",  w: "草甸边缘" },
        buildingId: "dacaodian_duanan_post",
      },
    "古驿炙棚": {
      x: 5, y: 4,
      desc: "古驿旁的炙烤棚，炭烤架横在火槽上，串好的肉在炭火上滋滋冒油，油滴落进炭里腾起一阵糊辣的香。",
      exits: { u: "断鞍古驿" },
      buildingId: "kitchen_duanan",
    },

      血刀营地: {
        x: -1, y: 1,
        desc: `　　草甸深处往西三里，土色忽然变了。不是黑土，是红的，像被血浸透了又晒干，反复浸反复晒，晒到最后连草也不肯长。
　　废弃的猎户营地改成了屠宰场。木桩上挂着风干的肉条，分不清是兽还是别的什么。地上插着十几把刀，每把刀柄都缠着发黑的布条——那是血干透之后的颜色。空气里铁锈味重得呛人。`,
        exits: { e: "草甸深处" },
        buildingId: "wuguan_xuedao",
        residentNpcName: "厉天行",
      },
      草甸深处: {
        x: 0, y: 1,
        desc: "生态遭遇最密集区域，村1/村4/玉泉寨任务二均在此路段。莽草深处伏着一头银灰独眼的巨狼。",
        residentNpcName: "狼王", // 咬死管家独子的那头独眼狼王盘踞于此
        exits: { n: "草甸边缘", w: "血刀营地" },
      },
      熊山口: {
        x: 0, y: -1,
        desc: "鱼定村通往大草甸的岔路口，土司府管家常设卡处。",
        exits: { d: "熊山口·陶罐灶",  s: "草甸边缘", n: "温泉" },
      },
    "熊山口·陶罐灶": {
      x: 4, y: 4,
      desc: "熊山口的石垒灶棚，老陶炖罐在炭火上咕嘟作响，罐里老汤养了不知多少年，肉香混着草场的奶腥气。",
      exits: { u: "熊山口" },
      buildingId: "kitchen_xiongshankou",
    },

      温泉: {
        x: 0, y: -2,
        desc: "熊山温泉，吊睛虎王刷新点，虎胆三重门核心场景。",
        residentNpcName: "虎王", // 吊睛白额虎王镇守温泉
        exits: { s: "熊山口" },
        // 双 flag 任一即解锁：村5「老猎户给熊山手绘地图」设 unlock_xiongshan_wenquan，
        // 后续弓胎任务设 hunter_hand_drawn_map。此前房间只认后者，导致拿了地图却没做
        // 弓胎任务的玩家温泉永远锁着（弓胎任务文案自己都写"熊山手绘地图已解锁此隐藏房间"，
        // 设计意图本就是地图解锁）。改认任意一个，兼容两种存档。
        unlockCondition: { type: "anyFlag", flags: ["unlock_xiongshan_wenquan", "hunter_hand_drawn_map"] },
      },
    },
  }
} };
