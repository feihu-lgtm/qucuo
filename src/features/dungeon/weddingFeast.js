// FEAST-2 喜事成亲 · probe/settle 结算桥（纯函数，零 AI、零 UI）。
// 二轮裁定口径：仪程/随礼/敬酒全部是玩家主动行动——probe 纯探闸（不写字），
// settle 重验闸后落账。叙事走 weddingBeat「先 AI 后落账」通道：AI 失败/空输出
// 零状态变化。到场一律从 state.room 对照 cast.district 推导，不可传参伪造。
// 选角/闸判定全部在 domain/rules/dungeon/weddingFeast.js。

import {
  buildWeddingConfig,
  weddingRiteBlock, weddingGiftTier, weddingDrinkHpCost, weddingToastFavor,
  hpCurOf, playerAtWedding, WEDDING_STAGES,
} from "../../plugins/dungeon/rules/weddingFeast.js";
import { startCeremony, completeRite, applyCeremonyMeter, currentStage } from "../../plugins/dungeon/rules/ceremony.js";
import { recordFavor, readFavorLedger, PLAYER_ID } from "../../domain/rules/life/favorLedger.js";

// 与 logic.js 同口径的一行读取（不 import logic.js 防循环依赖——logic.js 再导出本模块）。
const readCeremony = (varTree, id) => varTree?.世界?.盛事?.[id] || null;

function ceremonyChange(id, step) {
  return {
    varTree: (prev) => {
      const cur = readCeremony(prev, id);
      const next = step(cur);
      if (!next || next === cur) return prev;
      const world = prev?.世界 || {};
      return { ...prev, 世界: { ...world, 盛事: { ...(world.盛事 || {}), [id]: next } } };
    },
  };
}

const REFUSE = (text) => Object.freeze({ pass: false, refuse: text });
const PASS = Object.freeze({ pass: true });

// ── 仪程（一次行动只办一件；settle 落账 time+1 真实耗时）────────────────

export function probeWeddingRite(state, { id, riteId } = {}) {
  const cur = readCeremony(state.varTree, id);
  if (!cur || cur.status !== "running") return REFUSE("喜事不在办");
  const config = buildWeddingConfig({ id, district: cur.cast?.district || "" });
  const stage = currentStage(config, cur);
  if (!stage?.rites?.includes(riteId)) return REFUSE("眼下不是办这件仪程的时候");
  if (cur.doneRites.includes(riteId)) return REFUSE("这件仪程已经办过了");
  const block = weddingRiteBlock(state, riteId, { cast: cur.cast, ceremonyStartSeq: cur.cast?.dishSeqMark ?? 0 });
  if (block) return REFUSE(block.reason);
  return PASS;
}

export function settleWeddingRite(state, { id, riteId } = {}) {
  const probe = probeWeddingRite(state, { id, riteId });
  if (!probe.pass) return { changes: {}, logs: probe.refuse ? [{ t: "sys", text: `  ${probe.refuse}` }] : [] };
  const cur = readCeremony(state.varTree, id);
  const config = buildWeddingConfig({ id, district: cur.cast?.district || "" });
  const stage = currentStage(config, cur);
  const changes = {
    ...ceremonyChange(id, (latest) => (latest ? completeRite(config, latest, riteId) : latest)),
    // 真实耗时：游戏时间 +1 时辰；仪程钟由世界规则随时间统一推进，不重复计。
    time: (state.time || 0) + 1,
  };
  // 挡酒真扣气血（玩家选择挡酒才扣——不行动零代价；保底留 1）。
  // hp 正形 [现,满] 元组，写回保持元组；money/hp 都在 char 内（单一 char 写入边界）。
  if (riteId === "挡酒") {
    const cost = weddingDrinkHpCost(state?.char?.special?.["体魄"] ?? 0);
    const cur = hpCurOf(state?.char);
    const max = Array.isArray(state?.char?.hp) ? state.char.hp[1] : (state?.char?.maxHp ?? 100);
    changes.char = { ...(state.char || {}), hp: [Math.max(1, cur - cost), max] };
  }
  // 事实种子：只预制提示词事实，正文 AI 现写
  const couple = cur.cast?.couple || [];
  const facts = [
    `场景：${cur.cast?.district}喜事·成亲（${stage?.label || ""}阶段）`,
    `新人：${couple.join("、")}`,
    `系统事实：玩家办成了「${riteId}」这件仪程${riteId === "挡酒" ? `，硬扛拦门酒伤了些气血` : ""}。`,
  ].join("\n");
  return { changes, facts };
}

// ── 随礼（玩家主动，扣真银记真人情）────────────────────────────────────

export function probeWeddingGift(state, { id, amount } = {}) {
  const cur = readCeremony(state.varTree, id);
  if (!cur || cur.status !== "running") return REFUSE("喜事不在办");
  if (!playerAtWedding(state, cur.cast)) return REFUSE("人不在喜事现场，礼递不到礼账台");
  const tier = weddingGiftTier(amount);
  if (!tier) return REFUSE("随礼至少一两银子");
  if ((state?.char?.money ?? 0) < amount) return REFUSE("银两不够这份礼");
  // 防刷口径：同场喜事随礼累计上限 100 两（ gifted 总额记实例）；人情账本身有 FAVOR_CAP 挤旧账兜底
  if ((cur.giftedTotal || 0) + Math.floor(amount) > 100) return REFUSE("这场喜事上随的礼已经够厚了");
  return PASS;
}

export function settleWeddingGift(state, { id, amount, day = 0 } = {}) {
  const probe = probeWeddingGift(state, { id, amount });
  if (!probe.pass) return { changes: {}, logs: probe.refuse ? [{ t: "sys", text: `  ${probe.refuse}` }] : [] };
  const cur = readCeremony(state.varTree, id);
  const config = buildWeddingConfig({ id, district: cur.cast?.district || "" });
  const tier = weddingGiftTier(amount);
  const couple = cur.cast?.couple || [];
  const changes = {
    char: { ...(state.char || {}), money: Math.max(0, (state.char?.money ?? 0) - Math.floor(amount)) },
    varTree: (prev) => {
      const latest = readCeremony(prev, id);
      if (!latest || latest.status !== "running") return prev;
      const metered = applyCeremonyMeter(config, latest, "场面", tier.meter, { reason: `随礼${tier.label}` });
      const next = { ...metered, giftedTotal: (metered.giftedTotal || 0) + Math.floor(amount) };
      const world = prev?.世界 || {};
      let out = { ...prev, 世界: { ...world, 盛事: { ...(world.盛事 || {}), [id]: next } } };
      let ledger = readFavorLedger(out);
      for (const name of couple) {
        ledger = recordFavor(ledger, {
          from: PLAYER_ID, to: name, kind: "gift",
          weight: Math.min(3, tier.weight), day,
          reason: `${config.displayName}随礼`, source: id,
        });
      }
      out = { ...out, 世界: { ...out.世界, 人情: ledger } };
      return out;
    },
  };
  const facts = [
    `场景：${cur.cast?.district}喜事·成亲`,
    `新人：${couple.join("、")}`,
    `系统事实：玩家随了${tier.label}（${Math.floor(amount)}两银子），礼账台唱名入账。`,
  ].join("\n");
  return { changes, facts };
}

// ── 敬酒（玩家主动，对象须在册）────────────────────────────────────────

export function probeWeddingToast(state, { id, target } = {}) {
  const cur = readCeremony(state.varTree, id);
  if (!cur || cur.status !== "running") return REFUSE("喜事不在办");
  if (!playerAtWedding(state, cur.cast)) return REFUSE("人不在喜事现场，敬酒够不着人");
  const onList = [...(cur.cast?.couple || []), ...(cur.cast?.guests || [])];
  if (!onList.includes(target)) return REFUSE("这人不在喜宴上");
  // 同场同人只敬一次（防零成本刷人情）—— toasted[] 记在该喜事实例上
  if ((cur.toasted || []).includes(target)) return REFUSE("这场喜事上已经敬过这人了");
  return PASS;
}

export function settleWeddingToast(state, { id, target, day = 0 } = {}) {
  const probe = probeWeddingToast(state, { id, target });
  if (!probe.pass) return { changes: {}, logs: probe.refuse ? [{ t: "sys", text: `  ${probe.refuse}` }] : [] };
  const cur = readCeremony(state.varTree, id);
  const weight = Math.max(1, Math.min(3, weddingToastFavor(2)));
  const changes = {
    // 真实耗时：敬酒也是一杯一杯喝出来的，time+1（与仪程同口径）
    time: (state.time || 0) + 1,
    varTree: (prev) => {
      const world = prev?.世界 || {};
      let out = prev;
      // toasted[] 落该喜事实例（同场同人一次锁）
      const latest = readCeremony(out, id);
      if (latest && latest.status === "running" && !(latest.toasted || []).includes(target)) {
        out = { ...out, 世界: { ...out.世界, 盛事: { ...(out.世界.盛事 || {}), [id]: { ...latest, toasted: [...(latest.toasted || []), target] } } } };
      }
      let ledger = readFavorLedger(out);
      ledger = recordFavor(ledger, { from: PLAYER_ID, to: target, kind: "gift", weight, day, reason: "喜宴敬酒", source: id });
      out = { ...out, 世界: { ...out.世界, 人情: ledger } };
      return out;
    },
  };
  const facts = [
    `场景：${cur.cast?.district}喜事·成亲`,
    `系统事实：玩家向${target}敬了一杯酒，对方受下这份情。`,
  ].join("\n");
  return { changes, facts };
}

// 当前可办仪程清单（事实查询，供 UI hook/测试）：返回当前阶段未办仪程数组。
export function weddingPendingRites(state, id) {
  const cur = readCeremony(state.varTree, id);
  if (!cur || cur.status !== "running") return [];
  const config = buildWeddingConfig({ id, district: cur.cast?.district || "" });
  const stage = currentStage(config, cur);
  return (stage?.rites || []).filter((r) => !cur.doneRites.includes(r));
}

// 玩家当前据点正在办的喜事 id（事实查询）：到场推导同口径。
export function weddingAtPlayerDistrict(state) {
  const all = state.varTree?.世界?.盛事 || {};
  for (const [id, c] of Object.entries(all)) {
    if (id.startsWith("wedding_") && c?.status === "running" && c.cast?.district && c.cast.district === state.room?.name) return id;
  }
  return null;
}

export { WEDDING_STAGES, startCeremony };
