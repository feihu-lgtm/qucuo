import { describe, expect, it } from "vitest";
import { mergeRepeatLogs, repeatStack } from "../../domain/rules/log/repeatLogs.js";
import { meditate } from "./logic.js";

const state = (hp) => ({ char: { hp, neigong: 10, special: { 体魄: 5 } }, skills: [], time: 6, pot: 0 });
// 模拟 addLog：能合并就合并，否则照常追加
const push = (log, lines) => mergeRepeatLogs(log, lines) || [...log, ...lines];

describe("连续打坐合并成一行", () => {
  it("头一回不叠徽标；连打三回日志仍是三行，行尾叠到 +2，气血终值跟着走", () => {
    let log = [{ t: "desc", text: "前文" }];
    let hp = [10, 100];
    const stacks = [];
    for (let i = 0; i < 3; i += 1) {
      const result = meditate(state(hp));
      log = push(log, result.logs);
      hp = result.changes.char.hp;
      stacks.push(repeatStack(log.at(-1)));
    }
    expect(stacks).toEqual([0, 1, 2]);
    expect(log.map((l) => l.text)).toEqual([
      "前文",
      "> 打坐运功",
      "  你盘膝调息，气血回转了些。",
      "  气血 10→55",
    ]);
  });

  it("打满之后接着打：不冒新行，只是徽标继续叠", () => {
    let log = push([], meditate(state([90, 100])).logs);
    for (let i = 0; i < 3; i += 1) log = push(log, meditate(state([100, 100])).logs);
    expect(log.map((l) => l.text)).toEqual([
      "> 打坐运功",
      "  你盘膝调息，气血回转了些。",
      "  气血 90→100",
    ]);
    expect(repeatStack(log.at(-1))).toBe(3);
  });

  it("一上来就是满血：只落一回「已无进益余地」，再打不再添行", () => {
    let log = push([], meditate(state([100, 100])).logs);
    const settled = log.map((l) => l.text);
    for (let i = 0; i < 5; i += 1) log = push(log, meditate(state([100, 100])).logs);
    expect(log.map((l) => l.text)).toEqual(settled);
    expect(settled).toHaveLength(2);
  });

  it("中间隔了别的日志就不合并，另起一组、徽标从头算", () => {
    let log = push([], meditate(state([10, 100])).logs);
    log = push(log, [{ t: "cmd", text: "> 四下看看" }, { t: "desc", text: "风很大。" }]);
    log = push(log, meditate(state([25, 100])).logs);
    expect(log.filter((l) => l.t === "cmd")).toHaveLength(3);
    expect(log.at(-1).text).toBe("  气血 25→40");
    expect(repeatStack(log.at(-1))).toBe(0);
  });

  it("没有 repeat 标记的普通日志不受影响", () => {
    expect(mergeRepeatLogs([{ t: "desc", text: "a" }], [{ t: "desc", text: "b" }])).toBeNull();
    expect(repeatStack({ t: "stat", text: "  气血 1→2" })).toBe(0);
  });
});
