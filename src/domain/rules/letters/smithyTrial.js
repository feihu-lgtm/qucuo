// SMITHY-3 试刀来信（最小闭环，接现有来信队列）：铁匠好感 ≥ 50 → 入 世界.来信待发 一封带 smithyTrial 的信，
// 同时记 世界.信件记忆[smithy_trial:<铺名>]——终身一次，读档重跑也不会再寄。信落地时（features/pigeon/inbound.js）
// 试刀兵刃作为随信礼挂在这封信上，书信里点「领取」入背包，领取沿用既有 giftClaimed 幂等锁。
// 「三战回信升阶 + 刻字」随 18 项本地改造服务另开 PR。
import { RETIRED_TRIAL_ITEMS, SMITHY_TRIALS } from "../../data/shops/smithyTrials.js";
import { CATALOG_INDEX, makeNamedItem } from "../../data/items/catalog.js";

export const SMITHY_TRIAL_FAVOR = 50;
export const trialMemoryKey = (key) => `smithy_trial:${key}`;
const dayOf = (t) => Math.floor((Number(t) || 0) / 24);

export function planSmithyTrialLetter(state) {
  const world = state?.varTree?.世界 || {};
  if ((world.来信待发 || []).some((l) => l?.smithyTrial)) return null; // 一次只在途一封试刀信
  const memory = world.信件记忆 || {};
  const roles = state?.varTree?.角色 || {};
  const hit = SMITHY_TRIALS.find((t) => memory[trialMemoryKey(t.key)] == null && (Number(roles[t.smith]?.好感度) || 0) >= SMITHY_TRIAL_FAVOR);
  if (!hit) return null;
  const time = Number(state.time) || 0;
  return {
    key: hit.key,
    letter: { id: `letter_smithy_${hit.key}_${time}`, npcName: hit.smith, arriveTime: time + 4, sentAt: time, smithyTrial: { key: hit.key, item: hit.item },
      // 来信事由交给说书人：信里要写清这是一把寄来试刀的兵刃（沿用既有 hint.events 通道）
      hint: { events: [`${hit.smith}在${hit.key}新打了一把「${hit.item}」，要寄给你试刀`] } },
  };
}

export const smithyTrialLetterRule = {
  id: "letters.smithy-trial",
  deps: (state) => [dayOf(state.time), JSON.stringify(SMITHY_TRIALS.map((t) => state.varTree?.角色?.[t.smith]?.好感度 ?? null)), JSON.stringify(state.varTree?.世界?.信件记忆 || {})],
  run(state) {
    const plan = planSmithyTrialLetter(state);
    if (!plan) return null;
    return {
      changes: {
        varTree: (prev) => {
          const world = { ...(prev?.世界 || {}) };
          const memory = world.信件记忆 || {};
          if (memory[trialMemoryKey(plan.key)] != null) return prev; // 幂等：已寄过不再入队
          world.来信待发 = [...(world.来信待发 || []), plan.letter];
          world.信件记忆 = { ...memory, [trialMemoryKey(plan.key)]: dayOf(state.time) };
          return { ...prev, 世界: world };
        },
      },
    };
  },
};

// 信落地时挂在信上的试刀兵刃：按 catalog 具名成品装备构造（atk/def、价格、词条齐全，装上即生效、能卖），
// 确定性——与 AI 成败无关，唯一 id 与来信 id 绑定
// 信上记的兵刃名若已退役（RETIRED_TRIAL_ITEMS），换成接替的新试刀兵刃
const trialItemName = (meta) => (meta ? (CATALOG_INDEX[meta.item] ? meta.item : RETIRED_TRIAL_ITEMS[meta.item] || null) : null);

export function smithyTrialGift(letter) {
  const meta = letter?.smithyTrial;
  const name = trialItemName(meta);
  const item = name ? makeNamedItem(name) : null;
  return item ? { ...item, id: `trial_${meta.key}`, letterId: letter.id, equipped: false } : null;
}

export function smithyTrialFallbackLine(letter) {
  const name = trialItemName(letter?.smithyTrial);
  const entry = name ? CATALOG_INDEX[name] : null;
  return entry ? `${entry.desc}这把「${entry.name}」先交你试，用着顺不顺手，回头来信说一声。` : null;
}
