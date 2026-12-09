// 民间委托接单与交差：接单按此刻告示栏比对并锁快照；惩戒要打服、取物要交出那件东西；手头最多五件。
import { describe, expect, it } from "vitest";
import { acceptCommission, claimCommission, commissionReady } from "./logic.js";
import { commissionBoard } from "../../domain/rules/quests/radiantCommission.js";

const firstOf = (kind) => {
  for (let w = 0; w < 60; w++) {
    for (const district of ["打箭炉", "鱼定土司"]) {
      const c = commissionBoard({ district, time: 24 * 3 * w }).find((x) => x.kind === kind);
      if (c) return { c, time: 24 * 3 * w };
    }
  }
  return null;
};
const base = (time) => ({ time, flags: [], questProgress: {}, char: { money: 0, special: { 气运: 8, 智谋: 7 } }, inv: [], varTree: {} });

describe("民间委托", () => {
  it("取物：接下锁快照（含七维标签）→ 没东西不让交 → 交出东西得赏钱与委托人的随身物", () => {
    const { c, time } = firstOf("fetch");
    const st = base(time);
    const accepted = acceptCommission(st, c, { district: c.boardDistrict });
    const prog = accepted.changes.questProgress[c.id];
    expect(prog.snapshot).toMatchObject({ radiant: true, giver: c.giver, kind: "fetch" });
    expect(prog.snapshot.boosts).toContain("智谋 7：多抠两成");
    const s1 = { ...st, questProgress: accepted.changes.questProgress };
    expect(commissionReady(prog, [])).toBe(false);
    expect(claimCommission(s1, c).changes).toBeUndefined();
    const s2 = { ...s1, inv: [{ name: c.item.name, equipped: false }, { name: "别的", equipped: false }] };
    const done = claimCommission(s2, c);
    expect(done.changes.inv.map((i) => i.name)).not.toContain(c.item.name);
    expect(done.changes.char.money).toBe(prog.snapshot.reward.money);
    if (c.reward.item) expect(done.changes.inv.at(-1).name).toBe(c.reward.item.name);
    expect(done.changes.flags).toContain(`quest_done_${c.id}`);
    expect(acceptCommission({ ...s2, flags: done.changes.flags, questProgress: done.changes.questProgress }, c, { district: c.boardDistrict }).changes).toBeUndefined();
  });

  it("惩戒：打服（count 1）才能交差", () => {
    const { c, time } = firstOf("punish");
    const st = base(time);
    const qp = acceptCommission(st, c, { district: c.boardDistrict }).changes.questProgress;
    expect(claimCommission({ ...st, questProgress: qp }, c).changes).toBeUndefined();
    const won = { ...qp, [c.id]: { ...qp[c.id], count: 1 } };
    expect(claimCommission({ ...st, questProgress: won }, c).settle).toContain(c.giver);
  });

  it("手头已有五件就不再接；不在榜上的单子不认", () => {
    const { c, time } = firstOf("fetch");
    const five = Object.fromEntries(Array.from({ length: 5 }, (_, i) => [`rc_x_${i}`, { active: true, snapshot: { radiant: true } }]));
    expect(acceptCommission({ ...base(time), questProgress: five }, c, { district: c.boardDistrict }).changes).toBeUndefined();
    expect(acceptCommission(base(time), { id: "rc_假的_0_0" }, { district: c.boardDistrict }).changes).toBeUndefined();
  });

  it("手写反差的切磋单：赢下那一场才能交差，交差时委托人从箱底拿出写好来历的那件东西", () => {
    let c = null; let time = 0;
    for (let w = 0; w < 60 && !c; w++) {
      c = commissionBoard({ district: "锦官城", time: 24 * 3 * w }).find((x) => x.quirk && x.kind === "spar");
      time = 24 * 3 * w;
    }
    expect(c).toBeTruthy();
    const st = base(time);
    const qp = acceptCommission(st, c, { district: c.boardDistrict }).changes.questProgress;
    expect(qp[c.id].snapshot.reward.heirloom).toBe(true);
    expect(claimCommission({ ...st, questProgress: qp }, c).changes).toBeUndefined();
    const done = claimCommission({ ...st, questProgress: { ...qp, [c.id]: { ...qp[c.id], count: 1 } } }, c);
    const gift = done.changes.inv.at(-1);
    expect(gift.name).toBe(c.reward.item.name);
    expect(gift.desc).toBe(c.reward.item.desc);
    expect(done.settle).toContain(`${c.giver}又从箱底拿出「${gift.name}」相赠`);
  });
});

