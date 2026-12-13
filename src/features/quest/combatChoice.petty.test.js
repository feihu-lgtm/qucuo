// 差役这类跑腿当差的小角色品阶最高到绿；没配立绘的差役借巡丁路人像。
import { describe, expect, it } from "vitest";
import { buildQuestFoe } from "./combatChoice.js";

describe("任务战斗对手·小角色封顶", () => {
  it("土司府差役写了紫档也压回绿档，并配上路人立绘", () => {
    const foe = buildQuestFoe({ flag: "t", combatNpc: { name: "土司府差役", levelCap: 3 } }, 1);
    expect(foe.levelCap).toBe(1);
    expect(foe.passerArt).toBe("passer-manor-patrol");
  });
  it("非小角色不受影响", () => {
    const foe = buildQuestFoe({ flag: "t", combatNpc: { name: "银灰独眼狼王", levelCap: 3 } }, 1);
    expect(foe.levelCap).toBe(3);
    expect(foe.passerArt).toBeUndefined();
  });
});
