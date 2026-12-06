// 怀璧截杀动态组队（护栏4 §12.3，domain 纯函数零 AI）：
// 截杀方从四源确定性加权——①结怨（对方记恨玩家：生气状态 active/escalated；玩家欠恩的债主
// 是施恩方向而非仇家，永不入池）②宿敌谱 active grudge ③十二路暗流活跃度 unrest ④势力涟漪
// 负声誉。候选名册人物须过 ceremonyNpcAvailable（在世/未入队/无 goneFlags）；种子可复现；
// 无任何可用候选时由调用方回落既有固定队口径，不凭空造人；组队快照由调用方开张时一次落账。
import { resolveNpcById, resolveNpcIdByName } from "../npc/resolveNpcById.js";
import { RESIDENT_NPCS } from "../../data/npc/residentNpcs.js";
import { ceremonyNpcAvailable } from "../npc/ceremonyNpcAvailable.js";
import { nemesisAssassins } from "../nemesis/nemesisAssassins.js";
import { OUTLAW_GROUPS } from "../../data/livingWorld/outlawGroups.js";
import { outlawUnrestRate } from "../../data/factions/factionWeb.js";
import { readFavorLedger, PLAYER_ID } from "../life/favorLedger.js";

// 名册反查：名字 → { id, npc, district }（重名取首命中，与 resolveNpcIdByName 同口径）。
function rosterEntryOf(name) {
  const id = resolveNpcIdByName(name);
  const npc = resolveNpcById(id);
  if (!id || !npc) return null;
  // 游走仇家（NPC_POOL/游侠）不在 RESIDENT_NPCS 驻场表——自带 homeDistrict 才是家乡口径（0002 回归）；
  // 驻场表命中优先（content 名册锚定），其次 npc.homeDistrict，皆无则 null（无暗流加成，非凭空编派）。
  for (const [district, group] of Object.entries(RESIDENT_NPCS || {})) {
    if ((Array.isArray(group) ? group : []).some((n) => n.id === id)) return { id, npc, district };
  }
  return { id, npc, district: npc.homeDistrict || null };
}

// ①结怨候选：varTree.角色[*].生气状态 active（记恨正盛 +2）或 escalated（余恨未消 +3，权重更高）。
// 人情账（favorLedger）只记恩惠正向，对方是债主≠仇家——本函数从不读人情账，债主天然不入池。
export function grudgeCandidates(state) {
  const out = new Map();
  for (const [name, attrs] of Object.entries(state?.varTree?.角色 || {})) {
    const anger = attrs?.生气状态;
    if (!anger?.active && !anger?.escalated) continue;
    const entry = rosterEntryOf(name);
    if (!entry) continue;
    const weight = anger.escalated ? 3 : 2;
    out.set(name, { name, ...entry, weight, sources: ["结怨"] });
  }
  return out;
}

// ②宿敌候选：宿敌谱 active 且 grudge≥1——权重 grudge×2（结怨越深越肯下本钱夺卷）。
export function nemesisCandidates(state) {
  const out = new Map();
  for (const a of nemesisAssassins(state?.varTree)) {
    const entry = rosterEntryOf(a.npc);
    if (!entry) continue;
    const weight = Math.max(1, (a.grudge || 1) * 2);
    const prev = out.get(a.npc);
    out.set(a.npc, {
      name: a.npc, ...entry,
      weight: (prev?.weight || 0) + weight,
      sources: [...new Set([...(prev?.sources || []), "宿敌"])],
    });
  }
  return out;
}

// ③暗流活跃加成：patron 据点有 unrest≥1 的在册暗流——抢卷风声中暗流最活跃处先动手。
// 返回 { bonus, groups }；unrest 越高加成越大（×1.5），取不到在册暗流零加成不出。
export function outlawUnrestBonus(varTree, district) {
  if (!district) return { bonus: 0, groups: [] };
  let bonus = 0;
  const groups = [];
  for (const g of OUTLAW_GROUPS.filter((o) => o.bases?.includes(district))) {
    const unrest = outlawUnrestRate(varTree, g.id);
    if (unrest >= 1) { bonus += unrest * 1.5; groups.push(g.id); }
  }
  return { bonus, groups };
}

// ④势力涟漪加成：patron 所属势力在 世界.势力声誉 为负（与玩家交恶）——敌对越深越愿撕破脸。
export function rippleBonus(varTree, faction) {
  if (!faction) return 0;
  const rep = Number(varTree?.世界?.势力声誉?.[faction] || 0);
  return rep < 0 ? Math.min(2, Math.abs(rep) / 25) : 0;
}

// 合并四源候选：名册实名、过在世口径、加权。返回 [{ name, id, npc, district, faction, weight, sources }]。
export function tomePatronCandidates(state) {
  const avail = ceremonyNpcAvailable(state);
  const merged = new Map();
  for (const src of [grudgeCandidates(state), nemesisCandidates(state)]) {
    for (const [name, c] of src) {
      const prev = merged.get(name);
      merged.set(name, {
        ...c,
        weight: (prev?.weight || 0) + c.weight,
        sources: [...new Set([...(prev?.sources || []), ...c.sources])],
      });
    }
  }
  // 人情账净施恩压权（主审必修）：玩家→候选的正向恩惠（gift/help/guard/life/loan 任意种，
  // 无论已还未还——施过恩的情分在）合计 weight×1 确定性压低其截杀意愿，下限 0 即剔出：
  // 被玩家施过恩的仇家下不了手夺卷。反向（玩家欠对方）不影响——债主身份与记恨无关。
  const graceByName = new Map();
  for (const e of readFavorLedger(state?.varTree)) {
    if (e.from === PLAYER_ID && e.to && e.weight > 0) {
      graceByName.set(e.to, (graceByName.get(e.to) || 0) + e.weight);
    }
  }
  const out = [];
  for (const c of merged.values()) {
    if (!avail(c.npc)) continue; // 死者/入队同伴/goneFlags 离场不入选
    const unrest = outlawUnrestBonus(state?.varTree, c.district);
    const ripple = rippleBonus(state?.varTree, c.npc.faction);
    const grace = graceByName.get(c.name) || 0;
    const weight = c.weight + unrest.bonus + ripple - grace;
    if (weight <= 0) continue; // 净施恩压平仇恨——不来夺卷
    const sources = [...c.sources];
    if (unrest.bonus > 0) sources.push("暗流");
    if (ripple > 0) sources.push("涟漪");
    if (grace > 0) sources.push("施恩减威");
    out.push({
      ...c,
      faction: c.npc.faction || "江湖散人",
      weight,
      grace,
      outlawGroups: unrest.groups,
      sources,
    });
  }
  return out;
}

// 波次编制（确定性零 AI）：领队+随从两人一波，共两波——成员为势力名下转瞬打手（同既有口径），
// patron 本人是幕后金主不上场（名册实名 NPC 不进战斗，自然无静默判死问题）。
export function buildSquadWaves(faction, key) {
  const mk = (leadName, cap, brief, folName, folDesc) => Object.freeze({
    lead: Object.freeze({ name: leadName, levelCap: cap, brief, faction, tag: `tome_hunter_${key}` }),
    follower: Object.freeze({ name: folName, desc: folDesc, type: "人" }),
  });
  return Object.freeze([
    mk(`${faction}夺卷打手`, 3, `${faction}夺卷打手，蒙面持刃`, `${faction}断后帮手`, `${faction}断后帮手，退步持械`),
    mk(`${faction}夺卷头目`, 4, `${faction}资历最深的夺卷头目，眼神阴鸷`, `${faction}夺卷打手`, `${faction}夺卷打手，蒙面持刃`),
  ]);
}

// 加权抽签组队（纯）：rng 由调用方以确定性种子构造——同种子同结果。
// 返回 { key, faction, patronId, patronName, sources, waves } 可 JSON 序列化快照，或 null（无候选）。
export function pickDynamicSquad(state, rng) {
  const candidates = tomePatronCandidates(state);
  if (!candidates.length) return null;
  const total = candidates.reduce((s, c) => s + c.weight, 0);
  let roll = rng() * total;
  let picked = candidates[candidates.length - 1];
  for (const c of candidates) {
    if (roll < c.weight) { picked = c; break; }
    roll -= c.weight;
  }
  const key = `dyn_${picked.id}`;
  return {
    key,
    faction: picked.faction,
    patronId: picked.id,
    patronName: picked.name,
    sources: picked.sources,
    waves: buildSquadWaves(picked.faction, key).map((w) => ({
      lead: { ...w.lead }, follower: { ...w.follower },
    })),
  };
}
