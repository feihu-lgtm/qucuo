// CACHE-1~2：静态系统前缀字节冻结、动态块隔离、Anthropic/Gemini 缓存标记与命中透传
import { describe, expect, it } from "vitest";
import { buildSysBase } from "../domain/rules/prompt/sysBase.js";
import { QUCUO_PRESET } from "../domain/data/presets/qucuo.js";
import {
  mergeStreamUsage, normalizeCacheUsage, prefixFingerprint, splitHistoryAnchor, staticPrefixText,
} from "./promptCache.js";
import { buildAnthropicRequest, buildGeminiRequest } from "./apiTransport.js";
import { buildHistBlock, histWindowPlan } from "../domain/rules/memory/histWindow.js";

const NARRATOR = { stage: "NORMAL", affection: 20 };
const sys = (scope, { input = "", reply = "", npcLore = "", opts = {} } = {}) => buildSysBase(
  220, NARRATOR, QUCUO_PRESET.scenario, null, false, npcLore, false, scope,
  { playerName: "少侠", gateCtx: { userInput: input, lastReply: reply }, ...opts },
);

describe("CACHE-1 静态系统前缀字节级冻结", () => {
  it("回合类型（移动/对话/全量/结算）切换，系统前缀逐字节不变", () => {
    const texts = ["move", "talk", "full", "settle"].map((scope) => staticPrefixText(sys(scope).sysBlocks));
    expect(new Set(texts).size).toBe(1);
    expect(new Set(texts.map(prefixFingerprint)).size).toBe(1);
  });

  it("玩家输入、上一轮回复、在场人物人设变化，系统前缀不变；变化全落在动态块", () => {
    const a = sys("full", { input: "去熊山口打猎", npcLore: "【在场】老孙：饭馆掌柜" });
    const b = sys("full", { input: "进喇嘛庙煨桑", reply: "雪豹蹭了蹭你的手", npcLore: "【在场】卓嘎：喇嘛庙香客" });
    expect(staticPrefixText(a.sysBlocks)).toBe(staticPrefixText(b.sysBlocks));
    const prefix = staticPrefixText(a.sysBlocks);
    for (const dyn of ["老孙：饭馆掌柜", "卓嘎：喇嘛庙香客"]) expect(prefix).not.toContain(dyn);
    expect(a.dynBlocks.npcLore).toContain("老孙");
    expect(b.dynBlocks.npcLore).toContain("卓嘎");
  });

  it("蓝灯基底按原文顺序整段在前缀里，绿灯专项段只进动态块", () => {
    const { sysBlocks, dynBlocks } = sys("move");
    const scenario = sysBlocks.find((b) => b.tavernBlock === "scenario").content;
    expect(scenario.length).toBeGreaterThan(0);
    for (const para of (dynBlocks.scenarioLit || "").split(/\n\s*\n/).filter((s) => s.trim())) {
      expect(scenario).not.toContain(para.trim());
    }
  });
});

describe("CACHE-2 断点与动态块分段", () => {
  const history = "[前情提要]（更早发生的事）\n甲到了鱼定村。\n\n[近期前情]（承接）\n乙进了饭馆。\n\n[最近对话]（原文）\n[玩家] 来碗面";
  const messages = [
    { role: "user", content: history },
    { role: "user", content: "【本刻舞台余光】老孙在擦桌子" },
    { role: "user", content: "处理最新命令。" },
  ];
  const sysBlocks = [{ role: "system", content: "引擎身份" }, { role: "system", content: "世界观蓝灯基底" }];

  it("历史锚段切分：只有 [前情提要] 段可缓存", () => {
    expect(splitHistoryAnchor(history)).toEqual({ anchor: "[前情提要]（更早发生的事）\n甲到了鱼定村。", tail: history.slice(history.indexOf("\n\n[近期前情]")) });
    expect(splitHistoryAnchor("[最近对话] 只有近况")).toBeNull();
  });

  it("Anthropic：断点只打在系统前缀末尾与 [前情提要] 锚段末尾，动态块与最新指令不打标", () => {
    const cfg = { provider: "anthropic", apiType: "anthropic", model: "claude-sonnet-4-5", apiKey: "k", maxTokens: 800 };
    const { body } = buildAnthropicRequest(cfg, sysBlocks, messages);
    expect(body.system.map((b) => !!b.cache_control)).toEqual([false, true]);
    const first = body.messages[0].content;
    expect(first[0]).toMatchObject({ text: expect.stringMatching(/^\[前情提要\]/), cache_control: { type: "ephemeral" } });
    expect(first[1].cache_control).toBeUndefined();
    const marks = JSON.stringify(body.messages).match(/cache_control/g) || [];
    expect(marks.length).toBe(1);
    expect(JSON.stringify(body.messages)).toContain("本刻舞台余光");
  });

  it("Gemini：systemInstruction 只含静态前缀、回合间逐字节不变；动态块只在 contents 里", () => {
    const cfg = { provider: "gemini", apiType: "gemini", model: "gemini-2.5-pro", apiKey: "k", maxTokens: 800 };
    const r1 = buildGeminiRequest(cfg, sysBlocks, messages);
    const r2 = buildGeminiRequest(cfg, sysBlocks, [messages[0], { role: "user", content: "【本刻舞台余光】卓嘎在煨桑" }, messages[2]]);
    const si = (r) => JSON.stringify(r.body.systemInstruction);
    expect(si(r1)).toBe(si(r2));
    expect(si(r1)).not.toContain("舞台余光");
    expect(JSON.stringify(r1.body.contents)).toContain("老孙在擦桌子");
  });
});

describe("CACHE-2 历史锚段：对话轮与全量轮交替、历史增长时锚段逐字节稳定", () => {
  const convo = (n) => Array.from({ length: n }, (_, i) => (i % 2
    ? { role: "assistant", content: "{}", memory: `第${i}回合：甲在鱼定村办了第${i}件事`, room: "鱼定村" }
    : { role: "user", content: `玩家第${i}句` }));
  const anchorOf = (n, isTalk) => {
    const plan = histWindowPlan(n, { contextWindow: 16, isTalk });
    const block = buildHistBlock(convo(n).slice(plan.start), plan.opts);
    return splitHistoryAnchor(block)?.anchor ?? null;
  };

  it("同一长度下，对话轮与全量轮的 [前情提要] 锚段完全一致", () => {
    for (let n = 20; n <= 80; n += 1) expect(anchorOf(n, true), `n=${n}`).toBe(anchorOf(n, false));
  });

  it("历史增长时锚段只在同一 epoch 边界换段：每 12 条至多换一次", () => {
    let changes = 0;
    for (let n = 31; n <= 80; n += 1) if (anchorOf(n, false) !== anchorOf(n - 1, false)) changes += 1;
    expect(changes).toBeLessThanOrEqual(Math.ceil(50 / 12));
    expect(anchorOf(40, false)).toBe(anchorOf(41, false));
  });

  it("append-only 连续奇长度全量回合（29→31→33…）：跨过旧的两道门槛也绝不连续两回合换锚段", () => {
    const lens = Array.from({ length: 30 }, (_, i) => 21 + i * 2); // 21,23,…,79：每回合追加一问一答
    const changed = lens.slice(1).map((n, i) => anchorOf(n, false) !== anchorOf(lens[i], false));
    for (let i = 1; i < changed.length; i += 1) expect(changed[i] && changed[i - 1], `len=${lens[i + 1]}`).toBe(false);
    // 每 6 回合（12 条）一个周期，周期内至多换一次
    for (let i = 0; i + 6 <= changed.length; i += 1) expect(changed.slice(i, i + 6).filter(Boolean).length).toBeLessThanOrEqual(1);
    // 旧实现在 29→31→33 连续两次换段，这里锚段在 29、31 之间换一次后，31 与 33 一致
    expect(anchorOf(31, false)).toBe(anchorOf(33, false));
  });

  it("[近期前情] 有确定性字数份额：真实地点标签、长摘要在窗口边界处合计不超预算，且尾段长短不挤占锚段", () => {
    const longConvo = (n) => Array.from({ length: n }, (_, i) => (i % 2
      ? { role: "assistant", content: "{}", memory: `第${i}回合：甲在老孙饭馆与才旦对饮，谈起熊山口狼群夜里下山叼走了牧户的羊，约定明日一同进山查看`, room: "鱼定村", innerRoomName: "老孙饭馆" }
      : { role: "user", content: `玩家第${i}句：我们明天一早就从鱼定村出发去熊山口看看狼群的踪迹好不好` }));
    const blockAt = (n) => { const p = histWindowPlan(n, { contextWindow: 16 }); return buildHistBlock(longConvo(n).slice(p.start), p.opts); };
    const summaryChars = (block) => block.split("[最近对话]")[0].split("\n")
      .filter((l) => l.startsWith("[幕址:") || l.startsWith("[玩家]") || l.startsWith("[引擎]")).reduce((sum, l) => sum + l.length, 0);
    for (const n of [29, 30, 31, 35, 40, 41]) expect(summaryChars(blockAt(n)), `n=${n}`).toBeLessThanOrEqual(1200);
    const recentOf = (n) => blockAt(n).split("[近期前情]")[1]?.split("[最近对话]")[0] || "";
    expect(recentOf(41).replace(/[^\n]/g, "").length).toBeGreaterThan(0);
    expect(recentOf(41).length).toBeLessThanOrEqual(Math.round(1200 * 0.4) + 200);
    // 同一 epoch 内尾段在长（29 → 39），锚段不受影响
    const anchor = (n) => splitHistoryAnchor(blockAt(n))?.anchor;
    expect(anchor(31)).toBe(anchor(39));
    expect(anchor(31)).toMatch(/\[幕址:鱼定村·老孙饭馆\]/);
  });

  it("首个锚段形成前：[近期前情] 享有整份预算，480 到 1200 字之间的摘要全数保留", () => {
    const early = Array.from({ length: 15 }, (_, i) => (i % 2
      ? { role: "assistant", content: "{}", memory: `第${i}回合：甲在老孙饭馆与才旦对饮，说起熊山口狼群夜里下山叼走牧户的羊，两人约定明早带上猎犬一同进山查看`, room: "鱼定村", innerRoomName: "老孙饭馆" }
      : { role: "user", content: `玩家第${i}句：明早一同去熊山口看看狼群的踪迹吧` }));
    const plan = histWindowPlan(early.length, { contextWindow: 16 });
    expect(plan.opts.anchorLen).toBe(0);
    const block = buildHistBlock(early.slice(plan.start), plan.opts);
    expect(block).not.toContain("[前情提要]");
    const recentLines = block.split("[近期前情]")[1].split("[最近对话]")[0].split("\n").filter((l) => l.startsWith("[幕址:") || l.startsWith("[玩家]"));
    const chars = recentLines.reduce((sum, l) => sum + l.length, 0);
    expect(chars).toBeGreaterThan(480);
    expect(chars).toBeLessThanOrEqual(1200);
    expect(recentLines.length).toBe(early.length - 4); // 除最近 2 对原文外，全部摘要都在
  });

  it("换段瞬间窗口不缩水：contextWindow=28 时任意长度 len − start ≥ min(len, 28)", () => {
    for (let n = 1; n <= 120; n += 1) {
      const { start } = histWindowPlan(n, { contextWindow: 28 });
      expect(n - start, `len=${n}`).toBeGreaterThanOrEqual(Math.min(n, 28));
    }
    for (const n of [31, 33]) expect(n - histWindowPlan(n, { contextWindow: 28 }).start).toBeGreaterThanOrEqual(28);
    for (let n = 1; n <= 120; n += 1) expect(n - histWindowPlan(n, { contextWindow: 16 }).start).toBeGreaterThanOrEqual(Math.min(n, 20));
  });

  it("结算短窗不设锚步", () => {
    expect(histWindowPlan(40, { isSettle: true }).opts.anchorStep).toBeUndefined();
  });
});

describe("CACHE-2 命中观测归一与流式透传", () => {
  it("三家用量字段归一：读命中、写入、输入总量", () => {
    expect(normalizeCacheUsage({ input_tokens: 200, cache_read_input_tokens: 3000, cache_creation_input_tokens: 500 }))
      .toEqual({ cachedTokens: 3000, cacheWriteTokens: 500, promptTokens: 3700 });
    expect(normalizeCacheUsage({ promptTokenCount: 4000, cachedContentTokenCount: 2048 }))
      .toEqual({ cachedTokens: 2048, cacheWriteTokens: 0, promptTokens: 4000 });
    expect(normalizeCacheUsage({ prompt_tokens: 5000, prompt_tokens_details: { cached_tokens: 4096 } }))
      .toEqual({ cachedTokens: 4096, cacheWriteTokens: 0, promptTokens: 5000 });
    expect(normalizeCacheUsage(null)).toEqual({ cachedTokens: 0, cacheWriteTokens: 0, promptTokens: 0 });
  });

  it("Anthropic 流式：message_delta 缺字段或给 0 时，不冲掉 message_start 的命中数", () => {
    let usage = mergeStreamUsage(undefined, { input_tokens: 120, cache_read_input_tokens: 3000, cache_creation_input_tokens: 0 });
    usage = mergeStreamUsage(usage, { output_tokens: 240, cache_read_input_tokens: 0, input_tokens: null });
    expect(usage).toMatchObject({ input_tokens: 120, cache_read_input_tokens: 3000, output_tokens: 240 });
  });

  it("前缀指纹稳定且对一字之差敏感", () => {
    expect(prefixFingerprint("引擎身份")).toBe(prefixFingerprint("引擎身份"));
    expect(prefixFingerprint("引擎身份")).not.toBe(prefixFingerprint("引擎身分"));
    expect(prefixFingerprint("")).toMatch(/^[0-9a-f]{8}$/);
  });
});
