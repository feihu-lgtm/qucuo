import { BUILDING_TYPE } from "../buildingType.js";

  // ── 喇嘛庙（6 种，宗教重地；护法禅院、山门施药棚照合稿新增） ──
  // ── 后山平台·跑马大会（总纲 v3 第四章） ──
  // 跑马场挂盛会屏；集市外围挂商行屏，摊位收成一家「跑马集市」。
export const houshan = [
    {
      id: "festival_paoma", name: "跑马大会会场", type: BUILDING_TYPE.FESTIVAL,
      desc: "一年一度的跑马大会：上午跑马、午后射箭、傍晚比武，土司当众看彩。外围集市人挤人，入夜另有文章。",
    },
    {
      id: "market_paoma", name: "跑马集市", type: BUILDING_TYPE.SHOP, shopKey: "跑马集市",
      desc: "大会期间才支起来的摊区：锦官商号的舶来货、本地土特产、送姑娘的小礼物、吃食药品，一摊挨一摊。",
    },
    // #752 U8 会场扩建（设计稿 2.1 原样）：服务建筑先挂牌、服务流程在 U10 经公共
    // 叙事先行通道接线——本单元只落房间/建筑/驻场，不提前写死服务逻辑。
    {
      id: "paoma_stable_feed", name: "马厩后帐", type: BUILDING_TYPE.SHOP,
      desc: "驯马老汉的营生：喂料、钉掌、看马蹄。开赛前几天生意最好，黑豆健蹄料一袋难求。",
    },
    {
      id: "paoma_clinic", name: "达摩义诊棚", type: BUILDING_TYPE.SHOP,
      desc: "喇嘛庙的义诊棚，跌打损伤随来随看，药钱随缘。",
    },
    {
      id: "paoma_games", name: "说书套圈坪", type: BUILDING_TYPE.SHOP,
      desc: "一半说书一半套圈，大人娃儿各得其所。",
    },
    {
      id: "inn_paoma_grand", name: "跑马大客栈", type: BUILDING_TYPE.INN,
      desc: "大会限定的大客栈，房间抢手的很，价钱也随人潮一天一涨。",
    },
    {
      id: "paoma_inn_bath", name: "暖汤浴阁", type: BUILDING_TYPE.SHOP,
      desc: "温泉浴阁，泡一回解三日乏。",
    },
];
