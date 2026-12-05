// B03 器物随从归位（不变量 I05）：物件随从不是人——
// 不单独占同伴位、不发声、无七维、不可成战斗/切磋目标、依附主人存在；
// 已污染存档读档归一：拆槽 + 清出房间副本。
import { describe, it, expect } from "vitest";
import { followerKind, isArtifactFollower, artifactFollowerIdentities } from "../follower/followers.js";
import { unlockFollowerCompanion, migrateCompanionState } from "./companion.js";
import { migrateLegacySnapshot } from "../npc/legacyContent.js";
import { ADVENTURER_POOL_IP } from "../../data/adventurers/adventurersIP.js";

const ownerOf = (name) => ADVENTURER_POOL_IP.find((a) => a.name === name);

function ownerSlot(owner) {
  return {
    [`imported_${owner.name}`]: {
      unlocked: true, active: true, imported: true, label: owner.name,
      data: { name: owner.name, id: `imported_${owner.name}` },
    },
  };
}

describe("B03 随从种类分型", () => {
  it("五路分型齐备：人/兽/机关/寄灵为活物，星灵为器物，未知类型保守归器物", () => {
    expect(followerKind("人")).toBe("human");
    expect(followerKind("兽")).toBe("beast");
    expect(followerKind("灵禽")).toBe("beast");
    expect(followerKind("灵兽")).toBe("beast");
    expect(followerKind("机关人偶")).toBe("construct");
    expect(followerKind("傀儡")).toBe("construct");
    expect(followerKind("剑灵")).toBe("spirit");
    expect(followerKind("星灵")).toBe("artifact");
    // B03 根因保险丝：未登记的新类型一律归器物，不再落回人形
    expect(followerKind("未来新类型")).toBe("artifact");
    expect(isArtifactFollower("星灵")).toBe(true);
    expect(isArtifactFollower("兽")).toBe(false);
  });

  it("全池器物随从清单只含真物件（双子星铃在列）", () => {
    const artifacts = artifactFollowerIdentities();
    expect(artifacts.length).toBeGreaterThan(0);
    const bells = artifacts.find((a) => a.name === "双子星铃");
    expect(bells).toBeTruthy();
    expect(bells.ownerName).toBe("参昴");
    expect(bells.key).toBe("imported_双子星铃");
    // 人/兽随从绝不在器物清单里
    expect(artifacts.some((a) => a.name === "阿财")).toBe(false);
  });
});

describe("B03 器物不占同伴位（不变量 I05）", () => {
  it("参昴入队：双子星铃不建槽；史燕入队：雪貂阿财照建兽槽", () => {
    const canmou = ownerOf("参昴");
    expect(canmou?.follower?.type).toBe("星灵");
    const cs = unlockFollowerCompanion(ownerSlot(canmou), canmou);
    expect(cs.imported_双子星铃).toBeUndefined();
    expect(Object.keys(cs)).toHaveLength(1); // 只有主人自己

    const shiyan = ownerOf("史燕");
    const cs2 = unlockFollowerCompanion(ownerSlot(shiyan), shiyan);
    expect(cs2.imported_阿财?.unlocked).toBe(true); // 兽随从照常有槽
  });

  it("器物无槽即无从发声/无七维/不可成目标——不存在可塑人形的实体", () => {
    const canmou = ownerOf("参昴");
    const cs = unlockFollowerCompanion(ownerSlot(canmou), canmou);
    // 全状态里没有任何槽位引用这对铃铛：战斗编队/出战位/随行插话皆无从取它
    for (const [key, entry] of Object.entries(cs)) {
      expect(key).not.toContain("双子星铃");
      expect(entry.data?.name).not.toBe("双子星铃");
    }
  });
});

describe("B03 读档归一（已污染存档）", () => {
  it("migrateCompanionState 拆掉器物随从槽，其余槽位原样保留", () => {
    const polluted = {
      ...ownerSlot(ownerOf("参昴")),
      imported_双子星铃: {
        unlocked: true, active: false, imported: true, label: "双子星铃",
        servantOf: "imported_参昴",
        data: { name: "双子星铃", id: "imported_双子星铃", special: { 根骨: 6 }, waigong: 77 },
      },
    };
    const migrated = migrateCompanionState(polluted);
    expect(migrated.imported_双子星铃).toBeUndefined();
    expect(migrated.imported_参昴?.unlocked).toBe(true); // 主人槽不动
    // 幂等：再跑一遍结果不变
    expect(migrateCompanionState(migrated)).toEqual(migrated);
  });

  it("migrateLegacySnapshot 清出房间与房间缓存里的器物随从副本", () => {
    const snap = {
      companionState: {
        imported_参昴: { unlocked: true, active: true, imported: true, label: "参昴", data: { name: "参昴" } },
        imported_双子星铃: {
          unlocked: true, active: false, imported: true, label: "双子星铃",
          servantOf: "imported_参昴", data: { name: "双子星铃", id: "imported_双子星铃" },
        },
      },
      room: { name: "打箭炉", npcs: [
        { name: "参昴", id: "imported_参昴" },
        { name: "双子星铃", id: "imported_双子星铃", special: { 根骨: 6 } },
        { name: "店老板", id: "npc_shopkeeper" },
      ] },
      roomMap: {
        锦官城: { npcs: [{ name: "双子星铃", id: "imported_双子星铃" }, { name: "路人甲", id: "npc_a" }] },
      },
    };
    const migrated = migrateLegacySnapshot(snap);
    expect(migrated.companionState.imported_双子星铃).toBeUndefined();
    expect(migrated.room.npcs.map((n) => n.name)).toEqual(["参昴", "店老板"]);
    expect(migrated.roomMap.锦官城.npcs.map((n) => n.name)).toEqual(["路人甲"]);
    // 幂等
    const again = migrateLegacySnapshot(migrated);
    expect(again.room.npcs).toEqual(migrated.room.npcs);
    expect(again.companionState).toEqual(migrated.companionState);
  });

  it("玩家导入的同名人物卡不是污染：imported 标记在列即保留（读档不毁卡）", () => {
    // 玩家卡与器物随从撞名撞 id（imported_双子星铃）——但玩家卡走 toPoolLike 入房，
    // 带 imported:true；器物随从的污染投影走 companionNpcEntry，永不带此标记。
    const snap = {
      room: { name: "打箭炉", npcs: [
        { name: "双子星铃", id: "imported_双子星铃", imported: true, carry: [{ name: "旧茶饼" }] },
        { name: "双子星铃", id: "imported_双子星铃", special: { 根骨: 6 } }, // 污染副本无 imported 标记
      ] },
    };
    const migrated = migrateLegacySnapshot(snap);
    expect(migrated.room.npcs).toHaveLength(1);
    expect(migrated.room.npcs[0].imported).toBe(true);
    expect(migrated.room.npcs[0].carry).toEqual([{ name: "旧茶饼" }]); // 玩家卡的携物历史原样
  });

  it("人形随从的旧档不受归一影响（兽/人槽位与房间副本原样）", () => {
    const snap = {
      companionState: {
        imported_史燕: { unlocked: true, active: true, imported: true, label: "史燕", data: { name: "史燕" } },
        imported_阿财: {
          unlocked: true, active: false, imported: true, label: "阿财",
          servantOf: "imported_史燕", data: { name: "阿财", id: "imported_阿财" },
        },
      },
      room: { name: "打箭炉", npcs: [{ name: "阿财", id: "imported_阿财" }] },
    };
    const migrated = migrateLegacySnapshot(snap);
    expect(migrated.companionState.imported_阿财?.unlocked).toBe(true);
    expect(migrated.room.npcs).toHaveLength(1);
  });
});
