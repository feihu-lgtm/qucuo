import { describe, expect, it } from "vitest";
import { addLog } from "./gameRuntime.js";
import { gameActions, gameStore } from "../../store/gameStore.js";
import { meditate } from "../../features/cultivation/logic.js";

describe("打坐经 addLog 总闸落日志", () => {
  it("连打三回：主栏日志只涨头一回的三行，时辰不动", () => {
    gameActions.setLog(() => []);
    const time = gameStore.getState().time;
    let hp = [10, 100];
    for (let i = 0; i < 3; i += 1) {
      const result = meditate({ char: { hp, neigong: 10, special: { 体魄: 5 } }, skills: [], time });
      expect(result.changes.time).toBeUndefined();
      addLog(result.logs);
      hp = result.changes.char.hp;
    }
    const log = gameStore.getState().log;
    expect(log).toHaveLength(3);
    expect(log.at(-1).text).toBe("  气血 10→55");
    expect(log.at(-1).repeat.count).toBe(3);
    expect(log.every((l) => l.turn === time)).toBe(true);
  });
});
