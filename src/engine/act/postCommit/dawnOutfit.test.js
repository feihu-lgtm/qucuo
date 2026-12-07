// 当日开盘衣章回归（2026-12-07 bug2 主人口径定版）：
// 逐日换装由跨日提交一次性盖章（varTree.角色[name].开盘衣），显示层只读章不重算——
// 覆盖主人点名的边界：前一天多次心情变化后的次日、同日心账超过 16 条、读档往返、
// 跨节气与跨年；另证「未谋面登记名不建角色档」与章的回滚一致（changes 纯函数）。
// 日界口径：第 N 天 = 时刻 [(N-1)·24, N·24)。
import { describe, expect, it } from "vitest";
import { NPC_ART_VARIANTS } from "../../../domain/data/art/artManifest.js";
import { planDawnOutfitStamps, stampDawnOutfits } from "./dawnOutfit.js";
import { dailyOutfitCandidates, dailyOutfitKey, dawnOutfitKeyOf, npcArtVariantContext } from "../../../domain/rules/npc/npcArtVariant.js";

const DUO = "元朵朵";
const DAY = 24;

const stateAt = (time, chars = {}) => ({ time, varTree: { 角色: chars }, room: { name: "鱼定村" } });
const duoAttrs = (over = {}) => ({ 好感度: 30, ...over });

describe("planDawnOutfitStamps · 跨日盖章", () => {
  it("跨日提交给已建档的登记 NPC 签章；未谋面登记名不建档不签；同日多笔提交不重签", () => {
    // 第 13 天 5 时（时刻 293，仍属第 13 天 [288,312)）：元朵朵已建档、白栖雪未谋面。
    const s = stateAt(12 * DAY + 5, { [DUO]: duoAttrs() });
    const plan = planDawnOutfitStamps({ state: s });
    expect(plan.stamps).toHaveLength(1);
    const st = plan.stamps[0];
    expect(st).toMatchObject({ name: DUO, day: 13, prevKey: null });
    expect(["立春", null]).toContain(st.key);
    expect(["如常", "顺心", "不痛快", "动怒"]).toContain(st.mood);
    // 同日（第 13 天 20 时）再提交一笔：当日已章，空转。
    const stamped = { [DUO]: duoAttrs({ 开盘衣: { day: 13, key: st.key, prevKey: null, mood: st.mood } }) };
    expect(planDawnOutfitStamps({ state: stateAt(12 * DAY + 20, stamped) })).toBeNull();
  });

  it("昨日多次心情变化 → 今日开盘心情取开盘前最新一笔（当日新账不计入）", () => {
    // 第 12 天里心情翻了三次（恩→怨→恩），最后一笔在 12 日 22 时（时刻 286）；
    // 第 13 天开盘（dayStart=288）应取「顺心」。
    const s = stateAt(12 * DAY + 5, { [DUO]: duoAttrs({ 心账: [
      { tag: "恩", summary: "赠核桃糕", turn: 11 * DAY + 2 },
      { tag: "怨", summary: "当面拌嘴", turn: 11 * DAY + 10 },
      { tag: "恩", summary: "赔礼哄好", turn: 11 * DAY + 22 },
    ] }) });
    const st = planDawnOutfitStamps({ state: s }).stamps[0];
    expect(st.mood).toBe("顺心");
    expect(st.key).toBe(dawnOutfitKeyOf(DUO, dailyOutfitCandidates(NPC_ART_VARIANTS[DUO], "立春"),
      { dayOfYear: 13, mood: "顺心", prevOutfit: undefined }));
  });

  it("同日心账刷满 16 条不搅动开盘章：当日已章空转；次日开盘依据是账里最新一笔，截断挤不掉", () => {
    // 第 13 天已盖章后心账刷了 20 笔（时刻 288..307，全在当日）——章不动
    //（显示层只读章的截断免疫在 npcArtVariant.test 覆盖）。
    const floodedChars = { [DUO]: duoAttrs({
      开盘衣: { day: 13, key: "立春", prevKey: null, mood: "如常" },
      心账: Array.from({ length: 20 }, (_, i) => ({ tag: "怨", summary: `当日拌嘴${i}`, turn: 12 * DAY + i })),
    }) };
    expect(planDawnOutfitStamps({ state: stateAt(12 * DAY + 19, floodedChars) })).toBeNull();
    // 次日（第 14 天 23 时，时刻 335）开盘：最新心账是 13 日最后一笔怨（时刻 307）——
    // 它是账里最新者，16 条截断只会挤掉更旧的，挤不掉「开盘前最新一条」。
    const st = planDawnOutfitStamps({ state: stateAt(13 * DAY + 23, floodedChars) }).stamps[0];
    expect(st.mood).toBe("不痛快");
    expect(st.prevKey).toBe("立春"); // 昨日实穿随章传递
    expect(st.key).not.toBe("立春"); // 候选≥2：相邻日严格不重样
  });

  it("跨节气（第 15→16 天立春→雨水）与跨年（第 360→361 天大寒→次年立春）都换候选且不重样", () => {
    // 第 16 天 5 时（时刻 380）：立春窗口已过，候选换成 [雨水, 常服]。
    const s15 = stateAt(15 * DAY + 5, { [DUO]: duoAttrs({ 开盘衣: { day: 15, key: "立春", prevKey: null, mood: "如常" } }) });
    const st16 = planDawnOutfitStamps({ state: s15 }).stamps[0];
    expect(st16.day).toBe(16);
    expect(["雨水", null]).toContain(st16.key);
    expect(st16.key).not.toBe(st16.prevKey);
    // 跨年：第 361 天 5 时（时刻 8644）doy 回环到 1（次年立春），章按绝对日签。
    const s360 = stateAt(360 * DAY + 5, { [DUO]: duoAttrs({ 开盘衣: { day: 360, key: "大寒", prevKey: null, mood: "如常" } }) });
    const st361 = planDawnOutfitStamps({ state: s360 }).stamps[0];
    expect(st361.day).toBe(361);
    expect(["立春", null]).toContain(st361.key);
    expect(st361.key).not.toBe("大寒");
  });

  it("stampDawnOutfits：changes 纯函数落盘（不动入参树）、章字段齐全", () => {
    const s = stateAt(12 * DAY + 5, { [DUO]: duoAttrs(), 才旦: { 好感度: 5 } });
    const out = stampDawnOutfits({ state: s });
    expect(out).toBeTruthy();
    const before = JSON.stringify(s.varTree);
    const next = out.changes.varTree(s.varTree);
    expect(JSON.stringify(s.varTree)).toBe(before); // 入参不被改动
    const st = next.角色[DUO].开盘衣;
    expect(st).toMatchObject({ day: 13 });
    expect(["立春", null]).toContain(st.key);
    // 未登记变体的才旦不签章。
    expect(next.角色.才旦.开盘衣).toBeUndefined();
    expect(planDawnOutfitStamps({ state: { time: Number.NaN } })).toBeNull();
    expect(stampDawnOutfits({ state: stateAt(12 * DAY + 20, { [DUO]: duoAttrs({ 开盘衣: { day: 13, key: null, prevKey: null, mood: "如常" } }) }) })).toBeNull();
  });

describe("planDawnOutfitStamps · 中间日顺推（复现修：本地练功跨两日后存钱）", () => {
  it("复现：第1日章立春、练功跨到第3日无中间章——补章与显示回退同推：第2日常服、第3日立春", () => {
    // 旧缺陷：规划器拿第1日旧章 key（立春）直接当锚 → 第3日撞款顺移成常服，
    // 同日翻回第2日常服。共享解析器后：链 立春→常服→立春，与显示侧推演一致。
    const day1 = { day: 1, key: "立春", prevKey: null, mood: "如常" };
    const s = stateAt(3 * DAY - 1, { [DUO]: duoAttrs({ 开盘衣: day1 }) });
    const st = planDawnOutfitStamps({ state: s }).stamps[0];
    expect(st.day).toBe(3);
    expect(st.key).toBe("立春"); // 第3日立春（推演），不是旧缺陷的常服
    expect(st.prevKey).toBeNull(); // 第2日推演为常服，如实记锚
    // 同一 state 的显示回退（结算前玩家看到的）必须与补章一致——结算落章不换衣。
    const c = npcArtVariantContext(DUO, s);
    expect(dailyOutfitKey(DUO, NPC_ART_VARIANTS[DUO], c)).toBe(st.key);
  });

  it("跨多日无间隔/间隔扫描：任意 gap 与心情下，补章 === 显示回退，且与链上前一日不重样", () => {
    const MOODS = ["如常", "顺心", "不痛快", "动怒"];
    for (let gap = 1; gap <= 8; gap += 1) {
      for (const mood of MOODS) {
        const stampDay = 8;
        const curDay = stampDay + gap;
        const stamp = { day: stampDay, key: "立春", prevKey: null, mood: "如常" };
        // 心情落进当日心账（前日 22 时），开盘心情即所选心情。
        const chars = { [DUO]: duoAttrs({
          开盘衣: stamp,
          心账: [{ tag: mood === "不痛快" ? "怨" : "恩", summary: "前日心情", turn: (curDay - 1) * DAY - 2 }],
          ...(mood === "动怒" ? { 生气状态: { active: true, reason: "气头上" } } : {}),
        }) };
        const s = stateAt(curDay * DAY - 1, chars);
        const st = planDawnOutfitStamps({ state: s }).stamps[0];
        const c = npcArtVariantContext(DUO, s);
        expect(st.key, `gap=${gap} mood=${mood} 与显示回退不一致`).toBe(dailyOutfitKey(DUO, NPC_ART_VARIANTS[DUO], c));
        expect(st.key, `gap=${gap} mood=${mood} 与链上前一日重样`).not.toBe(st.prevKey);
      }
    }
  });

  it("跨节气（第14日章 → 第17日补）与跨年（第359日章 → 第362日补）的中间日顺推都换候选且不重样", () => {
    const s17 = stateAt(17 * DAY - 1, { [DUO]: duoAttrs({ 开盘衣: { day: 14, key: "立春", prevKey: null, mood: "如常" } }) });
    const st17 = planDawnOutfitStamps({ state: s17 }).stamps[0];
    expect(st17.day).toBe(17);
    expect(["雨水", null]).toContain(st17.key); // 第16日起入雨水窗
    expect(st17.key).not.toBe(st17.prevKey);
    const s362 = stateAt(362 * DAY - 1, { [DUO]: duoAttrs({ 开盘衣: { day: 359, key: "小寒", prevKey: null, mood: "如常" } }) });
    const st362 = planDawnOutfitStamps({ state: s362 }).stamps[0];
    expect(st362.day).toBe(362);
    expect(["立春", null]).toContain(st362.key); // 回环入次年立春窗
    expect(st362.key).not.toBe(st362.prevKey);
  });

  it("同日心账刷满 16 条 + 读档深拷贝：中间日顺推与补章不受搅动", () => {
    const base = stateAt(3 * DAY - 1, { [DUO]: duoAttrs({
      开盘衣: { day: 1, key: "立春", prevKey: null, mood: "如常" },
      心账: Array.from({ length: 20 }, (_, i) => ({ tag: "怨", summary: `当日新账${i}`, turn: 2 * DAY + i })),
    }) });
    const st = planDawnOutfitStamps({ state: base }).stamps[0];
    const reloaded = JSON.parse(JSON.stringify(base)); // 存档导出再导入
    expect(planDawnOutfitStamps({ state: reloaded }).stamps[0]).toEqual(st);
    expect(st.key).toBe("立春");
    expect(st.prevKey).toBeNull();
  });
});
});
