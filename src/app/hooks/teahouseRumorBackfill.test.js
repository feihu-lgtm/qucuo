// Devin Review #989 回归：茶馆付钱听的风声走后台补写时，原先只把「听掌柜说几句」这一行交给说书人，
// 买到的消息丢了。现在由结算选项 narrationContext 带进描写请求。
import { describe, expect, it, vi } from "vitest";
import { listenToRumor } from "../../features/buildings/study.js";
import { settleInBackground } from "./settleBackfill.js";

describe("Devin Review #989：茶馆付钱买的风声交到说书人手上", () => {
  it("后台补写的描写请求里带着掌柜要说的风声与智谋透的底", async () => {
    const state = {
      room: { name: "打箭炉", npcs: [] }, time: 240, flags: [], questProgress: {}, inv: [],
      char: { money: 20, special: { 智谋: 8 } },
      varTree: { 世界: { 据点局势: { 打箭炉: [{ id: "sit_x", expireDay: 14 }] } } },
    };
    const res = listenToRumor(state, ["马帮在折多山口折了两匹骡子"], 5);
    expect(res.settleOptions.narrationContext).toContain("马帮在折多山口折了两匹骡子");
    expect(res.settleOptions.narrationContext).toContain("还得4天才散");
    const ask = vi.fn(async () => "掌柜压低嗓子说了几句。");
    await settleInBackground(res.settle, res.settleOptions, {
      addLog: () => {}, setLog: () => {}, setTime: () => {}, setConvo: () => {}, setVarTree: () => {}, jotNote: () => {}, noteAction: () => {},
      getState: () => state, ask, canAsk: () => true,
    });
    const user = ask.mock.calls[0][1];
    expect(user).toContain("马帮在折多山口折了两匹骡子");
    expect(user).toContain("还得4天才散");
  });
});

