// 品尝戏（照西蜀豆花庄 genReaction / reactionUser）：菜端上桌后，说书人写一段客人逐样尝、
// 开口评说的场景。数值全由上菜结算定好（实评、档位、好感、收银），说书人只按档写，
// 不越档夸、不越档骂；不写数字、不改账。代码不预制正文——没配 AI 就只留账行。
import { dishTierName } from "../../data/items/tierNames.js";
import { findNpcObject } from "../npc/npcLookup.js";

// 实评档 → 客人观感（西蜀 TIER_DESC 四档：赞不绝口/满意/觉得一般/不太满意）
const VERDICT_BY_BAND = Object.freeze({
  仙品: "赞不绝口", 绝品: "赞不绝口", 上品: "满意", 中品: "觉得一般", 下品: "觉得一般", 劣品: "不太满意",
});
export const verdictOfBand = (band) => VERDICT_BY_BAND[band] || "觉得一般";

const cookLabel = (by) => (!by || by === "玩家" ? "你" : by);

function guestLine(entry, state) {
  const npc = findNpcObject(state || {}, entry.guest);
  const who = [npc.brief, npc.personality].filter(Boolean).join("；");
  const facts = [
    `「${entry.dish}」是${cookLabel(entry.by)}做的${entry.menuDesc ? `，菜牌写着${entry.menuDesc}` : ""}`,
    `${entry.guest}的观感：${verdictOfBand(entry.band)}（${dishTierName(entry.band)}）`,
    entry.hits?.length ? `对上了他的口：${entry.hits.join("、")}` : "",
    entry.violations?.length ? `犯了他的忌：${entry.violations.join("、")}` : "",
    entry.wish ? `他先前说过想吃${entry.wish}${entry.wishHit ? "，这道对上了" : "，这道没对上"}` : "",
    entry.wine ? `配了一壶${entry.wine}` : "",
  ].filter(Boolean);
  return `· ${entry.guest}${who ? `（${who}）` : ""}：${facts.join("；")}。`;
}

export const TASTE_RULES = "按每人的观感写，不越档夸、不越档骂；觉得一般就写差点意思，不太满意就写吃了几口便放下；不写任何分数和银两数目，不改结算，不推进别的事。";

export function tasteSceneMessages(served, { place = "", state = null } = {}) {
  const list = Array.isArray(served) ? served.filter((e) => e?.guest && e?.dish) : [];
  if (!list.length) return null;
  const sys = [
    "你是曲措乡的说书人，替一次上菜写客人品尝的场景。",
    `两到四段，二百四十字以内，白话古文的说书人口吻，掌勺的玩家一律写「你」，其余人名照抄，句子完整、每个动作都有主语，不用冒号破折号。每位客人都要动筷尝过、开口评说，凡人物开口一律用直角引号「」直接包住原话，动作与口吻合各自人设。${TASTE_RULES}`,
    "只输出这段正文，不要任何前后缀。",
  ].join("\n");
  const user = [
    place ? `地点：${place}。` : "",
    "上桌的菜与客人：",
    ...list.map((e) => guestLine(e, state)),
    `约束：${TASTE_RULES}`,
  ].filter(Boolean).join("\n");
  return { sys, user };
}

// 回包只认像样的中文正文，分段保留（主栏 desc 行认 \n 分段）
export function parseTasteScene(text) {
  if (typeof text !== "string") return null;
  const body = text.replace(/^```\w*\s*|\s*```$/g, "").replace(/\n{3,}/g, "\n\n").trim();
  if (!body) return null;
  const plain = body.replace(/\s/g, "");
  const cjk = (plain.match(/[一-鿿]/g) || []).length;
  if (cjk < plain.length * 0.4) return null;
  return [body];
}
