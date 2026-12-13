// 车马行：目的地定价 / 乘马车出行。
// 从 logic.js 按动作分组拆出。
import { getMapNode, isNodeUnlocked } from "../../domain/data/map/qucuoMap.js";
import { getDistrictAnchor, hasInnerMap } from "../../domain/rules/map/innerMap.js";
// 赴约闭环：马车到达同样落在锚点内层房，标题照拼
const transportAnchor = (dest) => (hasInnerMap(dest) ? getDistrictAnchor(dest) : null);
import { invalidAmountResult, noOpResult, isPositiveAmount } from "./helpers.js";
import { worldLensForState } from "./worldLens.js";
import { routeStatus, routePrice } from "../../domain/rules/livingWorld/buildingRules/transport.js";

const TRANSPORT_PRICES = {
  鱼定村: 5, 鱼定土司: 5, 喇嘛庙: 5, 白塔: 8, 后山平台: 8, 玉泉寨: 5, 大草甸: 5, 贡措海: 8,
  天都镇: 5, 锦官城: 15, 雪山派: 12,
  打箭炉: 8, 丹霞城: 8, 焚风渡: 10, 琼隆古墟: 10,
};

export const getPriceForDest = (dest) => TRANSPORT_PRICES[dest] || 10;

export function canTravelByCarriage({ mapData, flags, questProgress }, dest) {
  if (!getMapNode(dest) || !mapData?.[dest]) return false;
  const completedQuests = Object.entries(questProgress || {})
    .filter(([, progress]) => progress?.status === "completed" || progress?.done)
    .map(([id]) => id);
  return isNodeUnlocked(dest, { completedQuests, flags });
}

export function travelByCarriage(state, dest, price, { roomMap } = {}) {
  if (!isPositiveAmount(price)) return invalidAmountResult();
  if (!canTravelByCarriage(state, dest)) return noOpResult();
  const destNode = getMapNode(dest);
  // 结算以当下局势重算（WO-26B）：封锁停运、云集下调——不信界面传入的旧报价，与显示同调 routeStatus/routePrice
  const status = routeStatus(worldLensForState(state), worldLensForState(state, dest));
  if (!status.open) return { logs: [{ t: "sys", text: `  ${status.reason}，车把式摆手不肯发车。` }] };
  price = routePrice(getPriceForDest(dest), status);
  if ((state.char.money || 0) < price) return noOpResult();

  const cached = roomMap?.[dest];
  const changes = {
    char: { ...state.char, money: (state.char.money || 0) - price },
    room: {
      name: dest,
      desc: destNode.desc,
      exits: Object.keys(destNode.exits),
      npcs: [...(cached?.npcs || [])],
      items: [...(cached?.items || [])],
    },
    time: state.time + 5,
  };
  return {
    changes,
    logs: [
      { t: "room", text: "" },
      { t: "room", text: `    ${dest}${transportAnchor(dest) ? `·${transportAnchor(dest)}` : ""}（马车）` },
      { t: "room", text: "" },
      { t: "sys", text: `  你乘马车前往${dest}，花费${price}两，平安抵达。` },
    ],
  };
}
