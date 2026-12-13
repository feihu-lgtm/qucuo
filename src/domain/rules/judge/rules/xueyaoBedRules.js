// 雪瑶寒榻裁决（WO-27C）：独卧伐髓/寒榻同契/温髓炼药——面板与打字同一道闸。
// 纯函数：预裁与叙事成功后重裁共用同一入口；闸不过 changes 为空对象零落账。
// 无银两账（寒榻非买卖）——只有日冷却/门槛/反噬/终生限次。日口径 24 时一天。
import { potWord } from "../../combat/martialScale.js";
import { makeBuffFlag } from "../../../../utils/buffSystem.js";
import { loadCopy } from "../../../../copy/loadCopy.js";
import { writePath } from "../../state/writePath.js";
import { systemAffectionDelta } from "../../state/affection.js";
import { intimacyGate } from "../../npc/intimacyGateLeaf.js";
import { findNpcObject } from "../../npc/npcLookup.js";
import { listEligibleDualCompanions } from "../../companion/companionDualEligibility.js";
import { resolveNpcById, resolveNpcIdByName } from "../../npc/resolveNpcById.js";

const COPY = (() => {
  const raw = loadCopy("xueyaoBed.txt");
  const out = {};
  for (const part of raw.split(/^@@/m)) {
    const line = part.trim();
    if (!line) continue;
    const nl = line.indexOf("\n");
    if (nl > 0) out[line.slice(0, nl).trim()] = line.slice(nl + 1).trim();
  }
  return out;
})();

const fill = (tpl, slots) => String(tpl || "").replace(/\{(\w+)\}/g, (m, k) => (slots[k] != null ? String(slots[k]) : m));
const dayOf = (time) => Math.floor((time || 0) / 24);
const XUEYAO_BUILDING = "xueyao_bed_xueshan";

const fail = (reason, extra = {}) => ({ ok: false, reason, changes: {}, ...extra });

function inXueyao(state) {
  if (state?.room?.buildingId !== XUEYAO_BUILDING) return false;
  // 房间校验（裁决要求）：innerRoomName 在则必须是本室；缺省时 buildingId 全游戏唯一
  // 锁定本室（它只挂在雪瑶寒榻室一间房上），打字/面板同口径。
  if (state?.innerRoomName != null && state.innerRoomName !== "雪瑶寒榻室") return false;
  return true;
}

// 「雪瑶」是那张玉床不是人（协调者裁决 2026-12-01）：无守榻人在场要求。
// 闸门 = 玩家真的站在雪瑶寒榻室——room.name/innerRoomName 校验（打字通道同口径，
// venueService 重建状态时 innerRoomName 一并传入）。

// 暖身凭据：背包有雪域红景天拙火散，或身挂花池药浴类根骨 buff（活的）
export function hasWarmingProtection(state) {
  const inv = state?.inv || [];
  if (inv.some((i) => (typeof i === "string" ? i : i?.name) === "雪域红景天拙火散")) return true;
  const flags = state?.flags || [];
  const now = state?.time ?? 0;
  return flags.some((f) => {
    const m = typeof f === "string" && f.match(/^buff_根骨\+\d+_untilturn_(\d+)$/);
    return m && Number(m[1]) >= now;
  });
}

// ── 独卧寒玉·凝神伐髓：日限 1 次、time+4；门槛不足寒毒反噬（不扣日次数） ──
// 雪山派可双修女角色名册（设计稿 4.2：雪山派据点里已结识、非 forbidden 的雪山女角色）。
// 石墩儿 intimacy.forbidden 硬锁天然被 intimacyGate 剔除；男性条目不在此列。
export const XUEYAO_DUAL_NPC_IDS = ["resident_huyanxue", "resident_xuannu", "resident_guanwantang", "resident_heyuxie"];

// 统一候选池：已入队可亲密人形同伴（listEligibleDualCompanions 三重过滤）
// ∪ 已结识（varTree 有好感记录）的雪山女角色——面板 chips 与 domain 裁决同源。
export function listXueyaoDualCandidates(state) {
  const out = listEligibleDualCompanions(state).map((c) => ({ ...c, source: "companion" }));
  const tree = state?.varTree?.角色 || {};
  for (const id of XUEYAO_DUAL_NPC_IDS) {
    if (out.some((c) => c.name === resolveNpcById(id)?.name)) continue;
    const entry = resolveNpcById(id);
    if (!entry?.name) continue;
    const rec = tree[entry.name];
    if (!rec || typeof rec.好感度 !== "number") continue; // 未结识不列
    const favor = rec.好感度;
    if (intimacyGate(entry, favor).forbidden === true) continue;
    out.push({ key: id, name: entry.name, profile: entry, favor, source: "xueshan" });
  }
  return out;
}

export function soloMeditateOnXueyao(state) {
  if (!inXueyao(state)) return fail("wrong_building");
  const soloDayFlag = `xueyao_solo_day${dayOf(state.time)}`;
  if ((state.flags || []).includes(soloDayFlag)) return fail("daily_cooldown");

  const neigong = state.char?.neigong ?? 0;
  const tibu = state.char?.special?.["体魄"] ?? 0;
  const weak = neigong < 4 && tibu < 4 && !hasWarmingProtection(state);
  const time = (state.time ?? 0) + 4;
  const hp = Array.isArray(state.char?.hp) ? [...state.char.hp] : [100, 100];

  if (weak) {
    // 反噬分支：扣血不致死、挂寒噤 12 回合，不置日冷却（可备足再来）
    const hpLoss = Math.min(15, Math.max(0, hp[0] - 1));
    hp[0] = Math.max(1, hp[0] - hpLoss);
    const conditions = [...(state.char?.conditions || [])].filter((c) => (c?.name || c) !== "寒噤");
    conditions.push({ name: "寒噤", untilTurn: time + 12, negative: true });
    return {
      ok: true, backlash: true, price: 0, timeCost: 4,
      changes: { char: { ...state.char, hp, conditions }, time },
      receipt: { backlash: true, hpLoss, potDelta: 0 },
      settle: fill(COPY.xueyao_solo_backlash_surface, { hpLoss }),
      innerSettle: fill(COPY.xueyao_solo_backlash_inner, { hpLoss }),
      logs: [{ t: "stat", text: `  寒毒反噬 · 气血 -${hpLoss}，寒噤缠身` }],
    };
  }

  // 成功分支：pot+25（雪山派弟子+35），清心魔/燥火，挂雪瑶清心（根骨+2悟性+2，72）
  const isDisciple = (state.flags || []).includes("雪山派弟子");
  const potDelta = isDisciple ? 35 : 25;
  const flags = [...(state.flags || [])];
  for (const [attr, val] of [["根骨", 2], ["悟性", 2]]) {
    const flag = makeBuffFlag(attr, val, time, 72);
    if (!flags.includes(flag)) flags.push(flag);
  }
  const conditions = (state.char?.conditions || []).filter((c) => !["心魔", "燥火"].includes(c?.name || c));
  return {
    ok: true, backlash: false, price: 0, timeCost: 4,
    changes: {
      char: { ...state.char, conditions }, time, flags: [...flags, soloDayFlag],
      pot: (state.pot ?? 0) + potDelta,
    },
    dayFlag: soloDayFlag,
    receipt: { backlash: false, potDelta, appliedBuffName: "雪瑶清心" },
    settle: fill(COPY.xueyao_solo_surface, { pot: potDelta }),
    innerSettle: fill(COPY.xueyao_solo_inner, { pot: potDelta }),
    logs: [{ t: "stat", text: `  独卧寒玉 · ${potWord()} +${potDelta}，雪瑶清心` }],
  };
}

// ── 寒榻同契：日限 1 次、time+6；过线同契/未过线正坐护法，两态都可点 ──
export function dualCultivateOnXueyao(state, { companionName } = {}) {
  if (!inXueyao(state)) return fail("wrong_building");
  if (!companionName) return fail("no_companion");
  // 协调者核②+裁决：不信 payload（伪造即可绕 forbidden）——候选 = 在队可亲密同伴
  // ∪ 雪山已结识非 forbidden 女角色（设计稿 4.2），不要求同屋在场；名册解析为唯一事实源。
  const eligible = listXueyaoDualCandidates(state).find((c) => c.name === companionName);
  const inRoom = null;
  if (!eligible) return fail("companion_absent");
  // 名册解析为唯一事实源（resolveNpcById——协调者指定，不另写扫描）：
  // 在队同伴取槽位档案，在场 NPC 按 id 回名册补齐 intimacy/forbidden 等真实字段。
  const rosterId = inRoom?.id || resolveNpcIdByName(companionName);
  const rosterEntry = rosterId ? resolveNpcById(rosterId) : null;
  const companionProfile = eligible?.profile || { ...(rosterEntry || {}), ...(inRoom || {}) } || findNpcObject(state, companionName);
  const dualDayFlag = `xueyao_dual_day${dayOf(state.time)}`;
  if ((state.flags || []).includes(dualDayFlag)) return fail("daily_cooldown");

  const favor = state.varTree?.角色?.[companionName]?.好感度;
  const profile = companionProfile || {};
  const gate = intimacyGate(profile, typeof favor === "number" ? favor : 0);
  if (gate.forbidden) return fail("forbidden");

  const time = (state.time ?? 0) + 6;
  const hp = Array.isArray(state.char?.hp) ? [...state.char.hp] : [100, 100];
  hp[0] = hp[1]; // 双方回满（receipt 记 hpRestored；同伴血气由叙事呈现不入账）
  const gateUnlocked = gate.unlocked;
  const potDelta = gateUnlocked ? 45 : 20;
  const favorBase = gateUnlocked ? 5 : 3;

  let varTree = state.varTree || {};
  const favorReceipts = [];
  const aff = systemAffectionDelta(varTree, companionName, favorBase, { charm: state.char?.special?.["魅力"] ?? 5 });
  varTree = aff.tree;
  favorReceipts.push({ npc: companionName, base: favorBase, delta: aff.delta });
  if (gateUnlocked) varTree = writePath(varTree, ["角色", companionName, "已亲密"], true);

  const flags = [...(state.flags || [])];
  if (gateUnlocked) {
    for (const [attr, val] of [["根骨", 2], ["身法", 2], ["魅力", 1]]) {
      const flag = makeBuffFlag(attr, val, time, 96);
      if (!flags.includes(flag)) flags.push(flag);
    }
  }
  return {
    ok: true, price: 0, timeCost: 6,
    changes: {
      char: { ...state.char, hp }, time, flags: [...flags, dualDayFlag], varTree,
      pot: (state.pot ?? 0) + potDelta,
    },
    dayFlag: dualDayFlag,
    receipt: {
      gateUnlocked, hpRestored: true, potDelta,
      actualFavorDelta: favorReceipts.reduce((a, f) => a + Math.max(0, f.delta), 0),
      appliedBuffName: gateUnlocked ? "瑶台同契" : null,
      favorReceipts,
    },
    logs: [{ t: "stat", text: `  ${gateUnlocked ? "寒榻同契" : "寒榻护法"} · ${companionName} ${potWord()} +${potDelta}` }],
  };
}

// ── 温髓炼药：三味奇物各终生限 1 次、time+2；宝鉴催化不消耗，其余耗 1 份 ──
export const XUEYAO_REFINE_ITEMS = ["雪域红景天拙火散", "千年冰魄莲", "阴阳龙凤交泰宝鉴"];
export function refineMedicineOnXueyao(state, itemName) {
  if (!inXueyao(state)) return fail("wrong_building");
  if (!XUEYAO_REFINE_ITEMS.includes(itemName)) return fail("unknown_item");
  const inv = state.inv || [];
  const has = inv.some((i) => (typeof i === "string" ? i : i?.name) === itemName);
  if (!has) return fail("item_missing");
  const flagKey = `xueyao_refined_${itemName}`;
  if ((state.flags || []).includes(flagKey)) return fail("lifetime_used");

  const time = (state.time ?? 0) + 2;
  const hp = Array.isArray(state.char?.hp) ? [...state.char.hp] : [100, 100];
  hp[1] += 5;
  hp[0] = hp[1]; // 回满
  const hpMaxBonus = (state.char?.hpMaxBonus || 0) + 5; // 永久账：内功突破重算上限时照加
  const flags = [...(state.flags || []), flagKey];
  // 宝鉴为催化至宝不消耗；其余两味耗 1 份
  const nextInv = itemName === "阴阳龙凤交泰宝鉴"
    ? [...inv]
    : inv.filter((i, idx) => idx !== inv.findIndex((x) => (typeof x === "string" ? x : x?.name) === itemName));
  return {
    ok: true, price: 0, timeCost: 2,
    changes: { char: { ...state.char, hp, hpMaxBonus }, time, flags, inv: nextInv },
    receipt: { itemName, hpMaxDelta: 5, consumed: itemName !== "阴阳龙凤交泰宝鉴" },
    settle: fill(COPY.xueyao_refine_surface, { itemName }),
    innerSettle: fill(COPY.xueyao_refine_inner, { itemName }),
    logs: [{ t: "stat", text: `  温髓炼药 · 「${itemName}」气血上限永久 +5` }],
  };
}

// 雪山本门四女专属锚点（copy 只作提示词）
export function xueyaoAnchorFor(npcName, nsfwOn) {
  const key = {
    呼延雪: "huyanxue", 何雨谢: "heyuxie", 玄女: "xuannv", 关晚棠: "guanwantang",
  }[npcName];
  if (!key) return "";
  return COPY[`xueyao_anchor_${key}_${nsfwOn ? "inner" : "surface"}`] || "";
}
