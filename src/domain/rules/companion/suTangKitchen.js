// 小师妹苏唐四位一体玩法机制（设计稿 §10.2）——确定性纯函数层。
// 铁律：AI 只写叙事，账全在这里落；失败/缺料零状态变化；不碰银两与时间账。
import { isSuTangAvailable } from "./companionAnimals.js";

// ── 副厨双通道 busySnack ────────────────────────────────────────────────
// 主厨掌勺做大菜时，苏唐在独立通道并行备一道拿手小吃，不阻塞主厨。
// 选材只出她自己随身的料头（酒曲、糖粒、围裙兜里的存货），不动玩家食材账；
// 一日只出一道（她只有两只手），按固定轮转走，玩家摸得着规律。
export const SU_TANG_SNACKS = Object.freeze([
  Object.freeze({ name: "醪糟红糖羹", quality: "绿", sweet: true, pairsRiceWine: true,
    desc: "醪糟滚红糖熬出的一碗甜羹，酒香不重、甜意绵软，是苏唐豆花摊的招牌。" }),
  Object.freeze({ name: "玫瑰酒酿", quality: "绿", sweet: true, pairsRiceWine: true,
    desc: "甜酒酿里点了玫瑰花酱，粉润润一小碗，闻着就有三分醉意。" }),
  Object.freeze({ name: "冰粉", quality: "白", sweet: true, pairsRiceWine: false,
    desc: "手搓冰粉撒桂花糖粒，沁凉滑溜，辣菜之后最解火。" }),
  Object.freeze({ name: "油茶", quality: "白", sweet: false, pairsRiceWine: false,
    desc: "川西早摊的油茶，炒面冲得浓稠，撒一把酥脆馓子，暖胃。" }),
]);

// 米酒配甜：甜品小吃与米酒同席时，余味「大阵仗」定星环节的额外加分（COOK 批次消费）。
export const SU_TANG_RICE_WINE_SWEET_BONUS = 10;

// 同一游戏日只出一道。day 用游戏日序（Math.floor(time/24) 或调用方同一口径）。
export function busySnackBlocked(companionState, day) {
  const st = companionState?.suTang;
  if (!st?.unlocked) return "not_unlocked";
  if (!Number.isFinite(day)) return null;
  if (st.busySnackDay === day) return "already_today";
  return null;
}

// 确定性轮转：上次出的是第几件，这次出下一件；从未出过从 0 开始。
export function nextBusySnack(companionState) {
  const idx = Number.isFinite(companionState?.suTang?.snackRotation)
    ? (companionState.suTang.snackRotation + 1) % SU_TANG_SNACKS.length
    : 0;
  return { index: idx, snack: SU_TANG_SNACKS[idx] };
}

// 落账（纯）：写轮转位置与当日戳。item 由调用方决定要不要进玩家背包——
// 通道只负责苏唐自己的账，银两/时间一概不碰。
export function recordBusySnack(companionState, { day, index }) {
  return {
    ...companionState,
    suTang: { ...companionState.suTang, snackRotation: index, busySnackDay: day },
  };
}

// 并行通道总闸：在队（解锁且随行出战/陪同）且今日未出。
export function busySnackEligible(companionState, day) {
  return isSuTangAvailable(companionState) && !busySnackBlocked(companionState, day);
}

// ── 苏唐酿酒（0–100）────────────────────────────────────────────────────
// 酒窖每次跨日出酒自动提升；不在家时她自动看坛起酒防错期（tend 闸）。
export const SU_TANG_BREWING_CAP = 100;
export const SU_TANG_BREWING_PER_SETTLEMENT = 2;

export function brewingSkillOf(companionState) {
  const v = companionState?.suTang?.brewing;
  return Number.isFinite(v) ? Math.max(0, Math.min(SU_TANG_BREWING_CAP, v)) : 0;
}

export function advanceBrewing(companionState, amount = SU_TANG_BREWING_PER_SETTLEMENT) {
  if (!companionState?.suTang?.unlocked) return companionState;
  const cur = brewingSkillOf(companionState);
  const next = Math.min(SU_TANG_BREWING_CAP, cur + Math.max(0, amount));
  if (next === cur) return companionState;
  return { ...companionState, suTang: { ...companionState.suTang, brewing: next } };
}

// 防错期闸：她在队或留守分号即自动看坛。返回 true 表示跨日起酒不会错期。
export function suTangTendsCellar(companionState) {
  return !!companionState?.suTang?.unlocked;
}

// ── 苏唐全包 ────────────────────────────────────────────────────────────
// 好感 ≥ 40 解锁：看库存代劳备餐或指挥师兄练外功。
export const SU_TANG_FULL_SERVICE_FAVOR = 40;

export function suTangFullServiceUnlocked(companionState, favor) {
  if (!companionState?.suTang?.unlocked) return false;
  return Number.isFinite(favor) && favor >= SU_TANG_FULL_SERVICE_FAVOR;
}

// ── 「苏唐批」心情 ──────────────────────────────────────────────────────
// 心情六态，账落 companionState.suTang.mood；AI 只补写批语文字，写不进来心情照落。
export const SU_TANG_MOODS = Object.freeze(["开心", "得意", "心动", "悠闲", "吃醋", "委屈"]);

export function applySuTangMood(companionState, mood) {
  if (!companionState?.suTang?.unlocked) return companionState;
  if (!SU_TANG_MOODS.includes(mood)) return companionState;
  if (companionState.suTang.mood === mood) return companionState;
  return { ...companionState, suTang: { ...companionState.suTang, mood } };
}

export function suTangMoodOf(companionState) {
  const mood = companionState?.suTang?.mood;
  return SU_TANG_MOODS.includes(mood) ? mood : "开心";
}
