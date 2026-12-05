// 跨批 stealables 守卫（字段对齐一批 Review 补②）：
// ① 凡会经 ensureNpcCombatData 落地进 carriedItems 的 stealables（residentGroup/** 与
//    NPC_POOL 中带 carry 数组者），questItemGuard 零命中——任务专属物不得可偷，
//    否则玩家绕过「去某地做某事回来复命」直接偷/讨到任务物。
// ② OC 冒险者 ocCarryItems 按名去重：stealables 与 carry 同名件不被重复落地。
import { describe, it, expect } from "vitest";
import { isQuestExclusiveItem } from "./questItemGuard.js";
import { NPC_POOL } from "../domain/data/npc/npcPool.js";
import { ADVENTURER_POOL } from "../domain/data/adventurers/adventurers.js";
import { ADVENTURER_POOL_IP } from "../domain/data/adventurers/adventurersIP.js";
import { ocCarryItems } from "../domain/rules/npc/npcCarry.js";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const SRC = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

async function loadResidentGroups() {
  const dir = path.join(SRC, "content/residentGroup");
  const out = [];
  for (const f of fs.readdirSync(dir)) {
    if (!f.endsWith(".js") || f.endsWith(".test.js")) continue;
    const mod = await import(path.join(dir, f));
    const group = mod.default?.residentGroup || mod.residentGroup;
    if (!group) continue;
    for (const list of Object.values(group)) {
      for (const npc of list) out.push([`${f}/${npc.name}`, npc]);
    }
  }
  return out;
}

const stealableNames = (npc) => [
  ...(npc.stealables?.equipment || []).map((e) => e.name),
  ...(npc.stealables?.sundries || []).map((d) => d.name),
];

describe("跨批 stealables 任务物守卫", () => {
  it("residentGroup 全员：带 carry 落地的 stealables 零任务专属物", async () => {
    const all = await loadResidentGroups();
    expect(all.length).toBeGreaterThan(40); // 防空转：三批合入后只会更多
    let checked = 0;
    for (const [who, npc] of all) {
      if (!Array.isArray(npc.carry) || !npc.stealables) continue; // 不会经 carry 分支落地
      checked++;
      for (const name of stealableNames(npc)) {
        expect(isQuestExclusiveItem(name), `${who}: ${name}`).toBe(false);
      }
    }
    expect(checked).toBeGreaterThan(40);
  });

  it("NPC_POOL 全员：带 carry 落地的 stealables 零任务专属物", () => {
    for (const npc of NPC_POOL) {
      if (!Array.isArray(npc.carry) || !npc.stealables) continue;
      for (const name of stealableNames(npc)) {
        expect(isQuestExclusiveItem(name), `${npc.name}: ${name}`).toBe(false);
      }
    }
  });

  it("OC 冒险者 ocCarryItems 按名去重（stealables 不与 carry 重复落地）", () => {
    for (const oc of [...ADVENTURER_POOL, ...ADVENTURER_POOL_IP]) {
      const items = ocCarryItems(oc, { id: oc.id || oc.name, name: oc.name });
      const names = items.map((it) => it.name);
      const dupes = names.filter((n, i) => names.indexOf(n) !== i);
      expect(dupes, `${oc.name} 重复落地: ${[...new Set(dupes)].join("/")}`).toEqual([]);
    }
  });
});
