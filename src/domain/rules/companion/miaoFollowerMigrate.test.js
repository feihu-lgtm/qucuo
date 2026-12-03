// v0.24.14 余味随从换角（银鱼符→苗沧溟）读档兼容：
// 旧档的银鱼符随从槽拆槽后按新数据重建苗沧溟，不留双随从、不断档。
import { describe, expect, it } from "vitest";
import { migrateCompanionState } from "./companion.js";

const oldSaveSlot = () => ({
  imported_余味: {
    unlocked: true, active: true, imported: true, label: "余味",
    data: { name: "余味", id: "adv_yu_wei", levelCap: 3 },
  },
  imported_银鱼符: {
    unlocked: true, active: true, servantOf: "余味", label: "银鱼符",
    data: { name: "银鱼符", type: "剑灵" },
  },
});

describe("v0.24.14 银鱼符→苗沧溟 随从槽迁移", () => {
  it("旧银鱼符槽拆除，苗沧溟槽按新数据重建", () => {
    const next = migrateCompanionState(oldSaveSlot());
    expect(next.imported_银鱼符).toBeUndefined();
    expect(next.imported_苗沧溟).toBeTruthy();
    expect(next.imported_苗沧溟.servantOf).toBeTruthy();
    expect(next.imported_苗沧溟.data?.name).toBe("苗沧溟");
  });

  it("无银鱼符槽的新档幂等：苗沧溟槽照常建立不重复", () => {
    const once = migrateCompanionState(oldSaveSlot());
    const twice = migrateCompanionState(once);
    expect(Object.keys(twice).filter((k) => k.includes("苗沧溟"))).toHaveLength(1);
    expect(twice.imported_银鱼符).toBeUndefined();
  });

  it("随从数据形制：雪山剑客归 human 不归 artifact（不作器物 scrub）", async () => {
    const { followerKind, isArtifactFollower } = await import("../follower/followers.js");
    expect(followerKind("雪山剑客")).toBe("human");
    expect(isArtifactFollower("雪山剑客")).toBe(false);
    // 未登记类型仍保守归 artifact（B03 根因防线不动）
    expect(followerKind("未闻之物")).toBe("artifact");
  });

  it("余味 follower 数据不带 intimacy.forbidden（spec：允许正常好感互动）", async () => {
    const { ADVENTURER_POOL_IP } = await import("../../data/dungeon/adventurersIP.js");
    const yuwei = ADVENTURER_POOL_IP.find((a) => a.id === "adv_yu_wei");
    expect(yuwei.follower.name).toBe("苗沧溟");
    expect(yuwei.follower.type).toBe("雪山剑客");
    expect(yuwei.follower.intimacy).toBeUndefined();
    expect(yuwei.personality).toContain("苗沧溟");
    expect(yuwei.fullBio).toContain("成对的素银小鱼");
    expect(yuwei.fullBio).toContain("元朵朵");
    expect(yuwei.fullBio).toContain("雪菌");
    expect(yuwei.lifeHistory).toContain("苗沧溟");
    expect(yuwei.fullBio).not.toContain("银鱼符");
    expect(yuwei.lifeHistory).not.toContain("银鱼符");
    expect(yuwei.nsfw).not.toContain("薄纱");
    expect(yuwei.nsfw).not.toContain("抹胸");
    expect(yuwei.nsfw).toContain("月白立领小袄");
    expect(yuwei.nsfw).toContain("靛青马面裙");
    // 全仓文本无年龄数字铁律在本条目成立
    for (const text of [yuwei.personality, yuwei.fullBio, yuwei.lifeHistory, yuwei.nsfw]) {
      expect(text).not.toMatch(/\d+岁|年龄/);
    }
  });
});
