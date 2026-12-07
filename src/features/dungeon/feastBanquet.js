// FEAST-3 盛事掌勺线 · 三巡计分 probe/settle 结算桥（纯函数，零 AI、零 UI）。
// 与成亲/变体同口径：玩家主动上菜才推进——probe 纯探闸，settle 重验闸后落账；
// 叙事走 banquet beat「先 AI 后落账」，AI 失败/空输出零状态变化。
// 三巡只认本巡在该据点灶上真做出的菜（灶艺流水 seq 单调账）——没做菜不计巡，不许虚拟出菜。

import { buildWeddingConfig } from "../../plugins/dungeon/rules/weddingFeast.js";
import { buildVariantConfig, VARIANT_KINDS } from "../../plugins/dungeon/rules/feastVariants.js";
import {
  banquetOf, banquetStageActive, roundDishes, scoreBanquetRound, advanceBanquet,
  BANQUET_ROUNDS, OFFEND_ETIQUETTE_COST,
} from "../../plugins/dungeon/rules/feastBanquet.js";
import { applyCeremonyMeter, RITE_METER as RITE_METER_KEY } from "../../plugins/dungeon/rules/ceremony.js";
import { getResidentNpcs } from "../../domain/data/npc/residentNpcs.js";
import { markNpcAsKnown } from "../../domain/rules/npc/npcAwareness.js";
import {
  banquetHelpers, helperBonusOf, shortageRoundOf, shortageCover, SHORTAGE_SILVER,
  poisonRoundOf, poisonSourceOf, poisonDetect,
} from "../../plugins/dungeon/rules/feastService.js";
import { recordBusySnack, nextBusySnack, busySnackEligible } from "../../domain/rules/companion/suTangKitchen.js";
import { createAngryState } from "../../domain/rules/combat/stealSystem.js";
import { dayOfTime } from "../../domain/rules/economy/pouch.js";
import { applyFactionRipple, applyTownRep } from "../../domain/data/factions/factionWeb.js";
import {
  packForCast, requiredBanquetOf, packTaboosOf, missingRequired, dinerBelongsToPack,
  customsSeedFacts, MISSING_STAPLE_COST, CUSTOMS_RIPPLE_DELTA, packAnchoredAt, rippleTargetOf, townTargetOf,
} from "./customsWiring.js";

const readCeremony = (varTree, id) => varTree?.世界?.盛事?.[id] || null;

const configFor = (id, cast) => {
  const kind = cast?.kind;
  if (kind && VARIANT_KINDS.includes(kind)) return buildVariantConfig(kind, { id, district: cast?.district || "" });
  if (id.startsWith("wedding_")) return buildWeddingConfig({ id, district: cast?.district || "" });
  return null;
};

const REFUSE = (text) => Object.freeze({ pass: false, refuse: text });
const PASS = Object.freeze({ pass: true });

// 同桌名单：寿星/东家/新人夫妇 + 宾客，全是开宴选角定下的真实人物
const dinerNamesOf = (cast) => {
  const names = [];
  if (cast?.protagonist) names.push(cast.protagonist);
  for (const n of cast?.coupleNames || cast?.couple || []) if (!names.includes(n)) names.push(n);
  for (const n of cast?.guests || []) if (!names.includes(n)) names.push(n);
  return names;
};

function banquetContext(state, id) {
  const cur = readCeremony(state.varTree, id);
  if (!cur || cur.status !== "running") return { error: "喜事不在办" };
  const config = configFor(id, cur.cast);
  if (!config) return { error: "这场事不认得" };
  return { cur, config };
}

export function probeBanquetRound(state, { id } = {}) {
  const ctx = banquetContext(state, id);
  if (ctx.error) return REFUSE(ctx.error);
  const { cur, config } = ctx;
  const district = cur.cast?.district;
  if (!state?.room?.name || state.room.name !== district) return REFUSE("人不在喜事现场，菜上不了席");
  if (!banquetStageActive(config, cur)) return REFUSE("眼下还没到开席的时辰");
  const b = banquetOf(cur);
  if (b.round >= BANQUET_ROUNDS) return REFUSE("三巡已毕，席面圆满");
  const dishes = roundDishes(state?.varTree?.世界?.灶艺?.dishes, b.mark, district);
  if (!dishes.length) return REFUSE(`还没在${district}灶上做出新菜——没菜不成巡`);
  // 断料意外（FEAST-3 PR-B）：hash 定巡次，须真实补料——两件生料或应急采买银，补不起办不下去
  if (b.round + 1 === shortageRoundOf(id) && !shortageCover(state)) {
    return REFUSE(`灶上断料——须补两件生料或 ${SHORTAGE_SILVER} 两应急采买，凑不齐这一巡开不了`);
  }
  return PASS;
}

export function settleBanquetRound(state, { id } = {}) {
  const probe = probeBanquetRound(state, { id });
  if (!probe.pass) return { changes: {}, logs: probe.refuse ? [{ t: "sys", text: `  ${probe.refuse}` }] : [] };
  const { cur, config } = banquetContext(state, id);
  const district = cur.cast?.district;
  const b = banquetOf(cur);
  const dishes = roundDishes(state?.varTree?.世界?.灶艺?.dishes, b.mark, district);

  // 同桌逐人判定：NPC 档案取不着的按空档案推导（只靠僧俗身份文本），不炸档
  const residents = getResidentNpcs(district);
  const byName = new Map(residents.map((n) => [n.name, n]));
  // customs 接线：包禁忌只并入属于该包的宾客（faction/aliases 或本据点主家族），不套全桌
  const pack = packForCast(cur.cast);
  const packTaboos = packTaboosOf(pack, cur.cast?.kind);
  const anchored = packAnchoredAt(pack, district);
  const diners = dinerNamesOf(cur.cast).map((name) => {
    const npc = byName.get(name) || null;
    // 档案取不着的宾客：只有包锚在本据点（主家族宴）才并入， faction 包外办不株连陌生人
    const belongs = npc ? dinerBelongsToPack(npc, pack) : anchored;
    return { name, npc, extraTaboos: belongs ? packTaboos : [] };
  });
  const result = scoreBanquetRound(dishes, diners);
  const secondKey = config.meters?.find((m) => m.key !== "礼数")?.key;

  // ── FEAST-3 PR-B 三意外确定性判定（全部随玩家主动上菜这一行动结算）──────
  const round = b.round + 1;
  const day = dayOfTime(state.time);
  // 帮厨分派：好感≥40 在队同伴并行帮厨加成；苏唐走 busySnack 通道占当日额度
  const helpers = banquetHelpers(state);
  const suTangActive = helpers.includes("苏唐") && busySnackEligible(state?.companionState, day);
  const helperBonus = helperBonusOf(helpers, state, day);
  const meterDeltaTotal = result.meterDelta + helperBonus;
  // 断料：probe 已保覆盖；这里取定实扣清单。
  // 采买银只落一处：后台在册且招商未结算 → 累进采买账 spent（散席统一结）；
  // 否则（无后台/已结算）→ 只扣玩家腰包，不碰 spent——同一事实绝不双扣。
  const shortage = round === shortageRoundOf(id) ? shortageCover(state) : null;
  const budgetPath = !!(shortage?.silver > 0 && cur.后台?.configured && !cur.招商?.settled);
  // 投毒：溯源仇怨/暗流账，取不到不出；识破复用 judgePoisonAttempt 同一检定链
  const poisoner = round === poisonRoundOf(id) ? poisonSourceOf(state.varTree, district) : null;
  const poison = poisoner ? poisonDetect(state, id, round, poisoner) : null;

  const changes = {
    // 真实耗时：一巡一席酒，游戏时间 +1 时辰
    time: (state.time || 0) + 1,
    varTree: (prev) => {
      const latest = readCeremony(prev, id);
      if (!latest || latest.status !== "running") return prev;
      // 重验幂等：mark 已被别巡推进过时，本巡菜可能已被吃掉——按最新账重算，吃不到菜零变化
      const lb = banquetOf(latest);
      const redishes = roundDishes(prev?.世界?.灶艺?.dishes, lb.mark, district);
      if (!redishes.length || lb.round >= BANQUET_ROUNDS) return prev;
      let next = latest;
      if (secondKey && meterDeltaTotal !== 0) {
        next = applyCeremonyMeter(config, next, secondKey, meterDeltaTotal, { reason: `三巡第${lb.round + 1}巡` });
      }
      if (result.offendedNames.length) {
        next = applyCeremonyMeter(config, next, "礼数", -OFFEND_ETIQUETTE_COST * result.offendedNames.length, { reason: "席面犯忌" });
      }
      // 投毒落账：识破礼数 +5（当众拿下投毒者）；未破 礼数/主题条各 -10（宾客中毒席面大乱）
      if (poison) {
        if (poison.detected) {
          next = applyCeremonyMeter(config, next, "礼数", 5, { reason: "识破投毒" });
        } else {
          next = applyCeremonyMeter(config, next, "礼数", -10, { reason: "投毒误席" });
          if (secondKey) next = applyCeremonyMeter(config, next, secondKey, -10, { reason: "投毒误席" });
        }
      }
      next = { ...next, banquet: advanceBanquet(next, { dishes: redishes, result }) };
      // customs 接线·终局：三巡圆满（玩家亲手掌勺行动）挂一次——必备缺失扣分+势力 ripple，
      // 幂等键 customsSettled；世界规则自动散席/玩家未到场不经此路，零 ripple。
      if (next.banquet.round >= BANQUET_ROUNDS && !next.customsSettled) {
        const servedSeqs = (next.banquet.history || []).flatMap((h) => h.dishSeqs || []);
        const ledger = prev?.世界?.灶艺?.dishes || [];
        const servedNames = servedSeqs.map((seq) => ledger.find((d) => d.seq === seq)?.name).filter(Boolean);
        const missing = missingRequired(servedNames, requiredBanquetOf(pack, cur.cast?.kind));
        for (const req of missing) {
          next = applyCeremonyMeter(config, next, secondKey || RITE_METER_KEY, -MISSING_STAPLE_COST, { reason: `缺必备席面：${req}` });
        }
        next = { ...next, customsSettled: true, customsMissing: missing };
      }
      const world = prev?.世界 || {};
      let out = { ...prev, 世界: { ...world, 盛事: { ...(world.盛事 || {}), [id]: next } } };
      // 犯忌负面反应确定性落账：好感度 -10（经既有角色账通道），不预制叙事
      for (const name of result.offendedNames) {
        out = markNpcAsKnown(out, name);
        const attrs = out.角色?.[name] || {};
        const cur = attrs.好感度 ?? 0;
        out = { ...out, 角色: { ...out.角色, [name]: { ...attrs, 好感度: Math.max(0, cur - 10) } } };
      }
      // 应急采买银入采买账：仅当走预算通道（后台在册且未结算）才累 spent
      if (shortage?.silver > 0 && budgetPath) {
        const feast = out.世界?.盛事?.[id];
        const backend = { ...feast.后台, spent: (feast.后台.spent || 0) + shortage.silver };
        out = { ...out, 世界: { ...out.世界, 盛事: { ...out.世界.盛事, [id]: { ...feast, 后台: backend } } } };
      }
      // 投毒角色账：识破——宿敌立生气账（结仇走既有 anger 通道，与 darkGiftHook 同口径）；
      // 未破——主家对掌勺（玩家）震怒记仇？不——主家好感账只降玩家在主家眼中的分量，
      // 此处按既有通道从简：犯忌动怒之外不再株连宾客，席面计量已如实重罚。
      if (poison?.detected && poisoner?.type === "宿敌") {
        out = markNpcAsKnown(out, poisoner.name);
        const attrs = out.角色?.[poisoner.name] || {};
        const anger = attrs.生气状态?.active ? attrs.生气状态 : createAngryState("投毒被当众识破", Date.now());
        out = {
          ...out,
          角色: {
            ...out.角色,
            [poisoner.name]: { ...attrs, 生气状态: { ...anger, attempts: [...(anger.attempts || []), { kind: "poison", detail: `盛事${id}`, time: Date.now() }].slice(-10) } },
          },
        };
      }
      // customs 势力 ripple：同一 varTree 写内并入，走既有 applyFactionRipple 通道不另造
      if (next.customsSettled && !latest.customsSettled && pack) {
        // 主奖励按实际场地归属（Review 0001：焚风渡办的丹霞包归噶举山人）
        const rippleTarget = rippleTargetOf(pack, cur.cast?.district);
        const townTarget = rippleTarget ? null : townTargetOf(pack, cur.cast?.district); // 无主城镇：落城镇声望
        if (rippleTarget || townTarget) {
          out = rippleTarget ? applyFactionRipple(out, rippleTarget, CUSTOMS_RIPPLE_DELTA).varTree : applyTownRep(out, townTarget, CUSTOMS_RIPPLE_DELTA).varTree;
          next = out.世界?.盛事?.[id] || next;
        }
      }
      if (poison && !poison.detected) {
        // 主家可能是单人（protagonist）或一对新人/父母（couple/coupleNames）——都好感真扣
        const hosts = [...new Set([
          cur.cast?.protagonist,
          ...(cur.cast?.couple || []),
          ...(cur.cast?.coupleNames || []),
        ].filter(Boolean))];
        for (const host of hosts) {
          out = markNpcAsKnown(out, host);
          const attrs = out.角色?.[host] || {};
          const fav = attrs.好感度 ?? 0;
          out = { ...out, 角色: { ...out.角色, [host]: { ...attrs, 好感度: Math.max(0, fav - 10) } } };
        }
      }
      return out;
    },
  };
  // 断料实扣：生料出背包（逐名销第一件）、应急采买银出腰包——真实扣食材/采买账
  if (shortage) {
    if (shortage.materials.length) {
      const inv = [...(state.inv || [])];
      for (const name of shortage.materials) {
        const idx = inv.findIndex((it) => (typeof it === "object" ? it?.name : it) === name);
        if (idx >= 0) inv.splice(idx, 1);
      }
      changes.inv = inv;
    }
    if (shortage.silver > 0 && !budgetPath) {
      changes.char = { ...(state.char || {}), money: Math.max(0, (state.char?.money ?? 0) - shortage.silver) };
    }
  }
  // 苏唐帮厨占用当日 busySnack 额度（她的同行账走 #857 通道，银两/时间一概不碰）
  if (suTangActive) {
    const pick = nextBusySnack(state.companionState);
    changes.companionState = recordBusySnack(state.companionState, { day, index: pick.index });
  }

  // 事实种子：只预制提示词事实，正文 AI 现写
  const finalRound = b.round + 1 >= BANQUET_ROUNDS && !cur.customsSettled;
  const next_missing_facts = finalRound
    ? missingRequired(
        [...(b.history || []).flatMap((h) => h.dishSeqs || []), ...dishes.map((d) => d.seq)]
          .map((seq) => (state?.varTree?.世界?.灶艺?.dishes || []).find((d) => d.seq === seq)?.name).filter(Boolean),
        requiredBanquetOf(pack, cur.cast?.kind))
    : [];
  const dishNames = dishes.map((d) => d.name || "无名菜").join("、");
  const pleased = result.perDiner.filter((d) => !d.offended && d.avg >= 60).map((d) => d.name);
  const facts = [
    `场景：${district}喜事·${config.displayName || "开席"}（三巡第${b.round + 1}巡）`,
    `玩家掌勺上菜：${dishNames}`,
    `系统事实：本巡席面总评 ${Math.round(result.roundAvg)} 分（基准 50）${meterDeltaTotal !== 0 ? `，${secondKey || "口碑"}${meterDeltaTotal > 0 ? "+" : ""}${meterDeltaTotal}` : ""}。`,
    pleased.length ? `吃得满意的宾客：${pleased.join("、")}。` : "",
    result.offendedNames.length ? `犯忌动怒的宾客：${result.offendedNames.join("、")}（菜犯其忌口，好感降）。` : "无人犯忌。",
    helpers.length ? `帮厨上灶：${helpers.join("、")}${suTangActive ? "（苏唐出拿手小吃）" : ""}，席面加成 +${helperBonus}。` : "",
    shortage ? `系统事实：灶上断料，玩家补${shortage.materials.length ? `生料${shortage.materials.join("、")}` : ""}${shortage.silver ? `${shortage.silver}两应急采买` : ""}才开出这一巡。` : "",
    poison ? (poison.detected
      ? `系统事实：${poisoner.type}${poisoner.name}往席面投毒，被玩家当众识破拿下，宾客称快。`
      : `系统事实：${poisoner.type}${poisoner.name}往席面投毒未被察觉，宾客吃坏席面大乱，主家震怒。`) : "",
    ...customsSeedFacts(pack, cur.cast?.kind),
    ...(next_missing_facts.length ? [`系统事实：必备席面缺失——${next_missing_facts.join("、")}未上席，席面口碑受损。`] : []),
  ].filter(Boolean).join("\n");
  return { changes, facts };
}
