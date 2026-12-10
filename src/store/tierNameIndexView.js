// 正文上色用的名字索引（只读）：眼下这一幕里叫得出名字的人、物、菜，以及全部档位名，各自归哪一档、带什么流光。
// LogEntry 拿它把正文里的名字直接上色；同一个人或物在正文和说明卡里流光一致（同一组数）。
import { TIER_NAMES, TOP_TIER, dishTierOfScore, itemTier, tierOfLevel } from "../domain/data/items/tierNames.js";
import { glowOf, glowFromSeed } from "../domain/data/items/tierGlow.js";
import { readStove } from "../domain/rules/kitchen/qizaoLedger.js";

const MIN_LEN = 2;
const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

function put(map, name, entry) {
  const key = typeof name === "string" ? name.trim() : "";
  if (key.length < MIN_LEN || map.has(key)) return;
  map.set(key, Object.freeze(entry));
}

/** 纯函数：给定 state 算一份索引 { byName: Map, re: RegExp|null } */
export function buildTierNameIndex(state) {
  const byName = new Map();
  // 具体的人、物、菜在前：同名时以实体为准
  for (const npc of state?.room?.npcs || []) {
    if (!npc?.name || npc.beast) continue;
    const tier = tierOfLevel(npc.levelCap);
    put(byName, npc.name, { tier, glow: tier === TOP_TIER ? glowOf(npc) : null, mark: tier === TOP_TIER ? "✦" : null });
  }
  for (const it of Array.isArray(state?.inv) ? state.inv : []) {
    if (!it || typeof it !== "object") continue;
    const { tier } = itemTier(it);
    put(byName, it.name, { tier, glow: tier === TOP_TIER ? glowOf(it) : null, mark: null });
  }
  for (const d of readStove(state?.varTree).dishStore) {
    const { tier } = dishTierOfScore(d.base);
    put(byName, d.name, { tier, glow: tier === TOP_TIER ? glowOf(d) : null, mark: null });
  }
  for (const list of Object.values(TIER_NAMES)) {
    list.forEach((name, tier) => put(byName, name, {
      tier, glow: tier === TOP_TIER ? glowFromSeed(name) : null, mark: list === TIER_NAMES.dish && tier === TOP_TIER ? "✶" : null,
    }));
  }
  const names = [...byName.keys()].sort((a, b) => b.length - a.length);
  return { byName, re: names.length ? new RegExp(`(${names.map(escapeRe).join("|")})`, "g") : null };
}

// 同一组输入只算一次：正文里每一条日志都会来要索引
let memo = { room: undefined, inv: undefined, varTree: undefined, index: null };
export function tierNameIndexView(state) {
  if (memo.index && memo.room === state?.room && memo.inv === state?.inv && memo.varTree === state?.varTree) return memo.index;
  const index = buildTierNameIndex(state);
  memo = { room: state?.room, inv: state?.inv, varTree: state?.varTree, index };
  return index;
}
