import { describe, it, expect } from "vitest";
import {
  LEGACY_NPC_RENAMES, LEGACY_NPC_ID_RENAMES, migrateLegacySnapshot,
} from "./legacyContent.js";
import { RESIDENT_NPCS } from "../../data/npc/residentNpcs.js";
import { ADVENTURER_POOL_IP } from "../../data/adventurers/adventurersIP.js";

// PR274 天龙教改回原作名：石重岳→厉苍龙、安世衡→厉苍天（含 resident id）。
// 老存档读档时按这套表迁移，迁错或漏迁会直接表现在玩家档里，逐项断言。

describe("legacyContent 迁移表与现网人物对得上", () => {
  const tianlong = RESIDENT_NPCS["天龙营"] || [];
  // 人名改名既有天龙营常驻人物，也有冒险者池（AI娘四位改诗经名）
  const liveNames = [...tianlong.map(n => n.name), ...ADVENTURER_POOL_IP.map(a => a.name)];
  it("每个新名都真实存在于现网人物表（天龙营或冒险者池）", () => {
    for (const newName of Object.values(LEGACY_NPC_RENAMES)) {
      expect(liveNames).toContain(newName);
    }
  });
  it("每个新 id 都真实存在于天龙营人物表", () => {
    for (const newId of Object.values(LEGACY_NPC_ID_RENAMES)) {
      expect(tianlong.map(n => n.id)).toContain(newId);
    }
  });
  it("旧名/旧 id 已不在人物表里（防改名回滚后误迁）", () => {
    const names = liveNames;
    const ids = tianlong.map(n => n.id);
    for (const old of Object.keys(LEGACY_NPC_RENAMES)) expect(names).not.toContain(old);
    for (const old of Object.keys(LEGACY_NPC_ID_RENAMES)) expect(ids).not.toContain(old);
  });
});

describe("migrateLegacySnapshot", () => {
  const baseSnap = () => ({
    preset: { id: "village" },
    char: { name: "石重岳", hp: [10, 10], neigong: 0, waigong: 0, special: {} },
    room: { name: "天龙营点将台", desc: "高台", exits: [], items: [],
      npcs: [{ id: "resident_shizhongyue", name: "石重岳" }] },
    roomMap: {
      "西风隘": { npcs: [{ id: "resident_anshiheng", name: "安世衡" }, { id: "resident_litianxing", name: "厉天行" }] },
    },
    varTree: {
      角色: {
        石重岳: { 好感: 5, 已细看: true },
        安世衡: { 好感: 3 },
      },
      世界: { 曾经出现人物: ["石重岳", "厉天行", "安世衡"] },
    },
    log: [
      { t: "sys", text: "石重岳按刀坐在图后。" },
      { t: "npc", name: "安世衡", text: "安世衡抬眼看了你一下。" },
    ],
    convo: [{ role: "assistant", content: "石重岳点了点头。" }],
    inv: [{ name: "玄铁重刀", desc: "石重岳的佩刀。" }],
    flags: ["quest_done_tianlong-1"],
  });

  it("在场 NPC 与 roomMap 的 name/id 一起迁", () => {
    const s = migrateLegacySnapshot(baseSnap());
    expect(s.room.npcs[0]).toEqual({ id: "resident_licanglong", name: "厉苍龙" });
    expect(s.roomMap["西风隘"].npcs[0]).toEqual({ id: "resident_licangtian", name: "厉苍天" });
    expect(s.roomMap["西风隘"].npcs[1].id).toBe("resident_litianxing");
  });

  it("varTree.角色 键与 曾经出现人物 迁移", () => {
    const s = migrateLegacySnapshot(baseSnap());
    expect(s.varTree.角色["厉苍龙"]).toEqual({ 好感: 5, 已细看: true });
    expect(s.varTree.角色["厉苍天"]).toEqual({ 好感: 3 });
    expect(s.varTree.角色["石重岳"]).toBeUndefined();
    expect(s.varTree.世界.曾经出现人物).toEqual(["厉苍龙", "厉天行", "厉苍天"]);
  });

  it("日志/私聊/物品描述里的旧名文本一并迁", () => {
    const s = migrateLegacySnapshot(baseSnap());
    expect(s.log[0].text).toContain("厉苍龙");
    expect(s.log[1].name).toBe("厉苍天");
    expect(s.convo[0].content).toContain("厉苍龙");
    expect(s.inv[0].desc).toContain("厉苍龙");
  });

  it("新旧名并存时以新名为准、旧名补缺失字段", () => {
    const snap = baseSnap();
    snap.varTree.角色["厉苍龙"] = { 好感: 9 };
    const s = migrateLegacySnapshot(snap);
    expect(s.varTree.角色["厉苍龙"]).toEqual({ 好感: 9, 已细看: true });
  });

  it("数值冲突取大者：好感日增/回合戳同一人往保守合", () => {
    const snap = baseSnap();
    snap.varTree.好感日增 = { gained: { 石重岳: 4, 厉苍龙: 2, 厉天行: 1 } };
    const s = migrateLegacySnapshot(snap);
    expect(s.varTree.好感日增.gained).toEqual({ 厉苍龙: 4, 厉天行: 1 });
  });

  it("标量冲突新名优先：旧键后到新值不被旧值盖掉", () => {
    const snap = { varTree: { 角色: { 厉苍龙: "新档记录", 石重岳: "旧档记录" } } };
    const s = migrateLegacySnapshot(snap);
    expect(s.varTree.角色["厉苍龙"]).toBe("新档记录");
  });

  it("导入人物卡保留自己的 name/id，只迁卡内引用旧名的文本", () => {
    const snap = baseSnap();
    snap.room.npcs.push({ name: "石重岳", id: "imported_石重岳", imported: true, desc: "石重岳的徒弟。" });
    const s = migrateLegacySnapshot(snap);
    const card = s.room.npcs.find(n => n.imported);
    expect(card.name).toBe("石重岳");
    expect(card.id).toBe("imported_石重岳");
    expect(card.desc).toBe("厉苍龙的徒弟。");
  });

  it("玩家自己取的名字不动", () => {
    const s = migrateLegacySnapshot(baseSnap());
    expect(s.char.name).toBe("石重岳");
  });

  it("无旧名的存档原样返回", () => {
    const snap = { preset: { id: "village" }, varTree: { 角色: { 厉天行: { 好感: 1 } } }, flags: [] };
    const s = migrateLegacySnapshot(snap);
    expect(s.varTree.角色["厉天行"]).toEqual({ 好感: 1 });
  });


  it("唐支3 旧档重定位取最后已过段的下一段：已救人→s2 叛徒段、已打叛徒→s3 毒经段、刚接未动→s0 领药段", () => {
    const mk = (flags, stageIndex) => ({
      preset: { id: "village" }, flags,
      questProgress: { tangmen_s3_qingchengjiuzhen: { status: "active", currentStageIndex: stageIndex } },
    });
    // 旧档序号 1=救人段（新表 s1_cure），已救人
    expect(migrateLegacySnapshot(mk(["quest_tangs3_cure"], 1)).questProgress.tangmen_s3_qingchengjiuzhen.currentStageIndex).toBe(2);
    // 旧档序号 2=叛徒段，已打叛徒
    expect(migrateLegacySnapshot(mk(["quest_tangs3_cure", "quest_tangs3_traitor"], 2)).questProgress.tangmen_s3_qingchengjiuzhen.currentStageIndex).toBe(3);
    // 刚接未动：无旗——从 s0_fetch 领药走起（药在竹影正堂可领）
    expect(migrateLegacySnapshot(mk([], 1)).questProgress.tangmen_s3_qingchengjiuzhen.currentStageIndex).toBe(0);
  });

  it("香2 按序完成的旧档重定位不拉回重跑：bout2 旗在档→落在 bout3 段", () => {
    const snap = {
      preset: { id: "village" }, flags: ["quest_huanxijiao2_s1", "quest_huanxijiao2_bout2"],
      questProgress: { huanxijiao_2_biwuzhaoxian: { status: "active", currentStageIndex: 99 } },
    };
    expect(migrateLegacySnapshot(snap).questProgress.huanxijiao_2_biwuzhaoxian.currentStageIndex).toBe(2);
  });

  it("空快照直接返回", () => {
    expect(migrateLegacySnapshot(null)).toBe(null);
    expect(migrateLegacySnapshot(undefined)).toBe(undefined);
  });
});
