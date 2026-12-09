import { runTeamTurn } from "../domain/rules/combat/teamBattleEngine.js";
import { MOVE_TYPE } from "../domain/rules/combat/moveTypes.js";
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
  it("护体罡气独立记扣：同回合受伤并回血时护盾与血量不串账，且不垫高最大气血", () => {
    const ally = unit("player", 50, { side: "ally", movesetLocal: [], special: { 体魄: 5, 根骨: 5, 身法: 5 } });
    const foe = unit("enemy", 100, { side: "enemy", baseAtk: 10, movesetLocal: [], special: { 体魄: 5, 根骨: 5, 身法: 9 } });
    const pre = shieldPre([ally], "player", 20);
    // 不垫高 hp[1]，保持真实最大气血 100
    expect(pre[0].hp).toEqual([50, 100]);
    expect(pre[0].shield).toBe(20);
    const turn = runTeamTurn(pre, [foe], {
      player: { move: { id: "heal", name: "自疗", type: MOVE_TYPE.STATUS, fromItem: true, energyCost: 0, baseDamageMultiplier: 0, hpRestore: 0.12 }, targetId: "enemy" },
      enemy: { move: { id: "hit", name: "轻击", type: MOVE_TYPE.ATTACK, energyCost: 0, baseDamageMultiplier: 1 }, targetId: "player" },
    });
    const { allies, shield } = shieldPost(turn.updatedAlly, "player", 20);
    // 受到 10 点伤害由 20 点护盾全吃（剩 10 护盾），自疗回 12 血 → 气血涨到 62
    expect(allies[0].hp).toEqual([62, 100]);
    expect(shield).toBe(10);
    expect(allies[0].shield).toBeUndefined();
  });
  it("同回合暗器受三掷上限约束；行动者吃饱时只要有存活友方能吃仍可点选喂人", () => {
    const dark = { name: "焦糊断肠羹", darkDish: true };
    expect(teamTakePlan(dark, "a", { throwsUsed: 2 }).ok).toBe(true);
    expect(teamTakePlan(dark, "b", { throwsUsed: 3 }).ok).toBe(false);

    const meal = { name: "烤羊腿", tags: ["食品"], consumable: { hpRestore: 0.2 } };
    const blockedAlone = teamSatchelView([meal], [], "player", { bellyByUnit: { player: 3, leopard: 0 } });
    expect(blockedAlone.tabs.膳食[0].ok).toBe(false);
    const canFeedAlly = teamSatchelView([meal], [], "player", { bellyByUnit: { player: 3, leopard: 0 }, aliveAllyIds: ["player", "leopard"] });
    expect(canFeedAlly.tabs.膳食[0].ok).toBe(true);
  });
  it("止水罩全场积沉疴；心火按全队掉血算", () => {
    expect(stillWaterTick([unit("x", 50)])[0].statusSlots.mark).toEqual({ name: "沉疴", stacks: 1 });
    expect(teamHeartGain({ before: [unit("a", 100), unit("b", 100)], after: [unit("a", 80), unit("b", 100)], food: 10 })).toBe(20);
  });
});

describe("Devin Review 第三轮", () => {
  it("同伴那一步按主角已下的单占用后计数：主角已掷第三枚暗器，同伴不能再掷", async () => {
    const { reserveCounters, teamSatchelView } = await import("./teamGatesView.js");
    const dark = { name: "焦糊断肠羹", darkDish: true };
    const reserved = reserveCounters({ throwsUsed: 2 }, { item: dark }, "player");
    expect(reserved.throwsUsed).toBe(3);
    expect(teamSatchelView([dark, dark], [], "b", reserved).tabs.暗器[0].ok).toBe(false);
  });
  it("主角喂同伴的膳食先占同伴的腹余", async () => {
    const { reserveCounters } = await import("./teamGatesView.js");
    const meat = { name: "烤羊腿", tags: ["食品"], consumable: { hpRestore: 0.2 } };
    expect(reserveCounters({}, { item: meat, targetId: "b" }, "player").bellyByUnit.b).toBe(1);
  });
});
