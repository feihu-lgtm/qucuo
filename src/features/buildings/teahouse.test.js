// 茶馆听掌柜：不预制一个字——只把此刻真有的风声交给说书人（forcedEvent），玩家动作那一行也只记事实。
import { describe, expect, it } from "vitest";
import { listenToRumor, teahouseFacts, teahouseForcedEvent } from "./study.js";
import { commissionBoard } from "../../domain/rules/quests/radiantCommission.js";

const st = (over = {}) => ({ room: { name: "打箭炉" }, time: 0, flags: [], varTree: {}, char: { money: 50, special: { 智谋: 5 } }, ...over });

describe("茶馆", () => {
  it("交给说书人的只有真风声：界面挑好的传闻时事，加本地告示栏上真有人托的事", () => {
    const f = teahouseFacts(st(), ["雅江渡口昨夜翻了一条盐船", "", "黑风寨游骑到了大草甸"]);
    expect(f.facts).toEqual(["雅江渡口昨夜翻了一条盐船", "黑风寨游骑到了大草甸"]);
    const board = commissionBoard({ district: "打箭炉", time: 0 });
    expect(f.asks[0].startsWith(board[0].giver)).toBe(true);
    const ev = teahouseForcedEvent(f, 5);
    expect(ev).toContain("掌柜只许从中挑一两条说，不许编出这里没有的消息、人和事");
    expect(ev).toContain("· 雅江渡口昨夜翻了一条盐船");
    expect(ev).toContain(`· 有人托事：${board[0].giver}`);
  });

  it("智谋 6 起多交局势剩余天数、8 起再交背后原委——都是事实，不是台词", () => {
    const varTree = { 世界: { 据点局势: { 打箭炉: [{ id: "x", expireDay: 4 }] } } };
    const f = teahouseFacts(st({ varTree, char: { money: 50, special: { 智谋: 7 } } }), []);
    expect(f.secret).toEqual(["眼下这阵势约莫还得4天才散"]);
    expect(teahouseForcedEvent(f, 5)).toContain("玩家智谋7，掌柜会压低嗓子多透一句底");
  });

  it("什么风声都没有也照样能听，只交「眼下没什么新鲜风声」这一事实；玩家动作那一行不带任何引号台词", () => {
    const r = listenToRumor(st({ room: { name: "无此地" } }), [], 5);
    expect(r.changes.char({ money: 50 }).money).toBe(45);
    expect(r.settle).toBe("在茶馆花5两，听掌柜说几句本地风声");
    expect(r.settle).not.toMatch(/「/);
    expect(r.settleOptions.displayCmd).toBe("听掌柜说几句");
    expect(r.settleOptions.forcedEvent).toContain("眼下本地没有什么新鲜风声");
  });
});
