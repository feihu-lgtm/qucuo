// FEAST-3 盛事掌勺线 · 三巡计分 probe/settle 结算桥（纯函数，零 AI、零 UI）。
// 与成亲/变体同口径：玩家主动上菜才推进——probe 纯探闸，settle 重验闸后落账；
// 叙事走 banquet beat「先 AI 后落账」，AI 失败/空输出零状态变化。
// 三巡只认本巡在该据点灶上真做出的菜（灶艺流水 seq 单调账）——没做菜不计巡，不许虚拟出菜。

import { buildWeddingConfig } from "../../domain/rules/dungeon/weddingFeast.js";
import { buildVariantConfig, VARIANT_KINDS } from "../../domain/rules/dungeon/feastVariants.js";
import {
  banquetOf, banquetStageActive, roundDishes, scoreBanquetRound, advanceBanquet,
  BANQUET_ROUNDS, OFFEND_ETIQUETTE_COST,
} from "../../domain/rules/dungeon/feastBanquet.js";
import { applyCeremonyMeter } from "../../domain/rules/dungeon/ceremony.js";
import { getResidentNpcs } from "../../domain/data/npc/residentNpcs.js";
import { markNpcAsKnown } from "../../domain/rules/npc/npcAwareness.js";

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
  const diners = dinerNamesOf(cur.cast).map((name) => ({ name, npc: byName.get(name) || null }));
  const result = scoreBanquetRound(dishes, diners);
  const secondKey = config.meters?.find((m) => m.key !== "礼数")?.key;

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
      if (secondKey && result.meterDelta !== 0) {
        next = applyCeremonyMeter(config, next, secondKey, result.meterDelta, { reason: `三巡第${lb.round + 1}巡` });
      }
      if (result.offendedNames.length) {
        next = applyCeremonyMeter(config, next, "礼数", -OFFEND_ETIQUETTE_COST * result.offendedNames.length, { reason: "席面犯忌" });
      }
      next = { ...next, banquet: advanceBanquet(next, { dishes: redishes, result }) };
      const world = prev?.世界 || {};
      let out = { ...prev, 世界: { ...world, 盛事: { ...(world.盛事 || {}), [id]: next } } };
      // 犯忌负面反应确定性落账：好感度 -10（经既有角色账通道），不预制叙事
      for (const name of result.offendedNames) {
        out = markNpcAsKnown(out, name);
        const attrs = out.角色?.[name] || {};
        const cur = attrs.好感度 ?? 0;
        out = { ...out, 角色: { ...out.角色, [name]: { ...attrs, 好感度: Math.max(0, cur - 10) } } };
      }
      return out;
    },
  };
  // 事实种子：只预制提示词事实，正文 AI 现写
  const dishNames = dishes.map((d) => d.name || "无名菜").join("、");
  const pleased = result.perDiner.filter((d) => !d.offended && d.avg >= 60).map((d) => d.name);
  const facts = [
    `场景：${district}喜事·${config.displayName || "开席"}（三巡第${b.round + 1}巡）`,
    `玩家掌勺上菜：${dishNames}`,
    `系统事实：本巡席面总评 ${Math.round(result.roundAvg)} 分（基准 50）${result.meterDelta !== 0 ? `，${secondKey || "口碑"}${result.meterDelta > 0 ? "+" : ""}${result.meterDelta}` : ""}。`,
    pleased.length ? `吃得满意的宾客：${pleased.join("、")}。` : "",
    result.offendedNames.length ? `犯忌动怒的宾客：${result.offendedNames.join("、")}（菜犯其忌口，好感降）。` : "无人犯忌。",
  ].filter(Boolean).join("\n");
  return { changes, facts };
}
