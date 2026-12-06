// KITCHEN-3 厨侠谱行为回归：名录核验/活性据点真实/余味 tier 只升不降/定星判定边界
import { describe, it, expect } from "vitest";
import { readdirSync } from "node:fs";
import { join, normalize } from "node:path";
import {
  CHEF_ROSTER, CHEF_BY_NAME, chefCookwareOf, pinTierForScores, readYuweiStars, awardYuweiStars, PIN_TIERS,
} from "./chefRoster.js";

describe("十八厨侠谱名录核验（硬要求：全落真实据点与名录物件）", () => {
  it("恰 18 人、名号两两不同、key 稳定", () => {
    expect(CHEF_ROSTER).toHaveLength(18);
    expect(new Set(CHEF_ROSTER.map((c) => c.name)).size).toBe(18);
    expect(new Set(CHEF_ROSTER.map((c) => c.key)).size).toBe(18);
  });
  it("本命锅全命中 COOKWARE 名录（余味湘妃木筷为奇门兵刃如实置 null）", () => {
    for (const chef of CHEF_ROSTER) {
      if (chef.name === "余味") {
        expect(chef.cookware).toBeNull();
        continue;
      }
      const pot = chefCookwareOf(chef);
      expect(pot, `${chef.name} 本命锅「${chef.cookware}」不在名录`).toBeTruthy();
    }
    // 古玄衣副鼎也在名录
    expect(chefCookwareOf({ cookware: "琼隆古墟金银错鼎" })).toBeTruthy();
  });
  it("活性据点全部真实存在于 src/content/district/", () => {
    const dir = normalize(join(import.meta.dirname, "../../../content/district"));
    const districts = new Set(readdirSync(dir).filter((f) => f.endsWith(".js")).map((f) => f.replace(".js", "")));
    for (const chef of CHEF_ROSTER) {
      for (const d of chef.districts) {
        expect(districts.has(d), `${chef.name} 据点「${d}」不存在`).toBe(true);
      }
    }
  });
  it("六维/十二路/味型/技法用词命中既有体系键", async () => {
    const { DIM_KEYS, ART_KEYS } = await import("../combat/martialDims.js");
    const { FLAVORS } = await import("../economy/cooking.js");
    const flavorNames = new Set(FLAVORS.map((f) => f.name));
    for (const chef of CHEF_ROSTER) {
      for (const d of chef.dims) expect(DIM_KEYS, `${chef.name} 六维 ${d}`).toContain(d);
      for (const a of chef.arts) expect(ART_KEYS, `${chef.name} 十二路 ${a}`).toContain(a);
      for (const f of chef.flavors) {
        if (f !== "百味归真") expect(flavorNames.has(f), `${chef.name} 味型 ${f}`).toBe(true);
      }
    }
  });
});

describe("余味鱼尾银簪定星（tier 只升不降红线）", () => {
  it("评鉴均值定档：75/85/95 拿一至三支（颗数不限，均值判档）", () => {
    expect(pinTierForScores([96, 96, 96, 96])).toBe(3);
    expect(pinTierForScores([85, 85, 85, 85])).toBe(2);
    expect(pinTierForScores([75, 75, 75, 75])).toBe(1);
    expect(pinTierForScores([74, 99, 99, 99])).toBe(2); // 均值 92.75 → 2 支
    expect(pinTierForScores([70, 70, 70, 70])).toBe(0);
    expect(pinTierForScores([95, 95, 95])).toBe(3); // 三段评鉴口径：三颗均值 95 → 3 支（调度复核修，不再限定四颗）
    expect(pinTierForScores([95, 95, 95, NaN])).toBe(0); // 脏分拒判
    expect(pinTierForScores(null)).toBe(0);
    // 分档表边界逐档锁
    expect(PIN_TIERS.map((t) => t.score)).toEqual([95, 85, 75]);
  });
  it("awardYuweiStars tier 只升不降，降档输入原档保留", () => {
    let vt = { 世界: { 灶艺: {} } };
    // 第一次 2 支
    let stars = awardYuweiStars(vt, { tier: 2, avg: 87, day: 3 });
    expect(stars.tier).toBe(2);
    vt = { 世界: { 灶艺: { 余味星: stars } } };
    // 第二次只拿 1 支——档不降
    stars = awardYuweiStars(vt, { tier: 1, avg: 76, day: 4 });
    expect(stars.tier).toBe(2);
    // 第三次 3 支——升档
    stars = awardYuweiStars(vt, { tier: 3, avg: 96, day: 5 });
    expect(stars.tier).toBe(3);
    // pinned 事实留痕（FIFO 20）
    expect(stars.pinned.length).toBeGreaterThan(0);
    expect(readYuweiStars({ 世界: { 灶艺: { 余味星: stars } } }).tier).toBe(3);
  });
  it("旧档无余味星字段不炸，读零档", () => {
    expect(readYuweiStars({}).tier).toBe(0);
    expect(readYuweiStars(null).pinned).toEqual([]);
    expect(readYuweiStars({ 世界: { 灶艺: { 余味星: { tier: 99 } } } }).tier).toBe(3); // 钳上限
  });
  it("谱系内余味挂首席评委事实、不预制正文", () => {
    expect(CHEF_BY_NAME.余味.role).toContain("评委");
    expect(JSON.stringify(CHEF_ROSTER)).not.toMatch(/说道|笑道|叹道/); // 零预制叙事口吻
  });
});
