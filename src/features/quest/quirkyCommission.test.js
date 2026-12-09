// 反差私托（设计稿《随机支线委托与开源奖励生成》第四节）：老孙托你收拾村口大公鸡。
// 走悬赏榜原有的接—打—领链路；目标认名字或 tag 的任一别名；交差时压箱底的真东西按统一公式现造入包。
import { describe, expect, it } from "vitest";
import { BOUNTY_QUESTS, bountyMatchesFoe } from "../../domain/data/quests/bountyQuests.js";
import { acceptBounty, claimBounty } from "./logic.js";

const quirk = BOUNTY_QUESTS.find((q) => q.id === "quirk_laosun_rooster");
const base = { flags: [], questProgress: {}, char: { money: 5 }, dao: { karma: 0 }, pot: 0, inv: [] };

describe("老孙的私托", () => {
  it("写明托付人与所在据点，报酬是一件蓝品武器", () => {
    expect(quirk).toMatchObject({ kind: "quirk", giver: "老孙", district: "鱼定村", requiredCount: 1 });
    expect(quirk.rewardItem).toMatchObject({ name: "祖传冷铁剔骨刀", category: "weapon", quality: "蓝" });
  });

  it("目标认名字或 tag 的任一别名；别的鸡不算", () => {
    expect(bountyMatchesFoe(quirk, { name: "大公鸡" })).toBe(true);
    expect(bountyMatchesFoe(quirk, { name: "某某", tag: "村口大公鸡" })).toBe(true);
    expect(bountyMatchesFoe(quirk, { name: "母鸡" })).toBe(false);
    // 老悬赏只有单个 target，照旧
    expect(bountyMatchesFoe(BOUNTY_QUESTS[0], { name: "大路马" })).toBe(true);
  });

  it("接下 → 没打够不让领 → 打服之后领赏，剔骨刀按统一公式造好入包，只能领一次", () => {
    const accepted = { ...base, questProgress: acceptBounty(base, quirk).changes.questProgress };
    expect(claimBounty(accepted, quirk).changes).toBeUndefined();
    const done = { ...accepted, questProgress: { [quirk.id]: { active: true, count: 1 } } };
    const result = claimBounty(done, quirk);
    const knife = result.changes.inv.at(-1);
    expect(knife).toMatchObject({ name: "祖传冷铁剔骨刀", category: "weapon", quality: "蓝", equipped: false });
    expect(knife.atk).toBeGreaterThan(0);
    expect(result.changes.char.money).toBe(25);
    expect(result.settle).toContain("老孙");
    expect(result.settle).toContain("祖传冷铁剔骨刀");
    const after = { ...done, flags: result.changes.flags, questProgress: result.changes.questProgress };
    expect(claimBounty(after, quirk).changes).toBeUndefined();
  });

  it("没带物品报酬的老悬赏照旧只给银两", () => {
    const q = BOUNTY_QUESTS[0];
    const r = claimBounty({ ...base, questProgress: { [q.id]: { active: true, count: 1 } } }, q);
    expect(r.changes.inv).toBeUndefined();
    expect(r.settle).toBe(`回来交付悬赏「${q.title}」，领取赏金${q.reward}两`);
  });
});
