// 起灶统一 W3-3（QZ-7.3）请厨差事专项单测：
//   1. 统一上菜去处契约（isServeDestination 校验、maxFood=3、wineRule required/none）
//   2. 统一菜库（世界.驻灶.dishStore）选菜交付、份数扣减、酒水校验、余味 3+1 联动与零状态闸门
//   3. 东家点菜、差事交菜与五档赏罚反馈的江湖中文文案
import { describe, expect, it } from "vitest";
import { getResidentNpcByName } from "../../data/npc/residentNpcs.js";
import { isServeDestination, readStove } from "./qizaoLedger.js";
import {
  ERRAND_DESTINATION_VALID,
  ERRAND_DISHES,
  ERRAND_PUBLISHERS,
  ERRAND_SERVE_DESTINATION,
  ERRAND_SERVE_KEY,
  ZAOWANG_FLAG,
  errandDeliverCopy,
  errandOrderCopy,
  errandPayout,
  errandRewardCopy,
  errandServeDestinationOf,
  makeErrandServeDestination,
  publisherByKey,
} from "./chefErrand.js";

const DAY = 14;
const WEEK = Math.floor(DAY / 7);
const tusiId = `tusi_w${WEEK}`;
const lamaId = `lama_w${WEEK}`;

const apply = (state, out) => {
  const next = { ...state };
  for (const [k, v] of Object.entries(out.changes || {})) {
    next[k] = typeof v === "function" ? v(state[k]) : v;
  }
  return next;
};

const mkEntry = (seq, name, over = {}) => ({
  seq,
  name,
  materials: ["鱼定村野葱"],
  techniqueId: "炒",
  flavorId: null,
  cookwareId: "铁锅",
  base: 82,
  parts: null,
  menuDesc: `${name}热腾腾出锅。`,
  by: "玩家",
  portions: 1,
  ...over,
});

const mkState = ({ key = "tusi", roomName = "鱼定土司", hostName = "桑杰朵杰", extraNpcs = [], dishStore = [], inv = [{ name: "青稞酒" }], delivered = null, flags = [] } = {}) => ({
  time: DAY * 24 + 10,
  room: { name: roomName, npcs: [getResidentNpcByName(hostName), ...extraNpcs].filter(Boolean) },
  innerRoomName: null,
  flags,
  questProgress: {},
  char: { name: "主角", money: 100 },
  inv,
  varTree: {
    角色: {},
    世界: {
      势力声誉: {},
      驻灶: { atStove: true, service: "closed", dishStore },
      请厨差事: {
        active: { id: `${key}_w${WEEK}`, key, week: WEEK, takenDay: DAY, mark: 0, delivered },
        done: {},
      },
    },
  },
});

describe("QZ-7.3 统一上菜去处契约", () => {
  it("默认去处与全部发布者去处均通过 isServeDestination 校验，且酒规区分严格素席", () => {
    expect(ERRAND_DESTINATION_VALID).toBe(true);
    expect(isServeDestination(ERRAND_SERVE_DESTINATION)).toBe(true);
    expect(ERRAND_SERVE_DESTINATION).toMatchObject({
      key: ERRAND_SERVE_KEY,
      maxFood: ERRAND_DISHES,
      wineRule: "required",
    });

    for (const p of ERRAND_PUBLISHERS) {
      const dest = makeErrandServeDestination(p);
      expect(isServeDestination(dest)).toBe(true);
      expect(dest.key).toBe(ERRAND_SERVE_KEY);
      expect(dest.maxFood).toBe(3);
      expect(dest.wineRule).toBe(p.strict ? "none" : "required");
      expect(dest.label).toContain(p.npcName);
    }
  });

  it("errandServeDestinationOf 随在手差事动态返回对应东家的上菜去处", () => {
    const tusiDest = errandServeDestinationOf(mkState({ key: "tusi" }));
    expect(tusiDest.wineRule).toBe("required");
    expect(tusiDest.label).toContain("桑杰朵杰");

    const lamaDest = errandServeDestinationOf(mkState({ key: "lama", roomName: "喇嘛庙", hostName: "喇嘛庙住持" }));
    expect(lamaDest.wineRule).toBe("none");
    expect(lamaDest.label).toContain("喇嘛庙住持");
  });
});

describe("QZ-7.3 统一菜库交付流与零状态闸门", () => {
  it("从菜库拣三菜配一壶酒交差：扣菜库份数、扣背包酒、落已上席账并出江湖交菜日志", () => {
    const state = mkState({
      dishStore: [
        mkEntry(1, "手抓羊肉", { portions: 2, base: 86 }),
        mkEntry(2, "松茸土鸡汤", { portions: 1, base: 88 }),
        mkEntry(3, "青稞酥饼", { portions: 1, base: 84 }),
      ],
      inv: [{ name: "青稞酒" }, { name: "鱼定村野葱" }],
    });
    const dest = errandServeDestinationOf(state);
    const out = dest.settle(state, [
      { seq: 1, wine: "青稞酒" },
      { seq: 2 },
      { seq: 3 },
    ]);
    expect(Object.keys(out.changes).length).toBeGreaterThan(0);
    const after = apply(state, out);
    // 菜库份数扣减：seq 1 剩 1 份，seq 2/3 归零离库
    const store = readStove(after.varTree).dishStore;
    expect(store.map((d) => [d.seq, d.portions])).toEqual([[1, 1]]);
    // 酒水消耗，非酒物品保留
    expect(after.inv).toEqual([{ name: "鱼定村野葱" }]);
    // 差事已上席记录
    expect(after.varTree.世界.请厨差事.active.delivered).toMatchObject({
      dishes: ["手抓羊肉", "松茸土鸡汤", "青稞酥饼"],
      wine: "青稞酒",
      delegate: false,
      fromDishStore: true,
    });
    expect(after.time).toBe(state.time + 1);
    expect(out.logs[0].text).toContain("菜库拣菜上席");
    expect(out.logs[0].text).toContain("手抓羊肉");
    expect(out.payoutPreview.pay).toBeGreaterThan(0);
  });

  it("零状态守卫：不足三道、菜库份数不够、缺酒、非酒伪装、异地均零写入", () => {
    const state = mkState({
      dishStore: [
        mkEntry(1, "清炒野葱", { portions: 1 }),
        mkEntry(2, "青稞饼", { portions: 1 }),
        mkEntry(3, "酸菜汤", { portions: 1 }),
      ],
      inv: [{ name: "青稞酒" }, { name: "酒曲", tags: ["酒"] }],
    });
    const dest = errandServeDestinationOf(state);

    // 不足三道
    expect(dest.settle(state, [{ seq: 1, wine: "青稞酒" }, { seq: 2 }]).changes).toEqual({});
    // 重复选单份菜导致份数不够
    expect(dest.settle(state, [{ seq: 1, wine: "青稞酒" }, { seq: 1 }, { seq: 2 }]).changes).toEqual({});
    // 缺酒
    expect(dest.settle(state, [{ seq: 1 }, { seq: 2 }, { seq: 3 }]).changes).toEqual({});
    // 酒曲不算席酒
    expect(dest.settle(state, [{ seq: 1, wine: "酒曲" }, { seq: 2 }, { seq: 3 }]).changes).toEqual({});
    // 异地不可交差
    const away = { ...state, room: { name: "鱼定村", npcs: [] } };
    expect(dest.settle(away, [{ seq: 1, wine: "青稞酒" }, { seq: 2 }, { seq: 3 }]).changes).toEqual({});
  });

  it("喇嘛庙素席去处（wineRule=none）：带酒拒收；不配酒可素交且荤菜判犯忌", () => {
    const lamaState = mkState({
      key: "lama",
      roomName: "喇嘛庙",
      hostName: "喇嘛庙住持",
      dishStore: [
        mkEntry(1, "素炒野葱", { materials: ["鱼定村野葱"], base: 85 }),
        mkEntry(2, "清炖牦牛", { materials: ["牦牛腱子肉"], base: 85 }),
        mkEntry(3, "青稞素饼", { materials: ["鱼定村野葱"], base: 85 }),
      ],
      inv: [{ name: "青稞酒" }],
    });
    const dest = errandServeDestinationOf(lamaState);
    // 配酒直接拒绝
    const withWine = dest.settle(lamaState, [{ seq: 1, wine: "青稞酒" }, { seq: 2 }, { seq: 3 }]);
    expect(withWine.changes).toEqual({});
    expect(withWine.logs[0].text).toContain("素席不可配酒");

    // 不配酒交菜：酒留在背包，荤菜触发犯忌
    const vegRes = dest.settle(lamaState, [{ seq: 1 }, { seq: 2 }, { seq: 3 }]);
    const after = apply(lamaState, vegRes);
    expect(after.inv).toEqual([{ name: "青稞酒" }]);
    expect(after.varTree.世界.请厨差事.active.delivered.offendedNames).toContain("喇嘛庙住持");
    expect(vegRes.logs[0].text).toContain("犯忌");
    expect(vegRes.payoutPreview).toMatchObject({ tier: "犯忌", pay: 0, rep: -5 });
  });

  it("余味在座且菜库三菜分三线配酒：通过请厨上菜去处同步触发大阵仗定星", () => {
    const state = mkState({
      extraNpcs: [{ name: "余味" }],
      dishStore: [
        mkEntry(1, "烤全羊", { base: 92 }),
        mkEntry(2, "松茸汤", { base: 92 }),
        mkEntry(3, "酥饼", { base: 92 }),
      ],
      inv: [{ name: "青稞酒", quality: "蓝" }],
    });
    const dest = errandServeDestinationOf(state);
    const out = dest.settle(state, [{ seq: 1, wine: "青稞酒" }, { seq: 2 }, { seq: 3 }]);
    const after = apply(state, out);
    expect(after.varTree.世界.灶艺?.余味星?.tier).toBeGreaterThanOrEqual(1);
    expect(out.logs.some((l) => l.text.includes("大阵仗定星"))).toBe(true);
  });
});

describe("QZ-7.3 江湖中文文案（东家点菜 / 差事交菜 / 赏罚反馈）", () => {
  it("东家点菜文案按土司府、喇嘛庙、酒楼各具江湖韵味且无年龄措辞", () => {
    const tusi = errandOrderCopy(publisherByKey("tusi"));
    const lama = errandOrderCopy(publisherByKey("lama"));
    const inn = errandOrderCopy(ERRAND_PUBLISHERS.find((p) => p.kind === "酒楼"));

    expect(tusi.orderLine).toContain("桑杰朵杰");
    expect(tusi.wineNote).toContain("席酒");
    expect(lama.orderLine).toContain("素");
    expect(lama.wineNote).toContain("免酒");
    expect(lama.tabooNote).toContain("荤腥");
    expect(inn.orderLine).toContain("掌勺");

    for (const c of [tusi, lama, inn]) {
      const joined = `${c.heading}${c.orderLine}${c.wineNote}${c.tabooNote}`;
      expect(joined).not.toMatch(/\d+岁|年方|芳龄|豆蔻|花甲|古稀/);
    }
  });

  it("交菜与赏罚文案覆盖上席、合席、将就、砸席、犯忌五档及西蜀灶王加成", () => {
    const p = publisherByKey("tusi");
    const samples = [
      { avg: 88, offendedNames: [], expectTier: "上席", expectWord: "抚掌" },
      { avg: 70, offendedNames: [], expectTier: "合席", expectWord: "颔首" },
      { avg: 50, offendedNames: [], expectTier: "将就", expectWord: "皱眉" },
      { avg: 25, offendedNames: [], expectTier: "砸席", expectWord: "推箸" },
      { avg: 90, offendedNames: ["桑杰朵杰"], expectTier: "犯忌", expectWord: "拂袖" },
    ];
    for (const s of samples) {
      const dCopy = errandDeliverCopy({
        publisher: p,
        dishes: ["手抓羊肉", "松茸汤", "青稞酥饼"],
        wineName: "青稞酒",
        avg: s.avg,
        offendedNames: s.offendedNames,
        fromDishStore: true,
      });
      expect(dCopy.tier).toBe(s.expectTier);
      expect(dCopy.logLine).toContain("菜库拣菜上席");

      const payout = errandPayout(p, { roundAvg: s.avg, offendedNames: s.offendedNames }, { zaowang: true });
      const rCopy = errandRewardCopy({
        publisher: p,
        payout,
        delivered: { offendedNames: s.offendedNames },
        zaowang: true,
      });
      expect(rCopy.verdict).toContain(s.expectWord);
      expect(rCopy.logLine).toContain(s.expectTier);
      if (payout.rep > 0) {
        expect(rCopy.verdict).toContain("西蜀灶王");
      }
    }
    expect(ZAOWANG_FLAG).toBeTruthy();
  });

  it("确认差事 id 与周次常量未偏离原口径", () => {
    expect(tusiId).toBe("tusi_w2");
    expect(lamaId).toBe("lama_w2");
  });
});
