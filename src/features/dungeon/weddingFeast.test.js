// FEAST-2 成亲 probe/settle 行为级回归（二轮裁定口径）：
// 仪程玩家主动行动才落账、一次一件、time+1 真实耗时、挡酒行动才扣血/在场不行动 hp 不变、
// 到场 state 推导不可伪造、随礼扣真银记真人情、敬酒在册锁、闸不住零状态变化。
import { describe, it, expect } from "vitest";
import {
  probeWeddingRite, settleWeddingRite, probeWeddingGift, settleWeddingGift,
  probeWeddingToast, settleWeddingToast, weddingPendingRites, weddingAtPlayerDistrict,
} from "./weddingFeast.js";
import { readFavorLedger, PLAYER_ID } from "../../domain/rules/life/favorLedger.js";
import { startCeremony, advanceCeremonyClock } from "../../plugins/dungeon/rules/ceremony.js";
import { buildWeddingConfig } from "../../plugins/dungeon/rules/weddingFeast.js";

const ID = "wedding_鱼定村_1";
const mkInst = (over = {}) => {
  const config = buildWeddingConfig({ id: ID, district: "鱼定村" });
  return {
    ...startCeremony(config, "s", { startHour: 0, present: ["participant"] }),
    cast: { couple: ["泽仁", "才旦"], source: "faction", guests: ["宾客甲"], district: "鱼定村", dishSeqMark: 0 },
    ...over,
  };
};
const mkState = (over = {}) => ({
  time: 5,
  room: { name: "鱼定村" },
  char: { money: 100, hp: [80, 100], special: { 体魄: 5, 悟性: 5 }, ...(over.char || {}) },
  varTree: { 世界: { 盛事: { [ID]: mkInst() }, ...(over.extraWorld || {}) } },
  ...(over.room ? { room: over.room } : {}),
});

function applyChanges(state, changes) {
  const out = { ...state };
  for (const [k, v] of Object.entries(changes || {})) {
    if (k === "varTree") out.varTree = typeof v === "function" ? v(out.varTree) : v;
    else if (k === "char") out.char = v;
    else if (k === "time") out.time = v;
    else out[k] = v;
  }
  return out;
}
const readC = (vt) => vt?.世界?.盛事?.[ID];

describe("FEAST-2 仪程 probe/settle", () => {
  it("到场+当前阶段仪程 → probe pass，settle 落 doneRites+time+1", () => {
    const st = mkState();
    expect(probeWeddingRite(st, { id: ID, riteId: "合八字" }).pass).toBe(true);
    const out = settleWeddingRite(st, { id: ID, riteId: "合八字" });
    expect(out.facts).toContain("合八字");
    expect(out.facts).toContain("泽仁");
    const next = applyChanges(st, out.changes);
    expect(readC(next.varTree).doneRites).toContain("合八字");
    // 真实耗时：游戏时间 +1（仪程钟不双推——钟归世界规则管）
    expect(next.time).toBe(6);
    expect(readC(next.varTree).clock.hour).toBe(readC(st.varTree).clock.hour);
  });

  it("非当前阶段仪程 → probe 拒（眼下不是时候）", () => {
    const st = mkState();
    const p = probeWeddingRite(st, { id: ID, riteId: "头菜" });
    expect(p.pass).toBe(false);
  });

  it("已办过的仪程 → probe 拒（一次行动一件，不重复）", () => {
    const st = mkState();
    st.varTree.世界.盛事[ID].doneRites = ["合八字"];
    expect(probeWeddingRite(st, { id: ID, riteId: "合八字" }).pass).toBe(false);
  });

  it("人不在场 → probe 拒（state 推导不可伪造锁）", () => {
    const st = mkState({ room: { name: "锦官城" } });
    expect(probeWeddingRite(st, { id: ID, riteId: "合八字" }).pass).toBe(false);
    const out = settleWeddingRite(st, { id: ID, riteId: "合八字" });
    expect(Object.keys(out.changes)).toHaveLength(0);
  });

  it("喜事不在办 → probe 拒零状态", () => {
    const st = mkState();
    st.varTree = { 世界: {} };
    expect(probeWeddingRite(st, { id: ID, riteId: "合八字" }).pass).toBe(false);
  });

  it("挡酒：行动才扣气血（体魄5 cost10），time+1", () => {
    const st = mkState();
    // 推钟到迎亲阶段并清前段仪程
    const config = buildWeddingConfig({ id: ID, district: "鱼定村" });
    let inst = advanceCeremonyClock(config, readC(st.varTree), 5);
    inst = { ...inst, doneRites: ["合八字", "议彩礼", "唱礼单"] };
    st.varTree = { 世界: { 盛事: { [ID]: inst } } };
    const out = settleWeddingRite(st, { id: ID, riteId: "挡酒" });
    expect(out.changes.char.hp).toEqual([70, 100]);
    expect(out.changes.time).toBe(6);
    const next = applyChanges(st, out.changes);
    expect(readC(next.varTree).doneRites).toContain("挡酒");
  });

  it("在场不行动 hp 不变（被动扣血反例锁）", () => {
    const st = mkState();
    // 不调用任何 settle——只 probe
    probeWeddingRite(st, { id: ID, riteId: "合八字" });
    expect(st.char.hp[0]).toBe(80);
    // settle 非挡礼仪程也不扣血
    const out = settleWeddingRite(st, { id: ID, riteId: "合八字" });
    expect(out.changes.char?.hp).toBeUndefined();
  });

  it("气血不足 → 挡酒闸住零状态变化", () => {
    const st = mkState({ char: { money: 100, hp: [5, 100], special: { 体魄: 5, 悟性: 5 } } });
    const config = buildWeddingConfig({ id: ID, district: "鱼定村" });
    let inst = advanceCeremonyClock(config, readC(st.varTree), 5);
    inst = { ...inst, doneRites: ["合八字", "议彩礼", "唱礼单"] };
    st.varTree = { 世界: { 盛事: { [ID]: inst } } };
    const p = probeWeddingRite(st, { id: ID, riteId: "挡酒" });
    expect(p.pass).toBe(false);
  });

  it("头菜未做 → 闸住；开张后本地做菜 → 放行（seq 溯源锁）", () => {
    const st = mkState();
    const config = buildWeddingConfig({ id: ID, district: "鱼定村" });
    let inst = advanceCeremonyClock(config, readC(st.varTree), 9);
    inst = { ...inst, doneRites: ["合八字", "议彩礼", "唱礼单", "挡酒", "对诗", "高堂礼", "敬茶"] };
    st.varTree = { 世界: { 盛事: { [ID]: inst } } };
    expect(probeWeddingRite(st, { id: ID, riteId: "头菜" }).pass).toBe(false);
    // 开张后本地做菜（seq 1 > dishSeqMark 0）
    st.varTree.世界 = { ...st.varTree.世界, 灶艺: { dishes: [{ name: "喜菜", district: "鱼定村", score: 50, seq: 1 }], dishSeq: 1 } };
    expect(probeWeddingRite(st, { id: ID, riteId: "头菜" }).pass).toBe(true);
  });
});

describe("FEAST-2 随礼 probe/settle", () => {
  it("厚礼：扣真银+新人双方 gift 人情+场面加成+facts 种子", () => {
    const st = mkState();
    expect(probeWeddingGift(st, { id: ID, amount: 25 }).pass).toBe(true);
    const out = settleWeddingGift(st, { id: ID, amount: 25, day: 10 });
    expect(out.facts).toContain("厚礼");
    const next = applyChanges(st, out.changes);
    expect(next.char.money).toBe(75);
    const ledger = readFavorLedger(next.varTree);
    expect(ledger).toHaveLength(2);
    expect(ledger.every((e) => e.from === PLAYER_ID && e.kind === "gift")).toBe(true);
    expect(readC(next.varTree).meters["场面"]).toBeGreaterThan(50);
  });

  it("银不足/额非法 → probe 拒零状态", () => {
    const st = mkState();
    expect(probeWeddingGift(st, { id: ID, amount: 200 }).pass).toBe(false);
    expect(probeWeddingGift(st, { id: ID, amount: 0 }).pass).toBe(false);
    const out = settleWeddingGift(st, { id: ID, amount: 200 });
    expect(Object.keys(out.changes)).toHaveLength(0);
  });

  it("薄礼 1 两下边界也记账", () => {
    const st = mkState();
    const out = settleWeddingGift(st, { id: ID, amount: 1, day: 10 });
    const next = applyChanges(st, out.changes);
    expect(next.char.money).toBe(99);
    expect(readFavorLedger(next.varTree)).toHaveLength(2);
  });
});

describe("FEAST-2 敬酒 probe/settle", () => {
  it("敬在册新人 → 记人情+facts", () => {
    const st = mkState();
    const out = settleWeddingToast(st, { id: ID, target: "才旦", day: 10 });
    expect(out.facts).toContain("才旦");
    const next = applyChanges(st, out.changes);
    const ledger = readFavorLedger(next.varTree);
    expect(ledger).toHaveLength(1);
    expect(ledger[0].to).toBe("才旦");
  });

  it("敬外人 → probe 拒零状态", () => {
    const st = mkState();
    expect(probeWeddingToast(st, { id: ID, target: "路人丁" }).pass).toBe(false);
    const out = settleWeddingToast(st, { id: ID, target: "路人丁" });
    expect(Object.keys(out.changes)).toHaveLength(0);
  });

  it("旧档无盛事字段不炸", () => {
    const bare = { char: { money: 10, hp: 50 }, varTree: {}, room: { name: "鱼定村" } };
    expect(() => probeWeddingToast(bare, { id: "wedding_x", target: "才旦" })).not.toThrow();
    expect(() => settleWeddingGift(bare, { id: "wedding_x", amount: 5 })).not.toThrow();
    expect(weddingPendingRites(bare, "wedding_x")).toEqual([]);
    expect(weddingAtPlayerDistrict(bare)).toBeNull();
  });
});

describe("FEAST-2 事实查询", () => {
  it("weddingPendingRites 返当前阶段未办仪程", () => {
    const st = mkState();
    const rites = weddingPendingRites(st, ID);
    expect(rites).toContain("合八字");
    expect(rites).toContain("议彩礼");
  });
  it("weddingAtPlayerDistrict 到场推导命中/不命中", () => {
    expect(weddingAtPlayerDistrict(mkState())).toBe(ID);
    expect(weddingAtPlayerDistrict(mkState({ room: { name: "锦官城" } }))).toBeNull();
  });
});

describe("FEAST-2 隔空闸与防刷锁（三轮裁定）", () => {
  it("异地随礼 → probe 拒零状态（隔空随礼锁）", () => {
    const st = mkState({ room: { name: "锦官城" } });
    expect(probeWeddingGift(st, { id: ID, amount: 10 }).pass).toBe(false);
    const out = settleWeddingGift(st, { id: ID, amount: 10 });
    expect(Object.keys(out.changes)).toHaveLength(0);
  });

  it("异地敬酒 → probe 拒零状态（隔空敬酒锁）", () => {
    const st = mkState({ room: { name: "锦官城" } });
    expect(probeWeddingToast(st, { id: ID, target: "才旦" }).pass).toBe(false);
  });

  it("同场同人敬酒二次 → probe 拒零状态（防刷人情锁）", () => {
    const st = mkState();
    const out1 = settleWeddingToast(st, { id: ID, target: "才旦", day: 10 });
    const next = applyChanges(st, out1.changes);
    // 第一次：toasted 落账+time+1+人情记账
    expect(readC(next.varTree).toasted).toContain("才旦");
    expect(next.time).toBe(6);
    // 第二次：拒
    expect(probeWeddingToast(next, { id: ID, target: "才旦" }).pass).toBe(false);
    const out2 = settleWeddingToast(next, { id: ID, target: "才旦", day: 10 });
    expect(Object.keys(out2.changes)).toHaveLength(0);
    // 敬另一个人仍可
    expect(probeWeddingToast(next, { id: ID, target: "泽仁" }).pass).toBe(true);
  });

  it("随礼累计超 100 两 → probe 拒（防刷上限口径）", () => {
    const st = mkState();
    st.varTree.世界.盛事[ID] = { ...readC(st.varTree), giftedTotal: 95 };
    expect(probeWeddingGift(st, { id: ID, amount: 10 }).pass).toBe(false);
    expect(probeWeddingGift(st, { id: ID, amount: 5 }).pass).toBe(true);
    // 落地后 giftedTotal 累计
    const out = settleWeddingGift(st, { id: ID, amount: 5 });
    const next = applyChanges(st, out.changes);
    expect(readC(next.varTree).giftedTotal).toBe(100);
  });

  it("随礼重复不叠甲：两次随礼人情账各记一笔但有 FAVOR_CAP 总量兜底", () => {
    const st = mkState();
    const out1 = settleWeddingGift(st, { id: ID, amount: 5, day: 10 });
    const next = applyChanges(st, out1.changes);
    const out2 = settleWeddingGift(next, { id: ID, amount: 5, day: 10 });
    const next2 = applyChanges(next, out2.changes);
    // 口径写明：随礼可多次（礼多人不怪），但累计银有 100 两上限、人情账有 FAVOR_CAP 挤旧账兜底，无限叠加不存在
    expect(readFavorLedger(next2.varTree).length).toBe(4);
    expect(next2.char.money).toBe(90);
  });
});
