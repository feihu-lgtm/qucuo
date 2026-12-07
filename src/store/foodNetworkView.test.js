// COOK-9 食业网视图：只读 世界.食业 一本账；判门原因取后端 probe；人不在只标注不锁其他店；急报与风控状态对照。
import { describe, expect, it } from "vitest";
import { foodNetworkView, openShopBlock, openShopOptions } from "./foodNetworkView.js";
import { settleOpenShop } from "../features/buildings/foodNetwork.js";

const DAY = 10;
const apprentice = (npcId, name, 厨艺, 掌柜, extra = {}) => ({ npcId, name, 厨艺, 掌柜, 胆气: 30, trainedDay: null, copied: [], ...extra });
const shopAt = (siteKey, managerId, extra = {}) => ({
  siteKey, managerId, pots: [{ name: "玄铁斩骨重刀" }], dishes: [{ name: "牦牛骨汤", technique: "炖", materials: ["牦牛腱子肉"] }],
  openedDay: 5, lastSettledDay: DAY - 1, till: 120, arrears: 0, arrearsDays: 0, needsHelp: false, lastCollectDay: null, ...extra,
});
const base = (patch = {}) => ({
  time: DAY * 24 + 10, room: { name: "天都镇", npcs: [] }, innerRoomName: "百花楼·前厅酒肆",
  char: { money: 2000, pigeons: 1, special: {} }, inv: [], deposit: 50, companionState: {}, flags: [],
  varTree: { 世界: { 食业: {
    apprentices: { a1: apprentice("a1", "小石头", 62, 55), a2: apprentice("a2", "阿毛", 30, 20, { trainedDay: DAY }) },
    shops: { tiandu: shopAt("tiandu", "a1") }, pantry: 20, lastRemitWeek: 1,
  } } },
  ...patch,
});

describe("分号", () => {
  it("七处候选、已盘一家；在店里时收账可行、收锅留底一口、今日流水按 shopDayNet 估", () => {
    const v = foodNetworkView(base());
    expect(v.shops).toHaveLength(7);
    expect(v.ownedCount).toBe(1);
    const s = v.shops.find((x) => x.key === "tiandu");
    expect(s).toMatchObject({ owned: true, here: true, managerName: "小石头", till: 120, tillCap: 600, collect: null });
    expect(s.reclaim[0].block).toBe("分号至少得留一口锅开灶。");
    expect(s.preview).toMatchObject({ cutoff: false });
    expect(v.shops.find((x) => x.key === "jinguan")).toMatchObject({ owned: false, capital: 1200 });
  });
  it("不在店里：收账、收锅写明得当面；同日已收过账写明", () => {
    const away = foodNetworkView(base({ room: { name: "锦官城", npcs: [] }, innerRoomName: "醉仙楼" }));
    expect(away.shops.find((x) => x.key === "tiandu").collect).toBe("得到百花楼·前厅酒肆当面结账");
    const done = base();
    done.varTree.世界.食业.shops.tiandu.lastCollectDay = DAY;
    expect(foodNetworkView(done).shops.find((x) => x.key === "tiandu").collectedToday).toBe(true);
  });
  it("掌柜已死：只标注，不锁其余分号与面板", () => {
    const s = base();
    s.varTree.世界.食业.shops.yajiang = shopAt("yajiang", "a2");
    s.varTree.世界.生死 = { 小石头: { status: "dead" } };
    const v = foodNetworkView(s);
    expect(v.shops.find((x) => x.key === "tiandu")).toMatchObject({ managerStatus: "dead", managerStatusLabel: "已不在人世" });
    expect(v.shops.find((x) => x.key === "yajiang").managerStatus).toBe("ok");
    expect(v.apprentices.find((a) => a.name === "小石头").status).toBe("dead");
  });
});

describe("盘店", () => {
  it("可选掌柜只列出师、空闲、人还在的徒弟；判门与结算同一 probe", () => {
    const s = base({ room: { name: "锦官城", npcs: [] }, innerRoomName: "醉仙楼" });
    s.varTree.世界.食业.apprentices.a3 = apprentice("a3", "二丫", 65, 60);
    const o = openShopOptions(s);
    expect(o.site.key).toBe("jinguan");
    expect(o.managers.map((m) => m.name)).toEqual(["二丫"]);
    expect(openShopBlock(s, { managerId: "a3", pots: [], dishes: [] })).toBe("分号要挂1到2口闲置锅。");
    expect(openShopBlock(s, { managerId: "a2", pots: [], dishes: [] })).toBe("阿毛还没出师，撑不起一家店。");
  });
  it("素斋分号的菜单选项去荤", () => {
    const o = openShopOptions(base({ room: { name: "喇嘛庙", npcs: [] }, innerRoomName: "素斋" }));
    expect(o.dishes.some((d) => /肉|鸡|鱼|骨/.test(d))).toBe(false);
  });
  it("四家满了：盘店判门拒", () => {
    const s = base({ room: { name: "锦官城", npcs: [] }, innerRoomName: "醉仙楼" });
    Object.assign(s.varTree.世界.食业.shops, { yajiang: shopAt("yajiang", "x2"), dajianlu: shopAt("dajianlu", "x3"), yuding: shopAt("yuding", "x4") });
    s.varTree.世界.食业.apprentices.a3 = apprentice("a3", "二丫", 65, 60);
    expect(openShopBlock(s, { managerId: "a3", pots: ["x"], dishes: [] })).toBe("分号最多4家。");
    expect(settleOpenShop(s, { managerId: "a3", pots: ["x"], dishes: [] }).changes).toEqual({});
  });
});

describe("徒弟", () => {
  it("出师进度、今日已学写明；不在本房写明", () => {
    const v = foodNetworkView(base());
    const a2 = v.apprentices.find((a) => a.npcId === "a2");
    expect(a2).toMatchObject({ graduated: false, need: { 厨艺: 30, 掌柜: 30 }, trainedToday: true });
    expect(a2.train.观摩).toBe("阿毛不在这里。");
    expect(v.apprentices.find((a) => a.npcId === "a1")).toMatchObject({ graduated: true, shopKey: "tiandu" });
  });
});

describe("账房与钱庄", () => {
  it("账房合计、下一张汇票日、钱庄存款、料仓", () => {
    const v = foodNetworkView(base());
    expect(v.remit).toEqual({ lastWeek: 1, nextDay: 14, tillTotal: 120 });
    expect([v.deposit, v.money, v.pantry]).toEqual([50, 2000, 20]);
  });
  it("代厨补料边界：无同伴拒；零、负、非数、超料仓上限、超身上银两都拒；正常额度放行", () => {
    expect(foodNetworkView(base()).delegateBlockFor(20)).toBe("身边没有能掌勺的同伴。");
    const s = base({ companionState: { xmz: { unlocked: true, active: true, label: "夏明珠", data: { name: "夏明珠" } } }, char: { money: 100, pigeons: 1, special: {} } });
    s.varTree.角色 = { 夏明珠: { 好感度: 45 } };
    s.varTree.世界.灶艺 = { cooked: 3 };
    const v = foodNetworkView(s);
    expect(v.delegateBlockFor(0)).toBe("预算得是正数。");
    expect(v.delegateBlockFor(-10)).toBe("预算得是正数。");
    expect(v.delegateBlockFor("abc")).toBe("预算得是正数。");
    expect(v.delegateBlockFor(281)).toBe("料仓至多存300两的货。");
    expect(v.delegateBlockFor(150)).toBe("身上银两不够。");
    expect(v.delegateBlockFor(80)).toBeNull();
  });
});

describe("飞鸽急报", () => {
  it("在途与已到都列出，已到的带正文；与该店风控状态对照，待处理排前", () => {
    const s = base();
    s.varTree.世界.食业.shops.tiandu.incident = { kind: "加征", day: 8, week: 1, status: "open", letterId: "letter_food_tiandu_8" };
    s.varTree.世界.来信箱 = [{ id: "letter_food_tiandu_8", npcName: "小石头", content: "东家，差役又来了。", turn: 200, read: false, foodMeta: { shopKey: "tiandu", kind: "加征", day: 8, district: "天都镇", room: "百花楼·前厅酒肆" } }];
    s.varTree.世界.来信待发 = [{ id: "letter_food_yajiang_9", npcName: "阿毛", arriveTime: 300, foodMeta: { shopKey: "yajiang", kind: "求援", day: 9, arrears: 12, district: "雅江", room: "青衣楼" } }];
    const v = foodNetworkView(s);
    expect(v.letters.map((l) => [l.id, l.where, l.needsAction])).toEqual([["letter_food_tiandu_8", "inbox", true], ["letter_food_yajiang_9", "pending", false]]);
    expect(v.letters[0]).toMatchObject({ incidentStatus: "open", incidentLabel: "未化解", content: "东家，差役又来了。" });
    expect(v.letters[1].content).toBe("");
  });
});

// ── PR #921 Devin Review Round 1 ──────────────────────────────────────────
describe("急报可否回信与待关注分开", () => {
  const withLetters = (box = [], pending = [], incident = { kind: "加征", day: 8, week: 1, status: "open", letterId: "letter_food_tiandu_8" }) => {
    const s = base();
    s.varTree.世界.食业.shops.tiandu.incident = incident;
    s.varTree.世界.食业.shops.tiandu.needsHelp = true;
    s.varTree.世界.来信箱 = box;
    s.varTree.世界.来信待发 = pending;
    return s;
  };
  const meta = (kind, day) => ({ shopKey: "tiandu", kind, day, arrears: 30, district: "天都镇", room: "百花楼·前厅酒肆" });
  it("求援（欠租）：仍算待关注，但禁回信并写明回信抵不了租", () => {
    const v = foodNetworkView(withLetters([{ id: "letter_food_tiandu_9", npcName: "小石头", content: "欠租了", turn: 230, read: false, foodMeta: meta("求援", 9) }]));
    expect(v.letters[0]).toMatchObject({ kind: "求援", needsAction: true, replyBlock: "欠租回信抵不了——得靠分号盈利周转，或亲自回店料理" });
  });
  it("在途的风控急报禁回信；落箱后才放开", () => {
    const pending = foodNetworkView(withLetters([], [{ id: "letter_food_tiandu_8", npcName: "小石头", arriveTime: 300, foodMeta: meta("加征", 8) }]));
    expect(pending.letters[0]).toMatchObject({ where: "pending", needsAction: true, replyBlock: "信鸽还在路上，等信到了才能回信出主意" });
    const inbox = foodNetworkView(withLetters([{ id: "letter_food_tiandu_8", npcName: "小石头", content: "加征了", turn: 200, read: false, foodMeta: meta("加征", 8) }]));
    expect(inbox.letters[0]).toMatchObject({ where: "inbox", replyBlock: null });
  });
  it("已检定、已平、写信人不在、无信鸽：各写原因", () => {
    const box = [{ id: "letter_food_tiandu_8", npcName: "小石头", content: "x", turn: 200, read: true, foodMeta: meta("加征", 8) }];
    const inc = { kind: "加征", day: 8, week: 1, status: "open", letterId: "letter_food_tiandu_8" };
    expect(foodNetworkView(withLetters(box, [], { ...inc, replyChecked: true })).letters[0].replyBlock).toBe("这桩已经按回信检定过了");
    expect(foodNetworkView(withLetters(box, [], { ...inc, status: "self" })).letters[0].replyBlock).toBe("这桩已经平了，不必再出主意");
    const gone = withLetters(box, [], inc);
    gone.varTree.世界.生死 = { 小石头: { status: "dead" } };
    expect(foodNetworkView(gone).letters[0].replyBlock).toBe("小石头已不在人世，信送不到");
    const noBird = withLetters(box, [], inc);
    noBird.char.pigeons = 0;
    expect(foodNetworkView(noBird).letters[0].replyBlock).toBe("没有信鸽——去驿站买鸽子再回信");
  });
});

describe("同名锅按槽位列出；收锅键唯一", () => {
  it("两口同名锅各是一项，带各自槽位", () => {
    const s = base({ room: { name: "锦官城", npcs: [] }, innerRoomName: "醉仙楼", inv: [{ name: "孟记熟铁炒锅" }, { name: "熊猫笋" }, { name: "孟记熟铁炒锅" }] });
    expect(openShopOptions(s).pots).toEqual([{ slot: 0, name: "孟记熟铁炒锅" }, { slot: 2, name: "孟记熟铁炒锅" }]);
  });
  it("分号挂两口同名锅：收锅条目 key 各不相同", () => {
    const s = base();
    s.varTree.世界.食业.shops.tiandu.pots = [{ name: "孟记熟铁炒锅" }, { name: "孟记熟铁炒锅" }];
    const keys = foodNetworkView(s).shops.find((x) => x.key === "tiandu").reclaim.map((r) => r.key);
    expect(new Set(keys).size).toBe(2);
  });
});
