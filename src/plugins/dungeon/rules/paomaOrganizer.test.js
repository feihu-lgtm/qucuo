// PAOMA-5c 会首后台 domain 回归：8 维照 FEAST-4 校验 + 跑马 3 维校验/拒收金额字段/造价/开张偏移/安保折算；
// rollBuyers catalog 缺省 FEAST-4 行为零变，传入会期货架才认购会期展位。
import { describe, it, expect } from "vitest";
import {
  PAOMA_CONTEST_IDS, PAOMA_DIMS, PAOMA_JUDGES, PAOMA_VENDOR_CATALOG, SCHEDULE_COST_PER,
  judgeFeeOf, paomaOpeningShift, paomaOrganizerCost, paomaSecurityOf, validatePaomaOrganizerConfig,
} from "./paomaOrganizer.js";
import { SECURITY_TIERS, organizerCostOf } from "./organizerBackend.js";
import { rollBuyers } from "./rollBuyers.js";
import { FESTIVAL_CONTESTS } from "../../../domain/data/festival/festivalData.js";

const paomaConfig = (over = {}) => ({
  规格: "大宴", 预算: { 垫付: 50 }, 规矩: "康巴藏人", 席面: "全羊席", 礼乐: "锣鼓班", 宾客座次: [],
  安保: "镖局护院", 招商外售: [{ kind: "席位", price: 5 }],
  赛程: ["saima", "shejian", "wubi"], 裁判: "驯马老汉", 会期招商: [{ kind: "夜市炭烤摊", price: 20 }], ...over,
});

describe("会首 8+3 维校验", () => {
  it("赛程可选项目与八大赛事 FESTIVAL_CONTESTS 同步", () => {
    expect([...PAOMA_CONTEST_IDS].sort()).toEqual(Object.keys(FESTIVAL_CONTESTS).sort());
  });
  it("合法零错误；缺跑马三维/非法项目/重复/不足三项/非法裁判/低价会期招商逐项报出", () => {
    expect(validatePaomaOrganizerConfig(paomaConfig())).toEqual([]);
    for (const dim of PAOMA_DIMS) {
      const c = paomaConfig();
      delete c[dim];
      expect(validatePaomaOrganizerConfig(c)).toContain(`缺少维度：${dim}`);
    }
    expect(validatePaomaOrganizerConfig(paomaConfig({ 赛程: ["saima", "shejian", "飞天"] }))).toContain("赛程含非法项目");
    expect(validatePaomaOrganizerConfig(paomaConfig({ 赛程: ["saima", "saima", "wubi"] }))).toContain("赛程项目重复");
    expect(validatePaomaOrganizerConfig(paomaConfig({ 赛程: ["saima", "wubi"] }))).toContain("赛程至少开3项");
    expect(validatePaomaOrganizerConfig(paomaConfig({ 裁判: "占位裁判" }))).toContain("裁判不可聘");
    expect(validatePaomaOrganizerConfig(paomaConfig(), { judgeAvailable: () => false })).toContain("裁判不可聘");
    expect(validatePaomaOrganizerConfig(paomaConfig({ 会期招商: [{ kind: "赛事冠名", price: 1 }] }))).toContain("赛事冠名报价低于底价");
    expect(validatePaomaOrganizerConfig(paomaConfig({ 会期招商: [{ kind: "席位", price: 99 }] }))).toContain("会期招商类型非法:席位");
  });

  it("刷钱锁：玩家传拨银/聘金/彩头金额一律拒收；通用 8 维非法仍由 FEAST-4 校验报出", () => {
    expect(validatePaomaOrganizerConfig(paomaConfig({ 预算: { 垫付: 0, 主家拨银: 1e9 } })).length).toBeGreaterThan(0);
    expect(validatePaomaOrganizerConfig(paomaConfig({ 聘金: 0 }))).toContain("聘金非玩家输入——按确定性表推导");
    expect(validatePaomaOrganizerConfig(paomaConfig({ 彩头金额: 1e6 }))).toContain("彩头金额非玩家输入——按确定性表推导");
    expect(validatePaomaOrganizerConfig(paomaConfig({ 赛程: [{ id: "saima", purse: 1e6 }, "wubi", "shejian"] }))).toContain("赛程须为项目名数组");
    expect(validatePaomaOrganizerConfig(paomaConfig({ 安保: "神兵天降" }))).toContain("安保非法");
    expect(validatePaomaOrganizerConfig(null)).toEqual(["后台配置缺失"]);
  });
});

describe("造价/聘金/开张偏移/安保折算确定性", () => {
  it("硬开支 = 通用造价 + 赛程每项 15 两；聘金按表", () => {
    const c = paomaConfig();
    expect(paomaOrganizerCost(c)).toBe(organizerCostOf(c) + 3 * SCHEDULE_COST_PER);
    expect(paomaOrganizerCost(paomaConfig({ 赛程: ["saima", "shejian", "wubi", "shicai", "duige"] })))
      .toBe(organizerCostOf(c) + 5 * SCHEDULE_COST_PER);
    expect(judgeFeeOf("余味")).toBe(PAOMA_JUDGES.余味.fee);
    expect(judgeFeeOf("路人")).toBe(0);
  });

  it("开张偏移：规格排场+赛程拉人气；裁判公正度定秩序，易受贿再扣", () => {
    expect(paomaOpeningShift(paomaConfig())).toEqual({ 人气: 3 * 2 + 3 * 2, 秩序: 2 });
    expect(paomaOpeningShift(paomaConfig({ 裁判: "余味" })).秩序).toBe(6);
    expect(paomaOpeningShift(paomaConfig({ 裁判: "孙文墨" })).秩序).toBe(-2 - 3);
    expect(paomaOpeningShift(null)).toEqual({ 人气: 0, 秩序: 0 });
  });

  it("安保：缺省视同无；赛程超 4 项每项 suppress −0.05；鸿门撤空不折算", () => {
    expect(paomaSecurityOf(null)).toBe(SECURITY_TIERS.无);
    expect(paomaSecurityOf(paomaConfig())).toBe(SECURITY_TIERS.镖局护院);
    const six = ["saima", "shejian", "wubi", "shicai", "duige", "doujiu"];
    expect(paomaSecurityOf(paomaConfig({ 赛程: six })).suppress).toBe(0.4);
    expect(paomaSecurityOf(paomaConfig({ 安保: "撤空设伏", 赛程: six }))).toBe(SECURITY_TIERS.撤空设伏);
  });
});

describe("rollBuyers catalog 可选参", () => {
  const residents = Array.from({ length: 30 }, (_, i) => ({ name: `土司富户${i}`, title: "员外", faction: "鱼定土司府" }));
  const args = { eventId: "paomaFair_1", day: 3, district: "后山平台", config: {}, residents, state: { varTree: {}, flags: [] } };
  it("缺省货架下会期展位零名额不认购（FEAST-4 行为零变）；传会期货架才认购，且不超名额", () => {
    const offers = [{ kind: "夜市炭烤摊", price: 20 }];
    expect(rollBuyers({ ...args, offers }).buyers).toEqual([]);
    const r = rollBuyers({ ...args, offers, catalog: PAOMA_VENDOR_CATALOG });
    expect(r.buyers.length).toBeGreaterThan(0);
    expect(r.buyers.length).toBeLessThanOrEqual(PAOMA_VENDOR_CATALOG.夜市炭烤摊.slots);
    expect(rollBuyers({ ...args, offers, catalog: PAOMA_VENDOR_CATALOG })).toEqual(r);
  });
});
