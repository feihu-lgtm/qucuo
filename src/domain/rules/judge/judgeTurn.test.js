import { describe, expect, it } from "vitest";
import { judgeTurn, renderJudgeVerdict, renderCausalBudget } from "./judgeTurn.js";
import { createClapboardEntry } from "../clapboard/clapboard.js";

// 可重复 rng：按给定序列循环出牌
function seqRng(values) {
  let i = 0;
  return () => values[i++ % values.length];
}

const NPCS = [
  { name: "才旦", personality: "爽朗直率", brief: "猎户", moves: [{ name: "猎叉刺" }] },
  { name: "八云", personality: "冷傲孤高", brief: "雪山弟子" },
];

const VAR_TREE = { 角色: { 才旦: { 好感度: 70 } } };

const INV = [{ id: "it_8f3a", name: "霜牙短刀", category: "weapon", quality: "蓝" }];

function baseEnvelope(extra = {}) {
  return { turn: 42, day: 2, place: "鱼定村·茶馆", npcs: NPCS, varTree: VAR_TREE, inv: INV, entries: [], budget: { riskLevel: 1 }, ...extra };
}

describe("judgeTurn 第一步：refIds 知情权核验", () => {
  const entries = [
    createClapboardEntry({ kind: "raw_memory", turn: 18, seq: 2, witnesses: ["主角", "呼延雪"], publicText: "呼延雪拍剑", rawText: "呼延雪拍剑*心理*" }),
    createClapboardEntry({ kind: "fact_index", turn: 18, seq: 3, witnesses: [], publicText: "村口贴了告示" }),
  ];

  it("不知情 NPC 拆独立反应导引，公共条目人人知情", () => {
    const verdict = judgeTurn(baseEnvelope({ entries }), { read: "", refIds: ["P18_2", "F18_3"], actions: [], proposals: [] }, { rng: seqRng([0.9]) });
    const caidan = verdict.reactionGuides.find((g) => g.npc === "才旦");
    // P18_2 见证者只含主角与呼延雪——才旦不知情，拆独立导引
    expect(caidan.unknownRefIds).toContain("P18_2");
    expect(caidan.guidance).toContain("不知晓");
    // F18_3 witnesses 空 = 公共常识
    expect(caidan.knownRefIds).toContain("F18_3");
  });

  it("查无此条目的引用记入 notes 不崩", () => {
    const verdict = judgeTurn(baseEnvelope({ entries }), { read: "", refIds: ["P99_9"], actions: [], proposals: [] }, { rng: seqRng([0.5]) });
    expect(verdict.notes.join()).toContain("查无此条目");
  });
});

describe("judgeTurn 第二步：赠礼/赔罪/求教收拒", () => {
  it("豪爽高好感 + 偏爱命中（猎户爱 weapon）低骰收礼：TRANSFER_ITEM + MUTATE_SOCIAL", () => {
    const verdict = judgeTurn(baseEnvelope(), {
      read: "", refIds: [],
      actions: [{ kind: "give", target: "才旦", itemId: "it_8f3a", direction: "none", stance: "sincere" }],
      proposals: [],
    }, { rng: seqRng([0.1]) });
    const transfer = verdict.facts.find((f) => f.op === "TRANSFER_ITEM");
    expect(transfer).toBeTruthy();
    expect(transfer.itemName).toBe("霜牙短刀");
    expect(transfer.from).toBe("player");
    expect(transfer.to).toBe("才旦");
    expect(transfer.id).toBe("F42_1");
    const social = verdict.facts.find((f) => f.op === "MUTATE_SOCIAL");
    expect(social.affectionDelta).toBeGreaterThan(0);
    expect(verdict.allowSpontaneousPact).toBe(true);
  });

  it("送礼改制：冷傲零好感也不再拒收——收礼是体面，TRANSFER_ITEM 照签", () => {
    const verdict = judgeTurn(baseEnvelope(), {
      read: "", refIds: [],
      actions: [{ kind: "give", target: "八云", itemId: "it_8f3a", direction: "none", stance: "casual" }],
      proposals: [],
    }, { rng: seqRng([0.99]) });
    expect(verdict.facts.filter((f) => f.op === "TRANSFER_ITEM")).toHaveLength(1);
  });

  it("送礼改制：气头上拒收——物件不动零好感", () => {
    const env = baseEnvelope();
    env.varTree = { ...(env.varTree || {}), 角色: { ...(env.varTree?.角色 || {}), 八云: { 生气状态: { active: true } } } };
    const verdict = judgeTurn(env, {
      read: "", refIds: [],
      actions: [{ kind: "give", target: "八云", itemId: "it_8f3a", direction: "none", stance: "casual" }],
      proposals: [],
    }, { rng: seqRng([0.99]) });
    expect(verdict.facts.filter((f) => f.op === "TRANSFER_ITEM")).toHaveLength(0);
    expect(verdict.notes.join()).toContain("未易主");
  });

  it("求教：tier 不足授技降级点拨；T2 以上签发 BESTOW_SKILL 空白天机券", () => {
    const low = judgeTurn(baseEnvelope({ budget: {} }), {
      read: "", refIds: [],
      actions: [{ kind: "learn", target: "才旦", itemId: "", direction: "none", stance: "sincere" }],
      proposals: [],
    }, { rng: seqRng([0.05]) });
    // 无涉险无代价 → 恒 T0 → 降级点拨
    const tipoff = low.facts.find((f) => f.op === "PROGRESS_CULTIVATION");
    expect(tipoff).toBeTruthy();
    // WO-11 落盘可消费：potDelta/expDelta/neigongDelta/stageDelta 至少一项非空
    expect(tipoff.potDelta).toBeGreaterThan(0);
    expect(low.warrants).toHaveLength(0);
    expect(low.notes.join()).toContain("降为点拨");

    const high = judgeTurn(baseEnvelope({ budget: { riskLevel: 3, costPaid: 10, tension: 80 } }), {
      read: "", refIds: [],
      actions: [{ kind: "learn", target: "才旦", itemId: "", direction: "none", stance: "sincere" }],
      proposals: [],
    }, { rng: seqRng([0.05]) });
    expect(high.warrants.some((w) => w.op === "BESTOW_SKILL")).toBe(true);
  });
});

describe("judgeTurn 第三步：inspect_container 三关", () => {
  const inspect = { kind: "inspect_container", target: "木箱", itemId: "", direction: "none", stance: "casual" };

  it("已坍缩容器无所得", () => {
    const verdict = judgeTurn(baseEnvelope({ containers: { 木箱: { collapsed: true } } }),
      { read: "", refIds: [], actions: [inspect], proposals: [] }, { rng: seqRng([0]) });
    expect(verdict.facts.filter((f) => f.op === "GRANT_ITEM")).toHaveLength(0);
    expect(verdict.notes.join()).toContain("已坍缩");
  });

  it("第一关：预设物必中", () => {
    const verdict = judgeTurn(baseEnvelope({ containers: { 木箱: { collapsed: false, presetItems: [{ id: "it_pre", name: "铁钥匙" }] } } }),
      { read: "", refIds: [], actions: [inspect], proposals: [] }, { rng: seqRng([0.9]) });
    expect(verdict.facts.some((f) => f.itemName === "铁钥匙")).toBe(true);
  });

  it("第二关：无预设物时备料物直取", () => {
    const verdict = judgeTurn(baseEnvelope({
      containers: { 木箱: { collapsed: false, presetItems: [] } },
      prepItems: [{ id: "prep_5_1", name: "豹皮护腕", containerId: "木箱" }], // WO-24E 裁决：exact containerId 匹配才发
    }), { read: "", refIds: [], actions: [inspect], proposals: [] }, { rng: seqRng([0.9]) });
    expect(verdict.facts.some((f) => f.itemName === "豹皮护腕")).toBe(true);
  });

  it("第三关：natural fit 低骰中签空白天机券，affixes 随 pointBudget 圈定", () => {
    const verdict = judgeTurn(baseEnvelope({
      containers: { 木箱: { collapsed: false } },
      budget: { riskLevel: 2, costPaid: 10, tension: 60 },  // T2 → pointBudget 2
    }), {
      read: "", refIds: [], actions: [inspect],
      proposals: [{ claim: "箱底有把匕首", kind: "find_item", fit: "natural" }],
    }, { rng: seqRng([0.1]) });
    const warrant = verdict.warrants.find((w) => w.op === "GRANT_ITEM");
    expect(warrant).toBeTruthy();
    expect(warrant.pointBudget).toBe(2);
    expect(warrant.allowedAffixes.length).toBeGreaterThan(0);
    expect(warrant.origin.turn).toBe(42);
  });

  it("第三关：absurd fit 高骰不达标降级残页线索", () => {
    const verdict = judgeTurn(baseEnvelope({ containers: { 木箱: { collapsed: false } } }), {
      read: "", refIds: [], actions: [inspect],
      proposals: [{ claim: "箱底藏着屠龙刀", kind: "find_item", fit: "absurd" }],
    }, { rng: seqRng([0.9]) });
    expect(verdict.warrants.filter((w) => w.op === "GRANT_ITEM")).toHaveLength(0);
    const scene = verdict.facts.find((f) => f.op === "ALTER_WORLD_SCENE");
    expect(scene.detail).toContain("残页");
    // WO-11 可消费形状：sceneKey + key/value（materializeFacts 只认 updates/key-value/note）
    expect(scene.sceneKey).toBeTruthy();
    expect(scene.key).toBe("clue");
    expect(scene.value).toContain("残页");
    expect(verdict.notes.join()).toContain("降级为残页线索");
  });

  it("悬空道具落点优先：有悬空道具时直接落它不发券", () => {
    const verdict = judgeTurn(baseEnvelope({
      containers: { 木箱: { collapsed: false } },
      floatingItems: [{ id: "it_float", name: "无名剑谱", placed: false }],
    }), {
      read: "", refIds: [], actions: [inspect],
      proposals: [{ claim: "箱底有本剑谱", kind: "find_item", fit: "natural" }],
    }, { rng: seqRng([0.1]) });
    expect(verdict.facts.some((f) => f.itemName === "无名剑谱")).toBe(true);
    expect(verdict.warrants.filter((w) => w.op === "GRANT_ITEM")).toHaveLength(0);
  });
});

describe("judgeTurn 第四步：签发形状与渲染", () => {
  it("facts id 连续编号 F<turn>_<seq>，verdict 含 tier/pacingWords/warrants/allowSpontaneousPact", () => {
    const verdict = judgeTurn(baseEnvelope(), {
      read: "", refIds: [],
      actions: [{ kind: "give", target: "才旦", itemId: "it_8f3a", direction: "none", stance: "sincere" }],
      proposals: [],
    }, { rng: seqRng([0.1]) });
    expect(verdict.facts[0].id).toBe("F42_1");
    expect(verdict.facts[1].id).toBe("F42_2");
    expect(verdict.causalTier).toBeTruthy();
    expect(verdict.pacingWords).toBe(320);
  });

  it("同 rng 序列同输入恒同输出（纯函数）", () => {
    const intake = { read: "", refIds: [], actions: [{ kind: "give", target: "才旦", itemId: "it_8f3a", direction: "none", stance: "sincere" }], proposals: [] };
    const a = judgeTurn(baseEnvelope(), intake, { rng: seqRng([0.3, 0.7]) });
    const b = judgeTurn(baseEnvelope(), intake, { rng: seqRng([0.3, 0.7]) });
    expect(a).toEqual(b);
  });

  it("renderJudgeVerdict/renderCausalBudget 渲染非空；空输入返回空串", () => {
    const verdict = judgeTurn(baseEnvelope(), {
      read: "", refIds: [],
      actions: [{ kind: "give", target: "才旦", itemId: "it_8f3a", direction: "none", stance: "sincere" }],
      proposals: [],
    }, { rng: seqRng([0.1]) });
    const text = renderJudgeVerdict(verdict);
    expect(text).toContain("⟦F42_1⟧");
    expect(text).toContain("TRANSFER_ITEM");
    expect(renderJudgeVerdict(null)).toBe("");
    expect(renderCausalBudget(verdict.budget)).toContain("品阶上限");
    expect(renderCausalBudget(null)).toBe("");
  });

  it("talkOnly 真白名单：appease 在纯搭话回合不触发随机社交", () => {
    const verdict = judgeTurn(
      { turn: 5, day: 1, place: "鱼定村", npcs: [{ name: "八云" }], varTree: { 角色: {} }, inv: [], talkOnly: true },
      { read: "", refIds: [], actions: [
        { kind: "appease", target: "八云", itemId: "", direction: "none", stance: "sincere" },
      ], proposals: [] },
      { rng: () => 0 },
    );
    // appease 被白名单拦截：零社交事实，notes 留痕
    expect(verdict.facts.filter((f) => f.op === "MUTATE_SOCIAL")).toHaveLength(0);
    expect(verdict.notes.some((n) => n.includes("appease"))).toBe(true);
  });

  it("无好感轨道对象判官不产社交事实（第一道防线）", () => {
    for (const npc of [{ name: "雪豹", beast: true }, { name: "石佛", intimacy: { forbidden: true } }]) {
      const verdict = judgeTurn(
        { turn: 5, day: 1, place: "鱼定村", npcs: [npc], varTree: { 角色: {} }, inv: [], talkOnly: true },
        { read: "", refIds: [], actions: [
          { kind: "talk", target: npc.name, itemId: "", direction: "none", stance: "sincere" },
        ], proposals: [] },
        { rng: () => 0.5 },
      );
      expect(verdict.facts.filter((f) => f.op === "MUTATE_SOCIAL")).toHaveLength(0);
    }
    // 对照：cannotSpeak 不是无轨道，正常产事实
    const verdict = judgeTurn(
      { turn: 5, day: 1, place: "鱼定村", npcs: [{ name: "哑仆", cannotSpeak: true }], varTree: { 角色: {} }, inv: [], talkOnly: true },
      { read: "", refIds: [], actions: [
        { kind: "talk", target: "哑仆", itemId: "", direction: "none", stance: "sincere" },
      ], proposals: [] },
      { rng: () => 0.5 },
    );
    expect(verdict.facts.some((f) => f.op === "MUTATE_SOCIAL")).toBe(true);
  });

  it("WO-16C 移动拾取条件券：pickupJudgment 只签 warrant 不进 facts，数值锁定", () => {
    const verdict = judgeTurn(
      { turn: 7, day: 1, place: "野径", npcs: [], varTree: { 角色: {} }, inv: [],
        pickupJudgment: { quality: "蓝", category: "accessory" } },
      { read: "", refIds: [], actions: [], proposals: [] },
      { rng: () => 0.5 },
    );
    // facts 里不得有该 GRANT_ITEM（条件券不先发事实）
    expect(verdict.facts.filter((f) => f.op === "GRANT_ITEM")).toHaveLength(0);
    const w = verdict.warrants.find((x) => x.conditional);
    expect(w).toBeTruthy();
    expect(w.quality).toBe("蓝");
    expect(w.category).toBe("accessory");
    expect(w.pointBudget).toBe(0);
    expect(w.allowedAffixes).toEqual([]);
    expect(w.factId).toBeTruthy();
  });

  it("WO-16C 无 pickupJudgment 或 talkOnly 不签条件券", () => {
    const noJudgment = judgeTurn(
      { turn: 7, day: 1, place: "野径", npcs: [], varTree: { 角色: {} }, inv: [] },
      { read: "", refIds: [], actions: [], proposals: [] },
      { rng: () => 0.5 },
    );
    expect(noJudgment.warrants.filter((x) => x.conditional)).toHaveLength(0);
    const talkOnly = judgeTurn(
      { turn: 7, day: 1, place: "野径", npcs: [], varTree: { 角色: {} }, inv: [], talkOnly: true,
        pickupJudgment: { quality: "蓝", category: "misc" } },
      { read: "", refIds: [], actions: [], proposals: [] },
      { rng: () => 0.5 },
    );
    expect(talkOnly.warrants.filter((x) => x.conditional)).toHaveLength(0);
  });

  it("renderJudgeVerdict 条件券显示品质类别与双证据语义", async () => {
    const { renderJudgeVerdict } = await import("./judgeTurn.js");
    const text = renderJudgeVerdict({
      causalTier: "T1", pacingWords: 320, facts: [],
      warrants: [{ warrantId: "W7_1", factId: "F7_1", op: "GRANT_ITEM", conditional: true, category: "misc", quality: "蓝", pointBudget: 0, allowedAffixes: [] }],
    });
    expect(text).toContain("条件拾取券");
    expect(text).toContain("蓝");
    expect(text).toContain("⟦F7_1⟧");
    expect(text).toContain("⟦W7_1⟧");
  });
});

describe("WO-21B 判官签发类目迁移：谊→恩、隙→怨、和→见", () => {
  it("搭话投机签「恩」不签谊；言语冲撞签「怨」不签隙", () => {
    const warm = judgeTurn(baseEnvelope(), {
      read: "", refIds: [],
      actions: [{ kind: "talk", target: "才旦", itemId: "", direction: "none", stance: "sincere" }],
      proposals: [],
    }, { rng: seqRng([0.5]) });
    const pos = warm.facts.find((f) => f.op === "MUTATE_SOCIAL");
    expect(pos.ledgerKind).toBe("恩");

    const cold = judgeTurn(baseEnvelope(), {
      read: "", refIds: [],
      actions: [{ kind: "talk", target: "才旦", itemId: "", direction: "none", stance: "forceful" }],
      proposals: [],
    }, { rng: seqRng([0.5]) });
    const neg = cold.facts.find((f) => f.op === "MUTATE_SOCIAL");
    if (neg) expect(neg.ledgerKind).toBe("怨"); // forceful 负映射存在时才签，签了就必须是怨
  });

  it("appease 收下签「见」不签和", () => {
    const verdict = judgeTurn(baseEnvelope(), {
      read: "", refIds: [],
      actions: [{ kind: "appease", target: "才旦", itemId: "", direction: "none", stance: "sincere" }],
      proposals: [],
    }, { rng: seqRng([0.01]) });
    const social = verdict.facts.find((f) => f.op === "MUTATE_SOCIAL");
    expect(social).toBeTruthy();
    expect(social.ledgerKind).toBe("见");
    // 全链不再出现旧类目
    expect(JSON.stringify(verdict.facts)).not.toMatch(/"ledgerKind":"[谊隙和]"/);
  });
});

describe("F8：对象落空的破费重定向 free_act 链", () => {
  it("give 对象「无」+ outcome 破费 + 原话写数额——必须扣银落账", () => {
    const act = { kind: "give", target: "无", item: "银两", itemId: "", direction: "none", stance: "clever", outcome: "破费", risk: "无", text: "花五两银子请脚夫喝一碗热茶" };
    const verdict = judgeTurn(baseEnvelope({
      playerInput: "花五两银子请路边歇脚的脚夫喝一碗热茶，顺便买一两碎茶带走，打听山里的动静",
      char: { money: 20, special: {} },
    }), { read: "", refIds: [], actions: [act], proposals: [] }, { rng: seqRng([0.5]) });
    const silver = verdict.facts.find((f) => f.op === "CHANGE_VITALS_SILVER" && Number.isFinite(f.moneyDelta));
    expect(silver).toBeTruthy();
    expect(silver.moneyDelta).toBe(-5); // 原话五两
    expect(verdict.notes.join()).toContain("破费");
  });
  it("trade 对象不在场 + outcome 破费——同样重定向扣银", () => {
    const act = { kind: "trade", target: "不存在的人", item: "银两", itemId: "", direction: "none", stance: "casual", outcome: "破费", risk: "无", text: "花三两银子买碎茶" };
    const verdict = judgeTurn(baseEnvelope({
      playerInput: "花三两银子买一两碎茶",
      char: { money: 20, special: {} },
    }), { read: "", refIds: [], actions: [act], proposals: [] }, { rng: seqRng([0.5]) });
    const silver = verdict.facts.find((f) => f.op === "CHANGE_VITALS_SILVER" && Number.isFinite(f.moneyDelta));
    expect(silver).toBeTruthy();
    expect(silver.moneyDelta).toBe(-3);
  });
  it("Review 修：小数数额（1.5两）不按尾数错扣——保守不签或按钱文另取", () => {
    const act = { kind: "give", target: "无", item: "银两", itemId: "", direction: "none", stance: "casual", outcome: "破费", risk: "无", text: "花1.5两银子买茶" };
    const verdict = judgeTurn(baseEnvelope({
      playerInput: "花1.5两银子买茶",
      char: { money: 20, special: {} },
    }), { read: "", refIds: [], actions: [act], proposals: [] }, { rng: seqRng([0.5]) });
    const silver = verdict.facts.find((f) => f.op === "CHANGE_VITALS_SILVER" && Number.isFinite(f.moneyDelta));
    // 绝不按 5 两错扣——查价链无原话可认时走货架/兜底价（小额），总之不等于 -5
    if (silver) expect(silver.moneyDelta).not.toBe(-5);
  });
  it("Review 二修：余额+小数付款——不按余额错扣；句读后整数价不误伤", () => {
    // ①「身上有50两银子，付1.5两房钱」：小数不可解析→不签名原话价，绝不当 50 扣
    const act1 = { kind: "give", target: "无", item: "银两", itemId: "", direction: "none", stance: "casual", outcome: "破费", risk: "无", text: "身上有50两银子，付1.5两房钱" };
    const v1 = judgeTurn(baseEnvelope({
      playerInput: "身上有50两银子，付1.5两房钱",
      char: { money: 60, special: {} },
    }), { read: "", refIds: [], actions: [act1], proposals: [] }, { rng: seqRng([0.5]) });
    const s1 = v1.facts.find((f) => f.op === "CHANGE_VITALS_SILVER" && Number.isFinite(f.moneyDelta));
    if (s1) expect(s1.moneyDelta).not.toBe(-50);
    // ②「买茶.5两银子」ASCII 句读后的整数价仍认 5 两（不误伤为小数尾）
    const act2 = { ...act1, text: "买了些碎茶.5两银子递过去" };
    const v2 = judgeTurn(baseEnvelope({
      playerInput: "买了些碎茶.5两银子递过去",
      char: { money: 60, special: {} },
    }), { read: "", refIds: [], actions: [act2], proposals: [] }, { rng: seqRng([0.5]) });
    const s2 = v2.facts.find((f) => f.op === "CHANGE_VITALS_SILVER" && Number.isFinite(f.moneyDelta));
    expect(s2).toBeTruthy();
    expect(s2.moneyDelta).toBe(-5);
  });
  it("give 对象在场时仍走赠礼链不重定向", () => {
    const act = { kind: "give", target: "才旦", item: "青稞酒", itemId: "", direction: "none", stance: "casual", outcome: "破费", risk: "无", text: "送酒" };
    const verdict = judgeTurn(baseEnvelope(), { read: "", refIds: [], actions: [act], proposals: [] }, { rng: seqRng([0.01]) });
    // 在场对象走 give 裁决（收/拒），绝不进破费链双扣
    expect(verdict.notes.join()).not.toContain("对象落空但声明破费");
  });
});

describe("D3：带前提动作确定性裁决", () => {
  const condInspect = {
    kind: "inspect_container", target: "木箱", itemId: "", direction: "none", stance: "casual",
    condition: "其他", condition_text: "要是没人看见",
  };
  it("条件翻箱前提未成（场上有人）：不坍缩、不给物、禁写成功批注", () => {
    const verdict = judgeTurn(baseEnvelope({
      containers: { 木箱: { collapsed: false, presetItems: [{ id: "it_pre", name: "铁钥匙" }] } },
    }), { read: "", refIds: [], actions: [condInspect], proposals: [] }, { rng: seqRng([0.9]) });
    expect(verdict.facts.filter((f) => f.op === "GRANT_ITEM")).toHaveLength(0);
    expect(verdict.notes.join()).toContain("条件未成立");
    expect(verdict.notes.join()).toContain("严禁写成已经动手或已经得手");
    // 容器不被消费——verdict 里无坍缩产物（collapse 相关的容器写不出现）
    expect(JSON.stringify(verdict)).not.toContain("铁钥匙");
  });
  it("条件翻箱前提成立（四下无人）：照常结算并记前提成立批注", () => {
    const verdict = judgeTurn(baseEnvelope({
      containers: { 木箱: { collapsed: false, presetItems: [{ id: "it_pre", name: "铁钥匙" }] } },
      // D3：conditionCtx 经 envelope 注入——judgePhase 在前置路由刷新后传入在场实况
      conditionCtx: { visibleNpcs: [] },
    }), { read: "", refIds: [], actions: [condInspect], proposals: [] }, { rng: seqRng([0.9]) });
    expect(verdict.notes.join()).toContain("条件已达成");
    expect(verdict.facts.some((f) => f.itemName === "铁钥匙")).toBe(true);
  });
  it("被拒信号传递：give 拒收后续 duel 条件「被拒」成立", () => {
    // 才旦厌弃/低好感时拒收礼——构造必拒场景（物未携身，拒收口径最稳：target 有厌弃）
    const giveAct = { kind: "give", target: "才旦", itemId: "青稞酒", direction: "none", stance: "casual", text: "把青稞酒送给才旦" };
    const duelAct = { kind: "duel", target: "才旦", itemId: "", direction: "none", stance: "forceful", text: "拔刀切磋", condition: "被拒", condition_text: "他若不收" };
    const verdict = judgeTurn(baseEnvelope(), { read: "", refIds: [], actions: [giveAct, duelAct], proposals: [] }, { rng: seqRng([0.99]) });
    const duelResult = (verdict.conditionResults || []).find((r) => r.action.kind === "duel");
    expect(verdict.lastActionOutcome).toBeTruthy();
    // give 拒收与否取决于掷骰——拒则 duel 成立，收则不成立；两路都必须有裁决记录
    expect(duelResult).toBeTruthy();
    if (verdict.lastActionOutcome.rejected) expect(duelResult.met).toBe(true);
    else expect(duelResult.met).toBe(false);
  });
  it("condition 为「无」或缺省照旧结算", () => {
    const plain = { ...condInspect, condition: "无", condition_text: "" };
    const verdict = judgeTurn(baseEnvelope({
      containers: { 木箱: { collapsed: false, presetItems: [{ id: "it_pre", name: "铁钥匙" }] } },
    }), { read: "", refIds: [], actions: [plain], proposals: [] }, { rng: seqRng([0.9]) });
    expect(verdict.facts.some((f) => f.itemName === "铁钥匙")).toBe(true);
    // 缺省（无 condition 键）旧形状也照常
    const legacy = { kind: "inspect_container", target: "木箱", itemId: "", direction: "none", stance: "casual" };
    const v2 = judgeTurn(baseEnvelope({
      containers: { 木箱: { collapsed: false, presetItems: [{ id: "it_pre", name: "铁钥匙" }] } },
    }), { read: "", refIds: [], actions: [legacy], proposals: [] }, { rng: seqRng([0.9]) });
    expect(v2.facts.some((f) => f.itemName === "铁钥匙")).toBe(true);
  });
});

describe("S2 hostile 敌意档：辱骂签负好感+怨，暴烈性情置生气", () => {
  const HOSTILE_NPCS = [
    { name: "铁掌柜", personality: "暴烈如火", brief: "客栈掌柜" },
    { name: "温伙计", personality: "温善和气", brief: "伙计" },
  ];
  function hostileEnv() {
    return { turn: 42, day: 2, place: "天都镇·客栈", npcs: HOSTILE_NPCS, varTree: { 角色: {} }, inv: [], entries: [], budget: { riskLevel: 1 } };
  }
  function hostileIntake(target, text) {
    return { read: "", refIds: [], actions: [{ kind: "talk", target, item: "无", itemId: "", direction: "none", condition: "无", condition_text: "", stance: "hostile", outcome: "无", risk: "无", confidence: 0.9, text }], proposals: [] };
  }

  it("骂掌柜（hostile）：签 -3 负好感，ledgerKind 为怨", () => {
    const verdict = judgeTurn(hostileEnv(), hostileIntake("铁掌柜", "当众羞辱你这黑心掌柜"), { rng: seqRng([0.5]) });
    const social = verdict.facts.find((f) => f.op === "MUTATE_SOCIAL");
    expect(social).toBeTruthy();
    expect(social.affectionDelta).toBe(-3);
    expect(social.ledgerKind).toBe("怨");
  });

  it("暴烈性情 + hostile：同时置生气（W-FIX2 缘由固定「当面羞辱」）", () => {
    const text = "你这黑心无赖掌柜又奸又猾今日非要当众揭穿你的丑恶嘴脸不可";
    const verdict = judgeTurn(hostileEnv(), hostileIntake("铁掌柜", text), { rng: seqRng([0.5]) });
    const social = verdict.facts.find((f) => f.op === "MUTATE_SOCIAL");
    expect(social.anger).toBeTruthy();
    expect(social.anger.active).toBe(true);
    expect(social.anger.reason).toBe("当面羞辱");
  });

  it("温善性情 + hostile：W-FIX2 统一附带 anger（非怯懦被骂该怒就怒）", () => {
    const verdict = judgeTurn(hostileEnv(), hostileIntake("温伙计", "当众羞辱你这窝囊伙计"), { rng: seqRng([0.5]) });
    const social = verdict.facts.find((f) => f.op === "MUTATE_SOCIAL");
    expect(social.affectionDelta).toBe(-3);
    expect(social.anger?.active).toBe(true);
  });

  it("怯懦词条例外：胆小者被骂不敢怒", () => {
    const env = { turn: 42, day: 2, place: "x", npcs: [{ name: "小六", personality: "胆小怯懦", brief: "杂役" }], varTree: { 角色: {} }, inv: [], entries: [], budget: { riskLevel: 1 } };
    const verdict = judgeTurn(env, hostileIntake("小六", "当众羞辱你这窝囊废"), { rng: seqRng([0.5]) });
    const social = verdict.facts.find((f) => f.op === "MUTATE_SOCIAL");
    expect(social.affectionDelta).toBe(-3);
    expect(social.anger).toBeUndefined();
  });

  it("casual 不回归：仍 +1 恩、无生气", () => {
    const casual = hostileIntake("铁掌柜", "掌柜的近来可好");
    casual.actions[0].stance = "casual";
    const verdict = judgeTurn(hostileEnv(), casual, { rng: seqRng([0.5]) });
    const social = verdict.facts.find((f) => f.op === "MUTATE_SOCIAL");
    expect(social.affectionDelta).toBe(1);
    expect(social.ledgerKind).toBe("恩");
    expect(social.anger).toBeUndefined();
  });
});

describe("S2 Review 补洞：赠物必须实有/敌意不跳前哨", () => {
  it("银两赠予改走送银桥（S7）：签 CHANGE_VITALS_SILVER 不走 TRANSFER_ITEM", () => {
    // S2 时代银两因不在背包不签发；S7 送银桥接入后，明确数额的送银正常签发——
    // baseEnvelope 无 char.money 字段按 0 计，超囊中仍不签，此处仅验不串器物通道。
    const verdict = judgeTurn(baseEnvelope(), {
      read: "", refIds: [],
      actions: [{ kind: "give", target: "才旦", item: "银两", itemId: "", direction: "none", stance: "sincere", text: "把5两银子送给才旦" }],
      proposals: [],
    }, { rng: seqRng([0.01]) });
    expect(verdict.facts.filter((f) => f.op === "TRANSFER_ITEM")).toHaveLength(0);
    // baseEnvelope 未给 char.money（视为 0）→ 超囊中所签为空，但不再落「不在囊中」器物口径
    expect(verdict.notes.join()).not.toContain("不在囊中");
  });

  it("幻影礼物（背包没有的倚天剑）：不签发，零假账", () => {
    const verdict = judgeTurn(baseEnvelope(), {
      read: "", refIds: [],
      actions: [{ kind: "give", target: "才旦", item: "倚天剑", itemId: "倚天剑", direction: "none", stance: "sincere", text: "把倚天剑送给才旦" }],
      proposals: [],
    }, { rng: seqRng([0.01]) });
    expect(verdict.facts.filter((f) => f.op === "TRANSFER_ITEM")).toHaveLength(0);
    expect(verdict.facts.filter((f) => f.op === "MUTATE_SOCIAL")).toHaveLength(0);
  });

  it("实有礼物不回归：霜牙短刀低骰仍收", () => {
    const verdict = judgeTurn(baseEnvelope(), {
      read: "", refIds: [],
      actions: [{ kind: "give", target: "才旦", item: "霜牙短刀", itemId: "it_8f3a", direction: "none", stance: "sincere" }],
      proposals: [],
    }, { rng: seqRng([0.1]) });
    expect(verdict.facts.find((f) => f.op === "TRANSFER_ITEM")).toBeTruthy();
  });
});

describe("S7 送银判官桥：give 银两走 CHANGE_VITALS_SILVER", () => {
  function silverIntake(text, item = "银两") {
    return { read: "", refIds: [], actions: [{ kind: "give", target: "才旦", item, itemId: item, direction: "none", condition: "无", condition_text: "", stance: "sincere", outcome: "无", risk: "无", confidence: 0.9, text }], proposals: [] };
  }
  function silverEnv(money = 100, extra = {}) {
    return { turn: 42, day: 2, place: "鱼定村·茶馆", npcs: NPCS, varTree: { 角色: { 才旦: { 好感度: 30 } } }, inv: [], entries: [], budget: { riskLevel: 1 }, char: { money, special: { 魅力: 5 } }, playerInput: "", ...extra };
  }

  it("把5两银子送给才旦：签 -5 银两 + 恩好感（分量区间中值），不走 TRANSFER_ITEM", () => {
    const verdict = judgeTurn(silverEnv(100, { playerInput: "把5两银子送给才旦" }), silverIntake("把5两银子送给才旦"), { rng: seqRng([0.5]) });
    const silver = verdict.facts.find((f) => f.op === "CHANGE_VITALS_SILVER");
    expect(silver).toBeTruthy();
    expect(silver.moneyDelta).toBe(-5);
    const social = verdict.facts.find((f) => f.op === "MUTATE_SOCIAL");
    expect(social).toBeTruthy();
    expect(social.ledgerKind).toBe("恩");
    expect(social.affectionDelta).toBeGreaterThan(0);
    expect(verdict.facts.filter((f) => f.op === "TRANSFER_ITEM")).toHaveLength(0);
  });

  it("中文数字「二十两」同样解析", () => {
    const verdict = judgeTurn(silverEnv(100, { playerInput: "送二十两银子给才旦" }), silverIntake("送二十两银子给才旦"), { rng: seqRng([0.5]) });
    expect(verdict.facts.find((f) => f.op === "CHANGE_VITALS_SILVER")?.moneyDelta).toBe(-20);
  });

  it("未写数额不签发", () => {
    const verdict = judgeTurn(silverEnv(100, { playerInput: "送些银子给才旦" }), silverIntake("送些银子给才旦"), { rng: seqRng([0.5]) });
    expect(verdict.facts.filter((f) => f.op === "CHANGE_VITALS_SILVER")).toHaveLength(0);
    expect(verdict.facts.filter((f) => f.op === "MUTATE_SOCIAL")).toHaveLength(0);
    expect(verdict.notes.join()).toContain("未写明数额");
  });

  it("超囊中不签发（只带 3 两送 50 两）", () => {
    const verdict = judgeTurn(silverEnv(3, { playerInput: "把50两银子送给才旦" }), silverIntake("把50两银子送给才旦"), { rng: seqRng([0.5]) });
    expect(verdict.facts.filter((f) => f.op === "CHANGE_VITALS_SILVER")).toHaveLength(0);
    expect(verdict.notes.join()).toContain("不足");
  });

  it("对象不在场不签发", () => {
    const intake = silverIntake("把5两银子送给王五");
    intake.actions[0].target = "王五";
    const verdict = judgeTurn(silverEnv(100, { playerInput: "把5两银子送给王五" }), intake, { rng: seqRng([0.5]) });
    expect(verdict.facts.filter((f) => f.op === "CHANGE_VITALS_SILVER")).toHaveLength(0);
  });

  it("对方气头上：扣银但不涨好感（镜像 giftSilver）", () => {
    const env = silverEnv();
    env.varTree.角色.才旦.生气状态 = { active: true, reason: "先前结怨", turnsLeft: 2 };
    env.playerInput = "把5两银子送给才旦";
    const verdict = judgeTurn(env, silverIntake("把5两银子送给才旦"), { rng: seqRng([0.5]) });
    expect(verdict.facts.find((f) => f.op === "CHANGE_VITALS_SILVER")?.moneyDelta).toBe(-5);
    expect(verdict.facts.filter((f) => f.op === "MUTATE_SOCIAL")).toHaveLength(0);
  });

  it("器物赠礼不回归：霜牙短刀仍走 TRANSFER_ITEM", () => {
    const verdict = judgeTurn(baseEnvelope(), {
      read: "", refIds: [],
      actions: [{ kind: "give", target: "才旦", item: "霜牙短刀", itemId: "it_8f3a", direction: "none", stance: "sincere", text: "把霜牙短刀送给才旦" }],
      proposals: [],
    }, { rng: seqRng([0.1]) });
    expect(verdict.facts.find((f) => f.op === "TRANSFER_ITEM")).toBeTruthy();
    expect(verdict.facts.filter((f) => f.op === "CHANGE_VITALS_SILVER")).toHaveLength(0);
  });
});

describe("S7 送银桥 Review 加固：金额只认玩家原文", () => {
  function env2(playerInput, money = 100) {
    return { turn: 42, day: 2, place: "鱼定村·茶馆", npcs: NPCS, varTree: { 角色: { 才旦: { 好感度: 30 } } }, inv: [], entries: [], budget: { riskLevel: 1 }, char: { money, special: { 魅力: 5 } }, playerInput };
  }
  function act(text) {
    return { read: "", refIds: [], actions: [{ kind: "give", target: "才旦", item: "银两", itemId: "银两", direction: "none", condition: "无", condition_text: "", stance: "sincere", outcome: "无", risk: "无", confidence: 0.9, text }], proposals: [] };
  }

  it("模型篡改数额无效：玩家说5两、action.text 写9999两 → 仍按5两签", () => {
    const verdict = judgeTurn(env2("把5两银子送给才旦"), act("把9999两银子送给才旦"), { rng: seqRng([0.5]) });
    expect(verdict.facts.find((f) => f.op === "CHANGE_VITALS_SILVER")?.moneyDelta).toBe(-5);
  });

  it("余额礼金并列歧义不签：「我有50两给你5两」两个数额不猜", () => {
    const verdict = judgeTurn(env2("我有50两，给你5两吧"), act("给你5两"), { rng: seqRng([0.5]) });
    expect(verdict.facts.filter((f) => f.op === "CHANGE_VITALS_SILVER")).toHaveLength(0);
    expect(verdict.notes.join()).toContain("歧义");
  });

  it("小数/半截数额不签：1.5两、一百二十两完整解析", () => {
    const v1 = judgeTurn(env2("给你1.5两"), act("给你1.5两"), { rng: seqRng([0.5]) });
    expect(v1.facts.filter((f) => f.op === "CHANGE_VITALS_SILVER")).toHaveLength(0);
    const v2 = judgeTurn(env2("孝敬一百二十两", 200), act("孝敬一百二十两"), { rng: seqRng([0.5]) });
    expect(v2.facts.find((f) => f.op === "CHANGE_VITALS_SILVER")?.moneyDelta).toBe(-120);
  });

  it("一千二百两完整解析（千位不丢）；万级拒签", () => {
    const v = judgeTurn(env2("孝敬一千二百两", 2000), act("孝敬一千二百两"), { rng: seqRng([0.5]) });
    expect(v.facts.find((f) => f.op === "CHANGE_VITALS_SILVER")?.moneyDelta).toBe(-1200);
    const v2 = judgeTurn(env2("送一万两"), act("送一万两"), { rng: seqRng([0.5]) });
    expect(v2.facts.filter((f) => f.op === "CHANGE_VITALS_SILVER")).toHaveLength(0);
  });

  it("「一万零五两」零字段拒签不半截错扣", () => {
    const v = judgeTurn(env2("送一万零五两", 20000), act("送一万零五两"), { rng: seqRng([0.5]) });
    expect(v.facts.filter((f) => f.op === "CHANGE_VITALS_SILVER")).toHaveLength(0);
  });

  it("「千万收下」副词不误伤：5 两照签", () => {
    const v = judgeTurn(env2("温掌柜千万收下这5两银子"), act("温掌柜千万收下这5两银子"), { rng: seqRng([0.5]) });
    expect(v.facts.find((f) => f.op === "CHANGE_VITALS_SILVER")?.moneyDelta).toBe(-5);
  });
});

describe("W-FIX2 即兴立约判官先定", () => {
  const pactAction = { kind: "talk", target: "才旦", item: "无", itemId: "", direction: "none", condition: "无", condition_text: "", stance: "sincere", outcome: "无", risk: "无", confidence: 0.9, text: "三天之内我定去后山替你寻回旧物，你赏我十两银子如何", useKind: "", intimateLevel: "none" };
  const dealProposal = { claim: "替才旦寻回旧物他赏银十两", kind: "social_deal", fit: "natural", questId: "", flag: "" };
  const intake = (props) => ({ read: "", refIds: [], actions: [pactAction], proposals: props });

  it("social_deal 非 absurd + 在场目标：掷骰通过则 allowSpontaneousPact=true+应约 notes", () => {
    const v = judgeTurn(baseEnvelope(), intake([dealProposal]), { rng: seqRng([0.01]) });
    expect(v.allowSpontaneousPact).toBe(true);
    expect(v.notes.join()).toContain("已当面应下约定");
    expect(v.notes.join()).toContain("不得留 null");
  });
  it("掷骰未过：allowSpontaneousPact=false+婉拒 notes（T1 高 tier 也压不过）", () => {
    const v = judgeTurn(baseEnvelope({ budget: { riskLevel: 9 } }), intake([dealProposal]), { rng: seqRng([0.999]) });
    expect(v.allowSpontaneousPact).toBe(false);
    expect(v.notes.join()).toContain("未应下这桩口头约定");
    expect(v.notes.join()).toContain("不得写成已立约");
  });
  it("absurd 提议不触发立约裁决（走原有口径）", () => {
    const v = judgeTurn(baseEnvelope(), intake([{ ...dealProposal, fit: "absurd" }]), { rng: seqRng([0.01]) });
    expect(v.notes.join()).not.toContain("已当面应下约定");
  });
  it("Review 修②：先寒暄张三再约李四——掷在李四头上", () => {
    const env = { turn: 42, day: 2, place: "x", npcs: [
      { name: "张三", personality: "温善", brief: "a" },
      { name: "李四", personality: "豪爽", brief: "b" },
    ], varTree: { 角色: {} }, inv: [], entries: [], budget: { riskLevel: 1 } };
    const acts = [
      { kind: "talk", target: "张三", item: "无", itemId: "", direction: "none", condition: "无", condition_text: "", stance: "casual", outcome: "无", risk: "无", confidence: 0.9, text: "张三早", useKind: "", intimateLevel: "none" },
      { kind: "talk", target: "李四", item: "无", itemId: "", direction: "none", condition: "无", condition_text: "", stance: "sincere", outcome: "无", risk: "无", confidence: 0.9, text: "三天之内我定替你寻回旧物，你赏我十两", useKind: "", intimateLevel: "none" },
    ];
    const props = [{ claim: "替李四寻物", kind: "social_deal", fit: "natural", questId: "", flag: "" }];
    const v = judgeTurn(env, { read: "", refIds: [], actions: acts, proposals: props }, { rng: seqRng([0.01]) });
    expect(v.notes.join()).toContain("「李四」已当面应下约定");
    expect(v.notes.join()).not.toContain("「张三」已当面应下约定");
  });

  it("Review 修③：立约动作条件未成——不掷骰不立约", () => {
    const acts = [{ kind: "talk", target: "才旦", item: "无", itemId: "", direction: "none", condition: "到达", condition_text: "到了后山就", stance: "sincere", outcome: "无", risk: "无", confidence: 0.9, text: "要是到了后山，我定替你寻回旧物", useKind: "", intimateLevel: "none" }];
    const props = [{ claim: "x", kind: "social_deal", fit: "natural", questId: "", flag: "" }];
    const v = judgeTurn(baseEnvelope(), { read: "", refIds: [], actions: acts, proposals: props }, { rng: seqRng([0.01]) });
    expect(v.notes.join()).not.toContain("已当面应下约定");
  });

  it("无 proposals 不触发（原有口径不变）", () => {
    const v = judgeTurn(baseEnvelope(), intake([]), { rng: seqRng([0.01]) });
    expect(v.notes.join()).not.toContain("应下");
  });
});

describe("V4 跨房密告硬隔离（验收）", () => {
  // 玩家在才旦家密告账册线索（知识领域落密告事实，房间作用域=才旦家，
  // 知晓者只有主角与才旦），随后切到老孙饭馆——老孙的 reactionGuides
  // 必须自动把该事实归入 unknownRefIds，且才旦（亲历者）不受影响。
  const secretTree = {
    角色: { 才旦: { 好感度: 70 } },
    世界: {
      知识领域: {
        事实: {
          turn_40_才旦_ab12: {
            id: "turn_40_才旦_ab12", 摘要: "玩家说出老土司真账册的下落", 标签: "密告",
            诞生回合: 40, 房间: { district: "鱼定村", inner: "才旦家" },
            知晓者: { 主角: { 途径: "亲历", 得知回合: 40 }, 才旦: { 途径: "亲历", 得知回合: 40 } },
          },
        },
      },
    },
  };
  const env = baseEnvelope({
    place: "鱼定村", innerRoomName: "老孙饭馆", turn: 42,
    varTree: secretTree,
    npcs: [
      { name: "老孙", personality: "暴烈", brief: "厨子" },
      { name: "才旦", personality: "爽朗直率", brief: "猎户" },
    ],
  });

  it("他处密告事实自动入非目击者 unknownRefIds，亲历者不隔离", () => {
    const verdict = judgeTurn(env, { read: "", refIds: [], actions: [], proposals: [] }, { rng: seqRng([0.9]) });
    const laosun = verdict.reactionGuides.find((g) => g.npc === "老孙");
    expect(laosun.unknownRefIds).toContain("turn_40_才旦_ab12");
    expect(laosun.guidance).toContain("严禁复述或默认知晓他处密谈细节");
    const caidan = verdict.reactionGuides.find((g) => g.npc === "才旦");
    expect(caidan.unknownRefIds).not.toContain("turn_40_才旦_ab12");
  });

  it("同房间密告不隔离（目击者池内不冤杀）", () => {
    const sameRoomEnv = { ...env, innerRoomName: "才旦家" };
    const verdict = judgeTurn(sameRoomEnv, { read: "", refIds: [], actions: [], proposals: [] }, { rng: seqRng([0.9]) });
    const laosun = verdict.reactionGuides.find((g) => g.npc === "老孙");
    expect(laosun.unknownRefIds).not.toContain("turn_40_才旦_ab12");
  });

  it("超过 30 回合的陈年密谈不再追隔离", () => {
    const oldEnv = { ...env, turn: 99 };
    const verdict = judgeTurn(oldEnv, { read: "", refIds: [], actions: [], proposals: [] }, { rng: seqRng([0.9]) });
    const laosun = verdict.reactionGuides.find((g) => g.npc === "老孙");
    expect(laosun.unknownRefIds).not.toContain("turn_40_才旦_ab12");
  });

  it("透露秘闻：talk 披露对方不知情条目时缘由落「透露秘闻」而非搭话投机", () => {
    const verdict = judgeTurn(env, {
      read: "", refIds: [],
      actions: [{ kind: "talk", target: "才旦", stance: "sincere", text: "压低声音说出账册下落" }],
      proposals: [],
    }, { rng: seqRng([0.9]) });
    // 才旦家密告对老孙是 foreign secret，但才旦本人是亲历者——才旦的 unknownRefIds 为空，
    // 不触发透露秘闻；此用例验证机制不误报。
    const social = verdict.facts.filter((x) => x.op === "MUTATE_SOCIAL");
    expect(social[0]?.reason).toBe("搭话投机");
    // 老孙版本：玩家向老孙透露他不知情的密告
    const verdict2 = judgeTurn(env, {
      read: "", refIds: [],
      actions: [{ kind: "talk", target: "老孙", stance: "sincere", text: "把账册的事低声告诉老孙" }],
      proposals: [],
    }, { rng: seqRng([0.9]) });
    const social2 = verdict2.facts.filter((x) => x.op === "MUTATE_SOCIAL");
    expect(social2[0]?.reason).toBe("透露秘闻");
    expect(social2[0]?.room).toBe("鱼定村");
  });
});

describe("Review：trade 实物买货对象落空不破费扣银", () => {
  it("trade + 实物 item（碎茶）+ 卖家不在场——交易不成立一文不动", () => {
    const act = { kind: "trade", target: "不存在的人", item: "碎茶", itemId: "", direction: "none", stance: "casual", outcome: "破费", risk: "无", text: "花三两银子买碎茶" };
    const verdict = judgeTurn(baseEnvelope({
      playerInput: "花三两银子买一两碎茶",
      char: { money: 20, special: {} },
    }), { read: "", refIds: [], actions: [act], proposals: [] }, { rng: seqRng([0.5]) });
    const silver = verdict.facts.find((f) => f.op === "CHANGE_VITALS_SILVER" && Number.isFinite(f.moneyDelta));
    expect(silver).toBeUndefined();
    expect(verdict.notes.join()).toContain("交易不成立");
  });
  it("trade + item 银两（钱本身）仍按纯开销重定向——F8 语义不破", () => {
    const act = { kind: "trade", target: "不存在的人", item: "银两", itemId: "", direction: "none", stance: "casual", outcome: "破费", risk: "无", text: "花三两银子买碎茶" };
    const verdict = judgeTurn(baseEnvelope({
      playerInput: "花三两银子买一两碎茶",
      char: { money: 20, special: {} },
    }), { read: "", refIds: [], actions: [act], proposals: [] }, { rng: seqRng([0.5]) });
    const silver = verdict.facts.find((f) => f.op === "CHANGE_VITALS_SILVER" && Number.isFinite(f.moneyDelta));
    expect(silver?.moneyDelta).toBe(-3);
  });
});
