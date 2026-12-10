// 起灶统一 · 线 6（轨道 F）单测：18 处前屋与 frontRoomOf 兜底、溪边小屋灶棚与 atCellar、借灶账与 22 处借灶门槛单。
import { describe, expect, it } from "vitest";
import { BUILDING_TYPE, BUILDINGS_BY_LOCATION } from "../../data/buildings/qucuoBuildings.js";
import { INNER_MAP, getInnerRoom } from "../map/innerMap.js";
import { getHomestead, homesteadHouseOf } from "../map/homestead.js";
import { atCellar } from "./cellarBrewing.js";
import { readBorrow } from "./qizaoLedger.js";
import {
  BORROW_RULES,
  acceptBorrowErrand,
  borrowRuleOf,
  clearBorrowPending,
  completeBorrowErrand,
  frontRoomOf,
  grantBorrow,
  markBorrowPending,
  probeBorrow,
  settleBorrow,
} from "./kitchenBorrow.js";

const ALL_KITCHENS = Object.entries(BUILDINGS_BY_LOCATION).flatMap(([district, list]) =>
  list.filter((b) => b.type === BUILDING_TYPE.KITCHEN).map((b) => ({ district, ...b })),
);
const HOMESTEAD_IDS = new Set(["kitchen_xibian", "kitchen_shanbie", "kitchen_bieyuan", "kitchen_shuwang"]);

describe("18 处建筑 frontRoom 字段与 frontRoomOf() 兜底", () => {
  it("全图共有 22 处灶台，18 处非自有灶台全部显式标注 frontRoom 且指向真实内层房间", () => {
    expect(ALL_KITCHENS).toHaveLength(22);
    const nonHome = ALL_KITCHENS.filter((k) => !HOMESTEAD_IDS.has(k.id));
    expect(nonHome).toHaveLength(18);
    for (const k of nonHome) {
      expect(typeof k.frontRoom, `${k.id} 缺少 frontRoom`).toBe("string");
      expect(k.frontRoom.length, `${k.id} frontRoom 不能为空`).toBeGreaterThan(0);
      expect(INNER_MAP[k.district]?.rooms?.[k.frontRoom], `${k.district} 不存在前屋 ${k.frontRoom}`).toBeTruthy();
      expect(frontRoomOf(k, k.district)).toBe(k.frontRoom);
      expect(frontRoomOf(k.id, k.district)).toBe(k.frontRoom);
      expect(frontRoomOf(k.id)).toBe(k.frontRoom);
    }
  });

  it("4 处自有家园灶台不硬写 frontRoom，经 frontRoomOf() 从 INNER_MAP 出口兜底返回有效房间", () => {
    const homes = ALL_KITCHENS.filter((k) => HOMESTEAD_IDS.has(k.id));
    expect(homes).toHaveLength(4);
    for (const k of homes) {
      expect(k.frontRoom).toBeUndefined();
      const front = frontRoomOf(k.id, k.district);
      expect(typeof front, `${k.id} 兜底应返回有效房名`).toBe("string");
      expect(INNER_MAP[k.district]?.rooms?.[front], `${k.district}·${front} 须存在`).toBeTruthy();
    }
    expect(frontRoomOf("kitchen_xibian", "鱼定村")).toBe("起居室");
    expect(frontRoomOf("kitchen_shanbie", "天都镇")).toBe("山间别墅");
    expect(frontRoomOf("kitchen_bieyuan", "雪山派")).toBe("弟子别院");
  });

  it("frontRoomOf 对对象优先读 frontRoom，缺省走出口兜底，未知输入安全返回 null", () => {
    expect(frontRoomOf({ id: "custom", frontRoom: "自定义前厅" })).toBe("自定义前厅");
    expect(frontRoomOf({ id: "kitchen_laosun", district: "鱼定村" })).toBe("老孙饭馆");
    expect(frontRoomOf(null)).toBeNull();
    expect(frontRoomOf("")).toBeNull();
    expect(frontRoomOf("no_such_kitchen")).toBeNull();
  });
});

describe("溪边小屋灶棚与 atCellar()", () => {
  it("鱼定村·溪边小屋新增灶棚，与灶房双向联通且受溪边小屋钥匙锁定", () => {
    const zaofang = getInnerRoom("鱼定村", "灶房");
    const zaopeng = getInnerRoom("鱼定村", "灶棚");
    expect(zaopeng).toBeTruthy();
    expect(zaofang.exits.w).toBe("灶棚");
    expect(zaopeng.exits.e).toBe("灶房");
    expect(zaopeng.buildingId).toBe("kitchen_xibian");
    expect(zaopeng.unlockCondition).toEqual({ type: "item", itemName: "溪边小屋钥匙" });
    expect(homesteadHouseOf("灶棚")).toBe("溪边小屋");
    expect(getHomestead("灶棚")?.features.map((f) => f.id)).toEqual(["cooking", "wine"]);
  });

  it("atCellar 同时认溪边小屋的灶房与灶棚，别据点同名房仍拒绝", () => {
    expect(atCellar({ room: { name: "鱼定村" }, innerRoomName: "灶房" })).toBe(true);
    expect(atCellar({ room: { name: "鱼定村" }, innerRoomName: "灶棚" })).toBe(true);
    expect(atCellar({ room: { name: "灶棚" } })).toBe(true);
    expect(atCellar({ room: { name: "天都镇" }, innerRoomName: "灶棚" })).toBe(false);
    expect(atCellar({ room: { name: "鱼定村" }, innerRoomName: "起居室" })).toBe(false);
  });
});

describe("22 处借灶门槛单完整性", () => {
  it("BORROW_RULES 与全图 22 处 BUILDING_TYPE.KITCHEN 严格一一对应", () => {
    const ruleIds = Object.keys(BORROW_RULES).sort();
    const mapIds = ALL_KITCHENS.map((k) => k.id).sort();
    expect(ruleIds).toEqual(mapIds);
    expect(ruleIds).toHaveLength(22);

    const byId = new Map(ALL_KITCHENS.map((k) => [k.id, k]));
    for (const rule of Object.values(BORROW_RULES)) {
      const b = byId.get(rule.id);
      expect(rule.district).toBe(b.district);
      expect(rule.name).toBe(b.name);
      expect(typeof rule.hint).toBe("string");
      expect(rule.hint.length).toBeGreaterThan(0);
      if (rule.kind === "own") expect(rule.keyItem).toBeTruthy();
      if (rule.kind === "fee") expect(rule.fee).toBeGreaterThan(0);
      if (rule.kind === "faction") expect(rule.faction?.name).toBeTruthy();
    }
    expect(borrowRuleOf("unknown_id")).toBeNull();
  });
});

describe("借灶账（世界.借灶 borrowed/pending）与门槛结算", () => {
  it("自有灶：持屋钥放行，无钥拒绝", () => {
    expect(probeBorrow({ inv: [] }, "kitchen_xibian")).toMatchObject({ ok: false, status: "locked" });
    expect(probeBorrow({ inv: [{ name: "溪边小屋钥匙" }] }, "kitchen_xibian")).toMatchObject({ ok: true, status: "own", via: "own", cost: 0 });
  });

  it("野灶/公共灶：直接放行、零费用、不写借灶账", () => {
    const r = settleBorrow({ time: 48, varTree: { 世界: {} } }, "kitchen_yuquan");
    expect(r).toMatchObject({ ok: true, already: true, via: "free", cost: 0 });
    expect(readBorrow(r.varTree)).toEqual({ borrowed: {}, pending: {} });
  });

  it("炭火费灶（老孙饭馆）：钱够扣钱落 borrowed；好感达标免钱落 borrowed；钱与好感皆不够零变更", () => {
    const poor = { time: 72, char: { money: 5 }, varTree: { 世界: { 驻灶: { atStove: false } } } };
    expect(settleBorrow(poor, "kitchen_laosun")).toMatchObject({ ok: false, status: "blocked" });

    const rich = { time: 72, char: { money: 30 }, varTree: { 世界: { 驻灶: { atStove: false } } } };
    const paid = settleBorrow(rich, "kitchen_laosun");
    expect(paid).toMatchObject({ ok: true, already: false, via: "fee", cost: 10 });
    expect(paid.char.money).toBe(20);
    expect(readBorrow(paid.varTree).borrowed.kitchen_laosun).toEqual({ day: 3, via: "fee" });
    // 不污染 世界 下其他轨道字段
    expect(paid.varTree.世界.驻灶).toEqual({ atStove: false });

    // 已借到后再次结算不重复扣钱
    const again = settleBorrow({ ...rich, char: paid.char, varTree: paid.varTree }, "kitchen_laosun");
    expect(again).toMatchObject({ ok: true, already: true, via: "borrowed", cost: 0 });
    expect(again.char.money).toBe(20);

    // 好感达标免炭火费
    const friend = { time: 96, char: { money: 0 }, varTree: { 世界: {}, 角色: { 老孙: { 好感度: 10 } } } };
    const freeRes = settleBorrow(friend, "kitchen_laosun");
    expect(freeRes).toMatchObject({ ok: true, via: "favor", cost: 0 });
    expect(freeRes.char.money).toBe(0);
    expect(readBorrow(freeRes.varTree).borrowed.kitchen_laosun).toEqual({ day: 4, via: "favor" });
  });

  it("门派/交情灶与门槛差事流转：blocked → acceptBorrowErrand(pending) → completeBorrowErrand(borrowed)", () => {
    const base = { time: 120, char: { money: 500 }, varTree: { 世界: {} } };
    expect(probeBorrow(base, "kitchen_zuixian")).toMatchObject({ ok: false, status: "blocked", canAcceptErrand: true });

    // 未接差事不能直接办成
    expect(completeBorrowErrand(base, "kitchen_zuixian").ok).toBe(false);

    // 接下门槛差事写 pending
    const acc = acceptBorrowErrand(base, "kitchen_zuixian");
    expect(acc.ok).toBe(true);
    expect(acc.errand.id).toBe("borrow_zuixian");
    expect(readBorrow(acc.varTree).pending.kitchen_zuixian).toEqual({ day: 5, task: "borrow_zuixian" });

    // 已接状态下 probe 显示 pending 且不能重复接
    const sPending = { ...base, varTree: acc.varTree };
    expect(probeBorrow(sPending, "kitchen_zuixian")).toMatchObject({ ok: false, status: "pending", pending: true, canAcceptErrand: false });
    expect(acceptBorrowErrand(sPending, "kitchen_zuixian").ok).toBe(false);

    // 办成差事转正 borrowed 且清掉 pending
    const done = completeBorrowErrand(sPending, "kitchen_zuixian");
    expect(done.ok).toBe(true);
    expect(readBorrow(done.varTree)).toEqual({
      borrowed: { kitchen_zuixian: { day: 5, via: "errand" } },
      pending: {},
    });
  });

  it("势力声誉达标可直接借门派灶；底层写函数不修改入参且支持清 pending", () => {
    const repState = { time: 24, varTree: { 世界: { 势力声誉: { 唐门: 20 } } } };
    const res = settleBorrow(repState, "kitchen_shidu");
    expect(res).toMatchObject({ ok: true, via: "faction", cost: 0 });
    expect(readBorrow(res.varTree).borrowed.kitchen_shidu).toEqual({ day: 1, via: "faction" });

    const orig = { 世界: {} };
    const p1 = markBorrowPending(orig, "kitchen_mengji", { day: 2 });
    expect(orig.世界.借灶).toBeUndefined();
    expect(readBorrow(p1).pending.kitchen_mengji).toEqual({ day: 2, task: "borrow_mengji" });

    const p2 = clearBorrowPending(p1, "kitchen_mengji");
    expect(readBorrow(p2).pending).toEqual({});

    const g1 = grantBorrow(p1, "kitchen_mengji", { day: 3, via: "favor" });
    expect(readBorrow(g1)).toEqual({ borrowed: { kitchen_mengji: { day: 3, via: "favor" } }, pending: {} });
    // 已借到的灶调用 markBorrowPending 为空操作
    expect(readBorrow(markBorrowPending(g1, "kitchen_mengji", { day: 4 })).pending).toEqual({});
  });
});
