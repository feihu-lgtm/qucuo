// COOK-5 战斗道具结算（领域层正本）：战前餐/药酒/邪道词条/黑暗料理暗器/即时丹药。
// 铁律：效果全部落到现有状态槽（气乱/麻穴/淬毒/昏厥点）与既有数值通道（气血/真气/解异常），
// 零新增非法状态字段；确定性纯函数，rng 注入，AI 只叙事。
// 与单挑 ui/screens/duel/battleItems.js 同口径：回血 hpRestore/回气 energyRestore/解异常 dispel/假死保命——
// 本模块是其领域层超集（单挑继续走原 ui 拷贝逐字节不动，团战与新增品类走这里）。

import { TROPE_EFFECTS, darkDishPayload, isDarkGiftItem } from "../economy/cookAlchemy.js";
import { applyStatus, createEmptyStatusSlots, dispelControlDrain, tickStatusEffects } from "./statusEffects.js";
import { applyRebirthIfDead } from "./teamBattleEngine.js";
import { random } from "../../../utils/rng.js";

// ── 道具分类 ───────────────────────────────────────────────────────────
// support：己方增益/救治（丹药、药酒、战前餐、邪道菜）；throw：掷敌暗器（黑暗料理）。
export function battleItemKind(item) {
  if (!item || typeof item !== "object") return null;
  if (isDarkGiftItem(item) || item.darkDish) return "throw"; // 黑暗料理/毒料 = 暗器
  const c = item.consumable || {};
  if (c.hpRestore || c.energyRestore || c.dispel || c.dispelAll || c.rebirthOnce) return "support";
  if (item.tropeEffects?.length || item.tropes?.length) return "support"; // 邪道菜：增益与代价同餐
  const tags = item.tags || [];
  if (item.category === "food" || item.category === "drink" || tags.includes("食品") || tags.includes("药酒")) return "support"; // 战前餐/药酒/餐食兜底：可战中吃
  return null;
}

// 一件消耗品的即时效果（与单挑 A 档同口径）：回血比率/回气/解异常/假死保命
export function supportEffectOf(item) {
  const c = item?.consumable || {};
  const out = {
    hpRestore: Number(c.hpRestore) || 0,
    energyRestore: Number(c.energyRestore) || 0,
    dispel: !!(c.dispel || c.dispelAll),
    dispelMarks: !!c.dispelAll,
    armRebirth: !!c.rebirthOnce,
  };
  // 战前餐/药酒无内联 consumable 时按品类兜底（与 consumableOfItem food 0.08 同基准）
  const itags = item?.tags || [];
  if (!out.hpRestore && !out.energyRestore && (item?.category === "food" || itags.includes("食品"))) out.hpRestore = 0.08;
  if (!out.hpRestore && !out.energyRestore && (item?.category === "drink" || itags.includes("药酒"))) out.hpRestore = 0.05;
  // 邪道词条：增益之外的代价落自身状态槽（确定性概率由 rng 在结算点掷）
  const tropes = item?.tropeEffects || item?.tropes || [];
  if (tropes.length) out.tropes = tropes.map((t) => (typeof t === "string" ? t : t.id)).filter((t) => TROPE_EFFECTS[t]);
  return out;
}

// 暗器投掷效果：黑暗料理按毒性/恶心度掷四槽命中（复用 cookAlchemy darkDishPayload）
export function throwEffectOf(item, rng = random) {
  const toxicLoad = Number(item?.toxic) || (item?.darkDish ? 40 : 30);
  const nausea = item?.darkDish ? 70 : 40;
  const payload = darkDishPayload({ toxicLoad, nausea, rng });
  return { hits: payload.hits, toxicLoad };
}

// ── 单位结算（团战/通用）：效果落到 unit 的 hp/energy/statusSlots ────────
// 纯函数：输入 unit 副本，返回新 unit 与叙事用的事实行。不改入参。
export function applySupportToUnit(unit, item, rng = random) {
  if (!unit?.alive) return { unit, facts: [] };
  const eff = supportEffectOf(item);
  const facts = [];
  let hp = [...unit.hp];
  let energy = [...(unit.energy || [0, 10])];
  let statusSlots = unit.statusSlots || createEmptyStatusSlots();
  if (eff.hpRestore) {
    const amount = Math.round(unit.hp[1] * eff.hpRestore);
    hp = [Math.min(unit.hp[1], unit.hp[0] + amount), unit.hp[1]];
    facts.push(`气血+${amount}`);
  }
  if (eff.energyRestore) {
    energy = [Math.min(energy[1], energy[0] + eff.energyRestore), energy[1]];
    facts.push(`真气+${eff.energyRestore}`);
  }
  if (eff.dispel) {
    statusSlots = dispelControlDrain(statusSlots);
    if (eff.dispelMarks) statusSlots = { ...statusSlots, mark: null };
    facts.push("解了异常");
  }
  // 邪道代价：词条状态落自身槽（现有四槽，零新字段）
  for (const tropeId of eff.tropes || []) {
    const ef = TROPE_EFFECTS[tropeId];
    if (ef && rng() < ef.chance + 0.35) { // 自用邪道命中率上调——双刃剑的代价面
      statusSlots = applyStatus(statusSlots, ef.status);
      facts.push(ef.note);
    }
  }
  return { unit: { ...unit, hp, energy, statusSlots }, facts, armRebirth: eff.armRebirth };
}

export function applyThrowToUnit(unit, item, rng = random) {
  if (!unit?.alive) return { unit, facts: [] };
  const { hits } = throwEffectOf(item, rng);
  let statusSlots = unit.statusSlots || createEmptyStatusSlots();
  const facts = [];
  for (const h of hits) {
    statusSlots = applyStatus(statusSlots, h.status);
    facts.push(`中了${h.status}`);
  }
  if (!facts.length) facts.push("竟稳稳接住了，没沾上多少");
  return { unit: { ...unit, statusSlots }, facts };
}

// 非法状态字段硬守卫：本模块只会写这四槽+mark，供测试与 ratchet 锁死
export const LEGAL_STATUS_SLOTS = Object.freeze(["气乱", "麻穴", "淬毒", "昏厥点"]);

// 单挑 A 档即时救命类判定（正本——ui/screens/duel/battleItems.js 从这里再导出）。
// 临时六维、战前餐这类 B 档在单挑不列出（战斗外吃更合理），团战经 listTeamBattleItems 放宽。
export const isBattleUsableConsumable = (c) =>
  !!c && (c.hpRestore || c.energyRestore || c.dispel || c.dispelAll || c.rebirthOnce);

// 单挑口径清单（正本）：只列 A 档，同名叠总数扣已用份数。
export function listBattleItems(playerInv, usedItems) {
  const counts = {};
  for (const it of (playerInv || [])) {
    if (it && typeof it === "object" && isBattleUsableConsumable(it.consumable)) {
      counts[it.name] = counts[it.name] || { item: it, total: 0 };
      counts[it.name].total += 1;
    }
  }
  for (const name of usedItems) {
    if (counts[name]) counts[name].total -= 1;
  }
  return Object.values(counts).filter((x) => x.total > 0);
}

// 团战道具栏清单：battleItemKind 非空即列（A档丹药/药酒/战前餐/邪道/黑暗料理暗器），
// 同名叠总数扣已用份数（与单挑 listBattleItems 同口径，但更宽——B档餐食在团战是即吃即补）。
export function listTeamBattleItems(playerInv, usedItems = []) {
  const counts = {};
  for (const it of (playerInv || [])) {
    if (it && typeof it === "object" && battleItemKind(it)) {
      counts[it.name] = counts[it.name] || { item: it, total: 0 };
      counts[it.name].total += 1;
    }
  }
  for (const name of usedItems) {
    if (counts[name]) counts[name].total -= 1;
  }
  return Object.values(counts).filter((x) => x.total > 0);
}

// ── 回合道具预处理（团战/通用）────────────────────────────────────────────
// intents 里 intent.useItem = { item, targetId? }：用道具耗当回合行动。
// 支援类落己或队友；黑暗料理暗器掷敌落现有状态槽。效果在引擎结算前落定，
// 同 RNG（共享种子流）可复现；该单位本回合不再出招。
// 返回 { allyField, enemyField, intents, itemLogs, usedItemNames }；无道具时原样透传。
export function resolveItemIntents({ allyField, enemyField, intents }) {
  const uses = [];
  for (const [unitId, intent] of Object.entries(intents || {})) {
    if (intent?.useItem?.item) uses.push([unitId, intent.useItem]);
  }
  if (!uses.length) return { allyField, enemyField, intents, itemLogs: [], usedItemNames: [] };
  const itemLogs = [];
  const usedItemNames = [];
  const nextIntents = { ...intents };
  const touch = (fields, unitId, fn) => fields.map((u) => (u.id === unitId ? fn(u) : u));
  for (const [unitId, use] of uses) {
    const item = use.item;
    const kind = battleItemKind(item);
    const userSide = allyField.some((u) => u.id === unitId) ? "ally" : "enemy";
    const own = userSide === "ally" ? allyField : enemyField;
    const foe = userSide === "ally" ? enemyField : allyField;
    const user = own.find((u) => u.id === unitId);
    if (!user?.alive || !kind) { delete nextIntents[unitId]; continue; }
    if (kind === "throw") {
      const target = foe.find((u) => u.id === use.targetId && u.alive) || foe.find((u) => u.alive);
      if (!target) { delete nextIntents[unitId]; continue; }
      const { unit: hit, facts } = applyThrowToUnit(target, item, random);
      if (userSide === "ally") enemyField = touch(enemyField, hit.id, () => hit); else allyField = touch(allyField, hit.id, () => hit);
      itemLogs.push({ actor: { id: user.id, name: user.name }, itemUse: { item: item.name, target: target.name, facts, kind } });
    } else {
      // 指名喂给别人、那人却已倒下：东西没递出去、不消耗，也不改道喂给使用者自己
      // （改道会让腹余记到原定受食者头上，Devin Review）
      const explicit = use.targetId && use.targetId !== user.id;
      const target = explicit ? own.find((u) => u.id === use.targetId && u.alive) : user;
      if (!target) {
        const meant = own.find((u) => u.id === use.targetId);
        itemLogs.push({ actor: { id: user.id, name: user.name }, itemUse: { item: item.name, target: meant?.name || "", facts: ["对方已倒下，没有递出去"], kind, undelivered: true } });
      } else {
        const { unit: healed0, facts, armRebirth } = applySupportToUnit(target, item, random);
        const healed = armRebirth ? { ...healed0, itemRebirthArmed: true } : healed0;
        if (userSide === "ally") allyField = touch(allyField, healed.id, () => healed); else enemyField = touch(enemyField, healed.id, () => healed);
        itemLogs.push({ actor: { id: user.id, name: user.name }, itemUse: { item: item.name, target: target.name, facts, kind } });
        usedItemNames.push(item.name);
      }
    }
    if (kind === "throw") usedItemNames.push(item.name);
    // 协调者裁定 C：道具使用者本回合不入交锋，对其本人补一次状态跳（复用交锋内同一
    // tickStatusEffects，口径逐值一致），并打已跳标记——若被敌方主动打进交锋，引擎跳过重复跳。
    for (const [pool, key] of [[allyField, "ally"], [enemyField, "enemy"]]) {
      const idx = pool.findIndex((u) => u.id === unitId);
      if (idx < 0) continue;
      const u = pool[idx];
      if (!u.alive) break;
      const tick = tickStatusEffects(u.statusSlots || createEmptyStatusSlots(), u.hp[1]);
      const hp0 = Math.max(0, u.hp[0] - tick.damage);
      let ticked = { ...u, hp: [hp0, u.hp[1]], statusSlots: tick.slots, itemStatusTicked: true, alive: hp0 > 0 };
      // 毒跳致死也走同一复活判定（共享 helper 不复制）：装备涅槃引/假死药各限一次
      const rebirthNotes = [];
      ticked = applyRebirthIfDead(ticked, rebirthNotes);
      // 与交锋内同形的状态跳日志并进本回合 itemUse 行
      const tickFacts = [...tick.log, ...rebirthNotes];
      if (tickFacts.length) itemLogs[itemLogs.length - 1].itemUse.facts.push(...tickFacts);
      const nextPool = pool.map((x, i) => (i === idx ? ticked : x));
      if (key === "ally") allyField = nextPool; else enemyField = nextPool;
    }
    // 行动耗在道具上：整个 intent 删除——引擎对无 intent 单位跳过主动出招，
    // 被攻击时自动 Substitute 空转招（IDLE_STATUS_MOVE），不会主动找人交锋多跳状态
    delete nextIntents[unitId];
  }
  return { allyField, enemyField, intents: nextIntents, itemLogs, usedItemNames };
}
