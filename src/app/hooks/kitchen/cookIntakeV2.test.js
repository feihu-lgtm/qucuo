// PR C3 厨艺前哨接线：前哨判出的功法并进出菜练功与评分；前哨失败照常出菜；等待中切档丢弃；不双记。
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { gameStore, markGameReplaced } from "../../../store/gameStore.js";
import { bindTurnRuntime } from "../../../features/turnRuntime.js";
import { getTurnContext, PHASE, turnMonitor, withTurnContext } from "../../../infra/turnMonitor.js";
import { setMartialV2 } from "../../../domain/rules/combat/martialScale.js";
import { ensureMartialV2 } from "../../../domain/rules/combat/martialMigrateV2.js";
import { narrateCookFire } from "./useCookLineHandlers.js";

vi.mock("../../../copy/loadCopy.js", async () => {
  const { readFileSync } = await import("node:fs");
  return { loadCopy: (name) => readFileSync(`src/copy/${name}`, "utf8") };
});

bindTurnRuntime({ getTurnContext, PHASE, turnMonitor, withTurnContext });

const SWORD = { id: "kf_classic_liangyi", name: "两仪剑法", type: "招式", stage: "入门", active: true };
const draft = (intent) => ({ slots: ["雅江嫩豆腐", "贡措海盐", null, null, null], techniqueId: "炖", cookwareId: null, flavorId: null, intent });
const prep = () => gameStore.setState({
  time: 10 * 24 + 8, room: { name: "鱼定村", npcs: [] }, innerRoomName: "老孙饭馆", flags: [], questProgress: {}, log: [], skills: [SWORD],
  char: ensureMartialV2({ name: "主角", money: 10, special: { 体魄: 6, 根骨: 5, 身法: 7, 悟性: 4 }, hp: [40, 118] }, { isNew: true, skills: [SWORD] }).char,
  inv: [{ name: "雅江嫩豆腐" }, { name: "贡措海盐" }], companionState: {},
  varTree: { 角色: {}, 世界: { 灶艺: {}, 驻灶: { atStove: true, service: "closed", venueId: "laosun_kitchen", district: "鱼定村", innerRoom: "老孙饭馆" } } },
});
const intakeAi = (payload) => ({ chat: vi.fn(async () => ({ text: JSON.stringify(payload), finishReason: "stop" })) });
const narr = async () => ({ ok: true, text: "豆腐汤成了。⟦菜名:清汤豆腐⟧" });
const md = () => gameStore.getState().char.martialDims;

beforeEach(() => { setMartialV2(true); prep(); });
afterEach(() => setMartialV2(false));

describe("厨艺前哨接线", () => {
  it("前哨判出的功法并进练功，系统事实写做法与功法，只记一次", async () => {
    const ai = intakeAi({ read: "炖一锅豆腐", method: "豆腐用掌按碎下锅慢炖", arts: [{ key: "掌法", text: "用掌按碎", confidence: 0.9 }] });
    const beats = [];
    const r = await narrateCookFire({ draft: draft("豆腐先用掌按碎再下锅"), ai, apiCfg: {}, narrateOverride: async (beat) => { beats.push(beat); return narr(); } });
    expect(r.ok).toBe(true);
    expect(ai.chat).toHaveBeenCalledTimes(1);
    expect(md().arts.掌法).toBe(7);
    expect(md().dims.内功).toBe(11);
    expect(beats[0].facts).toContain("这一锅练到");
    expect(beats[0].facts).toContain("掌法");
    expect(beats[0].intent).toBe("豆腐先用掌按碎再下锅");
    expect(gameStore.getState().varTree.世界.练功日志.used).toEqual({ 内功: 1, 掌法: 1 });
  });
  it("出处不是备注原文的功法作废；前哨失败照常出菜，只练技法映射与内功", async () => {
    await narrateCookFire({ draft: draft("小火慢炖"), ai: intakeAi({ read: "", method: "", arts: [{ key: "刀法", text: "切成块", confidence: 0.9 }] }), apiCfg: {}, narrateOverride: narr });
    expect(md().arts.刀法).toBe(7);
    prep();
    const broken = { chat: vi.fn(async () => ({ text: "不是 JSON", finishReason: "stop" })) };
    const r = await narrateCookFire({ draft: draft("小火慢炖"), ai: broken, apiCfg: {}, narrateOverride: narr });
    expect(r.ok).toBe(true);
    expect(md().dims.内功).toBe(11);
  });
  it("没写做法备注不问前哨", async () => {
    const ai = intakeAi({ read: "", method: "", arts: [] });
    await narrateCookFire({ draft: draft(""), ai, apiCfg: {}, narrateOverride: narr });
    expect(ai.chat).not.toHaveBeenCalled();
    expect(md().dims.内功).toBe(11);
  });
  it("前哨等待中切档：整锅丢弃，不扣料、不练功", async () => {
    const ai = { chat: vi.fn(async () => { markGameReplaced(); return { text: JSON.stringify({ read: "", method: "", arts: [] }), finishReason: "stop" }; }) };
    const narrate = vi.fn(narr);
    const r = await narrateCookFire({ draft: draft("小火慢炖"), ai, apiCfg: {}, narrateOverride: narrate });
    expect(r.ok).toBe(false);
    expect(narrate).not.toHaveBeenCalled();
    expect(md().dims.内功).toBe(10);
    expect(gameStore.getState().inv).toHaveLength(2);
  });
});
