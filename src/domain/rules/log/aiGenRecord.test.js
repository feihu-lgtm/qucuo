import { describe, expect, it } from "vitest";
import { aiGenCategory, buildAiGenRecord, knownNames } from "./aiGenRecord.js";

const state = {
  time: 30,
  char: { name: "我自己" },
  room: { name: "鱼定村", npcs: [{ name: "苏唐" }, { name: "老孙" }] },
  innerRoomName: "村口",
  roomMap: { 天都镇: { npcs: [{ name: "袁满仓" }] } },
  companionState: { pearl: { label: "珍珠", humanName: "夏明珠", data: { name: "夏明珠" } } },
  varTree: { 角色: { 苏唐: {}, 白: {}, 我自己: {} } },
  proseLineage: [{ b: "root", upTo: 12 }, { b: "fork1", upTo: null }],
};

describe("aiGenRecord", () => {
  it("路由归类：心账、书信、端详、正文；说书润色按标签细分；未登记落「其他」", () => {
    expect(aiGenCategory("ledger.detail")).toBe("心账");
    expect(aiGenCategory("pigeon.reply")).toBe("书信");
    expect(aiGenCategory("food.letter")).toBe("书信");
    expect(aiGenCategory("inspect.describe")).toBe("端详");
    expect(aiGenCategory("turn.main")).toBe("正文");
    expect(aiGenCategory("storyteller.flavor", "端详描写")).toBe("端详");
    expect(aiGenCategory("storyteller.flavor", "斗蛐蛐战报")).toBe("润色");
    expect(aiGenCategory("some.new.route")).toBe("其他");
  });

  it("认识的人：台账、在场、地图缓存、同伴；去掉玩家自己与单字名", () => {
    const names = knownNames(state);
    expect(names).toEqual(expect.arrayContaining(["苏唐", "老孙", "袁满仓", "珍珠", "夏明珠"]));
    expect(names).not.toContain("我自己");
    expect(names).not.toContain("白");
  });

  it("整理成一条记录：时辰、地点、时间线、人名（上下文点名 + 全文扫到）", () => {
    const r = buildAiGenRecord({
      callId: "pigeon.reply", label: "飞鸽回信", ok: true, model: "m1", ms: 1200,
      text: "师兄见字如面，老孙今早又多给了一勺红糖。",
      ctx: { npc: { name: "苏唐" }, state: { huge: "不该进记录" } },
      usage: { prompt_tokens: 300, completion_tokens: 40 },
    }, state, { now: 1797000000000 });
    expect(r).toMatchObject({
      category: "书信", label: "飞鸽回信", route: "pigeon.reply", ok: true, place: "鱼定村·村口",
      turn: 30, branchId: "fork1", tokensIn: 300, tokensOut: 40, model: "m1", ms: 1200,
    });
    expect(r.names).toEqual(["苏唐", "老孙"]);
    expect(r.clock).toMatch(/^第\d+日·.+　第30回合$/);
    expect(r.output).toBe("师兄见字如面，老孙今早又多给了一勺红糖。");
    expect(JSON.stringify(r)).not.toContain("不该进记录");
    expect(r).not.toHaveProperty("input");
  });

  it("超长输出截断并记下原长；失败记报错且脱敏；没输出也没报错的不记", () => {
    const long = buildAiGenRecord({ callId: "turn.main", ok: true, text: "字".repeat(13000) }, state);
    expect(long.output).toHaveLength(12000);
    expect(long.truncated).toBe(13000);
    const failed = buildAiGenRecord({ callId: "ledger.detail", ok: false, text: "", error: "401 bad key sk-abcdefghijklmnopqrstuvwxyz123456" }, state);
    expect(failed.ok).toBe(false);
    expect(failed.error).not.toContain("sk-abcdefghijklmnopqrstuvwxyz123456");
    expect(buildAiGenRecord({ callId: "turn.main", ok: true, text: "  " }, state)).toBeNull();
  });
});
