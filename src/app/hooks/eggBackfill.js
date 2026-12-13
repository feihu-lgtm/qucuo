// 金鸟金蛋·叙事先行一段（U12）：全链走 narrateBeat 公共通道——
//   过闸（gateGoldenEgg 预裁）→ AI 写场景正文+结构化奖品（goldenEgg.prize）→
//   isStale/纪元守卫 + 最新状态重裁（同日只签一次）→ 成功才 settleEggNarrative 落账。
// AI 失败、空正文、drop、换档/回滚：不写签到、不发奖、不耗时、不留撤销点。
// 概率约束（情趣物/卡券各 7.5%）在系统侧 rollEggSpecial，命中则系统强校名字一字不差。
import { gameStore, getGameEpoch, isGameEpochStale } from "../../store/gameStore.js";
import { sessionUiStore } from "../../store/sessionUiStore.js";
import { parseEggPrize, rollEggSpecial, sampleEggPicks, EGG_SPECIAL_FAKE, INTIMATE_TICKET_NAME } from "../../domain/rules/npc/goldenEgg.js";
import { gateGoldenEgg, settleEggNarrative } from "../../features/npc/goldenEgg.js";
import { createWebAi } from "../../engine/ports/ai.js";
import { withAI } from "../../engine/ports/withAI.js";
import { hasApiKey } from "../../engine/ports/storyteller.js";
import { narrateBeat } from "./narrativeBeat.js";
import { applyResult } from "../../features/run.js";
import { featureCtx } from "../runtime/gameRuntime.js";
import "../calls/hookCalls.js";

const webAi = createWebAi();

// 连点防重领：签到账在奖品落账帧才写，异步窗口内连点会重复开奖——内存级 pending 闸。
// 读档/回滚后 AI 续跑作废时必须清闸，否则新档永远领不了。模块级即可：按钮流只在 web 单例。
// 主栏加载态与 pending 闸同生同灭：点下即显示「开蛋中」，开奖落账、失败、作废都在 finally 里清。
export const EGG_BUSY_LABEL = "金鸟衔着金蛋盘旋，开蛋中";
let eggOpenPending = false;
export function eggPrizePending() {
  return eggOpenPending;
}
// 只在过闸后的有效开蛋调用：手机端从左栏人物点开时同步切到中栏，否则加载行藏在看不见的栏里；
// 被拒的领蛋（今日已开、不在场等）不走到这里，不会误切栏。
export function markEggPrizeOpen() {
  eggOpenPending = true;
  sessionUiStore.setState((s) => ({ mainBusyLabel: EGG_BUSY_LABEL, ...(s.isMobile ? { mobileColumn: "center" } : {}) }));
}
export function clearEggPrizeOpen() {
  eggOpenPending = false;
  if (sessionUiStore.getState().mainBusyLabel === EGG_BUSY_LABEL) sessionUiStore.setState({ mainBusyLabel: null });
}

export async function narrateEggPrize(npc, {
  captureUndo,
  addLog,
  onSettled,
  getState = () => gameStore.getState(),
  rng = Math.random,
  ai = webAi,
  getApiCfg = () => sessionUiStore.getState().apiCfg,
  canAsk = hasApiKey,
  isStale,
  apply,
} = {}) {
  const epoch = getGameEpoch();
  const stale = () => Boolean(isStale?.()) || isGameEpochStale(epoch);
  // 开奖现场以开蛋那一刻为准——异步回包期间玩家可能换房，见证名单/快照用现场。
  const openingState = getState();
  const forced = rollEggSpecial(rng);
  let prize = null;
  let narrativeText = "";
  let quality = null;
  return narrateBeat({
    addLog,
    captureUndo,
    pureNarration: true,
    adjudicate: () => {
      // 预裁与叙事飞行后的重裁同此一闸：今日已领（含异步期间另一路落账）即落空。
      const g = gateGoldenEgg(getState(), npc);
      if (!g.pass) return { changes: {} };
      quality = quality || g.quality;
      return { changes: { pass: 1 } };
    },
    narrate: async () => {
      if (!canAsk()) return { ok: false };
      let res = null;
      try {
        res = await withAI("goldenEgg.prize", { quality, forced, picks: sampleEggPicks(rng) }, { ai, apiCfg: getApiCfg(), isStale: stale, throwOnError: false });
      } catch {
        res = null;
      }
      if (stale()) return { drop: true };
      const parsed = res?.ok ? parseEggPrize(res.data) : null;
      if (!parsed || !parsed.narrative) return { ok: false };
      let p = parsed;
      // 必开件：prompt 明写一字不差照抄——AI 连名字都抄错说明正文写的也不是这件，
      // 强校名字会留下「正文开 A 行囊收 B」的矛盾（Review 修），整条按不合规硬拒零落账。
      if (forced && p.name !== forced) return { ok: false };
      // 未命中必开档时 AI 自由开奖也不得开出两件系统保留物——硬拒，守住各 7.5% 精确口径。
      if (!forced && (p.name === EGG_SPECIAL_FAKE || p.name === INTIMATE_TICKET_NAME)) return { ok: false };
      prize = p;
      narrativeText = parsed.narrative;
      return { ok: true };
    },
    apply: () => {
      const result = settleEggNarrative(getState(), { prize, quality, narrativeText, openingState });
      if (!result) return;
      (apply || ((r) => applyResult(featureCtx(), r, { feature: "npc.goldenEggPrize", background: true })))(result);
      onSettled?.(); // 落账成功才回调（大集热闹度等只认成功开奖）
    },
    failText: "  金鸟扑棱棱地盘了一圈又飞走了——今日天机未至，蛋没开成，明日请早。",
    notYetText: "  金鸟一日只来一趟——今日已经开过彩了。",
  });
}
