import { describe, expect, it } from "vitest";
import { NPC_ART_VARIANTS } from "../../data/art/artManifest.js";
import { SOLAR_TERMS } from "../clapboard/diegeticState.js";
import {
  DUODUO_BIRTHDAY_DOY,
  dailyOutfitKey,
  isPrivateMoment,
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

  it("逐日层只在 {当前节气服, 常服} 里挑，全窗口不跨节气", () => {
    // 立春窗口 15 天（doy 1-15）：每天的结果只能是 立春 服或常服(null)。
    for (let d = 1; d <= 15; d += 1) {
      for (const mood of ["如常", "顺心", "不痛快", "动怒"]) {
        const pick = npcArtVariantKey(DUO, ctx({ dayOfYear: d, term: "立春", mood }));
        expect([ "立春", null ], `doy=${d} mood=${mood}`).toContain(pick);
      }
    }
    // 相邻 15 天窗口（雨水）同理，立春服绝不跨窗出现。
    for (let d = 16; d <= 30; d += 1) {
      const pick = npcArtVariantKey(DUO, ctx({ dayOfYear: d, term: "雨水", mood: "如常" }));
      expect(["雨水", null], `doy=${d}`).toContain(pick);
    }
  });

  it("逐日有变化且相邻日不重复（候选≥2 时）", () => {
    // 立春窗口 15 天逐日取样：相邻两天必不同，且整个窗口真的换过装。
    const picks = [];
    for (let d = 1; d <= 15; d += 1) {
      picks.push(npcArtVariantKey(DUO, ctx({ dayOfYear: d, term: "立春", mood: "如常" })));
    }
    for (let i = 1; i < picks.length; i += 1) {
      expect(picks[i], `doy ${i + 1} 与前一日重样`).not.toBe(picks[i - 1]);
    }
    expect(new Set(picks).size).toBe(2);
    // 跨年边界：大寒末日(doy 360) 与立春首日(doy 1=次年) 也算相邻，不得重样。
    const lastOfWinter = npcArtVariantKey(DUO, ctx({ dayOfYear: 360, term: "大寒", mood: "如常" }));
    const firstOfSpring = npcArtVariantKey(DUO, ctx({ dayOfYear: 1, term: "立春", mood: "如常" }));
    expect(firstOfSpring).not.toBe(lastOfWinter);
  });

  it("同一天同状态恒稳定：重复调用与存档深拷贝往返一致", () => {
    const s = state({
      time: 24 * 40 + 10,
      varTree: { 角色: { 元朵朵: { 好感度: 30, 心账: [{ tag: "恩", summary: "搭话投机", turn: 300 }] } } },
    });
    const a = npcArtVariantKey(DUO, npcArtVariantContext(DUO, s));
    const b = npcArtVariantKey(DUO, npcArtVariantContext(DUO, s));
    const reloaded = npcArtVariantContext(DUO, JSON.parse(JSON.stringify(s))); // 存档导出再导入
    expect(a).toBe(b);
    expect(npcArtVariantKey(DUO, reloaded)).toBe(a);
  });

  it("心情参与换装：心账恩怨变化当日即时换衣，且各心情全天稳定", () => {
    // 任取立春窗口内一天：四种心情各自稳定，且窗口内至少有一天心情不同则衣不同。
    let moodChangesPick = false;
    for (let d = 1; d <= 15 && !moodChangesPick; d += 1) {
      const calm = npcArtVariantKey(DUO, ctx({ dayOfYear: d, term: "立春", mood: "如常" }));
      const upset = npcArtVariantKey(DUO, ctx({ dayOfYear: d, term: "立春", mood: "不痛快" }));
      if (calm !== upset) moodChangesPick = true;
    }
    expect(moodChangesPick).toBe(true);
    // 生气状态走「动怒」桶（沿用既有字段，不伪造情绪数据）。
    const sAngry = state({
      time: 24 * 3 + 8,
      varTree: { 角色: { 元朵朵: { 生气状态: { active: true, reason: "被调侃嫁妆" } } } },
    });
    expect(npcArtVariantContext(DUO, sAngry).mood).toBe("动怒");
    expect(npcArtVariantKey(DUO, npcArtVariantContext(DUO, sAngry)))
      .toBe(npcArtVariantKey(DUO, ctx({ dayOfYear: 4, term: "立春", mood: "动怒" })));
  });

  it("开盘选衣消重样（心情未跨夜变化）：四心情全窗口相邻日不重样（Devin Review 定版口径）", () => {
    const MOODS = ["如常", "顺心", "不痛快", "动怒"];
    for (const m of MOODS) {
      const picks = [];
      for (let d = 1; d <= 15; d += 1) {
        picks.push(npcArtVariantKey(DUO, ctx({ dayOfYear: d, term: "立春", mood: m, moodDawn: m })));
      }
      for (let i = 1; i < picks.length; i += 1) {
        expect(picks[i], `${m} doy ${i + 1} 与前一日重样`).not.toBe(picks[i - 1]);
      }
      expect(new Set(picks).size, `${m} 全窗口只穿一件`).toBe(2);
    }
  });

  it("当日心情变化纯重掷：新心情命中开盘被排除的款时也换衣（Devin 精化口径）", () => {
    // Devin 实证场景：立春第 2 日午间开盘穿常服，同日心账新落一笔恩（如常→顺心）。
    // 顺心当日散列命中立春服——旧口径被消重样排除、衣不变；新口径纯重掷，立春服上屏。
    const opening = npcArtVariantKey(DUO, ctx({ dayOfYear: 2, term: "立春", mood: "如常", moodDawn: "如常" }));
    expect(opening).toBeNull(); // 常服
    const rerolled = npcArtVariantKey(DUO, ctx({ dayOfYear: 2, term: "立春", mood: "顺心", moodDawn: "如常" }));
    expect(rerolled).toBe("立春");
    // 真实链路：同日两份 state，开盘前历史一致，仅一份当日新落心账 → 当日即时换衣。
    const sBase = state({ time: 24 * 1 + 12, varTree: { 角色: { 元朵朵: { 好感度: 20 } } } });
    const sGift = state({
      time: 24 * 1 + 12,
      varTree: { 角色: { 元朵朵: { 好感度: 20, 心账: [{ tag: "恩", summary: "赠核桃糕", turn: 24 * 1 + 6 }] } } },
    });
    const cBase = npcArtVariantContext(DUO, sBase);
    const cGift = npcArtVariantContext(DUO, sGift);
    expect(cBase.mood).toBe("如常");
    expect(cBase.moodDawn).toBe("如常");
    expect(cGift.mood).toBe("顺心");
    expect(cGift.moodDawn).toBe("如常");
    expect(npcArtVariantKey(DUO, cGift)).not.toBe(npcArtVariantKey(DUO, cBase));
  });

  it("心情未变时与纯链行为一致：moodDawn 缺省回落今日心情", () => {
    for (let d = 1; d <= 15; d += 1) {
      const withHist = npcArtVariantKey(DUO, ctx({ dayOfYear: d, term: "立春", mood: "顺心", moodDawn: "顺心" }));
      const noHist = npcArtVariantKey(DUO, ctx({ dayOfYear: d, term: "立春", mood: "顺心" }));
      expect(withHist, `d=${d}`).toBe(noHist);
    }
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
    expect(npcArtVariantKey(DUO, ctx({ hour: 0, affection: 49, privateNow: true }))).toBe("深夜温柔");
    // 场景驱动：私密标记只来自真实闺房心账（好感不足时只可能是凭卡强开），衣随场景走。
    expect(npcArtVariantKey(DUO, ctx({ hour: 14, affection: 5, privateNow: true }))).toBe("深夜温柔");
  });

  it("清晨 + 过亲密门槛 → 男友衣", () => {
    expect(npcArtVariantKey(DUO, ctx({ hour: 7, affection: 40 }))).toBe("男友衣");
    expect(npcArtVariantKey(DUO, ctx({ hour: 11, affection: 40 }))).not.toBe("男友衣");
  });

  it("朵朵挂上出战位 → 游侠（但不压私密亲昵装）", () => {
    expect(npcArtVariantKey(DUO, ctx({ isActiveCompanion: true }))).toBe("游侠");
    expect(npcArtVariantKey(DUO, ctx({ isActiveCompanion: true, privateNow: true }))).toBe("深夜温柔");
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

  it("更清凉档(v3)蒙眼池同样只进私密：档位偏好不豁免私密门", () => {
    // 非私密：蒙眼池整格跳过，落回逐日层（立春窗口内只会是 立春服/常服）。
    expect(["立春", null]).toContain(npcArtVariantKey(DUO, ctx({ artTier: "v3" })));
    expect(npcArtVariantKey(DUO, ctx({ artTier: "v3", privateNow: true, dayOfYear: 4 }))).toBe("v3蒙眼4");
    expect(npcArtVariantKey(DUO, ctx({ artTier: "v3", privateNow: true, dayOfYear: 13 }))).toBe("v3蒙眼4"); // 13 % 9 → 4
    expect(npcArtVariantKey(DUO, ctx({ artTier: "v3", privateNow: true, dayOfYear: 9 }))).toBe("v3蒙眼9");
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

  it("行动轮（提交后时间 +1，Devin Review）：闺房条目 turn===time-1 是「刚结束的那一幕」，余温一小时；再推进一格即恢复公开", () => {
    // 行动轮亲密：事实以回合前时间 300 落账，提交后 time=301——正文渲染时不能已经退出。
    const afterCommit = { time: 301, ...heartOf([{ tag: "恩", summary: "闺房被迫", turn: 300 }]) };
    expect(isPrivateMoment(DUO, afterCommit)).toBe(true);
    // 同小时的后续搭话轮不推进时间 → 仍在余温内；随后任意推进时间的行动（真正的退出）→ 恢复。
    expect(isPrivateMoment(DUO, { ...afterCommit, time: 301 })).toBe(true);
    expect(isPrivateMoment(DUO, { ...afterCommit, time: 302 })).toBe(false);
    // 搭话轮亲密后玩家离开：条目留在 turn===time（未推进时）仍私密；推进两格后同上恢复。
    const talkScene = { time: 300, ...heartOf([{ tag: "恩", summary: "闺房温存", turn: 300 }]) };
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

  it("好感度/显式指定/出战位/心情/私密标记都读得到", () => {
    const s = state({
      varTree: { 角色: { 元朵朵: { 好感度: 55, 立绘: "军装", 心账: [{ tag: "恩", summary: "赠松子糖", turn: 12 }] } } },
      companionState: { adv_duo: { unlocked: true, active: true, data: { name: "元朵朵" }, label: "元朵朵" } },
    });
    const c = npcArtVariantContext(DUO, s);
    expect(c.affection).toBe(55);
    expect(c.override).toBe("军装");
    expect(c.isActiveCompanion).toBe(true);
    expect(c.mood).toBe("顺心");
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

});
