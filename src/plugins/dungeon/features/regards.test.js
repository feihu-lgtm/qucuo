// 捎信随礼 feature 行为回归：真实扣银+进人情账+幂等+银两不为负。
import { describe, it, expect } from "vitest";
import { sendRegards } from "./regards.js";
import { readFavorLedger } from "../../../domain/rules/life/favorLedger.js";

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
  it("白事捎礼：扣银恰 cost、人情账进 mourner 不进死者（调度必修回归）", () => {
    const st = {
      time: 9 * 24 + 2,
      char: { money: 50 },
      varTree: {
        角色: { 更夫婆娘: { 好感度: 65 } },
        世界: {
          盛事: { funeral_鱼定村_9: { status: "running", cast: { kind: "funeral", district: "鱼定村", deceased: "老更夫", mourner: "更夫婆娘" } } },
          人情: [],
        },
      },
    };
    const res = sendRegards(st, "funeral_鱼定村_9");
    expect(res.ok).toBe(true);
    expect(res.host).toBe("更夫婆娘");
    expect(res.host).not.toBe("老更夫");
    const cost = res.cost;
    expect(res.changes.char(st.char).money).toBe(50 - cost); // 扣银恰 cost
    const ledger = readFavorLedger(res.changes.varTree(st.varTree));
    expect(ledger[0].to).toBe("更夫婆娘"); // 奠仪进主丧家属账
    expect(ledger.some((e) => e.to === "老更夫")).toBe(false); // 死者不收礼
  });
  it("银不足拒绝零状态；已捎过幂等拒绝；宴不存在拒绝", () => {
    const poor = sendRegards(mkState({ money: 2 }), "shou_天都镇_7");
    expect(poor.ok).toBe(false);
    expect(poor.changes).toEqual({});
    expect(sendRegards(mkState({ sent: true }), "shou_天都镇_7").ok).toBe(false);
    expect(sendRegards(mkState(), "没有的宴").ok).toBe(false);
  });
});
