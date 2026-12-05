// BATTLE-2 战报：占位留数、回填去数；交叉动作矩阵主谓宾齐全；三类正文回填后带数事实行收进查招式账。
import { describe, expect, it } from "vitest";
import {
  battleResultFacts, battleResultLine, buildDuelNarrationPrompt, castBriefsOf, duelFactLine, duelFactLogs, duelNarrationSlots,
  duelPromptLine, lastHpOf, parseDuelNarration, phraseNarration, DUEL_RESULT_SLOT,
} from "./duelBrief.js";
import { insertBackfill } from "../log/backfill.js";

// 单挑：你打老孙，老孙在回气
const round = {
  round: 1,
  playerMove: { name: "野球拳", type: "攻击" },
  npcMove: { name: "回气", type: "状态", slot: "回气" },
  result: { nameA: "123", nameB: "老孙", damageToB: 92, damageToA: 0, hpAfterA: [300, 300], hpAfterB: [508, 600], hpRestoreB: 20 },
};
// 团战一回合：每击已由 TeamDuelScreen 按矩阵产好 teamText / promptFact
const teamRound = { round: 2, teamLines: [
  { teamText: "云无月正运起「回气」调息，你趁隙以「漫天花雨」突袭云无月，云无月受创68点（余1177/1245）。", promptFact: "云无月正运起「回气」调息，你趁隙以「漫天花雨」突袭云无月，云无月吃了这一记，属「轻创」，此刻游刃有余。" },
] };

describe("事实行：占位带数，提示去数", () => {
  it("单挑按矩阵写，玩家恒称「你」，名字是数字也不会读进去", () => {
    expect(duelFactLine(round)).toBe("第1回合 老孙正运起「回气」调息，你趁隙以「野球拳」突袭老孙，老孙受创92点（余508/600）。");
    expect(duelPromptLine(round)).toBe("第1回合 老孙正运起「回气」调息，你趁隙以「野球拳」突袭老孙，老孙吃了这一记，属「实打实受创」，此刻气血微乱。");
    expect(duelFactLine(round)).not.toContain("123");
  });

  it("团战直接用矩阵产好的两份文本", () => {
    expect(duelFactLine(teamRound)).toContain("受创68点（余1177/1245）");
    expect(duelPromptLine(teamRound)).toContain("属「轻创」，此刻游刃有余");
    expect(duelPromptLine(teamRound)).not.toMatch(/\d+点|余\d/);
  });
});

describe("提示词", () => {
  const { sys, user } = buildDuelNarrationPrompt([round, teamRound], {
    outcomeText: "你重伤倒地，此战落败", fightKind: "lethal", place: "锦官城·马车行",
    resultFacts: "你败；你此刻重伤倒地；云无月此刻游刃有余，安然离去；无缴获", castBriefs: ["云无月，锦官城大户千金，随身捕梦铃"],
  });

  it("喂说书人的事实不含任何点数，带档位、人物钩子与战果事实", () => {
    expect(user.replace("锦官城", "")).not.toMatch(/\d+点|余\d+/);
    expect(user).toContain("在场人物：\n云无月，锦官城大户千金，随身捕梦铃");
    expect(user).toContain("战果：你败；你此刻重伤倒地");
    expect(user).toContain("地点：锦官城·马车行");
  });

  it("要三类正文的 JSON，去数铁律、生死战语义锁、标杆示范都在", () => {
    expect(sys).toContain('"result":"战果描写"');
    expect(sys).toContain("不许出现任何气血与伤害的点数");
    expect(sys).toContain("生死相搏");
    expect(sys).toContain("不写抱拳致意");
    expect(sys).toContain("示范");
  });

  it("切磋的语义锁写认输，不写断气", () => {
    expect(buildDuelNarrationPrompt([round], { fightKind: "spar" }).sys).toContain("抱拳认输");
  });
});

describe("解析与回填", () => {
  it("宽容解析：JSON 不完整也逐字段捞出回合、结局、战果", () => {
    const broken = '好的 {"rounds":["一","二"],"ending":"收势","result":"战果" 没闭合';
    expect(parseDuelNarration(broken, 2)).toMatchObject({ rounds: ["一", "二"], ending: "收势", result: "战果" });
    expect(parseDuelNarration("```json\n{\"rounds\":[\"a\",\"b\",\"c\"],\"ending\":\"e\"}\n```", 2).rounds).toEqual(["a", "b"]);
  });

  it("描写原位替换占位行，带数事实行收进紧随其后的查招式账；缺的那条保留占位", () => {
    const resultLine = { ...battleResultLine({ outcome: "win", foeName: "老孙", fightKind: "spar", remainingHp: [250, 300], spoils: { money: 0, items: [] } }), fillKey: "k1" };
    const log = [{ t: "cmd", text: "> 切磋" }, ...duelFactLogs([round, { ...round, round: 2 }], "k1", "你胜"), resultLine, { t: "sys", text: "  ◈ 结算", settleId: "s" }];
    const next = insertBackfill(log, "k1", duelNarrationSlots({ rounds: ["拳到。"], ending: "老孙认输。", result: "你赢了。" }));
    const texts = next.map((e) => e.text.trim());
    expect(texts.slice(0, 3)).toEqual(["> 切磋", "拳到。", "第2回合 老孙正运起「回气」调息，你趁隙以「野球拳」突袭老孙，老孙受创92点（余508/600）。"]);
    expect(texts.slice(3, 5)).toEqual(["老孙认输。", "你赢了。"]);
    expect(next.filter((e) => e.ledgerFold).map((e) => e.fillSlot)).toEqual([0, "end", DUEL_RESULT_SLOT]);
    expect(texts.at(-1)).toBe("◈ 结算");
    expect(insertBackfill(log, "gone", duelNarrationSlots({ rounds: ["x"], ending: "y" }))).toBe(log);
  });

  it("不再有短语池或「某某吃亏」兜底", () => {
    expect(phraseNarration([teamRound])).toBeNull();
  });
});

describe("战果", () => {
  it("占位行按性质写胜负，带气血与缴获，挂在回填槽上", () => {
    const line = battleResultLine({ outcome: "win", foeName: "泼皮刘三", fightKind: "lethal", remainingHp: [80, 200], spoils: { money: 36, items: ["市集杀猪刀"] } });
    expect(line.text).toBe("  【战果】你胜，泼皮刘三气绝身亡。你余气血80/200。缴获银两36两、「市集杀猪刀」。");
    expect(line).toMatchObject({ fillSlot: DUEL_RESULT_SLOT, foldOnFill: true });
    expect(battleResultLine({ outcome: "lose", foeName: "云无月", fightKind: "lethal", remainingHp: [0, 305], spoils: {} }).text)
      .toBe("  【战果】你败了，重伤倒地。你余气血0/305。无从缴获。");
    expect(battleResultLine({ outcome: "lose", foeName: "荀杳杳", fightKind: "spar" }).text).toContain("向荀杳杳抱拳认输");
  });

  it("喂说书人的战果事实只有档位与缴获，没有气血点数", () => {
    const facts = battleResultFacts({ outcome: "lose", foeName: "云无月", fightKind: "lethal", remainingHp: [0, 305], foeHp: [1177, 1245], spoils: {} });
    expect(facts).toBe("你败；你此刻重伤倒地；云无月此刻游刃有余，安然离去；无缴获");
  });

  it("整场最后气血与人物钩子", () => {
    const log = [{ result: { nameA: "你", nameB: "云无月", hpAfterB: [1200, 1245] } }, { result: { nameA: "云无月", nameB: "你", hpAfterA: [1177, 1245] } }];
    expect(lastHpOf(log, "云无月")).toEqual([1177, 1245]);
    expect(castBriefsOf({ room: { npcs: [] } }, log, { name: "云无月", title: "锦官城大户千金", carriedItems: [{ name: "捕梦铃", category: "accessory" }] }))
      .toEqual(["云无月，锦官城大户千金，随身捕梦铃"]);
  });
});
