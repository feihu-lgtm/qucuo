// WO-26B/C/D/E/F 第二批建筑规则测试：每组「无局势与改前一致」回归 + 「有局势生效」正向。
import { describe, expect, it } from "vitest";
import { routeStatus, routePrice, escortNotice } from "./transport.js";
import { dynamicBounties, raiderBountyClaimable } from "./bounty.js";
import { templeBlessing, prayGain, almsGain } from "./temple.js";
import { tuitionMod, tuitionPrice, wuguanNote, sectGate, SECT_TENSION_REFUSE } from "./sect.js";
import { dailyOpera, restaurantPriceMod, dishPrice } from "./venue.js";

const lens = (sitIds = [], events = []) => ({
  district: "鱼定村",
  situations: sitIds.map((id) => ({ id, label: id, priceMod: id === "sit_pilgrim_flow" ? { incense: 1.2 } : {} })),
  events,
});

describe("WO-26B 马车行与镖局", () => {
  it("无局势：线路开放、原价、无原因（回归）", () => {
    const st = routeStatus(lens(), lens());
    expect(st).toEqual({ open: true, priceMod: 1, reason: null });
    expect(routePrice(8, st)).toBe(8);
    expect(escortNotice(lens())).toEqual({ open: true, reason: null });
  });
  it("出发地封锁：停运并写明本地", () => {
    const st = routeStatus(lens(["sit_road_blockade"]), lens());
    expect(st.open).toBe(false);
    expect(st.reason).toContain("本地");
  });
  it("目的地封锁：停运并写明目的地方向", () => {
    const st = routeStatus(lens(), lens(["sit_road_blockade"]));
    expect(st.open).toBe(false);
    expect(st.reason).toContain("目的地");
  });
  it("茶马云集：车资下调且开放", () => {
    const st = routeStatus(lens(["sit_tea_horse_fair"]), lens());
    expect(st.open).toBe(true);
    expect(st.priceMod).toBeLessThan(1);
    expect(routePrice(10, st)).toBe(9); // 10*0.85=8.5→9
  });
  it("镖局：本地封锁暂停接新镖", () => {
    expect(escortNotice(lens(["sit_road_blockade"])).open).toBe(false);
  });
});

describe("WO-26C 赏金榜动态悬赏", () => {
  const registry = { roamingSquads: [
    { id: "sq_heifeng_raiders", name: "黑风寨游骑", role: "raider", faction: "黑风寨", route: ["黑风寨", "玉泉寨", "大草甸"] },
    { id: "sq_chama", name: "康巴茶马帮", role: "caravan", route: ["鱼定村"] },
  ] };
  it("有马匪编队途经本据点：生成缉拿悬赏，来由为事实标签", () => {
    const book = { sq_heifeng_raiders: { node: "大草甸" } };
    const bs = dynamicBounties({ ...lens(), district: "大草甸" }, book, registry);
    expect(bs.length).toBe(1);
    expect(bs[0].title).toBe("缉拿黑风寨游骑");
    expect(bs[0].origin).toBe("来由：黑风寨游骑在大草甸一带出没");
    expect(bs[0].origin).not.toMatch(/只见|忽听|只见得/); // 无场景叙事句
  });
  it("编队不在路线内或未挂牌：不出悬赏（回归空表）", () => {
    expect(dynamicBounties(lens(), {}, registry)).toEqual([]);
    const far = dynamicBounties({ ...lens(), district: "锦官城" }, { sq_heifeng_raiders: { node: "黑风寨" } }, registry);
    expect(far).toEqual([]);
  });
  it("商队等非 raider 不出悬赏；劫掠事件生成查案悬赏且总数封顶 2", () => {
    const events = [
      { id: "e1", kind: "编队冲突", text: "大草甸一带，黑风寨游骑与康巴茶马帮遭遇交手", district: "大草甸", loserSquad: "sq_chama", winnerSquad: "sq_heifeng_raiders" },
      { id: "e2", kind: "编队冲突", text: "又一桩交手", district: "玉泉寨", loserSquad: "sq_heifeng_raiders", winnerSquad: "sq_chama" },
    ];
    const bs = dynamicBounties(lens([], events), {}, registry);
    expect(bs.length).toBeLessThanOrEqual(2);
    expect(bs[0].eventId).toBe("e1");
    expect(bs[0].origin).toContain("来由：");
  });
  it("编队从册上消失即可领赏", () => {
    const bounty = { squadId: "sq_heifeng_raiders" };
    expect(raiderBountyClaimable(bounty, { sq_heifeng_raiders: { node: "大草甸" } })).toBe(false);
    expect(raiderBountyClaimable(bounty, {})).toBe(true);
  });
});

describe("WO-26D 寺院香客盈门", () => {
  it("无局势：倍率全 1、无提示（回归）", () => {
    const b = templeBlessing(lens());
    expect(b).toEqual({ active: false, effectMult: 1, incensePriceMult: 1, note: null });
    expect(prayGain(b.effectMult)).toBe(1);
    expect(almsGain(3, b.effectMult)).toBe(3);
  });
  it("香客盈门：祈福一次涨 2、布施上浮、有提示", () => {
    const b = templeBlessing(lens(["sit_pilgrim_flow"]));
    expect(b.active).toBe(true);
    expect(b.note).toBe("香客盈门，祈福更灵");
    expect(prayGain(b.effectMult)).toBe(2);
    expect(almsGain(3, b.effectMult)).toBe(5); // 3*1.5=4.5→5
  });
});

describe("WO-26E 武馆与山门", () => {
  it("无局势：学费原价、无提示、山门不冷（回归）", () => {
    expect(tuitionMod(lens())).toBe(1);
    expect(tuitionPrice(100, lens())).toBe(100);
    expect(wuguanNote(lens())).toBeNull();
    expect(sectGate(lens(), 0)).toEqual({ cold: false, reason: null });
  });
  it("江湖戒严：学费上浮两成且有提示", () => {
    expect(tuitionPrice(100, lens(["sit_jianghu_alert"]))).toBe(120);
    expect(wuguanNote(lens(["sit_jianghu_alert"]))).toContain("戒严");
    expect(sectGate(lens(["sit_jianghu_alert"]), 0).reason).toContain("从严");
  });
  it("张力过线：山门暂拒并写明原因", () => {
    const g = sectGate(lens(), SECT_TENSION_REFUSE);
    expect(g.cold).toBe(true);
    expect(g.reason).toContain("不便收徒");
  });
});

describe("WO-26F 戏园与酒楼", () => {
  it("无事件：戏目为 null 回落固定戏单；无局势菜价不变（回归）", () => {
    expect(dailyOpera(lens())).toBeNull();
    expect(restaurantPriceMod(lens())).toBe(1);
    expect(dishPrice(22, lens())).toBe(22);
  });
  it("有事件：戏目取自事件正文，模板拼接不含叙事句", () => {
    const op = dailyOpera(lens([], [{ id: "e9", text: "茶马帮齐集打箭炉，驮牛满街", kind: "编队到站" }]));
    expect(op.title).toContain("茶马帮齐集");
    expect(op.eventId).toBe("e9");
    expect(op.line.length).toBeLessThanOrEqual(40);
  });
  it("粮米平价：菜价下调一成", () => {
    expect(dishPrice(22, lens(["sit_grain_cheap"]))).toBe(20); // 22*0.9=19.8→20
  });
});

describe("WO-26C Review 回归：结构化劫掠判定与通缉范围", () => {
  const registry = { roamingSquads: [
    { id: "sq_heifeng_raiders", name: "黑风寨游骑", role: "raider", faction: "黑风寨", route: ["黑风寨", "玉泉寨", "大草甸"] },
    { id: "sq_chama", name: "康巴茶马帮", role: "caravan", route: ["鱼定村"] },
  ] };
  it("编队冲突正文不含劫字但涉 raider 编队：仍出查案悬赏（0002 回归）", () => {
    const ev = { id: "ev_clash", kind: "编队冲突", text: "大草甸一带，黑风寨游骑与康巴茶马帮遭遇交手，黑风寨游骑占了上风。", district: "大草甸", loserSquad: "sq_chama", winnerSquad: "sq_heifeng_raiders" };
    const bs = dynamicBounties(lens([], [ev]), {}, registry);
    expect(bs.some((b) => b.eventId === "ev_clash")).toBe(true);
  });
  it("路遇黑风敲诈（类目 J 无正文只有 summary）：出查案悬赏；美人邂逅不出（0002 回归）", () => {
    const raid = { id: "road_j", kind: "road", category: "J", summary: "黑风敲诈·道左伏兵", district: "大草甸" };
    const romance = { id: "road_d", kind: "road", category: "D", summary: "美人邂逅·溪边浣衣", district: "大草甸" };
    expect(dynamicBounties(lens([], [raid]), {}, registry).some((b) => b.eventId === "road_j")).toBe(true);
    expect(dynamicBounties(lens([], [romance]), {}, registry)).toEqual([]);
  });
  it("茶与盐谈崩（N 类商事口舌）不算劫掠不出悬赏（Review 0002 回归）", () => {
    const dispute = { id: "road_n14", kind: "road", category: "N", summary: "势力摩擦·茶与盐", district: "打箭炉" };
    expect(dynamicBounties(lens([], [dispute]), {}, registry)).toEqual([]);
  });
  it("事件悬赏指认真凶编队带 squadId——有复命路径（Review 0001 回归）；认不出凶手的事件不出", () => {
    const raid = { id: "road_j1", kind: "road", category: "J", summary: "黑风敲诈·道左伏兵", district: "大草甸" };
    const bs = dynamicBounties(lens([], [raid]), {}, registry);
    expect(bs[0]?.squadId).toBe("sq_heifeng_raiders");
    expect(bs[0]?.faction).toBe("黑风寨");
    // 无凶可指的劫掠措辞旧事件（无任何编队线索）不出悬赏
    const clueless = { id: "ev_old", kind: "传闻", text: "听说有劫匪伤了人", district: "大草甸" };
    expect(dynamicBounties(lens([], [clueless]), {}, registry).some((b) => b.eventId === "ev_old")).toBe(false);
  });
  it("马匪游到大草甸：两步内的打箭炉/鱼定土司张榜；缩回黑风寨深处不贴（0001 回归）", () => {
    const atMeadow = { sq_heifeng_raiders: { node: "大草甸" } };
    expect(dynamicBounties({ ...lens(), district: "打箭炉" }, atMeadow, registry).some((b) => b.squadId)).toBe(true);
    expect(dynamicBounties({ ...lens(), district: "鱼定土司" }, atMeadow, registry).some((b) => b.squadId)).toBe(true);
    const deep = { sq_heifeng_raiders: { node: "黑风寨" } };
    expect(dynamicBounties({ ...lens(), district: "打箭炉" }, deep, registry)).toEqual([]);
  });
});

describe("WO-26F Review 回归：路遇戏目梗概取 summary（0005）", () => {
  it("road 事件无 text：梗概不落「新编一段：road」而取 summary", () => {
    const ev = { id: "road_x", kind: "road", category: "J", summary: "黑风敲诈·道左伏兵", turn: 5, knownDistricts: ["鱼定村"] };
    const opera = dailyOpera(lens([], [ev]));
    expect(opera.line).toContain("黑风敲诈");
    expect(opera.line).not.toContain("road");
  });
});
