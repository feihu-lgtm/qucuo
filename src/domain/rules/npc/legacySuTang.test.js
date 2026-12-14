import { describe, expect, it } from "vitest";
import OLD from "./__fixtures__/suTangPre1135.json";
import { isStaleSuTang, migrateSuTangRework, SUTANG_GEAR_SWAP } from "./legacySuTang.js";
import { migrateLegacySnapshot } from "./legacyContent.js";
import { buildRoomNpcWithCombat } from "./rules.js";
import { deriveSignatureMoveset } from "./npcMovesets.js";
import { getResidentNpcs } from "../../data/npc/residentNpcs.js";
import { COMPANION_PROFILES } from "../../data/npc/companionProfiles.js";
import { companionEquipmentOf } from "../companion/companionEquip.js";

const NEW_MOVES = ["纵目双锋", "双锋交杖", "饕餮张口", "赤炉回温"];
const OLD_GEAR = Object.keys(SUTANG_GEAR_SWAP);
const newDef = getResidentNpcs("鱼定村").find((n) => n.name === "苏唐");
const profile = COMPANION_PROFILES.suTang;
const names = (list) => (list || []).map((i) => i.name);

// #1135 之前存下的常驻苏唐：按旧定义建出完整条目（旧招、旧随身三件）
function oldRoomEntry() {
  return buildRoomNpcWithCombat({ ...newDef, ...OLD.resident });
}
// 地图缓存里的精简副本：只留战斗/随身这些生成出来的键
function slimOf(entry) {
  const { id, name, moveset, carriedItems, combatStats, special, baseAtk, waigong, neigong } = entry;
  return { id, name, moveset, carriedItems, combatStats, special, baseAtk, waigong, neigong };
}
// #1135 之前入队的苏唐：data 是当时 profile 的拷贝，人设修订戳与现行一致（所以 hydrate 不重灌）
function oldCompanionSlot(extra = {}) {
  const data = {
    name: "苏唐", id: "suTang", levelCap: 2, ...OLD.profile, nsfw: OLD.profile.nsfwProfile.summary,
    moveset: deriveSignatureMoveset({ name: "苏唐", levelCap: 2, kungfu: OLD.profile.kungfu }, { levelCap: 2 }),
    carry: OLD.profile.carry.map((i) => ({ ...i })), humanProfileRev: 1, ...extra,
  };
  return { unlocked: true, active: true, form: "human", transformed: true, humanName: "苏唐", affectionable: true, data };
}

describe("苏唐 #1135 旧档迁移", () => {
  it("旧固定数据确实是旧版（测试本身的前提）", () => {
    expect(names(OLD.resident.kungfu.moves)).toEqual(["飞勺点椒", "灶台稳架", "五味呛烟", "趁热抿汤"]);
    expect(isStaleSuTang(oldRoomEntry())).toBe(true);
    expect(isStaleSuTang(buildRoomNpcWithCombat(newDef))).toBe(false);
  });

  it("房间完整条目：武学、招组、来历换成新版，随身三件原位对换并保留 id", () => {
    const old = oldRoomEntry();
    const out = migrateSuTangRework({ room: { name: "鱼定村", npcs: [old] } }).room.npcs[0];
    expect(out.kungfu).toEqual(newDef.kungfu);
    expect(out.brief).toBe(newDef.brief);
    expect(out.fullBio).toBe(newDef.fullBio);
    expect(names(out.moveset).slice(0, 4)).toEqual(NEW_MOVES);
    expect(names(out.carriedItems)).not.toEqual(expect.arrayContaining(OLD_GEAR));
    for (const [from, to] of Object.entries(SUTANG_GEAR_SWAP)) {
      const before = old.carriedItems.find((i) => i.name === from);
      const after = out.carriedItems.find((i) => i.name === to);
      expect(after.id).toBe(before.id);
      expect(after.atk ?? after.def ?? after.sixDim).toBeDefined();
    }
    expect(names(out.carry)).toEqual(names(newDef.carry));
  });

  it("被偷走的旧件不会换出一件新的；被偷标记随件保留", () => {
    const old = oldRoomEntry();
    old.carriedItems = old.carriedItems.filter((i) => i.name !== "柳叶小刀");
    old.carriedItems = old.carriedItems.map((i) => (i.name === "藏银耳坠" ? { ...i, stolen: true } : i));
    const out = migrateSuTangRework({ room: { name: "鱼定村", npcs: [old] } }).room.npcs[0];
    expect(names(out.carriedItems)).not.toContain("菱纹青铜双剑");
    expect(out.carriedItems.find((i) => i.name === "鎏金饕餮半面具").stolen).toBe(true);
  });

  it("地图缓存里的精简副本同样换招换物，不往副本里补人设键", () => {
    const slim = slimOf(oldRoomEntry());
    const out = migrateSuTangRework({ roomMap: { 鱼定村: { npcs: [slim] } } }).roomMap.鱼定村.npcs[0];
    expect(names(out.moveset).slice(0, 4)).toEqual(NEW_MOVES);
    expect(names(out.carriedItems)).toEqual(expect.arrayContaining(["菱纹青铜双剑", "饕餮纹皮围裙", "鎏金饕餮半面具"]));
    expect(out).not.toHaveProperty("kungfu");
    expect(out).not.toHaveProperty("brief");
  });

  it("老孙的同名招「灶台稳架」不受影响", () => {
    const laoSun = { name: "老孙", kungfu: { school: "鱼定村", moves: [{ name: "灶台稳架", slot: "防御" }] }, moveset: [{ name: "灶台稳架", signature: true }] };
    const snap = { room: { name: "鱼定村", npcs: [laoSun] } };
    expect(migrateSuTangRework(snap)).toBe(snap);
  });

  it("已入队：人设同步新版、招组重建、补上新版自带三件并能穿上", () => {
    const snap = { inv: [], companionState: { suTang: oldCompanionSlot() } };
    const d = migrateSuTangRework(snap).companionState.suTang.data;
    for (const k of ["brief", "lifeHistory", "fullBio", "kungfu", "bodyProfile", "nsfwProfile"]) expect(d[k]).toEqual(profile[k]);
    expect(d.nsfw).toBe(profile.nsfwProfile.summary);
    expect(names(d.moveset).slice(0, 4)).toEqual(NEW_MOVES);
    const eq = companionEquipmentOf(d);
    expect([eq.weapon?.name, eq.armor?.name, eq.accessory?.name]).toEqual(["菱纹青铜双剑", "饕餮纹皮围裙", "鎏金饕餮半面具"]);
  });

  it("已入队：玩家自己装上的、或包里已有同名的，不再补一份", () => {
    const ownBlade = { id: "inv_1", name: "市集杀猪刀", category: "weapon", quality: "白", equipped: true };
    const snap = {
      inv: [{ id: "inv_2", name: "鎏金饕餮半面具", category: "accessory", quality: "蓝" }],
      companionState: { suTang: oldCompanionSlot({ equipment: { weapon: ownBlade, armor: null, accessory: null } }) },
    };
    const d = migrateSuTangRework(snap).companionState.suTang.data;
    expect(d.equipment.weapon).toEqual(ownBlade);
    expect(companionEquipmentOf(d).weapon.name).toBe("市集杀猪刀");
    expect(names(d.carry)).not.toContain("鎏金饕餮半面具");
  });

  it("走完整读档迁移链也生效，且幂等", () => {
    const snap = {
      char: { name: "我" }, log: [], inv: [],
      room: { name: "鱼定村", npcs: [oldRoomEntry()] },
      roomMap: { 鱼定村: { npcs: [slimOf(oldRoomEntry())] } },
      companionState: { suTang: oldCompanionSlot() },
    };
    const once = migrateLegacySnapshot(snap);
    expect(names(once.room.npcs[0].moveset).slice(0, 4)).toEqual(NEW_MOVES);
    expect(names(once.companionState.suTang.data.moveset).slice(0, 4)).toEqual(NEW_MOVES);
    expect(migrateSuTangRework(once)).toBe(once);
    expect(migrateLegacySnapshot(once)).toEqual(once);
  });
});
