// 全仓 AI 提示词人物台词「」直引规范守卫：
// A 类（输出完整正文/场景段落）必须声明用直角引号「」直引、禁无引号逗号转述；
// B 类（仅输出纯单句台词、外层渲染器已补「」或气泡 UI）必须保持不带引号，防双层「「…」」。
import { describe, expect, it, vi } from "vitest";
import { loadCopy } from "../copy/loadCopy.js";
import { buildDuelNarrationPrompt } from "../domain/rules/combat/duelBrief.js";
import { crimeNarrationRequest } from "../domain/rules/livingWorld/streetCrime.js";
import { buildLookNarrationPrompt } from "../domain/rules/map/lookBrief.js";
import { buildNpcLookPrompt } from "../domain/rules/npc/npcLookBrief.js";
import { buildSettleNarrationPrompt } from "../domain/rules/settle/settleBrief.js";
import { buildSquarePrompt } from "../domain/rules/map/mapSquares.js";
import { assemblePrompt, defaultPreset, makePromptEntry } from "../domain/rules/prompt/presetSystem.js";
import { upgradeLegacyDefaults } from "../domain/rules/prompt/presetLegacy.js";
import { buildNarratorWhisperContext } from "../domain/rules/narrator/narrator.js";
import { preBattleMessages } from "../app/hooks/useQuestPanel.js";
import { getPromptDef } from "../domain/rules/prompt/registry.js";
import { companionChatterTick, createChatterMemory } from "../features/npc/companionChatter.js";
import "../domain/rules/prompt/calls/beatCalls.js";
import "../domain/rules/prompt/calls/domainCalls.js";
import "../app/calls/hookCalls.js";

const HAS_BRACKET_RULE = /「」/;
const HAS_NO_UNQUOTED_PARAPHRASE = /无引号|不加「」/;

describe("A 类提示词：统一「」直引并禁止无引号逗号转述", () => {
  const copyFiles = [
    "wenfeng.txt",
    "goldenEgg.sys.txt",
    "roadResolution.sys.txt",
    "roadEventRules.txt",
    "companionDualRules.txt",
    "companionDualTemplates.txt",
    "letterRules.txt",
    "peddlerUnlock.txt",
    "venueService.txt",
    "xueyaoBed.txt",
  ];

  for (const file of copyFiles) {
    it(`src/copy/${file} 含「」直引与禁无引号转述规则`, () => {
      const txt = loadCopy(file);
      expect(txt).toMatch(HAS_BRACKET_RULE);
      expect(txt).toMatch(HAS_NO_UNQUOTED_PARAPHRASE);
    });
  }

  it("旧版默认文风（wenfengLegacy.txt 与 wenfengLegacyV3.txt）经 upgradeLegacyDefaults 自动升级到新版 wenfeng.txt", () => {
    const latestWenfeng = loadCopy("wenfeng.txt");
    const defaults = Object.fromEntries(defaultPreset().prompts.map((p) => [p.id, p.content]));
    for (const file of ["wenfengLegacy.txt", "wenfengLegacyV3.txt"]) {
      const legacyText = loadCopy(file);
      expect(legacyText).not.toBe(latestWenfeng);
      const oldPreset = { name: "默认预设", prompts: [{ id: "wenfeng", content: legacyText }] };
      const upgraded = upgradeLegacyDefaults(oldPreset, defaults);
      expect(upgraded.prompts[0].content).toBe(latestWenfeng);
      expect(upgraded.prompts[0].content).toMatch(HAS_BRACKET_RULE);
      expect(upgraded.prompts[0].content).toMatch(HAS_NO_UNQUOTED_PARAPHRASE);
    }
  });

  it("roadEventRules.txt 不再残留带冒号双引号的旧示范「白玛道：『……』」", () => {
    const txt = loadCopy("roadEventRules.txt");
    expect(txt).not.toContain("白玛道：『");
    expect(txt).toContain("白玛道「……」");
  });

  it("duelBrief / crimeNarration / preBattleMessages / lookBrief / npcLookBrief / settleBrief / mapSquares 均含「」直引规范", () => {
    const duel = buildDuelNarrationPrompt([{ round: 1, result: { nameB: "恶丐", moveNameA: "直拳", moveNameB: "劈掌" } }]);
    expect(duel.sys).toMatch(HAS_BRACKET_RULE);
    expect(duel.sys).toMatch(HAS_NO_UNQUOTED_PARAPHRASE);

    const active = { type: "extort", district: "鱼定村", perp: "赖疮恶丐", victim: "苏唐" };
    const crimeStart = crimeNarrationRequest(active, { phase: "start" });
    const crimeEnd = crimeNarrationRequest(active, { phase: "end", outcomeFact: "你打退了恶丐" });
    for (const c of [crimeStart, crimeEnd]) {
      expect(c.sys).toMatch(HAS_BRACKET_RULE);
      expect(c.sys).toMatch(HAS_NO_UNQUOTED_PARAPHRASE);
    }

    const preBattle = preBattleMessages(
      { title: "溪边借灶", giver: "苏唐" },
      { description: "恶丐拦路" },
      { label: "出手帮苏唐", combatNpc: { name: "赖疮恶丐" } },
    );
    expect(preBattle.sys).toMatch(HAS_BRACKET_RULE);
    expect(preBattle.sys).toMatch(HAS_NO_UNQUOTED_PARAPHRASE);

    const look = buildLookNarrationPrompt({ place: "鱼定村" });
    expect(look.sys).toMatch(HAS_BRACKET_RULE);
    expect(look.sys).toMatch(HAS_NO_UNQUOTED_PARAPHRASE);

    const npcLook = buildNpcLookPrompt({ name: "苏唐" });
    expect(npcLook.sys).toContain("此人不开口说话");
    expect(npcLook.sys).not.toContain("若偶有自语");

    const settle = buildSettleNarrationPrompt("你在钱庄存了十两银子");
    expect(settle.sys).toMatch(HAS_BRACKET_RULE);
    expect(settle.sys).toMatch(HAS_NO_UNQUOTED_PARAPHRASE);

    const sq = buildSquarePrompt([{ name: "鱼定村", base: "村口", exits: "东" }]);
    expect(sq.system).toMatch(HAS_BRACKET_RULE);
    expect(sq.system).toMatch(HAS_NO_UNQUOTED_PARAPHRASE);

    const entry = makePromptEntry({ id: "c", name: "c", type: "narrativeConstraint", constraint: { dialogueQuoteMark: true } });
    const constraint = assemblePrompt({ prompts: [entry], order: [{ id: "c", enabled: true }] });
    expect(constraint).toMatch(HAS_BRACKET_RULE);
    expect(constraint).toMatch(HAS_NO_UNQUOTED_PARAPHRASE);

    const whisper = buildNarratorWhisperContext(30);
    expect(whisper).toMatch(HAS_BRACKET_RULE);
    expect(whisper).toMatch(HAS_NO_UNQUOTED_PARAPHRASE);
  });

  it("beatCalls（dungeon/festival/wedding/food）与 hookCalls（inspect/crafting）均含「」直引规范", () => {
    for (const id of ["dungeon.beat.sys", "festival.beat.sys", "wedding.beat.sys", "food.beat.sys"]) {
      const def = getPromptDef("block", id);
      const txt = typeof def.text === "function" ? def.text({}) : def.text;
      expect(txt).toMatch(HAS_BRACKET_RULE);
      expect(txt).toMatch(HAS_NO_UNQUOTED_PARAPHRASE);
    }
    const inspectSys = getPromptDef("block", "inspect.describe.sys").text({ kind: "item" });
    expect(inspectSys).toMatch(HAS_BRACKET_RULE);
    expect(inspectSys).toMatch(HAS_NO_UNQUOTED_PARAPHRASE);

    const appraiseSys = getPromptDef("block", "crafting.appraise.sys").text;
    expect(appraiseSys).toMatch(HAS_BRACKET_RULE);
    expect(appraiseSys).toMatch(HAS_NO_UNQUOTED_PARAPHRASE);
  });
});

describe("B 类提示词：外层套「」或气泡 UI，提示词保持不带引号防双层「「…」」", () => {
  it("companionChatter 单人插话与双人互怼均明确要求不带引号", async () => {
    const askSingle = vi.fn(async () => "这趟买卖不亏。");
    const csSingle = { duoduo: { unlocked: true, label: "元朵朵", data: { name: "元朵朵", personality: "娇憨" } } };
    const singleOut = await companionChatterTick({
      companionState: csSingle,
      roomName: "鱼定村",
      activity: { text: "买东西", intent: "TRADE" },
      rng: () => 0.01,
      ask: askSingle,
      memory: createChatterMemory(),
    });
    expect(askSingle).toHaveBeenCalledTimes(1);
    expect(askSingle.mock.calls[0][0]).toContain("不带引号");
    expect(singleOut.line).not.toMatch(/^[「“]/);

    const askDuo = vi.fn(async () => '{"lines":{"元朵朵":"别光看着呀","苏唐":"我先看火候"},"bondDelta":1}');
    const csDuo = {
      duoduo: { unlocked: true, label: "元朵朵", data: { name: "元朵朵", personality: "娇憨" } },
      sutang: { unlocked: true, label: "苏唐", data: { name: "苏唐", personality: "温婉" } },
    };
    const duoOut = await companionChatterTick({
      companionState: csDuo,
      roomName: "鱼定村",
      activity: { text: "赶路", intent: "MOVE" },
      rng: () => 0.01,
      ask: askDuo,
      memory: createChatterMemory(),
    });
    expect(askDuo).toHaveBeenCalledTimes(1);
    expect(askDuo.mock.calls[0][0]).toContain("不带引号");
    expect(duoOut.duo).toBe(true);
    for (const l of duoOut.lines) {
      expect(l.text).not.toMatch(/^「.*」$/);
    }
  });

  it("persuasion.turn.sys 气泡台词保持不带引号", () => {
    const def = getPromptDef("block", "persuasion.turn.sys");
    const txt = def.text({ persuade: { who: "掌柜", knot: "怕亏本", resistance: 2, keys: [{ id: "k1", hint: "让利" }] } });
    expect(txt).toContain("不带引号");
  });
});
