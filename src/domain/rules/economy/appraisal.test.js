// K5：七维正态鉴定。确定性、参数口径、真眼抬档、盲盒、出货都按名录。
import { describe, expect, it } from "vitest";
import { QUALITY, appraisalParams, appraiseItem, appraiseTier, hasTrueEye, pawnBlindBoxes } from "./appraisal.js";
import { CATALOG_INDEX } from "../../data/items/catalog.js";

const box = (id, hiddenTier = 2.0, poolKind = "antique_gear") => ({ id, name: "蒙尘旧兵", unidentified: true, appraisalSpec: { hiddenTier, poolKind } });
const NEWBIE = { 气运: 5, 悟性: 5, 智谋: 5 };
const EXPERT = { 气运: 9, 悟性: 8, 智谋: 7 };

describe("鉴定参数", () => {
  it("设计稿速查表三种状态的均值与标准差", () => {
    expect(appraisalParams(NEWBIE)).toMatchObject({ shift: 0, sigma: 1.15 });
    const e = appraisalParams(EXPERT);
    expect(2 + e.shift).toBeCloseTo(2.58, 2);
    expect(e.sigma).toBeCloseTo(1.0, 2);
    const t = appraisalParams(EXPERT, { trueEye: true });
    expect(2 + t.shift).toBeCloseTo(3.43, 2);
    expect(t.sigma).toBeCloseTo(0.85, 2);
  });
});

describe("鉴定结果", () => {
  it("同一件东西同一状态下结果恒定", () => {
    const item = box("unid_x_1");
    expect(appraiseTier(item, EXPERT)).toBe(appraiseTier(item, EXPERT));
    expect(appraiseItem(item, EXPERT)).toEqual(appraiseItem(item, EXPERT));
  });

  it("两百件盲盒的品阶分布与速查表同向：真眼在队时橙红明显多、白绿明显少", () => {
    const tally = (special, trueEye) => {
      const c = [0, 0, 0, 0, 0, 0];
      for (let i = 0; i < 200; i++) c[appraiseTier(box(`unid_s_${i}`), special, { trueEye })]++;
      return { low: (c[0] + c[1]) / 200, high: (c[4] + c[5]) / 200 };
    };
    const n = tally(NEWBIE, false);
    const t = tally(EXPERT, true);
    expect(n.low).toBeGreaterThan(0.2);
    expect(t.high).toBeGreaterThan(n.high + 0.2);
    expect(t.low).toBeLessThan(0.08);
  });

  it("鉴出来的是名录里的具名货，品阶与鉴出的一致", () => {
    for (let i = 0; i < 30; i++) {
      const got = appraiseItem(box(`unid_r_${i}`, 2.5, i % 2 ? "jade_accessory" : "antique_gear"), EXPERT);
      expect(CATALOG_INDEX[got.item.name]).toBeTruthy();
      expect(QUALITY.indexOf(got.item.quality)).toBeLessThanOrEqual(got.tier);
      expect(got.item.unidentified).toBeUndefined();
    }
  });

  it("没鉴定标记的东西不鉴", () => {
    expect(appraiseItem({ id: "a", name: "刀" }, EXPERT)).toBeNull();
  });
});

describe("真眼与盲盒", () => {
  it("真眼走同伴特质表：表里还没登记 cp_duoduo_true_eye 时谁带着都不算（X7 登记后自动生效）", () => {
    const comp = { companionState: { d: { unlocked: true, active: true, label: "元朵朵", data: { perkIds: { eye: "cp_duoduo_true_eye" } } } } };
    expect(hasTrueEye(comp)).toBe(false);
    expect(hasTrueEye({})).toBe(false);
  });

  it("盲盒出货不出任务要件、信物与钥匙（转经铜钥顶不了白塔门锁）", () => {
    for (let i = 0; i < 300; i++) {
      const got = appraiseItem(box(`unid_q_${i}`, 2 + (i % 4), ["antique_gear", "jade_accessory", "curio_misc"][i % 3]), EXPERT);
      const tags = CATALOG_INDEX[got.item.name].tags || [];
      expect(tags.filter((t) => ["任务", "信物", "钥匙", "镇店"].includes(t)), got.item.name).toEqual([]);
      expect(got.item.name).not.toBe("转经铜钥");
    }
  });

  it("每城每日 2~4 件，同日重算一致，换日换一批；银根紧时盲价跟着涨", () => {
    const a = pawnBlindBoxes("锦官城", 10);
    expect(a.length).toBeGreaterThanOrEqual(2);
    expect(a.length).toBeLessThanOrEqual(4);
    expect(pawnBlindBoxes("锦官城", 10)).toEqual(a);
    expect(pawnBlindBoxes("锦官城", 11).map((b) => b.id)).not.toEqual(a.map((b) => b.id));
    expect(pawnBlindBoxes("锦官城", 10, { priceMul: 1.5 })[0].buyPrice).toBeGreaterThan(a[0].buyPrice);
    for (const b of a) expect(b.unidentified).toBe(true);
  });
});

describe("复审（PR 1003）", () => {
  it("鉴定力钳在 0~10：装备把气运抬到 17 也只算到 10", () => {
    expect(appraisalParams({ 气运: 17, 悟性: 10, 智谋: 0 }).S).toBe(10);
    expect(appraisalParams({ 气运: 17, 悟性: 10, 智谋: 0 }).shift).toBeCloseTo(0.9, 5);
    expect(appraisalParams({ 气运: -3, 悟性: 0, 智谋: 0 }).S).toBe(0);
  });

  it("盲盒不出证据证物、凭证印信、地契地图一类（伪造地契样本顶不了老土司密门）", () => {
    for (let i = 0; i < 400; i++) {
      const got = appraiseItem(box(`unid_e_${i}`, 2 + (i % 4), ["antique_gear", "jade_accessory", "curio_misc"][i % 3]), { 气运: 5 + (i % 6), 悟性: 5, 智谋: 5 });
      expect(got.item.name).not.toBe("伪造地契样本");
      const tags = CATALOG_INDEX[got.item.name].tags || [];
      expect(tags.filter((t) => ["证据", "证物", "凭证", "印信", "地契", "令牌"].includes(t)), got.item.name).toEqual([]);
    }
  });
});

