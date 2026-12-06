// 捎信随礼 feature 行为回归：真实扣银+进人情账+幂等+银两不为负。
import { describe, it, expect } from "vitest";
import { sendRegards } from "./regards.js";
import { readFavorLedger } from "../../domain/rules/life/favorLedger.js";

const mkState = ({ money = 100, favor = 50, sent = false } = {}) => ({
  time: 7 * 24 + 3,
  char: { money },
  varTree: {
    角色: { 钱掌柜: { 好感度: favor } },
    世界: {
      盛事: { shou_天都镇_7: { status: "running", cast: { kind: "shou", district: "天都镇", protagonist: "钱掌柜" } } },
      人情: sent ? [{ from: "玩家", to: "钱掌柜", kind: "gift", weight: 1, day: 3, reason: "捎信随礼", source: "shou_天都镇_7", settled: false }] : [],
    },
  },
});

describe("托人捎信随礼", () => {
  it("真实扣银+人情账 gift 入账+事实行带主家与花费", () => {
    const st = mkState({ money: 100, favor: 50 });
    const r = sendRegards(st, "shou_天都镇_7");
    expect(r.ok).toBe(true);
    expect(r.cost).toBe(4); // 2+floor(50/20)
    expect(r.changes.char(st.char).money).toBe(96);
    const vt2 = r.changes.varTree(st.varTree);
    const ledger = readFavorLedger(vt2);
    expect(ledger.length).toBe(1);
    expect(ledger[0].kind).toBe("gift");
    expect(ledger[0].from).toBe("玩家");
    expect(ledger[0].to).toBe("钱掌柜");
    expect(ledger[0].reason).toBe("捎信随礼");
    expect(ledger[0].source).toBe("shou_天都镇_7");
    expect(r.settleFact).toContain("钱掌柜");
    expect(r.settleFact).toContain("4两");
    expect(r.logs[0].t).toBe("sys");
  });
  it("银不足拒绝零状态；已捎过幂等拒绝；宴不存在拒绝", () => {
    const poor = sendRegards(mkState({ money: 2 }), "shou_天都镇_7");
    expect(poor.ok).toBe(false);
    expect(poor.changes).toEqual({});
    expect(sendRegards(mkState({ sent: true }), "shou_天都镇_7").ok).toBe(false);
    expect(sendRegards(mkState(), "没有的宴").ok).toBe(false);
  });
});
