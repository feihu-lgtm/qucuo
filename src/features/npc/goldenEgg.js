// 元朵朵·金鸟金蛋每日签到——U12 律：全链走 narrateBeat 先 AI 后落账。
//   gateGoldenEgg      纯判门：是否朵朵、今日是否已领（预裁与重裁同此一闸）；
//   settleEggNarrative AI 写成后的落账：AI 正文进日志、奖品按系统品阶成真物件、
//                      签到日记账、目击记忆——AI 失败/空正文时此函数根本不会被调到。
// 预制句（开场两行、朵朵手写反应）只作提示词 facts，一律不直出玩家正文。
// 概率约束（情趣物/卡券各 7.5%）仍在系统侧 rollEggSpecial，AI 只填描述与正文。

import { makeItemSmart } from "../../domain/data/items/catalog.js";
import { makeItem, rollQuality } from "../../domain/rules/economy/equipment.js";
import {
  GOLDEN_EGG_STATE_KEY, eggAlreadyClaimed, eggGameDay,
} from "../../domain/rules/npc/goldenEgg.js";
import { isNpcVisibleInInnerRoom } from "../../domain/rules/map/innerMap.js";
import { goldenEggProvenance } from "../../domain/rules/economy/itemProvenance.js";

export const DUODUO_NAME = "元朵朵";

export function isDuoduo(npc) {
  return npc?.name === DUODUO_NAME;
}

/**
 * 判门（预裁/重裁共用）：不是朵朵或今日已领都拒。
 * pass 时带上系统按气运掷定的品阶（rollQuality，与锻造同一条分布）。
 */
export function gateGoldenEgg(state, npc, { quality } = {}) {
  if (!isDuoduo(npc)) return { pass: false, refuse: "  金鸟只认元朵朵。" };
  if (eggAlreadyClaimed(state?.npcState, state?.time)) {
    return { pass: false, refuse: "claimed", alreadyClaimed: true };
  }
  const luck = state?.char?.special?.气运 ?? 5;
  return { pass: true, quality: quality || rollQuality(luck) };
}

// 签到日记账（lastDay）——只在奖品落账的同一帧写入：存档无论截在哪一刻都自洽，
// 要么连奖带账都有，要么都没有（可重开）。
export function eggSignInChange(state) {
  return (prev) => ({
    ...(prev || {}),
    [GOLDEN_EGG_STATE_KEY]: { lastDay: eggGameDay(state?.time) },
  });
}

/**
 * AI 写成后的落账（settle）。
 * @param prize    parseEggPrize 裁过的结构化奖品（名字/类别/品阶档位）
 * @param quality  系统掷定的品阶——数值价格全由系统算
 * @param narrativeText AI 写的场景正文，玩家看到的唯一正文；空串 = 零落账（调用方保证）
 * @param openingState 开蛋那一刻的现场快照（目击名单以现场为准）
 */
export function settleEggNarrative(state, { prize, quality, narrativeText, openingState } = {}) {
  if (!prize?.name || !narrativeText) return null; // 空正文/无奖品——零落账
  const item = makeItemSmart({ name: prize.name, category: prize.category, quality, desc: prize.desc }, makeItem);
  item.goldenEgg = true; // 来历标记，叙事/排查可认
  item.provenance = goldenEggProvenance(DUODUO_NAME); // 送礼时说书人据此知道它是开金蛋所得
  const signState = openingState || state;
  // 叙事行只有 AI 正文；「已入行囊」是系统账目行（与地宫 loot 账同口径，非正文）。
  const logs = [
    ...String(narrativeText).split("\n").filter(Boolean).map((line) => ({ t: "desc", text: `  ${line}` })),
    { t: "item", text: `  「${item.name}」已入行囊。` },
  ];
  return {
    item,
    logs,
    changes: {
      inv: (prev) => [...(prev || []), item],
      npcState: eggSignInChange(signState),
    },
    fact: eggFact(signState, prize.name),
  };
}

// 用户定案：开奖结果系统侧落账留痕——记忆链走 features/run 的 result.fact 通道：
// 朵朵在场目击必然知情，开出有后效的物件她日后对话/判官上下文该能提起。
export function eggFact(state, label) {
  return {
    id: `goldenegg_d${eggGameDay(state?.time)}`,
    // 摘要会原样出现在知情账与「谁凑到谁耳边说了什么」里：写玩家的名字，不写后台用的「主角」
    摘要: `${String(state?.char?.name || "").trim() || "有位外乡人"}开了元朵朵金鸟下的金蛋，开出「${label}」`,
    标签: "金蛋",
    知晓者: [
      { name: DUODUO_NAME, 途径: "目击" },
      ...(state?.room?.npcs || [])
        .filter((entry) => entry?.name && entry.name !== DUODUO_NAME
          && isNpcVisibleInInnerRoom(state?.room?.name, state?.innerRoomName, entry))
        .map((entry) => ({ name: entry.name, 途径: "目击" })),
    ],
    currentTurn: state?.time ?? 0,
  };
}

