// P2-8 欢喜教·每月初五擂台（recurring，不占香2一次性任务链）。
// 月制与跑马大会同一把尺（getPaomaCycleInfo，30 天月），初五=dayInMonth 5。
// 铁律：对手注入、胜负奖励全走系统账；提示只作 facts 交 AI，绝不预制正文；
// spar 点到为止不夺物（duelSpoilsAllowed 口径）。首胜罗琦给一次性大奖，
// 之后再赢只给声誉（主人裁定 C）。
import { getPaomaCycleInfo } from "./paomaSchedule.js";
import { CATALOG_INDEX, makeCatalogItem } from "../../data/items/catalog.js";
import { seededRand } from "../../../utils/seededRandom.js";

export const HUANXI_ARENA_DAY = 5;
export const ARENA_DISTRICT = "天都镇";
export const ARENA_INNER = "天都香行";

export function isArenaDay(time = 0) {
  return getPaomaCycleInfo(time).dayInMonth === HUANXI_ARENA_DAY;
}

// 对手班底：三场连胜制（沿用香2 人设——愣头侠客/擂台冒充者/外乡刀客），
// 每月轮换一位压轴（当月种子定，三方真实江湖把式）。罗琦是驻场人物不注入。
export const ARENA_LADDER = [
  { key: "s1", name: "初五擂·愣头侠客", levelCap: 1, prizeMoney: 20 },
  { key: "s2", name: "初五擂·擒拿好手", levelCap: 2, prizeMoney: 30 },
  { key: "s3", name: "初五擂·外乡刀客", levelCap: 2, prizeMoney: 40 },
];
export const ARENA_BOSS = { name: "罗琦", id: "resident_luoqi", levelCap: 4 };

// 连胜账：varTree.世界.欢喜擂[monthIndex] = { wins: [key...], bossWon: true }
export function arenaMonthIndex(time = 0) {
  return getPaomaCycleInfo(time).monthIndex;
}

// 当月擂台注入名册（未到初五/已过手的不再上台）：返回要注入天都香行的对手数组。
export function arenaRoster(time = 0, varTree) {
  if (!isArenaDay(time)) return [];
  const m = arenaMonthIndex(time);
  const ledger = varTree?.世界?.欢喜擂?.[`m${m}`] || {};
  const wins = new Set(ledger.wins || []);
  return ARENA_LADDER.filter((o) => !wins.has(o.key)).map((o) => ({
    id: `huanxi_arena_${o.key}`,
    name: o.name,
    levelCap: o.levelCap,
    brief: "每月初五欢喜教擂台的打擂者，点到为止。",
    spar: true,          // 点到为止——duelSpoilsAllowed 不夺物
    arenaBout: o.key,    // 结算认这个戳
    hostile: false,
  }));
}

// 是否可以挑战罗琦：三战全胜的当月才放行
export function bossOpen(time = 0, varTree) {
  const m = arenaMonthIndex(time);
  const ledger = varTree?.世界?.欢喜擂?.[`m${m}`] || {};
  return ARENA_LADDER.every((o) => (ledger.wins || []).includes(o.key));
}

// 胜场结算（纯函数）：返回 { repGain, money, items, logs, ledgerPatch, firstBoss }
// items 命中 CATALOG_INDEX 真实条目（主人裁定 A：安神檀香类小件，不放贵重孤品）。
export function settleArenaBout(time, varTree, npc, { outcome } = {}) {
  if (!isArenaDay(time) || outcome !== "win" || !npc?.arenaBout) return null;
  const bout = ARENA_LADDER.find((o) => o.key === npc.arenaBout);
  if (!bout) return null;
  const m = arenaMonthIndex(time);
  const key = `m${m}`;
  const ledger = varTree?.世界?.欢喜擂?.[key] || {};
  const wins = new Set(ledger.wins || []);
  // Review 四轮修：wins 是「当前连胜」账（落败清零），paid 是「已付彩头」账（当月不回头）——
  // 两账分离，不然胜→负→再胜能把同一份彩头重复领一遍。
  const paid = new Set(ledger.paid || ledger.wins || []); // 无 paid 的是升级前旧账：那些胜场都已付过
  const alreadyPaid = paid.has(bout.key);
  wins.add(bout.key);
  paid.add(bout.key);
  const ledgerPatch = { key, wins: [...wins], paid: [...paid], bossWon: ledger.bossWon || false };
  if (alreadyPaid) {
    return { repeat: true, repGain: 0, money: 0, items: [],
      logs: [{ t: "sys", text: `  【初五擂】再胜 ${npc.name.replace(/^初五擂·/, "")}——彩头当月已结，连胜账 +1。` }],
      ledgerPatch };
  }
  return {
    repGain: 2,
    money: bout.prizeMoney,
    items: [],
    logs: [{ t: "sys", text: `  【初五擂】胜 ${npc.name.replace(/^初五擂·/, "")}——彩头 ${bout.prizeMoney} 两，欢喜教声誉 +2。` }],
    ledgerPatch,
  };
}

// 落败断连胜（Review 修）：输给任何打擂者，当月连胜账清零重来——「连胜三场」字面即连续。
export function arenaLossPatch(time, varTree, npc) {
  if (!isArenaDay(time) || !npc?.arenaBout) return null;
  const m = arenaMonthIndex(time);
  const key = `m${m}`;
  const ledger = varTree?.世界?.欢喜擂?.[key] || {};
  if (!(ledger.wins || []).length) return null;
  return { key, wins: [], paid: ledger.paid || [], bossWon: ledger.bossWon || false };
}

// 罗琦 boss 战结算：首胜一次性大奖（安神檀香×2 + 100 两 + 声誉 +10），
// 之后每月再赢只给声誉 +5（裁定 C）。记 flag huanxi_arena_boss_first 一次性。
export function settleArenaBoss(time, varTree, flags, npc, { outcome } = {}) {
  if (!isArenaDay(time) || outcome !== "win" || npc?.name !== ARENA_BOSS.name) return null;
  if (!bossOpen(time, varTree)) return null;
  // 当月已赢过罗琦：本月账已结，再挑战零发（裁定 C「每月可挑战」——每月只结一次）
  const m = arenaMonthIndex(time);
  const ledger = varTree?.世界?.欢喜擂?.[`m${m}`] || {};
  if (ledger.bossWon) return null;
  const first = !(flags || []).includes("huanxi_arena_boss_first");
  const items = first
    ? [makeCatalogItem({ name: "安神檀香", category: "misc", quality: "绿" }),
       makeCatalogItem({ name: "安神檀香", category: "misc", quality: "绿" })]
    : [];
  return {
    first,
    repGain: first ? 10 : 5,
    money: first ? 100 : 0,
    items,
    firstFlag: first ? "huanxi_arena_boss_first" : null,
    logs: first
      ? [{ t: "sys", text: "  【初五擂】你胜了罗琦——彩头 100 两、安神檀香×2，欢喜教声誉 +10。" }]
      : [{ t: "sys", text: "  【初五擂】再胜罗琦——欢喜教声誉 +5。" }],
  };
}

// 提示词 facts（只注入不直出）：初五当天一句话交 AI 自然带出台上热闹。
export function buildArenaNote(time = 0) {
  if (!isArenaDay(time)) return "";
  return `[世界节气·欢喜教初五擂台] 今日是每月初五，天都香行前院擂台开台——连胜三场者可向圣女罗琦讨教。闲谈可自然带过一两句台上的喝彩与药香，不要替玩家写参赛过程。`;
}
