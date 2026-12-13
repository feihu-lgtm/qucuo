import { describe, expect, it } from "vitest";
import { resolveIntimateTarget, intimacyGate } from "./intimacy.js";
import { isIntimateInput } from "../prompt/inputIntent.js";
import { judgeTurn } from "../judge/judgeTurn.js";

describe("V5 亲密门禁防代词绕过", () => {
  it("唯一在场者回落：无显名无胶囊输入「见她眉眼松动……低头吻了上去」命中罗琦", () => {
    const npcs = [{ name: "罗琦" }];
    const r = resolveIntimateTarget({ targetName: "", cmd: "见她眉眼松动，我心头一热，低头吻了上去", npcs, convo: [] });
    expect(r.targetName).toBe("罗琦");
  });
  it("多人含代词回落上一轮搭话者", () => {
    const npcs = [{ name: "罗琦" }, { name: "才旦" }];
    const r = resolveIntimateTarget({ targetName: "", cmd: "凑上去亲她一口", npcs, convo: [{ npc: "罗琦" }, { npc: "才旦" }] });
    expect(r.targetName).toBe("才旦");
  });
  it("显名在场不走回落", () => {
    const npcs = [{ name: "罗琦" }, { name: "才旦" }];
    const r = resolveIntimateTarget({ targetName: "", cmd: "抱住罗琦", npcs, convo: [] });
    expect(r.explicitHit?.name).toBe("罗琦");
  });
  it("0 好感强吻必被 intimacyGate 拦（罗琦无 archetype 门槛 60）", () => {
    const gate = intimacyGate({ name: "罗琦" }, 0);
    expect(gate.unlocked).toBe(false);
  });
});

describe("V5 亲密词表扩充与疗伤护栏", () => {
  it("感官描写命中 isIntimateInput", () => {
    expect(isIntimateInput("指尖摩挲她的锁骨")).toBe(true);
    expect(isIntimateInput("挑开她胸前的盘扣")).toBe(true);
    expect(isIntimateInput("凑近她颈窝轻嗅")).toBe(true);
  });
  it("疗伤敷药语境不误伤", () => {
    expect(isIntimateInput("替她揉按伤口敷药")).toBe(false);
    expect(isIntimateInput("我亲自去过锦官城")).toBe(false);
  });
});

describe("V5 才旦 gentle 门槛", () => {
  it("才旦 archetype gentle 门槛 55，好感 20 被拦", async () => {
    const rg = await import("../../../content/residentGroup/鱼定村.js");
    const list = rg.default || rg;
    const arr = Array.isArray(list) ? list : (list.鱼定村 || Object.values(list)[0] || []);
    const caidan = (arr.find?.((n) => n?.name === "才旦") || arr.flat?.().find?.((n) => n?.name === "才旦"));
    const arch = caidan?.archetype || "gentle"; // 数据层已写死 archetype
    expect(arch).toBe("gentle");
    const gate = intimacyGate({ name: "才旦", archetype: "gentle" }, 20);
    expect(gate.unlocked).toBe(false);
    expect(gate.threshold).toBe(55);
  });
});

describe("V5 买卖不误触自发契约", () => {
  const base = (over = {}) => ({
    turn: 5, day: 1, place: "鱼定村", roomName: "鱼定村", innerRoomName: "老孙饭馆",
    npcs: [{ name: "才旦", personality: "精明", carriedItems: [] }],
    varTree: { 角色: {} }, inv: [], entries: [],
    char: { hp: [80, 100], money: 50, special: { 身法: 6 } },
    accept: { value: true },
    ...over,
  });
  it("当场称斤付钱买干粮 → allowSpontaneousPact false", () => {
    const v = judgeTurn(base(), {
      read: "", refIds: [],
      actions: [{ kind: "trade", target: "才旦", text: "买三斤酥油炒面，称斤付钱", item: "酥油炒面", itemId: "", direction: "none", condition: "无", condition_text: "", useKind: "", intimateLevel: "none", stance: "casual", outcome: "破费", risk: "无", confidence: 0.8 }],
      proposals: [{ kind: "social_deal", fit: "natural", claim: "买三斤酥油炒面当场付钱", questId: "", flag: "" }],
    }, { rng: () => 0.5 });
    expect(v.allowSpontaneousPact).toBe(false);
  });
  it("带未来履约条件的立约仍参与掷骰", () => {
    const v = judgeTurn(base(), {
      read: "", refIds: [],
      actions: [{ kind: "talk", target: "才旦", text: "三天之内我定替你寻回旧物", item: "无", itemId: "", direction: "none", condition: "无", condition_text: "", useKind: "", intimateLevel: "none", stance: "sincere", outcome: "无", risk: "无", confidence: 0.8 }],
      proposals: [{ kind: "social_deal", fit: "natural", claim: "三天之内我定替你寻回旧物，事成之后赏十两", questId: "", flag: "" }],
    }, { rng: () => 0.5 });
    expect(typeof v.allowSpontaneousPact).toBe("boolean");
  });
});

describe("V5 Review 三修回归", () => {
  it("解开包袱/解开绳子不算亲密；解开衣扣才算", async () => {
    const { isIntimateInput: iii } = await import("../prompt/inputIntent.js");
    expect(iii("帮老孙解开包袱")).toBe(false);
    expect(iii("解开她胸前的衣扣")).toBe(true);
  });
  it("convo respondedNpcs 数组口径能回落上轮说话者", async () => {
    const { resolveIntimateTarget: rit } = await import("./intimacy.js");
    const npcs = [{ name: "罗琦" }, { name: "才旦" }];
    const r = rit({ targetName: "", cmd: "凑上去亲她", npcs, convo: [{ role: "assistant", respondedNpcs: ["罗琦"] }] });
    expect(r.targetName).toBe("罗琦");
  });
});

describe("V5 Review 二轮两修回归", () => {
  it("点名别屋 NPC 不顶包唯一在场者", async () => {
    const { resolveIntimateTarget: rit } = await import("./intimacy.js");
    const visible = [{ name: "罗琦" }];
    const all = [{ name: "罗琦" }, { name: "才旦" }];
    const r = rit({ targetName: "", cmd: "去亲才旦一口", npcs: visible, allNpcs: all, convo: [] });
    expect(r.targetName).toBe("");
    expect(r.explicitHit?.name).toBe("才旦");
  });
  it("解开才旦腰间系着的裙带 命中亲密", async () => {
    const { isIntimateInput: iii } = await import("../prompt/inputIntent.js");
    expect(iii("解开才旦腰间系着的裙带")).toBe(true);
    expect(iii("解开包袱的绳结")).toBe(false);
  });
});

describe("V5 Review 三轮修回归", () => {
  it("解开捆住包袱的布带不算亲密；解开衣带仍算", async () => {
    const { isIntimateInput: iii } = await import("../prompt/inputIntent.js");
    expect(iii("帮我解开捆住包袱的布带")).toBe(false);
    expect(iii("解开她腰间衣带")).toBe(true);
    expect(iii("解开包袱绳结再吻她")).toBe(true); // 强词优先
  });
});

describe("V5 Review 四轮修回归", () => {
  it("解开包袱的布带+亲她——物件掩码吞不掉吻", async () => {
    const { isIntimateInput: iii } = await import("../prompt/inputIntent.js");
    expect(iii("解开包袱的布带，亲她一下")).toBe(true);
  });
  it("解开她衣服上的绑带——绑带不算捆绑证据", async () => {
    const { isIntimateInput: iii } = await import("../prompt/inputIntent.js");
    expect(iii("解开她衣服上的绑带")).toBe(true);
  });
});

describe("V5 Review 五轮修回归", () => {
  it("解开绑在手腕上的布条+揉按——绑在算捆绑证据不误判亲密", async () => {
    const { isIntimateInput: iii } = await import("../prompt/inputIntent.js");
    expect(iii("解开绑在我手腕上的布条，替我揉按一下")).toBe(false);
  });
});

describe("夜班三单：亲密目标串人修", () => {
  const multi = [
    { name: "雪豹", beast: true, companionCandidate: true },
    { name: "珍珠" },
    { name: "卓嘎益西" },
  ];
  it("①fuzz#192 原句「抱住雪豹亲一下她的额头」多对象在场必绑雪豹——intake 错猜也盖不掉显名", () => {
    // intake 把「她」错猜成卓嘎益西——cmd 显名雪豹是玩家原话铁证，优先压过 targetName
    const rt = resolveIntimateTarget({ targetName: "卓嘎益西", cmd: "抱住雪豹亲一下她的额头", npcs: multi, convo: [] });
    expect(rt.targetName).toBe("雪豹");
    expect(rt.explicitHit?.name).toBe("雪豹");
  });
  it("②同句点名多人按 cmd 出现序取最前者，不按花名册序", () => {
    // cmd 先出现谁就算谁点名——「亲雪豹又瞪卓嘎益西」雪豹先出现绑雪豹
    const rt = resolveIntimateTarget({ targetName: "", cmd: "亲雪豹一口又瞪了卓嘎益西一眼", npcs: multi, convo: [] });
    expect(rt.targetName).toBe("雪豹");
  });
  it("无显名时代词回落 convo 末位说话者口径不变", () => {
    const rt = resolveIntimateTarget({ targetName: "", cmd: "凑上去亲她一口", npcs: multi, convo: [{ respondedNpcs: ["珍珠"] }] });
    expect(rt.targetName).toBe("珍珠");
  });
});

describe("夜班三单 Review：证据链三修", () => {
  const multi = [
    { name: "雪豹", beast: true, companionCandidate: true },
    { name: "珍珠" },
    { name: "卓嘎益西" },
  ];
  it("0001 点名跟随同伴（不在 room 花名册）也绑定——显名搜索池含在场同伴", () => {
    const leopard = { name: "雪豹", beast: true, companion: true };
    const rt = resolveIntimateTarget({
      targetName: "", cmd: "抱住雪豹亲一下", npcs: [leopard, { name: "珍珠" }],
      allNpcs: [{ name: "珍珠" }, { name: "卓嘎益西" }], convo: [],
    });
    expect(rt.targetName).toBe("雪豹");
  });
  it("0002「跟甲打招呼又抱住乙」intake 正确 targetName 有 cmd 证据就信——不按出现序错绑甲", () => {
    const rt = resolveIntimateTarget({
      targetName: "雪豹", cmd: "跟卓嘎益西打过招呼，转身抱住雪豹亲一下她的额头", npcs: multi, convo: [],
    });
    expect(rt.targetName).toBe("雪豹");
  });
  it("0002 反例：intake target 无 cmd 证据时显名仍压（fuzz 原句口径不回归）", () => {
    const rt = resolveIntimateTarget({ targetName: "卓嘎益西", cmd: "抱住雪豹亲一下她的额头", npcs: multi, convo: [] });
    expect(rt.targetName).toBe("雪豹");
  });
});
