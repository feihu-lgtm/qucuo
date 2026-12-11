// FEAST-2 PR-B 红事变体世界规则（与成亲同链：世界规则只开张推钟，仪程/压轴全玩家主动行动）。
// 触发源全部真实账本确定性溯源（设计稿 §6.3）：
//   寿宴/开业/比武招亲——按 feastCadence 的节奏（约三日一场、同时一场、白天开席）扫真实驻场表，选不到角不出；
//   满月酒——真实婚账溯源：成亲盛事 ended 满 30 游戏日，新人夫妇办满月酒；
//   拜师宴/出师宴——玩家营生梯真实晋升（rank≥2 拜师席、rank≥4 出师席），
//     师傅从人情账/营生认可溯源，取不到就不出。
// 压轴冲突开张时一次定选（feastClimax 三源账），取不到不出压轴。

import { RESIDENT_NPCS, getResidentNpcs } from "../../../domain/data/npc/residentNpcs.js";
import { slainNames } from "../../../domain/rules/combat/lethal.js";
import { isCompanionUnlockedByName } from "../../../domain/rules/companion/companion.js";
import { readLivelihood, livelihoodRank, promoteLivelihood } from "../../../domain/rules/life/livelihood.js";
import { readRenownLedger } from "../../../domain/rules/life/renown.js";
import { readCulinaryArts } from "../../../domain/rules/kitchen/culinaryArts.js";
import { readFavorLedger, PLAYER_ID } from "../../../domain/rules/life/favorLedger.js";
import { MASTER_CHEFS } from "../../../domain/rules/kitchen/culinaryArts.js";
import { buildVariantConfig, castVariant, VARIANT_KINDS, VARIANT_LABELS } from "./feastVariants.js";
import { pickClimax } from "./feastClimax.js";
import { startCeremony, advanceCeremonyClock } from "./ceremony.js";
import { projectedRunningFeasts, districtHasRecentCeremony, marriedNamesOf, protagonistHostedVariantRecently } from "./feastCap.js";
import { canOpenWorldFeast, isFeastOpeningHour, WORLD_VARIANT_KINDS, worldFeastDistrictOrder, worldFeastSlotFree } from "./feastCadence.js";

export const FEAST_GLOBAL_CAP = 3;   // 设计稿 §6.3：全图同期限 3 场（含成亲）

const hashOf = (s) => {
  let h = 2166136261;
  for (const ch of String(s)) { h ^= ch.codePointAt(0); h = Math.imul(h, 16777619); }
  return h >>> 0;
};

const feastsOf = (varTree) => {
  const all = varTree?.世界?.盛事 || {};
  return Object.entries(all).filter(([, c]) => c?.status === "running");
};

const hourOf = (state) => Math.floor(Number(state?.time) || 0);
const dayOf = (state) => Math.floor(hourOf(state) / 24);

// 在场可用滤移至独立叶模块 ceremonyNpcAvailable.js（破 import 循环），此处再导出保持兼容。
export { ceremonyNpcAvailable } from "./ceremonyNpcAvailable.js";
import { ceremonyNpcAvailable } from "./ceremonyNpcAvailable.js";

// 满月酒溯源：扫已散席（ended）的成亲盛事，婚日+30 满月。
export const MANYUE_DELAY_DAYS = 30;
export function manyueCandidates(varTree, day) {
  const out = [];
  for (const [id, c] of Object.entries(varTree?.世界?.盛事 || {})) {
    if (!id.startsWith("wedding_") || c?.status !== "ended") continue;
    const wedDay = Number(id.split("_").pop());
    if (!Number.isFinite(wedDay)) continue;
    if (wedDay + MANYUE_DELAY_DAYS > day) continue;
    if (!Array.isArray(c?.cast?.couple) || c.cast.couple.length !== 2) continue;
    out.push({ weddingId: id, district: c.cast.district, couple: c.cast.couple, wedDay });
  }
  return out;
}

// 有效营生阶：从账面 stage 起逐级 promoteLivelihood 试折（幂等纯读，不写账）。
// 每级用同一份事实（厨中十一艺+厨名）——promote 内部按 rank 只消费该级阈值。
export function effectiveLivelihoodRank(varTree) {
  const facts = { arts: readCulinaryArts(varTree), renown: readRenownLedger(varTree)["厨名"] || 0 };
  let ledger = readLivelihood(varTree);
  for (let i = 0; i < 5; i++) {
    const next = promoteLivelihood(ledger, facts);
    if (next === ledger) break;
    ledger = next;
  }
  return livelihoodRank(ledger);
}

// 拜师/出师师傅溯源：人情账里与玩家有来往的实名师傅优先（人情真账），
// 其次营生 masterApproval 下按种子在实名师傅里定选。取不到 null。
export function masterForFeast(varTree, seedStr) {
  const real = MASTER_CHEFS.filter((m) => m.master);
  const ledger = readFavorLedger(varTree);
  const involved = real.filter((m) => ledger.some((e) =>
    (e.from === m.master && e.to === PLAYER_ID) || (e.to === m.master && e.from === PLAYER_ID)));
  const pool = involved.length ? involved : (varTree?.世界?.人生?.营生?.masterApproval === true ? real : []);
  if (!pool.length) return null;
  return pool[hashOf(`master|${seedStr}`) % pool.length];
}

export const feastVariantLifeEventRule = {
  id: "feast.variant-life-event",
  deps: (state) => [hourOf(state), state?.room?.name || "", effectiveLivelihoodRank(state?.varTree)],
  run(state, { firstRun, previousDeps } = {}) {
    if (firstRun) return null;
    const hour = hourOf(state);
    const prevHour = Math.floor(Number(previousDeps?.[0]) || hour);
    const elapsed = Math.max(0, hour - prevHour);
    const day = dayOf(state);

    const running = feastsOf(state.varTree);
    const mutations = [];
    const available = ceremonyNpcAvailable(state);

    // ── ①开张（cap 含成亲在内全部盛事）──────────────────────────────
    // 优先序：玩家一生一次的里程碑（拜师/出师）> 婚账满月 > 日常三变体——
    // 别让日种子常客把玩家的谢师席挤出 cap（Review 轮实测日种子可连开三场挤满）。
    // 占用按本 tick 流逝投影（feastCap，Review 0001）：将散未散的空壳不占额。
    let spawnCount = 0;
    const projectedBase = projectedRunningFeasts(state.varTree, elapsed);
    // 席面只在白天摆：卯正到午前之外一概不开张（夜里只推钟），半夜不会冒出一场寿宴
    const roomLeft = () => isFeastOpeningHour(hour) && projectedBase + spawnCount < FEAST_GLOBAL_CAP;

    // C. 拜师宴/出师宴：玩家营生梯真实晋升溯源（rank 单调，id 幂等只办一次）。
    // 有效 rank 按事实折叠（Review 0002）：营生 stage 字段的写入晋升链在 LIFE-1/KITCHEN 侧，
    // 本规则不死等空字段——以 ledger 真实计数（帮厨席/出菜/均分/名厨认可/斗厨）+厨中艺+厨名
    // 逐级试升，折到玩家实达的最高阶；事实不够哪一级就停在哪一级，绝不虚报。
    const rank = effectiveLivelihoodRank(state.varTree);
    for (const [kind, needRank] of [["baishi", 2], ["chushi", 4]]) {
      if (!roomLeft()) break;
      if (rank < needRank) continue;
      const master = masterForFeast(state.varTree, `${kind}|${day}`);
      if (!master) continue;
      const id = `${kind}_${master.district}_r${needRank}`;
      if ((state.varTree?.世界?.盛事 || {})[id]) continue;
      const residents = (getResidentNpcs(master.district) || []).filter(available);
      const cast = castVariant(kind, { residents, seedStr: id, protagonistName: master.master });
      if (!cast) continue;
      const config = buildVariantConfig(kind, { id, district: master.district, hostLabel: master.master });
      const climax = pickClimax(state.varTree, { district: master.district, seedStr: id, day });
      mutations.push({
        id, spawn: true,
        target: {
          ...startCeremony(config, `${id}|seed`, { startHour: hour, present: ["participant"] }),
          cast: {
            kind, district: master.district, protagonist: master.master, guests: cast.guests,
            playerCentered: true, master: master.master,
            dishSeqMark: state.varTree?.世界?.灶艺?.dishSeq || 0,
            ...(climax ? { climax: { ...climax, resolved: false } } : {}),
          },
        },
      });
      spawnCount += 1;
    }

    // B. 满月酒：真实婚账溯源（wedDay+30 满月，同婚只办一次——id 幂等）
    if (roomLeft()) {
      for (const cand of manyueCandidates(state.varTree, day)) {
        if (!roomLeft()) break;
        const id = `manyue_${cand.district}_${cand.wedDay}`;
        if ((state.varTree?.世界?.盛事 || {})[id]) continue;
        const residents = (getResidentNpcs(cand.district) || []).filter(available);
        const cast = castVariant("manyue", { residents, seedStr: id, coupleNames: cand.couple });
        if (!cast) continue;
        const config = buildVariantConfig("manyue", { id, district: cand.district });
        const climax = pickClimax(state.varTree, { district: cand.district, seedStr: id, day });
        mutations.push({
          id, spawn: true,
          target: {
            ...startCeremony(config, `${id}|seed`, { startHour: hour, present: ["participant"] }),
            cast: {
              kind: "manyue", district: cand.district, coupleNames: cand.couple, guests: cast.guests,
              dishSeqMark: state.varTree?.世界?.灶艺?.dishSeq || 0,
              ...(climax ? { climax: { ...climax, resolved: false } } : {}),
            },
          },
        });
        spawnCount += 1;
      }
    }

    if (roomLeft() && canOpenWorldFeast(state.varTree, hour, "variant")) {
      // A. 据点日常三变体（寿宴/开业/比武招亲）：节奏见 feastCadence.js——开局头几日不开、全图约三日一场、
      // 同时只办一场、只在白天开席；当日据点按日种子洗牌，挑第一个选得到角的据点开一场。
      // 同一据点 30 天内合计最多一场婚丧嫁娶，无宾客不开空场，同人寿宴一年不重办。
      const married = marriedNamesOf(state.varTree);
      const kinds = worldFeastDistrictOrder(WORLD_VARIANT_KINDS, day);
      for (const district of worldFeastDistrictOrder(Object.keys(RESIDENT_NPCS), day)) {
        if (districtHasRecentCeremony(state.varTree, district, day)) continue;
        const residents = (getResidentNpcs(district) || []).filter(available);
        if (!residents.length) continue;
        let opened = false;
        for (const kind of kinds) {
          const id = `${kind}_${district}_${day}`;
          if ((state.varTree?.世界?.盛事 || {})[id]) continue;
          const pool = kind === "biwu" ? residents.filter((n) => !married.has(n.name)) : residents;
          const cast = castVariant(kind, { residents: pool, seedStr: `${district}|${day}` });
          if (!cast || !cast.guests?.length) continue; // 取不到角或无宾客不出空场
          const cooldown = kind === "shou" ? 360 : 30;
          if (protagonistHostedVariantRecently(state.varTree, kind, cast.protagonist, day, cooldown)) continue;
          const config = buildVariantConfig(kind, { id, district });
          const climax = pickClimax(state.varTree, { district, seedStr: id, day });
          mutations.push({
            id, spawn: true, world: true,
            target: {
              ...startCeremony(config, `${id}|seed`, { startHour: hour, present: ["participant"] }),
              cast: {
                kind, district, day, protagonist: cast.protagonist, guests: cast.guests,
                dishSeqMark: state.varTree?.世界?.灶艺?.dishSeq || 0,
                ...(climax ? { climax: { ...climax, resolved: false } } : {}),
              },
            },
          });
          spawnCount += 1;
          opened = true;
          break;
        }
        if (opened) break;
      }
    }

    // ── ②推钟：仪程钟随游戏时辰真实流逝（复命全玩家主动，规则绝不代劳）──
    for (const [id, cur] of running) {
      if (elapsed <= 0) break;
      const kind = cur?.cast?.kind;
      if (!kind || !VARIANT_KINDS.includes(kind)) continue; // 成亲由 weddingLifeEventRule 推
      const config = buildVariantConfig(kind, { id, district: cur.cast?.district || "" });
      const next = advanceCeremonyClock(config, cur, elapsed);
      if (next !== cur) mutations.push({ id, target: next, spawn: false });
    }

    if (!mutations.length) return null;

    return {
      changes: {
        varTree: (prev) => {
          let out = prev;
          for (const m of mutations) {
            const world = out?.世界 || {};
            const existing = world.盛事?.[m.id];
            if (m.spawn && existing) continue;
            // 同一 tick 里别的规则已先开了一场世事盛事：这一场让掉，不并开
            if (m.world && !worldFeastSlotFree(out, day)) continue;
            out = { ...out, 世界: { ...world, 盛事: { ...(world.盛事 || {}), [m.id]: m.target } } };
          }
          return out;
        },
      },
    };
  },
};

// 变体 label 查表再导出（features/beat 拼提示词种子用）
export { VARIANT_LABELS };
