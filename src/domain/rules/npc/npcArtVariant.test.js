import { describe, expect, it } from "vitest";
import { NPC_ART_VARIANTS } from "../../data/art/artManifest.js";
import { SOLAR_TERMS } from "../clapboard/diegeticState.js";
import {
  DUODUO_BIRTHDAY_DOY,
  npcArtVariantContext,
  npcArtVariantKey,
  solarTermOfDay,
} from "./npcArtVariant.js";

const DUO = "元朵朵";
const DAY = 24;

const ctx = (over = {}) => ({
  hour: 14,
  dayOfYear: 1,
  term: "立春",
  affection: 0,
  money: 50,
  isActiveCompanion: false,
  override: null,
  ...over,
});

const state = (over = {}) => ({
  time: 0,
  char: { money: 50 },
  varTree: {},
  companionState: {},
  ...over,
});

describe("npcArtVariantKey · 元朵朵", () => {
  it("未登记变体表的 NPC 永远挑不到变体", () => {
    expect(npcArtVariantKey("卓玛", ctx())).toBeNull();
    expect(npcArtVariantKey("卓玛", ctx({ override: "盛唐" }))).toBeNull();
  });

  it("默认层按节气挑：二十四键与 SOLAR_TERMS 一一对应", () => {
    for (const term of SOLAR_TERMS) {
      expect(npcArtVariantKey(DUO, ctx({ term })), term).toBe(term);
    }
  });

  it("显式指定（剧情/调试写 角色.立绘）最优先，未登记的键被忽略", () => {
    expect(npcArtVariantKey(DUO, ctx({ override: "盛唐" }))).toBe("盛唐");
    expect(npcArtVariantKey(DUO, ctx({ override: "不存在的键" }))).toBe("立春");
  });

  it("生辰日换生辰装，优先级高于一切情境", () => {
    const c = ctx({ dayOfYear: DUODUO_BIRTHDAY_DOY, affection: 90, money: 500, isActiveCompanion: true });
    expect(npcArtVariantKey(DUO, c)).toBe("生辰");
  });

  it("子夜深更 + 过亲密门槛 → 深夜温柔；门槛不够仍走节气", () => {
    expect(npcArtVariantKey(DUO, ctx({ hour: 0, affection: 40 }))).toBe("深夜温柔");
    expect(npcArtVariantKey(DUO, ctx({ hour: 23, affection: 40 }))).toBe("深夜温柔");
    expect(npcArtVariantKey(DUO, ctx({ hour: 4, affection: 40 }))).toBe("深夜温柔");
    expect(npcArtVariantKey(DUO, ctx({ hour: 0, affection: 39 }))).toBe("立春");
  });

  it("清晨 + 过亲密门槛 → 男友衣", () => {
    expect(npcArtVariantKey(DUO, ctx({ hour: 7, affection: 40 }))).toBe("男友衣");
    expect(npcArtVariantKey(DUO, ctx({ hour: 11, affection: 40 }))).toBe("立春");
  });

  it("朵朵挂上出战位 → 游侠（但不压子夜/清晨的亲昵装）", () => {
    expect(npcArtVariantKey(DUO, ctx({ isActiveCompanion: true }))).toBe("游侠");
    expect(npcArtVariantKey(DUO, ctx({ isActiveCompanion: true, hour: 2, affection: 40 }))).toBe("深夜温柔");
  });

  it("囊中羞涩 → 一贫如洗；囊中肥实 → 第一桶金；好感顶格 → 夸聪明", () => {
    expect(npcArtVariantKey(DUO, ctx({ money: 4 }))).toBe("一贫如洗");
    expect(npcArtVariantKey(DUO, ctx({ money: 5 }))).toBe("立春");
    expect(npcArtVariantKey(DUO, ctx({ money: 100 }))).toBe("第一桶金");
    expect(npcArtVariantKey(DUO, ctx({ money: 50, affection: 80 }))).toBe("夸聪明");
    expect(npcArtVariantKey(DUO, ctx({ money: 50, affection: 79 }))).toBe("立春");
  });
});

describe("npcArtVariantContext · state 取数", () => {
  it("time 折算时辰与年日，节气与 diegeticState 同算法", () => {
    // 第 1 天上午 → 立春；第 346 天（大寒窗口）子时 → 大寒
    expect(npcArtVariantContext(DUO, state({ time: 10 })).term).toBe("立春");
    const late = npcArtVariantContext(DUO, state({ time: 345 * DAY + 1 }));
    expect(late.term).toBe("大寒");
    expect(late.dayOfYear).toBe(346);
    expect(late.hour).toBe(1);
    expect(solarTermOfDay(1)).toBe("立春");
    expect(solarTermOfDay(360)).toBe("大寒");
    expect(solarTermOfDay(361)).toBe("立春");
  });

  it("好感度/银两/显式指定/出战位都读得到", () => {
    const s = state({
      char: { money: 120 },
      varTree: { 角色: { 元朵朵: { 好感度: 55, 立绘: "军装" } } },
      companionState: { adv_duo: { unlocked: true, active: true, data: { name: "元朵朵" }, label: "元朵朵" } },
    });
    const c = npcArtVariantContext(DUO, s);
    expect(c.affection).toBe(55);
    expect(c.money).toBe(120);
    expect(c.override).toBe("军装");
    expect(c.isActiveCompanion).toBe(true);
    expect(npcArtVariantKey(DUO, c)).toBe("军装");
  });
});

describe("变体表与 SOLAR_TERMS 对齐", () => {
  it("二十四节气每个都有对应变体键", () => {
    for (const term of SOLAR_TERMS) expect(NPC_ART_VARIANTS[DUO][term], term).toBeTruthy();
  });
});
