// #752 U10 客栈赛事期事件与服务（设计稿 2.3/2.1）——rollPaomaInnEvent/playPaomaInnEvent。
// 铁律：INN_EVENT_POOL 每条只有 id/fact(提示词)/数值，正文全走 narrativeBeat AI 现写；
// AI 失败/空正文/换房/切档零扣零发（通道保证）；事件骰子 seededRand(day+room) 保重裁同一件事。
import { seededRand } from "../../../utils/seededRandom.js";
import { intimacyGate } from "../npc/intimacy.js";
import { NPC_POOL } from "../../data/npc/npcPool.js";
import { RESIDENT_NPCS } from "../../data/npc/residentNpcs.js";
import { ADVENTURER_POOL_IP as ADVENTURERS_IP_RAW } from "../../data/dungeon/adventurersIP.js";

const ADVENTURERS_IP = ADVENTURERS_IP_RAW || [];
// npcId → 名册条目（domain 同源版，与 features/festival/logic.js resolveFestivalNpc 同一数据）。
export function resolveInnNpc(npcId) {
  if (!npcId) return null;
  const poolHit = (NPC_POOL || []).find?.((n) => n.id === npcId) || null;
  if (poolHit) return poolHit;
  const advHit = (ADVENTURERS_IP || []).find?.((n) => n.id === npcId) || null;
  if (advHit) return advHit;
  for (const group of Object.values(RESIDENT_NPCS || {})) {
    const hit = (Array.isArray(group) ? group : []).find((n) => n.id === npcId);
    if (hit) return hit;
  }
  return null;
}
import { getPaomaCycleInfo } from "./paomaSchedule.js";
import { CATALOG_INDEX, makeCatalogItem } from "../../data/items/catalog.js";
import { applyWrite, add } from "../state/applyWrite.js";

export const INN_FEED_COST = 15;
export const INN_BATH_COST = 8;
export const INN_FEED_ITEM = "黑豆健蹄料";

// 事件池：fact 只作提示词，绝不直出玩家正文。数值 effect 由 settle 落账。
export const INN_EVENT_POOL = {
  commerce: [
    { id: "fangqi", fact: "炒房契的掮客在满堂人堆里倒手地契，玩家跟风沾了一手，转手净赚 40 两。", moneyDelta: 40 },
    { id: "yaoshi", fact: "驮队药商缺现银急出手一批川贝，玩家低买一转手，净赚 30 两。", moneyDelta: 30 },
    { id: "tanwei", fact: "邻摊汉子相中玩家腰间物件，愿以 25 两现银割爱。", moneyDelta: 25 },
  ],
  brawl: [
    { id: "xunbu", fact: "醉酒巡捕刀手拍桌寻衅，认错了人，揪着玩家不放要见个高低。", combatNpc: { name: "醉酒巡捕刀手", levelCap: 2 } },
    { id: "kangba", fact: "康巴汉子喝多了青稞，嫌玩家挡了他看上的座位，捋袖子就要动手。", combatNpc: { name: "醉酒的康巴汉子", levelCap: 2 } },
  ],
  trade: [
    { id: "siliao", fact: "马贩子怀里还揣着最后一袋黑豆健蹄料，25 两，识货的来。", moneyCost: 25, grantItem: "黑豆健蹄料" },
    { id: "koufeng", fact: "角落里有个醉眼惺忪的老客，30 两卖一句子夜主使的口风。", moneyCost: 30, grantFlag: "paoma_midnight_revealed" },
  ],
};

const WEIGHTS_BY_ROOM = {
  跑马大客栈大堂: [["commerce", 40], ["brawl", 35], ["trade", 25]],
  客栈二楼雅间: [["trade", 40], ["commerce", 30], ["romance", 30]],
  客栈暖汤浴阁: [["commerce", 40], ["romance", 40], ["brawl", 20]],
  客栈后院大马厩: [["trade", 50], ["brawl", 30], ["commerce", 20]],
};

function pickWeightedKey(pairs, rng) {
  const total = pairs.reduce((a, [, w]) => a + w, 0);
  let roll = rng() * total;
  for (const [key, w] of pairs) { roll -= w; if (roll < 0) return key; }
  return pairs[pairs.length - 1][0];
}

// 设计稿 2.3 签名原样。romance 只从真实在场、可见、intimacyGate 解锁且非 forbidden 的具名 NPC 挑；
// 兽形（beast:true）与随机路人（歌姬舞姬香客等 imported）一律不入选；没人符合降级 commerce。
export function rollPaomaInnEvent({ roomName, daysLeft, presentNpcs = [], varTree, rng }) {
  const roll = rng || Math.random;
  let kind = pickWeightedKey(WEIGHTS_BY_ROOM[roomName] || WEIGHTS_BY_ROOM.跑马大客栈大堂, roll);
  if (kind === "romance") {
    const eligible = presentNpcs.filter((npc) => !npc.beast && !npc.imported
      && intimacyGate(npc, Number(varTree?.角色?.[npc.name]?.好感度) || 0).unlocked);
    if (!eligible.length) kind = "commerce";
    else return { kind, npcId: eligible[Math.floor(roll() * eligible.length)].id, roomName, daysLeft };
  }
  const pool = INN_EVENT_POOL[kind];
  return { kind, ...pool[Math.floor(roll() * pool.length)], roomName, daysLeft };
}

// —— 闸 + 落账（probe/settle 对，供 narrateFestivalBeat 重裁） ——
export function innEventFlag(day, roomName) { return `paoma_inn_${day}_${roomName}`; }

export function probeInnEvent(state, { roomName } = {}) {
  const day = Math.floor((state.time || 0) / 24);
  if ((state.flags || []).includes(innEventFlag(day, roomName))) return { pass: false, refuse: "今日此处已有过一场际遇，且歇歇。" };
  const phase = getPaomaCycleInfo(state.time).phase;
  if (phase === "idle") return { pass: false, refuse: "大会未开，客栈里冷清清的。" };
  return { pass: true, day };
}

export function judgeInnEvent(state, { roomName } = {}) {
  const day = Math.floor((state.time || 0) / 24);
  const rng = seededRand(0, `paomaInn|${day}|${roomName}`);
  const { daysLeft } = getPaomaCycleInfo(state.time);
  return rollPaomaInnEvent({
    roomName,
    daysLeft,
    presentNpcs: state.room?.npcs || [],
    varTree: state.varTree,
    rng,
  });
}

export function settleInnEvent(state, { roomName } = {}) {
  const probe = probeInnEvent(state, { roomName });
  if (!probe.pass) return { changes: {}, logs: probe.refuse ? [{ t: "err", text: `  ${probe.refuse}` }] : [] };
  const event = judgeInnEvent(state, { roomName });
  const flags = state.flags || [];
  const changes = { flags: [...flags, innEventFlag(probe.day, roomName)], time: (state.time || 0) + 1 };
  const logs = [];
  const facts = [`事件：跑马大会客栈际遇（${roomName}）`];
  const char = { ...(state.char || {}) };

  if (event.kind === "romance") {
    // 名册解析：room.npcs 条目不一定带 id/全字段——按 npcId 名册锁定本人（Review #3）。
    const rosterHit = resolveInnNpc(event.npcId);
    const inRoom = (state.room?.npcs || []).find((n) => n.id === event.npcId);
    const canonName = rosterHit?.name || inRoom?.name || null;
    if (!canonName) return { changes: {}, logs: [{ t: "err", text: "  阴差阳错，没能搭上话。" }] };
    // 好感按 npcId 规范名记账 +5（Review #2：相见甚欢真落账，走现有写入口）。
    const patched = applyWrite({ ...state, varTree: state.varTree }, add(["角色", canonName, "好感度"], 5));
    const finalValue = patched.finalValue;
    changes.varTree = (prev) => applyWrite({ ...state, varTree: prev }, add(["角色", canonName, "好感度"], 5)).state.varTree;
    facts.push(`${canonName}与玩家在${roomName}相逢，灯下把盏，相见甚欢。`);
    facts.push(`好感 +5（现 ${finalValue}）——系统已记，正文不许提具体数字。`);
    logs.push({ t: "affection", text: `  💗 ${canonName} 好感度 +5（→ ${finalValue}）` });
  } else {
    facts.push(event.fact);
    if (event.moneyDelta) {
      char.money = (char.money || 0) + event.moneyDelta;
      facts.push(`进账 ${event.moneyDelta} 两`);
      logs.push({ t: "sys", text: `  【客栈际遇】进账 ${event.moneyDelta} 两。` });
    }
    if (event.moneyCost) {
      if ((state.char?.money || 0) < event.moneyCost) {
        // 银两不够：闸在重裁时拒落账——正文若已写，也只是场擦肩的闲话，零扣零发。
        return { changes: {}, logs: [{ t: "err", text: `  银两不够（需 ${event.moneyCost} 两），这桩买卖没谈成。` }] };
      }
      char.money = (char.money || 0) - event.moneyCost;
      facts.push(`花销 ${event.moneyCost} 两`);
      logs.push({ t: "sys", text: `  【客栈际遇】花销 ${event.moneyCost} 两。` });
    }
    if (event.grantItem) {
      const entry = CATALOG_INDEX[event.grantItem];
      const item = entry ? makeCatalogItem(entry) : { name: event.grantItem, quality: "绿" };
      changes.inv = (prev) => [...(prev || state.inv || []), item];
      facts.push(`得 ${event.grantItem}`);
    }
    if (event.grantFlag) {
      changes.flags = [...changes.flags, event.grantFlag];
      facts.push(`探得一句口风`);
    }
  }
  changes.char = char;
  const out = { changes, logs, facts: facts.join("\n") };
  if (event.combatNpc) {
    // brawl：正文落定后由通道触发决斗（combatNpc 内联，走 main 决斗屏）。
    out.duel = event.combatNpc;
  }
  return out;
}

// —— 马厩喂料服务：15 两 + 包里黑豆健蹄料，本届 horseFed ——
export function horseFedFlag(monthIndex) { return `paoma_horse_fed_${monthIndex}`; }

export function probeFeedHorse(state) {
  const phase = getPaomaCycleInfo(state.time).phase;
  if (phase === "idle") return { pass: false, refuse: "大会未开，马厩后帐还没支起来。" };
  const monthIndex = getPaomaCycleInfo(state.time).monthIndex;
  if ((state.flags || []).includes(horseFedFlag(monthIndex))) return { pass: false, refuse: "坐骑这一届已经喂足了料。" };
  if ((state.char?.money || 0) < INN_FEED_COST) return { pass: false, refuse: `银两不够（需 ${INN_FEED_COST} 两）。` };
  if (!(state.inv || []).some((it) => it.name === INN_FEED_ITEM)) return { pass: false, refuse: `包里得有一袋${INN_FEED_ITEM}——赛马集上或货郎处寻来。` };
  return { pass: true, monthIndex };
}

export function settleFeedHorse(state) {
  const probe = probeFeedHorse(state);
  if (!probe.pass) return { changes: {}, logs: probe.refuse ? [{ t: "err", text: `  ${probe.refuse}` }] : [] };
  const inv = [...(state.inv || [])];
  const idx = inv.findIndex((it) => it.name === INN_FEED_ITEM);
  inv.splice(idx, 1);
  const changes = {
    flags: [...(state.flags || []), horseFedFlag(probe.monthIndex)],
    char: { ...(state.char || {}), money: (state.char?.money || 0) - INN_FEED_COST },
    inv,
    time: (state.time || 0) + 1,
  };
  return {
    changes,
    logs: [{ t: "sys", text: `  【喂料】坐骑吃了黑豆健蹄料，蹄下生风（本届跑马 +6）。` }],
    facts: [`事件：马厩后帐喂料`, `驯马老汉接过黑豆健蹄料，细细拌了喂给玩家的坐骑，花 15 两手工钱。`, `本届跑马 horseFed 生效`].join("\n"),
  };
}

// —— 暖汤浴阁：8 两回气血三成 ——
export function probeInnBath(state) {
  const phase = getPaomaCycleInfo(state.time).phase;
  if (phase === "idle") return { pass: false, refuse: "大会未开，浴阁落着锁。" };
  if ((state.char?.money || 0) < INN_BATH_COST) return { pass: false, refuse: `银两不够（需 ${INN_BATH_COST} 两）。` };
  const hp = state.char?.hp?.[0] ?? 0;
  const maxHp = state.char?.hp?.[1] ?? 0;
  if (hp >= maxHp) return { pass: false, refuse: "气血正足，泡了也是白泡。" };
  return { pass: true };
}

export function settleInnBath(state) {
  const probe = probeInnBath(state);
  if (!probe.pass) return { changes: {}, logs: probe.refuse ? [{ t: "err", text: `  ${probe.refuse}` }] : [] };
  const [hp, maxHp] = state.char?.hp || [0, 0];
  // 回三成：按上限三成补足，不越上限。
  const healed = Math.min(maxHp, hp + Math.round(maxHp * 0.3));
  const changes = {
    char: { ...(state.char || {}), money: (state.char?.money || 0) - INN_BATH_COST, hp: [healed, maxHp] },
    time: (state.time || 0) + 1,
  };
  return {
    changes,
    logs: [{ t: "sys", text: `  【暖汤】气血 ${hp} → ${healed}。` }],
    facts: [`事件：暖汤浴阁泡汤`, `玩家花 8 两泡了一回暖汤，疲乏尽去，气血回升三成。`].join("\n"),
  };
}
