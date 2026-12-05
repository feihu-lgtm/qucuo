import { describe, expect, it } from "vitest";
import { buildDuelNarrationPrompt, duelFactLine, duelFactLogs, duelNarrationSlots, parseDuelNarration } from "./duelBrief.js";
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
    expect(user).toContain("你以「野球拳」打老孙92点");
    expect(sys).toContain('"ending"');
    expect(sys).toContain("一口鲜血");
    expect(sys).toContain("玩家一律写「你」");
  });

  it("切磋结局写认输、生死战结局写断气；带收尾梗概", () => {
    expect(buildDuelNarrationPrompt([round], { lethal: true }).sys).toContain("倒下的一方是死了");
    const { sys, user } = buildDuelNarrationPrompt([round], { outcomeText: "你胜", place: "大草甸", aftermath: "赶走野狼后牵牛回寨，阿索分了半块糌粑。" });
    expect(sys).toContain("赶紧抱拳认输");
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
    expect(next.map((entry) => entry.text.trim())).toEqual(["> 切磋", "第1回合 你以「野球拳」打老孙92点；老孙运起「回气」。", "拳到。", "结局 你胜", "老孙认输。", "> 下一场"]);
    expect(insertBackfill(log, "gone", duelNarrationSlots({ rounds: ["x"], ending: "y" }))).toBe(log);
  });
});
