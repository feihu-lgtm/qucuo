import { describe, expect, it } from "vitest";
import { NPC_ART_PRIVATE_VARIANTS, NPC_ART_VARIANTS } from "../../data/art/artManifest.js";
import { SOLAR_TERMS } from "../clapboard/diegeticState.js";
import { upcomingNpcBirthdays } from "../letters/festivalCalendar.js";
import {
  DUODUO_BIRTHDAY_DOY,
  SUTANG_BIRTHDAY_DOY,
  dailyOutfitCandidates,
  dailyOutfitKey,
  dawnOutfitKeyOf,
  isPrivateMoment,
  npcArtVariantContext,
  npcArtVariantKey,
  privateVariantKeyOf,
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

  it("逐日层只在 {当前节气服, 常服} 里挑，全窗口不跨节气", () => {
    // 立春窗口 15 天（doy 1-15）：每天的结果只能是 立春 服或常服(null)。
    for (let d = 1; d <= 15; d += 1) {
      for (const mood of ["如常", "顺心", "不痛快", "动怒"]) {
        const pick = npcArtVariantKey(DUO, ctx({ dayOfYear: d, term: "立春", moodDawn: mood }));
        expect(["立春", null], `doy=${d} mood=${mood}`).toContain(pick);
      }
    }
    // 相邻 15 天窗口（雨水）同理，立春服绝不跨窗出现。
    for (let d = 16; d <= 30; d += 1) {
      const pick = npcArtVariantKey(DUO, ctx({ dayOfYear: d, term: "雨水", moodDawn: "如常" }));
      expect(["雨水", null], `doy=${d}`).toContain(pick);
    }
  });

  it("主人口径定版：已盖章当日恒定——重复调用、存档深拷贝往返、当日心账刷满 16 条都不换衣", () => {
    const stampedKey = "立春";
    const s = state({
      time: 24 * 12 + 10, // 第 13 天，立春窗口内
      varTree: { 角色: { 元朵朵: { 好感度: 30,
        心账: [{ tag: "恩", summary: "搭话投机", turn: 200 }],
        开盘衣: { day: 13, key: stampedKey, prevKey: null, mood: "顺心" } } } },
    });
    const a = npcArtVariantKey(DUO, npcArtVariantContext(DUO, s));
    expect(a).toBe(stampedKey);
    expect(npcArtVariantKey(DUO, npcArtVariantContext(DUO, s))).toBe(a);
    expect(npcArtVariantKey(DUO, npcArtVariantContext(DUO, JSON.parse(JSON.stringify(s))))).toBe(a); // 存档导出再导入
    // 当日心账刷满 16 条（把开盘依据截断挤出账本）+ 当日心情翻脸：已盖章不重算。
    const flooded = {
      ...s,
      varTree: { 角色: { 元朵朵: { ...s.varTree.角色.元朵朵,
        心账: Array.from({ length: 20 }, (_, i) => ({ tag: "怨", summary: `当日新账${i}`, turn: 24 * 12 + 1 + i })),
        生气状态: { active: true, reason: "被调侃嫁妆" } } } },
    };
    expect(npcArtVariantContext(DUO, flooded).moodDawn).toBe("动怒"); // 回退口径确实已被截断搅动
    expect(npcArtVariantKey(DUO, npcArtVariantContext(DUO, flooded))).toBe(stampedKey); // 章不动
  });

  it("无章回退与盖章同式：开盘心情散列选衣，昨日章 key 消重样", () => {
    const s = state({
      time: 24 * 40 + 10,
      varTree: { 角色: { 元朵朵: { 好感度: 30,
        心账: [{ tag: "恩", summary: "赠核桃糕", turn: 300 }],
        开盘衣: { day: 40, key: "立春", prevKey: null, mood: "如常" } } } },
    });
    // day 41 未盖章：回退按开盘心情（turn 300 < dayStart 960）顺心现算，并与昨日实穿(立春)消重样。
    const c = npcArtVariantContext(DUO, s);
    expect(c.moodDawn).toBe("顺心");
    expect(c.outfit.day).toBe(40);
    expect(dawnOutfitKeyOf(DUO, dailyOutfitCandidates(NPC_ART_VARIANTS[DUO], "立春"),
      { dayOfYear: c.dayOfYear, mood: "顺心", prevOutfit: "立春" }))
      .toBe(npcArtVariantKey(DUO, c));
  });

  it("心情参与选衣：四种开盘心情窗口内至少有一天衣不同；生气走动怒桶", () => {
    let moodChangesPick = false;
    for (let d = 1; d <= 15 && !moodChangesPick; d += 1) {
      const calm = npcArtVariantKey(DUO, ctx({ dayOfYear: d, term: "立春", moodDawn: "如常" }));
      const upset = npcArtVariantKey(DUO, ctx({ dayOfYear: d, term: "立春", moodDawn: "不痛快" }));
      if (calm !== upset) moodChangesPick = true;
    }
    expect(moodChangesPick).toBe(true);
    // 生气状态（沿用既有字段，不伪造情绪数据）开盘时进「动怒」桶。
    const sAngry = state({
      time: 24 * 3 + 8,
      varTree: { 角色: { 元朵朵: { 生气状态: { active: true, reason: "被调侃嫁妆" } } } },
    });
    expect(npcArtVariantContext(DUO, sAngry).moodDawn).toBe("动怒");
    expect(npcArtVariantKey(DUO, npcArtVariantContext(DUO, sAngry)))
      .toBe(npcArtVariantKey(DUO, ctx({ dayOfYear: 4, term: "立春", moodDawn: "动怒" })));
  });

  it("相邻日严格不重样（候选≥2，主人拍板）：固定心情逐日交替，任意心情切换也与昨日实穿不同——跨节气、跨年", () => {
    const cands = dailyOutfitCandidates(NPC_ART_VARIANTS[DUO], "立春");
    const MOODS = ["如常", "顺心", "不痛快", "动怒"];
    // 真实节奏一：一天一个开盘心情、心情不变——逐日交替（「每天不一样」的硬要求）。
    let worn;
    const fixed = [];
    for (let d = 1; d <= 15; d += 1) {
      worn = dawnOutfitKeyOf(DUO, cands, { dayOfYear: d, mood: "如常", prevOutfit: worn });
      fixed.push(worn);
    }
    for (let i = 1; i < fixed.length; i += 1) {
      expect(fixed[i], `doy ${i + 1} 与前一日重样`).not.toBe(fixed[i - 1]);
    }
    expect(new Set(fixed).size).toBe(2);
    // 真实节奏二：昨日任意开盘心情（含一天内多次心情变化后的次日），今日任意心情——
    // 新章必 ≠ 昨日实穿。
    for (let d = 2; d <= 15; d += 1) {
      for (const mPrev of MOODS) {
        const yesterday = dawnOutfitKeyOf(DUO, cands, { dayOfYear: d - 1, mood: mPrev, prevOutfit: undefined });
        for (const m of MOODS) {
          const key = dawnOutfitKeyOf(DUO, cands, { dayOfYear: d, mood: m, prevOutfit: yesterday });
          expect(key, `doy=${d} ${mPrev}→${m}`).not.toBe(yesterday);
        }
      }
    }
    // 跨节气（立春末 → 雨水首）：候选换格仍不重样。
    const rainCands = dailyOutfitCandidates(NPC_ART_VARIANTS[DUO], "雨水");
    expect(dawnOutfitKeyOf(DUO, rainCands, { dayOfYear: 16, mood: "如常", prevOutfit: worn })).not.toBe(worn);
    // 跨年（大寒末日 doy 360 → 次年立春首日 doy 1）：章按绝对日签，doy 回环也相邻。
    const winterLast = dawnOutfitKeyOf(DUO, dailyOutfitCandidates(NPC_ART_VARIANTS[DUO], "大寒"),
      { dayOfYear: 360, mood: "如常", prevOutfit: worn });
    expect(dawnOutfitKeyOf(DUO, cands, { dayOfYear: 1, mood: "如常", prevOutfit: winterLast })).not.toBe(winterLast);
  });

  it("当日后续心情不换当日衣：日内恒定，新账落进次日开盘心情", () => {
    const stampedKey = null; // 常服
    const s = state({
      time: 24 * 41 + 12,
      varTree: { 角色: { 元朵朵: { 好感度: 30,
        开盘衣: { day: 42, key: stampedKey, prevKey: "立春", mood: "如常" },
        心账: [{ tag: "怨", summary: "当日拌嘴", turn: 24 * 41 + 6 }] } } },
    });
    const c = npcArtVariantContext(DUO, s);
    // 当日新账（turn ≥ dayStart）不进开盘心情——这就是「日内恒定」的机制面。
    expect(c.moodDawn).toBe("如常");
    expect(npcArtVariantKey(DUO, c)).toBe(stampedKey); // 已盖章：当日不重掷
    // 同一份新账在次日开盘（time 推进到 day 43）成为次日心情，驱动次日新章。
    const nextDay = npcArtVariantContext(DUO, state({ ...s, time: 24 * 42 + 8 }));
    expect(nextDay.moodDawn).toBe("不痛快");
  });

  it("显式指定（剧情/调试写 角色.立绘）最优先，未登记的键被忽略", () => {
    expect(npcArtVariantKey(DUO, ctx({ override: "盛唐" }))).toBe("盛唐");
    expect(npcArtVariantKey(DUO, ctx({ override: "不存在的键" }))).toBe(npcArtVariantKey(DUO, ctx({ term: "立春", mood: "如常" })));
  });

  it("显式指定私密键不绕过私密门：非私密按逐日层走，私密内放行", () => {
    expect(npcArtVariantKey(DUO, ctx({ override: "深夜温柔" }))).not.toBe("深夜温柔");
    expect(npcArtVariantKey(DUO, ctx({ override: "深夜温柔", privateNow: true }))).toBe("深夜温柔");
    expect(npcArtVariantKey(DUO, ctx({ override: "v3蒙眼3" }))).not.toBe("v3蒙眼3");
    expect(npcArtVariantKey(DUO, ctx({ override: "v3蒙眼3", privateNow: true }))).toBe("v3蒙眼3");
  });

  it("生辰日换生辰装，优先级高于一切情境", () => {
    const c = ctx({ dayOfYear: DUODUO_BIRTHDAY_DOY, affection: 90, isActiveCompanion: true });
    expect(npcArtVariantKey(DUO, c)).toBe("生辰");
  });

  it("公开深夜/高好感不再出深夜温柔：实际私密心账才放行", () => {
    // 用户实测场景：子夜、好感 49（过亲密门槛）、村口公开场合——旧版直接换深夜温柔。
    for (const hour of [0, 2, 23]) {
      expect(npcArtVariantKey(DUO, ctx({ hour, affection: 49 })), `hour=${hour}`).not.toBe("深夜温柔");
    }
    expect(NPC_ART_PRIVATE_VARIANTS[DUO]).toContain(npcArtVariantKey(DUO, ctx({ hour: 0, affection: 49, privateNow: true })));
    // 场景驱动：私密标记只来自真实闺房心账（好感不足时只可能是凭卡强开），衣随场景走。
    expect(NPC_ART_PRIVATE_VARIANTS[DUO]).toContain(npcArtVariantKey(DUO, ctx({ hour: 14, affection: 5, privateNow: true })));
  });

  it("清晨 + 过亲密门槛 → 男友衣", () => {
    expect(npcArtVariantKey(DUO, ctx({ hour: 7, affection: 40 }))).toBe("男友衣");
    expect(npcArtVariantKey(DUO, ctx({ hour: 11, affection: 40 }))).not.toBe("男友衣");
  });

  it("朵朵挂上出战位 → 游侠（但不压私密亲昵装）", () => {
    expect(npcArtVariantKey(DUO, ctx({ isActiveCompanion: true }))).toBe("游侠");
    expect(NPC_ART_PRIVATE_VARIANTS[DUO]).toContain(npcArtVariantKey(DUO, ctx({ isActiveCompanion: true, privateNow: true })));
  });

  it("好感/银两常驻达标不压逐日层：高情感与戏装 8 格仅走显式指定", () => {
    // 拍板口径：取消夸聪明/第一桶金/一贫如洗的常驻数值自动判断，
    // 游戏后期好感顶格、时段不落亲昵窗时照常逐日换装。
    expect(npcArtVariantKey(DUO, ctx({ affection: 100, term: "冬至" })))
      .toBe(npcArtVariantKey(DUO, ctx({ term: "冬至", mood: "如常" })));
    for (const key of ["军装", "盛唐", "娘娘装", "西洋宫装", "水着", "夸聪明", "一贫如洗", "第一桶金"]) {
      expect(npcArtVariantKey(DUO, ctx({ override: key })), key).toBe(key);
    }
  });

  it("私密场景随机抽私密立绘：不分档位（常服/lite/v3 同 seed 同图）、同 seed 稳定、换 seed 会变", () => {
    // 非私密：私密池整格跳过，落回逐日层（立春窗口内只会是 立春服/常服）。
    expect(["立春", null]).toContain(npcArtVariantKey(DUO, ctx({ artTier: "v3" })));
    const seed = "scene-1";
    const k = npcArtVariantKey(DUO, ctx({ privateNow: true, privateSeed: seed }));
    expect(NPC_ART_PRIVATE_VARIANTS[DUO]).toContain(k);
    expect(npcArtVariantKey(DUO, ctx({ privateNow: true, privateSeed: seed }))).toBe(k);
    expect(npcArtVariantKey(DUO, ctx({ artTier: "v3", privateNow: true, privateSeed: seed }))).toBe(k);
    expect(npcArtVariantKey(DUO, ctx({ artTier: "lite", privateNow: true, privateSeed: seed }))).toBe(k);
    const seen = new Set();
    for (let i = 0; i < 40; i += 1) seen.add(npcArtVariantKey(DUO, ctx({ privateNow: true, privateSeed: `scene-${i}` })));
    expect(seen.size).toBeGreaterThan(1);
    for (const key of seen) expect(NPC_ART_PRIVATE_VARIANTS[DUO]).toContain(key);
  });
});

describe("isPrivateMoment · 实际私密场景判据", () => {
  const heartOf = (list) => ({ varTree: { 角色: { 元朵朵: { 好感度: 90, 已亲密: true, 心账: list } } } });

  it("搭话轮（时间冻结）：闺房条目 turn===time 即私密；同小时更晚的正常搭话即退出", () => {
    const base = { time: 300, ...heartOf([
      { tag: "恩", summary: "搭话投机", turn: 299 },
      { tag: "恩", summary: "闺房温存", turn: 300 },
    ]) };
    expect(isPrivateMoment(DUO, base)).toBe(true);
    const laterTalk = { time: 300, ...heartOf([
      { tag: "恩", summary: "闺房温存", turn: 300 },
      { tag: "恩", summary: "搭话投机", turn: 300 },
    ]) };
    expect(isPrivateMoment(DUO, laterTalk)).toBe(false);
    // 无闺房条目、纯高好感深夜 → 不算
    expect(isPrivateMoment(DUO, state({ time: 300 * 24 + 1 }))).toBe(false);
    // 未登记名字永远不私密
    expect(isPrivateMoment("卓玛", base)).toBe(false);
  });

  it("行动轮（提交后时间 +1，Devin Review）：闺房条目 turn===time-1 是「刚结束的那一幕」，余温只认仍在事发据点；离场即恢复公开", () => {
    // 行动轮亲密：事实以回合前时间 300 落账（place 记下事发据点），提交后 time=301——正文渲染时不能已经退出。
    const afterCommit = {
      time: 301,
      room: { name: "鱼定村" },
      ...heartOf([{ tag: "恩", summary: "闺房被迫", turn: 300, place: "鱼定村" }]),
    };
    expect(isPrivateMoment(DUO, afterCommit)).toBe(true);
    // 同小时的后续搭话轮不推进时间 → 仍在余温内；再推进一格（真正的退出）→ 恢复。
    expect(isPrivateMoment(DUO, { ...afterCommit, time: 301 })).toBe(true);
    expect(isPrivateMoment(DUO, { ...afterCommit, time: 302 })).toBe(false);
    // 旧事实无 place / 当前无 room：无从核对，按仍在现场处理（宁可少漏判，不凭空加地点推断）。
    const noPlace = { time: 301, ...heartOf([{ tag: "恩", summary: "闺房被迫", turn: 300 }]) };
    expect(isPrivateMoment(DUO, noPlace)).toBe(true);
    // 玩家已离开事发据点（未推进时间也照样核对）：余温立即收束。
    expect(isPrivateMoment(DUO, { ...afterCommit, room: { name: "打箭炉" } })).toBe(false);
    expect(isPrivateMoment(DUO, { ...afterCommit, room: null })).toBe(true);
    // 搭话轮亲密后玩家离开：条目留在 turn===time（未推进时）仍私密；推进两格后同上恢复。
    const talkScene = { time: 300, room: { name: "鱼定村" }, ...heartOf([{ tag: "恩", summary: "闺房温存", turn: 300, place: "鱼定村" }]) };
    expect(isPrivateMoment(DUO, talkScene)).toBe(true);
    expect(isPrivateMoment(DUO, { ...talkScene, time: 302 })).toBe(false);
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

  it("好感度/显式指定/出战位/开盘章/开盘心情/私密标记都读得到", () => {
    const s = state({
      time: 24 * 2, // 第 3 天：turn 12 是前日落账，正当开盘心情依据
      varTree: { 角色: { 元朵朵: { 好感度: 55, 立绘: "军装", 心账: [{ tag: "恩", summary: "赠松子糖", turn: 12 }],
        开盘衣: { day: 3, key: "立春", prevKey: null, mood: "如常" } } } },
      companionState: { adv_duo: { unlocked: true, active: true, data: { name: "元朵朵" }, label: "元朵朵" } },
    });
    const c = npcArtVariantContext(DUO, s);
    expect(c.affection).toBe(55);
    expect(c.override).toBe("军装");
    expect(c.isActiveCompanion).toBe(true);
    expect(c.day).toBe(3);
    expect(c.outfit).toEqual({ day: 3, key: "立春", prevKey: null, mood: "如常" });
    expect(c.moodDawn).toBe("顺心"); // 回退口径：dayStart(48) 前最新恩账
    expect(c.privateNow).toBe(false);
    expect(npcArtVariantKey(DUO, c)).toBe("军装");
  });
});

describe("变体表与 SOLAR_TERMS 对齐", () => {
  it("二十四节气每个都有对应变体键", () => {
    for (const term of SOLAR_TERMS) expect(NPC_ART_VARIANTS[DUO][term], term).toBeTruthy();
  });
});

describe("白栖雪/夏明珠 54 格节气换装（素材包入库）", () => {
  it("节气服只在窗口内进逐日候选 + 睡衣/温泉/雪夜走显式指定", () => {
    for (const name of ["白栖雪", "夏明珠"]) {
      // 逐日层（2026-12-07 bug 修）：窗口内每天在 {该节气服, 常服} 里确定性挑，
      // 不再一格节气服穿满 15 天；无 term（缺 ctx）时只余常服 null。
      for (const term of ["立春", "大寒"]) {
        for (let d = 1; d <= 15; d += 1) {
          expect([term, null], `${name} ${term} doy=${d}`)
            .toContain(npcArtVariantKey(name, { term, dayOfYear: d, mood: "如常" }));
        }
      }
      expect(npcArtVariantKey(name, { override: "睡衣" })).toBe("睡衣");
      expect(npcArtVariantKey(name, { override: "温泉" })).toBe("温泉");
      expect(npcArtVariantKey(name, { override: "雪夜" })).toBe("雪夜");
      // 未显式指定时特殊装不自动出现；无 term 的空 ctx 只余常服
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

describe("初审补强：全量登记/文件/保护/化形两态", () => {
  it("91 个 fill 人物全部登记且文件存在；54 个变体全部登记且文件存在", async () => {
    const fs = await import("node:fs");
    const { NPC_ART } = await import("../../data/art/artManifest.js");
    const fillKeys = ["红衣阿史那", "欢喜堂护院武者", "红纱魅影护法", "天竺弯刀武僧", "百花采香女侠", "提炉散香使", "百花金蚕暗卫", "私挖盗玉悍客", "赌石疯魔矿匪", "老矿把头周瘸子", "峨眉清魔弟子", "锦官城便衣查税探", "百花女侠", "六扇门追银捕快", "噶举白衣云游客", "小香童", "雪山查案剑客", "私挖客", "独眼波钦", "受伤的六扇门暗探", "钱不空", "魏承恩", "鬼算子韩九", "落魄盗墓客", "老石匠赵哑巴", "当铺朝奉", "残甲持戟卫", "执灯巡库老卒", "峨眉护宝女侠", "蜀王亲卫校尉", "青城寻卷剑客", "北衙铁尺总捕", "都事府清查密探", "唐门撬锁巧手", "六扇门守渠暗桩", "锦官黑市盗宝贼", "唐百机", "五仙女客", "鬼市截胡悍匪", "独行拆锁飞贼", "萨迦追档红衣使", "断指老木匠鲁叔", "天龙夺甲护法", "唐门外姓伤兵", "百机学徒暗哨", "唐门千机女刺客", "水闸连弩手", "机关木人操偶师", "天机淬毒铁卫", "峨眉破邪女侠", "唐堡外姓执法手", "青城拆机剑客", "唐堡巡阁机括手", "五仙偷方采毒客", "铁臂王三", "套近乎的糖画师", "铁口老胡", "花脸猴子", "换山货的牧民", "货郎阿牛", "收旧货的货郎", "顺手牵羊小毛贼", "喝高了的酒蒙子", "占道赖账恶霸", "江湖卖膏药骗子", "嘴硬的年轻愣头侠", "玉泉寨赶集摔跤壮汉", "黑风寨乔装买盐小喽啰", "村口霸道大公鸡", "抢肉包子的野土狗王", "踏峡骢", "追风獒", "巡江獭", "踏雪犊", "黑羽燕", "穿云隼", "日轮雀", "探岩铁鼹", "小鱼干傀儡", "黑曜小犬", "双子星铃", "苗沧溟", "丹青引", "听雨铃", "阿依古丽", "丐帮三星探路汉", "驯马老汉", "锦官黑市收图客", "澡堂老婆子", "萨迦工巧明学者", "阿墨"];
    const artSet = new Set(NPC_ART);
    for (const k of fillKeys) {
      expect(artSet.has(k), `${k} 未登记`).toBe(true);
      expect(fs.existsSync(`public/art/npc/${k}.webp`), `${k} 缺文件`).toBe(true);
    }
    for (const k2 of ["柳含烟","金母央金","拉姆曲珍","达娃措姆","燕十三娘","苏清音","苏绛桃","鬼手苏三娘"]) {
      expect(artSet.has(k2), `${k2} 未登记`).toBe(true);
      expect(fs.existsSync(`public/art/npc/${k2}.webp`), `${k2} 缺文件`).toBe(true);
    }
    const TERMS = "立春 雨水 惊蛰 春分 清明 谷雨 立夏 小满 芒种 夏至 小暑 大暑 立秋 处暑 白露 秋分 寒露 霜降 立冬 小雪 大雪 冬至 小寒 大寒".split(" ");
    for (const char of ["白栖雪", "夏明珠"]) {
      for (const k of [...TERMS, "睡衣", "温泉", "雪夜"]) {
        expect(NPC_ART_VARIANTS[char]?.[k], `${char}·${k} 未登记`).toBeTruthy();
        expect(fs.existsSync(`public/art/npc/${char}·${k}.webp`), `${char}·${k} 缺文件`).toBe(true);
      }
    }
  });
  it("基础立绘保护：雪豹/珍珠文件与 main 字节一致", async () => {
    const fs = await import("node:fs");
    const { execSync } = await import("node:child_process");
    for (const k of ["雪豹", "珍珠"]) {
      const now = fs.readFileSync(`public/art/npc/${k}.webp`).length;
      const was = Number(execSync(`git show origin/main:public/art/npc/${k}.webp | wc -c`).toString().trim());
      expect(now).toBe(was);
    }
  });
  it("化形两态解析：真实同伴链路（migrateCompanionState）三态", async () => {
    const { npcDisplayArtUrl } = await import("../../../ui/art/art.js");
    const { migrateCompanionState } = await import("../companion/companion.js");
    // 人形态：入队 unlocked+form human
    const csHuman = migrateCompanionState({ snowLeopard: { unlocked: true, form: "human", humanName: "白栖雪", data: { name: "白栖雪", id: "x", levelCap: 4 } } });
    const stateH = { time: 12, varTree: {}, companionState: csHuman };
    // 无论传兽名还是人名都解到人形立绘（time12=第1天=立春窗口，逐日层可能挑节气服或常服）
    expect(npcDisplayArtUrl("雪豹", null, stateH)).toContain(encodeURIComponent("白栖雪"));
    expect(npcDisplayArtUrl("白栖雪", null, stateH)).toContain(encodeURIComponent("白栖雪"));
    // override 温泉
    const stateO = { ...stateH, varTree: { 角色: { 白栖雪: { 立绘: "温泉" } } } };
    expect(npcDisplayArtUrl("雪豹", null, stateO)).toContain(encodeURIComponent("白栖雪·温泉"));
    // 兽形态：form beast——出原图不出人形换装
    const csBeast = migrateCompanionState({ snowLeopard: { unlocked: true, form: "beast", humanName: "白栖雪", data: { name: "雪豹", id: "x", levelCap: 4 } } });
    const urlB = npcDisplayArtUrl("雪豹", null, { time: 12, varTree: {}, companionState: csBeast });
    expect(urlB).toContain(encodeURIComponent("雪豹"));
    expect(urlB).not.toContain("白栖雪");
    expect(urlB).not.toContain("立春");
  });


  it("无章跨多日推进（如未走 commitRound 连续跳日）回退推算仍逐日不撞衫", () => {
    const day1Stamp = { day: 1, key: "立春", prevKey: null, mood: "如常" };
    const s2 = state({ time: 24 * 1 + 10, varTree: { 角色: { 元朵朵: { 开盘衣: day1Stamp } } } });
    const k2 = npcArtVariantKey(DUO, npcArtVariantContext(DUO, s2));
    expect(k2).not.toBe("立春");
    const s3 = state({ time: 24 * 2 + 10, varTree: { 角色: { 元朵朵: { 开盘衣: day1Stamp } } } });
    const k3 = npcArtVariantKey(DUO, npcArtVariantContext(DUO, s3));
    expect(k3).not.toBe(k2);
  });

  it("无时间推进直接退出私密场景时立刻切回非私密服装（搭话退出与离场退出）", () => {
    const stamped = { day: 13, key: "立春", prevKey: null, mood: "如常" };
    // 1) 搭话轮（无时间推进 time=300）：进入闺房 → 私密池随机（v3 与常服同 seed 同图）
    const inPrivateTalk = state({
      time: 300,
      room: { name: "鱼定村" },
      varTree: { 角色: { 元朵朵: { 好感度: 90, 已亲密: true, 开盘衣: stamped, 心账: [{ tag: "恩", summary: "闺房温存", turn: 300 }] } } },
    });
    const inPrivateKey = npcArtVariantKey(DUO, npcArtVariantContext(DUO, inPrivateTalk));
    expect(NPC_ART_PRIVATE_VARIANTS[DUO]).toContain(inPrivateKey);
    expect(npcArtVariantKey(DUO, { ...npcArtVariantContext(DUO, inPrivateTalk), artTier: "v3" })).toBe(inPrivateKey);

    // 无时间推进（time 仍为 300），同小时正常搭话 → 立刻切回非私密日装（立春）
    const exitedByTalk = state({
      time: 300,
      room: { name: "鱼定村" },
      varTree: { 角色: { 元朵朵: { 好感度: 90, 已亲密: true, 开盘衣: stamped, 心账: [
        { tag: "恩", summary: "闺房温存", turn: 300 },
        { tag: "恩", summary: "搭话投机", turn: 300 },
      ] } } },
    });
    expect(npcArtVariantKey(DUO, npcArtVariantContext(DUO, exitedByTalk))).toBe("立春");
    expect(npcArtVariantKey(DUO, { ...npcArtVariantContext(DUO, exitedByTalk), artTier: "v3" })).toBe("立春");

    // 2) 行动轮余温（turn=300, time=301）：无时间推进直接离开事发据点 → 立刻切回非私密日装
    const exitedByPlace = state({
      time: 301,
      room: { name: "打箭炉" },
      varTree: { 角色: { 元朵朵: { 好感度: 90, 已亲密: true, 开盘衣: stamped, 心账: [{ tag: "恩", summary: "闺房被迫", turn: 300, place: "鱼定村" }] } } },
    });
    expect(npcArtVariantKey(DUO, npcArtVariantContext(DUO, exitedByPlace))).toBe("立春");
  });
});

describe("核心女随从 R0x 变体：苏唐 / 呼延雪 / 白栖雪 / 余味 / 梅朵 / 龙汐月 / 燕绾烟 心情・节日・私密门", () => {
  it("五位核心女随从各自 10 心情与 10 节日走显式指定，未指定时不误出", () => {
    for (const npc of ["呼延雪", "余味", "梅朵", "龙汐月", "燕绾烟"]) {
      expect(npcArtVariantKey(npc, ctx({ hour: 23, affection: 100, isActiveCompanion: true }))).toBeNull();
      const keys = Object.keys(NPC_ART_VARIANTS[npc]);
      const moods = keys.filter((k) => k.startsWith("心情_"));
      const fests = keys.filter((k) => k.startsWith("节日_"));
      expect(moods).toHaveLength(10);
      expect(fests).toHaveLength(10);
      for (const m of moods) {
        expect(npcArtVariantKey(npc, ctx({ override: m }))).toBe(m);
      }
      for (const f of fests) {
        expect(npcArtVariantKey(npc, ctx({ override: f }))).toBe(f);
      }
    }
    // 原有白栖雪非私密温泉图不受私密门影响
    expect(npcArtVariantKey("白栖雪", ctx({ override: "温泉" }))).toBe("温泉");
  });

  it("苏唐：战时/下厨/清凉三档/24节气/生辰/36私密与v3那个时候池全覆盖", () => {
    // 10 心情与 10 节日显式指定
    const tangKeys = Object.keys(NPC_ART_VARIANTS["苏唐"]);
    expect(tangKeys.filter((k) => k.startsWith("心情_"))).toHaveLength(10);
    expect(tangKeys.filter((k) => k.startsWith("节日_"))).toHaveLength(10);
    for (const term of SOLAR_TERMS) {
      expect(dailyOutfitCandidates(NPC_ART_VARIANTS["苏唐"], term)).toEqual([term, null]);
    }
    // 战时优先出战时甲，生辰与下厨、清凉/更清凉档各归其位
    expect(npcArtVariantKey("苏唐", ctx({ inCombat: true, term: "立春", atStove: true, artTier: "v3" }))).toBe("战时");
    expect(npcArtVariantKey("苏唐", ctx({ dayOfYear: SUTANG_BIRTHDAY_DOY, term: "惊蛰" }))).toBe("生辰");
    // 用真实游戏时间校验：time=888 行程仍提示「还有 1 日」，不出「生辰」；time=912（0 起算 dayOfYear=38）生辰当天穿生辰装
    const preBirthState = state({ time: 888, varTree: { 世界: { 已认识人物: ["苏唐"] }, 角色: {} } });
    expect(upcomingNpcBirthdays(preBirthState).some((b) => b.npcName === "苏唐" && b.daysLeft === 1)).toBe(true);
    expect(npcArtVariantKey("苏唐", npcArtVariantContext("苏唐", preBirthState))).not.toBe("生辰");
    const onBirthState = state({ time: 912, varTree: { 世界: { 已认识人物: ["苏唐"] }, 角色: {} } });
    expect(upcomingNpcBirthdays(onBirthState).some((b) => b.npcName === "苏唐")).toBe(false);
    expect(npcArtVariantKey("苏唐", npcArtVariantContext("苏唐", onBirthState))).toBe("生辰");
    expect(npcArtVariantKey("苏唐", ctx({ atStove: true, term: "立春" }))).toBeNull();
    expect(npcArtVariantKey("苏唐", ctx({ artTier: "lite", term: "立春" }))).toBeNull();
    expect(npcArtVariantKey("苏唐", ctx({ artTier: "v3", term: "立春" }))).toBeNull();
    // 真实私密下：从 36 张私密立绘里随机抽；同 seed 稳定、v3 与常服同 seed 一致
    const tangSeed = "tang-scene";
    const tangKey = npcArtVariantKey("苏唐", ctx({ privateNow: true, privateSeed: tangSeed }));
    expect(NPC_ART_PRIVATE_VARIANTS["苏唐"]).toContain(tangKey);
    expect(npcArtVariantKey("苏唐", ctx({ privateNow: true, privateSeed: tangSeed }))).toBe(tangKey);
    expect(npcArtVariantKey("苏唐", ctx({ artTier: "v3", privateNow: true, privateSeed: tangSeed }))).toBe(tangKey);
    const privSeen = new Set();
    for (let d = 1; d <= 36; d += 1) {
      const k = npcArtVariantKey("苏唐", ctx({ privateNow: true, dayOfYear: d }));
      expect(NPC_ART_PRIVATE_VARIANTS["苏唐"]).toContain(k);
      privSeen.add(k);
    }
    expect(privSeen.size).toBeGreaterThan(1);
  });

  it("猫儿姑娘：生辰字段到日自动切生辰装；私密池随机覆盖 11 张且不分档位", () => {
    expect(npcArtVariantKey("猫儿姑娘", ctx({ dayOfYear: 9, term: "春分", birthdayDoy: 9 }))).toBe("生辰");
    expect(npcArtVariantKey("猫儿姑娘", ctx({ dayOfYear: 10, term: "春分", birthdayDoy: 9 }))).not.toBe("生辰");
    expect(NPC_ART_PRIVATE_VARIANTS["猫儿姑娘"]).toHaveLength(11);
    const seen = new Set();
    for (let s = 1; s <= 60; s += 1) {
      const k = npcArtVariantKey("猫儿姑娘", ctx({ privateNow: true, privateSeed: `m${s}` }));
      expect(NPC_ART_PRIVATE_VARIANTS["猫儿姑娘"]).toContain(k);
      expect(npcArtVariantKey("猫儿姑娘", ctx({ artTier: "v3", privateNow: true, privateSeed: `m${s}` }))).toBe(k);
      seen.add(k);
    }
    expect(seen.size).toBeGreaterThan(3);
  });

  it("同一时辰连续亲密（时间不推进、心账追新一条）也会换私密 seed 重新抽图", () => {
    const base = (entries) => state({
      time: 300, room: { name: "鱼定村" },
      varTree: { 角色: { 苏唐: { 好感度: 80, 心账: entries } } },
    });
    const entry = { tag: "恩", summary: "闺房温存", turn: 300, place: "鱼定村" };
    const one = npcArtVariantContext("苏唐", base([entry]));
    const two = npcArtVariantContext("苏唐", base([entry, { ...entry }]));
    expect(one.privateSeed).not.toBe(two.privateSeed);
    expect(NPC_ART_PRIVATE_VARIANTS["苏唐"]).toContain(npcArtVariantKey("苏唐", one));
    expect(NPC_ART_PRIVATE_VARIANTS["苏唐"]).toContain(npcArtVariantKey("苏唐", two));
  });

  it("苏唐/呼延雪/白栖雪各自 7 张私密立绘在非私密场景（含高好感/深夜/v3/显式override）一律拦截", () => {
    for (const npc of ["苏唐", "呼延雪", "白栖雪", "余味", "梅朵", "龙汐月", "燕绾烟"]) {
      const privKeys = NPC_ART_PRIVATE_VARIANTS[npc];
      expect(privKeys.length).toBeGreaterThanOrEqual(7);
      for (const k of privKeys) {
        expect(npcArtVariantKey(npc, ctx({ override: k, hour: 0, affection: 100, artTier: "v3", isActiveCompanion: true })), `${npc}·${k}`)
          .not.toBe(k);
        expect(npcArtVariantKey(npc, ctx({ override: k, privateNow: true })), `${npc}·${k} privateNow`)
          .toBe(k);
      }
      // 无显式指定时：非私密不出私密图；真实私密场景（privateNow）从该角色私密池随机抽，不分档位
      expect(String(npcArtVariantKey(npc, ctx({ hour: 0, affection: 100, artTier: "v3" })) || "")).not.toMatch(/^私密_/);
      expect(privKeys).toContain(npcArtVariantKey(npc, ctx({ privateNow: true })));
      expect(privKeys).toContain(npcArtVariantKey(npc, ctx({ artTier: "v3", privateNow: true })));
    }
  });

  it("真实 state 链路：闺房心账放行私密立绘，正常搭话或离场立刻退出", async () => {
    const { npcDisplayArtUrl } = await import("../../../ui/art/art.js");
    for (const npc of ["苏唐", "呼延雪"]) {
      const inPrivate = state({
        time: 300,
        room: { name: "鱼定村" },
        varTree: { 角色: { [npc]: { 好感度: 80, 心账: [{ tag: "恩", summary: "闺房温存", turn: 300, place: "鱼定村" }] } } },
      });
      const expectedKey = privateVariantKeyOf(npc, npcArtVariantContext(npc, inPrivate).privateSeed);
      expect(NPC_ART_PRIVATE_VARIANTS[npc]).toContain(expectedKey);
      expect(decodeURIComponent(npcDisplayArtUrl(npc, { name: npc }, inPrivate))).toBe(`/art/npc/${npc}·${expectedKey}.webp`);
      const exited = state({
        time: 300,
        room: { name: "鱼定村" },
        varTree: { 角色: { [npc]: { 好感度: 80, 心账: [
          { tag: "恩", summary: "闺房温存", turn: 300, place: "鱼定村" },
          { tag: "恩", summary: "搭话投机", turn: 300, place: "鱼定村" },
        ] } } },
      });
      expect(decodeURIComponent(npcDisplayArtUrl(npc, { name: npc }, exited))).toBe(`/art/npc/${npc}.webp`);
    }
  });
});
