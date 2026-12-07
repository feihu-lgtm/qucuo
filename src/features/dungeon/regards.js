// FEAST-6 PR-B 托人捎信随礼（features 层）：玩家主动行动——人不到场，托人把礼捎到。
// 真实扣银（银两走 char.money 既有通道、不得为负）、进人情账（favorLedger kind:"gift" 复用不另造）。
// 纯事实零 AI：结算事实行喂叙事，成败全确定性。
import { regardsCheck, REGARDS_REASON } from "../../plugins/dungeon/rules/invitations.js";
import { readFavorLedger, recordFavor, PLAYER_ID } from "../../domain/rules/life/favorLedger.js";
import { VARIANT_LABELS } from "../../plugins/dungeon/rules/feastVariants.js";

const REFUSE = (text) => ({ ok: false, refuse: text, changes: {} });
const dayOf = (state) => Math.floor((Number(state?.time) || 0) / 24);

export function sendRegards(state, feastId) {
  const chk = regardsCheck(state?.varTree, feastId);
  if (!chk.ok) {
    const why = { noFeast: "没听说有这么一场宴事", noHost: "打听不出主家是谁", alreadySent: "礼已经捎到了，再捎反而失礼" };
    return REFUSE(why[chk.reason] || "这礼捎不出去");
  }
  const money = Number(state?.char?.money) || 0;
  if (money < chk.cost) return REFUSE(`囊中羞涩——捎这份礼要 ${chk.cost} 两银子`);
  const feast = state.varTree?.世界?.盛事?.[feastId];
  const label = VARIANT_LABELS[feast?.cast?.kind] || "宴事";
  return {
    ok: true,
    cost: chk.cost,
    host: chk.host,
    changes: {
      char: (c) => ({ ...c, money: Math.max(0, (Number(c?.money) || 0) - chk.cost) }),
      varTree: (prev) => {
        const world = prev?.世界 || {};
        const ledger = readFavorLedger(prev);
        const next = recordFavor(ledger, {
          from: PLAYER_ID, to: chk.host, kind: "gift", weight: 1,
          day: dayOf(state), reason: REGARDS_REASON, source: feastId,
        });
        return { ...prev, 世界: { ...world, 人情: next } };
      },
    },
    settleFact: `托人把一份薄礼捎到了${chk.host}的${label}上，花银${chk.cost}两`,
    logs: [{ t: "sys", text: `  随礼-${chk.cost}两（托人捎信，${chk.host}人情账+1）。` }],
  };
}
