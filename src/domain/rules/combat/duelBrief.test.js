import { describe, expect, it } from "vitest";
import { battleResultLine, buildDuelNarrationPrompt, duelFactLine, duelFactLogs, duelNarrationSlots, parseDuelNarration } from "./duelBrief.js";
import { insertBackfill } from "../log/backfill.js";

const round = {
  round: 1,
  playerMove: { name: "野球拳", type: "攻击" },
  npcMove: { name: "回气", type: "状态" },
  result: { nameA: "陈尧天", nameB: "老孙", damageToB: 92, damageToA: 0 },
};

describe("duelFactLine", () => {
  it("写成「谁以什么招打谁多少点」，玩家一律称「你」（名字是数字也不会读反）", () => {
    expect(duelFactLine(round)).toBe("第1回合 你以「野球拳」打老孙92点；老孙运起「回气」。");
    const numeric = { ...round, result: { ...round.result, nameA: "123", damageToA: 41 } };
    expect(duelFactLine(numeric)).toBe("第1回合 你以「野球拳」打老孙92点；老孙以「回气」打你41点。");
  });

  it("没伤到人就直说没打中；倒下单独成句，生死战写气绝身亡", () => {
    expect(duelFactLine({ ...round, result: { nameA: "甲", nameB: "乙" } })).toBe("第1回合 你以「野球拳」出手，没打中；乙运起「回气」。");
    const ko = { ...round, result: { ...round.result, hpAfterB: [0, 100] } };
    expect(duelFactLine(ko)).toBe("第1回合 你以「野球拳」打老孙92点；老孙运起「回气」。老孙倒下了。");
    expect(duelFactLine(ko, { lethal: true })).toBe("第1回合 你以「野球拳」打老孙92点；老孙运起「回气」。老孙气绝身亡。");
  });

  it("gives team rounds the real moves, damage and who fell", () => {
    const line = duelFactLine({
      round: 6,
      teamLines: [
        {
          teamText: "谷月轩以「磐石桩」击向陈虎方，陈虎方以「野球拳」相抗。谷月轩占了上风。陈虎方受创9。",
          result: { nameA: "谷月轩", nameB: "陈虎方", hpAfterA: [40, 120], hpAfterB: [0, 100], statusDamageB: 4, worseName: "陈虎方" },
        },
      ],
    });
    expect(line).toBe("第6回合 谷月轩以「磐石桩」击向陈虎方，陈虎方以「野球拳」相抗。谷月轩占了上风。陈虎方受创9。陈虎方又受状态伤4。陈虎方倒下了。");
  });
});

describe("duel narration", () => {
  it("prompt carries the facts and asks for JSON", () => {
    const { sys, user } = buildDuelNarrationPrompt([round], { outcomeText: "你胜", place: "鱼定村" });
    // BATTLE-2 去数字：user 只给档位不给点数；四槽 JSON 含 result
    expect(user).toContain("你以「野球拳」攻向老孙");
    expect(user).not.toMatch(/\d+点|余\d/);
    expect(sys).toContain('"ending"');
    // 收场只要一段（结局情态与战果合写进 ending），不再另要 result 段（12 日存档：两段说同一件事）
    expect(sys).toContain('"ending"');
    expect(sys).not.toContain('"result"');
    expect(sys).toContain("严禁在正文里出现任何气血点数或伤害数字");
    expect(sys).toContain("玩家一律写「你」");
    expect(sys).not.toContain("吃亏");
  });

  it("切磋结局写认输、生死战结局写断气；带收尾梗概", () => {
    expect(buildDuelNarrationPrompt([round], { lethal: true }).sys).toContain("敌方倒下写气绝身亡，你倒下恒写重伤倒地，严禁写抱拳致意");
    expect(buildDuelNarrationPrompt([round], { fightKind: "hostile" }).sys).toContain("严禁写抱拳致意");
    const { sys, user } = buildDuelNarrationPrompt([round], { outcomeText: "你胜", place: "大草甸", aftermath: "赶走野狼后牵牛回寨，阿索分了半块糌粑。" });
    expect(sys).toContain("可以抱拳认输或致意");
    expect(sys).toContain("收尾");
    expect(user).toContain("收尾：赶走野狼后牵牛回寨");
  });

  it("asks for a one-line fact summary only when requested", () => {
    expect(buildDuelNarrationPrompt([round], {}).sys).not.toContain('"summary"');
    expect(buildDuelNarrationPrompt([round], { summary: true }).sys).toContain('"summary"');
    expect(parseDuelNarration('{"rounds":["一"],"ending":"完","summary":" 你与老孙切磋得胜 "}', 1).summary).toBe("你与老孙切磋得胜");
  });

  it("parses fenced JSON and trims to the round count", () => {
    const parsed = parseDuelNarration('```json\n{"rounds":["一","二","三"],"ending":"完"}\n```', 2);
    expect(parsed).toEqual({ rounds: ["一", "二"], ending: "完", summary: "" });
    expect(parseDuelNarration("不是 JSON", 1)).toBeNull();
  });

  it("inserts prose right under its system row and skips a rolled-back duel", () => {
    const log = [{ t: "cmd", text: "> 切磋" }, ...duelFactLogs([round], "k1", "你胜"), { t: "cmd", text: "> 下一场" }];
    const next = insertBackfill(log, "k1", duelNarrationSlots({ rounds: ["拳到。"], ending: "老孙认输。" }));
    expect(next.map((entry) => entry.text.trim())).toEqual(["> 切磋", "拳到。", "第1回合 你以「野球拳」打老孙92点；老孙运起「回气」。", "结局 你胜", "老孙认输。", "> 下一场"]);
    expect(next[2].folded).toBe(true); // BATTLE-2 回填覆盖：带点数的账行收折
    expect(insertBackfill(log, "gone", duelNarrationSlots({ rounds: ["x"], ending: "y" }))).toBe(log);
  });
});

describe("战果一段", () => {
  it("切磋赢了照列缴获；数据侧点到为止的比试才明说不夺物", () => {
    expect(battleResultLine({ outcome: "win", foeName: "元朵朵", remainingHp: [120, 254], spoils: { money: 28, items: ["元宝金冠襦装"] } }).text)
      .toBe("  【战果】你胜，元朵朵抱拳认输。你余气血120/254。缴获银两28两、「元宝金冠襦装」。");
    expect(battleResultLine({ outcome: "win", foeName: "罗琦", spoils: null }).text).toContain("按赛规另有赏格");
    expect(battleResultLine({ outcome: "lose", foeName: "荀杳杳", remainingHp: [0, 98] }).text).toContain("你败了，向荀杳杳抱拳认输");
  });

  it("生死战：气绝身亡、列出缴获的银两与东西；没东西也说清", () => {
    const line = battleResultLine({ outcome: "win", foeName: "泼皮刘三", lethal: true, remainingHp: [80, 200], spoils: { money: 36, items: ["市集杀猪刀"] } });
    expect(line.text).toBe("  【战果】你胜，泼皮刘三气绝身亡。你余气血80/200。缴获银两36两、「市集杀猪刀」。");
    expect(battleResultLine({ outcome: "win", foeName: "甲", lethal: true, spoils: { money: 0, items: [] } }).text).toContain("甲身上没搜出什么");
  });

  it("伏雪憩息、低头干饭这类回气招写运起，不写打谁", () => {
    const r = { round: 2, playerMove: { name: "漫天花雨", type: "攻击" }, npcMove: { name: "伏雪憩息", slot: "回气", type: "状态" }, result: { nameB: "雪豹", damageToB: 46 } };
    expect(duelFactLine(r)).toBe("第2回合 你以「漫天花雨」打雪豹46点；雪豹运起「伏雪憩息」。");
  });

  it("提示词写明结局主语照结局行、地点不泛化", () => {
    const { sys } = buildDuelNarrationPrompt([], { place: "鱼定村·老孙饭馆" });
    expect(sys).toContain("不得颠倒主语");
    expect(sys).toContain("不要泛化成村口、街头");
  });
});

describe("战报笔法：团战起手轮换与收尾写出过程", () => {
  it("提示词要求不固定同一人起手，收尾必须写过程、不照抄梗概", async () => {
    const { buildDuelNarrationPrompt } = await import("./duelBrief.js");
    const { sys } = buildDuelNarrationPrompt([{ round: 1, playerMove: { name: "拳" }, npcMove: { name: "掌" }, result: {} }], { outcomeText: "你胜", aftermath: "恶丐逃走，苏唐道谢" });
    expect(sys).toContain("不要每回合都从同一个人起手");
    expect(sys).toContain("必须把它写成有过程的完整收尾");
    expect(sys).toContain("严禁照抄梗概原文");
  });
});
