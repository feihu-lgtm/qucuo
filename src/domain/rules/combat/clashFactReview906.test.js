// #906 Review 回归：先手击倒取消后手招式、守方先手分支的反击、按结算死亡名单写倒下
import { describe, expect, it } from "vitest";
import { formatClashFact } from "./clashFact.js";
import { gauntletBattleFacts } from "./gauntlet.js";
import { hasHpNumber } from "./vitalityScale.js";
import { resolveTurn } from "./resolveTurn.js";
import { MOVE_TYPE } from "./moveTypes.js";

const ATK = (name) => ({ name, type: "攻击" });
const DEF = (name) => ({ name, type: "防御" });
const entry = (actor, target, result) => ({ actor, target, result: { hpAfterA: [100, 100], hpAfterB: [100, 100], ...result } });

describe("先手击倒：被取消的招式不写成出过手（子夜之变）", () => {
  it("resolveTurn 攻对攻先手一击毙敌时显式标记后手被取消；零伤害本身不算取消", () => {
    const side = (name, hp, spd) => ({ move: { id: name, name, type: MOVE_TYPE.ATTACK, baseDamageMultiplier: 1 }, hp: [hp, 100], energy: [10, 10], special: { 身法: spd }, baseAtk: 60, equipAtk: 0, equipDef: 0, statusSlots: {} });
    const r = resolveTurn(side("快刀", 100, 30), side("慢拳", 1, 1));
    expect(r.moveCancelledB).toBe(true);
    expect(r.moveCancelledA).toBeUndefined();
    const normal = resolveTurn(side("快刀", 100, 30), side("慢拳", 100, 1));
    expect(normal.moveCancelledA || normal.moveCancelledB).toBeFalsy();
  });

  it("刺客先手击倒你：战报写你的招式尚未递出，不写你还手", () => {
    const log = [{ round: 1, turnLog: [entry(
      { id: "assassin", name: "夜行刺客", move: ATK("断喉刺") },
      { id: "player", name: "123", move: ATK("漫天花雨") },
      { damageToB: 120, damageToA: 0, hpAfterB: [0, 100], moveCancelledB: true },
    )] }];
    const [line] = gauntletBattleFacts(log, { fightKind: "hostile" });
    expect(line).toContain("你的「漫天花雨」尚未递出");
    expect(line).not.toMatch(/你也反击|你以「漫天花雨」攻/);
    expect(hasHpNumber(line)).toBe(false);
  });

  it("你先手击倒对方时（A 侧被取消）同样只写抢先得手的一方", () => {
    const f = formatClashFact({ a: { name: "刺客", move: ATK("断喉刺"), hp: [0, 100] }, b: { name: "你", isPlayer: true, move: ATK("漫天花雨"), hp: [100, 100] }, dmgToA: 150, cancelledA: true, fightKind: "hostile" });
    expect(f.promptFact).toContain("你以「漫天花雨」抢先出手攻向刺客，刺客的「断喉刺」尚未递出");
  });
});

describe("先手击倒取消后手：被取消方的印记施加与引爆一并不施（预存印记，双先后顺序）", () => {
  // 被取消方的招式带「叠印 + 引爆」，对面身上预存 3 道内伤印；先手方一击毙敌
  const unit = (name, { hp = 100, spd = 5, mark = false, stored = 0 } = {}) => ({
    move: { id: name, name, type: MOVE_TYPE.ATTACK, baseDamageMultiplier: 1,
      ...(mark ? { applyMark: { name: "内伤", stacks: 1, max: 5 }, detonateMark: { perStackRatio: 0.4 } } : {}) },
    hp: [hp, 100], energy: [10, 10], special: { 身法: spd }, baseAtk: 60, equipAtk: 0, equipDef: 0,
    statusSlots: stored ? { mark: { name: "内伤", stacks: stored } } : {},
  });

  it("B 被取消（你先手击倒）：B 的叠印与引爆都不发生，你不掉血，战报与实际一致", () => {
    const r = resolveTurn(unit("快刀", { spd: 30, stored: 3 }), unit("震爆掌", { hp: 1, spd: 1, mark: true }));
    expect(r.moveCancelledB).toBe(true);
    expect(r.damageToA).toBe(0);
    expect(r.markDetonatedOnA || 0).toBe(0);
    expect(r.markAppliedToA || null).toBeNull();
    const f = formatClashFact({ a: { name: "你", isPlayer: true, move: { name: "快刀", type: "攻击" }, hp: [100, 100] }, b: { name: "刺客", move: { name: "震爆掌", type: "攻击" }, hp: [0, 100] },
      dmgToA: r.damageToA, dmgToB: r.damageToB, cancelledB: true, fightKind: "hostile" });
    expect(f.placeholder).toContain("刺客的「震爆掌」尚未递出");
    expect(f.placeholder).not.toMatch(/你受|造成\d+点（你余/);
  });

  it("A 被取消（对方先手击倒你）：你的叠印与引爆都不发生，对方不掉血", () => {
    const r = resolveTurn(unit("震爆掌", { hp: 1, spd: 1, mark: true }), unit("快刀", { spd: 30, stored: 3 }));
    expect(r.moveCancelledA).toBe(true);
    expect(r.damageToB).toBe(0);
    expect(r.markDetonatedOnB || 0).toBe(0);
    expect(r.markAppliedToB || null).toBeNull();
  });

  it("没被取消时，带引爆的招式照常引爆预存印记（不误伤正常结算）", () => {
    // 引爆量也计入先手致死判定，这里给慢的一方足够气血，确保没被一击带走
    const r = resolveTurn(unit("震爆掌", { spd: 30, mark: true }), unit("快刀", { spd: 1, stored: 3, hp: 1000 }));
    expect(r.moveCancelledA || r.moveCancelledB).toBeFalsy();
    expect(r.markDetonatedOnB).toBe(3);
  });
});

describe("守方先手分支补写反击与状态（双先后顺序）", () => {
  it("你先起守势、对方来攻被反震：写出反震伤到攻方，不报点数", () => {
    const f = formatClashFact({ a: { name: "你", isPlayer: true, move: DEF("铁布衫"), hp: [100, 100] }, b: { name: "马贼", move: ATK("劈山刀"), hp: [70, 100] }, dmgToB: 30, statusToB: "气乱", fightKind: "hostile" });
    expect(f.promptFact).toContain("你借势反震马贼");
    expect(f.promptFact).toContain("你以「铁布衫」令马贼中了「气乱」");
    expect(hasHpNumber(f.promptFact)).toBe(false);
    expect(f.placeholder).toContain("你借势反震马贼，造成30点");
  });

  it("对方先攻、你后起守势反震：同样写出反震", () => {
    const f = formatClashFact({ a: { name: "马贼", move: ATK("劈山刀"), hp: [70, 100] }, b: { name: "你", isPlayer: true, move: DEF("铁布衫"), hp: [100, 100] }, dmgToA: 30, fightKind: "hostile" });
    expect(f.promptFact).toContain("你也借势反震马贼");
    expect(hasHpNumber(f.promptFact)).toBe(false);
  });
});

describe("按结算死亡名单写倒下（白事血债血偿）", () => {
  const fall = (who, hp = [0, 100]) => entry({ id: "player", name: "123", move: ATK("掌") }, { id: who, name: who, move: null }, { damageToB: 100, hpAfterB: hp });

  it("赢了：主丧气绝身亡，倒下的吊客只是重伤倒地", () => {
    const log = [{ round: 1, turnLog: [fall("吊客丙")] }, { round: 2, turnLog: [fall("家属乙")] }];
    const lines = gauntletBattleFacts(log, { fightKind: "lethal", deadNames: ["家属乙"] });
    expect(lines[0]).toContain("吊客丙重伤倒地");
    expect(lines[0]).not.toContain("吊客丙气绝身亡");
    expect(lines[1]).toContain("家属乙气绝身亡");
  });

  it("输了：主丧倒地也不写死亡（结算没人落生死簿）", () => {
    const log = [{ round: 1, turnLog: [fall("家属乙")] }];
    const [line] = gauntletBattleFacts(log, { fightKind: "lethal", deadNames: [] });
    expect(line).toContain("家属乙重伤倒地");
    expect(line).not.toContain("气绝身亡");
  });
});
