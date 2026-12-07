// FEAST-6 PR-B lifeEventsRule（设计稿 §6.3 正名整合）——请帖分档与缺席宴事后台结算。
// 整合纪律（调度明令）：不改既有三源生成口径——成亲/红事变体/白事的选角开张推钟
// 全在 weddingLifeEventRule/feastVariantLifeEventRule/funeralLifeEventRule 原样跑；
// 本规则只做两件正名之事：
//   ①请帖六档：凡 running 盛事未发帖者，按人情账/好感/三名号确定性定档写入 cast.invitation
//     （一次性、幂等；玩家不可传档位——档位是主家事实）。
//   ②缺席后台结算：盛事散席（ended）后写事件录事实（谁办、何时、何事、发的什么帖、
//     玩家有没有到场痕迹）——只记事实，不替玩家完成任何行动、不发奖励、不改好感银两。
import { VARIANT_LABELS } from "./feastVariants.js";
import { invitationTierFor, hostOfCast, INVITE_TIER_LABELS } from "./invitations.js";

const hourOf = (state) => Math.floor(Number(state?.time) || 0);
const dayOf = (state) => Math.floor(hourOf(state) / 24);

// 盛事 digest：id:status:已发帖 拼串——deps 只在这些事实变化时重跑（写邀请/散席各触发一次后即稳态）。
function feastsDigest(varTree) {
  return Object.entries(varTree?.世界?.盛事 || {})
    .map(([id, c]) => `${id}:${c?.status || "?"}:${c?.cast?.invitation ? 1 : 0}`)
    .join("|");
}

// 到场痕迹：玩家做过仪程（doneRites——completeRite 全玩家主动）或带 entrance 的计量动作。
// meterLog 里无 entrance 的条目是仪程钟自动罚扣（advanceCeremonyClock「草草收场」），
// 玩家压根没来也会写——绝不能算到场（Review 0003）。只读事实，不虚报。
export function playerTracesOf(ceremony) {
  return !!(ceremony?.doneRites?.length || (ceremony?.meterLog || []).some((e) => e?.entrance));
}

export const FEAST_EVENT_CAP = 80; // 与共享事件录同口径（worldPulse/roadEvents EVENT_CAP=80）——小 cap 会反向挤掉别家世界史（Review 0002）

export const lifeEventsRule = {
  id: "life.life-events",
  deps: (state) => [hourOf(state), feastsDigest(state?.varTree)],
  run(state, { firstRun } = {}) {
    if (firstRun) return null; // 首跑不补历史——旧档已散的席不回溯发帖记账（v0.x 止损口径）
    const varTree = state?.varTree;
    const all = varTree?.世界?.盛事 || {};
    const day = dayOf(state);
    const hour = hourOf(state);

    const inviteWrites = [];  // { id, invitation }
    const eventFacts = [];    // 事件录条目
    const endMarkIds = [];    // 散席记账后本体落 endRecorded 的盛事 id

    for (const [id, cur] of Object.entries(all)) {
      // FEAST-6 Review 必修：大赛不是宴事——请帖/散席记账都不写（hostOfCast 取不到主家
      // 会落 host:null 虚假事实）。cookoff 整实例跳过，不影响并存真宴事。
      if (cur?.cast?.kind === "cookoff") continue;
      // ①请帖定档：running 且未发帖（cast.invitation 缺失）
      if (cur?.status === "running" && cur?.cast && !cur.cast.invitation) {
        const host = hostOfCast(cur.cast);
        const tier = invitationTierFor(varTree, { hostName: host });
        inviteWrites.push({ id, invitation: { tier, host, day } });
      }
      // ②散席后台记账：ended 且未记过（幂等双闸——本体 endRecorded 持久标记为主、事件录查重为辅。
      // 事件录滚动挤出后条目不在不代表没记过：只查事件录会把旧宴当新闻重报（Review 0001））
      if (cur?.status === "ended" && cur?.cast) {
        const evId = `feastend_${id}`;
        const recorded = cur.cast.endRecorded === true
          || (varTree?.世界?.事件录 || []).some((e) => e?.id === evId);
        if (!recorded) {
          const host = hostOfCast(cur.cast);
          const kind = cur.cast.kind || (id.startsWith("wedding_") ? "wedding" : "feast");
          const label = VARIANT_LABELS[kind] || (kind === "wedding" ? "成亲喜宴" : kind === "funeral" ? "白事" : "宴事");
          const tier = cur.cast.invitation?.tier || "none";
          const attended = playerTracesOf(cur);
          const couple = cur.cast.coupleNames || cur.cast.couple;
          const whoText = couple?.length === 2 ? `${couple[0]}与${couple[1]}` : (host || "主家");
          eventFacts.push({
            id: evId, day, turn: hour, kind: "宴事",
            text: `${cur.cast.district}：${whoText}的${label}散了席（请帖：${INVITE_TIER_LABELS[tier] || tier}）`,
            district: cur.cast.district, knownDistricts: [cur.cast.district],
            feastId: id, feastKind: kind, host, inviteTier: tier, attended,
          });
          endMarkIds.push(id);
        }
      }
    }

    if (!inviteWrites.length && !eventFacts.length && !endMarkIds.length) return null;

    return {
      changes: {
        varTree: (prev) => {
          const world = prev?.世界 || {};
          let feasts = world.盛事 || {};
          for (const w of inviteWrites) {
            const cur = feasts[w.id];
            if (!cur?.cast || cur.cast.invitation) continue; // 幂等：已发帖不覆写
            feasts = { ...feasts, [w.id]: { ...cur, cast: { ...cur.cast, invitation: w.invitation } } };
          }
          for (const id of endMarkIds) {
            const cur = feasts[id];
            if (!cur?.cast || cur.cast.endRecorded) continue;
            feasts = { ...feasts, [id]: { ...cur, cast: { ...cur.cast, endRecorded: true } } };
          }
          let events = world.事件录 || [];
          if (eventFacts.length) {
            const existing = new Set(events.map((e) => e?.id));
            const fresh = eventFacts.filter((e) => !existing.has(e.id));
            if (fresh.length) events = [...events, ...fresh].slice(-FEAST_EVENT_CAP);
          }
          return { ...prev, 世界: { ...world, 盛事: feasts, 事件录: events } };
        },
      },
    };
  },
};
