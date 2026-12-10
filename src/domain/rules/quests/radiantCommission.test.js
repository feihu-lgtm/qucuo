// 民间委托引擎：全从真实活世界抽（委托人在世、对手是恶人、东西铺子里有卖、报酬是委托人自己的随身物），
// 同一窗口重放一致，七维修正只做看得见的两处。
import { describe, expect, it } from "vitest";
import { COMMISSIONS_PER_BOARD, QUIRK_VARIANTS, commissionBoard, commissionBoosts, districtsAround, sanitizeCommissionText, variantCandidates } from "./radiantCommission.js";
import { BOUNTY_QUESTS, bountyMatchesFoe } from "../../data/quests/bountyQuests.js";
import { RESIDENT_NPCS } from "../../data/npc/residentNpcs.js";
import { BUILDINGS_BY_LOCATION } from "../../data/buildings/qucuoBuildings.js";
import { QUCUO_SHOPS } from "../../data/shops/shopCatalog.js";

const BOARDS = ["鱼定土司", "锦官城", "打箭炉", "丹霞城"];
const QUALITY = ["白", "绿", "蓝", "紫", "橙", "红"];
const residentOf = (name, districts) => districts.flatMap((d) => RESIDENT_NPCS[d] || []).find((n) => n.name === name);

describe("commissionBoard", () => {
  it("同一块榜同一个三日窗口重放一致；换窗口换一批", () => {
    const a = commissionBoard({ district: "打箭炉", time: 24 * 3 });
    expect(commissionBoard({ district: "打箭炉", time: 24 * 5 + 7 })).toEqual(a);
    const next = commissionBoard({ district: "打箭炉", time: 24 * 6 });
    expect(next.map((c) => c.id)).not.toEqual(a.map((c) => c.id));
    expect(a).toHaveLength(COMMISSIONS_PER_BOARD);
  });

  it("四块榜六十个窗口里：委托人都是在世驻场，报酬取自他随身且不过身家上限；对手都是恶人且一榜不重复；东西都买得到", () => {
    let punish = 0;
    for (const district of BOARDS) {
      const around = districtsAround(district);
      for (let w = 0; w < 60; w++) {
        const board = commissionBoard({ district, time: 24 * 3 * w });
        const targets = board.filter((c) => c.kind === "punish").map((c) => c.target.name);
        expect(new Set(targets).size, `${district}#${w}`).toBe(targets.length);
        for (const c of board) {
          const giver = residentOf(c.giver, around);
          expect(giver, c.giver).toBeTruthy();
          expect(giver.beast).toBeFalsy();
          if (c.reward.item && !c.quirk) {
            expect((giver.carry || []).some((it) => it.name === c.reward.item.name), c.reward.item.name).toBe(true);
            expect(QUALITY.indexOf(c.reward.item.quality)).toBeLessThanOrEqual(Math.min(4, Math.max(1, giver.levelCap || 1)));
          }
          if (c.quirk) continue; // 手写反差委托另有逐条核对
          expect(typeof c.factLine === "string" && c.factLine.length > 0, c.id).toBe(true);
          if (c.kind === "punish") {
            punish++;
            const t = residentOf(c.target.name, around);
            expect(["opportunist", "lustful"]).toContain(t.archetype);
            expect(t.levelCap || 1).toBeLessThanOrEqual(3);
            expect(t.name).not.toBe(c.giver);
          } else if (c.kind === "fetch") {
            const shopKey = (BUILDINGS_BY_LOCATION[c.item.district] || []).find((b) => b.name === c.item.shopName)?.shopKey;
            expect(QUCUO_SHOPS[shopKey].items.some((it) => it.name === c.item.name)).toBe(true);
          } else if (["deliver", "collect_debt", "brawl"].includes(c.kind)) {
            const t = residentOf(c.target.name, around);
            expect(t, c.target.name).toBeTruthy();
            expect(t.beast).toBeFalsy();
            expect(t.name).not.toBe(c.giver);
          } else if (c.kind === "cook") {
            expect(around).toContain(c.cookReq?.district);
            expect((BUILDINGS_BY_LOCATION[c.cookReq?.district] || []).some((b) => b.type === "kitchen")).toBe(true);
            expect(["中品", "上品"]).toContain(c.cookReq?.minTier);
          } else if (c.kind === "craft") {
            expect(["weapon", "armor", "accessory"]).toContain(c.craftReq?.category);
            expect(["绿", "蓝"]).toContain(c.craftReq?.minQuality);
          }
        }
      }
    }
    expect(punish).toBeGreaterThan(0);
  });

  it("阵亡的人不再托事", () => {
    const board = commissionBoard({ district: "鱼定土司", time: 0 });
    const giver = board[0].giver;
    const after = commissionBoard({ district: "鱼定土司", time: 0, varTree: { 世界: { 生死: { [giver]: { status: "dead" } } } } });
    expect(after.map((c) => c.giver)).not.toContain(giver);
  });
});

describe("commissionBoosts", () => {
  const c = { reward: { money: 50, item: { name: "x", category: "misc", quality: "绿" } } };
  it("气运 8 起成色抬一档、智谋 7 起赏钱多两成，都写成卡片上的标签", () => {
    expect(commissionBoosts(c, { 气运: 8, 智谋: 7 })).toEqual({
      reward: { money: 60, item: { name: "x", category: "misc", quality: "蓝" } },
      tags: ["气运 8：成色看涨", "智谋 7：多抠两成"],
    });
    expect(commissionBoosts(c, { 气运: 5, 智谋: 5 })).toEqual({ reward: c.reward, tags: [] });
  });
});

describe("反差变体（手写的是配对规则与写法方案，不是成句）", () => {
  const pairs = () => {
    const out = {};
    for (const d of BOARDS) for (const { entry } of variantCandidates({ district: d })) (out[entry.variant] ||= []).push(entry);
    return out;
  };

  it("每个变体都有写法方案、破格品阶，且不含任何玩家可见的成句字段", () => {
    for (const v of QUIRK_VARIANTS) {
      expect(v.cue.length, v.id).toBeGreaterThan(20);
      expect(["紫", "橙"]).toContain(v.quality);
      expect(v).not.toHaveProperty("title");
      expect(v).not.toHaveProperty("reason");
    }
  });

  it("各变体在真实名册里配得出该有的人：屡败求看是同门晚辈对前辈，同行嘴硬找对方本行的铺子，村霸畜生是同村受气的人", () => {
    const p = pairs();
    expect(p.lost_often.some((e) => e.giver === "青玄" && e.target.name === "松鹤道长")).toBe(true);
    for (const e of p.lost_often) expect(e.facts.giver.name).not.toBe(e.target.name);
    expect(p.rival_craft.some((e) => e.giver === "赵青禾" && e.item.shopName === "孟记铁铺")).toBe(true);
    expect(p.beast_bully.some((e) => e.giver === "老孙" && e.target.name === "大公鸡")).toBe(true);
    expect(p.riddle_treasure.some((e) => e.giver === "洛桑曲培" && e.target.name === "大轮法王·卓玛嘉")).toBe(true);
    expect(p.nitpick_ledger.some((e) => e.giver === "才旦" && e.facts.related.name === "周铭章")).toBe(true);
  });

  it("变体委托只带事实与写法方案：箱底报酬的名字是事实占位，品阶破格，事由留空待说书人现写", () => {
    for (const d of BOARDS) {
      for (const { entry } of variantCandidates({ district: d })) {
        expect(entry.reason).toBeUndefined();
        expect(entry.title).toBeUndefined();
        expect(entry.reward.heirloom).toBe(true);
        expect(entry.reward.item.name).toBe(`${entry.giver}压箱底的${{ weapon: "兵刃", armor: "护身", accessory: "旧物" }[entry.reward.item.category]}`);
        expect(QUALITY.indexOf(entry.reward.item.quality)).toBeGreaterThanOrEqual(3);
        expect(entry.facts.giver.name).toBe(entry.giver);
      }
    }
  });

  it("四块榜每个窗口三张里都至少有一张变体委托；交过差的不再出", () => {
    for (const district of BOARDS) {
      for (let w = 0; w < 30; w++) expect(commissionBoard({ district, time: 72 * w }).some((c) => c.quirk), `${district}#${w}`).toBe(true);
    }
    const q = commissionBoard({ district: "锦官城", time: 0 }).find((c) => c.quirk);
    expect(commissionBoard({ district: "锦官城", time: 0, flags: [`quest_done_${q.id}`] }).map((c) => c.id)).not.toContain(q.id);
  });

  it("丹霞城、喇嘛庙、琼隆古墟一带连做十张反差委托后仍有新的可出（X3 验收）", () => {
    for (const district of ["丹霞城", "喇嘛庙", "琼隆古墟"]) {
      const done = [];
      const seen = new Set();
      for (let i = 0; i < 11; i++) {
        const board = commissionBoard({ district, time: 0, flags: done });
        const q = board.find((c) => c.quirk);
        expect(q, `${district} 第 ${i + 1} 张反差委托`).toBeTruthy();
        expect(seen.has(q.id), `${district} 不应重复 ${q.id}`).toBe(false);
        seen.add(q.id);
        done.push(`quest_done_${q.id}`);
      }
      expect(seen.size).toBe(11);
    }
    const danxiaVariants = new Set(variantCandidates({ district: "丹霞城" }).map((x) => x.entry.variant));
    for (const id of ["debate_rival", "forge_envy", "temple_craving", "relic_skeptic", "diviner_omen"]) {
      expect(danxiaVariants.has(id), `丹霞城应能配出 ${id}`).toBe(true);
    }
  });

  it("现写文字过闸：去换行与引号外壳、按长度截断", () => {
    expect(sanitizeCommissionText({ title: "「替老孙出口恶气，顺便把村口那只鸡收拾了」", reason: "甲\n乙", rewardName: "一二三四五六七八九十十一" }))
      .toEqual({ title: "替老孙出口恶气，顺便把村口那只鸡", reason: "甲乙", rewardName: "一二三四五六七八九十", rewardDesc: "" });
  });
});

describe("悬赏目标别名", () => {
  it("档案名或 tag 命中 target / targets 任一即算", () => {
    expect(bountyMatchesFoe({ target: "大公鸡", targets: ["村口大公鸡"] }, { name: "某某", tag: "村口大公鸡" })).toBe(true);
    expect(bountyMatchesFoe(BOUNTY_QUESTS[0], { name: "大路马" })).toBe(true);
    expect(bountyMatchesFoe(BOUNTY_QUESTS[0], { name: "母鸡" })).toBe(false);
  });
});

describe("箱底报酬读档不串图鉴", () => {
  it("说书人起的名字撞了图鉴名时，读档补全不给它补上那件图鉴物的加成", async () => {
    const { rewardItemInstance } = await import("./radiantCommission.js");
    const { backfillInventoryFromCatalog, CATALOG_INDEX } = await import("../../data/items/catalog.js");
    const name = Object.keys(CATALOG_INDEX).find((n) => CATALOG_INDEX[n]?.category === "weapon");
    const made = rewardItemInstance({ name, category: "accessory", quality: "紫", heirloom: true }, "紫", { heirloom: true });
    expect(made.noCatalog).toBe(true);
    const [reloaded] = backfillInventoryFromCatalog([made]);
    expect(reloaded).toEqual(made);
  });
});

describe("Devin Review #995：取物单不挂未解锁黑市/上锁铺子的货", () => {
  it("打箭炉 720 时渡鸦暗市未解锁时，告示栏与反差变体（含 forge_envy）都不指向渡鸦暗市", () => {
    const board = commissionBoard({ district: "打箭炉", time: 720, flags: [] });
    for (const c of board.filter((x) => x.kind === "fetch")) {
      expect(c.item?.shopName).not.toBe("渡鸦暗市");
    }
    const candidates = variantCandidates({ district: "打箭炉", time: 720, flags: [] });
    for (const { entry } of candidates) {
      if (entry.item) expect(entry.item.shopName).not.toBe("渡鸦暗市");
    }
  });
});

describe("复审（PR 996）：做饭单不派到关门的灶", () => {
  it("丐帮三星分舵声望 -60 时广汉的灶不接客，锦官城告示栏不派广汉的做饭单；声望正常时会派", () => {
    let normal = 0;
    for (let w = 0; w < 40; w++) for (const c of commissionBoard({ district: "锦官城", time: 72 * w })) if (c.kind === "cook" && c.cookReq.district === "广汉") normal++;
    expect(normal).toBeGreaterThan(0);
    const hostile = { 世界: { 势力声誉: { 丐帮三星分舵: -60 } } };
    for (let w = 0; w < 40; w++) {
      for (const c of commissionBoard({ district: "锦官城", time: 72 * w, varTree: hostile })) {
        if (c.kind === "cook") expect(c.cookReq.district, c.id).not.toBe("广汉");
      }
    }
  });
});
