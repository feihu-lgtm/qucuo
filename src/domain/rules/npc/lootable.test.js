import { describe, expect, it } from "vitest";
import { isLootableCarried } from "./roomNpcs.js";
import { rollBattleLoot } from "./npcGeneration.js";

// 存档实录：冬至·琉璃灯连败两场，随身符第一场以福缘掉落（记 dropped），第二场又从
// 胜利掉落里给了一次；薇霓的随从哑奴（slot: mount）被福缘当物件缴走、又被转送他人。
const DONGZHI = {
  name: "冬至·琉璃灯", id: "pool_oc_adv_dongzhi_liuli", baseAtk: 40, special: { 体魄: 5 },
  carriedItems: [
    { id: "oc1", name: "梅花斗篷", category: "armor", stolen: true },
    { id: "oc2", name: "琉璃灯随身符", category: "accessory", dropped: true, stolen: false },
    { id: "mount", name: "阿白", slot: "mount", stolen: false },
  ],
};

describe("切磋可掉落口径", () => {
  it("已偷走、已掉落、随从坐骑都不可掉", () => {
    expect(isLootableCarried({ name: "梅花斗篷", stolen: true })).toBe(false);
    expect(isLootableCarried({ name: "琉璃灯随身符", dropped: true })).toBe(false);
    expect(isLootableCarried({ name: "哑奴", slot: "mount" })).toBe(false);
    expect(isLootableCarried({ name: "油纸包着的干粮" })).toBe(true);
  });

  it("冬至第二场：随身符已掉过、斗篷已拿走、阿白是随从——胜利掉落不再给任何物件", () => {
    for (let i = 0; i < 50; i++) expect(rollBattleLoot(DONGZHI).droppedItem).toBe(null);
  });
});
