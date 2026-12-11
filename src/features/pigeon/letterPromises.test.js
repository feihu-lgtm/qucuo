// 7.26 书信约定落成真约会与事实；回礼按性情。
import { describe, expect, it } from "vitest";
import { fallbackReturnGift, isPoliteNpc, parsePromise, promiseFromLetter } from "./letterPromises.js";
import { applyPigeonReply } from "./logic.js";

const baseState = (over = {}) => ({
  time: 30, char: { name: "少侠", pigeons: 3 }, room: { name: "鱼定村", npcs: [] }, flags: [], inv: [], questProgress: {},
  varTree: { 角色: {}, 世界: {} }, ...over,
});

describe("parsePromise", () => {
  it("解析约定标记并从正文剥掉", () => {
    const r = parsePromise("后日溪边一叙。\n⟦约:鱼定村·溪边小屋|2|看新做的机关鸟⟧");
    expect(r.meet).toEqual({ place: "鱼定村·溪边小屋", days: 2, matter: "看新做的机关鸟" });
    expect(r.cleaned).toBe("后日溪边一叙。");
    expect(parsePromise("⟦约:鱼定村|明日|喝茶⟧").meet.days).toBe(1);
    expect(parsePromise("只是问候。").meet).toBeNull();
  });
});

describe("promiseFromLetter", () => {
  it("落成一条已答应的约会（NPC 发起）+ 事实 + 已记下提示，并写明内层房", () => {
    const p = promiseFromLetter(baseState(), "元朵朵", { place: "鱼定村", days: 1, matter: "帮忙搬货" });
    expect(p.entry).toMatchObject({ npcName: "元朵朵", district: "鱼定村", inner: "村口", status: "pending", answer: "accept", origin: "letter", matter: "帮忙搬货", arriveAt: 54 });
    const tree = p.varTree({ 世界: {} });
    expect(tree.世界.约会).toHaveLength(1);
    expect(p.fact.摘要).toContain("元朵朵在信里约你");
    expect(p.fact.摘要).toContain("鱼定村·村口");
    expect(p.fact.摘要).toContain("帮忙搬货");
    expect(p.logs[0].text).toContain("约定已记下");
    expect(p.logs[0].text).toContain("鱼定村·村口");
    expect(p.logs[0].text).toContain("提前一个时辰到场，等你一日");
  });

  it("标记省掉房间时先从正文补抓可达内层房，抓不到则落到据点锚点房", () => {
    const pText = promiseFromLetter(baseState(), "鹤鸣皋", {
      place: "鱼定村",
      days: 0,
      matter: "同往喇嘛庙探查巡逻队消息",
      letterText: "若有意，今日晌午不妨在老孙饭馆稍聚，同往喇嘛庙山路一行。",
    });
    expect(pText.entry.inner).toBe("老孙饭馆");
    expect(pText.logs[0].text).toContain("鱼定村·老孙饭馆");

    const pAnchor = promiseFromLetter(baseState(), "鹤鸣皋", {
      place: "鱼定村·喇嘛庙山路",
      days: 0,
      matter: "探查消息",
      letterText: "今日晌午一聚。",
    });
    expect(pAnchor.entry.inner).toBe("村口");
    expect(pAnchor.logs[0].text).toContain("鱼定村·村口");
  });

  it("标记省略或写错内层房时，优先从正文抓该据点可达内层房，否则落成锚点房", () => {
    const fromBody = promiseFromLetter(baseState(), "元朵朵", {
      place: "鱼定村·不存在的亭子",
      days: 0,
      matter: "吃顿便饭",
      letterText: "今日晌午不妨在老孙饭馆稍聚，我请你喝碗热汤。",
    });
    expect(fromBody.entry).toMatchObject({ district: "鱼定村", inner: "老孙饭馆" });
    expect(fromBody.logs[0].text).toContain("鱼定村·老孙饭馆");

    const toAnchor = promiseFromLetter(baseState(), "元朵朵", {
      place: "鱼定村",
      days: 0,
      matter: "聊聊近况",
      letterText: "今日抽空见一面吧。",
    });
    expect(toAnchor.entry).toMatchObject({ district: "鱼定村", inner: "村口" });
    expect(toAnchor.logs[0].text).toContain("鱼定村·村口");
  });

  it("地名写错退回写信人所在据点；已有约在身不再叠约", () => {
    const st = baseState();
    expect(promiseFromLetter(st, "元朵朵", { place: "不存在的城", days: 0, matter: "" }).entry.district).toBe("鱼定村");
    const busy = baseState({ varTree: { 世界: { 约会: [{ npcName: "元朵朵", status: "pending" }] } } });
    expect(promiseFromLetter(busy, "元朵朵", { place: "鱼定村", days: 1, matter: "" })).toBeNull();
  });
});

describe("回礼按性情", () => {
  it("知礼与否", () => {
    expect(isPoliteNpc({ archetype: "gentle" })).toBe(true);
    expect(isPoliteNpc({ archetype: "proud" })).toBe(false);
    expect(isPoliteNpc({})).toBe(true);
  });

  it("没有随身杂物就不凭空造回礼", () => {
    expect(fallbackReturnGift(baseState(), "查无此人")).toBeNull();
  });

  it("回信：信里约的事落成约会、写进事实，提示已记下", () => {
    const letter = { id: "L1", npcName: "元朵朵", arriveTime: 40, giftName: null };
    const res = applyPigeonReply(baseState(), letter, "明日来万事屋帮我搬货。⟦好感2⟧\n⟦约:鱼定村|1|帮忙搬货⟧");
    const tree = res.changes.varTree({ 角色: { 元朵朵: { 好感度: 20 } }, 世界: { 飞鸽待回: [letter] } });
    expect(tree.世界.约会.at(-1)).toMatchObject({ npcName: "元朵朵", origin: "letter", matter: "帮忙搬货" });
    expect(res.logs.some((l) => l.text.includes("约定已记下"))).toBe(true);
    expect(res.logs.some((l) => (l.letterBody || "").includes("⟦"))).toBe(false);
  });
});
