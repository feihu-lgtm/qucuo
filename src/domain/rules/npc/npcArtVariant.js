// 立绘变体选择：NPC_ART_VARIANTS 登记过的 NPC 按游戏状态挑一张替换立绘，
// 挑不中返回 null，调用方回落 NPC_ART 默认主立绘。纯函数，不读 store。
//
// 变体键分三层，优先级从高到低：
//   ① 显式指定：varTree 角色.立绘 或 ctx.override（剧情/调试可直接点名任一变体，
//     军装/盛唐/娘娘装/西洋宫装/水着这类换装格目前只走这条通道）
//   ② 情境：生辰/子夜/清晨/出战/穷富/好感 驱动的情绪装
//   ③ 节气：默认层，按游戏日数推近似节气（与 diegeticState 同一算法）
import { NPC_ART_VARIANTS } from "../../data/art/artManifest.js";
import { SOLAR_TERMS } from "../clapboard/diegeticState.js";
import { activeCompanion } from "../companion/companion.js";

// 元朵朵生辰：游戏年第 76 天（谷雨首日，茶娘装那一格对应的节气开头）。
// 游戏年 = 24 节气 × 15 天 = 360 天，dayOfYear = (游戏日-1) % 360 + 1。
export const DUODUO_BIRTHDAY_DOY = 76;

// 她过亲密门槛（intimacy.threshold=40）后，夜里与清晨才换亲昵装。
const INTIMATE_AFFECTION = 40;
// 「夸聪明」白天心情装的好感线：被夸上天是她最飘的状态。
const PRAISED_AFFECTION = 80;

export function solarTermOfDay(day) {
  const d = Math.max(1, Math.floor(Number(day) || 1));
  return SOLAR_TERMS[Math.floor((d - 1) / 15) % 24];
}

// 从 state 收齐挑变体要用的字段（UI 调用方只管传 getState()）。
export function npcArtVariantContext(name, state = {}) {
  const time = Number.isFinite(Number(state?.time)) ? Number(state.time) : 0;
  const day = Math.floor(time / 24) + 1;
  return {
    hour: ((Math.floor(time) % 24) + 24) % 24,
    dayOfYear: ((day - 1) % 360) + 1,
    term: solarTermOfDay(day),
    affection: Number(state?.varTree?.角色?.[name]?.好感度) || 0,
    money: Number(state?.char?.money) || 0,
    isActiveCompanion: activeCompanion(state?.companionState)?.label === name,
    override: state?.varTree?.角色?.[name]?.立绘 || null,
  };
}

// 挑变体键；name 没登记变体表或没有命中条件时返回 null。
export function npcArtVariantKey(name, ctx = {}) {
  const table = NPC_ART_VARIANTS[name];
  if (!table) return null;
  const has = (k) => Object.hasOwn(table, k);

  if (ctx.override && has(ctx.override)) return ctx.override;
  if (name === "元朵朵" && ctx.dayOfYear === DUODUO_BIRTHDAY_DOY) return "生辰";
  const aff = Number(ctx.affection) || 0;
  const hour = Number(ctx.hour) || 0;
  if (aff >= INTIMATE_AFFECTION && (hour >= 23 || hour < 5) && has("深夜温柔")) return "深夜温柔";
  if (aff >= INTIMATE_AFFECTION && hour >= 5 && hour < 11 && has("男友衣")) return "男友衣";
  if (ctx.isActiveCompanion && has("游侠")) return "游侠";
  const money = Number(ctx.money);
  if (Number.isFinite(money) && money < 5 && has("一贫如洗")) return "一贫如洗";
  if (Number.isFinite(money) && money >= 100 && has("第一桶金")) return "第一桶金";
  if (aff >= PRAISED_AFFECTION && has("夸聪明")) return "夸聪明";
  if (ctx.term && has(ctx.term)) return ctx.term;
  return null;
}
