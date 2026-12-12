// 切片 4·江湖一生总账视图：已合入账本（LIFE-1/MARTIAL-1/FACTION-1）按后端口径读，
// 未合入账本（灶艺/天烹录/踢馆分号）安全兜底；全部只读。
import { describe, expect, it } from "vitest";
import {
  ART_START, CHECK_CAP, FAVOR_GRACE_DAYS, KITCHEN_ARTS, MASTER_STOVES, NAME_TIERS,
  checkValue, filterFavors, nameTier, previewOutlawStrike, selectJianghuLife,
} from "./jianghuLifeView.js";

describe("jianghuLifeView 兜底", () => {
  it("空存档也能出完整视图：六维、十二路、三名号、五检定、三卷、23×12", () => {
    const view = selectJianghuLife({});
    // 十八功 v2 读档口径（PR D4）：缺七维按 3 档取门槛 5，内功取 neigong
    expect(view.six.map((d) => [d.key, d.value])).toEqual([["内功", 0], ["眼功", 5], ["耳功", 5], ["硬功", 5], ["软功", 5], ["轻功", 5]]);
    expect(view.routes.map((r) => r.name)).toEqual(["拳法", "掌法", "指爪", "腿法", "剑法", "刀法", "枪法", "棍法", "斧法", "奇门", "暗器投掷", "毒术药理"]);
    expect(view.fame.map((f) => [f.key, f.value, f.label])).toEqual([["侠名", 0, "籍籍无名"], ["厨名", 0, "籍籍无名"], ["商名", 0, "籍籍无名"]]);
    expect(view.checks.every((c) => c.value === 30 && !c.feat)).toBe(true);
    expect(view.favors).toEqual([]);
    expect(view.scrolls.every((s) => !s.mine)).toBe(true);
    expect(view.duels).toEqual({ regular: { won: 0, total: 16 }, roving: { won: 0, total: 40 } });
    expect(view.branches).toEqual({ count: 0, till: 0, arrears: 0, needsHelp: 0 });
    expect(view.factions).toHaveLength(23);
    expect(view.outlaws).toHaveLength(12);
    expect(view.career).toMatchObject({ stage: "学徒", stageIndex: 0, next: "帮厨" });
    expect(view.hasMartialLedger).toBe(false);
    expect(MASTER_STOVES).toEqual(["鱼定村老孙饭馆", "鱼定村大娘家灶房", "雅江青衣楼后厨", "天都镇天都行脚楼", "锦官城醉仙楼"]);
  });

  it("未迁移旧档按十八功 v2 迁移口径折算预览：内功平移、旧外功只给已学对口路数（无外功武学归拳法），只读不改 char", () => {
    const char = { neigong: 42, waigong: 30 };
    const view = selectJianghuLife({ char });
    expect(view.six.find((d) => d.key === "内功").value).toBe(42);
    expect(view.routes.find((r) => r.name === "拳法").value).toBe(30);
    expect(view.routes.filter((r) => r.value === 30)).toHaveLength(1);
    expect(char.martialDims).toBeUndefined();
  });

  it("厨中十一艺未开账按开局各 10 计（KITCHEN-1 读档口径），营生晋升判定读同一份：刀法 10/20", () => {
    const view = selectJianghuLife({});
    expect(view.career.missing).toContain("厨中刀法 10/20");
    expect(view.routes.find((r) => r.name === "刀法").artValue).toBe(10);
    expect(view.stoves.map((s) => s.master)).toEqual(["老孙", "鱼定大娘", "青衣楼老板娘", null, null]);
    expect(KITCHEN_ARTS).toHaveLength(11);
    const jian = view.routes.find((r) => r.name === "剑法");
    expect(jian.artValue).toBe(ART_START);
    expect(jian.steps.every((on) => !on)).toBe(true);
    expect(view.routes.find((r) => r.name === "奇门").artValue).toBeNull();
  });
});

describe("jianghuLifeView 读真账", () => {
  const today = 60;
  const state = {
    time: 24 * today,
    char: { name: "陈飞狐", martialDims: { version: 2, dims: { 内功: 68, 眼功: 74, 耳功: 52, 硬功: 64, 软功: 71, 轻功: 66 }, arts: { 剑法: 74, 刀法: 52 }, carry: {} } },
    inv: [{ name: "峨眉湘妃木筷" }],
    varTree: {
      角色: { 鱼定村老孙: { 好感度: 76 }, 拉姆: { 好感度: 40 }, 苏唐: { 好感度: 63 } },
      世界: {
        人生: { 名号: { 侠名: 340, 厨名: 280, 商名: 195 }, 营生: { stage: "掌勺", helped: 26, dishes: 31, dishScoreTotal: 2015 } },
        灶艺: { arts: { 剑法: 61 }, checks: { 见识: { successes: 4, achieved: true }, 口才: { successes: 2 } }, 踢馆: { lao_sun: { won: true }, am_quzhen: { won: false }, chuan1: { won: true }, chuan2: { won: true }, ghost: { won: true } } },
        食业: { shops: { s1: { till: 120, arrears: 0 }, s2: { till: 30, arrears: 12, needsHelp: true } } },
        人情: [
          { from: "鱼定村老孙", to: "玩家", kind: "guard", weight: 3, day: 12, reason: "帮你挡下赖壳宝且赠十年卤汁", settled: false },
          { from: "玩家", to: "拉姆", kind: "help", weight: 1, day: 50, reason: "赎回转经筒", settled: false },
          { from: "苏唐", to: "玩家", kind: "help", weight: 1, day: 33, reason: "替你守灶一夜", settled: false },
          { from: "鱼定村老孙", to: "玩家", kind: "loan", weight: 1, day: 5, reason: "借银", settled: true },
          { from: "坏条目", to: "玩家", kind: "bribe", weight: 1, day: 1 },
        ],
        天烹录: { zang: { holderKind: "player", holderId: "player" } },
      },
    },
  };

  it("六维、十二路、十一艺、神兵在身、名号五档与厨行都从账本读", () => {
    const view = selectJianghuLife(state);
    expect(view.hasMartialLedger).toBe(true);
    expect(view.six.find((d) => d.key === "眼功").value).toBe(74);
    const jian = view.routes.find((r) => r.name === "剑法");
    expect(jian.huajingOn).toBe(true);
    expect(jian.steps).toEqual([true, true, true, false, false]);
    expect(view.routes.find((r) => r.name === "刀法").huajingOn).toBe(false);
    expect(view.weapons.find((w) => w.name === "峨眉湘妃木筷").owned).toBe(true);
    expect(view.fame.map((f) => f.label)).toEqual(["一方名手", "小有名气", "小有名气"]);
    expect(view.career).toMatchObject({ stage: "掌勺", stageIndex: 2, dishAvg: 65, next: "主厨", canPromote: false });
    expect(view.career.missing).toEqual(["需获一位名厨认可，或赢下一场斗厨/厨艺初赛"]);
    expect(view.duels).toEqual({ regular: { won: 1, total: 16 }, roving: { won: 2, total: 40 } });
    expect(view.branches).toEqual({ count: 2, till: 150, arrears: 12, needsHelp: 1 });
    expect(view.checks.find((c) => c.key === "见识")).toMatchObject({ value: 50, feat: true, bonus: 50 });
    expect(view.checks.find((c) => c.key === "口才").value).toBe(40);
  });

  it("人情账按 LIFE-1：坏条目滤掉；交好以上过宽限期不还才亮朱红，回落量取 favorDecayOf", () => {
    const rows = selectJianghuLife(state).favors;
    expect(rows).toHaveLength(4);
    const sun = rows[0];
    expect(sun).toMatchObject({ dir: "owe", from: "鱼定村老孙", to: "你", counterpart: "鱼定村老孙", affection: 76, warn: true, loss: 3 });
    expect(sun.overdue).toBe(today - 12 - FAVOR_GRACE_DAYS + 1);
    expect(rows[1]).toMatchObject({ dir: "owed", from: "你", warn: false });
    expect(rows[2]).toMatchObject({ dir: "owe", counterpart: "苏唐", warn: false, near: true, daysLeft: 3 });
    expect(rows[3]).toMatchObject({ settled: true, warn: false });
    expect(filterFavors(rows, "别人欠我")).toHaveLength(1);
    expect(filterFavors(rows, "我欠别人")).toHaveLength(3);
    expect(filterFavors(rows, "临期回落警示").map((r) => r.counterpart)).toEqual(["鱼定村老孙", "苏唐"]);
  });

  it("天烹录读 LORE-1a 归属账：藏卷在你手里记怀璧；其余按初始持卷人解析成真名", () => {
    const scrolls = selectJianghuLife(state).scrolls;
    expect(scrolls.find((s) => s.id === "zang")).toMatchObject({ holder: "你", mine: true });
    const shu = scrolls.find((s) => s.id === "shu");
    expect(shu.mine).toBe(false);
    expect(typeof shu.holder).toBe("string");
  });
});

describe("脏档防护", () => {
  it.each([30, "bad", ["刀法"], null])("世界.灶艺.arts / checks 为 %j 时不崩，按底子 10 与零成功兜底", (bad) => {
    const view = selectJianghuLife({ varTree: { 世界: { 灶艺: { arts: bad, checks: bad } } } });
    expect(view.routes.find((r) => r.name === "刀法").artValue).toBe(ART_START);
    expect(view.career.missing).toContain("厨中刀法 10/20");
    expect(view.checks.every((c) => c.successes === 0 && c.value === 30)).toBe(true);
  });
  it("世界.灶艺 本身是数字或字符串也不崩", () => {
    for (const bad of [30, "bad"]) expect(() => selectJianghuLife({ varTree: { 世界: { 灶艺: bad } } })).not.toThrow();
  });
});

describe("名号与熟能生巧边界", () => {
  it("五档门槛 0/100/300/650/1000，超顶按顶算", () => {
    expect(NAME_TIERS.map((t) => t.min)).toEqual([0, 100, 300, 650, 1000]);
    expect([99, 100, 299, 300, 649, 650, 1000, 5000].map((v) => nameTier(v).label))
      .toEqual(["籍籍无名", "小有名气", "小有名气", "一方名手", "一方名手", "名动川西", "一代宗师", "一代宗师"]);
    expect(nameTier(5000).value).toBe(1000);
    expect(nameTier(1000).next).toBeNull();
    expect(nameTier(280).next).toEqual({ min: 300, label: "一方名手" });
  });
  it("基础 30、每成 +5、封顶 90，4 次挂成就", () => {
    expect([0, 3, 4, 20].map((n) => checkValue(n).value)).toEqual([30, 45, 50, CHECK_CAP]);
    expect(checkValue(3).feat).toBe(false);
    expect(checkValue(4).feat).toBe(true);
  });
});

describe("势力网与涟漪预演（FACTION-1 口径）", () => {
  it("23×12 网读 factionWeb：黑指姆连唐门为弃徒本宗", () => {
    const view = selectJianghuLife({});
    expect(view.outlaws.find((o) => o.id === "heizhimu").edges.唐门).toBe("outcast");
    expect(view.outlaws.find((o) => o.id === "wulagui").edges.鱼定土司府).toBe("dirtyGlove");
  });
  it("端掉黑指姆：三路下家作乱率减半、本路降到四分之一，唐门 +12；只算不写", () => {
    const state = { varTree: { 世界: { 势力声誉: { 唐门: -12 } } } };
    const { rep, unrest } = previewOutlawStrike(state, "heizhimu");
    expect(rep).toEqual({ 唐门: 12 });
    expect(unrest.heizhimu).toEqual({ before: 1, now: 0.25 });
    for (const id of ["fengbeidou", "lanjingtong", "saopeizi"]) expect(unrest[id]).toEqual({ before: 1, now: 0.5 });
    expect(state.varTree.世界).toEqual({ 势力声誉: { 唐门: -12 } });
    expect(previewOutlawStrike(state, "nope")).toEqual({ rep: {}, prestige: 0, unrest: {} });
  });
  it("声誉夹在 100：唐门 95 只涨到 100（+5），已满 100 不再涨（0）；不写存档", () => {
    const at = (rep) => previewOutlawStrike({ varTree: { 世界: { 势力声誉: { 唐门: rep } } } }, "heizhimu").rep;
    expect(at(95)).toEqual({ 唐门: 5 });
    expect(at(100)).toEqual({});
    expect(at(88)).toEqual({ 唐门: 12 });
  });
  it("存档里已断的线照实显示", () => {
    const view = selectJianghuLife({ varTree: { 世界: { 暗流断线: ["heizhimu"] } } });
    expect(view.cutLines).toEqual(["heizhimu"]);
    expect(view.outlaws.find((o) => o.id === "fengbeidou").unrest).toBe(0.5);
  });
});

describe("踢馆两池分开计（Review 修）", () => {
  it("键取自两池真实任务：常规 duel_ 16 场、游方 rduel_ 40 场，互不重叠", async () => {
    const { REGULAR_DUEL_KEYS, ROVING_DUEL_KEYS } = await import("./jianghuLifeView.js");
    expect(REGULAR_DUEL_KEYS).toHaveLength(16);
    expect(ROVING_DUEL_KEYS).toHaveLength(40);
    expect(REGULAR_DUEL_KEYS.filter((k) => ROVING_DUEL_KEYS.includes(k))).toEqual([]);
    expect(REGULAR_DUEL_KEYS).toContain("lao_sun");
    expect(ROVING_DUEL_KEYS).toContain("chuan1");
  });
  it("19 胜（常规全胜 16 + 游方 3）不再截断：16/16 与 3/40 各自如实", async () => {
    const { REGULAR_DUEL_KEYS, ROVING_DUEL_KEYS } = await import("./jianghuLifeView.js");
    const ledger = Object.fromEntries([...REGULAR_DUEL_KEYS, ...ROVING_DUEL_KEYS.slice(0, 3)].map((k) => [k, { won: true }]));
    expect(selectJianghuLife({ varTree: { 世界: { 灶艺: { 踢馆: ledger } } } }).duels).toEqual({ regular: { won: 16, total: 16 }, roving: { won: 3, total: 40 } });
  });
});
