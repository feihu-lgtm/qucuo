// 起灶统一 W1-C 上菜线行为回归：评分三式结算器、⟦心愿⟧ 提取、踢馆认栽。
import { describe, it, expect } from "vitest";
import {
  extractWishes, stripWishMarkers, wishWritePatch, wishMatchScore, scoreServeDish,
  serveBandOf, makeStoveServeDestination, STOVE_SERVE_DESTINATION,
  probeDuelConcede, settleDuelConcede, CONCEDE_DROPS, CONCEDE_FAVOR, concedePayOf, SERVE_DESTINATION_VALID,
} from "./serveRules.js";
import { isServeDestination, readStove } from "./qizaoLedger.js";
import { CATALOG_INDEX } from "../../data/items/catalog.js";
import { deriveCulinaryProfile } from "./culinaryProfile.js";
import { DUEL_LEDGER_KEY } from "./chefDuel.js";

const stoveState = (over = {}) => ({
  time: 240, // day 10
  inv: [],
  char: { money: 20, hp: [80, 100] },
  varTree: {
    世界: {
      驻灶: {
        atStove: true, service: "open", queue: ["才旦", "卓玛"],
        dishStore: [
          { seq: 1, name: "麻婆豆腐", materials: ["豆腐", "花椒"], techniqueId: "炒", flavorId: "mala", base: 70, portions: 2 },
          { seq: 2, name: "清汤白菜", materials: ["白菜"], techniqueId: "炖", flavorId: "qingdan", base: 60, portions: 1 },
        ],
        wishes: {}, roundLog: [],
      },
    },
  },
  ...over,
});

describe("⟦心愿⟧ 提取与入账", () => {
  it("块式与行式标记都提取原话，一字不改", () => {
    const text = "客人眯眼笑：⟦心愿⟧想吃一口酸辣开胃的炖菜⟦/心愿⟧又说话。⟦心愿：来点甜的⟧";
    expect(extractWishes(text)).toEqual(["想吃一口酸辣开胃的炖菜", "来点甜的"]);
  });
  it("剥标记后正文不留残壳", () => {
    const stripped = stripWishMarkers("他说⟦心愿⟧想吃辣的⟦/心愿⟧然后走了");
    expect(stripped).not.toContain("⟦");
    expect(stripped).toContain("他说");
    expect(stripped).toContain("然后走了");
  });
  it("wishWritePatch 写驻灶.wishes，旧档无账不炸", () => {
    const vt = wishWritePatch("才旦", "想吃酸的")({});
    expect(readStove(vt).wishes).toEqual({ 才旦: "想吃酸的" });
    // 新话覆盖旧话
    const vt2 = wishWritePatch("才旦", "想吃甜的")(vt);
    expect(readStove(vt2).wishes.才旦).toBe("想吃甜的");
  });
  it("wishMatchScore：味型+5/技法+3/点名食材+4 封顶 10，不命中不加", () => {
    expect(wishMatchScore("想吃酸辣开胃的", { flavorId: "suanla" })).toBe(5);
    expect(wishMatchScore("想吃点炖的", { techniqueId: "炖" })).toBe(3);
    expect(wishMatchScore("就想吃豆腐", { materials: ["豆腐", "花椒"] })).toBe(4);
    expect(wishMatchScore("想吃酸辣炖豆腐", { flavorId: "suanla", techniqueId: "炖", materials: ["豆腐"] })).toBe(10);
    expect(wishMatchScore("想吃甜的", { flavorId: "mala" })).toBe(0);
    expect(wishMatchScore(null, {})).toBe(0);
  });
});

describe("评分三式结算器", () => {
  it("isServeDestination 契约通过", () => {
    expect(SERVE_DESTINATION_VALID).toBe(true);
    expect(isServeDestination(makeStoveServeDestination())).toBe(true);
  });
  it("三式加分走 scoreDishForDiner 唯一出处，心愿另加并封顶 100", () => {
    const profile = { flavors: ["mala"], techs: ["炒"], cravings: [], taboos: [] };
    const plain = scoreServeDish({ score: 70, flavorId: "mala", techniqueId: "炒", materials: ["豆腐"] }, profile, null);
    expect(plain.score).toBe(70 + 5 + 3); // 味型+5 技法+3
    expect(plain.wishBonus).toBe(0);
    const wished = scoreServeDish({ score: 95, flavorId: "mala", techniqueId: "炒", materials: ["豆腐"] }, profile, "想吃麻辣的");
    expect(wished.wishBonus).toBe(5);
    expect(wished.score).toBe(100); // 封顶
  });
  it("serveBandOf 分数段映射", () => {
    expect(serveBandOf(98).label).toBe("仙品");
    expect(serveBandOf(95).label).toBe("绝品");
    expect(serveBandOf(80).label).toBe("上品");
    expect(serveBandOf(65).label).toBe("中品");
    expect(serveBandOf(45).label).toBe("下品");
    expect(serveBandOf(30).label).toBe("劣品");
    // 旧四档的收银与好感不动，两头新档：劣品 1 两不涨好感、仙品 16 两好感 +5
    expect([97, 90, 75, 60, 40, 0].map((n) => [serveBandOf(n).pay, serveBandOf(n).favor]))
      .toEqual([[16, 5], [12, 4], [8, 3], [5, 2], [2, 1], [1, 0]]);
  });
});

describe("营业上席 settle", () => {
  const dest = makeStoveServeDestination();
  it("全链结算：份数-1、银两入账、好感累加、roundLog 追事实", () => {
    const s = stoveState();
    const out = dest.settle(s, [{ seq: 1, guest: "才旦" }]);
    expect(out.changes).toBeTruthy();
    expect(out.changes.char.money).toBeGreaterThan(20);
    const vt = out.changes.varTree(s.varTree);
    const stove = readStove(vt);
    expect(stove.dishStore.find((d) => d.seq === 1).portions).toBe(1);
    expect(stove.roundLog).toHaveLength(1);
    expect(stove.roundLog[0].guest).toBe("才旦");
    expect(stove.roundLog[0].dish).toBe("麻婆豆腐");
    expect(vt.角色?.才旦?.好感度).toBeGreaterThan(0);
    expect(out.changes.time).toBe(242);
  });
  it("心愿对味：加分、日志带事实、wishes 销账", () => {
    const s = stoveState();
    s.varTree.世界.驻灶.wishes = { 才旦: "想吃麻辣的炒豆腐" };
    const out = dest.settle(s, [{ seq: 1, guest: "才旦" }]);
    const vt = out.changes.varTree(s.varTree);
    expect(readStove(vt).wishes.才旦).toBeUndefined();
    expect(out.served[0].score).toBeGreaterThan(70);
    expect(out.logs[0].text).toContain("心愿对味");
  });
  it("配酒：背包真物消耗一件、加分入事实", () => {
    const s = stoveState({ inv: [{ name: "糯米甜酒" }] });
    const out = dest.settle(s, [{ seq: 1, guest: "才旦", wine: "糯米甜酒" }]);
    const inv = typeof out.changes.inv === "function" ? out.changes.inv(s.inv) : out.changes.inv;
    expect(inv).toHaveLength(0);
    expect(out.logs[0].text).toContain("配糯米甜酒");
  });
  it("拒绝零状态：不在灶前/无此菜/客不在座/份数尽/无此酒", () => {
    const s = stoveState();
    for (const [mut, pick] of [
      [(x) => { x.varTree.世界.驻灶.atStove = false; }, { seq: 1, guest: "才旦" }],
      [() => {}, { seq: 99, guest: "才旦" }],
      [() => {}, { seq: 1, guest: "路人甲" }],
      [() => {}, { seq: 1, guest: "才旦", wine: "不存在的酒" }],
    ]) {
      const st = stoveState();
      mut(st);
      const out = dest.settle(st, [pick]);
      expect(out.changes.varTree).toBeUndefined();
      expect(out.changes.char).toBeUndefined();
      expect(out.logs[0].t).toBe("err");
    }
    expect(stoveState && s).toBeTruthy();
  });
  it("单份菜上完即离库，再点同 seq 被拒零状态", () => {
    const s = stoveState();
    const out = dest.settle(s, [{ seq: 2, guest: "才旦" }]);
    const vt = out.changes.varTree(s.varTree);
    expect(readStove(vt).dishStore.find((d) => d.seq === 2)).toBeUndefined();
    const out2 = dest.settle({ ...s, varTree: vt }, [{ seq: 2, guest: "才旦" }]);
    expect(out2.changes.varTree).toBeUndefined();
    expect(out2.logs[0].t).toBe("err");
  });
  it("整批拒绝不半扣：第二拣失败则第一拣也不结", () => {
    const s = stoveState();
    const out = dest.settle(s, [{ seq: 1, guest: "才旦" }, { seq: 99, guest: "卓玛" }]);
    expect(out.changes.varTree).toBeUndefined();
  });
  it("maxFood=3、wineRule=optional 契约有据", () => {
    expect(dest.maxFood).toBe(3);
    expect(dest.wineRule).toBe("optional");
    const s = stoveState();
    const out = dest.settle(s, [
      { seq: 1, guest: "才旦" }, { seq: 1, guest: "才旦" }, { seq: 1, guest: "才旦" }, { seq: 1, guest: "才旦" },
    ]);
    // 超 3 截断——只结前三拣
    const vt = out.changes.varTree(s.varTree);
    expect(readStove(vt).roundLog).toHaveLength(3);
  });
});

describe("踢馆认栽", () => {
  const chef = { key: "chuan1", name: "芮阿椒", cuisine: "川菜", cap: 1 };
  const wonState = (conceded = false) => ({
    time: 240,
    inv: [],
    char: { money: 10 },
    varTree: { 世界: { 灶艺: { [DUEL_LEDGER_KEY]: { [chef.key]: { won: true, score: 80, day: 9, ...(conceded ? { conceded: true } : {}) } } } } },
  });
  it("赔付确定性：cap 挂钩、好感 +15、看家料入背包且全在 CATALOG", () => {
    for (const [cuisine, item] of Object.entries(CONCEDE_DROPS)) expect(CATALOG_INDEX[item], cuisine).toBeTruthy();
    const out = settleDuelConcede(wonState(), chef);
    expect(out.conceded.pay).toBe(concedePayOf(chef.cap));
    expect(out.conceded.favor).toBe(CONCEDE_FAVOR);
    expect(out.changes.char.money).toBe(10 + concedePayOf(chef.cap));
    const inv = typeof out.changes.inv === "function" ? out.changes.inv([]) : out.changes.inv;
    expect(inv[0].name).toBe(CONCEDE_DROPS[chef.cuisine]);
    const vt = out.changes.varTree(wonState().varTree);
    expect(vt.世界.灶艺[DUEL_LEDGER_KEY][chef.key].conceded).toBe(true);
    expect(vt.角色?.[chef.name]?.好感度).toBeGreaterThanOrEqual(CONCEDE_FAVOR);
  });
  it("闸拒绝零状态：未赢/已认栽/无此对手", () => {
    expect(probeDuelConcede({ varTree: {} }, chef).pass).toBe(false);
    expect(probeDuelConcede(wonState(true), chef).pass).toBe(false);
    expect(probeDuelConcede(wonState(), null).pass).toBe(false);
    const out = settleDuelConcede({ varTree: {} }, chef);
    expect(out.changes.char).toBeUndefined();
    expect(out.logs[0].t).toBe("err");
  });
  it("幂等：认栽过后二次结算被拒零状态", () => {
    const first = settleDuelConcede(wonState(), chef);
    const vt = first.changes.varTree(wonState().varTree);
    const again = settleDuelConcede({ ...wonState(), varTree: vt }, chef);
    expect(again.changes.char).toBeUndefined();
  });
});

describe("口味档案联动（三式对真实 NPC 推导）", () => {
  it("deriveCulinaryProfile  cravings 永空——点名食材只走心愿动态通道", () => {
    expect(deriveCulinaryProfile({ name: "才旦" }).cravings).toEqual([]);
  });
});
