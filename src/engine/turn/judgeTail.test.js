// composeJudgeMemory 回归（2026-12-07 金蛋嫁妆玩笑失忆 bug 修）：
// 模板串喂三层长期记忆（convo 前情摘要 / registerMemoryFact 事实账本 / 日总结原料），
// 搭话轮不得再产「MUTATE_SOCIAL·X·搭话投机」这类账本暗码——那会让数轮后的前情提要
// 只剩一行谁也读不懂的 op 串，NPC 的具体往事全部失真。此链为所有 NPC 公用。
import { describe, expect, it } from "vitest";
import { composeJudgeMemory, settleMemoryWithSubject } from "./judgeTail.js";

const deps = (over = {}) => ({ judgePipelineActive: true, derivedRespondedNpcs: ["元朵朵"], ...over });

describe("composeJudgeMemory · 搭话轮记忆模板", () => {
  it("纯搭话（只签社交账事实）→ 玩家原话模板，不再落 MUTATE_SOCIAL 暗码", () => {
    const out = composeJudgeMemory({
      judgeVerdict: { facts: [{ id: "F1", op: "MUTATE_SOCIAL", npc: "元朵朵", reason: "搭话投机" }] },
      deps: deps(),
      judgeEffects: null,
      isTalk: true,
      ctx: { talkTarget: "元朵朵" },
      cmd: "嫁妆？嫁给谁的呀？？",
    });
    expect(out).toBe("玩家对元朵朵说：嫁妆？嫁给谁的呀？？");
    expect(out).not.toContain("MUTATE_SOCIAL");
  });

  it("社交账事实对象名兜底链不变：derivedRespondedNpcs > ctx.talkTarget", () => {
    const out = composeJudgeMemory({
      judgeVerdict: { facts: [{ id: "F1", op: "MUTATE_SOCIAL", npc: "老孙", reason: "言语冲撞" }] },
      deps: deps({ derivedRespondedNpcs: [] }),
      judgeEffects: null,
      isTalk: true,
      ctx: { talkTarget: "老孙" },
      cmd: "你这菜做得可真难吃",
    });
    expect(out).toBe("玩家对老孙说：你这菜做得可真难吃");
  });

  it("搭话轮同批还有别的事实（如赠物）→ 优先取那条，社交账让位", () => {
    const out = composeJudgeMemory({
      judgeVerdict: { facts: [
        { id: "F1", op: "MUTATE_SOCIAL", npc: "元朵朵", reason: "搭话投机" },
        { id: "F2", op: "TRANSFER_ITEM", itemName: "核桃糕", reason: "赠元朵朵" },
      ] },
      deps: deps(),
      judgeEffects: null,
      isTalk: true,
      ctx: {},
      cmd: "给朵朵核桃糕",
    });
    expect(out).toBe("玩家与人过手「核桃糕」（赠元朵朵）");
  });

  it("无事实纯搭话 → 原话模板（旧路径保持）", () => {
    const out = composeJudgeMemory({
      judgeVerdict: { facts: [] },
      deps: deps({ derivedRespondedNpcs: [] }),
      judgeEffects: null,
      isTalk: true,
      ctx: { talkTarget: "元朵朵" },
      cmd: "在吗？",
    });
    expect(out).toBe("玩家对元朵朵说：在吗？");
  });

  it("搭话轮同批有任务推进 → 任务名入记忆，不再是裸 ADVANCE_QUEST 暗码（Devin Review 补修）", () => {
    // processQuestAdvance 真实形状：{ id, op, flag, questTitle, witnesses }
    const out = composeJudgeMemory({
      judgeVerdict: { facts: [
        { id: "F1", op: "MUTATE_SOCIAL", npc: "杂货商人", reason: "搭话投机" },
        { id: "F2", op: "ADVANCE_QUEST", flag: "blackmarket_1_asked", questTitle: "破碗藏金" },
      ] },
      deps: deps({ derivedRespondedNpcs: ["杂货商人"] }),
      judgeEffects: null,
      isTalk: true,
      ctx: { talkTarget: "杂货商人" },
      cmd: "问掌柜是谁偷了他的箱子",
    });
    expect(out).toBe("玩家推进了任务「破碗藏金」");
    expect(out).not.toContain("ADVANCE_QUEST");
  });
});

describe("composeJudgeMemory · 非搭话轮与其他闸门", () => {
  it("非搭话轮只签社交账 → 玩家原话改写成带主语的一句，不只剩「对象·缘由」标签", () => {
    const out = composeJudgeMemory({
      judgeVerdict: { facts: [{ id: "F1", op: "MUTATE_SOCIAL", npc: "老孙", reason: "赔罪言和" }] },
      deps: deps(),
      judgeEffects: null,
      isTalk: false,
      ctx: {},
      cmd: "向老孙赔罪",
      playerName: "水木",
    });
    expect(out).toBe("水木向老孙赔罪");
    expect(out).not.toContain("MUTATE_SOCIAL");
  });

  it("非社交事实模板不变（op+对象+缘由）", () => {
    const out = composeJudgeMemory({
      judgeVerdict: { facts: [{ id: "F1", op: "TRANSFER_ITEM", itemName: "青锋剑", reason: "赠予元朵朵" }] },
      deps: deps(),
      judgeEffects: null,
      isTalk: false,
      ctx: {},
      cmd: "把青锋剑给朵朵",
    });
    expect(out).toBe("玩家与人过手「青锋剑」（赠予元朵朵）");
  });

  it("凭卡拾取回执兜底与非判官轮空串保持原样", () => {
    const grant = composeJudgeMemory({
      judgeVerdict: { facts: [] },
      deps: deps({ derivedRespondedNpcs: [] }),
      judgeEffects: { materialized: { receipts: [{ kind: "grant_item", item: { name: "路遇的旧佩" } }] } },
      isTalk: false,
      ctx: {},
      cmd: "捡起旧佩",
    });
    expect(grant).toBe("玩家拾得路遇的旧佩");
    expect(composeJudgeMemory({ judgeVerdict: null, deps: deps(), isTalk: true, ctx: {}, cmd: "x" })).toBe("");
    expect(composeJudgeMemory({ judgeVerdict: { facts: [] }, deps: deps({ judgePipelineActive: false }), isTalk: true, ctx: {}, cmd: "x" })).toBe("");
  });
});

describe("事实带主语（2026-12-13 存档实证）", () => {
  it("「我 @元朵朵 说：谢谢你！」只签社交账 → 「水木对元朵朵说：谢谢你！」", () => {
    const out = composeJudgeMemory({
      judgeVerdict: { facts: [{ id: "F1", op: "MUTATE_SOCIAL", npc: "元朵朵", reason: "搭话投机" }] },
      deps: deps(), judgeEffects: null, isTalk: false, ctx: {}, cmd: "我 @元朵朵 说：谢谢你！", playerName: "水木",
    });
    expect(out).toBe("水木对元朵朵说：谢谢你！");
  });

  it("结算回合首句补主语：无主语前加名，「你」起头换成名，已带名不重复", () => {
    expect(settleMemoryWithSubject("将「金蛋」赠予元朵朵", "水木")).toBe("水木将「金蛋」赠予元朵朵");
    expect(settleMemoryWithSubject("你向元朵朵抱拳邀战", "水木")).toBe("水木向元朵朵抱拳邀战");
    expect(settleMemoryWithSubject("水木将「金蛋」赠予元朵朵", "水木")).toBe("水木将「金蛋」赠予元朵朵");
    expect(settleMemoryWithSubject("将「金蛋」赠予元朵朵", "")).toBe("将「金蛋」赠予元朵朵");
  });
});
