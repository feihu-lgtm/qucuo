// KITCHEN-1 行为级回归：十一艺/五项评分/整档反哺/熟能生巧/拜师闸/真实师傅锁
import { describe, it, expect } from "vitest";
import {
  CULINARY_ART_KEYS, ART_BASELINE,
  readCulinaryArts, gainCulinaryArt,
  artFeedthrough, tierOf, FEED_AMOUNT,
  CHECK_KEYS, CHECK_BASE, CHECK_STEP, CHECK_CAP, CHECK_ACHIEVE_BONUS,
  readChecks, checkChance, recordCheckSuccess, resolveCheck,
  MASTER_CHEFS, APPRENTICE_FAVOR_MIN, checkApprenticeship, apprenticeshipGiftArt, masterKitchenCoverage, promotionFacts,
} from "./culinaryArts.js";

describe("厨中十一艺账本", () => {
  it("十一艺键位冻结、旧档零迁移可读（无字段=底子10、非法钳回）", () => {
    expect(CULINARY_ART_KEYS).toHaveLength(11);
    const empty = readCulinaryArts(null);
    for (const k of CULINARY_ART_KEYS) expect(empty[k]).toBe(ART_BASELINE);
    const dirty = readCulinaryArts({ 世界: { 灶艺: { arts: { 刀法: 150, 剑法: -3 } } } });
    expect(dirty.刀法).toBe(100);
    expect(dirty.剑法).toBe(0);
    expect(dirty.内功).toBe(ART_BASELINE);
  });
  it("gainCulinaryArt 上限 100 下限 0、非法键原样", () => {
    const arts = readCulinaryArts(null);
    expect(gainCulinaryArt(arts, "刀法", 200).刀法).toBe(100);
    expect(gainCulinaryArt(arts, "刀法", -200).刀法).toBe(0);
    expect(gainCulinaryArt(arts, "妖术", 10).妖术).toBeUndefined();
  });
});

describe("整档反哺武学（读写 martialDims 现有接口，幂等）", () => {
  it("跨 20 整档反哺对口路数 +5，未跨档零反哺，重复同档不重复", () => {
    expect(tierOf(19)).toBe(0);
    expect(tierOf(20)).toBe(1);
    const feed = artFeedthrough("刀法", 15, 25);
    expect(feed).toHaveLength(1);
    expect(feed[0]).toMatchObject({ target: "arts", key: "刀法", amount: FEED_AMOUNT });
    expect(artFeedthrough("刀法", 21, 25)).toHaveLength(0);
    expect(artFeedthrough("投掷", 35, 45)[0]).toMatchObject({ key: "暗器投掷" });
    expect(artFeedthrough("内功", 55, 65)[0]).toMatchObject({ target: "dims", key: "内功" });
    expect(artFeedthrough("拳掌", 15, 45)[0].tiersCrossed).toBe(2); // 连跨两档
    expect(artFeedthrough("拳掌", 15, 45)[0].amount).toBe(FEED_AMOUNT * 2);
  });
});

describe("熟能生巧五维检定（纯确定性）", () => {
  it("基础 30、每成功 +5、常规封顶 90、4 次成就 +50", () => {
    expect(CHECK_KEYS).toEqual(["见识", "口才", "眼力", "赌博", "胆识"]);
    expect(checkChance({ successes: 0 })).toBe(CHECK_BASE);
    expect(checkChance({ successes: 1 })).toBe(CHECK_BASE + CHECK_STEP);
    expect(checkChance({ successes: 100 })).toBe(CHECK_CAP);
    const e3 = recordCheckSuccess({ successes: 3 });
    expect(e3.achieved).toBe(true);
    expect(checkChance(e3)).toBe(CHECK_BASE + 4 * CHECK_STEP + CHECK_ACHIEVE_BONUS);
  });
  it("旧档无 checks 不炸、resolveCheck 边界确定", () => {
    const checks = readChecks(null);
    expect(checks.见识.successes).toBe(0);
    expect(resolveCheck({ successes: 0 }, 29.9)).toBe(true);
    expect(resolveCheck({ successes: 0 }, 30)).toBe(false);
  });
});

describe("拜师闸与真实师傅锁", () => {
  it("五灶中三处有实名师傅、两处 master=null 不虚指", () => {
    expect(MASTER_CHEFS).toHaveLength(5);
    const real = MASTER_CHEFS.filter((k) => k.master);
    expect(real.map((k) => k.master).sort()).toEqual(["老孙", "青衣楼老板娘", "鱼定大娘"].sort());
    const empty = MASTER_CHEFS.filter((k) => !k.master).map((k) => k.place).sort();
    expect(empty).toEqual(["天都行脚楼", "醉仙楼"].sort());
  });
  it("实名师傅必须在 src/content 真实存在（防虚指回归锁）", async () => {
    const { readdirSync, readFileSync } = await import("node:fs");
    const { join, dirname } = await import("node:path");
    const { fileURLToPath } = await import("node:url");
    const rgDir = join(dirname(fileURLToPath(import.meta.url)), "../../../content/residentGroup");
    const all = readdirSync(rgDir).filter((f) => f.endsWith(".js")).map((f) => readFileSync(join(rgDir, f), "utf8")).join("\n");
    for (const k of MASTER_CHEFS) {
      if (!k.master) continue;
      expect(all.includes(`name: "${k.master}"`), `${k.master} 应在 residentGroup 真实存在`).toBe(true);
    }
  });
  it("五灶名录与 LIVELIHOOD_MASTER_KITCHENS 唯一出处全覆盖一致", () => {
    expect(masterKitchenCoverage()).toBe(true);
  });
  it("好感不达标/无拜师礼不推进，齐备才 can", () => {
    const kitchen = MASTER_CHEFS[0];
    expect(checkApprenticeship(kitchen, { favor: 0, hasGift: false }).can).toBe(false);
    expect(checkApprenticeship(kitchen, { favor: APPRENTICE_FAVOR_MIN, hasGift: false }).missing.join()).toContain("拜师礼");
    expect(checkApprenticeship(kitchen, { favor: APPRENTICE_FAVOR_MIN, hasGift: true }).can).toBe(true);
    expect(checkApprenticeship(MASTER_CHEFS[3], { favor: 100, hasGift: true }).missing.join()).toContain("没有可拜的师傅");
  });
  it("拜师赠艺合法键", () => {
    for (const k of MASTER_CHEFS) {
      const art = apprenticeshipGiftArt(k);
      expect(CULINARY_ART_KEYS.includes(art)).toBe(true);
    }
  });
});

describe("营生梯子接线", () => {
  it("promotionFacts 装配厨中十一艺供 livelihood 晋升判定", () => {
    const vt = { 世界: { 灶艺: { arts: { 刀法: 25 } } } };
    const facts = promotionFacts(vt, { renown: 100 });
    expect(facts.arts.刀法).toBe(25);
    expect(facts.arts.内功).toBe(10); // 缺项补底子
    expect(facts.renown).toBe(100);
  });
});

describe("零年龄红线", () => {
  it("模块导出键与师傅名零年龄字样", () => {
    const re = /年纪|岁(?!月)|年少|年幼|幼年|年轻|年迈|老迈|少年|童年|中年|晚年|年长|年龄/;
    for (const k of [...CULINARY_ART_KEYS, ...CHECK_KEYS]) expect(k).not.toMatch(re);
    for (const k of MASTER_CHEFS) if (k.master) expect(k.master).not.toMatch(re);
  });
});

describe("readCulinaryArts 脏档不崩（KITCHEN-3 PR-C 顺修回归）", () => {
  it.each([
    ["数字", 5], ["字符串", "火候"], ["数组", [1, 2, 3]], ["null", null], ["布尔", true],
  ])("arts 为%s时全艺落底子不 throw", (_label, bad) => {
    const arts = readCulinaryArts({ 世界: { 灶艺: { arts: bad } } });
    for (const v of Object.values(arts)) expect(v).toBe(ART_BASELINE);
  });
  it("正常对象仍按值读", () => {
    const arts = readCulinaryArts({ 世界: { 灶艺: { arts: { 刀法: 66 } } } });
    expect(arts.刀法).toBe(66);
  });
});
