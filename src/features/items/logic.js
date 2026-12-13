import { add, applyWrite, set, updateField } from "../../domain/rules/state/applyWrite.js";
import { effectiveMaxHp } from "../../domain/data/kungfu/qucuoKungfu.js";
import { CATALOG_INDEX } from "../../domain/data/items/catalog.js";
import { useConsumable as resolveConsumable, consumableOfItem } from "../../domain/data/items/catalogOps.js";
import { tallyAdd } from "../../domain/rules/memory/tally.js";
import { makeBuffFlag, mergeCombatBuff } from "../../utils/buffSystem.js";
import { isGroundItemHere } from "../../domain/rules/map/groundScope.js";
import { recipeForScrollItem } from "../../domain/rules/economy/cooking.js";
import { cookLedgerOf } from "../../domain/rules/economy/cookArt.js";
import { ensureAccessoryFields } from "../../domain/data/items/accessoryFields.js";

function itemNameOf(item) {
  return typeof item === "object" ? item?.name : item;
}

export function consumeItem(state, item) {
  const itemName = itemNameOf(item);
  // PR-4A：菜谱/配方物品点击「使用」研读学会并解锁到烹饪栏目（持久化在 varTree.世界.灶艺.unlockedRecipes）
  const recipe = recipeForScrollItem(item);
  if (recipe) {
    const ledger = cookLedgerOf(state);
    const unlocked = Array.isArray(ledger.unlockedRecipes) ? ledger.unlockedRecipes : [];
    if (!recipe.requiresUnlock || unlocked.includes(recipe.name)) {
      return { logs: [{ t: "sys", text: `  你早已将「${recipe.name}」的用料火候烂熟于心，不必再重复研读这份「${itemName}」。` }] };
    }
    const changes = {};
    changes.varTree = (previous) => {
      const next = JSON.parse(JSON.stringify(previous || {}));
      if (!next.世界) next.世界 = { 威望: 0 };
      const prevLedger = cookLedgerOf({ varTree: next });
      const prevList = Array.isArray(prevLedger.unlockedRecipes) ? prevLedger.unlockedRecipes : [];
      const nextList = prevList.includes(recipe.name) ? prevList : [...prevList, recipe.name];
      next.世界.灶艺 = { ...prevLedger, unlockedRecipes: nextList };
      return next;
    };
    changes.inv = updateField("inv", (previous) => {
      const next = [...(previous || [])];
      const hasId = typeof item === "object" && item?.id != null;
      const index = next.findIndex((entry) => (
        hasId ? (typeof entry === "object" && entry?.id === item.id) : itemNameOf(entry) === itemName
      ));
      if (index !== -1) next.splice(index, 1);
      return set("inv", next);
    });
    changes.time = updateField("time", add("time", 1));
    return {
      changes,
      logs: [{
        t: "item",
        text: `  ⊙ 你展卷细读「${itemName}」，记下其中用料火候，学会了名菜「${recipe.name}」（${recipe.technique}：${recipe.materials.join(" + ")}）！如今可在灶台烹饪栏目中下锅制作。`,
      }],
    };
  }

  // noCatalog 盾：判官条件券新铸的拾取物撞图鉴名也不吃图鉴药效——
  // 它的数值出生证明只有 warrant 锁定值，预算外功效不能靠名字偷渡。
  const shielded = typeof item === "object" && item?.noCatalog;
  // F1：consumable 判定走 catalogOps 单一来源（含 food 类默认可食）——
  // shielded 判断保留在 helper 内（noCatalog 只挡图鉴不挡食物本性）。
  const consumable = consumableOfItem(item);
  if (!consumable) return { logs: [{ t: "sys", text: `  ${itemName}并非可服用之物。` }] };

  const result = resolveConsumable(consumable, state.char);
  if (!result.ok) return { logs: [{ t: "sys", text: `  ${result.reason}` }] };

  const changes = {};
  if (result.hpDelta || result.combatBuff) {
    changes.char = updateField("char", (char) => {
      const writes = [];
      if (result.hpDelta) writes.push(set("char.hp", [
        Math.min(effectiveMaxHp(char.hp[1], state.skills), char.hp[0] + result.hpDelta), char.hp[1],
      ]));
      if (result.combatBuff) writes.push(set(
        "char.pendingCombatBuff", mergeCombatBuff(char.pendingCombatBuff, result.combatBuff),
      ));
      return writes;
    });
  }
  if (result.sixDimBuffs?.length) {
    const flags = result.sixDimBuffs.map((buff) => makeBuffFlag(buff.attr, buff.val, state.time, buff.duration));
    changes.flags = updateField("flags", (previous) => set("flags", [...(previous || []), ...flags]));
  }
  changes.inv = updateField("inv", (previous) => {
    const next = [...previous];
    // 按 id 精确寻址优先：同名两件并存时只吃掉这件（落账卡/地面物的结构化
    // 动作都靠它不错杀旧件）；无 id 的老调用才退回按名第一件。
    const hasId = typeof item === "object" && item?.id != null;
    const index = next.findIndex((entry) => (
      hasId ? (typeof entry === "object" && entry?.id === item.id) : itemNameOf(entry) === itemName
    ));
    if (index !== -1) next.splice(index, 1);
    return set("inv", next);
  });
  changes.time = updateField("time", add("time", 1));
  return { changes, logs: [{ t: "item", text: `  ⊙ ${result.note}` }] };
}

export function pickGroundItem(state, item, { tallyTime = state.time } = {}) {
  const itemName = itemNameOf(item);
  const matches = (entry) => (
    typeof item === "object" && item?.id != null
      ? typeof entry === "object" && entry?.id === item.id
      : itemNameOf(entry) === itemName
  );
  const here = (entry) => isGroundItemHere(state.room?.name, state.innerRoomName, entry);
  const groundItem = (state.room.items || []).find((entry) => here(entry) && matches(entry));
  if (groundItem === undefined) return {};
  return {
    changes: {
      varTree: (previous) => {
        const next = JSON.parse(JSON.stringify(previous || {}));
        if (!next.世界) next.世界 = { 威望: 0 };
        return applyWrite({ varTree: next }, set("世界.起居注", tallyAdd(next.世界.起居注, "pickGround", tallyTime))).state.varTree;
      },
      inv: updateField("inv", (previous) => set("inv", [...previous, ensureAccessoryFields(groundItem)])),
      room: (previous) => {
        const items = [...(previous.items || [])];
        const index = items.findIndex((entry) => here(entry) && matches(entry));
        if (index !== -1) items.splice(index, 1);
        return { ...previous, items };
      },
      time: updateField("time", add("time", 1)),
    },
    logs: [{ t: "item", text: `  ✓ 你拾起「${itemName}」，收入囊中。` }],
    // 拾到的是兵器、护具、饰物：交给 app 层请说书人补一段怎么拾到的（见 groundPickupNarration.js）
    picked: typeof groundItem === "object" ? ensureAccessoryFields(groundItem) : null,
  };
}
