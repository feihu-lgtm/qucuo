// 专属浪漫 CG 的方案 B「现写演绎」（设计稿第五节第 3 小节，K7）：预制的只有提示词
// （src/copy/cg/<cgId>.prompt.txt），正文由说书人现写；写不成、未配 Key 时返回 null，界面只落事实。
import { askStoryteller, hasApiKey } from "../../engine/ports/storyteller.js";
import { loadCgCopy } from "../../copy/cg/loadCgCopy.js";

export const HEIST_LABEL = Object.freeze({ force: "提刀闯进元府喜堂抢的亲", persuade: "当众抖出二房假账说退了这门亲", stealth: "坐着她的叮叮车私奔出了锦官城" });

/** 交给说书人的事实：抢婚方式、她私藏过你让给她的宝贝、此刻所在的胜景 */
export function cgLiveFacts({ record = {}, hoard = [], spot = null } = {}) {
  return [
    record.heistMethod ? `抢婚方式：${HEIST_LABEL[record.heistMethod] || record.heistMethod}` : "抢婚方式：没有记下",
    hoard.length ? `她私藏着你让给她的：${hoard.slice(0, 3).join("、")}` : "",
    spot ? `此刻所在：${spot.district}·${spot.room}${spot.ambientSeed ? `，${spot.ambientSeed}` : ""}` : "此刻所在：雪山派·瑶池暖泉",
  ].filter(Boolean).join("\n");
}

export async function writeLiveCg({ cgId, record, hoard, spot, ask = askStoryteller, canAsk = hasApiKey } = {}) {
  const sys = loadCgCopy(`${cgId}.prompt.txt`);
  if (!sys || !canAsk()) return null;
  try {
    const text = await ask(sys, cgLiveFacts({ record, hoard, spot }), { callLabel: "浪漫CG现写", maxTokens: 1600 });
    const paras = String(text || "").split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);
    return paras.length ? paras : null;
  } catch {
    return null;
  }
}
