// FEAST-5a 白事世界规则：只开张推钟，仪程全玩家主动（与红事同链）。
// 触发源严格=生死簿已有真实死亡（横死/寿终）——本规则绝不制造死亡；
// 葬俗按 14 家数据包，乘 cap 与红事同口径（FEAST_GLOBAL_CAP 含全部盛事）。
import { getResidentNpcs } from "../../../domain/data/npc/residentNpcs.js";
import { buildFuneralConfig, castFuneral, burialCustomOf, FUNERAL_KIND } from "./funeralVariants.js";
import { startCeremony, advanceCeremonyClock } from "./ceremony.js";
import { projectedRunningFeasts, districtHasRecentCeremony } from "./feastCap.js";
import { FEAST_GLOBAL_CAP } from "./feastVariantLifeEvent.js";
import { RESIDENT_NPCS } from "../../../domain/data/npc/residentNpcs.js";
import { isOutlawName } from "../../../domain/data/livingWorld/outlawGroups.js";

// 名册里的禽畜（村口大公鸡与各地常驻兽类）；名册外的兽类靠生死簿上的 beast 标记（settleDuel 入簿时写）
const RESIDENT_BEASTS = new Set(Object.values(RESIDENT_NPCS || {}).flatMap((list) => (list || []).filter((n) => n?.beast).map((n) => n.name)));

const hourOf = (state) => Math.floor(Number(state?.time) || 0);
const dayOf = (state) => Math.floor(hourOf(state) / 24);

// 真实死亡=生死簿在册且未归来（fakeDead 假死也办丧——江湖以为真死，但 returnedAt 已归不办）。
export function deathsNeedingFuneral(varTree) {
  const book = varTree?.世界?.生死 || {};
  const out = [];
  for (const [name, e] of Object.entries(book)) {
    if (!e || e.returnedAt) continue;
    // 恶徒伏诛不办丧；禽畜横死也不办（村口大公鸡被打死，村里不会给它设灵堂）
    if (e.villain || e.beast || isOutlawName(name) || RESIDENT_BEASTS.has(name)) continue;
    if (!["dead", "dying"].includes(e.status) && !e.fakeDead) continue;
    out.push({ name, deathTurn: e.turn ?? 0, place: e.place || "", fakeDead: !!e.fakeDead });
  }
  return out;
}

// 死者归属据点：名册驻地溯源，取不到用死亡地。
export function districtOfDeceased(name, place) {
  for (const [district, list] of Object.entries(RESIDENT_NPCS || {})) {
    if ((list || []).some((n) => n?.name === name)) return district;
  }
  return place || null;
}

export const funeralLifeEventRule = {
  id: "feast.funeral-life-event",
  deps: (state) => [hourOf(state), Object.keys(state?.varTree?.世界?.生死 || {}).length],
  run(state, { firstRun, previousDeps } = {}) {
    if (firstRun) return null;
    const hour = hourOf(state);
    const prevHour = Math.floor(Number(previousDeps?.[0]) || hour);
    const elapsed = Math.max(0, hour - prevHour);
    const day = dayOf(state);
    const mutations = [];

    // ── ②推钟先行：本 tick 红事/婚礼规则已推过钟，本规则只补 funeral 自钟——
    // cap 按推钟后状态 elapsed=0 计，绝不用 elapsed 二次投影（Review 0001 双投影开第四场错账）。
    const clockMuts = [];
    if (elapsed > 0) {
      for (const [id, cur] of Object.entries(state.varTree?.世界?.盛事 || {})) {
        if (cur?.status !== "running" || cur?.cast?.kind !== FUNERAL_KIND) continue;
        const config = buildFuneralConfig({ id, district: cur.cast?.district || "" });
        const next = advanceCeremonyClock(config, cur, elapsed);
        if (next !== cur) clockMuts.push({ id, target: next });
      }
    }
    let projectedTree = state.varTree;
    for (const m of clockMuts) {
      const world = projectedTree?.世界 || {};
      projectedTree = { ...projectedTree, 世界: { ...world, 盛事: { ...(world.盛事 || {}), [m.id]: m.target } } };
    }

    // ── ①开张：生死簿真实死亡 → 办丧（id 幂等只办一次，cap 与红事同口径）──
    const projectedBase = projectedRunningFeasts(projectedTree, 0);
    let spawnCount = 0;
    const spawnedDistricts = new Set();
    const roomLeft = () => projectedBase + spawnCount < FEAST_GLOBAL_CAP;
    for (const death of deathsNeedingFuneral(state.varTree)) {
      if (!roomLeft()) break;
      const id = `funeral_${death.name}`;
      if ((projectedTree?.世界?.盛事 || {})[id]) continue;
      const district = districtOfDeceased(death.name, death.place);
      if (!district || !RESIDENT_NPCS[district]) continue; // 无归属据点不出
      if (spawnedDistricts.has(district) || districtHasRecentCeremony(projectedTree, district, day)) continue;
      const cast = castFuneral({ residents: getResidentNpcs(district) || [], seedStr: `${id}|${day}`, deceasedName: death.name, state });
      if (!cast) continue; // 取不到家属宾客不出
      const config = buildFuneralConfig({ id, district });
      mutations.push({
        id, spawn: true,
        target: {
          ...startCeremony(config, `${id}|seed`, { startHour: hour, present: ["participant"] }),
          cast: {
            kind: FUNERAL_KIND, district, deceased: death.name, mourner: cast.mourner, guests: cast.guests,
            fakeDead: death.fakeDead, burial: burialCustomOf(district).rite, deathDay: day,
            violent: !!(state.varTree?.世界?.生死?.[death.name]?.violent),
            killer: state.varTree?.世界?.生死?.[death.name]?.killer || "",
          },
        },
      });
      spawnedDistricts.add(district);
      spawnCount += 1;
    }

    // 推钟 mutations 已在开张口径前算好（见上），此处合入。
    for (const m of clockMuts) mutations.push({ ...m, spawn: false });

    if (!mutations.length) return null;
    return {
      changes: {
        varTree: (prev) => {
          let out = prev;
          for (const m of mutations) {
            const world = out?.世界 || {};
            const existing = world.盛事?.[m.id];
            if (m.spawn && existing) continue;
            out = { ...out, 世界: { ...world, 盛事: { ...(world.盛事 || {}), [m.id]: m.target } } };
          }
          return out;
        },
      },
    };
  },
};
