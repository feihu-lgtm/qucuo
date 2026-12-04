// v0.24.22：54 侠客预设开局随身装备与入册角色卡同一条落包/上身路径（applyCharacterCard）。
import { describe, expect, it } from "vitest";
import { applyCharacterCard } from "./logic.js";

describe("54 侠客开局装备落包", () => {
  it("兵刃与护身各上身一件，杂物只入包，旧装备同类卸下", () => {
    const carry = [
      { name: "青锋剑", category: "weapon", quality: "绿", slot: "equipment" },
      { name: "粗布衣", category: "armor", quality: "白", slot: "equipment" },
      { name: "青稞酒", category: "misc", quality: "白", slot: "bag" },
    ];
    const { changes, carriedCount } = applyCharacterCard({}, { carry }, "hero_");
    expect(carriedCount).toBe(3);
    const inv = changes.inv([{ name: "木剑", category: "weapon", equipped: true }]);
    const byName = Object.fromEntries(inv.map((i) => [i.name, i]));
    expect(byName.木剑.equipped).toBe(false);
    expect(byName.青锋剑.equipped).toBe(true);
    expect(byName.粗布衣.equipped).toBe(true);
    expect(byName.青稞酒.equipped).toBe(false);
    expect(changes.skills).toBeUndefined();
  });
});
