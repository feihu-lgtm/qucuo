// LORE-1c：怀璧其罪——持卷消息走漏，暗流宿敌多波 2v2 车轮截杀（domain 纯函数）。
// 铁律：触发由持卷事实+日数确定性种子判定，且限野外/路途房（PLACE_TAGS 对齐 roadevent 口径，
// 城镇/官府内房不截）、按日限频（ai:false 怀璧账，同日至多一起，连换房不刷屏）；
// 多波真实现：每波领队带 follower——duelLineup/followerDuel 既有通道开 TeamDuel 真 2v2 团战；
// 本波胜→账进位下一波，下波在野外确定性续打（chance 1）；任一波败北→卷册经 L1-a
// transferScroll(cause=击败) 合法转手 patron（名册真实 NPC），账本背包守恒+事件录；
// logs 只纯事实行，文学句只进 narrationPrompt（不预制正文）；AI 失败零状态。
import { seededRand } from "../../../utils/seededRandom.js";
import { ensureNpcCombatData } from "../npc/npcGeneration.js";
import { resolveNpcById } from "../npc/resolveNpcById.js";
import { PLACE_TAGS } from "../../data/roadEvents/categories.js";
import { SCROLL_ITEM_NAMES, tomeLedgerOf, transferScroll, SCROLL_IDS } from "./heavenlyTome.js";
import { pickDynamicSquad } from "./tomeAmbushSquads.js";
import { isInDungeonSession } from "../npc/dungeonOccupancy.js";

// 野外/路途房口径：有任一荒野标签且不带 城镇/官府 文明标签——对齐 roadevent PLACE_TAGS。
const WILD_TAGS = new Set(["官道", "草原", "河谷", "山道", "雾林", "匪区", "雪山", "牧场", "秘境", "古墟", "圣湖", "关隘"]);
const CIVIL_TAGS = new Set(["城镇", "官府", "寺院", "门派"]);
export function isWildRoom(roomName) {
  const tags = PLACE_TAGS[roomName] || [];
  return tags.some((t) => WILD_TAGS.has(t)) && !tags.some((t) => CIVIL_TAGS.has(t));
}

// 暗流截杀名册：patron 须名册真实 NPC（守卫测试锁）；waves 每波两人——lead+follower，
// follower 走 foeFollowerUnits 既有随从通道，duelLineup 据此开 TeamDuel 真 2v2。
export const TOME_HUNTER_SQUADS = Object.freeze([
  Object.freeze({
    key: "heifeng",
    faction: "黑风寨",
    patronId: "resident_basang",
    patronName: "巴桑",
    waves: Object.freeze([
      Object.freeze({
        lead: Object.freeze({ name: "黑风寨夺卷刀客", levelCap: 3, brief: "黑风寨夺卷刀客，蒙面握宽刀", faction: "黑风寨", tag: "tome_hunter_heifeng" }),
        follower: Object.freeze({ name: "黑风寨断后弩手", desc: "黑风寨断后弩手，背负短弩", type: "人" }),
      }),
      Object.freeze({
        lead: Object.freeze({ name: "黑风寨老刀口", levelCap: 4, brief: "黑风寨资历最老的刀口，刀疤纵横", faction: "黑风寨", tag: "tome_hunter_heifeng" }),
        follower: Object.freeze({ name: "黑风寨夺卷刀客", desc: "黑风寨夺卷刀客，蒙面握宽刀", type: "人" }),
      }),
    ]),
  }),
  Object.freeze({
    key: "tangmen",
    faction: "唐门",
    patronId: "resident_tangboyuan",
    patronName: "唐伯渊",
    waves: Object.freeze([
      Object.freeze({
        lead: Object.freeze({ name: "唐门夺卷暗弩手", levelCap: 3, brief: "唐门夺卷暗弩手，玄衣蒙面袖藏毒弩", faction: "唐门", tag: "tome_hunter_tangmen" }),
        follower: Object.freeze({ name: "唐门淬毒死士", desc: "唐门淬毒死士，指尖泛着青黑", type: "人" }),
      }),
      Object.freeze({
        lead: Object.freeze({ name: "唐门夺卷弩手领队", levelCap: 4, brief: "唐门夺卷暗弩手领队，弩机精钢打造", faction: "唐门", tag: "tome_hunter_tangmen" }),
        follower: Object.freeze({ name: "唐门淬毒死士", desc: "唐门淬毒死士，指尖泛着青黑", type: "人" }),
      }),
    ]),
  }),
]);

export const TOME_AMBUSH_CHANCE = Object.freeze({ 1: 0.1, 2: 0.18, 3: 0.25 });

export const tomeAmbushLedgerOf = (state) => state?.varTree?.世界?.怀璧账 || null;

export function playerScrollsHeld(state) {
  const inv = Array.isArray(state?.inv) ? state.inv : [];
  return SCROLL_IDS.filter((s) => inv.some((it) => it?.scrollId === s || it?.name === SCROLL_ITEM_NAMES[s]));
}

export function tomeAmbushSeed(state) {
  const held = playerScrollsHeld(state);
  return `tome:${held.join("+")}:d${Math.floor(Number(state?.time || 0) / 24)}`;
}

// 一波的出战 NPC：lead 携 follower（真实 2v2 编队事实）+tomeGauntlet 波次账元数据
function buildWaveNpc(squad, waveIndex, held) {
  const wave = squad.waves[waveIndex];
  const lead = ensureNpcCombatData({ ...wave.lead });
  lead.follower = { ...wave.follower };
  lead.tomeGauntlet = {
    squadKey: squad.key, patronId: squad.patronId, patronName: squad.patronName,
    waveIndex, waveCount: squad.waves.length, scrollsAtStake: [...held],
  };
  return lead;
}

// 判定主入口（纯）：返回 null 或 { npc, squad, waveIndex, continued, ledgerPatch }。
// ①当日已有在进行的车轮且未结→同队下一波确定性续打（chance 1，不再掷新触发）；
// ②当日已起过新截杀→不再触发（按日限频）；③野外房才判；④持卷才成目标。
// 快照复原：怀璧账开张时一次写入组队快照（ai:false），续打/换日/读档不重抽——组队不变。
export function squadFromLedger(ledger) {
  const snap = ledger?.squad;
  if (!snap?.patronId || !Array.isArray(snap?.waves) || !snap.waves.length) {
    return TOME_HUNTER_SQUADS.find((x) => x.key === ledger?.squadKey) || null; // 旧档兼容：无快照回落固定队
  }
  return snap;
}

// 判定主入口（纯）：返回 null 或 { npc, squad, waveIndex, continued, squadSnapshot }。
// ①车轮未结（不分日——换日/读档组队不变）→同快照下一波确定性续打（chance 1，不再掷新触发）；
// ②当日已起过新截杀→不再触发（按日限频）；③野外房才判；④持卷才成目标；
// ⑤新触发组队：四源动态加权（结怨/宿敌/暗流活跃/势力涟漪），无候选回落既有固定队，快照一次落账不重抽。
export function pickTomeAmbusher(state, rng = seededRand(Math.floor(Number(state?.time || 0) / 24), tomeAmbushSeed(state))) {
  if (isInDungeonSession(state)) return null;
  if (!isWildRoom(state?.room?.name)) return null;
  const held = playerScrollsHeld(state);
  if (!held.length) return null;
  const day = Math.floor(Number(state?.time || 0) / 24);
  const ledger = tomeAmbushLedgerOf(state);
  // 续打：车轮未结且仍持卷——下一波找上门（快照复原，不重抽）
  if (ledger && !ledger.resolved && ledger.waveIndex != null) {
    const squad = squadFromLedger(ledger);
    if (squad && ledger.waveIndex < squad.waves.length) {
      return {
        npc: buildWaveNpc(squad, ledger.waveIndex, held), squad,
        waveIndex: ledger.waveIndex, continued: true,
      };
    }
    return null;
  }
  // 新触发：按日限频——当日已结/已起不再掷
  if (ledger && ledger.day === day) return null;
  const chance = TOME_AMBUSH_CHANCE[Math.min(held.length, 3)];
  if (!chance || rng() >= chance) return null;
  const dynamic = pickDynamicSquad(state, rng);
  const squad = dynamic || TOME_HUNTER_SQUADS[Math.floor(rng() * TOME_HUNTER_SQUADS.length) % TOME_HUNTER_SQUADS.length];
  const squadSnapshot = {
    key: squad.key, faction: squad.faction,
    patronId: squad.patronId, patronName: squad.patronName,
    ...(squad.sources ? { sources: [...squad.sources] } : {}),
    waves: squad.waves.map((w) => ({ lead: { ...w.lead }, follower: { ...w.follower } })),
  };
  return { npc: buildWaveNpc(squad, 0, held), squad, waveIndex: 0, continued: false, squadSnapshot };
}

// 世界规则：与 factionAmbushRule 同形——进野外/路途房时判定一次。
// 怀璧账 ai:false 落账（触发/续打事实），changes 随 applyResult 写。
export const tomeAmbushRule = {
  id: "map.tome-ambush",
  deps: (state) => [state.room?.name, playerScrollsHeld(state).join("+"), JSON.stringify(tomeAmbushLedgerOf(state) || {})],
  run(state, { firstRun } = {}) {
    if (firstRun || !state.room?.name || isInDungeonSession(state)) return null;
    const hit = pickTomeAmbusher(state);
    if (!hit) return null;
    const day = Math.floor(Number(state?.time || 0) / 24);
    const scrollNames = hit.npc.tomeGauntlet.scrollsAtStake.map((s) => SCROLL_ITEM_NAMES[s]).join("、");
    return {
      forcedDuelNpc: hit.npc,
      logs: [{ t: "sys", text: `  遭遇截杀：${hit.squad.faction}夺卷队第${hit.waveIndex + 1}波（目标：${scrollNames}）。` }],
      changes: {
        varTree: (prev) => {
          const next = { ...(prev || {}) };
          next.世界 = { ...(next.世界 || {}) };
          // 续打写入须保留既有快照（0001 回归）：continued 命中无 squadSnapshot，
          // 不 spread 旧账会抹掉 squad——下波 squadFromLedger 落空被误判结案（少打一波）。
          next.世界.怀璧账 = {
            ...(next.世界.怀璧账 || {}),
            day, squadKey: hit.squad.key, waveIndex: hit.waveIndex, resolved: false,
            ...(hit.squadSnapshot ? { squad: hit.squadSnapshot } : {}),
          };
          return next;
        },
      },
      narrationPrompt: `${hit.squad.faction}的夺卷队第${hit.waveIndex + 1}波在${state.room.name}截住玩家——两人上前，目标是玩家身上的${scrollNames}。请写这场伏击的开端。`,
    };
  },
};

// 波次推进（玩家本波取胜）：账进位或结案——settleNpcDuel 胜场接线调用。
// 返回 changes/logs 或 null（非夺卷队/无账零状态）。
export function advanceTomeAmbush(state, npc) {
  const meta = npc?.tomeGauntlet;
  if (!meta) return null;
  const ledger = tomeAmbushLedgerOf(state);
  if (!ledger || ledger.resolved) return null;
  const squad = squadFromLedger(ledger);
  const nextWave = (meta.waveIndex ?? 0) + 1;
  const cleared = !squad || nextWave >= squad.waves.length;
  return {
    changes: {
      varTree: (prev) => {
        const next = { ...(prev || {}) };
        next.世界 = { ...(next.世界 || {}) };
        next.世界.怀璧账 = { ...(next.世界.怀璧账 || {}), waveIndex: nextWave, resolved: cleared };
        return next;
      },
    },
    logs: [{ t: "sys", text: cleared
      ? `  截杀结案：${meta.patronName}麾下夺卷队${squad?.waves.length || ""}波尽退。`
      : `  截杀未结：第${nextWave + 1}波在后。` }],
  };
}

export function appendWorldEvent(varTree, entry) {
  const next = { ...(varTree || {}) };
  next.世界 = { ...(next.世界 || {}) };
  next.世界.事件录 = [...(next.世界.事件录 || []), entry];
  return next;
}

// 败北结算：持卷被夺——确定性取背包第一卷，经 transferScroll cause=击败 合法转手，
// 账本 holder 落 patron（名册真实 NPC），背包实物出包：账本与背包严格守恒；怀璧账结案。
// logs 只纯事实行（卷名/归属），文学句只进 narrationPrompt。
export function settleTomeDefeat(state, npc) {
  const meta = npc?.tomeGauntlet;
  if (!meta?.patronId) return null;
  if (!resolveNpcById(meta.patronId)) return null;
  const held = playerScrollsHeld(state);
  if (!held.length) return null;
  const scroll = held[0];
  const ledger = tomeLedgerOf(state.varTree);
  const moved = transferScroll(ledger, scroll, {
    from: { holderKind: "player", holderId: "player" },
    to: { holderKind: "npc", holderId: meta.patronId },
    cause: "击败",
  });
  if (!moved?.transferred) return null;
  const itemName = SCROLL_ITEM_NAMES[scroll];
  const day = Math.floor(Number(state?.time || 0) / 24);
  return {
    kind: "adjudicated",
    changes: {
      inv: (prev) => {
        let removed = false;
        return (prev || []).filter((it) => {
          if (!removed && (it?.scrollId === scroll || it?.name === itemName)) { removed = true; return false; }
          return true;
        });
      },
      varTree: (prev) => {
        let next = { ...(prev || {}) };
        next.世界 = { ...(next.世界 || {}) };
        next.世界.天烹录 = moved.ledger;
        next.世界.怀璧账 = { ...(next.世界.怀璧账 || {}), resolved: true };
        const members = (squadFromLedger(tomeAmbushLedgerOf({ varTree: prev }) ? { squad: next.世界.怀璧账?.squad, squadKey: next.世界.怀璧账?.squadKey } : null)?.waves || [])
          .map((w) => w?.lead?.name).filter(Boolean);
        next = appendWorldEvent(next, {
          day, kind: "怀璧其罪",
          text: `${itemName}在${state?.room?.name || "荒野"}被${meta.patronName}麾下夺去`,
          scroll, patron: meta.patronId,
          members,
        });
        return next;
      },
    },
    logs: [
      { t: "sys", text: `  「${itemName}」易主：你 → ${meta.patronName}（击败夺卷）。` },
    ],
    narrationPrompt: `玩家在${state?.room?.name || "荒野"}被${meta.patronName}麾下的夺卷队击败，「${itemName}」被夺走。请写这场怀璧其罪的败北与卷册易手，突出车轮截杀的凶险与玩家的无力。`,
  };
}
