// 书信约会：托信鸽约某人在某地相见，提前一个时辰到你选的内层房间，在那里等足一日。
// ---------------------------------------------------------------------------
// 存档键 varTree.世界.约会：[{ id, npcName, district, inner, note, sentAt, arriveAt, leaveAt, status, kind?, questId?, origin? }]
//   MAIL-1：kind（date / invite / funeral / feast / festival / urgent / missing，缺省 date）、questId（邀约会面挂的支线）、origin（发起方）
//   status：pending 在路上 → arrived 已到、等你 → met 见到了 / missed 没等到你 / declined 没来；
//   见到或没等到之后，到 leaveAt 收尾（done），人回到原来的营生。
// 落点只能是玩家解锁了的内层房间（界面经 app/letters.js 的 useRendezvousPlaces 给候选）。
// 人怎么「到」：在场就改 room.npcs，别处就改 roomCache 那一据点的名单；都钉 pursuitInnerRoom
// （内层可见性第一优先级，roam 与日更名单都不挪钉住的人），游走冒险者同步游走册落点并上驻足锁。
import { add, updateField } from "../../domain/rules/state/applyWrite.js";
import { systemAffectionDelta } from "../../domain/rules/state/affection.js";
import { getDistrictAnchor, getResidentRoomForNpc, isInnerRoomReachable } from "../../domain/rules/map/innerMap.js";
import { companionNpcEntry, isCompanionUnlockedByName, isTravelingWithYou, unlockedCompanionKeyByName } from "../../domain/rules/companion/companion.js";
import { keepGiftsAcrossRotation } from "../../domain/rules/npc/itemDelivery.js";
import { findNpcObject } from "../../domain/rules/npc/npcLookup.js";
import { RESIDENT_NPCS } from "../../domain/data/npc/residentNpcs.js";
import { pigeonDelayShichen } from "./logic.js";
import { getTimeStr } from "../../utils/mudHelpers.js";
import { isInDungeonSession } from "../../domain/rules/npc/dungeonOccupancy.js";
import { RDV_SCENE_MEET_SYS, rdvSceneUserLines } from "../../domain/rules/prompt/calls/rendezvousCalls.js";
import { waresOffer } from "../../domain/rules/letters/rendezvousAgenda.js";

export const RENDEZVOUS_TUNE = {
  travelTurns: 24, // 一天后到
  waitTurns: 24, // 到了等一天
  earlyArrivalTicks: 2, // 提前一个时辰（2 格）到场等候
  earlyArriveTurns: 2, // 同上（#1071 写法的别名，保留给它的测试与调用）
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
  return listOf(varTree).find((r) => !r.shopKey && r.npcName === npcName && (r.status === "pending" || r.status === "arrived")) || null;
}

const placeLabel = (r) => {
  const inner = r.inner || getDistrictAnchor(r.district);
  return inner ? `${r.district}·${inner}` : r.district;
};

// 寄约信：耗一只信鸽，写进往来与约会单；同一个人同时只能有一桩约。
// 此人现在能否作为普通 NPC 登场（与 residentNpcRule 同源口径）：goneFlags 已立（被囚/处决/已死）不行。
export function npcGoneForGood(state, npcName) {
  const resident = Object.values(RESIDENT_NPCS).flat().find((n) => n.name === npcName);
  return !!(resident?.goneFlags || []).some((flag) => (state.flags || []).includes(flag));
}

export function sendRendezvousLetter(state, npcName, { district, inner, note = "" } = {}) {
  if (!npcName || !district) return { logs: [{ t: "sys", text: "  约在哪儿还没定。" }] };
  if (findNpcObject(state, npcName).beast) return { logs: [{ t: "sys", text: `  ${npcName}不通书信，约不成。` }] };
  // 同伴就在身边/帐里，提笔不如开口——不让约（PR 描述口径：同伴不里约信，见面直接说话）。
  if (isCompanionUnlockedByName(state.companionState, npcName)) {
    return { logs: [{ t: "sys", text: `  ${npcName}就在你身边同行，犯不着飞鸽传书——想见面直接说话便是。` }] };
  }
  if (npcGoneForGood(state, npcName)) {
    return { logs: [{ t: "sys", text: `  ${npcName}如今已不在江湖走动，信鸽无处落脚。` }] };
  }
  // 落点可达性兜底（与 UI 候选同源）：光房间自身无锁不够，从锚点出发的路也得通——
  // 唯一通路未解锁的房间（古墟秘藏阁之类）寄了人也到不了（Review 实证）。
  const rdvCtx = { questProgress: state.questProgress, flags: state.flags, inv: state.inv, char: state.char, varTree: state.varTree };
  const target = inner || getDistrictAnchor(district);
  if (target && !isInnerRoomReachable(district, target, rdvCtx)) {
    return { logs: [{ t: "sys", text: `  ${inner ? `${district}·${inner}` : district}眼下连你自己都走不到，约在那儿谁也去不成。` }] };
  }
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
    kind: "date", origin: "player", // MAIL-1：行程种类与来源（老约会无 kind 视作 date）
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

// 副本身上有、花名册里没有的物件（多重集差：有 id 按 id，无 id 按名 + 品质计数），用于散约归并不重复复制。
function itemsMissingFrom(roster = [], copy = []) {
  const keyOf = (it) => (it?.id ? `id:${it.id}` : `n:${typeof it === "string" ? it : it?.name}|${it?.quality || ""}`);
  const left = new Map();
  for (const it of roster || []) left.set(keyOf(it), (left.get(keyOf(it)) || 0) + 1);
  const extra = [];
  for (const it of copy || []) {
    const k = keyOf(it);
    if ((left.get(k) || 0) > 0) left.set(k, left.get(k) - 1);
    else extra.push(it);
  }
  return extra;
}

// 从当前房间、各据点缓存与名册里找出这个人的完整条目（带战斗数据、随身物）。
function locateNpc(state, roomMap, name) {
  const here = (state.room?.npcs || []).find((n) => n.name === name);
  if (here) return here;
  for (const cached of Object.values(roomMap || {})) {
    const hit = (cached?.npcs || []).find((n) => n.name === name);
    if (hit) return hit;
  }
  // 驻守 / 自由驻地的随从（如化形后的白栖雪）不在普通 NPC 目录里：按名字 / 化形人名 / 别名从实时随从名册取当前条目
  const companionKey = unlockedCompanionKeyByName(state.companionState, name);
  if (companionKey) return companionNpcEntry(state.companionState, companionKey);
  const found = findNpcObject(state, name);
  return found && Object.keys(found).length > 1 ? { ...found, id: found.id || `npc_${name}` } : null;
}

// 到点落地的同源防线：gone / 正随你同行（出战或同行替补）的同伴不得当普通 NPC 摆到约会地（Review 实证）。
// 已解锁但托管 / 自由驻地（未同行）的随从可以赴约——邀约会面、随从个人支线当面开篇都靠这一步（PR #967 Review）。
const companionTravelingWithYou = (companionState, npcName) => isTravelingWithYou(companionState, npcName);
const canAppearNormally = (state, npcName) => !npcGoneForGood(state, npcName) && !companionTravelingWithYou(state.companionState, npcName);

const playerAt = (state, r) => state.room?.name === r.district
  && (state.innerRoomName || getDistrictAnchor(r.district) || null) === (r.inner || getDistrictAnchor(r.district) || null);

// 赴约开戏（书信赴约闭环 PR1）：精简事实标头按 §5.6——一行写清谁、在哪、什么事、开价几何；
// 正文经 rdv.scene (phase="meet") 后台回填（fillKey 槽在标头行上），失败只少戏文。
const relationWordOf = (aff) => (aff >= 80 ? "莫逆" : aff >= 50 ? "相熟" : aff >= 20 ? "相识" : aff >= 0 ? "泛泛" : "冷淡");

export function rdvMeetSceneKey(rdv) {
  return `rdvscene:${rdv.id}`;
}

// 见面这一拍的事实标头：赴约·谁｜据点·内层｜事由：货，开价几两（看货）；其他事由按 agenda.text
export function rdvMeetHeadline(rdv, item = null, price = null) {
  const where = placeLabel(rdv);
  if (!rdv.agenda) return `  ✦ 赴约·${rdv.npcName}｜${where}`;
  const what = rdv.agenda.kind === "wares" && item
    ? `${rdv.agenda.label}：${item.name}，开价${price}两`
    : `${rdv.agenda.label}：${rdv.agenda.text}`;
  return `  ✦ 赴约·${rdv.npcName}｜${where}｜${what}`;
}

// 拼 rdv.scene(phase="meet") 的请求：全部取自系统真账（约会条目/agenda/makeItem 真实字段）
export function rdvMeetSceneRequest(state, rdv) {
  const npc = findNpcObject(state, rdv.npcName) || { name: rdv.npcName };
  const aff = Number(state.varTree?.角色?.[rdv.npcName]?.好感度) || 0;
  const offer = rdv.agenda?.kind === "wares" ? waresOffer(rdv) : null;
  const money = Number(state.char?.money) || 0;
  const agendaFactLine = rdv.agenda
    ? (offer ? `开价${offer.price}两｜手头${money >= offer.price ? "够" : "不够"}` : rdv.agenda.text)
    : "";
  const othersHere = (state.room?.npcs || []).filter((n) => n?.name && n.name !== rdv.npcName).map((n) => n.name).join("、");
  const npcLine = `${npc.name}（${[npc.gender, npc.title, npc.personality || npc.brief].filter(Boolean).join("，")}）`;
  return {
    request: {
      sys: RDV_SCENE_MEET_SYS,
      user: rdvSceneUserLines({
        district: rdv.district, inner: rdv.inner || "", timeLabel: getTimeStr(state.time).replace(/·\d+:\d+$/, ""),
        othersHere, npcLine, relationWord: relationWordOf(aff),
        letterBody: rdv.letterBody || "",
        agendaLabel: rdv.agenda?.label || "相见", agendaFactLine,
        item: offer?.item || null,
      }),
    },
    offer,
    npc,
  };
}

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
  // 等候期间自愈补钉：游走冒险者跨子夜被 residentNpcRule 换新身时会丢掉 pursuitInnerRoom 与 rendezvousId，
  // 这里按约会单当拍补钉回去，防人跑偏或散约清不掉。
  const ensurePinned = (r) => {
    if (r.shopKey || r.together) return;
    const targetNpcs = room?.name === r.district ? (room.npcs || []) : (cache[r.district]?.npcs || null);
    if (!targetNpcs) return;
    const companionKey = unlockedCompanionKeyByName(state.companionState, r.npcName);
    const existing = targetNpcs.find((n) => n?.rendezvousId === r.id
      || n?.name === r.npcName
      || (companionKey && n?.id === companionKey));
    if (existing?.rendezvousId === r.id && typeof existing.pursuitInnerRoom === "string") return;
    const npc = existing || (canAppearNormally(state, r.npcName) ? locateNpc(state, cache, r.npcName) : null);
    if (npc) placeAt(r, npc);
  };
  const departedCopies = []; // 散场时被清掉的唯一副本——身上的礼要寄存，不能跟着没了（#745 口径）
  const companionReturns = {}; // 随从临时副本身上、花名册里还没有的现场礼物 → 散约时归并回花名册（兜底旧状态）
  const releaseAt = (r) => {
    // 按唯一的 rendezvousId 认放置的赴约副本，不要求条目名与约会单上的名字相同（PR #967 Review）：
    // 从随从名册放上去的驻守随从（化形白栖雪）条目名是槽位规范名「雪豹」，约会单记的是「白栖雪」。
    // 随从副本散约后直接撤走（她的东西随名册走，不进散场寄存）；驻场 / 游走者照旧解钉留在原地。
    const companionKey = unlockedCompanionKeyByName(state.companionState, r.npcName);
    const strip = (npcs) => (npcs || []).flatMap((n) => {
      if (!n?.rendezvousId || n.rendezvousId !== r.id) return [n];
      if (companionKey && n.id === companionKey) {
        const extra = itemsMissingFrom(state.companionState?.[companionKey]?.data?.carriedItems, n.carriedItems);
        if (extra.length) companionReturns[companionKey] = [...(companionReturns[companionKey] || []), ...extra];
        return [];
      }
      if (isResidentOf(r.district, n.name) || isWanderer(state.varTree, n.name)) return [unpin(n)];
      departedCopies.push(n);
      return [];
    });
    if (room?.name === r.district) { room = { ...room, npcs: strip(room.npcs) }; roomTouched = true; }
    else if (cache[r.district]) { cache = { ...cache, [r.district]: { ...cache[r.district], npcs: strip(cache[r.district].npcs) } }; cacheTouched = true; }
  };

  // 分号掌柜钉点让位真实约会：赴约在身（arrived/met）不钉；散约后钉点复位 pending，下一拍回分号。
  const onDate = (name) => list.some((x) => !x.shopKey && x.npcName === name
    && ((updates.get(x.id)?.status || x.status) === "arrived" || (updates.get(x.id)?.status || x.status) === "met"));
  const repin = (name) => {
    for (const x of list) if (x.shopKey && x.npcName === name && x.status !== "pending") updates.set(x.id, { status: "pending" });
  };

  const charmNow = state.char?.special?.魅力 ?? 5;
  // 见面那一刻：好感写实得数，约里要办的事当面讲明（事务挂 agendaStatus=open，等底部抉择栏表态）
  // 见面这一拍：标头行挂 fillKey 等 rdv.scene 正文回填；好感单列一行。
  const rdvNarrations = [];
  const metLogs = (r) => {
    const delta = systemAffectionDelta(state.varTree || {}, r.npcName, RENDEZVOUS_TUNE.metAffection, { charm: charmNow, time }).delta;
    const offer = r.agenda?.kind === "wares" ? waresOffer(r) : null;
    const lines = [{ t: "sys", text: rdvMeetHeadline(r, offer?.item || null, offer?.price ?? null), fillKey: rdvMeetSceneKey(r), fillSlot: 0 }];
    if (delta > 0) lines.push({ t: "affection", text: `  💗 ${r.npcName} 好感 +${delta}（赴约）` });
    rdvNarrations.push({ key: rdvMeetSceneKey(r), ...rdvMeetSceneRequest(state, r) });
    return lines;
  };
  // 见过面 scenePlayed 落旗（§2.1）：赴约记忆闭环标记这一约已开戏，散场/再约不再重开。
  const metPatch = (r) => (r.agenda ? { agendaStatus: "open", scenePlayed: true } : { scenePlayed: true });
  for (const r of list) {
    // 约的人如今随你同行：人就在身边，约见就地了结。普通约见直接结；带事由的约见当作已见上，
    // 事由照常交给下方抉择栏表态（不丢支线）。到点落地那道防线只管不把同行者摆到约会地，管不到这里。
    // 挂着任务的邀约（questId）不在这里结：照旧走到点逻辑（同行者判没来），不动支线流程，只在界面上不显示。
    if (!r.shopKey && !r.questId && (r.status === "pending" || r.status === "arrived") && companionTravelingWithYou(state.companionState, r.npcName)) {
      updates.set(r.id, r.agenda
        ? { status: "met", metAt: time, together: true, ...metPatch(r) }
        : { status: "done", endedAt: time, together: true });
      continue;
    }
    if (r.shopKey && r.status === "pending" && onDate(r.npcName)) continue;
    if (r.status === "pending" && r.answer === "decline") {
      if (time >= r.arriveAt) updates.set(r.id, { status: "declined", endedAt: time });
      continue;
    }
    // 提前一个时辰（earlyArrivalTicks = 2 格）就到约定内层房钉住等候，不再等到踩点前还在别处乱走。
    const readyAt = r.shopKey
      ? r.arriveAt
      : Math.max(Number(r.sentAt ?? 0), r.arriveAt - RENDEZVOUS_TUNE.earlyArrivalTicks);
    if (r.status === "pending" && r.answer !== "decline" && time >= readyAt) {
      const angry = state.varTree?.角色?.[r.npcName]?.生气状态?.active;
      const npc = (angry && !r.shopKey) || !canAppearNormally(state, r.npcName) ? null : locateNpc(state, cache, r.npcName);
      // 目的地据点尚未加载（玩家没去过 / 不在缓存）≠ 对方来不了：人能来就留在待放置，等玩家进了这个据点再摆上去开篇；
      // 整个等候窗口都没加载（玩家始终没去）才按失约结（PR #967 Review：未访据点的邀约被直接取消）。
      const destLoaded = room?.name === r.district || Boolean(cache[r.district]);
      // 截止时刻优先（PR #967 Review）：已过等候窗口才头一回落地（含刚刚加载的据点）一律按失约结，不再放人判会面
      if (npc && !r.shopKey && (!destLoaded || time >= r.leaveAt)) {
        if (time < r.leaveAt) continue;
        updates.set(r.id, { status: "missed", endedAt: time });
        if (r.kind !== "invite") affection.push([r.npcName, RENDEZVOUS_TUNE.missedAffection]);
        logs.push({ t: "sys", text: `  ${r.npcName}在${placeLabel(r)}等了一日，没等到你，悻悻离开了。` });
        continue;
      }
      // COOK-9b 分号掌柜驻店：同一落点钉人，钉不上（据点未载入/人暂不在）就留待下一拍，不作废、不涨好感。
      if (r.shopKey && (!npc || !placeAt(r, npc))) continue;
      // 已接战的远地挑战 / 急件行程：区分「据点尚未加载」与「NPC 不可用」——
      // 过 leaveAt 窗口正常标 missed 过期；未过窗口且目标据点未加载时留 pending 待命，玩家入城再放置。
      const districtLoaded = room?.name === r.district || Boolean(cache[r.district]);
      if (r.origin === "accept_duel" || r.kind === "urgent") {
        if (time >= r.leaveAt) {
          updates.set(r.id, { status: "missed", endedAt: time });
          logs.push({ t: "sys", text: `  ${r.npcName}在${placeLabel(r)}候过了时辰，没等到你，自行离去了。` });
          continue;
        }
        if (npc && !districtLoaded) continue;
      }
      if (!npc || !placeAt(r, npc)) {
        updates.set(r.id, { status: "declined", endedAt: time });
        logs.push({ t: "sys", text: angry ? `  ${r.npcName}气还没消，没有赴${placeLabel(r)}之约。` : `  ${r.npcName}没能赶到${placeLabel(r)}，这一约落了空。` });
        continue;
      }
      removeEverywhere(r.npcName, r.district);
      const pinnedInner = r.inner || getDistrictAnchor(r.district) || null;
      if (state.varTree?.世界?.游走册?.[r.npcName]) wanderPatch[r.npcName] = { at: r.district, inner: pinnedInner };
      lockPatch[r.npcName] = r.leaveAt;
      if (r.shopKey) {
        updates.set(r.id, { status: "arrived", arrivedAt: time });
        continue;
      }
      const met = playerAt(state, r);
      const early = time < r.arriveAt;
      updates.set(r.id, { status: met ? "met" : "arrived", arrivedAt: time, ...(met ? { metAt: time, ...metPatch(r) } : {}) });
      if (met) affection.push([r.npcName, RENDEZVOUS_TUNE.metAffection]);
      if (met) logs.push(...metLogs(r));
      else logs.push({ t: "sys", text: early
          ? `  ${r.npcName}提前到了${placeLabel(r)}，已在那里等你${r.agenda?.text ? `（约你来是要${r.agenda.text}）` : ""}。`
          : `  ${r.npcName}已到${placeLabel(r)}，在那里等你${r.agenda?.text ? `（约你来是要${r.agenda.text}）` : ""}。` });
      continue;
    }
    if (r.shopKey) continue;
    // 等候期内若跨子夜重刷丢了钉点，自愈补钉
    if ((r.status === "arrived" || r.status === "met") && time < r.leaveAt) ensurePinned(r);
    // arrived 也先判截止：到了截止时刻才踩进约定处，按失约结（落到下方过期分支）
    if (r.status === "arrived" && playerAt(state, r) && time < r.leaveAt) {
      updates.set(r.id, { status: "met", metAt: time, ...metPatch(r) });
      affection.push([r.npcName, RENDEZVOUS_TUNE.metAffection]);
      logs.push(...metLogs(r));
      continue;
    }
    if ((r.status === "arrived" || r.status === "met") && time >= r.leaveAt) {
      releaseAt(r);
      updates.set(r.id, { status: r.status === "met" ? "done" : "missed", endedAt: time });
      repin(r.npcName);
      if (r.status === "arrived") {
        // MAIL-4：邀约会面失约另由 questInviteRule 两档结算，不叠加约会通用扣分
        if (r.kind !== "invite") affection.push([r.npcName, RENDEZVOUS_TUNE.missedAffection]);
        logs.push({ t: "sys", text: `  ${r.npcName}在${placeLabel(r)}等了一日，没等到你，悻悻离开了。` });
      }
    }
  }

  if (!updates.size && !roomTouched && !cacheTouched) return null;
  const charm = state.char?.special?.魅力 ?? 5;
  return {
    changes: {
      // 本规则同步跑在同一拍里，按据点名对上才替换，换了房就不动
      ...(roomTouched ? { room: (prev) => (prev?.name === room.name ? room : prev) } : {}),
      ...(Object.keys(companionReturns).length ? {
        // 随从临时副本身上的现场礼物归并回随从花名册（只补花名册里还没有的，不重复复制）
        companionState: (prev) => {
          let next = prev;
          for (const [key, items] of Object.entries(companionReturns)) {
            const slot = next?.[key];
            if (!slot?.data) continue;
            // items 已在撤副本时按当拍花名册做过多重集差，这里原样补上
            next = { ...next, [key]: { ...slot, data: { ...slot.data, carriedItems: [...(slot.data.carriedItems || []), ...items] } } };
          }
          return next;
        },
      } : {}),
      ...(updates.size ? {
        varTree: (previous) => {
          let tree = { ...previous, 世界: { ...(previous?.世界 || {}) } };
          tree.世界.约会 = listOf(previous).map((r) => (updates.has(r.id) ? { ...r, ...updates.get(r.id) } : r));
          if (departedCopies.length) {
            // 散场丢礼修：异地赴约者（非驻场非游走）唯一副本被清，带 gift 记号的礼
            // 寄存进 角色[名].收到的礼——与人轮换离场同一本账（keepGiftsAcrossRotation），
            // 人再出现时由日更名单口径还回身上。
            const pending = keepGiftsAcrossRotation({ departing: departedCopies, present: [], ledger: tree.角色 || {} }).pending;
            const chars = { ...(tree.角色 || {}) };
            for (const [name, owed] of Object.entries(pending)) {
              if (!owed?.length) continue;
              chars[name] = { ...(chars[name] || {}), 收到的礼: owed };
            }
            tree.角色 = chars;
          }
          if (Object.keys(wanderPatch).length) {
            const book = { ...(tree.世界.游走册 || {}) };
            for (const [name, p] of Object.entries(wanderPatch)) if (book[name]) book[name] = { ...book[name], ...p };
            tree.世界.游走册 = book;
          }
          if (Object.keys(lockPatch).length) tree.世界.驻足锁 = { ...(tree.世界.驻足锁 || {}), ...lockPatch };
          for (const [name, delta] of affection) tree = systemAffectionDelta(tree, name, delta, { charm, time }).tree;
          return tree;
        },
      } : {}),
    },
    ...(cacheTouched ? { roomMap: cache } : {}),
    logs,
    ...(rdvNarrations.length ? { rdvSceneNarrations: rdvNarrations } : {}),
  };
}

export const rendezvousRule = {
  id: "pigeon.rendezvous",
  deps: (state) => [state.time, state.room?.name, state.innerRoomName],
  run(state, { firstRun, roomMap } = {}) {
    if (firstRun || isInDungeonSession(state)) return null;
    return runRendezvous(state, { roomMap: roomMap || state.roomCache || {} });
  },
};
