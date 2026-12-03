import { makeNamedItem } from "../../domain/data/items/catalog.js";
import { questPropHolder } from "../npc/exchange.js";
import { buildShopInventory } from "../../domain/data/shops/qucuoShops.js";
import { discountedBuyPrice } from "../../domain/rules/economy/equipment.js";
import { factionRepCoef, factionRepOf, grantFactionRep } from "../../domain/rules/economy/factionRep.js";
import { getBuildingIdForInnerRoom } from "../../domain/rules/map/innerMap.js";
import { SECT_MEMBER_FLAGS } from "../../domain/rules/character/factionEntry.js";
import { NOTE_SOURCE } from "../../domain/rules/memory/note.js";
import { selectEffectiveStats } from "../stats/logic.js";

// 势力商店：货池按该势力声誉定货色和价钱。
// ≤-60 拒售；-59~-20 只卖 hostileQualities 品阶、加价两成（hostileClosed 的铺面直接闭门）；
// 其余按势力声誉折扣，minRep 未到的货不摆出来；member 货只卖本门弟子，limitOnce 货买过一次即撤柜（记在 flags）。
// limitOnce 为 true 按货名记，为字符串则同组货共享一条标记——买走一件同组全撤柜（二选一秘货）。
// deepCoef 可再压一层深交折扣：rep 到档直接用它的价（如天龙军需坊 rep100 → 0.7）。
// 额外两个可选门槛：closedBelowRep 声誉未到的铺面直接闭门（如秘珍坊）；coldItems 冷淡（-19~-1）只摆这几味清水货；
// hostileItems 则把交恶档按名字限货（不写就走 hostileQualities 品阶过滤）。
// limit: n 的货每局限卖 n 件。
const FACTION_SHOPS = {
  唐门暗器: {
    faction: "唐门", idPrefix: "tangmen_purchase",
    outlets: { tangmen_shop: "outer", sectshop_tangmen: "vault" },
    nowhere: "须到锦官城唐门暗器铺或蜀南唐堡内库才能买暗器。",
    banned: "唐门已把你记上黑账，哪处铺面都不卖你东西。",
    hostileClosed: { vault: "内库铁门紧闭，守库子弟说你如今不便进来。" },
    hostileQualities: ["绿"],
    // 合稿「唐门·七、1」加分行为 1：暗器铺/唐堡内库累计大额消费，每满 300 两 +3，上限 3 次。
    spendBonus: { per: 300, rep: 3, times: 3 },
  },
  // 欢喜堂库房（P2-8）：购买制照青城——声誉门槛+银两；交恶只摆绿品加价，死敌拒售。
  欢喜库房: {
    faction: "欢喜教", idPrefix: "huanxi_purchase",
    outlets: { chest_xianghangkufang: "vault" },
    nowhere: "须到天都镇欢喜堂库房才能买欢喜教的香料秘货。",
    banned: "守库香女收了灯：「欢喜教不做死敌的生意。」",
    hostileClosed: {},
    hostileQualities: ["绿"],
  },
  青城商坊: {
    faction: "青城派", idPrefix: "qingcheng_purchase",
    outlets: { sectshop_yajiang: "vault" },
    nowhere: "须到青城山三清玄阁才能买青城商坊的货。",
    banned: "持堂道人横剑拦在阁前：「青城山门不做你的生意。」",
    hostileClosed: {},
    hostileQualities: ["白", "绿"],
  },
  峨眉坊: {
    faction: "峨眉派", idPrefix: "emei_purchase",
    outlets: { sectshop_emei: "vault" },
    nowhere: "须到锦官城峨眉剑庐后院的锻簪坊才能买峨眉坊的货。",
    banned: "簪娘冷言：「峨眉的铁，不沾脏手。」",
    hostileClosed: {},
    hostileQualities: ["绿"],
  },
  // 五仙教两家铺面共用五仙教声誉：百蛊房平常有门有脸，秘珍坊要声誉 ≥40 才开门（合稿 6.2）；
  // 交恶未至死敌（-59~-20）照 hostileQualities 摆白绿并加价，冷淡（-19~-1）只摆 coldItems 两味清水药。
  五仙百蛊房: {
    faction: "五仙教", idPrefix: "wuxian_purchase",
    outlets: { medicine_wuxian: "outer" },
    nowhere: "须到雾隐寨百蛊药房才能买五仙教的蛊药。",
    banned: "阿萝把陶罐往柜台上一磕：「五仙教的药，不卖仇人。」",
    hostileClosed: {},
    hostileQualities: ["白", "绿"],
    coldItems: ["清瘴丸", "蛇药粉"],
  },
  五仙秘珍坊: {
    faction: "五仙教", idPrefix: "wuxian_purchase",
    outlets: { sectshop_wuxian: "vault" },
    nowhere: "须到雾隐寨百蛊湿廊尽头的秘珍坊才能买五仙教的秘货。",
    banned: "守廊弟子收刀入鞘：「秘珍坊不做死敌的生意。」",
    closedBelowRep: { rep: 40, text: "秘珍坊的暗门纹丝不动——你在五仙教的名声还不够进这间门。" },
    hostileClosed: { vault: "秘珍坊的暗门紧闭，廊下灯笼全灭。" },
    hostileQualities: [],
  },
  // 喇嘛庙达摩药堂（合稿「喇嘛庙·六、3」）：交恶（-59~-20）加价两成、只留前 3 味保命药，≤-60 拒售。
  达磨药堂: {
    faction: "喇嘛庙", idPrefix: "lama_purchase",
    outlets: { medicine_lama: "outer" },
    nowhere: "须到喇嘛庙达摩药堂才能买藏药。",
    banned: "山门护法僧横杵拦路：「施主与喇嘛庙结怨太深，请下山。」",
    hostileClosed: {},
    hostileQualities: [],
    hostileItems: ["高原酥油膏", "藏青稞健脾散", "藏红花活血丸"],
    // 合稿「喇嘛庙·七、2」加分行为 2：旅途中采得的雪莲平价售予药堂 +6（+5~8 取中值）。
    sellRep: { items: ["雪莲幼苗", "寒泉雪莲"], rep: 6 },
  },
  // 玉泉茶马货栈（玉泉寨）：对外的茶马铺面，交恶至敌对（-59~-20）只摆白品日用并加价，
  // 冷淡（-19~-1）只剩炒面粪饼；深交折扣走 factionRepCoef 通用档（rep80 → 0.75，近似合稿 140→0.7）。
  玉泉货栈: {
    faction: "玉泉寨", idPrefix: "yuquan_purchase",
    outlets: { shop_yuquan: "outer" },
    nowhere: "须到玉泉寨的茶马货栈才能买寨里的货。",
    banned: "掌柜把茶砖往货架里一推：「玉泉寨不做死敌的生意。」",
    hostileClosed: {},
    hostileQualities: ["白"],
    coldItems: ["狼曲酥油炒面", "牦牛粪饼"],
  },
  三星分舵商坊: {
    faction: "丐帮三星分舵", idPrefix: "gaibang_purchase",
    outlets: { sectshop_gaibang: "vault" },
    nowhere: "须到广汉破庙粥棚后耳房的分舵义坊才能买丐帮的货。",
    banned: "白婶拎起大汤勺：「分舵不做你的生意，走吧。」",
    hostileClosed: {},
    hostileQualities: ["白", "绿", "蓝"],
  },
  // 鱼定商号（合稿「鱼定村·六、6.2」）：交恶（-59~-20）加价两成、只卖白品基础货，≤-60 拒售。
  鱼定商号: {
    faction: "鱼定村", idPrefix: "yuding_purchase",
    outlets: { shop_yiding: "outer" },
    nowhere: "须到鱼定村的鱼定商号才能买商号的货。",
    banned: "周铭章拱手赔笑，伙计却已把门板上了：「小号今日不做您的生意。」",
    hostileClosed: {},
    hostileQualities: ["白"],
  },
  // 雪山派·门派商坊：隐世门派，货池平常（白绿蓝紫橙按 minRep 阶梯）。
  // 交恶（-59~-20）溢价两成且只留基础干粮姜茶（hostileItems）；冷淡（-19~-1）原价只摆白品杂货。
  门派商坊: {
    faction: "雪山派", idPrefix: "xueshan_purchase",
    outlets: { sectshop_xueshan: "outer" },
    nowhere: "须到雪山派门派商坊才能买雪山的山货。",
    banned: "沈既白把柜台一合：「商坊不做你的生意，请下山。」",
    hostileClosed: {},
    hostileItems: ["雪山姜枣干粮", "寒岭冻伤膏"],
    coldItems: ["雪山姜枣干粮", "寒岭冻伤膏", "雪松木剑"],
  },
  // 欢喜教天都香行：明面柜台与后院暗柜同一货池（合稿 6.2）；交恶只卖明面白绿货、加价两成。
  天都香行: {
    faction: "欢喜教", idPrefix: "huanxi_purchase",
    outlets: { grocery_tiandu: "vault" },
    nowhere: "须到天都镇西市的天都香行才能买欢喜教的货。",
    banned: "老何领着两名内院弟子堵在门口，短弯刀半出鞘：「香行不做你的生意。」",
    hostileClosed: {},
    hostileQualities: ["白", "绿"],
  },
  // 黑风货栈（黑风寨·山寨货栈）：进得了寨门已是自己人，货栈平常就开门；
  // 交恶只摆白绿并加价两成，重铠与断刃只发给入伙弟兄，犀牛皮重甲只此一件。
  黑风货栈: {
    faction: "黑风寨", idPrefix: "heifeng_purchase",
    outlets: { sectshop_heifeng: "vault" },
    nowhere: "须到黑风寨的山寨货栈才能买黑风寨的货。",
    banned: "守仓汉子把门一横：「巴桑哥说了，仇家一根针也不卖。」",
    hostileClosed: {},
    hostileQualities: ["白", "绿"],
  },
  // 锦官兵备（锦官城·都事府兵备库）：官仓明码标价认册不认人；
  // 交恶只摆白绿并加价两成，特派巡查的制式装备与御赐銮铃不外卖。
  锦官兵备: {
    faction: "锦官城", idPrefix: "guan_purchase",
    outlets: { sectshop_guan: "vault" },
    nowhere: "须到锦官城城东营房的都事府兵备库才能买官仓的货。",
    banned: "班头侯敢把册子一合：「库里的东西，不卖给你。」",
    hostileClosed: {},
    hostileQualities: ["白", "绿"],
  },
  三星秘藏: {
    faction: "三星派", idPrefix: "sanxing_purchase",
    outlets: { sanxing_sect_shop: "vault" },
    nowhere: "须到广汉祭祀坑西石室的古墟秘藏阁才能买三星派的货。",
    banned: "姜泠把铜镜扣在案上：「古墟不与你做买卖。」",
    hostileClosed: {},
    hostileQualities: ["绿"],
  },
  土司军需司: {
    faction: "鱼定土司府", idPrefix: "tusi_purchase",
    outlets: { shop_yudingtusi: "vault" },
    nowhere: "须到鱼定土司府西厢外院的军需司才能买土司府的军需。",
    banned: "军需司的差役把账簿一合：「府里有令，不卖你东西。滚。」",
    hostileClosed: {},
    hostileQualities: ["白"],
  },
  // 天龙军需坊（西风隘·天龙营）。玄甲军需官记账先看脸：交恶至敌对（-59~-20）只摆绿品且加价，
  // 深交到顶（rep100）七折并摆出二选一秘货——止戈玉令与陨铁血刃共用 tianlong_secret 组标记。
  天龙军需坊: {
    faction: "天龙教", idPrefix: "tianlong_purchase",
    outlets: { sectshop_tianlong: "vault" },
    nowhere: "须到西风隘天龙营的军需坊才能买天龙教的军货。",
    banned: "玄甲兵把长刀往柜台上一横：「军需坊不做死敌的生意。」",
    hostileClosed: {},
    hostileQualities: ["绿"],
    deepCoef: { rep: 100, coef: 0.7 },
  },
  // 百花门·百花暗阁（天都镇暖棚拐角）。合稿 6.2：交恶（-59~-20）溢价且只卖玫瑰花酿/祛瘴花茶，
  // 毒粉/易容/兵器全拒（hostileItems 名称级白名单）；冷淡（-19~-1）原价只摆白绿基础货。
  百花暗阁: {
    faction: "百花门", idPrefix: "baihua_purchase",
    outlets: { med_baihua_ange: "vault" },
    nowhere: "须到天都镇百花楼暖棚拐角的暗阁才能买百花门的秘货。",
    banned: "阿芷的短鞭横在门口：「暗阁不做死敌的生意——滚出东街。」",
    hostileClosed: {},
    hostileItems: ["玫瑰花酿", "祛瘴花茶"],
    coldItems: ["玫瑰花酿", "祛瘴花茶", "苗银花簪刺"],
  },
  外姓护法堂: {
    faction: "萨迦世家", idPrefix: "sajia_purchase",
    outlets: { sectshop_sajia: "vault" },
    nowhere: "须到丹霞城外姓护法堂才能买萨迦世家的法器。",
    banned: "达尔巴把金铜飞轮往案上一扣：「萨迦不与死敌交易。」",
    hostileClosed: {},
    hostileQualities: ["白", "绿"],
  },
  四大八小盘道廊: {
    faction: "噶举山人", idPrefix: "gaju_purchase",
    outlets: { sectshop_gaju: "vault" },
    nowhere: "须到焚风渡四大八小盘道廊才能买噶举山人的器物。",
    banned: "楚臣合上木匣：「白门盘道廊不接你的来意，下山吧。」",
    hostileClosed: {},
    hostileQualities: ["白", "绿"],
  },
  掘藏奇珍阁: {
    faction: "古象雄苯门", idPrefix: "benmen_purchase",
    outlets: { sectshop_benmen: "vault" },
    nowhere: "须到琼隆古墟掘藏奇珍阁才能买苯门的天铁秘物。",
    banned: "阿旺把掘藏钢钎往门槛前一插：「黑门的东西，不给外贼。」",
    hostileClosed: {},
    hostileQualities: ["白", "绿"],
  },
};

export const isFactionShop = (shopKey) => !!FACTION_SHOPS[shopKey];
export const factionShopOutlet = (shopKey, buildingId) => FACTION_SHOPS[shopKey]?.outlets[buildingId] || null;

const boughtFlag = (shopKey, name) => `shop_bought:${shopKey}:${name}`;
// limitOnce: true 按货名记已购；字符串则整组货共用一条标记（二选一秘货组）。
const limitKey = (item) => (typeof item.limitOnce === "string" ? item.limitOnce : item.name);
const stockLimit = (item) => item.limit ?? (item.limitOnce ? 1 : Infinity);
const boughtCount = (flags, shopKey, item) => {
  const base = boughtFlag(shopKey, limitKey(item));
  return flags.filter((flag) => flag === base || flag.startsWith(`${base}#`)).length;
};
const soldOut = (flags, shopKey, item) => boughtCount(flags, shopKey, item) >= stockLimit(item);
const nextBoughtFlag = (flags, shopKey, item) => {
  const count = boughtCount(flags, shopKey, item);
  return count ? `${boughtFlag(shopKey, limitKey(item))}#${count + 1}` : boughtFlag(shopKey, limitKey(item));
};
const hostileStock = (shop, item) => shop.hostileItems ? shop.hostileItems.includes(item.name) : shop.hostileQualities.includes(item.quality);

export function factionShopOffer(shopKey, varTree, outlet, flags = []) {
  const shop = FACTION_SHOPS[shopKey];
  const closed = (text) => ({ closed: text, items: [], coef: 1 });
  if (!outlet) return closed(shop.nowhere);
  const rep = factionRepOf(varTree, shop.faction);
  if (rep <= -60) return closed(shop.banned);
  const hostile = rep <= -20;
  if (hostile && shop.hostileClosed[outlet]) return closed(shop.hostileClosed[outlet]);
  if (!hostile && shop.closedBelowRep && rep < shop.closedBelowRep.rep) return closed(shop.closedBelowRep.text);
  const cold = !hostile && rep < 0 && shop.coldItems;
  const items = buildShopInventory(shopKey).items
    .filter((item) => (!item.member || flags.includes(SECT_MEMBER_FLAGS[shop.faction]))
      && !soldOut(flags, shopKey, item))
    .map((item) => ({
      ...(makeNamedItem(item.name) ?? item),
      ...(item.minRep == null ? {} : { minRep: item.minRep }),
      ...(item.limitOnce ? { limitOnce: item.limitOnce } : {}),
      ...(item.limit ? { limit: item.limit } : {}),
    }))
    .filter((item) => rep >= (item.minRep ?? -Infinity) && (!hostile || hostileStock(shop, item))
      && (!cold || cold.includes(item.name)));
  const coef = hostile ? 1.2
    : (shop.deepCoef && rep >= shop.deepCoef.rep ? shop.deepCoef.coef : factionRepCoef(rep));
  return { items, coef };
}

const payPrice = (buyPrice, wit, coef) => Math.max(1, Math.ceil(discountedBuyPrice(buyPrice, wit) * coef));

export function buyFactionShopItem(state, shopKey, itemName, now = Date.now()) {
  const shop = FACTION_SHOPS[shopKey];
  const message = (text) => ({ logs: [{ t: "sys", text }] });
  if (!shop) return message("此处不是势力商店。");
  const outlet = factionShopOutlet(shopKey, getBuildingIdForInnerRoom(state.room?.name, state.innerRoomName));
  const offer = factionShopOffer(shopKey, state.varTree, outlet, state.flags || []);
  if (offer.closed) return message(offer.closed);
  const item = offer.items.find((entry) => entry.name === itemName);
  if (!item) {
    const hidden = buildShopInventory(shopKey).items.find((entry) => entry.name === itemName);
    if (hidden && soldOut(state.flags || [], shopKey, hidden)) {
      if (hidden.limit) return message(`「${hidden.name}」限量${hidden.limit}件，已经卖完了。`);
      return message(hidden.limitOnce === true ? `「${hidden.name}」只此一件，已经卖给你了。` : `「${hidden.name}」这条线上的秘货只出一件，你已经挑过了。`);
    }
    if (hidden?.member && !(state.flags || []).includes(SECT_MEMBER_FLAGS[shop.faction])) return message(`「${hidden.name}」只授${shop.faction}本门弟子。`);
    if (hidden) return message(`「${hidden.name}」不对你摆出来：${shop.faction}声誉还不够。`);
    return message(`在售：${offer.items.map((entry) => entry.name).join("、")}。`);
  }
  const price = payPrice(item.buyPrice, selectEffectiveStats(state).effectiveSpecialNow.智谋 ?? 5, offer.coef);
  if ((state.char?.money ?? 0) < price) return message("银两不足。");
  // 消费里程碑（合稿·唐门「声誉·加分行为」：每满300两 +3，上限3次）。
  // 挂在 char.shopSpend 上，跨次累计，里程碑用 crossed 数差值结算。
  const spendBonus = shop.spendBonus;
  const oldSpend = state.char?.shopSpend?.[shopKey] ?? 0;
  const newSpend = oldSpend + price;
  const crossed = spendBonus
    ? Math.min(Math.floor(newSpend / spendBonus.per), spendBonus.times) - Math.min(Math.floor(oldSpend / spendBonus.per), spendBonus.times)
    : 0;
  return {
    changes: {
      char: (char) => ({
        ...char,
        money: char.money - price,
        shopSpend: { ...char.shopSpend, [shopKey]: (char.shopSpend?.[shopKey] ?? 0) + price },
      }),
      ...(crossed > 0 ? { varTree: (prev) => grantFactionRep(prev, { [shop.faction]: spendBonus.rep * crossed }).varTree } : {}),
      inv: (inv = []) => {
        let index = inv.length;
        while (inv.some((entry) => entry?.id === `${shop.idPrefix}_${now}_${index}`)) index++;
        return [...inv, { ...item, buyPrice: price, id: `${shop.idPrefix}_${now}_${index}`, equipped: false }];
      },
      ...(item.limitOnce || item.limit ? { flags: (flags = []) => [...flags, nextBoughtFlag(flags, shopKey, item)] } : {}),
    },
    logs: [
      { t: "item", text: `购得「${item.name}」，花费${price}两。` },
      ...(crossed > 0 ? [{ t: "affection", text: `  ✦ 掌柜的在账上记了你的大名——${shop.faction}声誉 +${spendBonus.rep * crossed}（大额往来）` }] : []),
    ],
    note: { text: `购得「${item.name}」，花${price}两。`, source: NOTE_SOURCE.DUMB },
  };
}

// 卖出给势力商店：药堂这类「平价收药材换声誉」的铺面（shop.sellRep）。
export function sellFactionShopItem(state, shopKey, item) {
  // 不可变卖物（通行信物/任务证物，unsellable）任何铺面都不收——
  // 卖了套现事小，丢了信物黑市回程锁死事大
  if (item?.unsellable) {
    return { logs: [{ t: "sys", text: `  「${item?.name ?? item}」是不能见光的要紧物什，掌柜的连连摆手，死活不敢收。` }] };
  }
  // 进行中任务还要用的东西（deliver/collect 点名，如唐支3 的三转青霜散）不许卖——
  // 卖掉后采集点会再长一件，等于无限刷钱；要断这条财路得先把任务交了。
  const held = questPropHolder(state, item?.name ?? item);
  if (held) {
    return { logs: [{ t: "sys", text: `  「${item?.name ?? item}」是「${held.title}」还要用的东西，掌柜的摆手不收。` }] };
  }
  const shop = FACTION_SHOPS[shopKey];
  const price = item.sellPrice ?? 0;
  const rep = shop?.sellRep?.items.includes(item.name)
    ? { faction: shop.faction, rep: shop.sellRep.rep } : null;
  return {
    changes: {
      inv: (inv = []) => inv.filter((entry) => (typeof entry === "object" ? entry.id : entry) !== item.id),
      char: (char) => ({ ...char, money: (char.money || 0) + price }),
      ...(rep ? { varTree: (prev) => grantFactionRep(prev, { [rep.faction]: rep.rep }).varTree } : {}),
    },
    logs: [
      { t: "item", text: `  卖出「${item.name}」，得${price}两。` },
      ...(rep ? [{ t: "affection", text: `  ✦ 掌柜的按平价收了药材，往功德册上记了一笔——${rep.faction}声誉 +${rep.rep}` }] : []),
    ],
    note: { text: `卖出「${item.name}」，得银${price}两。`, source: NOTE_SOURCE.DUMB },
  };
}
