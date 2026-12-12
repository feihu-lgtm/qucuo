// 地上拾到兵器、护具、饰物：收进行囊由 pickGroundItem 先落账，这里请说书人补一段怎么拾到的
// （withAI "items.groundPickup"）。没配 API、失败、期间读档回滚，都只少这一段正文。
import { applyResult } from "../../features/run.js";
import { featureCtx } from "../runtime/gameRuntime.js";
import { gameStore, getGameEpoch, isGameEpochStale } from "../../store/gameStore.js";
import { sessionUiStore } from "../../store/sessionUiStore.js";
import { withAI } from "../../engine/ports/withAI.js";
import { createWebAi } from "../../engine/ports/ai.js";
import { hasApiKey } from "../../engine/ports/storyteller.js";
import { getTimeStr } from "../../utils/mudHelpers.js";
import { itemTierFact } from "../../domain/data/items/tierNames.js";
import { isGearCategory } from "../../domain/rules/prompt/calls/groundPickupCalls.js";

const webAi = createWebAi();

/** 从拾到的物件与此刻状态拼一拍事实（纯函数，可测） */
export function groundPickupBeat(item, state = {}) {
  const room = state.room?.name || "";
  return {
    name: item?.name || "",
    category: item?.category || "",
    tierFact: item?.quality ? itemTierFact(item) : "",
    desc: item?.desc || "",
    sixDim: item?.sixDim || null,
    hasEffect: Boolean(item?.effect && Object.keys(item.effect).length),
    place: state.innerRoomName ? `${room}·${state.innerRoomName}` : room,
    shichen: typeof state.time === "number" ? getTimeStr(state.time).replace(/^第\d+日·/, "") : "",
  };
}

export async function narrateGroundPickup(item, {
  ai = webAi, apiCfg = sessionUiStore.getState().apiCfg, call = withAI, canAsk = hasApiKey,
  getState = () => gameStore.getState(), dispatch = (result, meta) => applyResult(featureCtx(), result, meta),
  getEpoch = getGameEpoch, isEpochStale = isGameEpochStale,
} = {}) {
  if (!item || !isGearCategory(item.category)) return null;
  let allowed = false;
  try { allowed = Boolean(typeof canAsk === "function" ? canAsk() : canAsk); } catch { allowed = false; }
  if (!allowed) return null;
  const epoch = getEpoch();
  const beat = groundPickupBeat(item, getState());
  let out = null;
  try {
    out = await call("items.groundPickup", { beat }, { ai, apiCfg, isStale: () => isEpochStale(epoch), throwOnError: false });
  } catch {
    out = null;
  }
  if (isEpochStale(epoch)) return null;
  const text = String(out?.ok ? out.text || "" : "").trim();
  if (!text) return null;
  dispatch({ logs: [{ t: "desc", text: `  ${text}` }] }, { feature: "items.groundPickup.narrate" });
  return text;
}
