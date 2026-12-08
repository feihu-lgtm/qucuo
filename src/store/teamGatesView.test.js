import { describe, expect, it } from "vitest";
import { applyTeamBreak, shareSoup, shieldPost, shieldPre, stillWaterTick, teamHeartGain, teamSatchelView, teamTakePlan, teamWithdrawView } from "./teamGatesView.js";

const unit = (id, hp, extra = {}) => ({ id, name: id, alive: true, hp: [hp, 100], energy: [5, 10], baseAtk: 20, special: { 身法: 5 }, statusSlots: { control: null, drain: null, mark: null }, ...extra });

describe("双打锦囊", () => {
  it("腹余按受食者算：喂同伴时看同伴的肚子", () => {
    const meat = { name: "烤羊腿", tags: ["食品"], consumable: { hpRestore: 0.2 } };
    expect(teamTakePlan(meat, "b", { bellyByUnit: { b: 2.5 } }).ok).toBe(false);
    expect(teamTakePlan(meat, "a", { bellyByUnit: { b: 2.5 } }).ok).toBe(true);
  });
  it("丹毒折算后的物件副本进引擎", () => {
    const pill = { name: "金创丹", consumable: { hpRestore: 0.3 } };
    expect(teamTakePlan(pill, "a", { doseByUnit: { a: { 金创丹: 1 } } }).item.consumable.hpRestore).toBeCloseTo(0.15);
  });
  it("羹汤同席：场上另一人也得全效", () => {
    const soup = { name: "松茸鲜菌汤", tags: ["食品"], consumable: { hpRestore: 0.1 } };
    const { allyField, log } = shareSoup([unit("a", 50), unit("b", 50)], soup, "a");
    expect(allyField[1].hp[0]).toBeGreaterThan(50);
    expect(log.itemUse.item).toContain("同席");
  });
  it("锦囊多一页暗器，三掷为限", () => {
    const view = teamSatchelView([{ name: "焦糊断肠羹", darkDish: true }], [], "a", { throwsUsed: 3 });
    expect(view.tabs.暗器[0].ok).toBe(false);
  });
});

describe("双打抽身与破境", () => {
  it("抽身取己方均值对敌方最高身法", () => {
    const v = teamWithdrawView({ fightKind: "hostile", enemies: [{}], allies: [unit("a", 50, { special: { 身法: 8 } }), unit("b", 50, { special: { 身法: 2 } })], foes: [unit("x", 50, { special: { 身法: 6 } })] });
    expect(v.label).toBe("抽身");
    expect(v.baseOdds).toBeLessThan(1);
  });
  it("气脉相通：破境时场上己方真气补满，入相者攻击改写", () => {
    const out = applyTeamBreak([unit("player", 50), unit("b", 50)], "player", "怒目");
    expect(out.every((u) => u.energy[0] === u.energy[1])).toBe(true);
    expect(out[0].baseAtk).toBe(26);
  });
  it("护体罡气垫上又折回，按实吃伤害扣罡气", () => {
    const pre = shieldPre([unit("player", 50)], "player", 20);
    const hit = [{ ...pre[0], hp: [pre[0].hp[0] - 30, pre[0].hp[1]] }];
    const { allies, shield } = shieldPost(hit, "player", 20, 50);
    expect(allies[0].hp).toEqual([40, 100]);
    expect(shield).toBe(0);
  });
  it("止水罩全场积沉疴；心火按全队掉血算", () => {
    expect(stillWaterTick([unit("x", 50)])[0].statusSlots.mark).toEqual({ name: "沉疴", stacks: 1 });
    expect(teamHeartGain({ before: [unit("a", 100), unit("b", 100)], after: [unit("a", 80), unit("b", 100)], food: 10 })).toBe(20);
  });
});
