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
    // 无论传兽名还是人名都解到节气图（time12=第1天=立春）
    expect(npcDisplayArtUrl("雪豹", null, stateH)).toContain(encodeURIComponent("白栖雪·立春"));
    expect(npcDisplayArtUrl("白栖雪", null, stateH)).toContain(encodeURIComponent("白栖雪·立春"));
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
