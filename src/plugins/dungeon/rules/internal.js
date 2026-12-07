// 地宫引擎内部共用件（不对外）：纯工具函数与通用构建器。

import { ensureNpcCombatData } from "../../../domain/rules/npc/npcGeneration.js";
import { random } from "../../../utils/rng.js";

export function clamp(n, min, max) {
  return Math.max(min, Math.min(max, n));
}

export function pickRandom(list) {
  if (!Array.isArray(list) || !list.length) return null;
  return list[Math.floor(random() * list.length) % list.length];
}

export function normalizeHp(hp) {
  const max = Math.max(1, Number(hp?.[1]) || 100);
  const cur = clamp(Number(hp?.[0] ?? max) || 1, 1, max);
  return [cur, max];
}

export function floorInfo(cfg, floorNum) {
  return cfg.floors.find((f) => f.floor === floorNum) || cfg.floors[cfg.floors.length - 1];
}

export function mergeLoot(loot, delta = {}) {
  const items = [...loot.items];
  for (const item of delta.items || []) {
    // 物品对象带着品类/品阶/描述走全流程——拍扁成名字会让结算端把
    // 非名录装备（OC 私物等）统统材质化成白档杂物。
    if (typeof item === "string") { if (item) items.push(item); continue; }
    if (item?.name) {
      items.push({ name: item.name, category: item.category, quality: item.quality, desc: item.desc });
    }
  }
  return {
    money: loot.money + (delta.money || 0),
    exp: loot.exp + (delta.exp || 0),
    pot: loot.pot + (delta.pot || 0),
    items,
  };
}

export function buildCombatNpc(tpl, prefix) {
  return ensureNpcCombatData({
    id: `${prefix}_${tpl.id}`,
    name: tpl.name,
    // 地宫遭遇默认敌对战斗（B16 战利品门槛靠 hostile 认——无标记会被当切磋断掉落）；
    // tpl 明写 spar:true 的是友好试招（市集铁伯、可招募江湖客的切磋试招），不盖 hostile。
    hostile: tpl.spar !== true,
    ...(tpl.spar === true ? { spar: true } : {}), // 点到为止的试招：战利品门槛认 spar 不夺物（BATTLE-1）
    role: tpl.role || tpl.title || "江湖旅人",
    region: tpl.region || "中原",
    levelCap: tpl.levelCap ?? 2,
    desc: tpl.desc || tpl.brief || "",
    personality: tpl.personality,
    carry: tpl.carry || [],
    ...(tpl.guaranteedLoot ? { guaranteedLoot: tpl.guaranteedLoot } : {}), // COOK-1：首领必掉（锅具谱）
    ocAdventurer: tpl.ocAdventurer,
    npcRef: tpl.npcRef,
    rainbowStyle: tpl.rainbowStyle,
  }, { levelCap: tpl.levelCap ?? 2 });
}

// 检定率口径已上提主干 checks/percentCheckRate.js（DUNGEON-1）；地宫内部沿用旧名。
export { calcPercentCheckRate as calcDungeonCheckRate } from "../../../domain/rules/checks/percentCheckRate.js";
