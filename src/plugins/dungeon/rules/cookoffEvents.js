// FEAST-6 PR-C 三城厨艺大赛 · 世界规则（只开张/推钟，零 AI）。
// 与婚礼/变体同口径：①开张——固定赛历日（30 日轮、三城错峰）确定性开，
//   评委≥1 且对手≥2 才开，取不到不出；同届 id 幂等。②推钟——仪程钟跟游戏时辰
//   真实流逝，超时未呈菜由引擎草草收场扣礼数。③报名/呈菜/揭榜全部玩家主动
//   行动（useBuildingHandlers → narrateCookoffBeat → probe/settle），世界规则绝不代劳。

import { getResidentNpcs } from "../../../domain/data/npc/residentNpcs.js";
import { slainNames } from "../../../domain/rules/combat/lethal.js";
import { isCompanionUnlockedByName } from "../../../domain/rules/companion/companion.js";
import { startCeremony, advanceCeremonyClock } from "./ceremony.js";
import { CHEF_ROSTER } from "../../../domain/rules/kitchen/chefRoster.js";
import {
  COOKOFF_CITY_KEYS, COOKOFF_CITIES, cookoffIdOf, isCookoffDay,
  buildCookoffConfig, contestJudges, contestOpponents,
} from "./cookoffContest.js";

const hourOf = (state) => Math.floor(Number(state?.time) || 0);
const dayOf = (state) => Math.floor(hourOf(state) / 24);

const cookoffsOf = (varTree) => {
  const all = varTree?.世界?.盛事 || {};
  return Object.entries(all).filter(([id, c]) => id.startsWith("cookoff_") && c?.status === "running");
};

export const cookoffRule = {
  id: "feast.cookoff-event",
  deps: (state) => [hourOf(state)],
  run(state, { firstRun, previousDeps } = {}) {
    if (firstRun) return null; // 首跑只锚游标：旧时光不补钟不开赛
    const hour = hourOf(state);
    const prevHour = Math.floor(Number(previousDeps?.[0]) || hour);
    const elapsed = Math.max(0, hour - prevHour);
    const day = dayOf(state);

    const running = cookoffsOf(state.varTree);
    const mutations = [];

    // ①开张：赛历日到点且本城无在办赛事。评委/对手取真实在世 NPC
    // （死亡/离场旗/已入队同伴剔除——ceremonyNpcAvailable 同口径）。
    const slain = slainNames(state.varTree);
    const flags = state.flags || [];
    const alive = (name) => name
      && !slain.has(name)
      && !isCompanionUnlockedByName(state.companionState, name);
    const residentAlive = (npc) => alive(npc?.name) && !(npc?.goneFlags || []).some((f) => flags.includes(f));

    for (const cityKey of COOKOFF_CITY_KEYS) {
      if (!isCookoffDay(cityKey, day)) continue;
      const id = cookoffIdOf(cityKey, day);
      if ((state.varTree?.世界?.盛事 || {})[id]) continue; // 同届幂等（含已散场）
      if (running.some(([, c]) => c?.cast?.cityKey === cityKey)) continue;
      const district = COOKOFF_CITIES[cityKey].district;
      const residents = (getResidentNpcs(district) || []).filter(residentAlive);
      // 厨侠谱成员无 goneFlags 静态表，按名滤死亡/入队
      const roster = CHEF_ROSTER.filter((c) => alive(c.name));
      const judges = contestJudges(cityKey, { residents, roster });
      const opponents = contestOpponents(cityKey, { residents, roster, judgeNames: judges.map((j) => j.name) });
      if (!judges.length || opponents.length < 2) continue; // 取不到不出
      const config = buildCookoffConfig(cityKey, { id });
      const dishSeqMark = state.varTree?.世界?.灶艺?.dishSeq || 0;
      mutations.push({
        id,
        spawn: true,
        target: {
          ...startCeremony(config, `${id}|seed`, { startHour: hour, present: ["participant"] }),
          cast: {
            kind: "cookoff", cityKey, district,
            judges: judges.map((j) => j.name),
            opponents: opponents.map((o) => o.name),
            dishSeqMark,
          },
        },
      });
    }

    // ②推钟：在办赛事按真实流逝推进仪程钟
    for (const [id] of running) {
      mutations.push({ id, tick: true, elapsed });
    }

    if (!mutations.length) return null;
    return {
      // 必须包 changes——applyResult/writeResult 只应用 result.changes 下的键，
      // 裸 varTree 会被静默丢弃（Review 0001：赛历日开不了赛的生产级 bug）。
      changes: {
        varTree: (prev) => {
        const world = prev?.世界 || {};
        let feasts = { ...(world.盛事 || {}) };
        for (const m of mutations) {
          if (m.spawn) {
            feasts[m.id] = m.target;
          } else if (m.tick) {
            const cur = feasts[m.id];
            if (!cur || cur.status !== "running") continue;
            const cityKey = cur.cast?.cityKey;
            if (!cityKey) continue;
            const config = buildCookoffConfig(cityKey, { id: m.id });
            feasts[m.id] = advanceCeremonyClock(config, cur, m.elapsed);
          }
        }
        return { ...(prev || {}), 世界: { ...world, 盛事: feasts } };
        },
      },
    };
  },
};


// 赛事榜账读口（features 层复用）：玩家各场成绩 entries 存实例 cookoff 键下。
export const cookoffBoardOf = (inst) => inst?.cookoff || { entries: [], prize: {} };
