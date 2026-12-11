import { describe, expect, it } from "vitest";
import { scrubLogEntries } from "./logTypes.js";

// 读档时剔掉旧版首字超时垫的预制过渡句（带 timeoutFallback 标记），其余日志原样保留。
describe("scrubLogEntries 剔除残留的预制过渡句", () => {
  it("带 timeoutFallback 的行被剔掉，正常行保留、顺序不变", () => {
    const log = [
      { t: "cmd", text: "> 溪边借灶" },
      { t: "desc", text: "  老猎户抬眼看你，似在等你把话说完。", timeoutFallback: true },
      { t: "desc", text: "  灶膛里的火噼啪作响。" },
    ];
    expect(scrubLogEntries(log)).toEqual([log[0], log[2]]);
  });

  it("没有可疑内容时返回同一个数组", () => {
    const log = [{ t: "desc", text: "  风雪。" }];
    expect(scrubLogEntries(log)).toBe(log);
  });
});
