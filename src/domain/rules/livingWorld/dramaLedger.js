// 活世界戏台亮账：把后台人际戏翻成玩家可见的「谁跟谁、发生了什么」条目。
// 数据源全是确定性事实账——事件录（编队交手/局势枢纽）、关系册（微互动结交），不新编。
// 口吻口径：玩家不在场的后台戏用「听说」传闻口吻（江湖风声本就该是二手的），
// 在场结下的关系册边与玩家亲自拍板的枢纽事件用直陈。
import { NPC_POOL } from "../../data/npc/npcPool.js";

const POOL_NAME_BY_ID = new Map((Array.isArray(NPC_POOL) ? NPC_POOL : Object.values(NPC_POOL || {})).map((n) => [n.id, n.name]));

function memberNameOf(squadDecl) {
  const first = (squadDecl?.members || [])[0];
  return (first && POOL_NAME_BY_ID.get(first)) || null;
}

// 事件录入条目：人名对人名优先（编队成员代表），无成员落到编队名；玩家直陈事件不套「听说」。
function eventEntry(ev, registry) {
  const squads = registry?.roamingSquads || [];
  const winnerDecl = ev.winnerSquad ? squads.find((s) => s.id === ev.winnerSquad) : null;
  const loserDecl = ev.loserSquad ? squads.find((s) => s.id === ev.loserSquad) : null;
  const winnerMember = memberNameOf(winnerDecl);
  const loserMember = memberNameOf(loserDecl);
  const tone = ev.tone === "direct" ? "direct" : "rumor";
  let text;
  if (winnerMember && loserMember && winnerDecl && loserDecl) {
    // 战果细节入文：同一对子的复赛因 flavor 不同而异文——stock 措辞一字不差
    // 会把实打实的两回交手压成一条（去重误伤异文复赛的实证修）。
    const detail = ev.flavor ? `${loserMember}那厢${ev.flavor}` : `${loserMember}吃了亏，放话改日要找回场子`;
    text = `听说${winnerMember}领着${winnerDecl.name || ev.winnerSquad}，在${ev.district}与${loserMember}带的${loserDecl.name || ev.loserSquad}交了一回手——${winnerMember}占了上风，${detail}。`;
  } else if (tone === "direct") {
    text = `${(ev.text || "").replace(/。$/, "")}。`;
  } else {
    text = `听说${(ev.text || "").replace(/。$/, "")}。`;
  }
  return { id: ev.id, day: ev.day ?? 0, turn: ev.turn ?? 0, tone, text };
}

// 关系册边入条目：直陈（结成时玩家必在同屋目睹）。
function relationEntry(key, edge) {
  const [a, b] = key.split("|");
  const closeness = edge?.closeness || 1;
  const tail = closeness >= 3 ? "已是过命的交情" : closeness >= 2 ? "交情又深了一层" : "近日越走越近";
  return {
    id: `rel_${key}`,
    day: Math.floor((edge?.lastTurn || 0) / 24),
    turn: edge?.lastTurn || 0,
    tone: "direct",
    text: `${a}与${b}结下「${edge?.tag || "旧识"}相交」的情分，${tail}。`,
  };
}

// 主入口：合并两账，按回合新→旧排序，封顶 limit 条。
// 事件只收风声已传到玩家当前据点的（knownDistricts 地理传播纪律）；
// 玩家位置缺失时（如纯测试态）放宽为全录，保证面板不空。
export function buildDramaEntries(state, registry, { limit = 12 } = {}) {
  const world = state?.varTree?.世界 || {};
  const here = state?.room?.name || null;
  const entries = [];
  for (const ev of world.事件录 || []) {
    if (!ev?.text) continue;
    if (here && !(ev.knownDistricts || []).includes(here)) continue;
    entries.push(eventEntry(ev, registry));
  }
  for (const [key, edge] of Object.entries(world.关系册 || {})) {
    if (!key.includes("|")) continue;
    entries.push(relationEntry(key, edge));
  }
  entries.sort((x, y) => (y.turn || 0) - (x.turn || 0));
  // 同文去重：同一对编队连日交手，传闻条目逐字撞文时只留最新一条
  //（与 getKnownEventsForDistrict 同口径——一字不差的风声不并排躺）。
  const seenText = new Set();
  const deduped = entries.filter((en) => {
    if (seenText.has(en.text)) return false;
    seenText.add(en.text);
    return true;
  });
  entries.length = 0;
  entries.push(...deduped);
  return entries.slice(0, limit);
}
