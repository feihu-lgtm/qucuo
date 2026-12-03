// WO-26B/C/D/E/F 接线行为测试：结算以当下局势重算、显示与实付同源；无局势时与改前一致。
import { describe, expect, it } from "vitest";
import { travelByCarriage, getPriceForDest } from "./transport.js";
import { ESCORT_QUESTS } from "../../domain/data/quests/escortQuests.js";
import { acceptEscort, acceptDynamicBounty, claimDynamicBounty } from "../quest/logic.js";
import { pray, orderService } from "./venue.js";
import { buySkill } from "./skills.js";
import { joinSect } from "../sect/logic.js";
import { doClinicService } from "./factionClinic.js";

const DAY9 = 24 * 10 + 9;
const sit = (id) => [{ id, sinceDay: 9, expireDay: 12 }];
const vt = (situations, district = "打箭炉", extraWorld = {}) => ({
  世界: { 据点局势: { [district]: situations }, ...extraWorld },
});
const base = (varTree, extra = {}) => ({
  time: DAY9,
  varTree,
  room: { name: "打箭炉", npcs: [] },
  innerRoomName: null,
  char: { money: 1000, hp: [50, 100], special: { 智谋: 5, 魅力: 5, 气运: 5 } },
  dao: { karma: 100 },
  skills: [],
  inv: [],
  flags: [],
  questProgress: {},
  mapData: { 天都镇: {}, 鱼定村: {} },
  ...extra,
});

describe("WO-26B 车马结算重算", () => {
  it("无局势：按底价成交，与改前一致（回归）", () => {
    const st = base(vt([]), { mapData: { 天都镇: {} }, flags: [] });
    const r = travelByCarriage(st, "天都镇", getPriceForDest("天都镇"));
    expect(r.changes.char.money).toBe(1000 - getPriceForDest("天都镇"));
  });
  it("出发地封锁：停运拒发、分文不扣", () => {
    const st = base(vt(sit("sit_road_blockade")), { mapData: { 天都镇: {} } });
    const r = travelByCarriage(st, "天都镇", 5);
    expect(r.changes).toBeUndefined();
    expect(r.logs[0].text).toContain("停运");
  });
  it("目的地封锁同样停运", () => {
    const st = base({ 世界: { 据点局势: { 天都镇: sit("sit_road_blockade") } } }, { mapData: { 天都镇: {} } });
    expect(travelByCarriage(st, "天都镇", 5).changes).toBeUndefined();
  });
  it("茶马云集：UI 传旧价也按当下倍率重算扣款", () => {
    const st = base(vt(sit("sit_tea_horse_fair")), { mapData: { 天都镇: {} } });
    const r = travelByCarriage(st, "天都镇", 5); // UI 旧价 5 两，云集价应 5*0.85=4.25→4
    expect(r.changes.char.money).toBe(1000 - 4);
  });
  it("镖局：封锁期不接新镖", () => {
    const q = ESCORT_QUESTS.find((x) => x.fromLocations?.length);
    const from = q.fromLocations[0];
    const stLocal = base({ 世界: { 据点局势: { [from]: sit("sit_road_blockade") } } }, { room: { name: from, npcs: [] } });
    const r = acceptEscort(stLocal, q);
    expect(r.changes).toBeUndefined();
    expect(r.logs?.[0]?.text || "").toContain("暂停接新镖");
  });
  it("镖局：无封锁照接（回归）", () => {
    const q = ESCORT_QUESTS.find((x) => x.fromLocations?.length);
    const from = q.fromLocations[0];
    const stLocal = base(vt([]), { room: { name: from, npcs: [] } });
    expect(acceptEscort(stLocal, q).changes).toBeTruthy();
  });
});

describe("WO-26C 动态悬赏接领", () => {
  const raiderBook = { sq_heifeng_raiders: { node: "大草甸" } };
  const vtRaiders = { 世界: { 据点局势: {}, 编队册: raiderBook } };
  it("有马匪编队：可接、接了记 questProgress", () => {
    const st = base(vtRaiders, { room: { name: "大草甸", npcs: [] } });
    const r = acceptDynamicBounty(st, { id: "dynb_sq_heifeng_raiders" });
    expect(r.changes.questProgress["dynb_sq_heifeng_raiders"].active).toBe(true);
  });
  it("编队被剿（册上除名）后：领赏得钱得功德、张力按规则缓和", () => {
    const acceptState = base(vtRaiders, {
      room: { name: "大草甸", npcs: [] },
      questProgress: { dynb_sq_heifeng_raiders: { active: true, count: 0, snapshot: { title: "缉拿黑风寨游骑", reward: 60, karmaBonus: 4, squadId: "sq_heifeng_raiders", faction: "黑风寨" } } },
    });
    // 编队册已空（被剿）——领赏时透镜与册都重算
    const emptyBook = { 世界: { 据点局势: {}, 编队册: {}, tension: { "大草甸|黑风寨": 10 } } };
    const st = { ...acceptState, varTree: emptyBook };
    const r = claimDynamicBounty(st, { id: "dynb_sq_heifeng_raiders", title: "缉拿黑风寨游骑", faction: "黑风寨" });
    expect(r.changes.char.money).toBe(1000 + 60);
    expect(r.changes.dao.karma).toBe(100 + 4);
    const next = r.changes.varTree(emptyBook);
    expect(next.世界.tension["大草甸|黑风寨"]).toBe(4); // 10-6：匪患既除，张力缓和
  });
  it("编队未被剿：不可领", () => {
    const st = base(vtRaiders, {
      room: { name: "大草甸", npcs: [] },
      questProgress: { dynb_sq_heifeng_raiders: { active: true, count: 0, snapshot: { title: "缉拿黑风寨游骑", reward: 60, karmaBonus: 4, squadId: "sq_heifeng_raiders", faction: "黑风寨" } } },
    });
    expect(claimDynamicBounty(st, { id: "dynb_sq_heifeng_raiders" }).changes).toBeUndefined();
  });
});

describe("WO-26D 祈福与布施加成", () => {
  const dims = ["根骨", "悟性", "体魄", "魅力", "智谋", "身法", "气运"];
  const gainOf = (before, after) => Math.max(...dims.map((d) => (after.special[d] ?? 0) - (before.special?.[d] ?? 0)));
  it("无局势：拜佛 +1（回归）", () => {
    const st = base(vt([]));
    const r = pray(st, 10);
    expect(gainOf(st.char, r.changes.char)).toBe(1);
  });
  it("香客盈门：拜佛 +2", () => {
    const st = base({ 世界: { 据点局势: { 打箭炉: sit("sit_pilgrim_flow") } } });
    const r = pray(st, 10);
    expect(gainOf(st.char, r.changes.char)).toBe(2);
    expect(r.settle).toContain("提升了2点");
  });
  it("香客盈门：捐香油布施收益上浮", () => {
    // temple_lama 捐 20 两 +3 声誉——香客盈门 ×1.5 → +5（4.5 取整）
    const st = base({ 世界: { 据点局势: { 打箭炉: sit("sit_pilgrim_flow") }, 势力声誉: {} } }, { char: { money: 1000, hp: [50, 100], special: {} } });
    const r = doClinicService(st, "temple_lama");
    expect(r.changes).toBeTruthy();
    const applied = r.changes.varTree(st.varTree);
    expect(applied.世界.势力声誉.喇嘛庙).toBe(5);
  });
  it("无局势：布施 +3 不变（回归）", () => {
    const st = base(vt([]), { char: { money: 1000, hp: [50, 100], special: {} } });
    const r = doClinicService(st, "temple_lama");
    expect(r.changes.varTree(st.varTree).世界.势力声誉.喇嘛庙).toBe(3);
  });
});

describe("WO-26E 学费与山门", () => {
  const item = { id: "skill_test_x", name: "测试拳", price: 100, quality: "蓝", type: "招式" };
  it("无局势：学费原价（回归）", () => {
    const r = buySkill(base(vt([])), item);
    expect(r.changes.char.money).toBe(900);
  });
  it("江湖戒严：学费上浮两成，结算重算", () => {
    const r = buySkill(base(vt(sit("sit_jianghu_alert"))), item);
    expect(r.changes.char.money).toBe(1000 - 120);
  });
  it("张力过线：山门暂拒入门", () => {
    // 玩家已是青城派弟子，青城与峨眉张力 40——拜峨眉被转冷拒收
    const state = {
      char: { money: 3000, gender: "女", special: { 智谋: 5 } },
      room: { name: "锦官城" }, innerRoomName: "听竹轩",
      inv: [], skills: [], flags: ["青城派弟子"], questProgress: {},
      varTree: { 世界: { 势力声誉: { 峨眉派: 40 }, tension: { "峨眉派|青城派": 40 }, 据点局势: {} } },
      time: 1,
    };
    const r = joinSect(state);
    expect(r.changes).toBeUndefined();
    expect(r.logs[0].text).toContain("不便收徒");
  });
  it("无张力：rep 够格仍可入门（回归）", () => {
    const state = {
      char: { money: 3000, gender: "女", special: { 智谋: 5 } },
      room: { name: "锦官城" }, innerRoomName: "听竹轩",
      inv: [], skills: [], flags: [], questProgress: {},
      varTree: { 世界: { 势力声誉: { 峨眉派: 40 }, 据点局势: {} } },
      time: 1,
    };
    const r = joinSect(state);
    expect(r.changes).toBeTruthy();
  });
});

describe("WO-26F 菜价与看戏传风声", () => {
  const dish = { name: "松茸炖鸡", price: 22, buff: "根骨", val: 2, duration: 50 };
  it("无局势：菜价原价（回归）", () => {
    const r = orderService(base(vt([])), dish, 0, { restaurant: true });
    expect(r.changes.char.money).toBe(1000 - 22);
  });
  it("粮米平价：菜价下调一成，UI 旧价不信", () => {
    const r = orderService(base(vt(sit("sit_grain_cheap"))), dish, 0, { restaurant: true });
    expect(r.changes.char.money).toBe(1000 - 20);
    expect(r.settle).toContain("花费20两");
  });
  it("非酒楼：粮米平价不动价", () => {
    const r = orderService(base(vt(sit("sit_grain_cheap"))), dish, 0, { restaurant: false });
    expect(r.changes.char.money).toBe(1000 - 22);
  });
  it("看戏：戏目所本事件扩散到本据点", () => {
    const ev = { id: "ev_opera1", kind: "编队冲突", text: "黑风寨游骑劫了商队", turn: 1, knownDistricts: ["大草甸"] };
    const st = base({ 世界: { 据点局势: {}, 事件录: [ev] } });
    const r = orderService(st, { name: "看折子戏", price: 10, buff: "魅力", val: 1, duration: 60 }, 0, { opera: true });
    const next = r.changes.varTree(st.varTree);
    expect(next.世界.事件录[0].knownDistricts).toContain("打箭炉");
  });
  it("戏楼买茶水酒食：不算看戏不传风声（Review 0004 回归）", () => {
    const ev = { id: "ev_tea1", kind: "编队冲突", text: "黑风寨游骑劫了商队", turn: 1, knownDistricts: ["大草甸"] };
    const st = base({ 世界: { 据点局势: {}, 事件录: [ev] } });
    const r = orderService(st, { name: "青城老酒", price: 6, buff: "体魄", val: 1, duration: 30 }, 0, { opera: true });
    expect(r.changes.varTree).toBeUndefined();
    expect((st.varTree.世界.事件录[0].knownDistricts)).toEqual(["大草甸"]);
  });
  it("不看戏：事件不扩散（回归）", () => {
    const ev = { id: "ev_opera2", kind: "编队冲突", text: "x", turn: 1, knownDistricts: ["大草甸"] };
    const st = base({ 世界: { 据点局势: {}, 事件录: [ev] } });
    const r = orderService(st, dish, 0, {});
    expect(r.changes.varTree).toBeUndefined();
  });
});
