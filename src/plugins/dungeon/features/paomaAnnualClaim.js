// G3 年度总魁领奖（paomaFairBeat kind annualClaim）：本人在鱼定土司府、有待领才过闸；
// 称号旗 + 侠名 +30/季，传世金鞍只发首次（uniqueArtifact 不复制）；领过即清待领，写函数按最新账再验。
import {
  ANNUAL_CLAIM_DISTRICT, ANNUAL_CLAIM_HOURS, ANNUAL_RENOWN, ANNUAL_SADDLE, ANNUAL_TITLE_FLAG,
  championLedgerWrite, pendingChampionClaims, readChampionLedger, readPaomaBook, saddleGranted,
} from "../../../domain/rules/festival/paomaAnnual.js";
import { addRenown, readRenownLedger } from "../../../domain/rules/life/renown.js";
import { makeNamedItem } from "../../../domain/data/items/catalog.js";

const REFUSE = (refuse) => ({ pass: false, refuse });

export function probeAnnualClaim(state) {
  if (state?.room?.name !== ANNUAL_CLAIM_DISTRICT) return REFUSE("年度总魁的称号与彩头由鱼定土司府颁发，须本人到府上领。");
  const records = readPaomaBook(state?.varTree);
  if (!pendingChampionClaims(records).length) return REFUSE("土司府没有你待领的年度总魁赏。");
  if (!saddleGranted(records, state?.inv) && !makeNamedItem(ANNUAL_SADDLE)) return REFUSE("府库一时请不出金鞍，改日再来。");
  return { pass: true };
}

export function settleAnnualClaim(state) {
  const probe = probeAnnualClaim(state);
  if (!probe.pass) return { changes: {}, logs: [{ t: "sys", text: `  ${probe.refuse}` }] };
  const records = readPaomaBook(state.varTree);
  const seasons = pendingChampionClaims(records);
  const saddle = !saddleGranted(records, state.inv);
  const renown = ANNUAL_RENOWN * seasons.length;
  const changes = {
    flags: [...new Set([...(state.flags || []), ANNUAL_TITLE_FLAG])],
    time: (state.time || 0) + ANNUAL_CLAIM_HOURS,
    varTree: championLedgerWrite((book, prev) => {
      const due = pendingChampionClaims(book).filter((s) => seasons.includes(s));
      if (!due.length) return null;
      const ledger = { ...readChampionLedger(book) };
      due.forEach((s, i) => { ledger[s] = { ...ledger[s], claimed: true, ...(saddle && i === 0 ? { saddle: true } : {}) }; });
      const life = prev?.世界?.人生 && typeof prev.世界.人生 === "object" ? prev.世界.人生 : {};
      return { ledger, world: { 人生: { ...life, 名号: addRenown(readRenownLedger(prev), "侠名", ANNUAL_RENOWN * due.length) } } };
    }),
  };
  const logs = [{ t: "sys", text: `  【鱼定土司府】颁第 ${seasons.join("、")} 季年度总魁：称号「跑马山总魁」，侠名 +${renown}。` }];
  if (saddle) {
    changes.inv = [...(state.inv || []), makeNamedItem(ANNUAL_SADDLE)];
    logs.push({ t: "sys", text: `  【鱼定土司府】彩头：${ANNUAL_SADDLE}一副，收进了行囊。` });
  }
  const facts = [
    "事件：鱼定土司府·颁跑马联赛年度总魁",
    `玩家领第 ${seasons.join("、")} 季年度总魁：称号「跑马山总魁」，侠名 +${renown}`,
    saddle ? `土司府从库里请出传世彩头「${ANNUAL_SADDLE}」交给玩家` : "传世金鞍早年已颁过，这回只颁称号与名声",
  ].join("\n");
  return { changes, logs, facts };
}
