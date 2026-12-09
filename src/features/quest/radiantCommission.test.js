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

  it("变体切磋单：接单时锁进说书人写的标题、事由与箱底报酬名；赢下那一场才能交差，得的就是那件东西", () => {
    let c = null; let time = 0;
    for (let w = 0; w < 60 && !c; w++) {
      c = commissionBoard({ district: "打箭炉", time: 72 * w }).find((x) => x.quirk && x.kind === "spar");
      time = 72 * w;
    }
    expect(c).toBeTruthy();
    const st = base(time);
    const text = { title: "看清那一剑", reason: "他输了好多回，只想看清。", rewardName: "刻满正字的木剑", rewardDesc: "每摔一回刻一笔。" };
    const qp = acceptCommission(st, { ...c, text, giver: "冒名的人" }, { district: c.boardDistrict }).changes.questProgress;
    const snap = qp[c.id].snapshot;
    expect(snap).toMatchObject({ title: "看清那一剑", reason: "他输了好多回，只想看清。", giver: c.giver });
    expect(snap.reward.item).toMatchObject({ name: "刻满正字的木剑", desc: "每摔一回刻一笔。", quality: "橙" }); // 紫品经气运 8 抬一档，橙品已到顶
    expect(snap.facts).toBeUndefined();
    expect(claimCommission({ ...st, questProgress: qp }, c).changes).toBeUndefined();
    const done = claimCommission({ ...st, questProgress: { ...qp, [c.id]: { ...qp[c.id], count: 1 } } }, c);
    expect(done.changes.inv.at(-1)).toMatchObject({ name: "刻满正字的木剑", desc: "每摔一回刻一笔。" });
    expect(done.settle).toContain(`${c.giver}箱底的「刻满正字的木剑」`);
  });

  it("说书人没写成：标题落事实标题，箱底报酬用事实占位名，来历只记事实", () => {
    const { c, time } = firstOf("fetch");
    const st = base(time);
    const snap = acceptCommission(st, c, { district: c.boardDistrict }).changes.questProgress[c.id].snapshot;
    expect(snap.title).toBe(`捎一件「${c.item.name}」`);
    expect(snap.reason).toBeUndefined();
  });
});
