import { isArtifactFollower } from "../follower/followers.js";
import { describe, expect, it } from "vitest";
import {
  duelLineup, duelAllies, unlockImportedCompanion, unlockFollowerCompanion,
  unlockSnowLeopard, setActiveCompanion, stationCompanion, unstationCompanion, companionNpcEntry,
  createFollowerCompanion,
} from "./companion.js";
import { ocSignatureMoves } from "./ocKungfu.js";
import { buildEnemyUnit, buildLeopardUnit } from "../combat/teamUnits.js";
import { ensureNpcCombatData } from "../npc/npcGeneration.js";
import { ADVENTURER_POOL } from "../../data/adventurers/adventurers.js";
import { ADVENTURER_POOL_IP } from "../../data/adventurers/adventurersIP.js";

const ALL_OC = [...ADVENTURER_POOL, ...ADVENTURER_POOL_IP];
const byName = (name) => ALL_OC.find((a) => a.name === name);
const DUODUO = byName("元朵朵");
const duoduoNpc = () => ensureNpcCombatData({ id: "npc_duoduo", name: "元朵朵", levelCap: 1 }, { levelCap: 1 });

// 招募一位 OC：主人入队（出战）+ 随从作为另一个伙伴入队
const recruit = (owner, cs = {}) => {
  const withOwner = unlockImportedCompanion(cs, { name: owner.name, levelCap: owner.levelCap ?? 1, signatureMoves: ocSignatureMoves(owner) });
  return unlockFollowerCompanion(withOwner, owner);
};

describe("每位冒险者的随从都随主人入队，是两个人", () => {
  it("随从按种类分型：活物随从都建出独立伙伴槽带得动的战斗数据，器物不占同伴位", () => {
    const ownersWithFollower = ALL_OC.filter((a) => a.follower);
    expect(ownersWithFollower.length).toBe(ALL_OC.length);
    for (const owner of ownersWithFollower) {
      const cs = recruit(owner);
      const slots = Object.entries(cs).filter(([, c]) => c.servantOf);
      if (isArtifactFollower(owner.follower.type)) {
        // B03：器物随从（星灵铃铛这类物件）不单独占同伴位——依附主人存在
        expect(slots, `${owner.name}的器物随从${owner.follower.name}`).toHaveLength(0);
        continue;
      }
      expect(slots, owner.name).toHaveLength(1);
      const [, slot] = slots[0];
      expect(slot).toMatchObject({ unlocked: true, active: false });
      expect(slot.label, owner.name).toContain(owner.follower.name);
      expect(buildEnemyUnit(companionNpcEntry(cs, slots[0][0])).movesetLocal.length, owner.follower.name).toBeGreaterThan(0);
    }
  });

  it("重名随从（素商、仙音的青鸟）带主人名分开：各占一个槽、名字不同，切磋时认得出谁是谁", () => {
    const cs = recruit(byName("仙音"), recruit(byName("素商")));
    const birds = Object.entries(cs).filter(([, c]) => c.servantOf && c.label.endsWith("青鸟"));
    expect(birds.map(([, c]) => c.label).sort()).toEqual(["仙音的青鸟", "素商的青鸟"]);
    const [[suKey], [xianKey]] = birds.sort(([, a], [, b]) => a.label.localeCompare(b.label));
    const suActive = setActiveCompanion(cs, suKey);
    expect(duelAllies(suActive, companionNpcEntry(cs, xianKey)).map((a) => a.key)).toEqual([suKey]);
  });

  it("留守在别处的随从不能隔空换上出战位，接回来才行", async () => {
    const { switchCompanion } = await import("../../../features/companion/logic.js");
    const cs = stationCompanion(recruit(byName("史燕")), "imported_阿财", { roomName: "客栈" });
    expect(switchCompanion({ companionState: cs }, "imported_阿财").changes).toBeUndefined();
    const back = switchCompanion({ companionState: unstationCompanion(cs, "imported_阿财") }, "imported_阿财");
    expect(back.changes.companionState(unstationCompanion(cs, "imported_阿财")).imported_阿财.active).toBe(true);
  });

  it("开口方式按类型：机关人偶与哑巴随从不开口、灵兽不说人话、剑灵与人能说话", () => {
    const voice = (name) => {
      const owner = ALL_OC.find((a) => a.follower?.name === name);
      const cs = recruit(owner);
      const key = Object.keys(cs).find((k) => cs[k].servantOf);
      return { slot: cs[key], entry: companionNpcEntry(cs, key) };
    };
    expect(voice("铁伯").slot.mute).toBe(true);
    expect(voice("哑奴").entry.cannotSpeak).toBe(true);
    expect(voice("阿财")).toMatchObject({ slot: { beast: true, mute: false }, entry: { cannotSpeak: true } });
    expect(voice("醉花").entry.cannotSpeak).toBeUndefined();
    expect(voice("老仆阿福").entry.cannotSpeak).toBeUndefined();
  });

  it("铁伯保留手写招式与坦克性格", () => {
    const tie = createFollowerCompanion(DUODUO);
    expect(tie.moveset.map((m) => m.name)).toContain("精钢盾甲");
    expect(tie.profile.moveWeights.防御).toBeGreaterThan(tie.profile.moveWeights.攻击);
  });
});

describe("切磋只带出战位那一个", () => {
  it("朵朵出战：己方只有朵朵，铁伯不跟着下场", () => {
    const lineup = duelLineup(recruit(DUODUO), { name: "拦路山贼" });
    expect(lineup.team).toBe(true);
    expect(lineup.allies.map((a) => a.label)).toEqual(["元朵朵"]);
  });

  it("换铁伯出战：己方只有铁伯", () => {
    const cs = setActiveCompanion(recruit(DUODUO), "imported_铁伯");
    expect(duelAllies(cs, { name: "山贼" }).map((a) => a.label)).toEqual(["铁伯"]);
    expect(buildLeopardUnit(cs.imported_铁伯.data).movesetLocal.map((m) => m.name)).toContain("精钢盾甲");
  });

  it("对手的随从跟着下场：独自打朵朵是 1v2，带出战伙伴是 2v2；没随从的对手照旧一人", () => {
    const solo = duelLineup({}, duoduoNpc());
    expect(solo.team).toBe(true);
    expect(solo.enemies.map((e) => e.name)).toEqual(["元朵朵", "铁伯"]);
    expect(solo.enemies[1]).toMatchObject({ followerOf: "元朵朵" });
    expect(solo.enemies[1].moveset?.length).toBeGreaterThan(0);
    expect(duelLineup(unlockSnowLeopard({}), duoduoNpc()).enemies).toHaveLength(2);
    expect(duelAllies(recruit(DUODUO), { name: "元朵朵" })).toEqual([]);
    expect(duelLineup(recruit(DUODUO), { name: "路人甲" }).enemies.map((e) => e.name)).toEqual(["路人甲"]);
  });
});

describe("留守各管各的", () => {
  it("留守铁伯只留他一个，朵朵照常随行；唤回也只唤他", () => {
    const cs = setActiveCompanion(recruit(DUODUO), null);
    const stationed = stationCompanion(cs, "imported_铁伯", { roomName: "客栈" });
    expect(stationed.imported_铁伯.stationed).toMatchObject({ roomName: "客栈" });
    expect(stationed.imported_元朵朵.stationed).toBeUndefined();
    expect(unstationCompanion(stationed, "imported_铁伯").imported_铁伯.stationed).toBeUndefined();
  });

  it("出战位上的伙伴不能留守；随从在出战位不拦主人留守", () => {
    const cs = recruit(DUODUO);
    expect(stationCompanion(cs, "imported_元朵朵", { roomName: "客栈" })).toBe(cs);
    const tieActive = setActiveCompanion(cs, "imported_铁伯");
    expect(stationCompanion(tieActive, "imported_元朵朵", { roomName: "客栈" }).imported_元朵朵.stationed).toBeTruthy();
  });
});

describe("BATTLE-2 助纣为虐：临时盟友", () => {
  it("对手带 extraAllies 时，这些人站到你这边，走团战", () => {
    const foe = { name: "老孙", extraAllies: [{ name: "泼皮刘三" }] };
    const lineup = duelLineup({}, foe);
    expect(lineup.allies.map((a) => a.data.name)).toEqual(["泼皮刘三"]);
    expect(lineup.team).toBe(true);
  });
});
