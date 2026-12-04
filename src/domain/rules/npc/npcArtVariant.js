// 立绘变体选择：NPC_ART_VARIANTS 登记过的 NPC 按游戏状态挑一张替换立绘，
// 挑不中返回 null，调用方回落 NPC_ART 默认主立绘。纯函数，不读 store。
//
// 变体键分三层，优先级从高到低：
//   ① 显式指定：varTree 角色.立绘 或 ctx.override（剧情/事件/调试可直接点名
//     任一变体；军装/盛唐/娘娘装/西洋宫装/水着/夸聪明/一贫如洗/第一桶金
//     这 8 格只走这条通道——不设常驻数值自动判断，免得游戏中后期好感或
//     银两常驻达标后永久压死 24 节气日常换装）
//   ② 情境：生辰/子夜/清晨/出战位 驱动的限时装
//   ③ 节气：默认层，按游戏日数推近似节气（与 diegeticState 同一算法）
import { NPC_ART_VARIANTS } from "../../data/art/artManifest.js";
import { SOLAR_TERMS } from "../clapboard/diegeticState.js";
import { activeCompanion, companionMeta } from "../companion/companion.js";
import { COMPANION_SLOTS } from "../companion/companionSlots.js";

// 元朵朵生辰：游戏年第 76 天（谷雨首日，茶娘装那一格对应的节气开头）。
// 游戏年 = 24 节气 × 15 天 = 360 天，dayOfYear = (游戏日-1) % 360 + 1。
export const DUODUO_BIRTHDAY_DOY = 76;

// 她过亲密门槛（intimacy.threshold=40）后，夜里与清晨才换亲昵装。
const INTIMATE_AFFECTION = 40;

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
    isActiveCompanion: activeCompanion(state?.companionState)?.label === name,
    override: state?.varTree?.角色?.[name]?.立绘 || null,
  };
}

// 化形同伴真名解析（不新造字段）：传入名命中槽位任一别名（兽名/人名/别名表）时，
// 按 companionState 真实形态（companionMeta 同口径：form/transformed）取当前形态名——
// 人形得 humanName、兽形得 beastName；非化形槽位或查无此名原样返回。
export function resolveFormArtName(name, companionState) {
  if (!name) return name;
  const slot = COMPANION_SLOTS.find((s) => s.humanForm
    && (s.label === name || s.beastName === name || s.humanName === name || (s.aliases || []).includes(name)));
  if (!slot) return name;
  // 未入队的化形槽位保持传名不变（野生雪豹不是白栖雪）——companionMeta 缺省 form 朝人形，
  // 那是已入队槽位的口径；美术解析必须先看 unlocked。
  if (!companionState?.[slot.key]?.unlocked) return name;
  const meta = companionMeta(companionState, slot.key);
  return meta.displayName || name;
}

// 挑变体键；name 没登记变体表或没有命中条件时返回 null。
export function npcArtVariantKey(name, ctx = {}) {
  const table = NPC_ART_VARIANTS[name];
  if (!table) return null;
  const has = (k) => Object.hasOwn(table, k);

  if (ctx.override && has(ctx.override)) return ctx.override;
  // v0.24.20 立绘档位「更清凉」(artTier="v3")：登记了 V3 蒙眼池的 NPC 按游戏日轮换池内姿态，
  // 压过情境/节气层（玩家显式推到最清凉档），唯显式 override 仍在最上。
  if (ctx.artTier === "v3" && has("v3蒙眼1")) {
    const rot = ((Math.max(1, Math.floor(Number(ctx.dayOfYear) || 1)) - 1) % 9) + 1;
    const key = `v3蒙眼${rot}`;
    if (has(key)) return key;
  }
  if (name === "元朵朵" && ctx.dayOfYear === DUODUO_BIRTHDAY_DOY) return "生辰";
  const aff = Number(ctx.affection) || 0;
  const hour = Number(ctx.hour) || 0;
  if (aff >= INTIMATE_AFFECTION && (hour >= 23 || hour < 5) && has("深夜温柔")) return "深夜温柔";
  if (aff >= INTIMATE_AFFECTION && hour >= 5 && hour < 11 && has("男友衣")) return "男友衣";
  if (ctx.isActiveCompanion && has("游侠")) return "游侠";
  if (ctx.term && has(ctx.term)) return ctx.term;
  return null;
}
