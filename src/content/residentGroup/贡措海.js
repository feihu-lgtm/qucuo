export default { residentGroup: {
贡措海: [
    {
      name: "贡布桑", id: "resident_gongbusang", innerRoom: "湖畔", levelCap: 3,
      brief: "冰湖渔隐，听冰下鱼群辨位，鱼叉即长枪",
      personality: "沉默寡言，与湖为伴，对敬畏湖灵的人格外厚道",
      gender: "男",
      title: "渔隐",
      archetype: "gentle",
      archetypeLabel: "沉默",
      faction: "雪山派（外客）",
      homeDistrict: "贡措海",
      homeResident: true,
      intimacy: { threshold: 60 },
      lifeHistory: "他祖辈都在贡措海边打鱼，能伏在冰面上听出鱼群的方位。一根鱼叉使得出神入化，说叉法就是枪法，都是腕子上的功夫。他打的冰鱼又肥又鲜，却只卖给懂规矩的人——不许在湖边喧哗，不许糟蹋渔获。",
      fullBio: "他祖辈都在贡措海边打鱼，能伏在冰面上听出鱼群的方位。一根鱼叉使得出神入化，说叉法就是枪法，都是腕子上的功夫。他打的冰鱼又肥又鲜，却只卖给懂规矩的人——不许在湖边喧哗，不许糟蹋渔获。",
      likes: "冰洞里头一条鱼出水的响动，湖上的风声",
      hobby: "修鱼叉，补渔网，听冰",
      tradeStyle: "以鱼易物，不懂规矩的给银子也不卖",
      kungfu: {
        school: "冰湖叉法",
        moves: [
          { name: "鱼叉破水", slot: "攻击", effect: "叉出如枪，直奔要害", desc: "叉出如枪，直奔要害" },
          { name: "冰面磐石", slot: "防御", effect: "双脚钉在冰上，不动如山", desc: "双脚钉在冰上，不动如山" },
          { name: "听风辨位", slot: "回气", effect: "耳听八方，未卜先知般侧身", desc: "耳听八方，未卜先知般侧身" },
          { name: "湖灵庇佑", slot: "状态", effect: "气息与湖相合，绵绵不绝", desc: "气息与湖相合，绵绵不绝" }
        ],
      },
      carry: [
        { name: "狼骨匕", category: "weapon", quality: "绿" },
        { name: "雪豹裘", category: "armor", quality: "紫" },
        { name: "虎乳牙", category: "accessory", quality: "蓝" },
        { name: "贡措海盐", category: "misc", quality: "蓝" },
        { name: "青稞酒", category: "misc", quality: "白" },
        { name: "风干牦牛肉", category: "misc", quality: "白" },
        { name: "雪山野蜂蜜", category: "misc", quality: "绿" },
      ],
      stealables: {
        equipment: [
          { name: "狼骨匕", quality: "绿", desc: "听冰叉鱼的鱼叉", slot: "equipment" }
        ],
        sundries: [
          { name: "贡措海盐", category: "misc", quality: "白", slot: "bag", desc: "贡措海盐——贴身收着的杂项" },
          { name: "青稞酒", category: "misc", quality: "白", slot: "bag", desc: "青稞酒——贴身收着的杂项" },
          { name: "风干牦牛肉", category: "misc", quality: "白", slot: "bag", desc: "风干牦牛肉——贴身收着的杂项" }
        ],
      },
    },
  ]
} };
