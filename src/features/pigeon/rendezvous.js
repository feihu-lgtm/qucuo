// 书信约会：托信鸽约某人在某地相见，一天之后 ta 到你选的内层房间，在那里等足一日。
// ---------------------------------------------------------------------------
// 存档键 varTree.世界.约会：[{ id, npcName, district, inner, note, sentAt, arriveAt, leaveAt, status }]
//   status：pending 在路上 → arrived 已到、等你 → met 见到了 / missed 没等到你 / declined 没来；
//   见到或没等到之后，到 leaveAt 收尾（done），人回到原来的营生。
// 落点只能是玩家解锁了的内层房间（界面经 app/letters.js 的 useRendezvousPlaces 给候选）。
// 人怎么「到」：在场就改 room.npcs，别处就改 roomCache 那一据点的名单；都钉 pursuitInnerRoom
// （内层可见性第一优先级，roam 与日更名单都不挪钉住的人），游走冒险者同步游走册落点并上驻足锁。
import { add, updateField } from "../../domain/rules/state/applyWrite.js";
import { systemAffectionDelta } from "../../domain/rules/state/affection.js";
import { getDistrictAnchor, getResidentRoomForNpc } from "../../domain/rules/map/innerMap.js";
import { findNpcObject } from "../../domain/rules/npc/npcLookup.js";
import { RESIDENT_NPCS } from "../../domain/data/npc/residentNpcs.js";
import { pigeonDelayShichen } from "./logic.js";
import { getTimeStr } from "../../utils/mudHelpers.js";

export const RENDEZVOUS_TUNE = {
  travelTurns: 24, // 一天后到
  waitTurns: 24, // 到了等一天
  metAffection: 3,
  missedAffection: -2,
  minAffection: 15, // 好感不到这一档（陌生）婉拒
  replyLeadTurns: 4, // 回信至迟在赴约前两个时辰到
};

// 答不答应由系统先定（说书人只照着写回信）：生气的不来，交情太浅的婉拒，其余应约。
export function decideRendezvous(state, npcName) {
  const attrs = state.varTree?.角色?.[npcName] || {};
  if (attrs.生气状态?.active) return { answer: "decline", reason: "angry" };
  const aff = typeof attrs.好感度 === "number" ? attrs.好感度 : 0;
  if (aff < RENDEZVOUS_TUNE.minAffection) return { answer: "decline", reason: "stranger" };
  return { answer: "accept", reason: "" };
}

const listOf = (varTree) => (Array.isArray(varTree?.世界?.约会) ? varTree.世界.约会 : []);

export function pendingRendezvousWith(varTree, npcName) {
  return listOf(varTree).find((r) => r.npcName === npcName && (r.status === "pending" || r.status === "arrived")) || null;
}

const placeLabel = (r) => (r.inner ? `${r.district}·${r.inner}` : r.district);

// 寄约信：耗一只信鸽，写进往来与约会单；同一个人同时只能有一桩约。
export function sendRendezvousLetter(state, npcName, { district, inner, note = "" } = {}) {
  if (!npcName || !district) return { logs: [{ t: "sys", text: "  约在哪儿还没定。" }] };
  if (findNpcObject(state, npcName).beast) return { logs: [{ t: "sys", text: `  ${npcName}不通书信，约不成。` }] };
  if ((state.char?.pigeons || 0) <= 0) return { logs: [{ t: "sys", text: "  你手头没有信鸽——去驿站买鸽子再来约。" }] };
  const existing = pendingRendezvousWith(state.varTree, npcName);
  if (existing) return { logs: [{ t: "sys", text: `  你和${npcName}已有一桩约在${placeLabel(existing)}，先赴了那一桩。` }] };

  const time = state.time || 0;
  const arriveAt = time + RENDEZVOUS_TUNE.travelTurns;
  const decision = decideRendezvous(state, npcName);
  const entry = {
    id: `rdv_${npcName}_${time}`,
    npcName, district, inner: inner || null, note: String(note || "").trim(),
    sentAt: time, arriveAt, leaveAt: arriveAt + RENDEZVOUS_TUNE.waitTurns, status: "pending",
    answer: decision.answer, reason: decision.reason, replied: false,
  };
  const text = `想约你一见：${placeLabel(entry)}，明日此时，我在那里等你。${entry.note ? `\n${entry.note}` : ""}`;
  // 约信也是一封信：进飞鸽待回，对方照常回信表态（usePigeonReplies → applyPigeonReply）。
  // 回信按路程算到达，但至迟赶在赴约前到，免得人到了信还没回。
  const { delay, loc } = pigeonDelayShichen(state, npcName);
  const replyAt = time + Math.max(2, Math.min(delay * 2, RENDEZVOUS_TUNE.travelTurns - RENDEZVOUS_TUNE.replyLeadTurns));
  const pending = {
    id: `letter_send_${npcName}_${time}`, npcName, sentContent: text, arriveTime: replyAt, npcLoc: loc, channel: "pigeon",
    giftName: null, rendezvousId: entry.id,
    rendezvous: { place: placeLabel(entry), when: getTimeStr(arriveAt).split("·").slice(0, 2).join(""), answer: decision.answer, reason: decision.reason, note: entry.note },
  };
  return {
    sent: true,
    changes: {
      char: updateField("char", add("char.pigeons", -1)),
      time: time + 1,
      varTree: (previous) => {
        const chars = { ...(previous?.角色 || {}) };
        const cur = chars[npcName] || {};
        chars[npcName] = { ...cur, 飞鸽: [...(cur.飞鸽 || []), { dir: "send", content: text, turn: time, rendezvousId: entry.id }] };
        const 世界 = { ...(previous?.世界 || {}) };
        世界.约会 = [...listOf(previous), entry];
        世界.飞鸽待回 = [...(世界.飞鸽待回 || []), pending];
        return { ...previous, 角色: chars, 世界 };
      },
    },
    logs: [
      { t: "cmd", text: `> 约「${npcName}」在${placeLabel(entry)}相见` },
      { t: "item", text: `  🕊 约信已放飞，往「${loc}」，${npcName}回信表态后，约莫一日后到${placeLabel(entry)}，在那里等你一日。` },
    ],
  };
}

// ── 世界规则：到点让人到场 / 见面记账 / 等满收尾 ──

// 本地驻场的人：约在自家据点时约完留下（只解钉），约在别处则约完请走，日更名单会把他们送回家里。
const isResidentOf = (district, npcName) =>
  !!getResidentRoomForNpc(district, npcName)
  || (RESIDENT_NPCS[district] || []).some((n) => n.name === npcName);
// 游走冒险者：位置以游走册为准，约完留在原地，次日照常换防。
const isWanderer = (varTree, npcName) => !!varTree?.世界?.游走册?.[npcName];

function pin(npc, r) {
  const inner = r.inner || getDistrictAnchor(r.district) || null;
  return { ...npc, pursuitInnerRoom: inner, ...(inner ? { innerRoom: inner } : {}), rendezvousId: r.id };
}
function unpin(npc) {
  const { pursuitInnerRoom: _p, rendezvousId: _r, ...rest } = npc;
  return rest;
}

// 从当前房间、各据点缓存与名册里找出这个人的完整条目（带战斗数据、随身物）。
function locateNpc(state, roomMap, name) {
  const here = (state.room?.npcs || []).find((n) => n.name === name);
  if (here) return here;
  for (const cached of Object.values(roomMap || {})) {
    const hit = (cached?.npcs || []).find((n) => n.name === name);
    if (hit) return hit;
  }
  const found = findNpcObject(state, name);
  return found && Object.keys(found).length > 1 ? { ...found, id: found.id || `npc_${name}` } : null;
}

const playerAt = (state, r) => state.room?.name === r.district
  && (state.innerRoomName || getDistrictAnchor(r.district) || null) === (r.inner || getDistrictAnchor(r.district) || null);

export function runRendezvous(state, { roomMap = {} } = {}) {
  const list = listOf(state.varTree);
  if (!list.length) return null;
  const time = state.time || 0;
  const logs = [];
  const updates = new Map(); // id → patch
  let room = state.room;
  let cache = roomMap;
  let roomTouched = false;
  let cacheTouched = false;
  const wanderPatch = {};
  const lockPatch = {};
  const affection = [];

  const removeEverywhere = (name, keepDistrict = null) => {
    // 赴约期间一人只在一处：别处名单里的他先请走（驻场者约完后由日更名单送回家里）
    if (room?.name !== keepDistrict && (room?.npcs || []).some((n) => n.name === name)) {
      room = { ...room, npcs: room.npcs.filter((n) => n.name !== name) }; roomTouched = true;
    }
    for (const [d, cached] of Object.entries(cache)) {
      if (d === keepDistrict || d === room?.name || !Array.isArray(cached?.npcs)) continue;
      if (!cached.npcs.some((n) => n.name === name)) continue;
      cache = { ...cache, [d]: { ...cached, npcs: cached.npcs.filter((n) => n.name !== name) } }; cacheTouched = true;
    }
  };
  const placeAt = (r, npc) => {
    if (room?.name === r.district) {
      const others = (room.npcs || []).filter((n) => n.name !== npc.name);
      room = { ...room, npcs: [...others, pin(npc, r)] }; roomTouched = true;
    } else if (cache[r.district]) {
      const cached = cache[r.district];
      cache = { ...cache, [r.district]: { ...cached, npcs: [...(cached.npcs || []).filter((n) => n.name !== npc.name), pin(npc, r)] } }; cacheTouched = true;
    } else return false;
    return true;
  };
  const releaseAt = (r) => {
    const strip = (npcs) => (npcs || []).flatMap((n) => {
      if (n.name !== r.npcName || n.rendezvousId !== r.id) return [n];
      return isResidentOf(r.district, n.name) || isWanderer(state.varTree, n.name) ? [unpin(n)] : [];
    });
    if (room?.name === r.district) { room = { ...room, npcs: strip(room.npcs) }; roomTouched = true; }
    else if (cache[r.district]) { cache = { ...cache, [r.district]: { ...cache[r.district], npcs: strip(cache[r.district].npcs) } }; cacheTouched = true; }
  };

  for (const r of list) {
    if (r.status === "pending" && time >= r.arriveAt && r.answer === "decline") {
      updates.set(r.id, { status: "declined", endedAt: time });
      continue;
    }
    if (r.status === "pending" && time >= r.arriveAt) {
      const angry = state.varTree?.角色?.[r.npcName]?.生气状态?.active;
      const npc = angry ? null : locateNpc(state, cache, r.npcName);
      if (!npc || !placeAt(r, npc)) {
        updates.set(r.id, { status: "declined", endedAt: time });
        logs.push({ t: "sys", text: angry ? `  ${r.npcName}气还没消，没有赴${placeLabel(r)}之约。` : `  ${r.npcName}没能赶到${placeLabel(r)}，这一约落了空。` });
        continue;
      }
      removeEverywhere(r.npcName, r.district);
      if (state.varTree?.世界?.游走册?.[r.npcName]) wanderPatch[r.npcName] = { at: r.district, inner: r.inner || null };
      lockPatch[r.npcName] = r.leaveAt;
      const met = playerAt(state, r);
      updates.set(r.id, { status: met ? "met" : "arrived", arrivedAt: time, ...(met ? { metAt: time } : {}) });
      if (met) affection.push([r.npcName, RENDEZVOUS_TUNE.metAffection]);
      logs.push(met
        ? { t: "affection", text: `  ✦ ${r.npcName}如约而至，在${placeLabel(r)}与你相见。` }
        : { t: "sys", text: `  ${r.npcName}已到${placeLabel(r)}，在那里等你。` });
      continue;
    }
    if (r.status === "arrived" && playerAt(state, r)) {
      updates.set(r.id, { status: "met", metAt: time });
      affection.push([r.npcName, RENDEZVOUS_TUNE.metAffection]);
      logs.push({ t: "affection", text: `  ✦ ${r.npcName}正在${placeLabel(r)}等你——这一约，赴上了。` });
      continue;
    }
    if ((r.status === "arrived" || r.status === "met") && time >= r.leaveAt) {
      releaseAt(r);
      updates.set(r.id, { status: r.status === "met" ? "done" : "missed", endedAt: time });
      if (r.status === "arrived") {
        affection.push([r.npcName, RENDEZVOUS_TUNE.missedAffection]);
        logs.push({ t: "sys", text: `  ${r.npcName}在${placeLabel(r)}等了一日，没等到你，悻悻离开了。` });
      }
    }
  }

  if (!updates.size) return null;
  const charm = state.char?.special?.魅力 ?? 5;
  return {
    changes: {
      // 本规则同步跑在同一拍里，按据点名对上才替换，换了房就不动
      ...(roomTouched ? { room: (prev) => (prev?.name === room.name ? room : prev) } : {}),
      varTree: (previous) => {
        let tree = { ...previous, 世界: { ...(previous?.世界 || {}) } };
        tree.世界.约会 = listOf(previous).map((r) => (updates.has(r.id) ? { ...r, ...updates.get(r.id) } : r));
        if (Object.keys(wanderPatch).length) {
          const book = { ...(tree.世界.游走册 || {}) };
          for (const [name, p] of Object.entries(wanderPatch)) if (book[name]) book[name] = { ...book[name], ...p };
          tree.世界.游走册 = book;
        }
        if (Object.keys(lockPatch).length) tree.世界.驻足锁 = { ...(tree.世界.驻足锁 || {}), ...lockPatch };
        for (const [name, delta] of affection) tree = systemAffectionDelta(tree, name, delta, { charm, time }).tree;
        return tree;
      },
    },
    ...(cacheTouched ? { roomMap: cache } : {}),
    logs,
  };
}

export const rendezvousRule = {
  id: "pigeon.rendezvous",
  deps: (state) => [state.time, state.room?.name, state.innerRoomName],
  run(state, { firstRun, roomMap } = {}) {
    if (firstRun) return null;
    return runRendezvous(state, { roomMap: roomMap || state.roomCache || {} });
  },
};


