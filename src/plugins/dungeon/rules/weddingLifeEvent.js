// FEAST-2 喜事成亲 · 世界规则（真实触发+真实落账链，零 AI）。
// 三件事一条链：
//   ①开张：按 feastCadence 的节奏确定性扫各据点真实驻场表（RESIDENT_NPCS），配对成功才开，
//     取不到就不出；同据点同日不重复，世事盛事同时只办一场，全部盛事在办 ≤3 场（设计稿 §6.3 上限）。
//   ②推钟：仪程钟跟游戏时辰真实流逝，超时未办仪程由引擎按草草收场扣礼数。
//   ③复命不在此处——仪程/随礼/敬酒全部由玩家主动行动触发（useBuildingHandlers
//     → narrateWeddingBeat → probe/settle），世界规则绝不代劳（二轮审查裁定）。
// 走现有世界规则注册点（useWorldRulesRunner），写账只经 changes 函数式 reducer。

import { RESIDENT_NPCS, getResidentNpcs } from "../../../domain/data/npc/residentNpcs.js";
import { slainNames } from "../../../domain/rules/combat/lethal.js";
import { isCompanionUnlockedByName } from "../../../domain/rules/companion/companion.js";
import {
  buildWeddingConfig, pairWeddingCouple, castWeddingGuests,
} from "./weddingFeast.js";
import { startCeremony, advanceCeremonyClock } from "./ceremony.js";
import { projectedRunningFeasts, districtHasRecentCeremony, marriedNamesOf } from "./feastCap.js";
import { canOpenWorldFeast, worldFeastDistrictOrder, worldFeastSlotFree } from "./feastCadence.js";

// 开张频率与时辰见 feastCadence.js（旧的按据点取模口径几乎天天开满，已废）。
export const WEDDING_GLOBAL_CAP = 3;

const hashOf = (s) => {
  let h = 2166136261;
  for (const ch of String(s)) { h ^= ch.codePointAt(0); h = Math.imul(h, 16777619); }
  return h >>> 0;
};

const weddingsOf = (varTree) => {
  const all = varTree?.世界?.盛事 || {};
  return Object.entries(all).filter(([id, c]) => id.startsWith("wedding_") && c?.status === "running");
};

// 全局并发口径（Review 0003，设计稿 §6.3 同期限 3 场）：cap 含成亲+六变体全部在办盛事，
// 不是只数婚礼——变体满 3 场时成亲也不得再开第 4 场。
// Review 0001：占用按本 tick 流逝投影（feastCap）——将散未散的空壳不占额。

const hourOf = (state) => Math.floor(Number(state?.time) || 0);
const dayOf = (state) => Math.floor(hourOf(state) / 24);

// Review 0001：地宫插件整体禁用（VITE_QUCUO_DISABLE_DUNGEON=1）时成亲盛事一并停摆——
// 注册点（useWorldRulesRunner）按此开关决定是否挂规则；纯函数便于行为级锁定。
export function weddingRuleEnabled(env) {
  return String(env?.VITE_QUCUO_DISABLE_DUNGEON ?? "") !== "1";
}

export const weddingLifeEventRule = {
  id: "feast.wedding-life-event",
  deps: (state) => [hourOf(state), state?.room?.name || ""],
  run(state, { firstRun, previousDeps } = {}) {
    if (firstRun) return null; // 首跑只锚游标：旧时光不补钟、不补帖
    const hour = hourOf(state);
    const prevHour = Math.floor(Number(previousDeps?.[0]) || hour);
    const elapsed = Math.max(0, hour - prevHour);
    const day = dayOf(state);

    const running = weddingsOf(state.varTree);
    const mutations = []; // { id, fn } 对实例的纯函数链

    // ①开张
    // 在场可用滤（Review 0002）：死亡（slainNames）、goneFlags 触发、已入队同伴
    // （苏唐被招走就不会出现在自己村的喜宴上——入队即不在场，不按静态表出席）。
    const slain = slainNames(state.varTree);
    const married = marriedNamesOf(state.varTree);
    const flags = state.flags || [];
    const available = (npc) => npc?.name
      && !slain.has(npc.name)
      && !(npc.goneFlags || []).some((f) => flags.includes(f))
      && !isCompanionUnlockedByName(state.companionState, npc.name);
    let spawnCount = 0;
    const totalRunning = projectedRunningFeasts(state.varTree, elapsed);
    if (totalRunning + spawnCount < WEDDING_GLOBAL_CAP && canOpenWorldFeast(state.varTree, hour, "wedding")) {
      // 节奏见 feastCadence.js：开局头几日不开、全图约三日一场、同时只办一场、只在白天开席；
      // 当日据点按日种子洗牌，挑第一个配得成对、请得到宾客的据点开一场。
      for (const district of worldFeastDistrictOrder(Object.keys(RESIDENT_NPCS), day)) {
        const residents = (getResidentNpcs(district) || []).filter(available);
        if (!residents.length) continue;
        const id = `wedding_${district}_${day}`;
        if ((state.varTree?.世界?.盛事 || {})[id]) continue; // 同日同场不重复（含已散席）
        if (districtHasRecentCeremony(state.varTree, district, day)) continue;
        if (weddingsOf(state.varTree).some(([, c]) => c?.cast?.district === district)) continue;
        const couple = pairWeddingCouple(residents.filter((n) => !married.has(n.name)), `${district}|${day}`);
        if (!couple) continue; // 取不到合格新人就不出
        const guests = castWeddingGuests(residents, [couple.a.name, couple.b.name], `${district}|${day}`);
        if (!guests.length) continue; // 无宾客不出空席
        const config = buildWeddingConfig({ id, district });
        const dishSeqMark = state.varTree?.世界?.灶艺?.dishSeq || 0;
        mutations.push({
          id,
          spawn: true,
          target: {
            ...startCeremony(config, `${id}|seed`, { startHour: hour, present: ["participant"] }),
            cast: {
              couple: [couple.a.name, couple.b.name],
              source: couple.source,
              guests,
              district,
              day,
              dishSeqMark,
            },
          },
        });
        spawnCount += 1;
        break;
      }
    }

    // ②推钟：仪程钟随游戏时辰真实流逝，超时未办仪程由引擎按草草收场扣礼数。
    // （仪程复命全部是玩家主动行动——世界规则绝不代劳，见 features probe/settle 与 weddingBeat。）
    for (const [id, cur] of running) {
      if (elapsed <= 0) break;
      const config = buildWeddingConfig({ id, district: cur.cast?.district || "" });
      const next = advanceCeremonyClock(config, cur, elapsed);
      if (next !== cur) mutations.push({ id, target: next, spawn: false });
    }

    if (!mutations.length) return null;

    const result = {
      changes: {
        varTree: (prev) => {
          let out = prev;
          for (const m of mutations) {
            const world = out?.世界 || {};
            const existing = world.盛事?.[m.id];
            // 新开张：已存在则跳过（幂等）；推进/复命：直接写目标态
            // （run 与 apply 同 tick 串行，不存在竞态；重复 apply 同结果幂等）。
            if (m.spawn && existing) continue;
            // 同一 tick 里别的规则已先开了一场世事盛事：这一场让掉，不并开
            if (m.spawn && !worldFeastSlotFree(out, day)) continue;
            out = { ...out, 世界: { ...world, 盛事: { ...(world.盛事 || {}), [m.id]: m.target } } };
          }
          return out;
        },
      },
    };
    return result;
  },
};
