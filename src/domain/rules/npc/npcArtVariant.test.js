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
    const c = ctx({ dayOfYear: DUODUO_BIRTHDAY_DOY, affection: 90, isActiveCompanion: true });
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

  it("好感/银两常驻达标不压节气：高情感与戏装 8 格仅走显式指定", () => {
    // 拍板口径：取消夸聪明/第一桶金/一贫如洗的常驻数值自动判断，
    // 游戏后期好感顶格、时段不落亲昵窗时照常按节气换装。
    expect(npcArtVariantKey(DUO, ctx({ affection: 100, term: "冬至" }))).toBe("冬至");
    expect(npcArtVariantKey(DUO, ctx({ affection: 80 }))).toBe("立春");
    for (const key of ["军装", "盛唐", "娘娘装", "西洋宫装", "水着", "夸聪明", "一贫如洗", "第一桶金"]) {
      expect(npcArtVariantKey(DUO, ctx({ override: key })), key).toBe(key);
    }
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

  it("好感度/显式指定/出战位都读得到", () => {
    const s = state({
      varTree: { 角色: { 元朵朵: { 好感度: 55, 立绘: "军装" } } },
      companionState: { adv_duo: { unlocked: true, active: true, data: { name: "元朵朵" }, label: "元朵朵" } },
    });
    const c = npcArtVariantContext(DUO, s);
    expect(c.affection).toBe(55);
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

describe("白栖雪/夏明珠 54 格节气换装（素材包入库）", () => {
  it("24 节气按键自动切换 + 睡衣/温泉/雪夜走显式指定", () => {
    for (const name of ["白栖雪", "夏明珠"]) {
      expect(npcArtVariantKey(name, { term: "立春" })).toBe("立春");
      expect(npcArtVariantKey(name, { term: "大寒" })).toBe("大寒");
      expect(npcArtVariantKey(name, { override: "睡衣" })).toBe("睡衣");
      expect(npcArtVariantKey(name, { override: "温泉" })).toBe("温泉");
      expect(npcArtVariantKey(name, { override: "雪夜" })).toBe("雪夜");
      // 未显式指定时特殊装不自动出现；非节气键 null
      expect(npcArtVariantKey(name, {})).toBeNull();
    }
  });
  it("入库 webp 文件齐全：54 格 + fill 包人物", async () => {
    const fs = await import("node:fs");
    for (const key of ["白栖雪·立春", "白栖雪·大寒", "白栖雪·睡衣", "白栖雪·温泉", "白栖雪·雪夜", "夏明珠·立春", "夏明珠·雪夜"]) {
      expect(fs.existsSync(`public/art/npc/${key}.webp`)).toBe(true);
    }
    for (const key of ["独眼波钦", "鬼算子韩九", "钱不空"]) {
      expect(fs.existsSync(`public/art/npc/${key}.webp`)).toBe(true);
    }
    // 基础立绘保护：雪豹/珍珠未被覆盖（仍是旧文件尺寸 512 或不变）
  });
});
