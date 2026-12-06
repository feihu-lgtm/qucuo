// LORE-1c：怀璧其罪——持卷消息走漏，暗流宿敌多波截杀（domain 纯函数）。
// 铁律：触发由持卷事实确定性种子判定（同事实同日同结果，rng 可注入复现）；
// 截杀走既有伏击/forcedDuelNpc 通道，不建平行战斗系统；败北卷册转手只走 L1-a
// transferScroll 合法路径（cause=击败，受卷人为名册真实 NPC），账本与背包守恒；
// 事件录入 varTree.世界.事件录（streetCrime 同账）；AI 只叙事，失败零状态。
import { seededRand } from "../../../utils/seededRandom.js";
import { ensureNpcCombatData } from "../npc/npcGeneration.js";
import { resolveNpcById } from "../npc/resolveNpcById.js";
import { SCROLL_IDS, SCROLL_ITEM_NAMES, tomeLedgerOf, transferScroll } from "./heavenlyTome.js";

// 暗流截杀名册：patron 必须名册真实 NPC（守卫测试锁）——黑风寨巴桑、蜀南唐堡唐伯渊。
// 每队 waves 为车轮波次，每波两人（2v2 车轮制式），首波领队进 forcedDuelNpc 通道，
// 波次事实随 NPC 元数据携带，战斗侧可照既有组队/车轮通道展开。
export const TOME_HUNTER_SQUADS = Object.freeze([
  Object.freeze({
    key: "heifeng",
    faction: "黑风寨",
    patronId: "resident_basang",
    patronName: "巴桑",
    waves: Object.freeze([
      Object.freeze([
        Object.freeze({ name: "黑风寨夺卷刀客", levelCap: 3, brief: "黑风寨夺卷刀客，蒙面握宽刀", faction: "黑风寨", tag: "tome_hunter_heifeng" }),
        Object.freeze({ name: "黑风寨断后弩手", levelCap: 2, brief: "黑风寨断后弩手，背负短弩", faction: "黑风寨", tag: "tome_hunter_heifeng" }),
      ]),
      Object.freeze([
        Object.freeze({ name: "黑风寨夺卷刀客", levelCap: 3, brief: "黑风寨夺卷刀客，蒙面握宽刀", faction: "黑风寨", tag: "tome_hunter_heifeng" }),
        Object.freeze({ name: "黑风寨老刀口", levelCap: 4, brief: "黑风寨资历最老的刀口，刀疤纵横", faction: "黑风寨", tag: "tome_hunter_heifeng" }),
      ]),
    ]),
    approach: "山道前后忽起唿哨——黑风寨的夺卷队封住去路：「《三江天烹录》留下，饶你一命！」",
  }),
  Object.freeze({
    key: "tangmen",
    faction: "唐门",
    patronId: "resident_tangboyuan",
    patronName: "唐伯渊",
    waves: Object.freeze([
      Object.freeze([
        Object.freeze({ name: "唐门夺卷暗弩手", levelCap: 3, brief: "唐门夺卷暗弩手，玄衣蒙面袖藏毒弩", faction: "唐门", tag: "tome_hunter_tangmen" }),
        Object.freeze({ name: "唐门淬毒死士", levelCap: 3, brief: "唐门淬毒死士，指尖泛着青黑", faction: "唐门", tag: "tome_hunter_tangmen" }),
      ]),
      Object.freeze([
        Object.freeze({ name: "唐门夺卷暗弩手", levelCap: 4, brief: "唐门夺卷暗弩手领队，弩机精钢打造", faction: "唐门", tag: "tome_hunter_tangmen" }),
        Object.freeze({ name: "唐门淬毒死士", levelCap: 3, brief: "唐门淬毒死士，指尖泛着青黑", faction: "唐门", tag: "tome_hunter_tangmen" }),
      ]),
    ]),
    approach: "淬毒弩矢钉入脚前黄土——玄衣死士自暗处掠出，唐门为《三江天烹录》开了杀戒！",
  }),
]);

// 玩家真实持有的卷（背包实物）——怀璧之璧以背包实物为准
export function playerScrollsHeld(state) {
  const inv = Array.isArray(state?.inv) ? state.inv : [];
  return SCROLL_IDS.filter((s) => inv.some((it) => it?.scrollId === s || it?.name === SCROLL_ITEM_NAMES[s]));
}

// 确定性种子：持卷事实+日数——同事实同日同结果（怀璧触发不依赖声誉）
export function tomeAmbushSeed(state) {
  const held = playerScrollsHeld(state);
  return `tome:${held.join("+")}:d${Math.floor(Number(state?.time || 0) / 24)}`;
}

// 判定：持卷才成怀璧目标；每卷添一分祸——1卷 0.10 / 2卷 0.18 / 3卷 0.25。
// 确定性：seededRand(seed) 掷一次，同事实同日结果逐字节一致。
export const TOME_AMBUSH_CHANCE = Object.freeze({ 1: 0.1, 2: 0.18, 3: 0.25 });

export function pickTomeAmbusher(state, rng = seededRand(Math.floor(Number(state?.time || 0) / 24), tomeAmbushSeed(state))) {
  const held = playerScrollsHeld(state);
  if (!held.length) return null;
  const chance = TOME_AMBUSH_CHANCE[Math.min(held.length, 3)];
  if (!chance || rng() >= chance) return null;
  const squad = TOME_HUNTER_SQUADS[Math.floor(rng() * TOME_HUNTER_SQUADS.length) % TOME_HUNTER_SQUADS.length];
  const lead = ensureNpcCombatData({ ...squad.waves[0][0] });
  lead.tomeGauntlet = {
    squadKey: squad.key,
    patronId: squad.patronId,
    patronName: squad.patronName,
    waves: squad.waves.map((wave) => wave.map((m) => ({ ...m }))),
    scrollsAtStake: held,
  };
  return { npc: lead, text: squad.approach, squad };
}

// 世界规则：与 factionAmbushRule 同形——进大地图/据点移动时判定一次。
// deps 含背包与账本，持卷变化即刻重判；firstRun 不触发（读档不炸）。
export const tomeAmbushRule = {
  id: "map.tome-ambush",
  deps: (state) => [state.room?.name, playerScrollsHeld(state).join("+")],
  run(state, { firstRun } = {}) {
    if (firstRun || !state.room?.name) return null;
    const hit = pickTomeAmbusher(state);
    if (!hit) return null;
    return { logs: [{ t: "err", text: `  ${hit.text}` }], forcedDuelNpc: hit.npc };
  },
};

// 事件录入账（streetCrime 同形同账）
export function appendWorldEvent(varTree, entry) {
  const next = { ...(varTree || {}) };
  next.世界 = { ...(next.世界 || {}) };
  next.世界.事件录 = [...(next.世界.事件录 || []), entry];
  return next;
}

// 败北结算：持卷被夺——确定性取背包第一卷，经 transferScroll cause=击败 合法转手，
// 账本 holder 落 patron（名册真实 NPC），背包实物出包：账本与背包严格守恒。
// 返回 FeatureResult 形（changes/logs）；无卷可夺或账实不符零状态（null）。
export function settleTomeDefeat(state, npc) {
  const meta = npc?.tomeGauntlet;
  if (!meta?.patronId) return null;
  if (!resolveNpcById(meta.patronId)) return null; // 受卷人须真实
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
        next = appendWorldEvent(next, {
          day, kind: "怀璧其罪",
          text: `${itemName}在${state?.room?.name || "荒野"}被${meta.patronName}麾下夺去`,
          scroll, patron: meta.patronId,
        });
        return next;
      },
    },
    logs: [
      { t: "err", text: `  你倒在了尘埃里——「${itemName}」落入${meta.patronName}囊中。怀璧其罪，江湖从此又少一桩秘密。` },
    ],
    narrationPrompt: `玩家在${state?.room?.name || "荒野"}被${meta.patronName}麾下的夺卷队击败，「${itemName}」被夺走。请写这场怀璧其罪的败北与卷册易手，突出车轮截杀的凶险与玩家的无力。`,
  };
}
