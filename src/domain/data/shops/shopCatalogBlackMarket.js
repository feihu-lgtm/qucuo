import { ITEM_CATEGORY } from "../../rules/economy/equipment.js";

// 三大黑市货单（设计稿 §6.3/6.4/6.5）：nightOnly=子夜鬼灯孤品（酉时至寅初才开柜）。
// 表里双轨名经 mapDualShopItems 映射，同物同效。
export const shopsBlackMarket = {
  渡鸦暗市: {
    shopName: "渡鸦暗市",
    sellCoef: 1.5, // 折合原买价 75%
    items: [
      { name: "假死药", category: ITEM_CATEGORY.MISC, quality: "蓝" },
      { name: "黑曜石手串", category: ITEM_CATEGORY.ACCESSORY, quality: "紫" },
      { name: "百炼苗刀", category: ITEM_CATEGORY.WEAPON, quality: "紫" },
      { name: "三息醉香粉", category: ITEM_CATEGORY.MISC, quality: "蓝" },
      { name: "天竺暖肌膏", category: ITEM_CATEGORY.MISC, quality: "蓝" },
      { name: "缅铜驱蛇双铃", category: ITEM_CATEGORY.MISC, quality: "蓝" },
      { name: "雪域红景天拙火散", category: ITEM_CATEGORY.MISC, quality: "蓝" },
      { name: "掘藏天铁短橛", category: ITEM_CATEGORY.MISC, quality: "蓝" },
      { name: "百花软筋粉", category: ITEM_CATEGORY.MISC, quality: "蓝" },
      { name: "素银易容粉盒", category: ITEM_CATEGORY.MISC, quality: "绿" },
      { name: "孔雀胆封喉吹箭", category: ITEM_CATEGORY.WEAPON, quality: "紫", nightOnly: true, stock: 1 },
      { name: "天竺双身古铜擦擦", category: ITEM_CATEGORY.MISC, quality: "紫", nightOnly: true, stock: 1 },
    ],
    bundle: { name: "缅北油纸包", price: 38, weights: { 绿: 25, 蓝: 55, 紫: 17, 乌龙: 3 } },
  },
  桥洞鬼灯市: {
    shopName: "桥洞鬼灯市",
    sellCoef: 1.6, // 80%
    items: [
      { name: "铁蒺藜暗器", category: ITEM_CATEGORY.WEAPON, quality: "绿" },
      { name: "见血封喉毒粉", category: ITEM_CATEGORY.MISC, quality: "蓝" },
      { name: "黑铁短戟", category: ITEM_CATEGORY.WEAPON, quality: "绿" },
      { name: "来路不明的玉佩", category: ITEM_CATEGORY.ACCESSORY, quality: "紫" },
      { name: "北衙空白路引", category: ITEM_CATEGORY.MISC, quality: "蓝" },
      { name: "蜀宫秘戏古卷", category: ITEM_CATEGORY.MISC, quality: "紫" },
      { name: "双鱼暖玉佩", category: ITEM_CATEGORY.ACCESSORY, quality: "蓝" },
      { name: "鹅梨帐中香饼", category: ITEM_CATEGORY.MISC, quality: "蓝" },
      { name: "蝉翼走水夜行衣", category: ITEM_CATEGORY.ARMOR, quality: "蓝" },
      { name: "乌金开锁钢丝囊", category: ITEM_CATEGORY.MISC, quality: "蓝" },
      { name: "抄家软猬内甲", category: ITEM_CATEGORY.ARMOR, quality: "紫", nightOnly: true, stock: 1 },
      { name: "汉宫龙凤暖玉枕", category: ITEM_CATEGORY.MISC, quality: "橙", nightOnly: true, stock: 1 },
    ],
    bundle: { name: "抄家封条匣", price: 55, weights: { 蓝: 60, 紫: 33, 橙: 4, 乌龙: 3 } },
  },
  九袋鬼墟: {
    shopName: "九袋鬼墟",
    sellCoef: 1.8, // 90% 全图最高销赃点
    items: [
      { name: "雪瑶温玉引", category: ITEM_CATEGORY.MISC, quality: "紫" },
      { name: "古蜀裂云青铜戈", category: ITEM_CATEGORY.WEAPON, quality: "紫" },
      { name: "百衲藏锋软藤甲", category: ITEM_CATEGORY.ARMOR, quality: "蓝" },
      { name: "假死药", category: ITEM_CATEGORY.MISC, quality: "蓝" },
      { name: "百花净毒露", category: ITEM_CATEGORY.MISC, quality: "蓝" },
      { name: "天竺暖肌膏", category: ITEM_CATEGORY.MISC, quality: "蓝" },
      { name: "雪域红景天拙火散", category: ITEM_CATEGORY.MISC, quality: "蓝" },
      { name: "桃花鱼鳔换颜胶", category: ITEM_CATEGORY.MISC, quality: "蓝" },
      { name: "西域锁脉金丝软绳", category: ITEM_CATEGORY.MISC, quality: "蓝" },
      { name: "蜀宫秘戏古卷", category: ITEM_CATEGORY.MISC, quality: "紫" },
      { name: "双鱼暖玉佩", category: ITEM_CATEGORY.ACCESSORY, quality: "蓝" },
      { name: "北衙空白路引", category: ITEM_CATEGORY.MISC, quality: "蓝" },
      { name: "叫花百草跌打泥", category: ITEM_CATEGORY.MISC, quality: "绿" },
      { name: "摸金犀角照影灯", category: ITEM_CATEGORY.MISC, quality: "蓝" },
      { name: "八荒残页·打狗古谱", category: ITEM_CATEGORY.MISC, quality: "橙", nightOnly: true, stock: 1 },
      { name: "血刀断魂古刃", category: ITEM_CATEGORY.WEAPON, quality: "橙", nightOnly: true, stock: 1 },
      { name: "阴阳龙凤交泰宝鉴", category: ITEM_CATEGORY.MISC, quality: "橙", nightOnly: true, stock: 1 },
      { name: "千年雪莲回天丹", category: ITEM_CATEGORY.MISC, quality: "橙", nightOnly: true, stock: 1 },
    ],
    bundle: { name: "九袋叫花泥团", price: 88, weights: { 蓝: 35, 紫: 50, 橙: 12, 乌龙: 3 } },
  },
  摸骨换皮寮: {
    shopName: "摸骨换皮寮",
    sellCoef: 1.8,
    items: [
      { name: "桃花鱼鳔换颜胶", category: ITEM_CATEGORY.MISC, quality: "蓝" },
      { name: "黑市压胜铜筹", category: ITEM_CATEGORY.MISC, quality: "蓝" },
      { name: "叫花百草跌打泥", category: ITEM_CATEGORY.MISC, quality: "绿" },
    ],
    bundle: { name: "九袋叫花泥团", price: 88, weights: { 蓝: 35, 紫: 50, 橙: 12, 乌龙: 3 } },
  },
};

// 店信物 → 店：持信物/贵宾旗/灰道恶名享 85 折（设计稿 §6.2.1）
export const BM_TOKEN_ITEM = { 渡鸦暗市: "渡鸦黑羽", 桥洞鬼灯市: "缺角半文钱", 九袋鬼墟: "破碗莲花签", 摸骨换皮寮: "破碗莲花签" };
export const BM_VIP_FLAG = { 渡鸦暗市: "tiandu_bm_vip", 桥洞鬼灯市: "huanhua_vip_patron", 九袋鬼墟: "blackmarket_1_powancangjin", 摸骨换皮寮: "blackmarket_1_powancangjin" };
