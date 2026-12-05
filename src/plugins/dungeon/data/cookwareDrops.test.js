// COOK-1 锅具谱：机关笼、仿青铜鼎由对应地宫首领必掉（锅具谱 dungeon 登记 → 地宫首领 guaranteedLoot）。
import { describe, expect, it } from "vitest";
import { COOKWARE } from "../../../domain/rules/economy/cooking.js";
import { buildCombatNpc } from "../../../domain/rules/dungeon/internal.js";
import { rollBattleLoot } from "../../../domain/rules/npc/npcGeneration.js";
import { GUIXU_BRONZE_PALACE_CONFIG } from "./gridDungeonsB.js";
import { TANGMEN_TIANJI_CONFIG } from "./gridDungeonsC.js";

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
