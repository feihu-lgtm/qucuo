import { describe, expect, it } from "vitest";
import { formatMeditateStat, mergeRepeatLogs } from "./repeatLogs.js";
import { meditate } from "../../../features/cultivation/logic.js";

const state = (hp) => ({ char: { hp, neigong: 10, special: { 体魄: 5 } }, skills: [], time: 6, pot: 0 });
// 模拟 addLog：能合并就合并，否则照常追加
const push = (log, lines) => mergeRepeatLogs(log, lines) || [...log, ...lines];

describe("连续打坐合并成一行", () => {
  it("连打三回：日志只有头一回的三行，气血行后面续写每回的增量", () => {
    let log = [{ t: "desc", text: "前文" }];
    let hp = [10, 100];
    for (let i = 0; i < 3; i += 1) {
      const result = meditate(state(hp));
      log = push(log, result.logs);
      hp = result.changes.char.hp;
    }
    expect(log.map((l) => l.text)).toEqual([
      "前文",
      "> 打坐运功",
      "  你盘膝调息，气血回转了些。",
      "  气血 10→55（+15 +15 +15）",
    ]);
  });

  it("打到满血：补一句「已无进益余地」，之后再打不再添任何行", () => {
    let log = push([], meditate(state([90, 100])).logs);
    log = push(log, meditate(state([100, 100])).logs);
    const settled = log.map((l) => l.text);
    expect(settled).toEqual([
      "> 打坐运功",
      "  你盘膝调息，气血回转了些。",
      "  气血 90→100（+10）",
      "  你盘膝调息，只觉气血充盈、经络通畅，已无进益余地。",
    ]);
    for (let i = 0; i < 5; i += 1) log = push(log, meditate(state([100, 100])).logs);
    expect(log.map((l) => l.text)).toEqual(settled);
  });

  it("中间隔了别的日志就不合并，另起一组", () => {
    let log = push([], meditate(state([10, 100])).logs);
    log = push(log, [{ t: "cmd", text: "> 四下看看" }, { t: "desc", text: "风很大。" }]);
    log = push(log, meditate(state([25, 100])).logs);
    expect(log.filter((l) => l.t === "cmd")).toHaveLength(3);
    expect(log.at(-1).text).toBe("  气血 25→40（+15）");
  });

  it("没有 repeat 标记的普通日志不受影响", () => {
    expect(mergeRepeatLogs([{ t: "desc", text: "a" }], [{ t: "desc", text: "b" }])).toBeNull();
  });

  it("增量超过 8 回改写成总数，行长不再涨", () => {
    const gains = Array.from({ length: 9 }, () => 3);
    expect(formatMeditateStat({ from: 1, to: 28, gains })).toBe("  气血 1→28（共 9 回 +27）");
  });
});
