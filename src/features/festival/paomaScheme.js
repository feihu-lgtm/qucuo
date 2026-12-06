// PAOMA-4c/4d features：下料（真实毒药物件扣 1 件 → 骑手坐骑本届状态）、坐庄（商名门槛、同一本赔率账）与放假风声（只改盘口公开状态）。
// 规则全在 domain/rules/festival/paomaBook.js；本文件只做探闸与 applyResult 增量，叙事走 narrateFestivalBeat。
import { FESTIVAL_CONTESTS, RACE_FIELD, PAOMA_VENUE, PAOMA_DOPE_ROOM, PAOMA_INTEL_ROOMS, contestFlag } from "../../domain/data/festival/festivalData.js";
import { isContestOpen, hasContestStarted } from "../../domain/rules/festival/rules.js";
import { getPaomaCycleInfo } from "../../domain/rules/festival/paomaSchedule.js";
import { fieldStates, riderHorseOf, HORSE_CONTESTS, RIDER_HORSE_KEY } from "../../domain/rules/festival/paomaLeague.js";
import {
  BOOK_CONTESTS, HOUSE_EDGE, bookWinner, isDopeItem, dopeCaught, dopedHorse, DOPE_CAUGHT_FAVOR, DOPE_CAUGHT_RENOWN,
  BANK_RENOWN_KIND, BANK_TIER_LABEL, bankFloor, bankLedger, fitBankPool,
  rumorCaught, RUMOR_CAUGHT_FAVOR, RUMOR_CAUGHT_RENOWN,
} from "../../domain/rules/festival/paomaBook.js";
import { readRenownLedger, addRenown } from "../../domain/rules/life/renown.js";
import { festivalBetCap } from "../../domain/rules/livingWorld/buildingRules/festival.js";
import { resolveNpcById } from "../../domain/rules/npc/resolveNpcById.js";
import { slainNames } from "../../domain/rules/combat/lethal.js";
import "../../domain/rules/content/loadDefaultContent.js";
import { getContent } from "../../domain/rules/content/registry.js";
import {
  paomaPhaseRefuse, paomaVenueRefuse, mergeChange, favorChangeByNpcId, bookWrite, betLensOf, liveOdds, readPaomaRecords,
  knownIntel, rumorsOf,
} from "./logic.js";

const hourOf = (state) => (state.time || 0) % 24;
const dayOf = (state) => Math.floor((state.time || 0) / 24);
const err = (text) => ({ changes: {}, logs: [{ t: "err", text: `  ${text}` }] });
export const dopeFlag = (npcId, monthIndex) => `festival_dope_${npcId}_${monthIndex}`;
export const rumorFlag = (contestId, npcId, monthIndex) => `festival_rumor_${contestId}_${npcId}_${monthIndex}`;

function riderHorseWrite(monthIndex, npcId, horse) {
  return (prev) => {
    const world = prev?.世界 || {};
    const book = readPaomaRecords(prev);
    const ed = book[monthIndex] && typeof book[monthIndex] === "object" ? book[monthIndex] : {};
    const horses = ed[RIDER_HORSE_KEY] && typeof ed[RIDER_HORSE_KEY] === "object" ? ed[RIDER_HORSE_KEY] : {};
    return { ...prev, 世界: { ...world, 跑马赛绩: { ...book, [monthIndex]: { ...ed, [RIDER_HORSE_KEY]: { ...horses, [npcId]: horse } } } } };
  };
}

function renownWrite(kind, delta) {
  return (prev) => {
    const world = prev?.世界 || {};
    const life = world.人生 && typeof world.人生 === "object" ? world.人生 : {};
    return { ...prev, 世界: { ...world, 人生: { ...life, 名号: addRenown(readRenownLedger(prev), kind, delta) } } };
  };
}

// —— 下料：须马赛开场前、本人在客栈后院大马厩、包里真有名录「毒药」、对象是本届到场的真实骑手坐骑 ——
export function probeDope(state, npcId, itemName) {
  const refuse = paomaPhaseRefuse(state);
  if (refuse) return { pass: false, refuse };
  if (state?.room?.name !== PAOMA_VENUE.district || state?.innerRoomName !== PAOMA_DOPE_ROOM) {
    return { pass: false, refuse: `骑手的马都拴在${PAOMA_VENUE.district}·${PAOMA_DOPE_ROOM}，得本人摸过去。` };
  }
  const rider = RACE_FIELD.find((r) => r.npcId === npcId);
  if (!rider || !resolveNpcById(npcId)) return { pass: false, refuse: "马厩里没有这位骑手的马。" };
  if (!isDopeItem(getContent("item", itemName))) return { pass: false, refuse: `${itemName || "这东西"}不是能下进马槽的毒药。` };
  const invIndex = (state.inv || []).findIndex((it) => it?.name === itemName);
  if (invIndex < 0) return { pass: false, refuse: `包里没有${itemName}。` };
  // 下料只在马上赛事（跑马/拾彩）任一开场前：开场后注、庄、成绩已按当届马况结过账，不许事后改赛果。
  if (HORSE_CONTESTS.some((id) => hasContestStarted(FESTIVAL_CONTESTS[id], hourOf(state)))) {
    return { pass: false, refuse: "马上的赛事已经开场，马早牵上了赛道，下不了手。" };
  }
  const { monthIndex } = getPaomaCycleInfo(state.time);
  if ((state.flags || []).includes(dopeFlag(npcId, monthIndex))) return { pass: false, refuse: `${rider.name}的马槽这届已经动过手了。` };
  const records = readPaomaRecords(state.varTree);
  if (fieldStates("saima", monthIndex, records, slainNames(state.varTree)).find((st) => st.npcId === npcId)?.withdrawn) {
    return { pass: false, refuse: `${rider.name}本届伤退，马没牵来。` };
  }
  const horse = riderHorseOf(records, monthIndex, npcId);
  return { pass: true, rider, monthIndex, invIndex, horse, caught: dopeCaught(npcId, monthIndex, state.char?.special) };
}

export function settleDope(state, npcId, itemName) {
  const probe = probeDope(state, npcId, itemName);
  if (!probe.pass) return probe.refuse ? err(probe.refuse) : { changes: {}, logs: [] };
  const { rider, monthIndex, invIndex, horse, caught } = probe;
  const inv = [...(state.inv || [])];
  inv.splice(invIndex, 1);
  const changes = { inv, time: (state.time || 0) + 1, flags: [...(state.flags || []), dopeFlag(npcId, monthIndex)] };
  if (caught) {
    favorChangeByNpcId(state, changes, npcId, DOPE_CAUGHT_FAVOR);
    mergeChange(changes, "varTree", renownWrite("侠名", DOPE_CAUGHT_RENOWN));
    return {
      changes,
      logs: [{ t: "sys", text: `  【下料】往${rider.name}的马槽撒${itemName}时被逮个正着——${rider.name}好感 ${DOPE_CAUGHT_FAVOR}，侠名 ${DOPE_CAUGHT_RENOWN}。` }],
      facts: [
        "事件：跑马大会·客栈后院大马厩下料",
        `玩家往${rider.name}的${horse.label}马槽里撒${itemName}，被当场撞破，药没下成（马无恙）`,
        `后果：${rider.name}记恨（好感 ${DOPE_CAUGHT_FAVOR}），江湖上侠名受损（${DOPE_CAUGHT_RENOWN}）`,
      ].join("\n"),
    };
  }
  const doped = dopedHorse(horse);
  mergeChange(changes, "varTree", riderHorseWrite(monthIndex, npcId, doped));
  return {
    changes,
    logs: [{ t: "sys", text: `  【下料】${rider.name}的${horse.label}吃了掺${itemName}的草料（伤病 ${doped.伤病}，心情 ${doped.心情}）。` }],
    facts: [
      "事件：跑马大会·客栈后院大马厩下料",
      `玩家神不知鬼不觉地往${rider.name}的${horse.label}马槽里撒了${itemName}`,
      `马况：伤病 ${horse.伤病}→${doped.伤病}，心情 ${horse.心情}→${doped.心情}；本届跑马与拾彩都要吃亏`,
    ].join("\n"),
  };
}

// —— 坐庄：须本人在跑马场、商名到「一方名手」、同项当日未参赛未下注；赔付按身上银两收盘 ——
export function probeBank(state, contestId) {
  const contest = FESTIVAL_CONTESTS[contestId];
  if (!contest || !BOOK_CONTESTS.includes(contestId)) return { pass: false, refuse: "这项不开盘口，没庄可坐。" };
  const refuse = paomaPhaseRefuse(state);
  if (refuse) return { pass: false, refuse };
  const venue = paomaVenueRefuse(state, `${contest.title}的庄`);
  if (venue) return { pass: false, refuse: venue };
  if (!isContestOpen(contest, hourOf(state))) return { pass: false, refuse: `${contest.title}未开场或已散场，坐不了庄。` };
  const fame = readRenownLedger(state.varTree)[BANK_RENOWN_KIND];
  if (fame < bankFloor()) return { pass: false, refuse: `坐庄要${BANK_RENOWN_KIND}到「${BANK_TIER_LABEL}」，你眼下 ${fame}，看客不认你的盘。` };
  const day = dayOf(state);
  const flags = state.flags || [];
  const flag = contestFlag(contestId, "bank", day);
  if (flags.includes(flag)) return { pass: false, refuse: `今日${contest.title}的庄已经坐过了。` };
  if (flags.includes(contestFlag(contestId, "enter", day))) return { pass: false, refuse: `你今日下场比过${contest.title}，不能再坐庄。` };
  if (flags.includes(contestFlag(contestId, "bet", day))) return { pass: false, refuse: `你今日押了${contest.title}的注，不能再坐庄。` };
  const { monthIndex } = getPaomaCycleInfo(state.time);
  const table = liveOdds(state, contestId);
  const money = Math.max(0, Number(state.char?.money) || 0);
  const fit = fitBankPool(contestId, monthIndex, table, festivalBetCap(betLensOf(state)) * table.length, money);
  if (!fit) return { pass: false, refuse: "身上银两撑不起这个盘口，最坏一门都赔不起。" };
  return { pass: true, contest, flag, monthIndex, table, ...fit };
}

export function settleBank(state, contestId) {
  const probe = probeBank(state, contestId);
  if (!probe.pass) return probe.refuse ? err(probe.refuse) : { changes: {}, logs: [] };
  const { contest, flag, monthIndex, pool, stakes } = probe;
  const winner = bookWinner(contestId, monthIndex, readPaomaRecords(state.varTree), slainNames(state.varTree));
  const ledger = bankLedger(stakes, winner?.npcId);
  const changes = {
    flags: [...(state.flags || []), flag],
    char: { ...state.char, money: (state.char.money || 0) + ledger.house },
    varTree: bookWrite(monthIndex, (ed) => ({
      ...ed,
      banks: { ...(ed.banks || {}), [contestId]: { pool, takings: ledger.takings, paid: ledger.paid, house: ledger.house, winner: winner?.name || null } },
    })),
  };
  const net = ledger.house >= 0 ? `净赚 ${ledger.house} 两` : `倒贴 ${-ledger.house} 两`;
  return {
    changes,
    logs: [{ t: "sys", text: `  【坐庄】${contest.title}收注 ${ledger.takings} 两、赔出 ${ledger.paid} 两——${winner?.name}夺魁，你${net}。` }],
    facts: [
      `事件：跑马大会·${contest.title}玩家坐庄`,
      `看客下注：${ledger.rows.filter((r) => r.stake > 0).map((r) => `${r.name}${r.stake}两@${r.odds}`).join("、")}（抽水 ${Math.round(HOUSE_EDGE * 100)}%）`,
      `赛果：${winner?.name}夺魁；庄家收 ${ledger.takings} 两、赔 ${ledger.paid} 两，${net}`,
    ].join("\n"),
    settle: `${contest.title}散场，${winner?.name}夺了魁，你这庄${net}`,
  };
}

// —— PAOMA-4d 放假风声：须该项开场前、本人在跑马场或跑马大客栈大堂、耗一时辰；
// 对象是本届到场的真实参赛者。风声只写盘口公开状态（跑马盘口[届].rumors），赛果仍取 bookWinner。
// 已被听墙角揭示者风声压不过真情报，拒；同届同项同人只许放一次（被识破也算）。
export function probeRumor(state, contestId, npcId) {
  const contest = FESTIVAL_CONTESTS[contestId];
  if (!contest || !BOOK_CONTESTS.includes(contestId)) return { pass: false, refuse: "这项不开盘口，风声放了也没人听。" };
  const refuse = paomaPhaseRefuse(state);
  if (refuse) return { pass: false, refuse };
  if (state?.room?.name !== PAOMA_VENUE.district || !PAOMA_INTEL_ROOMS.includes(state?.innerRoomName)) {
    return { pass: false, refuse: `放风声得在${PAOMA_VENUE.district}的${PAOMA_INTEL_ROOMS.join("或")}，人多嘴杂才传得开。` };
  }
  if (hasContestStarted(contest, hourOf(state))) return { pass: false, refuse: `${contest.title}已经开场，庄家的牌早挂定了。` };
  const pick = liveOdds(state, contestId).find((o) => o.npcId === npcId);
  if (!pick) return { pass: false, refuse: "本届场上没有这个人。" };
  const { monthIndex } = getPaomaCycleInfo(state.time);
  if ((state.flags || []).includes(rumorFlag(contestId, npcId, monthIndex))) {
    return { pass: false, refuse: `${pick.name}的风声这届已经放过了。` };
  }
  if (knownIntel(state.varTree, monthIndex, contestId).includes(npcId)) {
    return { pass: false, refuse: `${pick.name}的底细早被人打听实了，假风声压不住。` };
  }
  return { pass: true, contest, monthIndex, pick, caught: rumorCaught(contestId, npcId, monthIndex, state.char?.special) };
}

export function settleRumor(state, contestId, npcId) {
  const probe = probeRumor(state, contestId, npcId);
  if (!probe.pass) return probe.refuse ? err(probe.refuse) : { changes: {}, logs: [] };
  const { contest, monthIndex, pick, caught } = probe;
  const changes = { time: (state.time || 0) + 1, flags: [...(state.flags || []), rumorFlag(contestId, npcId, monthIndex)] };
  if (caught) {
    favorChangeByNpcId(state, changes, npcId, RUMOR_CAUGHT_FAVOR);
    mergeChange(changes, "varTree", renownWrite("侠名", RUMOR_CAUGHT_RENOWN));
    return {
      changes,
      logs: [{ t: "sys", text: `  【风声】编排${pick.name}带伤的话被人当面戳穿——${pick.name}好感 ${RUMOR_CAUGHT_FAVOR}，侠名 ${RUMOR_CAUGHT_RENOWN}，赔率没动。` }],
      facts: [
        `事件：跑马大会·放假风声（${contest.title}）`,
        `玩家四处散播「${pick.name}身上带着暗伤」，被知情人当众戳穿，没人信（赔率未变）`,
        `后果：${pick.name}记恨（好感 ${RUMOR_CAUGHT_FAVOR}），江湖上侠名受损（${RUMOR_CAUGHT_RENOWN}）`,
      ].join("\n"),
    };
  }
  mergeChange(changes, "varTree", bookWrite(monthIndex, (ed) => {
    const rumors = ed.rumors && typeof ed.rumors === "object" ? ed.rumors : {};
    const list = Array.isArray(rumors[contestId]) ? rumors[contestId] : [];
    return { ...ed, rumors: { ...rumors, [contestId]: [...list, npcId] } };
  }));
  const after = liveOdds({ ...state, varTree: changes.varTree(state.varTree) }, contestId).find((o) => o.npcId === npcId);
  return {
    changes,
    logs: [{ t: "sys", text: `  【风声】${contest.title}：「${pick.name}带着暗伤」传遍了场子，赔率 ${pick.odds}→${after.odds}。` }],
    facts: [
      `事件：跑马大会·放假风声（${contest.title}）`,
      `玩家四处散播「${pick.name}身上带着暗伤」，看客与庄家信了几分（真假只有玩家知道，不许写破）`,
      `盘口据此改公开赔率：${pick.name} ${pick.odds}→${after.odds}；风声不改赛果`,
    ].join("\n"),
  };
}
