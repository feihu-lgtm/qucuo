// SMITHY-2：十八家铁匠铺货架（2–3 件本地特色兵甲 + 2 种独门锻材）。key 对应建筑 shopKey。
// 孟记铁铺原先五件不在名录的通货名（精铁长剑等）随迁移改为孟记名录货，货架件 100% 在 catalog 白名单内。
// fixedShelf：固定特色货架——不走四池随机铺货（rollShopStock 直接取本表），货架件按 catalog 具名成品出货（倍率/词条/价格齐全）。
// 品阶梯度：新手村与山寨 白/绿/蓝，重镇 蓝/紫，秘境名门只上紫品；红品须自带稀缺矿材定制，不上货架；试刀兵刃只经来信赠出。
import { ITEM_CATEGORY } from "../../rules/economy/equipment.js";

export const shopsSmithy = {
  "孟记铁铺": {
    shopName: "孟记铁铺",
    fixedShelf: true,
    district: "天都镇",
    items: [
      { name: "孟记熟铁朴刀", category: ITEM_CATEGORY.WEAPON, quality: "绿" },
      { name: "孟记镶铁皮甲", category: ITEM_CATEGORY.ARMOR, quality: "蓝" },
      { name: "孟记百炼短剑", category: ITEM_CATEGORY.WEAPON, quality: "紫" },
      { name: "孟记铁铺淬火油", category: ITEM_CATEGORY.MISC, quality: "白" },
      { name: "磨刀青石", category: ITEM_CATEGORY.MISC, quality: "白" },
    ],
  },
  "村东老铁铺": {
    shopName: "村东老铁铺",
    fixedShelf: true,
    district: "鱼定村",
    items: [
      { name: "鱼定改制柴刀", category: ITEM_CATEGORY.WEAPON, quality: "白" },
      { name: "粗铁护腕", category: ITEM_CATEGORY.ARMOR, quality: "绿" },
      { name: "溪口短匕", category: ITEM_CATEGORY.WEAPON, quality: "蓝" },
      { name: "鱼定黑砂磨粉", category: ITEM_CATEGORY.MISC, quality: "白" },
      { name: "回炉熟铁片", category: ITEM_CATEGORY.MISC, quality: "绿" },
    ],
  },
  "武侯造箭坊": {
    shopName: "武侯造箭坊",
    fixedShelf: true,
    district: "打箭炉",
    items: [
      { name: "武侯破甲铁箭", category: ITEM_CATEGORY.WEAPON, quality: "蓝" },
      { name: "精钢重甲", category: ITEM_CATEGORY.ARMOR, quality: "紫" },
      { name: "长柄战刀", category: ITEM_CATEGORY.WEAPON, quality: "紫" },
      { name: "武侯精铁锭", category: ITEM_CATEGORY.MISC, quality: "蓝" },
      { name: "水车锻打钢胚", category: ITEM_CATEGORY.MISC, quality: "紫" },
    ],
  },
  "青莲铸剑坊": {
    shopName: "青莲铸剑坊",
    fixedShelf: true,
    district: "锦官城",
    items: [
      { name: "青莲细剑", category: ITEM_CATEGORY.WEAPON, quality: "蓝" },
      { name: "锦官软剑", category: ITEM_CATEGORY.WEAPON, quality: "紫" },
      { name: "蜀锦剑穗护手", category: ITEM_CATEGORY.ACCESSORY, quality: "蓝" },
      { name: "青莲折叠钢", category: ITEM_CATEGORY.MISC, quality: "紫" },
      { name: "蜀锦护手", category: ITEM_CATEGORY.MISC, quality: "蓝" },
    ],
  },
  "江岸船铁铺": {
    shopName: "江岸船铁铺",
    fixedShelf: true,
    district: "雅江",
    items: [
      { name: "三股鱼叉", category: ITEM_CATEGORY.WEAPON, quality: "蓝" },
      { name: "防潮油布皮甲", category: ITEM_CATEGORY.ARMOR, quality: "蓝" },
      { name: "防滑铁抓钩", category: ITEM_CATEGORY.ACCESSORY, quality: "紫" },
      { name: "防锈桐油漆", category: ITEM_CATEGORY.MISC, quality: "蓝" },
      { name: "沉江旧锚铁", category: ITEM_CATEGORY.MISC, quality: "紫" },
    ],
  },
  "热风黑炉坊": {
    shopName: "热风黑炉坊",
    fixedShelf: true,
    district: "焚风渡",
    items: [
      { name: "西域弯刀", category: ITEM_CATEGORY.WEAPON, quality: "绿" },
      { name: "锯齿毒匕", category: ITEM_CATEGORY.WEAPON, quality: "紫" },
      { name: "锁子轻甲", category: ITEM_CATEGORY.ARMOR, quality: "紫" },
      { name: "焚风炽沙", category: ITEM_CATEGORY.MISC, quality: "蓝" },
      { name: "黑市消印酸", category: ITEM_CATEGORY.MISC, quality: "紫" },
    ],
  },
  "红铜藏刀坊": {
    shopName: "红铜藏刀坊",
    fixedShelf: true,
    district: "丹霞城",
    items: [
      { name: "丹霞藏刀", category: ITEM_CATEGORY.WEAPON, quality: "蓝" },
      { name: "鎏金铜护心镜", category: ITEM_CATEGORY.ARMOR, quality: "紫" },
      { name: "松石嵌柄短刃", category: ITEM_CATEGORY.WEAPON, quality: "紫" },
      { name: "丹霞红铜", category: ITEM_CATEGORY.MISC, quality: "蓝" },
      { name: "高原牦牛筋", category: ITEM_CATEGORY.MISC, quality: "紫" },
    ],
  },
  "天铁矿炉坊": {
    shopName: "天铁矿炉坊",
    fixedShelf: true,
    district: "琼隆古墟",
    items: [
      { name: "陨铁短矛", category: ITEM_CATEGORY.WEAPON, quality: "紫" },
      { name: "古象雄天铁护符", category: ITEM_CATEGORY.ACCESSORY, quality: "紫" },
      { name: "天铁陨屑", category: ITEM_CATEGORY.MISC, quality: "紫" },
      { name: "古象雄矿渣", category: ITEM_CATEGORY.MISC, quality: "紫" },
    ],
  },
  "甲仗库外坊": {
    shopName: "甲仗库外坊",
    fixedShelf: true,
    district: "鱼定土司",
    items: [
      { name: "制式马刀", category: ITEM_CATEGORY.WEAPON, quality: "蓝" },
      { name: "土司长枪", category: ITEM_CATEGORY.WEAPON, quality: "蓝" },
      { name: "镶铁皮甲", category: ITEM_CATEGORY.ARMOR, quality: "蓝" },
      { name: "官造熟铁片", category: ITEM_CATEGORY.MISC, quality: "蓝" },
      { name: "土司马镫", category: ITEM_CATEGORY.MISC, quality: "蓝" },
    ],
  },
  "马帮大车铁棚": {
    shopName: "马帮大车铁棚",
    fixedShelf: true,
    district: "大草甸",
    items: [
      { name: "护商短弩", category: ITEM_CATEGORY.WEAPON, quality: "绿" },
      { name: "长马鞭铁头", category: ITEM_CATEGORY.WEAPON, quality: "蓝" },
      { name: "防风铁火折", category: ITEM_CATEGORY.ACCESSORY, quality: "白" },
      { name: "康巴冷锻条", category: ITEM_CATEGORY.MISC, quality: "绿" },
      { name: "马掌铁钉", category: ITEM_CATEGORY.MISC, quality: "白" },
    ],
  },
  "伏魔铜铁作": {
    shopName: "伏魔铜铁作",
    fixedShelf: true,
    district: "喇嘛庙",
    items: [
      { name: "降魔铜杵", category: ITEM_CATEGORY.WEAPON, quality: "蓝" },
      { name: "转经筒护腕", category: ITEM_CATEGORY.ARMOR, quality: "蓝" },
      { name: "避邪铜镜", category: ITEM_CATEGORY.ACCESSORY, quality: "蓝" },
      { name: "圣火熟铜", category: ITEM_CATEGORY.MISC, quality: "蓝" },
      { name: "伏魔刻纹片", category: ITEM_CATEGORY.MISC, quality: "蓝" },
    ],
  },
  "西域铁砧炉": {
    shopName: "西域铁砧炉",
    fixedShelf: true,
    district: "天龙营",
    items: [
      { name: "重型陌刀", category: ITEM_CATEGORY.WEAPON, quality: "紫" },
      { name: "铁骨大盾", category: ITEM_CATEGORY.ARMOR, quality: "紫" },
      { name: "百炼寒铁块", category: ITEM_CATEGORY.MISC, quality: "紫" },
      { name: "军用牛皮绑带", category: ITEM_CATEGORY.MISC, quality: "紫" },
    ],
  },
  "赤炉铸铜坊": {
    shopName: "赤炉铸铜坊",
    fixedShelf: true,
    district: "广汉",
    items: [
      { name: "青铜古剑", category: ITEM_CATEGORY.WEAPON, quality: "紫" },
      { name: "青铜面具护额", category: ITEM_CATEGORY.ARMOR, quality: "紫" },
      { name: "古蜀赤铜锭", category: ITEM_CATEGORY.MISC, quality: "紫" },
      { name: "青铜范模砂", category: ITEM_CATEGORY.MISC, quality: "紫" },
    ],
  },
  "千机淬铁坊": {
    shopName: "千机淬铁坊",
    fixedShelf: true,
    district: "蜀南唐堡",
    items: [
      { name: "折叠机括弩", category: ITEM_CATEGORY.WEAPON, quality: "紫" },
      { name: "机关手套", category: ITEM_CATEGORY.ARMOR, quality: "紫" },
      { name: "紫檀机括芯", category: ITEM_CATEGORY.MISC, quality: "紫" },
      { name: "精钢发条", category: ITEM_CATEGORY.MISC, quality: "紫" },
    ],
  },
  "银鳞锻银坊": {
    shopName: "银鳞锻银坊",
    fixedShelf: true,
    district: "雾隐寨",
    items: [
      { name: "苗银软鞭", category: ITEM_CATEGORY.WEAPON, quality: "紫" },
      { name: "防毒银护指", category: ITEM_CATEGORY.ACCESSORY, quality: "紫" },
      { name: "五灵银砂", category: ITEM_CATEGORY.MISC, quality: "紫" },
      { name: "试毒纯银针", category: ITEM_CATEGORY.MISC, quality: "紫" },
    ],
  },
  "寒泉淬剑庐": {
    shopName: "寒泉淬剑庐",
    fixedShelf: true,
    district: "雪山派",
    items: [
      { name: "寒铁长剑", category: ITEM_CATEGORY.WEAPON, quality: "紫" },
      { name: "雪蚕丝护腕", category: ITEM_CATEGORY.ARMOR, quality: "紫" },
      { name: "雪线寒铁", category: ITEM_CATEGORY.MISC, quality: "紫" },
      { name: "寒泉淬冰晶", category: ITEM_CATEGORY.MISC, quality: "紫" },
    ],
  },
  "打铁坡铁作坊": {
    shopName: "打铁坡铁作坊",
    fixedShelf: true,
    district: "黑风寨",
    items: [
      { name: "厚背鬼头刀", category: ITEM_CATEGORY.WEAPON, quality: "蓝" },
      { name: "红缨铁枪", category: ITEM_CATEGORY.WEAPON, quality: "绿" },
      { name: "带刺铁护肩", category: ITEM_CATEGORY.ARMOR, quality: "蓝" },
      { name: "黑风粗钢", category: ITEM_CATEGORY.MISC, quality: "绿" },
      { name: "土烧淬火酒", category: ITEM_CATEGORY.MISC, quality: "白" },
    ],
  },
  "寨门铁作棚": {
    shopName: "寨门铁作棚",
    fixedShelf: true,
    district: "玉泉寨",
    items: [
      { name: "猎山短叉", category: ITEM_CATEGORY.WEAPON, quality: "绿" },
      { name: "防狼铁套袖", category: ITEM_CATEGORY.ARMOR, quality: "绿" },
      { name: "山民短弓", category: ITEM_CATEGORY.WEAPON, quality: "蓝" },
      { name: "玉泉山矿铁", category: ITEM_CATEGORY.MISC, quality: "白" },
      { name: "山泉磨石", category: ITEM_CATEGORY.MISC, quality: "绿" },
    ],
  },
};
