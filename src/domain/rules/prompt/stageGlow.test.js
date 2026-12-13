// STAGE-1【本刻舞台余光】与 11 号位共享字数预算。
import { describe, expect, it } from "vitest";
import {
  applyDynamicInjectBudget, buildStageGlowBlock, DYNAMIC_BLOCK_PRIORITY, DYNAMIC_INJECT_BUDGET_CHARS, STAGE_GLOW_MAX_LINES,
} from "./stageGlow.js";

const room = { name: "鱼定村" };
const pairLast = (over = {}) => ({ turn: 100, room: "鱼定村", inner: "村口", outcome: "阿甲与阿乙拼桌叙旧——两人关系又近了半分（既成事实，不得推翻成冲突）", ...over });
const mk = (world, over = {}) => ({ varTree: { 世界: world }, time: 100, room, innerRoomName: "村口", ...over });

describe("buildStageGlowBlock", () => {
  it("同屋微互动：同房、本拍或上一拍才注入；块头写明可写可不写、不得改事实、不得离场", () => {
    const block = buildStageGlowBlock(mk({ 微戏: { lastTurn: 100, last: pairLast() } }));
    expect(block.split("\n")[0]).toBe("【本刻舞台余光】（可写可不写，写则一笔带过；不得改动下列事实，不得让其中人物离场）");
    expect(block).toContain("阿甲与阿乙拼桌叙旧");
    expect(buildStageGlowBlock(mk({ 微戏: { last: pairLast({ turn: 99 }) } }))).toContain("阿甲与阿乙");
    for (const stale of [pairLast({ turn: 98 }), pairLast({ room: "打箭炉" }), pairLast({ inner: "老孙饭馆" })]) {
      expect(buildStageGlowBlock(mk({ 微戏: { last: stale } }))).toBe("");
    }
  });

  it("游走侠客本拍或上一拍落脚本据点才注入；开局 since:0 与旧落脚者不算", () => {
    const world = { 游走册: { 隔壁客: { at: "鱼定村", inner: "老孙饭馆", since: 100 }, 沙里飞: { at: "鱼定村", inner: "村口", since: 100 }, 老刀: { at: "鱼定村", since: 40 }, 野狐: { at: "鱼定村", since: 0 }, 远客: { at: "打箭炉", since: 100 } } };
    const block = buildStageGlowBlock(mk(world));
    expect(block).toContain("沙里飞打外乡远路而来，在此地落脚。");
    expect(block).not.toContain("隔壁客"); // 落在本据点别的房间，玩家看不见
    expect(block).not.toMatch(/老刀|野狐|远客/);
  });

  it("最多 2 行，微互动优先；无事实或无房间时零注入", () => {
    const world = { 微戏: { last: pairLast() }, 游走册: { 甲: { at: "鱼定村", inner: "村口", since: 100 }, 乙: { at: "鱼定村", inner: "村口", since: 100 } } };
    const lines = buildStageGlowBlock(mk(world)).split("\n").slice(1);
    expect(lines).toHaveLength(STAGE_GLOW_MAX_LINES);
    expect(lines[0]).toContain("阿甲与阿乙");
    expect(buildStageGlowBlock(mk({}))).toBe("");
    expect(buildStageGlowBlock(mk(world, { room: null }))).toBe("");
  });
});

describe("applyDynamicInjectBudget", () => {
  const block = (head, n, w = 40) => [head, ...Array.from({ length: n }, (_, i) => `${head}${i}`.padEnd(w, "字"))].join("\n");

  it("总量不超上限时原样放行", () => {
    const blocks = { pact: block("@契", 2), living: block("【局】", 2), glow: "", prep: block("[备]", 1) };
    expect(applyDynamicInjectBudget(blocks)).toEqual({ pact: blocks.pact, nemesis: "", living: blocks.living, glow: "", prep: blocks.prep });
  });

  it("超限按确定性优先级保块：契约宿敌先保，备料素材最先被截", () => {
    expect(DYNAMIC_BLOCK_PRIORITY).toEqual(["pact", "nemesis", "living", "glow", "prep"]);
    const blocks = { pact: block("@契", 3), nemesis: block("@宿", 3), living: block("【局】", 3), glow: block("【余光】", 2), prep: block("[备]", 3) };
    const out = applyDynamicInjectBudget(blocks, 400);
    expect(out.pact).toBe(blocks.pact);
    expect(out.nemesis).toBe(blocks.nemesis);
    const total = Object.values(out).reduce((n, t) => n + t.length, 0);
    expect(total).toBeLessThanOrEqual(400);
    expect(out.prep).toBe("");
  });

  it("块内按行截断；放不下任何内容行时整块不注入，不留孤零零的标题", () => {
    const living = block("【局】", 3, 40);
    // 标题 3 字 + 每行 40 字（含换行 41）：上限 50 只放得下标题加一行内容。
    const out = applyDynamicInjectBudget({ living }, 50);
    expect(out.living.split("\n")).toHaveLength(2);
    expect(applyDynamicInjectBudget({ living }, 40).living).toBe("");
  });

  it("默认上限 600 字", () => {
    expect(DYNAMIC_INJECT_BUDGET_CHARS).toBe(600);
  });
});
