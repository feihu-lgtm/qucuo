// 起灶统一 W3-4（QZ-7.4）野炊回归锁：起灶门槛（没有能野炊的锅不出起灶）、可野炊锅具校验、
// 与客栈挂牌不冲突、篝火做菜进统一菜库与野炊加分、闻香来客至多一位、篝火分食、收灶剩菜打包与事件。
import { describe, expect, it } from "vitest";
import {
  CAMP_ART_BONUS, CAMP_ART_ID, CAMP_GUEST_CAP, CAMP_LIGHT_TICKS, CAMP_SCENE_KIND, CAMP_SERVE_DESTINATION,
  CAMP_VENUE_PREFIX, CAMP_VETERAN_BONUS, CAMP_VETERAN_FLAG,
  campAway, campBlocksService, campCookBonus, campCookDish, campCookwareOf, campSceneOf, campSiteOf, campStoveEntry,
  extinguishCampStove, isCampCookware, lightCampStove, seatCampGuest, tickCampSite,
} from "./campCooking.js";
import { CAMP_REFUSE } from "./campCookingCopy.js";
import { DISH_STORE_CAP, KITCHEN_EVENTS, SERVICE, isServeDestination, readStove } from "./qizaoLedger.js";
import { COOKWARE } from "../economy/cooking.js";

const TONGHU = COOKWARE.find((c) => c.id === "tonghu");
const SHIBAN = COOKWARE.find((c) => c.id === "shiban");
const HOME_POT = COOKWARE.find((c) => c.default);
const TAOGUAN = COOKWARE.find((c) => c.id === "taoguan");

const mkState = (patch = {}) => ({
  time: 24 * 3 + 18,
  room: { name: "大草甸" },
  innerRoomName: null,
  flags: [],
  inv: [{ name: "铜吊壶" }, { name: "雅江嫩豆腐" }, { name: "雅江嫩豆腐" }, { name: "大葱" }],
  char: { name: "阿青", money: 10, hp: [60, 100], special: { 体魄: 5, 身法: 5, 根骨: 5, 悟性: 5 } },
  varTree: { 世界: { 灶艺: {} }, 角色: {} },
  ...patch,
});

// 把 applyResult 形状折叠到 state（测试侧同语义）
function settle(state, res) {
  const next = { ...state };
  const c = res.changes || {};
  if (c.varTree) next.varTree = typeof c.varTree === "function" ? c.varTree(next.varTree) : c.varTree;
  if (c.inv) next.inv = typeof c.inv === "function" ? c.inv(next.inv) : c.inv;
  if (c.char) next.char = c.char;
  if (c.time !== undefined) next.time = c.time;
  return next;
}
const lit = (patch) => {
  const s = mkState(patch);
  return settle(s, lightCampStove(s));
};

describe("可野炊锅具校验", () => {
  it("只认锅具谱 camp 为真的便携锅，灶房自带的旧铁锅和不能野炊的锅都不算", () => {
    expect(isCampCookware(TONGHU)).toBe(true);
    expect(isCampCookware(HOME_POT)).toBe(false);
    expect(isCampCookware(TAOGUAN)).toBe(false);
    expect(isCampCookware(null)).toBe(false);
  });
  it("背包里的能野炊锅按锅具谱顺序列出，同名只算一口", () => {
    const pots = campCookwareOf([{ name: "铜吊壶" }, "玉泉寨石板", { name: "铜吊壶" }, { name: "熊山陶炖罐" }]);
    expect(pots.map((c) => c.id)).toEqual(["shiban", "tonghu"]);
    expect(campCookwareOf(undefined)).toEqual([]);
  });
});

describe("起灶门槛", () => {
  it("没有 camp 锅具不出起灶", () => {
    expect(campStoveEntry(mkState({ inv: [{ name: "熊山陶炖罐" }] }))).toBeNull();
    expect(lightCampStove(mkState({ inv: [] })).refuse).toBe(CAMP_REFUSE.noPot);
  });
  it("野外才生得起野火：城镇村寨不出按钮，内层野外房间、草甸与山道可以", () => {
    expect(campSiteOf(mkState()).ok).toBe(true);
    expect(campSiteOf(mkState({ room: { name: "天都镇" } })).ok).toBe(false);
    expect(campSiteOf(mkState({ room: { name: "玉泉寨" } })).ok).toBe(false);
    expect(campSiteOf(mkState({ room: { name: "鱼定村" }, innerRoomName: "后山竹林" })).ok).toBe(true);
    expect(campStoveEntry(mkState({ room: { name: "锦官城" } }))).toBeNull();
    expect(lightCampStove(mkState({ room: { name: "锦官城" } })).refuse).toBe(CAMP_REFUSE.notWild);
  });
  it("副本里不生火", () => {
    const s = mkState({ dungeonShell: { id: "dg1" } });
    expect(campSiteOf(s).reason).toBe(CAMP_REFUSE.inDungeon);
    expect(campStoveEntry(s)).toBeNull();
  });
  it("入口列出能用的锅与地点；已在别处灶前或铺子挂着牌，按钮灰着并给原因", () => {
    const entry = campStoveEntry(mkState());
    expect(entry).toMatchObject({ label: "起灶", enabled: true, reason: null, place: "大草甸" });
    expect(entry.cookware.map((c) => c.id)).toEqual(["tonghu"]);
    const busy = campStoveEntry(mkState({ varTree: { 世界: { 驻灶: { atStove: true, service: "closed" } } } }));
    expect(busy).toMatchObject({ enabled: false, reason: CAMP_REFUSE.atStove });
    const open = campStoveEntry(mkState({ varTree: { 世界: { 驻灶: { atStove: false, service: "open", queue: ["卓玛"] } } } }));
    expect(open).toMatchObject({ enabled: false, reason: CAMP_REFUSE.serviceOpen });
    // 旧档 active 为真读作在营：同样不许野炊起灶
    expect(lightCampStove(mkState({ varTree: { 世界: { 驻灶: { active: true } } } })).refuse).toBe(CAMP_REFUSE.atStove);
  });
  it("挂着牌的铺子拒绝野炊起灶且零状态", () => {
    const res = lightCampStove(mkState({ varTree: { 世界: { 驻灶: { atStove: false, service: "closing", queue: ["卓玛"] } } } }));
    expect(res).toEqual({ refuse: CAMP_REFUSE.serviceOpen });
  });
});

describe("野炊起灶", () => {
  it("人站到灶前、记下场合与锅、不挂牌，拾柴生火耗半个时辰", () => {
    const s0 = mkState();
    const res = lightCampStove(s0);
    expect(res.events).toEqual([]);
    expect(res.logs[0].text).toContain("铜吊壶");
    const s1 = settle(s0, res);
    const stove = readStove(s1.varTree);
    expect(stove).toMatchObject({ atStove: true, service: SERVICE.CLOSED, venueId: `${CAMP_VENUE_PREFIX}大草甸` });
    expect(stove.scene).toMatchObject({ kind: CAMP_SCENE_KIND, district: "大草甸", innerRoom: null, cookwareId: "tonghu", litAt: s0.time });
    expect(s1.time).toBe(s0.time + CAMP_LIGHT_TICKS);
    expect(campSceneOf(s1.varTree)).toMatchObject({ kind: CAMP_SCENE_KIND, cookwareId: "tonghu" });
    expect(campStoveEntry(s1)).toBeNull(); // 已在野炊，入口换成熄火
    expect(campBlocksService(s1)).toBe(CAMP_REFUSE.noService);
    expect(campBlocksService(s0)).toBeNull();
  });
  it("指定锅：须是背包里的能野炊锅", () => {
    const both = mkState({ inv: [{ name: "铜吊壶" }, { name: "玉泉寨石板" }, { name: "熊山陶炖罐" }] });
    expect(lightCampStove(both, { cookwareId: "shiban" }).scene.cookwareId).toBe("shiban");
    expect(lightCampStove(both, { cookwareId: "taoguan" }).refuse).toContain("熊山陶炖罐");
    expect(lightCampStove(both, { cookwareId: "kaojia" }).refuse).toContain("跑马会炭烤架");
    expect(lightCampStove(both, { cookwareId: "不存在的锅" }).refuse).toContain("不存在的锅");
  });
  it("已在灶前再起灶零状态拒绝", () => {
    expect(lightCampStove(lit()).refuse).toBe(CAMP_REFUSE.atStove);
  });
});

describe("篝火做菜", () => {
  it("没在野炊不许用篝火做菜；人离了火也不许", () => {
    expect(campCookDish(mkState(), { materials: ["雅江嫩豆腐"], techniqueId: "炖" }).refuse).toBe(CAMP_REFUSE.notCamping);
    const moved = { ...lit(), room: { name: "后山平台" } };
    expect(campAway(moved)).toBe(true);
    expect(campCookDish(moved, { materials: ["雅江嫩豆腐"], techniqueId: "炖" }).refuse).toBe(CAMP_REFUSE.away);
  });
  it("复用 cookDish 进统一菜库：扣料、不记据点流水、锅默认是架上的那口", () => {
    const s1 = lit();
    const res = campCookDish(s1, { materials: ["雅江嫩豆腐"], techniqueId: "炖" });
    expect(res.refuse).toBeUndefined();
    expect(res.dish.cookwareId).toBe("tonghu");
    expect(res.logs[0].text).toContain("铜吊壶");
    const s2 = settle(s1, res);
    expect(readStove(s2.varTree).dishStore.map((d) => d.name)).toEqual([res.dish.name]);
    expect(s2.inv.filter((it) => it.name === "雅江嫩豆腐")).toHaveLength(1);
    expect(s2.varTree.世界.灶艺.dishes || []).toEqual([]);
  });
  it("换锅也只认能野炊的锅，背包里没有的锅不认", () => {
    const s1 = lit();
    expect(campCookDish(s1, { materials: ["雅江嫩豆腐"], techniqueId: "炖", cookwareId: "jiutieguo" }).refuse).toContain("溪边旧铁锅");
    expect(campCookDish(s1, { materials: ["雅江嫩豆腐"], techniqueId: "炖", cookwareId: "shiban" }).refuse).toContain("玉泉寨石板");
    expect(SHIBAN.camp).toBe(true);
  });
  it("技法开不了火、料不够照 cookDish 拒绝", () => {
    const s1 = lit();
    expect(campCookDish(s1, { materials: ["牦牛腱子肉"], techniqueId: "炖" }).refuse).toBeTruthy();
    expect(campCookDish(s1, { materials: [], techniqueId: "炖" }).refuse).toBeTruthy();
  });
  it("野炊加分：行灶老手 +5、狼曲踏石野炊步 +6，加在菜库条目与打包份的底分上", () => {
    const plain = lit();
    const base = campCookDish(plain, { materials: ["雅江嫩豆腐"], techniqueId: "炖" }).dish.base;
    const pro = lit({ flags: [CAMP_VETERAN_FLAG], varTree: { 世界: { 灶艺: { manuals: [CAMP_ART_ID] } }, 角色: {} } });
    expect(campCookBonus(pro)).toBe(CAMP_VETERAN_BONUS + CAMP_ART_BONUS);
    expect(campCookBonus(plain)).toBe(0);
    const res = campCookDish(pro, { materials: ["雅江嫩豆腐"], techniqueId: "炖" });
    expect(res.dish.base).toBe(Math.min(100, base + res.bonus));
    expect(res.bonus).toBeGreaterThan(0);
    expect(res.logs[0].text).toContain(`多得 ${res.bonus} 分`);
    const s2 = settle(pro, res);
    expect(readStove(s2.varTree).dishStore[0].base).toBe(res.dish.base);
    const packed = campCookDish(pro, { materials: ["雅江嫩豆腐"], techniqueId: "炖", use: "pack" });
    expect(packed.changes.inv.at(-1).dishScore).toBe(packed.dish.base);
    expect(packed.logs[0].text).toContain("行囊");
  });
  it("菜库满 8 样挤出最旧的打包入囊，事实行点名", () => {
    const full = Array.from({ length: DISH_STORE_CAP }, (_, i) => ({ seq: i + 1, name: `旧菜${i + 1}`, base: 50, portions: 1 }));
    const s1 = lit({ varTree: { 世界: { 灶艺: { dishSeq: DISH_STORE_CAP }, 驻灶: { dishStore: full } }, 角色: {} } });
    const res = campCookDish(s1, { materials: ["雅江嫩豆腐"], techniqueId: "炖" });
    expect(res.logs[0].text).toContain("旧菜1");
    const s2 = settle(s1, res);
    expect(readStove(s2.varTree).dishStore).toHaveLength(DISH_STORE_CAP);
    expect(s2.inv.some((it) => it.name === "旧菜1")).toBe(true);
  });
});

describe("闻香来客与篝火分食", () => {
  it("来客入座只写 queue、营业状态不动；篝火边至多一位，不重复", () => {
    const s1 = lit();
    expect(seatCampGuest(mkState(), "夜行人").refuse).toBe(CAMP_REFUSE.notCamping);
    expect(seatCampGuest(s1, "  ").refuse).toBe(CAMP_REFUSE.noGuest);
    const res = seatCampGuest(s1, "牵马的夜行人");
    expect(res.logs[0].text).toContain("牵马的夜行人");
    const s2 = settle(s1, res);
    const stove = readStove(s2.varTree);
    expect(stove.queue).toEqual(["牵马的夜行人"]);
    expect(stove.service).toBe(SERVICE.CLOSED);
    expect(CAMP_GUEST_CAP).toBe(1);
    expect(seatCampGuest(s2, "牵马的夜行人").refuse).toBe(CAMP_REFUSE.guestDup);
    expect(seatCampGuest(s2, "云游僧").refuse).toBe(CAMP_REFUSE.guestFull);
  });
  it("篝火分食是合格的上菜去处：野炊中照营业结算，没在野炊零状态拒绝", () => {
    expect(isServeDestination(CAMP_SERVE_DESTINATION)).toBe(true);
    let s = lit();
    s = settle(s, campCookDish(s, { materials: ["雅江嫩豆腐"], techniqueId: "炖" }));
    s = settle(s, seatCampGuest(s, "牵马的夜行人"));
    const seq = readStove(s.varTree).dishStore[0].seq;
    const res = CAMP_SERVE_DESTINATION.settle(s, [{ seq, guest: "牵马的夜行人" }]);
    expect(res.served[0]).toMatchObject({ guest: "牵马的夜行人" });
    const s2 = settle(s, res);
    expect(readStove(s2.varTree).dishStore).toEqual([]);
    const off = CAMP_SERVE_DESTINATION.settle(mkState(), [{ seq, guest: "牵马的夜行人" }]);
    expect(off.changes).toEqual({});
    expect(off.logs[0].t).toBe("err");
  });
});

describe("收灶", () => {
  it("没在野炊不能收；客栈驻灶不归野炊收", () => {
    expect(extinguishCampStove(mkState()).refuse).toBe(CAMP_REFUSE.notCamping);
    const inn = mkState({ varTree: { 世界: { 驻灶: { atStove: true, service: "open", venueId: "kitchen_laosun" } } } });
    expect(extinguishCampStove(inn).refuse).toBe(CAMP_REFUSE.notCamping);
    expect(tickCampSite(inn)).toBeNull();
  });
  it("剩菜按份打包入囊、来客离席、清场合位，放出灶与离席事件，不放打烊", () => {
    let s = lit();
    s = settle(s, campCookDish(s, { materials: ["雅江嫩豆腐"], techniqueId: "炖", portions: 2 }));
    s = settle(s, seatCampGuest(s, "牵马的夜行人"));
    const dishName = readStove(s.varTree).dishStore[0].name;
    const res = extinguishCampStove(s);
    expect(res.events.map((e) => e.type)).toEqual([KITCHEN_EVENTS.STOVE_EXITED, KITCHEN_EVENTS.GUEST_LEFT]);
    expect(res.packed).toEqual([dishName]);
    expect(res.logs[0].text).toContain("铜吊壶");
    expect(res.logs[0].text).toContain("牵马的夜行人");
    const s2 = settle(s, res);
    const stove = readStove(s2.varTree);
    expect(stove).toMatchObject({ atStove: false, service: SERVICE.CLOSED, queue: [], dishStore: [], scene: null, venueId: null });
    const pack = s2.inv.find((it) => it.name === dishName);
    expect(pack).toMatchObject({ portions: 2, tags: expect.arrayContaining(["打包菜"]) });
    expect(campStoveEntry(s2)).toMatchObject({ enabled: true }); // 收了还能再起
  });
  it("野炊中被挂了牌：收灶一并打烊并放打烊事件", () => {
    const s = lit();
    const hung = { ...s, varTree: { ...s.varTree, 世界: { ...s.varTree.世界, 驻灶: { ...s.varTree.世界.驻灶, service: "open" } } } };
    const res = extinguishCampStove(hung);
    expect(res.events.map((e) => e.type)).toContain(KITCHEN_EVENTS.SERVICE_CLOSED);
    expect(readStove(settle(hung, res).varTree).service).toBe(SERVICE.CLOSED);
  });
  it("人离了篝火：换房扫账替他收灶，人还在火边不出结果", () => {
    const s = lit();
    expect(tickCampSite(s)).toBeNull();
    const away = tickCampSite({ ...s, room: { name: "后山平台" } });
    expect(away.logs[0].text).toContain("大草甸");
    expect(readStove(settle(s, away).varTree).atStove).toBe(false);
    expect(tickCampSite({ ...s, dungeonShell: { id: "dg" } })).not.toBeNull();
  });
});
