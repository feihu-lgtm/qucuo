// 风月统一服务裁决（WO-27B）：花池四档 + 浣花舫五档，面板与自由打字同一道闸。
// 纯函数：预裁与叙事成功后重裁共用同一入口，闸口径永不分叉。
// 硬律：钱不够/人不在场/建筑不对/日冷却未到 → changes 为空对象（narrateBeat 不落账）；
// 银两不足的打字意图由调用方拒决，绝不回退普通 handleFreeAct（设计稿 §2.2 原话）。
import { makeBuffFlag } from "../../../../utils/buffSystem.js";
import { effectiveMaxHp } from "../../../data/kungfu/qucuoKungfu.js";
import { loadCopy } from "../../../../copy/loadCopy.js";


// ── 纯函数一律引叶子共用（writePath/系统好感账/亲密门槛），不复制副本：
// 叶子无依赖故 judgeTurn ← venueService 链不回环（Review 修：副本即平行实现，违禁）。
import { writePath } from "../../state/writePath.js";
import { systemAffectionDelta } from "../../state/affection.js";
import { intimacyGate } from "../../npc/intimacyGateLeaf.js";

const COPY = (() => {
  const raw = loadCopy("venueService.txt");
  const out = {};
  for (const part of raw.split(/^@@/m)) {
    const line = part.trim();
    if (!line) continue;
    const nl = line.indexOf("\n");
    if (nl > 0) out[line.slice(0, nl).trim()] = line.slice(nl + 1).trim();
  }
  return out;
})();

function fill(tpl, slots) {
  return tpl.replace(/\{(\w+)\}/g, (m, k) => (slots[k] != null ? String(slots[k]) : m));
}

// ── 档位定义：价/时辰/建筑/硬账形状全在这里，提示词一律外置 copy ──
export const VENUE_SERVICE_DEFS = {
  huachi_song: {
    venue: "huachi", label: "献哈达·听扎念古调", innerLabel: "塞碎银·软榻偎怀喂酒",
    price: 15, timeCost: 1, buildings: ["brothel_tiandu_huachi"],
    favors: [{ npcs: ["达娃措姆", "金母央金"], base: 1 }],
    buffs: [{ attr: "魅力", val: 1, turns: 45 }, { attr: "悟性", val: 1, turns: 45 }],
  },
  huachi_bath: {
    venue: "huachi", label: "格桑红花药汤洗尘", innerLabel: "酥油花膏·花娘入水侍浴",
    price: 35, timeCost: 2, buildings: ["bath_tiandu_huachi"],
    favors: [{ npcs: ["拉姆曲珍"], base: 2 }],
    buffs: [{ attr: "根骨", val: 2, turns: 60 }],
    healFull: true, cleanse: ["寒噤", "疲乏"],
    requireNpc: "拉姆曲珍",
  },
  huachi_night: {
    venue: "huachi", label: "红毯暖阁·听涛安睡", innerLabel: "红毯暖阁·红倌春宵留宿",
    price: 68, timeCost: 23, buildings: ["inn_tiandu_huachi"],
    healFull: true, advanceDay: true,
    buffs: [{ attr: "体魄", val: 2, turns: 80 }, { attr: "魅力", val: 2, turns: 80 }],
  },
  huachi_companion_dual: {
    venue: "huachi", label: "邀同伴·包池地脉合修", innerLabel: "邀同伴·浮花暖泉双修",
    price: 48, timeCost: 4, buildings: ["bath_tiandu_huachi"],
    dual: true, dailyFlag: "lastHuachiDualDay",
    pot: 35, favorBase: 5, lockedFavorBase: 3, lockedPriceScale: 0.5,
    buffName: "花泉同契", buffs: [{ attr: "根骨", val: 2, turns: 80 }, { attr: "魅力", val: 1, turns: 80 }],
  },
  huanhua_pipa: {
    venue: "huanhua", label: "临江听琵琶·品蒙顶花茶", innerLabel: "隔纱抚玉足·琵琶弦上挑春",
    price: 20, timeCost: 1, buildings: ["teahouse_jinguan_pipa", "brothel_jinguan_huanhua"],
    favors: [{ npcs: ["苏清音"], base: 2 }],
    buffs: [{ attr: "悟性", val: 2, turns: 60 }],
    requireNpc: "苏清音",
  },
  huanhua_intel: {
    venue: "huanhua", label: "锦帐行酒令·套取官商秘闻", innerLabel: "膝头含酒渡唇·枕边风套暗账",
    price: 40, timeCost: 2, buildings: ["inn_jinguan_jiangsha", "brothel_jinguan_huanhua"],
    favors: [{ npcs: ["柳含烟"], base: 1 }],
    buffs: [{ attr: "魅力", val: 1, turns: 50 }],
    intel: true, requireNpc: "柳含烟",
  },
  huanhua_night: {
    venue: "huanhua", label: "蜀锦兰汤·画舫听雨眠", innerLabel: "蜀锦兰汤·鸳鸯帐度春宵",
    price: 80, timeCost: 23, buildings: ["inn_jinguan_jiangsha"],
    favors: [{ npcs: ["柳含烟"], base: 2 }],
    healFull: true, advanceDay: true,
    buffs: [{ attr: "魅力", val: 2, turns: 96 }, { attr: "气运", val: 1, turns: 96 }],
  },
  huanhua_comb: {
    venue: "huanhua", label: "一掷千金·花榜捧场开阁", innerLabel: "千金买花榜·芙蓉闺独占梳拢",
    price: 200, timeCost: 4, buildings: ["brothel_jinguan_huanhua"],
    favors: [{ npcs: ["苏清音"], base: 8 }, { npcs: ["燕十三娘"], base: 6 }],
    buffs: [{ attr: "魅力", val: 3, turns: 120 }],
    setFlags: ["huanhua_vip_patron"],
  },
  huanhua_companion_dual: {
    venue: "huanhua", label: "邀同伴·夜泊画舫合修", innerLabel: "邀同伴·红烛听雨双修",
    price: 60, timeCost: 5, buildings: ["brothel_jinguan_huanhua", "inn_jinguan_jiangsha"],
    dual: true, dailyFlag: "lastHuanhuaDualDay",
    pot: 35, favorBase: 5, lockedFavorBase: 3, lockedPriceScale: 0.5,
    vipPrice: 20, vipFlag: "huanhua_vip_patron",
    buffName: "画舫同契", buffs: [{ attr: "悟性", val: 2, turns: 80 }, { attr: "魅力", val: 1, turns: 80 }],
  },
};

export function venueServiceDefOf(key) { return VENUE_SERVICE_DEFS[key] || null; }

// 当前房间建筑 id（内层房 buildingId 直挂）
function buildingIdAt(state) {
  return state?.room?.buildingId || null;
}

// 在场 NPC 名集合（内层可见性由调用方房间快照保证——服务面板只在人在的房间里开）
function presentNpcNames(state) {
  return new Set((state?.room?.npcs || []).map((n) => n?.name).filter(Boolean));
}

const dayOf = (time) => Math.floor((time || 0) / 24); // 游戏一天 24 时（与 npc/rules、goldenEgg 同口径）

// 价格：花池 huachi_vip 8 折；浣花舫双修 huanhua_vip_patron 20 两；未过线半价另算
export function venueServicePrice(state, key, { gateUnlocked = true } = {}) {
  const def = venueServiceDefOf(key);
  if (!def) return null;
  let price = def.price;
  const flags = state?.flags || [];
  if (def.venue === "huachi" && flags.includes("huachi_vip")) price = Math.round(price * 0.8);
  if (def.vipPrice != null && flags.includes(def.vipFlag)) price = def.vipPrice;
  if (def.dual && !gateUnlocked) price = Math.max(1, Math.round(price * (def.lockedPriceScale ?? 0.5)));
  return price;
}

/**
 * 统一裁决入口（纯函数）。返回：
 *   { ok, reason?, price, changes, settle, innerSettle, logs, receipt, venueServiceKey }
 * changes 为空对象 → narrateBeat 视同「闸未过」不落账。
 * opts: { companionKey, companionName, companionProfile, rumorText, nsfwOn }
 */
export function handleVenueService(state, key, opts = {}) {
  const def = venueServiceDefOf(key);
  if (!def) return { ok: false, reason: "unknown_service", changes: {} };
  const fail = (reason, extra = {}) => ({ ok: false, reason, changes: {}, ...extra });

  // ① 建筑闸：必须在挂该档服务的建筑房间里
  const bid = buildingIdAt(state);
  if (!bid || !def.buildings.includes(bid)) return fail("wrong_building");

  // ② 人在场闸：绑定人物的服务，人必须在场
  const present = presentNpcNames(state);
  if (def.requireNpc && !present.has(def.requireNpc)) return fail("npc_absent");

  // ③ 双修日冷却闸
  if (def.dual) {
    const lastDay = state?.world?.[def.dailyFlag] ?? state?.[def.dailyFlag];
    if (lastDay != null && lastDay === dayOf(state.time)) return fail("daily_cooldown");
  }

  // ④ 双修资格闸：同伴必须在场、过 canInviteToDual 同源判定（调用方已过滤候选池，
  //    这里复核 intimacyGate 不 forbidden——面板与打字同一道闸）
  let gateUnlocked = false;
  let companionName = null;
  if (def.dual) {
    companionName = opts.companionName;
    const profile = opts.companionProfile;
    if (!companionName || !profile) return fail("no_companion");
    const favor = state?.varTree?.角色?.[companionName]?.好感度 ?? 0;
    const gate = intimacyGate(profile, typeof favor === "number" ? favor : 0);
    if (gate.forbidden) return fail("forbidden");
    gateUnlocked = !!gate.unlocked;
  }

  // ⑤ 银两闸
  const price = venueServicePrice(state, key, { gateUnlocked });
  const money = state?.char?.money || 0;
  if (money < price) return fail("money_short", { price });

  // ── 过闸：拼硬账 ──
  const char = { ...state.char, money: money - price };
  let hpRestored = false;
  if (def.healFull || (def.dual && gateUnlocked)) {
    const maxHp = effectiveMaxHp(char.hp?.[1] ?? 100, state.skills);
    char.hp = [maxHp, char.hp?.[1] ?? maxHp];
    hpRestored = true;
  }
  const flags = [...(state.flags || [])];
  for (const b of def.buffs || []) {
    // 双修未过线不发状态
    if (def.dual && !gateUnlocked) break;
    flags.push(makeBuffFlag(b.attr, b.val, state.time || 0, b.turns));
  }
  for (const f of def.setFlags || []) {
    if (!flags.includes(f)) flags.push(f);
  }

  // 好感账：过 systemAffectionDelta 实算（魅力修正/100 截断），receipt 记真实增量
  let varTree = state.varTree;
  const favorReceipts = [];
  const favorRows = [];
  if (def.dual) {
    const base = gateUnlocked ? def.favorBase : def.lockedFavorBase;
    const r = systemAffectionDelta(varTree, companionName, base, { charm: state.char?.special?.["魅力"] ?? 5 });
    varTree = r.tree;
    favorReceipts.push({ npc: companionName, delta: r.delta });
  }
  for (const f of def.favors || []) {
    const target = f.npcs.find((n) => present.has(n));
    if (!target) continue;
    const r = systemAffectionDelta(varTree, target, f.base, { charm: state.char?.special?.["魅力"] ?? 5 });
    varTree = r.tree;
    favorReceipts.push({ npc: target, delta: r.delta });
    if (r.delta > 0) favorRows.push({ t: "affection", text: `  ✦ ${target}对你的好感 +${r.delta}` });
  }

  // 潜能账（双修过线）
  let potDelta = 0;
  let pot = state.pot;
  if (def.dual && gateUnlocked && def.pot) {
    potDelta = def.pot;
    pot = (state.pot || 0) + def.pot;
  }

  // 清负面状态（药浴）
  let conditions = state.char?.conditions;
  if (def.cleanse?.length && Array.isArray(conditions) && conditions.length) {
    conditions = conditions.filter((c) => !def.cleanse.includes(c?.name || c));
    char.conditions = conditions;
  }

  // 时辰推进按 timeCost 记账（commitRound 时间闸由调用方回合管线走，
  // 服务自己只出硬账差额——advanceDay 跨夜眠宿直接到位）
  const time = (state.time || 0) + def.timeCost;

  const changes = { char, flags, time, varTree };
  if (potDelta > 0) changes.pot = pot;
  if (def.dual) {
    changes.world = { ...(state.world || {}), [def.dailyFlag]: dayOf(state.time) };
  }

  // 传闻注入（huanhua_intel）：真实传闻文本由调用方 pickHuanhuaIntelRumor 现场抽出
  const receipt = {
    gateUnlocked, silverPaid: price, hpRestored,
    actualPotDelta: potDelta,
    actualFavorDelta: favorReceipts.reduce((a, f) => a + (f.delta > 0 ? f.delta : 0), 0),
    appliedBuffName: def.dual && gateUnlocked ? def.buffName : (def.buffs?.length ? def.buffs.map((b) => `${b.attr}+${b.val}`).join("、") : null),
    favorReceipts,
  };

  // ── 提示词拼装（外置 copy，占位符填充；绝不进正文） ──
  const slots = {
    price,
    winText: "",
    rumorText: opts.rumorText || "（风声未至）",
  };
  if (def.intel && opts.intelWin != null) slots.winText = opts.intelWin ? "胜出获赠香帕" : "微醺尽兴";
  const settleTpl = COPY[`${key}_surface`];
  const innerTpl = COPY[`${key}_inner`];
  const result = {
    ok: true, price, changes, receipt, venueServiceKey: key,
    logs: [
      { t: "stat", text: `  ${def.label} · 花费 ${price} 两` },
      ...favorRows,
    ],
    timeCost: def.timeCost,
  };
  if (settleTpl) result.settle = fill(settleTpl, slots);
  if (innerTpl) result.innerSettle = fill(innerTpl, slots);
  return result;
}


// ── 自由打字通道（judgeTurn 内调用）：venueServiceKey 非空的动作整段接管 ──
// 银两不足/人不在/建筑不对一律拒决 notes，绝不回退 handleFreeAct（账本分叉红线）。
// 签发走判官 facts 流水线：CHANGE_VITALS_SILVER/APPLY_CONDITION/MUTATE_SOCIAL，
// 与面板 handleVenueService 同源同闸——扣银/回血/buff/好感分毫不差。
import { getBuildingIdForInnerRoom } from "../../map/innerMap.js";
import { soloMeditateOnXueyao } from "./xueyaoBedRules.js";

export function handleVenueServiceTyping(J, action) {
  const { envelope, facts, notes, nextFactId } = J;
  const key = String(action.venueServiceKey || "").trim();
  if (key === "xueyao_dual") { notes.push("寒榻同契须在同榻同伴跟前面板点邀——口说无凭，拒决"); return; }
  if (key === "xueyao_solo") { handleXueyaoSoloTyping(J, action); return; }
  const def = venueServiceDefOf(key);
  if (!def) { notes.push(`风月服务键「${key}」不在白名单，拒决`); return; }
  if (def.dual) { notes.push("双修须在同屋同伴跟前面板点邀——口说无凭，拒决"); return; }

  // 现场重建裁决所需最小状态（与面板同源输入）
  const roomName = envelope.roomName || envelope.place || "";
  const innerRoomName = envelope.innerRoomName ?? null;
  const buildingId = innerRoomName ? getBuildingIdForInnerRoom(roomName, innerRoomName) : (envelope.buildingId || null);
  // money.run 是回合内滚动余额（freeAct/give 同口径）：上一笔服务/破费已扣减在内，
  // 以它为准裁决可防「一回合连点两档、各按开局余额过闸」的超支签发。
  const charIn = { ...(envelope.char || {}) };
  if (typeof J.money?.run === "number") charIn.money = J.money.run;
  const state = {
    char: charIn,
    skills: envelope.skills,
    inv: envelope.inv || [],
    flags: envelope.flags || [],
    time: envelope.time ?? J.turn ?? 0,
    varTree: envelope.varTree || J.varTree || {},
    room: { name: roomName, buildingId, npcs: envelope.npcs || [] },
    innerRoomName,
    questProgress: envelope.questProgress || {},
  };
  const res = handleVenueService(state, key, {});
  if (!res.ok) {
    const why = {
      money_short: `银两不足（需 ${res.price} 两）`,
      wrong_building: "此处不是" + (def.label.includes("花池") ? "花池" : "浣花舫") + "该有的场子",
      npc_absent: `${def.requireNpc}不在场`,
      daily_cooldown: "今日已修过一回",
    }[res.reason] || "条件未备";
    notes.push(`风月服务「${def.label}」拒决：${why}——不破费、不回退自由行动`);
    return;
  }

  // 过闸签发 facts（与 changes 同账）：
  const wit = ["主角", ...(def.requireNpc ? [def.requireNpc] : [])];
  facts.push({ id: nextFactId(), op: "CHANGE_VITALS_SILVER", moneyDelta: -res.price, witnesses: wit });
  J.money.run -= res.price;
  if (def.healFull) {
    const maxHp = Array.isArray(state.char.hp) ? (state.char.hp[1] ?? 100) : 100;
    const cur = Array.isArray(state.char.hp) ? state.char.hp[0] : maxHp;
    if (maxHp - cur > 0) facts.push({ id: nextFactId(), op: "CHANGE_VITALS_SILVER", hpDelta: maxHp - cur, witnesses: wit });
  }
  for (const b of def.buffs || []) {
    facts.push({ id: nextFactId(), op: "APPLY_CONDITION", attr: b.attr, val: b.val, durationTurns: b.turns, negative: false, witnesses: wit });
  }
  for (const f of def.favors || []) {
    const target = f.npcs.find((n) => (envelope.npcs || []).some((x) => x?.name === n));
    if (target) facts.push({ id: nextFactId(), op: "MUTATE_SOCIAL", npc: target, affectionDelta: f.base, witnesses: wit });
  }
  for (const flag of def.setFlags || []) {
    facts.push({ id: nextFactId(), op: "ADVANCE_QUEST", flag, questTitle: def.label, witnesses: wit });
  }
  // 定案单注入：主叙事吃表/里预制提示词（AI 写正文，预制只作提示词）
  if (!J.envelope.venueServiceSettle) {
    J.envelope.venueServiceSettle = { settle: res.settle || null, innerSettle: res.innerSettle || null, key };
  }
  notes.push(`风月服务「${def.label}」签发：-${res.price} 两`);
}

// ── 雪瑶独卧打字通道：与面板同一道闸（soloMeditateOnXueyao 纯函数），拒决零签发 ──
function handleXueyaoSoloTyping(J, action) {
  const { envelope, facts, notes, nextFactId } = J;
  const roomName = envelope.roomName || envelope.place || "";
  const innerRoomName = envelope.innerRoomName ?? null;
  const buildingId = innerRoomName ? getBuildingIdForInnerRoom(roomName, innerRoomName) : (envelope.buildingId || null);
  const state = {
    char: envelope.char || {},
    skills: envelope.skills,
    inv: envelope.inv || [],
    flags: envelope.flags || [],
    time: envelope.time ?? J.turn ?? 0,
    pot: envelope.pot ?? 0,
    varTree: envelope.varTree || J.varTree || {},
    room: { name: roomName, buildingId, npcs: envelope.npcs || [] },
    innerRoomName,
    questProgress: envelope.questProgress || {},
  };
  const res = soloMeditateOnXueyao(state);
  if (!res.ok) {
    const why = {
      wrong_building: "此处没有雪瑶寒榻",
      daily_cooldown: "今日已在寒榻上运过一回功",
    }[res.reason] || "条件未备";
    notes.push(`雪瑶独卧拒决：${why}——不扣次数、不回退自由行动`);
    return;
  }
  const wit = ["主角", "玄女"];
  if (res.backlash) {
    facts.push({ id: nextFactId(), op: "CHANGE_VITALS_SILVER", hpDelta: -res.receipt.hpLoss, witnesses: wit });
    facts.push({ id: nextFactId(), op: "APPLY_CONDITION", flag: "寒噤", durationTurns: 12, negative: true, witnesses: wit });
  } else {
    facts.push({ id: nextFactId(), op: "PROGRESS_CULTIVATION", potDelta: res.receipt.potDelta, witnesses: wit });
    for (const [attr, val] of [["根骨", 2], ["悟性", 2]]) {
      facts.push({ id: nextFactId(), op: "APPLY_CONDITION", attr, val, durationTurns: 72, negative: false, witnesses: wit });
    }
    facts.push({ id: nextFactId(), op: "ADVANCE_QUEST", questId: "xueyao_solo", questTitle: "雪瑶独卧", flag: res.dayFlag, witnesses: wit });
  }
  envelope.venueServiceSettle = { settle: res.settle, innerSettle: res.innerSettle, key: "xueyao_solo" };
}
