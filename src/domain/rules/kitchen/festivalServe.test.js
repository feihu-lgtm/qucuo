// 起灶统一 W3-1（QZ-7.1）盛事掌勺上席专项单测：
// 覆盖统一上菜去处契约、菜库 dishStore 扣减、评分三式与忌口/配酒/心愿、三巡落账与拒闸零状态、江湖气文案与提示词质量。
import { describe, it, expect } from "vitest";
import {
  FESTIVAL_SERVE_KEY,
  FESTIVAL_SERVE_LABEL,
  FESTIVAL_MAX_FOOD,
  FESTIVAL_BANQUET_ROUNDS,
  FESTIVAL_WINE_BONUS,
  FESTIVAL_OFFEND_ETIQUETTE_COST,
  FESTIVAL_OFFEND_FAVOR_PENALTY,
  FESTIVAL_WINE_TABOO_PENALTY,
  FESTIVAL_ROUND_LABELS,
  FESTIVAL_SERVE_DESTINATION,
  FESTIVAL_SERVE_DESTINATION_VALID,
  makeFestivalServeDestination,
  resolveActiveFestival,
  extractFestivalDiners,
  scoreFestivalRound,
  composeDinerCritique,
  formatFestivalServeFacts,
} from "./festivalServe.js";
import { isServeDestination, readStove } from "./qizaoLedger.js";
import { validateServeSelection, servePanelView } from "../../../store/kitchen/serveView.js";
import "../prompt/calls/beatCalls.js";
import { getPromptDef } from "../prompt/registry.js";

const BANNED_CLICHES = ["系统检测到", "恭喜您", "综上所述", "不仅如此", "让我们一起", "总而言之"];

const makeFestivalState = (over = {}) => ({
  time: 120,
  room: { name: "鱼定村" },
  inv: [{ name: "青稞酒", tags: ["酒水"], quality: "白" }],
  char: { money: 50 },
  varTree: {
    世界: {
      驻灶: {
        atStove: true,
        service: "open",
        queue: [],
        dishStore: [
          { seq: 1, name: "清汤白菜", materials: ["白菜"], techniqueId: "炖", flavorId: "qingdan", base: 78, portions: 2 },
          { seq: 2, name: "红烧藏香猪", materials: ["藏香猪肉", "花椒"], techniqueId: "炒", flavorId: "mala", base: 82, portions: 1 },
          { seq: 3, name: "酥油茶羹", materials: ["酥油"], techniqueId: "炖", flavorId: "tian", base: 88, portions: 2 },
        ],
        wishes: { 扎西: "想吃一口清淡炖白菜" },
        roundLog: [],
      },
      盛事: {
        wedding_yuding_1: {
          status: "running",
          cast: {
            kind: "wedding",
            district: "鱼定村",
            coupleNames: ["扎西", "卓玛"],
            guests: ["老孙"],
          },
          meters: { 礼数: 60, 喜气: 55 },
          banquet: { round: 0, mark: 0, history: [] },
        },
      },
    },
    角色: {
      扎西: { 好感度: 30 },
      卓玛: { 好感度: 35 },
      老孙: { 好感度: 40 },
    },
  },
  ...over,
});

describe("盛事掌勺上席 · 统一上菜去处契约", () => {
  it("通过 isServeDestination 校验且字段对齐契约", () => {
    expect(FESTIVAL_SERVE_DESTINATION_VALID).toBe(true);
    expect(isServeDestination(FESTIVAL_SERVE_DESTINATION)).toBe(true);
    expect(isServeDestination(makeFestivalServeDestination({ ceremonyId: "wedding_yuding_1" }))).toBe(true);
    expect(FESTIVAL_SERVE_DESTINATION).toMatchObject({
      key: FESTIVAL_SERVE_KEY,
      label: FESTIVAL_SERVE_LABEL,
      maxFood: FESTIVAL_MAX_FOOD,
      wineRule: "optional",
    });
    expect(FESTIVAL_ROUND_LABELS).toHaveLength(FESTIVAL_BANQUET_ROUNDS);
  });

  it("兼容统一 serveView（validateServeSelection 与 servePanelView）", () => {
    const st = makeFestivalState();
    expect(validateServeSelection(FESTIVAL_SERVE_DESTINATION, [{ seq: 1, wine: "青稞酒" }], st)).toEqual({
      ok: true,
      reason: null,
    });
    const view = servePanelView(st, FESTIVAL_SERVE_DESTINATION);
    expect(view.destination).toMatchObject({
      key: FESTIVAL_SERVE_KEY,
      label: FESTIVAL_SERVE_LABEL,
      maxFood: 3,
      wineRule: "optional",
    });
    expect(view.dishes).toHaveLength(3);
  });
});

describe("盛事定位与同桌宾客提取", () => {
  it("自动匹配本地在办盛事，跳过厨艺大赛与跑马会期", () => {
    const st = makeFestivalState();
    st.varTree.世界.盛事 = {
      cookoff_1: { status: "running", cast: { kind: "cookoff", district: "鱼定村" } },
      paoma_1: { status: "running", cast: { kind: "paoma", district: "鱼定村" } },
      shou_1: { status: "running", cast: { kind: "shou", district: "鱼定村", protagonist: "老孙" } },
    };
    const res = resolveActiveFestival(st);
    expect(res.ok).toBe(true);
    expect(res.id).toBe("shou_1");
  });

  it("同桌宾客去重并关联据点驻场档案", () => {
    const st = makeFestivalState();
    const diners = extractFestivalDiners(st.varTree.世界.盛事.wedding_yuding_1, "鱼定村");
    expect(diners.map((d) => d.name)).toEqual(["扎西", "卓玛", "老孙"]);
  });
});

describe("评分三式、心愿、配酒与忌口判定", () => {
  it("评分三式叠心愿与配酒加分；僧人配酒或见荤腥触发犯忌扣分", () => {
    const lines = [
      {
        dish: { seq: 1, name: "清汤白菜", materials: ["白菜"], techniqueId: "炖", flavorId: "qingdan", base: 75 },
        wine: { name: "青稞酒", index: 0 },
      },
    ];
    const diners = [
      { name: "扎西", npc: { name: "扎西", likes: "喜清淡炖品" } },
      { name: "铁莲和尚", npc: { name: "铁莲和尚", title: "喇嘛庙住持", likes: "素斋" } },
    ];
    const scored = scoreFestivalRound(lines, diners, { 扎西: "想吃一口清淡炖白菜" });
    const zhaxi = scored.perDiner.find((d) => d.name === "扎西");
    const monk = scored.perDiner.find((d) => d.name === "铁莲和尚");

    // 扎西：75 + 味型5 + 技法3 + 心愿(清淡5+炖3+白菜4 => 封顶10) + 配酒5 = 98
    expect(zhaxi.dishScores[0].score).toBe(75 + 5 + 3 + 10 + FESTIVAL_WINE_BONUS);
    expect(zhaxi.offended).toBe(false);
    expect(scored.fulfilledWishes).toContain("扎西");

    // 铁莲和尚：配酒犯酒忌 -15
    expect(monk.offended).toBe(true);
    expect(monk.dishScores[0].score).toBe(75 - FESTIVAL_WINE_TABOO_PENALTY);
    expect(scored.offendedNames).toEqual(["铁莲和尚"]);
  });
});

describe("盛事掌勺上席完整结算与拒闸零状态", () => {
  it("正常上席：扣菜库份数与配酒、销心愿、推三巡账、更新礼数/口碑与好感、记 roundLog", () => {
    const st = makeFestivalState();
    const out = FESTIVAL_SERVE_DESTINATION.settle(st, [
      { seq: 1, wine: "青稞酒" },
      { seq: 2 },
    ]);

    expect(out.changes.time).toBe(121);
    expect(out.round).toBe(1);
    expect(out.served).toHaveLength(2);
    expect(out.critiques).toHaveLength(3);
    expect(out.facts).toContain("头巡");
    expect(out.facts).toContain("清汤白菜");

    const nextVt = out.changes.varTree(st.varTree);
    const stove = readStove(nextVt);
    // seq 1 原 2 份 -> 剩 1 份；seq 2 原 1 份 -> 扣尽除名
    expect(stove.dishStore.find((d) => d.seq === 1)?.portions).toBe(1);
    expect(stove.dishStore.find((d) => d.seq === 2)).toBeUndefined();
    // 心愿已了销账
    expect(stove.wishes.扎西).toBeUndefined();
    // roundLog 入账
    expect(stove.roundLog).toHaveLength(1);
    expect(stove.roundLog[0]).toMatchObject({
      destination: FESTIVAL_SERVE_KEY,
      ceremonyId: "wedding_yuding_1",
      round: 1,
      dishes: ["清汤白菜", "红烧藏香猪"],
      wines: ["青稞酒"],
    });

    // 盛事三巡账与计量条推进
    const feast = nextVt.世界.盛事.wedding_yuding_1;
    expect(feast.banquet.round).toBe(1);
    expect(feast.banquet.mark).toBe(2);
    expect(feast.banquet.history).toHaveLength(1);
    expect(feast.meters.喜气).toBeGreaterThan(55);

    // 背包酒水扣减
    const nextInv = out.changes.inv(st.inv);
    expect(nextInv).toHaveLength(0);

    // 宾客好感上涨
    expect(nextVt.角色.扎西.好感度).toBeGreaterThan(30);
  });

  it("犯忌结算：扣礼数与犯忌宾客好感，点评点破忌口", () => {
    const st = makeFestivalState();
    st.varTree.世界.盛事.wedding_yuding_1.cast.guests = ["铁莲和尚"];
    st.varTree.角色.铁莲和尚 = { 好感度: 30 };

    const out = FESTIVAL_SERVE_DESTINATION.settle(st, [{ seq: 2 }]);
    expect(out.offendedNames).toContain("铁莲和尚");
    const nextVt = out.changes.varTree(st.varTree);
    expect(nextVt.世界.盛事.wedding_yuding_1.meters.礼数).toBe(60 - FESTIVAL_OFFEND_ETIQUETTE_COST);
    expect(nextVt.角色.铁莲和尚.好感度).toBe(30 - FESTIVAL_OFFEND_FAVOR_PENALTY);
    const monkCritique = out.critiques.find((c) => c.guest === "铁莲和尚");
    expect(monkCritique?.text).toMatch(/戒荤戒酒|动不得|忌口/);
  });

  it("各类拒闸均返回零状态（无盛事/异地/三巡已满/空拣/超上限/份数不够/非酒水）", () => {
    const cases = [
      () => {
        const s = makeFestivalState();
        s.varTree.世界.盛事 = {};
        return FESTIVAL_SERVE_DESTINATION.settle(s, [{ seq: 1 }]);
      },
      () => {
        const s = makeFestivalState({ room: { name: "锦官城" } });
        return makeFestivalServeDestination({ ceremonyId: "wedding_yuding_1" }).settle(s, [{ seq: 1 }]);
      },
      () => {
        const s = makeFestivalState();
        s.varTree.世界.盛事.wedding_yuding_1.banquet.round = FESTIVAL_BANQUET_ROUNDS;
        return FESTIVAL_SERVE_DESTINATION.settle(s, [{ seq: 1 }]);
      },
      () => FESTIVAL_SERVE_DESTINATION.settle(makeFestivalState(), []),
      () => FESTIVAL_SERVE_DESTINATION.settle(makeFestivalState(), [{ seq: 1 }, { seq: 1 }, { seq: 3 }, { seq: 3 }]),
      () => FESTIVAL_SERVE_DESTINATION.settle(makeFestivalState(), [{ seq: 2 }, { seq: 2 }]),
      () => {
        const s = makeFestivalState({ inv: [{ name: "粗布麻衣", category: "armor" }] });
        return FESTIVAL_SERVE_DESTINATION.settle(s, [{ seq: 1, wine: "粗布麻衣" }]);
      },
    ];
    for (const run of cases) {
      const out = run();
      expect(out.changes).toEqual({});
      expect(out.logs[0]?.t).toBe("err");
    }
  });
});

describe("江湖气文案、宾客点评与上席提示词质量", () => {
  it("不同档位与脾性的宾客点评自然有烟火气，不含机械模板词", () => {
    const samples = [
      composeDinerCritique({
        name: "段惊风",
        npc: { archetype: "fierce" },
        avg: 94,
        offended: false,
        wishHit: false,
        bestDish: { name: "红烧藏香猪", flavorId: "mala", wine: "青稞酒" },
      }, { roundIndex: 0, ceremonyLabel: "喜宴" }),
      composeDinerCritique({
        name: "苏清婉",
        npc: { archetype: "gentle" },
        avg: 80,
        offended: false,
        wishHit: true,
        bestDish: { name: "清汤白菜", flavorId: "qingdan", wine: null },
      }, { roundIndex: 1, ceremonyLabel: "寿宴" }),
      composeDinerCritique({
        name: "老孙",
        npc: { archetype: "calm" },
        avg: 65,
        offended: false,
        wishHit: false,
        bestDish: { name: "酥油茶羹", flavorId: "tian", wine: null },
      }, { roundIndex: 2, ceremonyLabel: "满月席" }),
      composeDinerCritique({
        name: "阿甲",
        npc: { archetype: "proud" },
        avg: 48,
        offended: false,
        wishHit: false,
        bestDish: { name: "清汤白菜", flavorId: "qingdan", wine: null },
      }, { roundIndex: 0, ceremonyLabel: "开业宴" }),
    ];

    for (const text of samples) {
      expect(text).toContain("「");
      expect(text).toContain("」");
      for (const bad of BANNED_CLICHES) {
        expect(text).not.toContain(bad);
      }
    }
  });

  it("formatFestivalServeFacts 汇总事实完整且无模板腔", () => {
    const facts = formatFestivalServeFacts({
      district: "鱼定村",
      ceremonyLabel: "喜宴",
      roundIndex: 2,
      lines: [{ dish: { name: "酥油茶羹", techniqueId: "炖" }, wine: { name: "青稞酒" } }],
      scored: {
        perDiner: [{ name: "老孙", avg: 88, offended: false }],
        roundAvg: 88,
        band: { label: "上品" },
        meterDelta: 8,
        offendedNames: [],
      },
      critiques: [{ guest: "老孙", text: "老孙尝罢「酥油茶羹」连连点头「温润清甜拿捏得准，趁热吃最见功力。」" }],
      secondMeterKey: "喜气",
    });
    expect(facts).toContain("压轴三巡");
    expect(facts).toContain("酥油茶羹");
    expect(facts).toContain("佐青稞酒");
    for (const bad of BANNED_CLICHES) {
      expect(facts).not.toContain(bad);
    }
  });

  it("festivalBanquet.beat 提示词已注册、遵循「」直引规范且严禁说教模板词", () => {
    const callDef = getPromptDef("call", "festivalBanquet.beat");
    const sysDef = getPromptDef("block", "festivalBanquet.beat.sys");
    const userDef = getPromptDef("block", "festivalBanquet.beat.user");
    expect(callDef).toBeTruthy();
    expect(callDef.blocks).toEqual(["festivalBanquet.beat.sys", "festivalBanquet.beat.user"]);

    const sysText = sysDef.text({});
    expect(sysText).toContain("烟火气");
    expect(sysText).toContain("直角引号「」");
    expect(sysText).toContain("禁无引号逗号转述");
    expect(sysText).toContain("说教");

    const userText = userDef.text({ beat: { scene: "鱼定村", prompt: "头巡上席：清汤白菜" } });
    expect(userText).toContain("场景：鱼定村");
    expect(userText).toContain("系统事实：头巡上席：清汤白菜");
  });
});
