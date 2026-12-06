// G3 年度总魁世界规则：季满 12 届后记总魁事实（零 AI、按季幂等）。NPC 夺魁只记事实；
// 玩家夺魁只记待领，领取在 features/dungeon/paomaAnnualClaim.js（本人到鱼定土司府，经 paomaFairBeat 叙事先行）。
import { getPaomaCycleInfo } from "../../domain/rules/festival/paomaSchedule.js";
import {
  CHAMPION_LEDGER_KEY, championFacts, championLedgerWrite, readChampionLedger, readPaomaBook,
} from "../../domain/rules/festival/paomaAnnual.js";

const monthOf = (state) => getPaomaCycleInfo(state?.time || 0).monthIndex;

export const paomaAnnualChampionRule = {
  id: "paomaAnnualChampion",
  deps: (state) => [monthOf(state), state?.varTree?.世界?.跑马赛绩?.[CHAMPION_LEDGER_KEY]],
  run: (state) => {
    const m = monthOf(state);
    const facts = championFacts(readPaomaBook(state?.varTree), m);
    const seasons = Object.keys(facts);
    if (!seasons.length) return null;
    const logs = seasons.map((s) => {
      const e = facts[s];
      return { t: "sys", text: e.player
        ? `  【跑马联赛】第 ${s} 季十二届赛完，你以 ${e.points} 分登积分榜首，摘得年度总魁——可到鱼定土司府领称号与彩头。`
        : `  【跑马联赛】第 ${s} 季十二届赛完，${e.name}以 ${e.points} 分登积分榜首，摘得年度总魁。` };
    });
    return {
      changes: {
        varTree: championLedgerWrite((book) => {
          const fresh = championFacts(book, m);
          return Object.keys(fresh).length ? { ledger: { ...fresh, ...readChampionLedger(book) } } : null;
        }),
      },
      logs,
    };
  },
};
