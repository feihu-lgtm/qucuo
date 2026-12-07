import { describe, expect, it } from "vitest";
import { giftNpc } from "./exchange.js";

const deed = { id: "deed1", name: "曲措旧田契残页", category: "misc", quality: "绿" };
const state = (stageIndex, status = "active") => ({
  inv: [deed],
  flags: [],
  varTree: {},
  room: { name: "锦官城", npcs: [{ name: "了因师太", id: "pool_resident_liaoyin" }] },
  innerRoomName: "慈济佛堂",
  questProgress: { emei_1_xichengshiyao: { status, currentStageIndex: stageIndex } },
});

describe("送礼不吞任务道具", () => {
  it("峨1 交还段带 choices（处置眼线）：送礼不直通交付，归面板分支亲选（#730）", () => {
    const result = giftNpc(state(2), { name: "了因师太" }, deed, 0);
    expect(result.deliveredQuest).toBeFalsy();
    expect(result.changes).toBeUndefined();
    expect(result.logs[0].text).toMatch(/西城施药.*任务面板/);
  });

  it("峨1 田契残页送给不相干的人：不扣物品，提示去任务面板", () => {
    const result = giftNpc(state(2), { name: "杂货商人" }, deed, 0);
    expect(result.changes).toBeUndefined();
    expect(result.logs[0].text).toMatch(/西城施药.*任务面板/);
  });

  it("还没拿到道具的阶段、任务已结束时照常能送", () => {
    expect(giftNpc(state(1), { name: "了因师太" }, deed, 0).changes).toBeUndefined();
    expect(giftNpc(state(2, "completed"), { name: "了因师太" }, deed, 0).changes.inv).toEqual([]);
  });

  it("任务奖励里的普通货（fromCatalog）照常能送", () => {
    const lotus = { id: "l1", name: "铁莲子" };
    const result = giftNpc({
      inv: [lotus], flags: [], varTree: {},
      questProgress: { tangmen_3_zhulintingfeng: { status: "active", currentStageIndex: 99 } },
    }, { name: "了因师太" }, lotus, 0);
    expect(result.changes.inv).toEqual([]);
  });

  it("后面阶段 deliver 点名的密函送错人不能送，送对收件人算交付（峨3 玄尘亲笔密函）", () => {
    const letter = { id: "m1", name: "玄尘亲笔密函" };
    const mk = () => ({
      inv: [letter, { id: "l2", name: "金顶净心露" }], flags: [], varTree: {},
      room: { name: "雪山派", npcs: [{ name: "何雨谢", id: "pool_resident_heyuxie" }] },
      innerRoomName: "内堂",
      questProgress: { emei_3_minjiangjiuyue: { status: "active", currentStageIndex: 2 } },
    });
    expect(giftNpc(mk(), { name: "杂货商人" }, letter, 0).changes).toBeUndefined();
    expect(giftNpc(mk(), { name: "何雨谢" }, letter, 0).deliveredQuest?.id).toBe("emei_3_minjiangjiuyue");
  });

  it("对上当前阶段 deliver 的照常交付并推进", () => {
    const tooth = { id: "t1", name: "虎王的牙筋" };
    const result = giftNpc({
      inv: [tooth], flags: [], varTree: {},
      questProgress: { divine_huxiao: { status: "active", currentStageIndex: 3 } },
    }, { name: "老猎户" }, tooth, 0);
    expect(result.deliveredQuest?.id).toBe("divine_huxiao");
  });

  it("sutang-1 废弃小屋钥匙（byFlag 带任务标签）在 s3_pot 期间仍被 questPropHolder 锁住禁止赠予", () => {
    const key = { id: "k1", name: "废弃小屋钥匙", category: "misc", quality: "白", tags: ["钥匙", "任务"] };
    const result = giftNpc({
      inv: [key], flags: ["quest_sutang1_gather", "quest_sutang1_help_win", "quest_sutang1_accept_key"], varTree: {},
      questProgress: { sutang_1_xibian: { status: "active", currentStageIndex: 3 } },
    }, { name: "了因师太" }, key, 0);
    expect(result.changes).toBeUndefined();
    expect(result.logs[0].text).toMatch(/溪边借灶/);
  });

  it("yuquanzhai-1 完成 s1_rescue 进入 s2_return 后：风干牦牛肉不锁死可正常赠予，白牦牛缰绳依然受保护", () => {
    const beef = { id: "b1", name: "风干牦牛肉", category: "misc", quality: "白" };
    const rope = { id: "r1", name: "白牦牛缰绳", category: "misc", quality: "白" };
    const qp = { yuquanzhai_1_mumutongdemaoniu: { status: "active", currentStageIndex: 1 } };

    const beefRes = giftNpc({
      inv: [beef, rope], flags: ["quest_yuquanzhai1_fight"], varTree: {}, questProgress: qp,
    }, { name: "了因师太" }, beef, 0);
    expect(beefRes.changes?.inv).toBeDefined();

    const ropeRes = giftNpc({
      inv: [beef, rope], flags: ["quest_yuquanzhai1_fight"], varTree: {}, questProgress: qp,
    }, { name: "了因师太" }, rope, 0);
    expect(ropeRes.changes).toBeUndefined();
    expect(ropeRes.logs[0].text).toMatch(/小牧童的牦牛/);
  });
});
