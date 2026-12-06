// COOK-1 锅具谱：机关笼、仿青铜鼎由对应地宫首领必掉（锅具谱 dungeon 登记 → 地宫首领 guaranteedLoot）。
import { describe, expect, it } from "vitest";
import { COOKWARE } from "../../../domain/rules/economy/cooking.js";
import { buildCombatNpc } from "../../../domain/rules/dungeon/internal.js";
import { rollBattleLoot } from "../../../domain/rules/npc/npcGeneration.js";
import { GUIXU_BRONZE_PALACE_CONFIG } from "./gridDungeonsB.js";
import { TANGMEN_TIANJI_CONFIG } from "./gridDungeonsC.js";
import { DUANAN_POST_CONFIG, JINGGUAN_GHOST_MARKET_CONFIG } from "./gridDungeonsA.js";
import { rollChestRewards } from "../../../domain/rules/dungeon/mapRun.js";

const DUNGEONS = { 唐门天机阁: TANGMEN_TIANJI_CONFIG, 归墟青铜宫: GUIXU_BRONZE_PALACE_CONFIG };

describe("COOK-1 地宫首领必掉锅具", () => {
  it("登记了 dungeon 的锅，打赢对应首领必掉", () => {
    const pots = COOKWARE.filter((c) => c.dungeon);
    expect(pots.map((c) => c.id).sort()).toEqual(["jiguanlong", "qingtongding"]);
    for (const pot of pots) {
      const cfg = DUNGEONS[pot.dungeon];
      expect(cfg?.displayName).toBe(pot.dungeon);
      const loot = rollBattleLoot(buildCombatNpc(cfg.boss, "t"));
      expect(loot.guaranteedLoot.map((i) => i.name)).toContain(pot.name);
    }
  });
});

describe("COOK-1 地宫铁箱唯一掉锅", () => {
  const cases = [[DUANAN_POST_CONFIG, "跑马会炭烤架", "kaojia"], [JINGGUAN_GHOST_MARKET_CONFIG, "锦官城珐琅砂锅", "falan"]];

  it("铁箱池里有对应的锅，且标了全图唯一旗", () => {
    for (const [cfg, name, id] of cases) {
      const entry = cfg.chestPools.iron.items.find((i) => i.name === name);
      expect(entry?.onceFlag).toBe(`cookware_found_${id}`);
    }
  });

  it("已得过、身上有或本趟开出过，就不再从铁箱开出", () => {
    for (const [cfg, name, id] of cases) {
      const opened = (opts) => {
        const seen = new Set();
        for (let i = 0; i < 80; i += 1) {
          for (const it of rollChestRewards("iron", cfg, { seed: `s${i}`, ...opts }).items) seen.add(it.name);
        }
        return seen;
      };
      expect(opened({}).has(name)).toBe(true);
      expect(opened({ playerFlags: [`cookware_found_${id}`] }).has(name)).toBe(false);
      expect(opened({ playerInv: [{ name }] }).has(name)).toBe(false);
      expect(opened({ lootItems: [{ name }] }).has(name)).toBe(false);
    }
  });
});
