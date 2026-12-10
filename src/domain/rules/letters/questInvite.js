// MAIL-4 邀约开支线（设计稿《鸿雁千里与活世界书信系统合稿终版》§五）：
//   邀约池：COMP-3 随从个人支线（资格达标即入池、优先挑中；随从在队时不寄信）+ 带好感门槛的普通支线
//          （好感达标、前置完成、未接过、委托人在世且没在生气）。每日至多寄 1 封邀约。
//   信内三按钮（纯本地零 AI）：应下 → 落 kind: invite + questId 的约会单、写信人回短笺；
//          婉拒 → 宽厚者好感 0、其余 -2，回池冷却 30 日；回头再说 → 信留 7 日可应，过期视作婉拒但不扣好感。
//   赴约：会面单 met 即切入支线第一幕（建任务进度第 0 段）。
//   失约（不叠加约会通用扣分）：第一次不扣好感、支线回池；第二次好感 -5、60 日内不再邀。
//   守恒：普通支线附定金（10–50 两，应下即收），随从支线附信物（任务物，不可卖），失约须退——退得出照退，
//          定金退不出好感 -15；会面成了定金与信物留在身上。
// 账本 varTree.世界.邀约[questId] = { status, npcName, rdvId?, letterId?, deferUntil?, cooldownUntil?, misses, deposit?, token?, owed? }
//   status：accepted / started / declined / deferred / missed（回池）/ banned（二次失约冷却）。纯函数零 AI。
import { QUCUO_QUESTS } from "../../data/quests/qucuoQuests.js";
import { CORE_COMPANION_QUESTS, evaluateCompanionQuestEligibility } from "../quests/coreCompanionQuests.js";
import { slainNames } from "../combat/lethal.js";
import { travelingCompanionKeys, unlockedCompanionKeyByName } from "../companion/companion.js";
import { createQuestProgress } from "../quests/questEngine.js";
import { getResidentRoomForNpc } from "../map/innerMap.js";

const DAY = 24;
export const INVITE_TUNE = Object.freeze({
  leadTicks: 12, // 应下后半日（6 时辰）开始等候
  waitTicks: 24, // 等一日
  deferDays: 7,
  declineCooldownDays: 30,
  banDays: 60,
  declineFavor: -2,
  secondMissFavor: -5,
  unpaidDepositFavor: -15,
});
const GENEROUS = /宽厚|温厚|豁达|和气|大度|宽和/;
const COMPANION_MEET = Object.freeze({ district: "鱼定村", inner: "灶房" }); // 随从支线在溪边小屋当面开篇

export const inviteLedgerOf = (varTree) => varTree?.世界?.邀约 || {};
const dayOf = (t) => Math.floor((Number(t) || 0) / DAY);
const nameOf = (it) => (typeof it === "object" ? it?.name : it);
const hash = (s) => [...String(s)].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);

// 普通支线的会面地点：第一段的 requireLocation，否则委托人常驻房
function sideMeet(quest) {
  const loc = quest.stages?.[0]?.requireLocation;
  if (loc?.district) return { district: loc.district, inner: loc.inner || null };
  return null;
}
const favorGate = (quest) => quest.requiresFavor || quest.requiresFavorability || null;

// 邀约池：{ questId, title, npcName, place, kind: companion | side, variant }
export function invitePool(state) {
  const flags = Array.isArray(state?.flags) ? state.flags : [];
  const qp = state?.questProgress || {};
  const chars = state?.varTree?.角色 || {};
  const dead = slainNames(state?.varTree);
  const ledger = inviteLedgerOf(state?.varTree);
  const time = Number(state?.time) || 0;
  const open = (id) => {
    const e = ledger[id];
    if (!e) return true;
    if (e.status === "accepted" || e.status === "started" || e.status === "deferred") return false;
    return !(Number(e.cooldownUntil) > time);
  };
  const done = (id) => qp[id] === true || qp[id] === "completed" || qp[id]?.status === "completed";
  // 同行随从（出战 + 同行替补）不寄信，当面开口
  const traveling = new Set(travelingCompanionKeys(state?.companionState));
  const withYou = (name) => traveling.has(unlockedCompanionKeyByName(state?.companionState, name));
  const favorOf = Object.fromEntries(Object.entries(chars).map(([n, a]) => [n, Number(a?.好感度) || 0]));
  const compState = {
    flags: Object.fromEntries(flags.map((f) => [f, true])), questProgress: qp, inventory: state?.inv || [],
    companionState: state?.companionState, favor: favorOf, hubs: state?.varTree?.世界?.局势 || {},
  };
  const pool = [];
  for (const q of CORE_COMPANION_QUESTS) {
    if (qp[q.id] || !open(q.id) || dead.has(q.companionName) || withYou(q.companionName)) continue;
    if (!evaluateCompanionQuestEligibility(q.id, compState).eligible) continue;
    pool.push({ questId: q.id, title: q.title, npcName: q.companionName, place: COMPANION_MEET, kind: "companion",
      variant: { token: `${q.companionName}的信物` } });
  }
  for (const q of QUCUO_QUESTS) {
    const gate = favorGate(q);
    if (!gate || qp[q.id] || !open(q.id)) continue;
    const npcName = q.giver || Object.keys(gate)[0];
    if (!npcName || dead.has(npcName) || chars[npcName]?.生气状态?.active) continue;
    if (!Object.entries(gate).every(([n, min]) => (favorOf[n] || 0) >= Number(min))) continue;
    // requiresQuestCompleted 有单个字符串与数组两种写法
    const reqs = q.requiresQuestCompleted ? [].concat(q.requiresQuestCompleted) : [];
    if (!reqs.every(done)) continue;
    if (!(q.requiresFlags || []).every((f) => flags.includes(f))) continue;
    if ((q.blockedByFlags || []).some((f) => flags.includes(f))) continue;
    const place = sideMeet(q);
    if (!place) continue;
    pool.push({ questId: q.id, title: q.title, npcName, place, kind: "side", variant: { deposit: 10 + (hash(q.id) % 5) * 10 } });
  }
  // 随从支线优先，其余按好感门槛从低到高
  return pool;
}

// 这条支线有没有还在路上或信箱里待答的邀约副本——有就不再重复寄（PR #967 Review）
function hasOpenCopy(state, questId) {
  const world = state?.varTree?.世界 || {};
  const time = Number(state?.time) || 0;
  if ((world.来信待发 || []).some((l) => l?.meta?.invite && l.meta.questId === questId)) return true;
  return (world.来信箱 || []).some((l) => l?.meta?.invite && l.meta.questId === questId && inviteAnswerable(state.varTree, l, time));
}

// 事由来源：每日至多 1 封邀约（信件记忆里今日已有 invite: 键即不再挑）；已有待答副本的支线不重寄
export function questInviteReasons(state) {
  const memo = state?.varTree?.世界?.信件记忆 || {};
  const today = dayOf(state?.time);
  if (Object.entries(memo).some(([k, d]) => k.startsWith("invite:") && Number(d) === today)) return [];
  const pick = invitePool(state).find((p) => !hasOpenCopy(state, p.questId));
  if (!pick) return [];
  const misses = Number(inviteLedgerOf(state?.varTree)[pick.questId]?.misses) || 0;
  const offers = Object.keys(memo).filter((k) => k.startsWith(`invite:${pick.questId}:`)).length;
  const placeText = `${pick.place.district}${pick.place.inner ? `·${pick.place.inner}` : ""}`;
  const extra = pick.variant.deposit ? `，先付定金 ${pick.variant.deposit} 两` : pick.variant.token ? `，附上${pick.variant.token}为凭` : "";
  return [{
    npcName: pick.npcName, reason: "invite", reasonKey: `invite:${pick.questId}:${offers + 1}`,
    facts: { summary: `想请你同办「${pick.title}」，应下便在${placeText}一叙${extra}` },
    meta: { questId: pick.questId, title: pick.title, invite: true, kind: pick.kind, place: pick.place, variant: pick.variant, misses },
  }];
}

// 一封邀约信能否作答——按这一封信（letterId）追踪，与这条支线的历史结果解耦（PR #967 Review）：
//   这封信答过（answered 里有它）→ 只有正等它「回头再说」且未过期时可答；
//   支线正在应约 / 已开篇（accepted / started）→ 别的信都不能答；
//   冷却期内（婉拒 30 日 / 二次失约 60 日）→ 任何副本都不能答；另一封还在「回头再说」期内 → 不能答；
//   早于最近一次答复 / 结算（decidedAt）寄出的旧副本一律作废；其余（失约回池、冷却期满后重寄的新信）→ 可答。
export function inviteAnswerable(varTree, letter, time) {
  if (!letter?.meta?.invite || !letter.letterId) return false;
  const e = inviteLedgerOf(varTree)[letter.meta.questId];
  if (!e) return true;
  if ((e.answered || []).includes(letter.letterId)) {
    return e.status === "deferred" && e.letterId === letter.letterId && Number(e.deferUntil) > time;
  }
  if (e.status === "accepted" || e.status === "started") return false;
  if (Number(e.cooldownUntil) > time) return false;
  if (e.status === "deferred" && Number(e.deferUntil) > time) return false;
  const sent = Number(letter.sentAt ?? letter.turn);
  if (Number.isFinite(e.decidedAt) && Number.isFinite(sent) && sent <= e.decidedAt) return false;
  return true;
}
const answeredWith = (prev, letterId) => [...new Set([...(prev?.answered || []), letterId])];

const setLedger = (tree, id, entry) => ({ ...tree, 世界: { ...(tree?.世界 || {}), 邀约: { ...inviteLedgerOf(tree), [id]: entry } } });
const bumpFavor = (tree, name, delta) => {
  if (!delta) return tree;
  const chars = { ...(tree?.角色 || {}) };
  const cur = chars[name] || {};
  chars[name] = { ...cur, 好感度: (Number(cur.好感度) || 0) + delta };
  return { ...tree, 角色: chars };
};

// 三按钮：answer = accept / decline / defer。返回 { changes, logs } 或拒绝事实。
export function answerInvite(state, letterId, answer) {
  const inbox = state?.varTree?.世界?.来信箱 || [];
  const letter = inbox.find((l) => l?.letterId === letterId || l?.id === letterId);
  const time = Number(state?.time) || 0;
  if (!letter || !inviteAnswerable(state?.varTree, letter, time)) return { logs: [{ t: "sys", text: "  这封邀约已经有了定论。" }] };
  const { questId, place, variant = {}, kind } = letter.meta;
  const name = letter.npcName;
  const prev = inviteLedgerOf(state.varTree)[questId] || {};
  const misses = Number(prev.misses) || 0;
  // 未结清的旧定金欠款全程透传，直到真正结清（PR #967 Review：答新邀约曾把 owed 清零）
  const owedPrev = Number(prev.owed) || 0;
  const keep = { decidedAt: time, ...(owedPrev ? { owed: owedPrev } : {}) };
  if (answer === "decline") {
    const generous = GENEROUS.test(String(state?.varTree?.角色?.[name]?.性情 || "")) || kind === "companion";
    return {
      changes: { varTree: (tree) => bumpFavor(setLedger(tree, questId, { status: "declined", npcName: name, letterId, answered: answeredWith(prev, letterId), misses, ...keep, cooldownUntil: time + INVITE_TUNE.declineCooldownDays * DAY }), name, generous ? 0 : INVITE_TUNE.declineFavor) },
      logs: [{ t: "sys", text: `  你回信婉拒了${name}的邀约${generous ? "，对方回了句「那便改日」。" : "，对方有些失望（好感 -2）。"}` }],
    };
  }
  if (answer === "defer") {
    return {
      changes: { varTree: (tree) => setLedger(tree, questId, { status: "deferred", npcName: name, letterId, answered: answeredWith(prev, letterId), misses, ...keep, deferUntil: (letter.turn ?? time) + INVITE_TUNE.deferDays * DAY }) },
      logs: [{ t: "sys", text: `  你回信说「回头再说」——${name}的邀约在信箱里留七日。` }],
    };
  }
  if (answer !== "accept") return { logs: [{ t: "sys", text: "  不明白你的回复。" }] };
  const rdvId = `rdv_invite_${questId}_${time}`;
  const arriveAt = time + INVITE_TUNE.leadTicks;
  const inner = place.inner || getResidentRoomForNpc(place.district, name) || null;
  const rdv = {
    id: rdvId, npcName: name, district: place.district, inner, note: `邀约：${letter.facts?.summary || ""}`.slice(0, 80),
    sentAt: time, arriveAt, leaveAt: arriveAt + INVITE_TUNE.waitTicks, status: "pending",
    kind: "invite", questId, origin: "invite", answer: "accept", replied: true,
  };
  const token = variant.token ? { name: variant.token, category: "misc", quality: "绿", tags: ["任务物"], unsellable: true, questToken: questId } : null;
  const deposit = Number(variant.deposit) || 0;
  // 旧欠款先从这回的定金里抵：实收 = 定金 - 欠款（不低于 0），抵不完的继续记欠
  const offset = Math.min(owedPrev, deposit);
  const received = deposit - offset;
  const owedLeft = owedPrev - offset;
  return {
    changes: {
      varTree: (tree) => {
        const world = { ...(tree?.世界 || {}), 约会: [...(Array.isArray(tree?.世界?.约会) ? tree.世界.约会 : []), rdv] };
        return setLedger({ ...tree, 世界: world }, questId, {
          status: "accepted", npcName: name, letterId, answered: answeredWith(prev, letterId), rdvId, misses, decidedAt: time,
          ...(deposit ? { deposit } : {}), ...(owedLeft ? { owed: owedLeft } : {}), ...(token ? { token: token.name } : {}),
        });
      },
      ...(received ? { char: (c) => ({ ...(c || {}), money: (Number(c?.money) || 0) + received }) } : {}),
      ...(token ? { inv: (inv) => [...(inv || []), token] } : {}),
    },
    logs: [
      { t: "sys", text: `  你应下了${name}的邀约：半日后在${place.district}${inner ? `·${inner}` : ""}会面，已记进行程。` },
      { t: "desc", text: `  ${name}回了张短笺：「多谢肯来，到时候等你。」${deposit ? `随笺附上定金 ${deposit} 两。` : ""}${token ? `另附${token.name}为凭。` : ""}` },
      ...(offset ? [{ t: "sys", text: `  上回欠下的定金抵掉 ${offset} 两${owedLeft ? `，还欠 ${owedLeft} 两` : "，旧账结清"}。` }] : []),
    ],
  };
}

// 世界规则：会面成 → 切入第一幕；失约两档；「回头再说」过期视作婉拒（不扣好感）；信物定金守恒。
export function settleInvites(state) {
  const ledger = inviteLedgerOf(state?.varTree);
  const rdvs = new Map((Array.isArray(state?.varTree?.世界?.约会) ? state.varTree.世界.约会 : []).map((r) => [r.id, r]));
  const time = Number(state?.time) || 0;
  const next = { ...ledger };
  const start = [];
  const favor = {};
  const reclaimTokens = [];
  let refund = 0;
  const logs = [];
  let money = Number(state?.char?.money) || 0;
  for (const [id, e] of Object.entries(ledger)) {
    if (e.status === "deferred" && Number(e.deferUntil) <= time) {
      next[id] = { ...e, status: "declined", decidedAt: time, cooldownUntil: time + INVITE_TUNE.declineCooldownDays * DAY };
      logs.push({ t: "sys", text: `  ${e.npcName}的邀约搁过了七日，就此作罢。` });
      continue;
    }
    if (e.status !== "accepted") continue;
    const r = rdvs.get(e.rdvId);
    if (!r) continue;
    if (r.status === "met" || r.status === "done") {
      next[id] = { ...e, status: "started", startedAt: time, decidedAt: time };
      start.push(id);
      logs.push({ t: "sys", text: `  与${e.npcName}如约相见——「${titleOf(id)}」就此开篇。` });
    } else if (r.status === "declined") {
      // 对方没能赶到（生气 / 去不了）：不是玩家失约——不计次数，信物定金照退，支线回池
      if (e.token) reclaimTokens.push(e.token);
      if (e.deposit && money >= e.deposit) { refund += e.deposit; money -= e.deposit; }
      next[id] = { status: "missed", npcName: e.npcName, letterId: e.letterId, answered: e.answered || [], misses: Number(e.misses) || 0, decidedAt: time, ...(e.owed ? { owed: e.owed } : {}) };
      logs.push({ t: "sys", text: `  ${e.npcName}没能赴约，这桩事先搁下了${e.deposit || e.token ? "，定金信物各自退回" : ""}。` });
    } else if (r.status === "missed") {
      const misses = (Number(e.misses) || 0) + 1;
      const second = misses >= 2;
      if (e.token) reclaimTokens.push(e.token);
      let owed = 0;
      if (e.deposit) {
        if (money >= e.deposit) { refund += e.deposit; money -= e.deposit; } else { owed = e.deposit; favor[e.npcName] = (favor[e.npcName] || 0) + INVITE_TUNE.unpaidDepositFavor; }
      }
      if (second) favor[e.npcName] = (favor[e.npcName] || 0) + INVITE_TUNE.secondMissFavor;
      const owedTotal = (Number(e.owed) || 0) + owed;
      next[id] = { status: second ? "banned" : "missed", npcName: e.npcName, letterId: e.letterId, answered: e.answered || [], misses, decidedAt: time, ...(second ? { cooldownUntil: time + INVITE_TUNE.banDays * DAY } : {}), ...(owedTotal ? { owed: owedTotal } : {}) };
      logs.push({ t: "sys", text: second
        ? `  你又一次失了${e.npcName}的约——对方不再提这事了（好感 -5，六十日内不再相邀）。`
        : `  你没去赴${e.npcName}的约，对方来信埋怨了几句，这事先搁下了。` });
      if (e.deposit) logs.push({ t: "sys", text: owed ? `  定金 ${e.deposit} 两退不出来，${e.npcName}心里记了一笔（好感 -15）。` : `  定金 ${e.deposit} 两如数退还。` });
      if (e.token) logs.push({ t: "sys", text: `  ${e.token}交还了回去。` });
    }
  }
  if (!logs.length) return null;
  return {
    changes: {
      varTree: (tree) => {
        let t = { ...(tree || {}), 世界: { ...(tree?.世界 || {}), 邀约: next } };
        for (const [n, d] of Object.entries(favor)) t = bumpFavor(t, n, d);
        return t;
      },
      ...(start.length ? { questProgress: (qp) => {
        const out = { ...(qp || {}) };
        for (const id of start) if (!out[id]) out[id] = { ...createQuestProgress(id, time), startedVia: "invite" };
        return out;
      } } : {}),
      ...(refund ? { char: (c) => ({ ...(c || {}), money: Math.max(0, (Number(c?.money) || 0) - refund) }) } : {}),
      ...(reclaimTokens.length ? { inv: (inv) => {
        const left = [...reclaimTokens];
        return (inv || []).filter((it) => {
          const i = left.indexOf(nameOf(it));
          if (i >= 0 && it?.questToken) { left.splice(i, 1); return false; }
          return true;
        });
      } } : {}),
    },
    logs,
  };
}

function titleOf(id) {
  return CORE_COMPANION_QUESTS.find((q) => q.id === id)?.title || QUCUO_QUESTS.find((q) => q.id === id)?.title || id;
}

export const questInviteRule = {
  id: "letters.quest-invite",
  deps: (state) => [state?.varTree?.世界?.邀约, state?.varTree?.世界?.约会, Math.floor((Number(state?.time) || 0) / DAY)],
  run: settleInvites,
};
