// ── 当日开盘衣章（2026-12-07 bug2 定版口径）──
// 逐日换装的可靠落点：跨日提交那一刻把「当日开盘心情 + 当日选定衣」一次性签进
// varTree.角色[name].开盘衣 = { day, key, prevKey, mood }，此后显示层只读章不重算——
// 心账 16 条截断、当日后续心情变化、读档往返都动不了当日已定衣。
// 签章依据与显示层无章回退共用同一式（dawnMoodOf + dawnOutfitKeyOf），回退与补章恒一致。
//
// 为什么签在提交段而不是显示层：本仓唯一写入边界是 commitRound（AGENTS 硬规则 3），
// 纯函数化返回 { changes } 统一经 applyPostResult 落盘，回滚连章一起复原，无幽灵章。
// 只给 NPC_ART_VARIANTS 登记过且已在 varTree.角色 有档的名字签章——未谋面的登记名
// 不建角色档（fixateNpcs/_knownChars 按 varTree.角色 键认「系统认识的人」）。
import { NPC_ART_VARIANTS } from "../../../domain/data/art/artManifest.js";
import { dailyOutfitCandidates, dawnMoodOf, dawnOutfitKeyOf, solarTermOfDay, yesterdayOutfitOf } from "../../../domain/rules/npc/npcArtVariant.js";

// 纯函数：给定提交后的 state，产出需要签/补的章。
// 返回 { stamps: [{name, day, key, prevKey, mood}] }；无变动返回 null（applyPostResult 空转）。
export function planDawnOutfitStamps({ state = {} } = {}) {
  const time = Number(state?.time);
  if (!Number.isFinite(time)) return null;
  const day = Math.floor(time / 24) + 1;
  const dayStart = (day - 1) * 24;
  const dayOfYear = ((day - 1) % 360) + 1;
  const term = solarTermOfDay(day);
  const chars = state?.varTree?.角色 || {};
  const stamps = [];
  for (const name of Object.keys(NPC_ART_VARIANTS)) {
    const attrs = chars?.[name];
    if (!attrs || typeof attrs !== "object") continue; // 未谋面/无档不签
    const prev = attrs?.开盘衣;
    if (prev && Number(prev.day) === day) continue; // 当日已章（含同日多笔提交）
    // 签章时机即开盘（跨日本身由时间推进触发；补章发生在旧档/GM 跳时后的首笔提交），
    // 此刻「开盘前最新心账」就是开盘心情——当日新账尚未落笔，不可能已被截断挤掉。
    const mood = dawnMoodOf(attrs, dayStart);
    const candidates = dailyOutfitCandidates(NPC_ART_VARIANTS[name], term);
    // 「昨日实穿」走共享解析器（与显示回退同一式，2026-12-07 复现修）：章后未盖章的
    // 中间日（本地练功/安睡/调时跳过的天）逐日顺推——结算落章前显示推到哪件，落章
    // 就是哪件，不再拿旧章 key 直接当锚导致同日翻回昨日款。
    const prevOutfit = yesterdayOutfitOf(name, NPC_ART_VARIANTS[name], {
      stampDay: prev?.day, stampKey: prev?.key, curDay: day, mood,
    });
    const key = dawnOutfitKeyOf(name, candidates, { dayOfYear, mood, prevOutfit });
    stamps.push({ name, day, key, prevKey: prevOutfit ?? null, mood });
  }
  return stamps.length ? { stamps } : null;
}

// postCommit 形状：commitRound 在时间推进之后调用（新的一天已是当前日）。
export function stampDawnOutfits({ state }) {
  const plan = planDawnOutfitStamps({ state });
  if (!plan) return null;
  return {
    changes: {
      varTree: (prev) => {
        const 角色 = { ...(prev?.角色 || {}) };
        for (const s of plan.stamps) {
          角色[s.name] = { ...(角色[s.name] || {}), 开盘衣: { day: s.day, key: s.key, prevKey: s.prevKey, mood: s.mood } };
        }
        return { ...prev, 角色 };
      },
    },
  };
}
