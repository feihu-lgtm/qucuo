// K4：手头接着的民间委托挂进右栏任务面——接单亮一次红点，办妥能交差再亮一次，交差后卡片与键都撤下。
import { describe, expect, it } from "vitest";
import { commissionCardsOf, questSignatures } from "./questFreshView.js";
import { acceptCommission, claimCommission, commissionReady } from "../features/quest/logic.js";
import { commissionBoard } from "../domain/rules/quests/radiantCommission.js";

const firstFetch = () => {
  for (let w = 0; w < 60; w++) {
    const c = commissionBoard({ district: "打箭炉", time: 72 * w }).find((x) => x.kind === "fetch");
    if (c) return { c, time: 72 * w };
  }
  return null;
};
const base = (time) => ({ time, flags: [], questProgress: {}, char: { money: 0, special: {} }, inv: [], varTree: {}, npcState: {} });
const keysOf = (qp, inv) => questSignatures(qp, inv).filter((s) => s.key.startsWith("rc:")).map((s) => s.key);

describe("任务面里的民间委托", () => {
  it("接单、办妥、交差三个时点：键依次是 open、ready、没有", () => {
    const { c, time } = firstFetch();
    const st = base(time);
    const qp = acceptCommission(st, c, { district: c.boardDistrict }).changes.questProgress;
    expect(keysOf(qp, [])).toEqual([`rc:${c.id}:open`]);
    const inv = [{ name: c.item.name, quality: c.item.quality, equipped: false }];
    expect(keysOf(qp, inv)).toEqual([`rc:${c.id}:ready`]);
    const done = claimCommission({ ...st, questProgress: qp, inv }, c);
    expect(keysOf(done.changes.questProgress, done.changes.inv)).toEqual([]);
  });

  it("卡片只写事实：标题、委托人、要什么、此刻能不能交差", () => {
    const { c, time } = firstFetch();
    const qp = acceptCommission(base(time), c, { district: c.boardDistrict }).changes.questProgress;
    const [card] = commissionCardsOf(qp, []);
    expect(card).toMatchObject({ id: c.id, giver: c.giver, ready: false, status: "东西还没到手" });
    expect(card.fact).toContain(c.item.name);
    expect(commissionCardsOf(qp, [{ name: c.item.name, quality: c.item.quality }])[0].status).toBe("办妥了，可到任一告示栏交差");
  });

  it("能否交差与结算模块同一口径：各种包里情形逐一对账", () => {
    const { c, time } = firstFetch();
    const qp = acceptCommission(base(time), c, { district: c.boardDistrict }).changes.questProgress;
    const p = qp[c.id];
    const q = c.item.quality;
    const cases = [[], [{ name: c.item.name, quality: q }], [{ name: c.item.name, quality: q, equipped: true }], [{ name: c.item.name, quality: "红" }], [c.item.name], [{ name: "别的" }]];
    for (const inv of cases) expect(commissionCardsOf(qp, inv)[0].ready, JSON.stringify(inv)).toBe(commissionReady(p, inv));
  });
});
