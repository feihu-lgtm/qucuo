import { useStore } from "zustand";
import { createStore } from "zustand/vanilla";
import { PLAYER_KEYS } from "./slices/player.js";
import { WORLD_KEYS } from "./slices/world.js";
import { NARRATIVE_KEYS } from "./slices/narrative.js";
import { QUEST_KEYS } from "./slices/quest.js";
import { ECONOMY_KEYS } from "./slices/economy.js";

export const GAME_KEYS = [
  ...PLAYER_KEYS,
  ...WORLD_KEYS,
  ...NARRATIVE_KEYS,
  ...QUEST_KEYS,
  ...ECONOMY_KEYS,
];

export const gameStore = createStore(() => ({
  char: undefined,
  dao: undefined,
  skills: undefined,
  exp: undefined,
  pot: undefined,
  inv: undefined,
  companionState: undefined,
  preset: undefined,
  room: undefined,
  innerRoomName: undefined,
  mapData: undefined,
  dungeonRun: undefined,
  npcState: undefined,
  roomCache: undefined,
  time: undefined,
  log: undefined,
  convo: undefined,
  narrator: undefined,
  varTree: undefined,
  flags: undefined,
  questProgress: undefined,
  questEvidenceBackfilled: undefined,
  persuasionProgress: undefined,
  claimedMilestones: undefined,
  deposit: undefined,
  depositedAt: undefined,
  pledgedItems: undefined,
  prepSeeds: undefined,
  roundNotes: undefined,
}));

const createSetter = (key) => (next) => gameStore.setState((state) => ({
  [key]: typeof next === "function" ? next(state[key]) : next,
}));

// A5 潜能单点折算 potSink：martialV2 开启后，一切潜能进账（数值或函数式 updater）在此按旧兑换率化为十七功成长，
// pot 恒置 0；35 个内容文件与 AI potDelta 一字不动。读档恢复与回滚走 { raw: true } 原样写，不触发折算。
// 落盘循环（features/run.js、engine/act/postCommit/applyPostResult.js）把 pot 排在最后写，这里读到的 char 已是本批最新值。
import { martialV2On } from "../domain/rules/combat/martialScale.js";
import { applyPotSink } from "../domain/rules/combat/martialPractice.js";
import { stampLogEntries } from "../domain/rules/log/logTypes.js";
import { hydrateRoomNpcs } from "../domain/rules/npc/cacheRef.js";
const setPotRaw = createSetter("pot");
function setPot(next, opts) {
  if (opts?.raw || !martialV2On()) return setPotRaw(next);
  gameStore.setState((state) => {
    const cur = Number(state.pot) || 0;
    const value = Number(typeof next === "function" ? next(state.pot) : next) || 0;
    const res = value - cur > 0 ? applyPotSink(state, value - cur) : null;
    if (!res) return { pot: 0 };
    const out = { pot: 0, char: res.char };
    if (res.skills !== state.skills) out.skills = res.skills;
    if (res.logs.length && Array.isArray(state.log)) {
      out.log = [...state.log, ...stampLogEntries([{ t: "stat", text: "  历练所得化入修为" }, ...res.logs], state.time ?? 0)];
    }
    return out;
  });
}

// ── 原文段落谱系写收口（WO-18）──────────────────────────────────
// proseLineage/proseSeq 的写操作只能在这里发生——app/hooks 直写 state 受
// 棘轮只减不增管控，谱系簿记统一收口 store 层。
import { ensureProseLineage, forkLineage, headBranch } from "../domain/rules/memory/lineage.js";

// 同步 seq 分配器：zustand 写读同步，同一 tick 内先读再写即原子。
// 谱系缺失时顺手补建根分支（新开一局/老存档首写都经此路落地）。
export function allocProseSeq(count) {
  const st = gameStore.getState();
  const norm = ensureProseLineage(st);
  if (norm.created || norm.proseLineage !== st.proseLineage || norm.proseSeq !== st.proseSeq) {
    gameActions.setProseLineage(norm.proseLineage);
    gameActions.setProseSeq(norm.proseSeq);
  }
  const head = headBranch(norm.proseLineage);
  const start = (Number.isFinite(norm.proseSeq) ? norm.proseSeq : 0) + 1;
  gameActions.setProseSeq(start - 1 + count);
  return { branchId: head?.b || "", startSeq: start };
}

// 批语快照读档恢复收口（夜色精修 §三）：app/hooks 不新增 gameActions 直写点，
// 与谱系簿记同例收口 store 层。老档无此字段按空表兜底。
export function restoreRoundNotesSnapshot(snap) {
  gameActions.setRoundNotes(snap?.roundNotes && typeof snap.roundNotes === "object" ? snap.roundNotes : {});
}

// 谱系规范化写回（reconcile 用）：缺谱系补建根分支，返回 { created, lineage }。
export function ensureProseLineageInStore() {
  const st = gameStore.getState();
  const norm = ensureProseLineage(st);
  if (norm.created || norm.proseLineage !== st.proseLineage) {
    gameActions.setProseLineage(norm.proseLineage);
    gameActions.setProseSeq(norm.proseSeq);
  }
  return { created: norm.created, lineage: norm.proseLineage };
}

// 迁移占用 seq 记账 + 分叉写回（reconcile 用）
// 只升不降的 seq 水位合并：迁移记账时玩家可能已写新段，无条件覆盖会把
// allocator 回退造成撞号——只能取 max。
export function mergeProseSeqFloor(floor) {
  const cur = gameStore.getState().proseSeq;
  const next = Math.max(Number.isFinite(cur) ? cur : 0, Number.isFinite(floor) ? floor : 0);
  gameActions.setProseSeq(next);
  return next;
}
// V7c 同伴双人互动结果写收口（bonds 配对账/双向心账/携物转移）：applyDuoOutcome 纯函数
// 算好的 companionState/varTree 一体落账——app/hooks 直写 state 受棘轮管控，写口统一在 store 层。
export function commitCompanionDuoOutcome({ companionState, varTree }) {
  gameStore.setState((state) => ({
    companionState: companionState ?? state.companionState,
    varTree: varTree ?? state.varTree,
  }));
}

export function applyProseLineageFork(atTurn, upToSeq) {
  const cur = gameStore.getState().proseLineage;
  const forked = forkLineage(cur, atTurn, upToSeq);
  gameActions.setProseLineage(forked.proseLineage);
  gameActions.setProseSeq(0);
  return forked.proseLineage;
}

export const gameActions = {
  setChar: createSetter("char"),
  setDao: createSetter("dao"),
  setSkills: createSetter("skills"),
  setExp: createSetter("exp"),
  setPot,
  setInv: createSetter("inv"),
  setCompanionState: createSetter("companionState"),
  setPreset: createSetter("preset"),
  // 房间写入口统一补全缓存人物的档案字段（见 hydrateRoomNpcs）：各条进门路径都从缓存搬人，在这里一处收口
  setRoom: (next) => gameStore.setState((state) => ({
    room: hydrateRoomNpcs(typeof next === "function" ? next(state.room) : next),
  })),
  setInnerRoomName: createSetter("innerRoomName"),
  setMapData: createSetter("mapData"),
  setDungeonRun: createSetter("dungeonRun"),
  setNpcState: createSetter("npcState"),
  setRoomCache: createSetter("roomCache"),
  setTime: createSetter("time"),
  setRoundNotes: createSetter("roundNotes"),
  setProseLineage: createSetter("proseLineage"),
  setProseSeq: createSetter("proseSeq"),
  setLog: createSetter("log"),
  setConvo: createSetter("convo"),
  setNarrator: createSetter("narrator"),
  setVarTreeState: createSetter("varTree"),
  // varTree 的唯一写入口：hook 不再经 varTreeRef/传参写它，store 即最新值。
  setVarTree: createSetter("varTree"),
  updateVarTree: (updater) => gameStore.setState((state) => ({ varTree: updater(state.varTree) })),
  setFlags: createSetter("flags"),
  setQuestProgress: createSetter("questProgress"),
  setQuestEvidenceBackfilled: createSetter("questEvidenceBackfilled"),
  setPersuasionProgress: createSetter("persuasionProgress"),
  setClaimedMilestones: createSetter("claimedMilestones"),
  setDeposit: createSetter("deposit"),
  setDepositedAt: createSetter("depositedAt"),
  setPledgedItems: createSetter("pledgedItems"),
  setPrepSeeds: createSetter("prepSeeds"),
  setPaomaFestival: createSetter("paomaFestival"),
};

const replacedListeners = new Set();
let gameEpoch = 0;
let sessionEpoch = 0;
let nextReplaceIsUndo = false;

// 读档、新开局、创角会整体换掉一局：时间等字段的跳变不是"过了一回合"，
// 依赖历史（如世界规则的上一次 deps）必须随之作废。
export function getGameEpoch() {
  return gameEpoch;
}

export function isGameEpochStale(epoch) {
  return epoch !== gameEpoch;
}

export function getSessionEpoch() {
  return sessionEpoch;
}

export function isSessionEpochStale(epoch) {
  return epoch !== sessionEpoch;
}

export function markNextReplaceAsUndo() {
  nextReplaceIsUndo = true;
}

export function clearNextReplaceAsUndo() {
  nextReplaceIsUndo = false;
}

export function subscribeGameReplaced(listener) {
  replacedListeners.add(listener);
  return () => replacedListeners.delete(listener);
}

export function markGameReplaced() {
  const isUndo = nextReplaceIsUndo;
  nextReplaceIsUndo = false;
  gameEpoch += 1;
  if (!isUndo) sessionEpoch += 1;
  for (const listener of [...replacedListeners]) listener({ isUndo });
}

export function initGameStore(values) {
  gameStore.setState(
    Object.fromEntries(GAME_KEYS.map((key) => [key, values[key]])),
    true,
  );
  markGameReplaced();
}

// React 侧的唯一读取口：组件用 selector 订阅 gameStore。
export const useGameStore = (selector) => useStore(gameStore, selector);
useGameStore.getState = gameStore.getState;
useGameStore.setState = gameStore.setState;
