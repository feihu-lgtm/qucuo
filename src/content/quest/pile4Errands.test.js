// 第四堆任务跑腿化行为级测试（天龙/雪山/鱼定土司/虎王/神兵）。
// 空手不过、收件人不在场不过、齐了才过、标题无编号、分支不被自动吞。
import { describe, expect, it } from "vitest";
import { QUCUO_QUESTS } from "../../domain/data/quests/qucuoQuests.js";
import { forceAdvanceQuest } from "../../features/quest/logic.js";
import { getLocalQuestStage } from "../../domain/rules/quests/localStages.js";
import { alreadySatisfiedCollectRule } from "../../domain/rules/quests/rules.js";

const q = (id) => QUCUO_QUESTS.find((entry) => entry.id === id);

describe("标题去内部编号（第四堆）", () => {
  const mine = QUCUO_QUESTS.filter((entry) =>
    /^(tianlong|xueshan|yudingtusi|tusiline|divine)/.test(entry.id));
  it("标题不带天N/雪N/府N/天支N/雪支N/府支N类编号", () => {
    expect(mine.length).toBeGreaterThan(15);
    for (const entry of mine) {
      expect(entry.title, `${entry.id}: ${entry.title}`).not.toMatch(/^(天|雪|府)\d+·/);
      expect(entry.title, `${entry.id}: ${entry.title}`).not.toMatch(/^(天支|雪支|府支)\d+·/);
    }
  });
});

describe("暗弩寻源（localOnly）：缴弩带回才定夺", () => {
  const quest = q("yudingtusi_side2_anu_xunyuan");
  const mkState = (inv) => ({
    questProgress: { yudingtusi_side2_anu_xunyuan: { status: "active", currentStageIndex: 1 } },
    inv, flags: [], char: {},
    room: { name: "鱼定土司", npcs: [{ name: "格桑顿珠", id: "resident_gesangdunzhu" }] },
    innerRoomName: "护卫厅", varTree: {},
  });
  it("没缴到暗弩——护卫厅定夺段不展开", () => {
    expect(getLocalQuestStage(quest, mkState([]))).toBeNull();
  });
  it("暗弩在手——定夺段展开", () => {
    expect(getLocalQuestStage(quest, mkState([{ name: "军械暗弩" }]))?.id).toBe("report");
  });
});

describe("墙外青稞（localOnly）：prepend 领粮段+粮袋链", () => {
  const quest = q("yudingtusi_side3_qiangwai_qingke");
  it("首段在梅朵闺房领粮、次段送粮须粮袋在身", () => {
    expect(quest.stages[0].id).toBe("accept");
    expect(quest.stages[1].requiresItems).toContain("梅朵的青稞粮袋");
  });
});

describe("虎王猎场（非 localOnly）deliver 复命闸", () => {
  const quest = q("divine_huxiao");
  const s4 = quest.stages.find((st) => st.id === "s4_zhigong");
  const mkState = (inv, npcs) => ({
    questProgress: { divine_huxiao: { status: "active", currentStageIndex: 3 } },
    inv, flags: [], char: {},
    room: { name: "鱼定村", npcs }, innerRoomName: null, varTree: {},
  });
  it("复命段声明向老猎户交付虎王的牙筋", () => {
    expect(s4.deliver).toEqual({ item: "虎王的牙筋", to: "老猎户" });
  });
  it("空手点 ❢——不推进", () => {
    expect(forceAdvanceQuest(mkState([], [{ name: "老猎户" }]), quest, "quest_huxiao_s4").changes).toEqual({});
  });
  it("有牙筋但老猎户不在场（room.npcs=[]）——不推进", () => {
    expect(forceAdvanceQuest(mkState([{ name: "虎王的牙筋" }], []), quest, "quest_huxiao_s4").changes).toEqual({});
  });
  it("带牙筋回老猎户跟前——推进置旗且牙筋被扣", () => {
    const state = mkState([{ name: "虎王的牙筋" }], [{ name: "老猎户" }]);
    const result = forceAdvanceQuest(state, quest, "quest_huxiao_s4");
    expect(result.changes).not.toEqual({});
    const nextFlags = typeof result.changes.flags === "function" ? result.changes.flags(state.flags) : result.changes.flags;
    expect(nextFlags).toContain("quest_huxiao_s4");
    const nextInv = typeof result.changes.inv === "function" ? result.changes.inv(state.inv) : state.inv;
    expect(nextInv.some((i) => (i.name || i) === "虎王的牙筋")).toBe(false);
  });
});

describe("霜天问剑（非 localOnly）deliver keep 证物不扣", () => {
  const quest = q("divine_shuangtianyue");
  const mkState = (inv, npcs) => ({
    questProgress: { divine_shuangtianyue: { status: "active", currentStageIndex: 3 } },
    inv, flags: [], char: {},
    room: { name: "雪山派", npcs }, innerRoomName: null, varTree: {},
  });
  it("带剑回何雨谢跟前——推进且霜天月不扣（keep）", () => {
    const state = mkState([{ name: "霜天月" }], [{ name: "何雨谢" }]);
    const result = forceAdvanceQuest(state, quest, "quest_shuangtianyue_s4");
    expect(result.changes).not.toEqual({});
    const nextInv = typeof result.changes.inv === "function" ? result.changes.inv(state.inv) : state.inv;
    expect(nextInv.some((i) => (i.name || i) === "霜天月")).toBe(true);
  });
  it("空手/何雨谢不在场——不推进", () => {
    expect(forceAdvanceQuest(mkState([], [{ name: "何雨谢" }]), quest, "quest_shuangtianyue_s4").changes).toEqual({});
    expect(forceAdvanceQuest(mkState([{ name: "霜天月" }], []), quest, "quest_shuangtianyue_s4").changes).toEqual({});
  });
});

describe("collect+deliver/choices 同段不自动吞（引擎契约复验）", () => {
  it("包里忽然有了采集物——alreadySatisfiedCollectRule 不替我推进第四堆任何含 deliver/choices 的段", () => {
    // 全量扫：凡 collect 与 deliver/choices 同段的 stage，规则不得自动推进
    for (const quest of QUCUO_QUESTS.filter((entry) => /^(tianlong|xueshan|yudingtusi|tusiline|divine)/.test(entry.id))) {
      quest.stages?.forEach((stage, idx) => {
        if (!stage.collect || (!stage.deliver && !stage.choices)) return;
        const items = (Array.isArray(stage.collect) ? stage.collect : [stage.collect]).map((c) => ({ name: c.item }));
        const state = {
          questProgress: { [quest.id]: { status: "active", currentStageIndex: idx } },
          inv: items, flags: [], char: {},
          room: { name: "鱼定村", npcs: [] }, innerRoomName: null, varTree: {},
        };
        expect(alreadySatisfiedCollectRule.run(state, {}), `${quest.id}#${stage.id}`).toBeNull();
      });
    }
  });
});

describe("Review 返修钉死（#742 首轮三条）", () => {
  it("巡山催粮 collect 段不设账册 evidence 闸——旧档不会被 visibility 困死", () => {
    const collect = q("yudingtusi_1_xunshan_cuiliang").stages.find((st) => st.id === "collect");
    expect(collect.requiresItems ?? []).not.toContain("卷角欠粮册");
    // 且全线任何段都不再要这件一发入魂的物证
    for (const st of q("yudingtusi_1_xunshan_cuiliang").stages) {
      expect(st.requiresItems ?? []).not.toContain("卷角欠粮册");
    }
  });

  it("护送最后一程 s3 不设空闸——佩刀是玩家留存的物证不是交付物", () => {
    const s3 = q("tusiline_4_husong").stages.find((st) => st.id === "s3_daughter");
    expect(s3.requiresItems ?? []).toEqual([]);
  });

  it("交付/消耗型证物段必须 consumeItems 落账，不再留在背包", () => {
    const cases = [
      ["xueshan_2_hanji_tang", "deliver", ["寒泉雪莲"]],
      ["xueshan_1_shuangjie_wenmen", "report", ["雪山粮车盐草包"]],
      ["yudingtusi_side2_anu_xunyuan", "report", ["军械暗弩"]],
    ];
    for (const [qid, sid, items] of cases) {
      const st = q(qid).stages.find((x) => x.id === sid);
      expect(st?.onReach?.consumeItems, `${qid}#${sid}`).toEqual(items);
    }
  });

  it("consumeItems 真从背包扣掉——行为级（墙外青稞两袋全扣）", async () => {
    const { resolveStageRewards, stageRewardPatches } = await import("../../domain/rules/quests/questRewards.js");
    const st = q("yudingtusi_side3_qiangwai_qingke").stages.find((x) => x.id === "deliver");
    const rewards = resolveStageRewards(st, ["quest_tss3_deliver"]);
    const patches = stageRewardPatches(rewards);
    const inv = [{ name: "梅朵的青稞粮袋" }, { name: "梅朵的青稞粮袋" }, { name: "随身干粮" }];
    const after = patches.reduce((acc, patch) => {
      if (patch.path !== "inv") return acc;
      const next = patch.value(acc.inv);
      return { ...acc, inv: next };
    }, { inv });
    expect(after.inv.filter((i) => i.name === "梅朵的青稞粮袋")).toHaveLength(0);
    expect(after.inv.some((i) => i.name === "随身干粮")).toBe(true);
  });
});
