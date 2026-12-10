// 告示栏委托卡片现写：一块榜三张一次请（省调用），说书人按系统事实与反差变体的写法方案写标题、事由、
// 箱底报酬名与来历。失败、超时、未配 Key 时什么也不写，卡片只显示事实行——不落任何预制正文。
import { withAI } from "../../engine/ports/withAI.js";
import { createWebAi } from "../../engine/ports/ai.js";
import { sessionUiStore } from "../../store/sessionUiStore.js";
import { commissionTextStore, markBoardWriting, putCommissionTexts } from "../../store/commissionTextStore.js";
import { sanitizeCommissionText } from "../../domain/rules/quests/radiantCommission.js";
import "../../domain/rules/prompt/calls/commissionCalls.js";

const webAi = createWebAi();

export const boardTextKey = (district, cards) => `${district}|${(cards || []).map((c) => c.id).join(",")}`;

export async function writeCommissionTexts({ district, cards, ai = webAi, apiCfg = sessionUiStore.getState().apiCfg } = {}) {
  // 「问过没有」按整块榜记：说书人只写成其中几张时，剩下的照旧显示事实行，不为它们再请一回
  const key = boardTextKey(district, cards);
  if (commissionTextStore.getState().boards[key]) return { skip: true };
  const missing = (cards || []).filter((c) => !commissionTextStore.getState().texts[c.id]);
  if (!missing.length) return { skip: true };
  markBoardWriting(key, "pending");
  let out = null;
  try {
    out = await withAI("commission.board", { district, cards: missing }, { ai, apiCfg, throwOnError: false });
  } catch {
    out = null;
  }
  const byId = new Map(missing.map((c) => [c.id, c]));
  const written = (out?.ok && Array.isArray(out.data?.cards) ? out.data.cards : [])
    .filter((x) => byId.has(x?.id))
    .map((x) => {
      const t = sanitizeCommissionText(x);
      // 只有箱底报酬才收名字与来历；寻常报酬是委托人随身的真东西，名字不许改
      const heirloom = byId.get(x.id).reward?.heirloom;
      return { id: x.id, title: t.title, reason: t.reason, ...(heirloom && t.rewardName ? { rewardName: t.rewardName, rewardDesc: t.rewardDesc } : {}) };
    })
    .filter((x) => x.title);
  putCommissionTexts(written);
  markBoardWriting(key, written.length ? "done" : "failed");
  return { ok: written.length > 0, count: written.length };
}
