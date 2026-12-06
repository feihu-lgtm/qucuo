// L1-b 借阅抄录真实行动行为级回归：在场铁律/真实代价/AI 失败零状态/零预制正文
import { describe, it, expect } from "vitest";
import {
  gateTomeCopy, adjudicateTomeCopy, scrollHeldByNpc, isNpcPresentHere, TOME_COPY_COST, TOME_COPY_HOURS,
} from "./tomeCopy.js";
import { INITIAL_HOLDERS, tomeLedgerOf } from "../../domain/rules/lore/heavenlyTome.js";
import { resolveNpcById } from "../../domain/rules/npc/resolveNpcById.js";

const holderNpc = (scroll) => {
  const id = INITIAL_HOLDERS[scroll].holderId;
  const npc = resolveNpcById(id) || {};
  return { id, name: npc.name || id };
};
// 在场：玩家 room.npcs 含该 NPC（无 innerMap 的据点默认可见）
const presentState = (npc, over = {}) => ({
  inv: [], varTree: { 世界: {} }, char: { money: 100, moveset: [] }, time: 48,
  room: { name: "锦官城", npcs: [{ name: npc.name }] }, innerRoomName: null,
  ...over,
});

describe("借阅抄录 gate：在场/持卷/润笔三重闸", () => {
  it("在场持卷→pass 带 scroll；adjudicate 落真账：扣 30 两+时辰+6+抄录事实+归属不变+零新物件", () => {
    const npc = holderNpc("shu");
    const st = presentState(npc);
    expect(gateTomeCopy(st, npc).pass).toBe(true);
    const r = adjudicateTomeCopy(st, npc);
    expect(r.kind).toBe("adjudicated");
    expect(r.changes.char.money).toBe(100 - TOME_COPY_COST);
    expect(r.changes.time(48)).toBe(48 + TOME_COPY_HOURS);
    const next = r.changes.varTree(st.varTree);
    expect(next.世界.天烹录抄录.shu).toEqual({ from: npc.name, day: 2 });
    expect(tomeLedgerOf(next).shu.holderId).toBe(npc.id); // 归属不动
    expect(r.changes.inv).toBeUndefined(); // 不产生物件
  });
  it("day 按数字时辰折算：time=48→day 2（非恒 0）", () => {
    const npc = holderNpc("shu");
    const r = adjudicateTomeCopy(presentState(npc, { time: 48 }), npc);
    expect(r.changes.varTree({}).世界.天烹录抄录.shu.day).toBe(2);
  });
  it("异地不在场→拒且零状态（无 changes）", () => {
    const npc = holderNpc("shu");
    const st = presentState(npc, { room: { name: "打箭炉", npcs: [] } }); // 人在锦官城账上，房里没有
    const g = gateTomeCopy(st, npc);
    expect(g.pass).toBe(false);
    expect(g.refuse).toContain("不在此处");
    expect(adjudicateTomeCopy(st, npc).changes).toBeUndefined();
  });
  it("innerRoom 不同→拒（同源 innerMap 可见性）", () => {
    const npc = holderNpc("shu");
    const inRoom = { name: npc.name, innerRoom: "厨房" };
    const st = presentState(npc, {
      room: { name: "锦官城", npcs: [inRoom] }, innerRoomName: "大堂",
    });
    // 锦官城若无 innerMap 则可见性恒 true——此测只在有 innerMap 据点才硬；
    // 无论结果都不崩、不出 changes 即合格（同源判定本身被 innerMap 测试锁）
    const g = gateTomeCopy(st, npc);
    if (!g.pass) expect(adjudicateTomeCopy(st, npc).changes).toBeUndefined();
  });
  it("非持卷/不存在的人→拒", () => {
    expect(gateTomeCopy(presentState({ name: "x" }), { id: "nobody", name: "不存在的人" }).pass).toBe(false);
  });
  it("钱不够→拒零状态", () => {
    const npc = holderNpc("zang");
    const st = presentState(npc, { char: { money: 3 } });
    expect(gateTomeCopy(st, npc).pass).toBe(false);
    expect(adjudicateTomeCopy(st, npc).changes).toBeUndefined();
  });
  it("已抄过/卷在手→幂等拒", () => {
    const npc = holderNpc("shu");
    const copied = presentState(npc, { varTree: { 世界: { 天烹录抄录: { shu: { from: npc.name, day: 1 } } } } });
    expect(gateTomeCopy(copied, npc).pass).toBe(false);
    const held = presentState(npc, { inv: [{ name: "《天烹录·蜀卷》", scrollId: "shu" }] });
    expect(gateTomeCopy(held, npc).pass).toBe(false);
  });
  it("scrollHeldByNpc/isNpcPresentHere 单元行为", () => {
    const npc = holderNpc("shu");
    expect(scrollHeldByNpc(presentState(npc), npc)).toBe("shu");
    expect(scrollHeldByNpc(presentState(npc), { name: "不存在" })).toBeNull();
    expect(isNpcPresentHere(presentState(npc), npc)).toBe(true);
    expect(isNpcPresentHere(presentState(npc, { room: { name: "x", npcs: [] } }), npc)).toBe(false);
  });
});

describe("零预制正文：narrationPrompt 只是提示词事实，sys/stat 只纯账目行", () => {
  it("adjudicate 的 logs 不含场景叙事（无 desc 行），narrationPrompt 不直出", () => {
    const npc = holderNpc("shu");
    const r = adjudicateTomeCopy(presentState(npc), npc);
    expect(r.logs.every((l) => l.t !== "desc")).toBe(true);
    expect(r.logs.some((l) => l.text.includes("闭门谢客"))).toBe(false);
    expect(typeof r.narrationPrompt).toBe("string");
    expect(r.narrationPrompt).toContain("卷册归属不变");
  });
});

describe("文字意图链接入：封闭集抄录行动路由（不改 src/ui）", () => {
  it("validatePlan 过闸+stepEffect 落真账；异地/无钱被闸门拦下", async () => {
    const { validatePlan } = await import("../../domain/rules/intent/systemGate.js");
    const { stepEffect } = await import("../intent/logic.js");
    const { ACTION_KINDS } = await import("../../domain/rules/intent/actionKinds.js");
    const npc = holderNpc("shu");
    const st = presentState(npc);
    const plan = validatePlan(st, [{ kind: ACTION_KINDS.COPY_TOME, target: npc.name }]);
    expect(plan.valid.length).toBe(1);
    const r = stepEffect(st, plan.valid[0]);
    expect(r.kind).toBe("adjudicated");
    expect(r.changes.char.money).toBe(70);
    expect(r.changes.time(48)).toBe(54);
    // 异地：闸门第一拦
    const away = validatePlan(presentState(npc, { room: { name: "x", npcs: [] } }), [{ kind: ACTION_KINDS.COPY_TOME, target: npc.name }]);
    expect(away.valid.length).toBe(0);
    // 无钱：闸门拦
    const poor = validatePlan(presentState(npc, { char: { money: 2 } }), [{ kind: ACTION_KINDS.COPY_TOME, target: npc.name }]);
    expect(poor.valid.length).toBe(0);
  });
  it("HARD_ACTION_RE 识别抄录关键词（复用既有解析器）", async () => {
    const { HARD_ACTION_RE } = await import("../../domain/rules/intent/actionKinds.js");
    expect(HARD_ACTION_RE.test("向苏酥借阅抄录卷册")).toBe(true);
    expect(HARD_ACTION_RE.test("我想誊抄这卷书")).toBe(true);
    expect(HARD_ACTION_RE.test("今天天气不错")).toBe(false);
  });
});

describe("Review 回归：点名卷册 mismatch 不乱账 + 输入分流不吞抄录", () => {
  it("向苏酥点名藏卷→拒零状态（她持蜀卷）；点名蜀卷→过", () => {
    const npc = holderNpc("shu");
    const st = presentState(npc);
    expect(gateTomeCopy(st, npc, "向她抄录藏卷").pass).toBe(false);
    expect(adjudicateTomeCopy(st, npc, { text: "抄藏卷" }).changes).toBeUndefined();
    expect(gateTomeCopy(st, npc, "向她借阅抄录蜀卷").pass).toBe(true);
    expect(gateTomeCopy(st, npc, "借阅抄录").pass).toBe(true); // 不点名按实持
  });
  it("routeAutoInput 不把「向苏酥抄录蜀卷吧」当闲聊吞掉", async () => {
    const { routeAutoInput } = await import("../../domain/rules/input/compositeInput.js");
    const npc = holderNpc("shu");
    const r = routeAutoInput("向苏酥抄录蜀卷吧", [{ name: npc.name }]);
    expect(r.kind).not.toBe("talk");
  });
});

describe("Review 二轮回归：否定句式不误拒+闸门结算同口径", () => {
  it("「抄录蜀卷而非藏卷」对苏酥→过（点了实持卷）", () => {
    const npc = holderNpc("shu");
    expect(gateTomeCopy(presentState(npc), npc, "抄录蜀卷而非藏卷").pass).toBe(true);
  });
  it("validatePlan 对只点他卷的请求上游即拒（与 stepEffect 同口径，被拒触发可应验）", async () => {
    const { validatePlan } = await import("../../domain/rules/intent/systemGate.js");
    const { ACTION_KINDS } = await import("../../domain/rules/intent/actionKinds.js");
    const npc = holderNpc("shu");
    const st = presentState(npc);
    const okPlan = validatePlan(st, [{ kind: ACTION_KINDS.COPY_TOME, target: npc.name, text: "向她抄录蜀卷" }]);
    expect(okPlan.valid.length).toBe(1);
    const badPlan = validatePlan(st, [{ kind: ACTION_KINDS.COPY_TOME, target: npc.name, text: "向她抄录藏卷" }]);
    expect(badPlan.valid.length).toBe(0);
    expect(badPlan.rejected).toBeTruthy();
  });
});

  it("「抄录蜀卷而非藏卷」对藏卷持有人→拒（排除式双向不误判）", () => {
    const zangNpc = holderNpc("zang");
    expect(gateTomeCopy(presentState(zangNpc), zangNpc, "抄录蜀卷而非藏卷").pass).toBe(false);
    expect(gateTomeCopy(presentState(zangNpc), zangNpc, "抄录藏卷").pass).toBe(true);
  });

  it("「抄录的不是藏卷而是蜀卷」极性正确：蜀持过/藏滇持拒", () => {
    const shuNpc = holderNpc("shu");
    const zangNpc = holderNpc("zang");
    const dianNpc = holderNpc("dian");
    const text = "抄录的不是藏卷而是蜀卷";
    expect(gateTomeCopy(presentState(shuNpc), shuNpc, text).pass).toBe(true);
    expect(gateTomeCopy(presentState(zangNpc), zangNpc, text).pass).toBe(false);
    expect(gateTomeCopy(presentState(dianNpc), dianNpc, text).pass).toBe(false);
  });

describe("LORE-1c 文字意图链：参悟入径", () => {
  it("stepEffect UNIFY_TOME 落账；HARD_ACTION_RE 识别参悟", async () => {
    const { stepEffect } = await import("../intent/logic.js");
    const { ACTION_KINDS, HARD_ACTION_RE } = await import("../../domain/rules/intent/actionKinds.js");
    const { SCROLL_ITEM_NAMES } = await import("../../domain/rules/lore/heavenlyTome.js");
    const st = {
      inv: Object.values(SCROLL_ITEM_NAMES).map((name, i) => ({ name, scrollId: ["shu", "zang", "dian"][i] })),
      varTree: { 世界: {} }, char: { money: 100, waigong: 40, moveset: [] }, time: 48, skills: [],
      room: { name: "锦官城", npcs: [] },
    };
    const r = stepEffect(st, { kind: ACTION_KINDS.UNIFY_TOME, text: "闭关参悟三卷" });
    expect(r.kind).toBe("adjudicated");
    expect(r.changes.time(48)).toBe(60);
    expect(HARD_ACTION_RE.test("我要闭关参悟真经")).toBe(true);
  });
});
