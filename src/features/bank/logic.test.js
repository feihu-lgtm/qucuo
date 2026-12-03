import { describe, expect, it } from "vitest";
import { deposit, pledge, redeem, withdraw, withdrawalSummary } from "./logic.js";

const item = { id: "jade", name: "玉佩", sellPrice: 100, equipped: false };
const makeState = (overrides = {}) => ({
  char: { money: 100 },
  deposit: 0,
  depositedAt: null,
  pledgedItems: [],
  inv: [item],
  time: 6,
  ...overrides,
});

describe("bank logic", () => {
  it("active 任务要件拒当：无 changes、日志含拒当", () => {
    // zhi2 active 在 s3_report（deliver 段）——「暗运精铁货单」是交付要件
    const evidence = { id: "ev1", name: "暗运精铁货单", sellPrice: 100, equipped: false };
    const state = makeState({
      inv: [evidence],
      questProgress: { jinguancheng_zhi2_tianduanxian: { status: "active", currentStageIndex: 2, stageIndex: 2 } },
    });
    const res = pledge(state, "ev1", 80);
    expect(res.changes).toBeUndefined();
    expect((res.logs || []).some((l) => l.text.includes("先紧着任务用") || l.text.includes("不收"))).toBe(true);
  });

  it("任务完结后：同一物能当（changes 存在）；未接的 collect 要件拒当", () => {
    const evidence = { id: "ev1", name: "暗运精铁货单", sellPrice: 100, equipped: false };
    // 任务已完结（completed）——放行（{} 是「未接」不是「完结」：
    // 未接先采的 collect 要件当了地上再刷、反复质押是无限银，与卖闸同口径拒当）
    const done = pledge(makeState({
      inv: [evidence],
      questProgress: { jinguancheng_zhi2_tianduanxian: { status: "completed", currentStageIndex: 2, stageIndex: 2 } },
    }), "ev1", 80);
    expect(done.changes).toBeTruthy();
    // 未接（无进度）但货单是第二段才采的——未接撒物只撒首段，此物未接时根本不存在、
    // 无再刷循环，放行不当场误伤（首段 collect 要件的拒当见 questErrands 行为测试）
    const unstarted = pledge(makeState({ inv: [evidence], questProgress: {} }), "ev1", 80);
    expect(unstarted.changes).toBeTruthy();
  });

  it("deposits money and records the current time", () => {
    expect(deposit(makeState(), 50)).toEqual({
      changes: { char: { money: 50 }, deposit: 50, depositedAt: 6 },
      logs: [],
      settle: expect.stringContaining("钱庄存款已完成：本次存入50两"),
    });
  });

  it("tells the settlement narrator the deposit is already booked (no term/rate re-ask)", () => {
    // Issue #3 回归：存款已到账后掌柜仍问存期利率——settle 文本必须明示已入账并禁止再问。
    const { settle } = deposit(makeState(), 50);
    expect(settle).toContain("已从随身银两扣除并入账");
    expect(settle).toContain("不得再询问存期、利率或要求确认存款");
    expect(settle).toContain("不得重复扣款或入账");
  });

  it("does not deposit more than the available money", () => {
    expect(deposit(makeState({ char: { money: 20 } }), 50)).toEqual({ logs: [] });
  });

  it("rejects non-finite and non-positive transaction amounts", () => {
    const invalidResult = { logs: [{ t: "err", text: "  数额无效" }] };
    const redeemable = makeState({
      char: { money: 100 },
      pledgedItems: [{ item, pledgeValue: 80 }],
    });
    expect(deposit(makeState(), -50)).toEqual(invalidResult);
    expect(deposit(makeState(), Number.NaN)).toEqual(invalidResult);
    // 收当/赎当价一律以当下局势重算，界面传入的旧价不再被信任（连无效值也不影响成交口径）
    expect(pledge(makeState(), "jade", 0).changes.char.money).toBeGreaterThan(0);
    expect(redeem(redeemable, 0, -88).changes).toBeTruthy();
    expect(redeem(redeemable, 0, "88").changes).toBeTruthy();
    // 物品本身没有卖价时重算得 0，仍属数额无效
    const noPrice = { ...item, sellPrice: 0 };
    expect(pledge(makeState({ inv: [noPrice] }), "jade", 50)).toEqual(invalidResult);
  });

  it("computes the same whole-day interest shown in the bank UI", () => {
    const state = makeState({ char: { money: 50 }, deposit: 50, depositedAt: 6, time: 30 });
    expect(withdrawalSummary(state)).toEqual({ elapsed: 1, interest: 1, total: 51 });
    expect(withdraw(state)).toEqual({
      changes: { deposit: 0, depositedAt: null, char: { money: 101 } },
      logs: [],
      settle: "在钱庄取出银两51两（含利息）",
    });
  });

  it("pledges an inventory item for the requested amount", () => {
    expect(pledge(makeState(), "jade", 80)).toEqual({
      changes: {
        inv: [],
        pledgedItems: [{ item, pledgeValue: 80 }],
        char: { money: 180 },
      },
      logs: [],
      settle: "把「玉佩」质押给当铺，得80两",
    });
  });

  it("does not pledge an item that is not in inventory", () => {
    expect(pledge(makeState(), "missing", 80)).toEqual({ logs: [] });
  });

  it("redeems a pledged item and charges the requested amount", () => {
    const state = makeState({
      char: { money: 100 },
      pledgedItems: [{ item, pledgeValue: 80 }],
      inv: [],
    });
    expect(redeem(state, 0, 88)).toEqual({
      changes: {
        char: { money: 12 },
        pledgedItems: [],
        inv: [{ ...item, equipped: false }],
      },
      logs: [],
      settle: "从当铺赎回「玉佩」，花费88两",
    });
  });

  it("refuses redemption without funds or a pledged item", () => {
    expect(redeem(makeState({ char: { money: 10 }, pledgedItems: [{ item, pledgeValue: 80 }] }), 0, 88))
      .toEqual({ logs: [] });
    expect(redeem(makeState(), 0, 88)).toEqual({ logs: [] });
  });
});
