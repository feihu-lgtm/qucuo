// 切片 3·盛事仪程视图：读 FEAST-1~6 已合入的仪程状态、配置、13×13 网格、风俗包与压轴；判门原因来自各动作 probe。
import { describe, expect, it } from "vitest";
import { ceremonyKindOf, ceremonyView, runningCeremonies } from "./ceremonyView.js";
import { buildWeddingConfig } from "../../../../plugins/dungeon/rules/weddingFeast.js";
import { buildFuneralConfig } from "../../../../plugins/dungeon/rules/funeralVariants.js";
import { buildVariantConfig } from "../../../../plugins/dungeon/rules/feastVariants.js";
import { advanceCeremonyClock, startCeremony } from "../../../../plugins/dungeon/rules/ceremony.js";

const wedding = (cast = {}, hour = 100) => {
  const cfg = buildWeddingConfig({ id: "wedding_1", district: "鱼定村" });
  return { ...startCeremony(cfg, "wedding_1|seed", { startHour: hour, present: ["participant"] }), cast: { couple: ["阿甲", "阿乙"], guests: ["老孙"], district: "鱼定村", ...cast } };
};
const st = (ceremonies, patch = {}) => ({ time: 100, room: { name: "鱼定村" }, char: { money: 10, special: {}, hp: [100, 100], moveset: [{ id: "m" }] }, varTree: { 世界: { 盛事: ceremonies } }, ...patch });

describe("runningCeremonies / ceremonyKindOf", () => {
  it("只列正在办的盛事，跑马会期与已散席的不列；标出是否在本地", () => {
    const done = { ...wedding(), status: "done" };
    const list = runningCeremonies(st({ wedding_1: wedding(), wedding_2: done, paoma: { status: "running", kind: "paomaFair" } }));
    expect(list).toEqual([{ id: "wedding_1", kind: "wedding", kindLabel: "成亲", district: "鱼定村", here: true }]);
    expect(ceremonyKindOf("x", { cast: { kind: "funeral" } })).toBe("funeral");
    expect(ceremonyKindOf("x", { cast: { kind: "shou" } })).toBe("shou");
    expect(ceremonyKindOf("x", { cast: { kind: "bogus" } })).toBeNull();
  });
});

describe("ceremonyView · 喜事", () => {
  it("六阶段仪程钟、当前段余时、两条共享计量、13×13 网格与三入口、限时房开闭", () => {
    const v = ceremonyView(st({ wedding_1: wedding() }), "wedding_1");
    expect(v.stages.map((s) => [s.label, s.phase])).toEqual([["说亲", "current"], ["过礼", "upcoming"], ["迎亲", "upcoming"], ["拜堂", "upcoming"], ["开席", "upcoming"], ["回门", "upcoming"]]);
    expect(v.clock).toMatchObject({ hour: 100, stageEnd: 103, hoursLeft: 3 });
    expect(v.meters).toEqual([{ key: "场面", max: 100, value: 50 }, { key: "礼数", max: 100, value: 60 }]);
    expect(v.grid.size).toBe(13);
    expect(v.grid.entrances).toEqual({ participant: "主家大门", artisan: "灶棚", organizer: "礼账台" });
    expect(v.grid.cells.filter((c) => !c.open).map((c) => c.name).sort()).toEqual(["偏院", "迎亲路"].sort());
    expect(v.grid.cells.find((c) => c.boss).name).toBe("正堂");
  });

  it("仪程钟推进到迎亲段：迎亲路开、偏院仍闭；上一段未办完的仪程按引擎扣礼数", () => {
    const cfg = buildWeddingConfig({ id: "wedding_1", district: "鱼定村" });
    const moved = { ...wedding(), ...advanceCeremonyClock(cfg, wedding(), 5) };
    const v = ceremonyView(st({ wedding_1: moved }), "wedding_1");
    expect(v.stageLabel).toBe("迎亲");
    expect(v.grid.cells.find((c) => c.name === "迎亲路").open).toBe(true);
    expect(v.grid.cells.find((c) => c.name === "偏院").open).toBe(false);
    expect(v.meters.find((m) => m.key === "礼数").value).toBeLessThan(60);
  });

  it("参与者动作带判门原因：随礼三档、敬酒名单、本段仪程；人不在现场只能捎礼", () => {
    const v = ceremonyView(st({ wedding_1: wedding() }), "wedding_1");
    expect(v.actions.gifts.map((g) => [g.label, g.amount, g.block])).toEqual([["薄礼", 1, null], ["平礼", 5, null], ["厚礼", 20, "银两不够这份礼"]]);
    expect(v.actions.toasts.map((t) => t.name)).toEqual(["阿甲", "阿乙", "老孙"]);
    expect(v.actions.rites.map((r) => r.id)).toEqual(["合八字", "议彩礼"]);
    expect(v.actions.sendRegards).toBe(false);
    const away = ceremonyView(st({ wedding_1: wedding() }, { room: { name: "雅江" } }), "wedding_1");
    expect(away.actions.sendRegards).toBe(true);
    expect(away.actions.gifts[0].block).toContain("人不在喜事现场");
  });

  it("压轴三源如实描述：债主堵门（要还多少）、宿敌行刺、暗流抢礼金箱；文解门槛照引擎", () => {
    const debt = ceremonyView(st({ wedding_1: wedding({ climax: { type: "debt", npc: "老孙", weight: 2, loanDay: 1 } }) }), "wedding_1").climax;
    expect(debt).toMatchObject({ title: "债主堵门", demand: 60, live: false });
    const heist = ceremonyView(st({ wedding_1: wedding({ climax: { type: "heist", group: "heizhimu", label: "黑指姆", kind: "唐门废炉众" } }) }), "wedding_1");
    expect(heist.climax.line).toBe("黑指姆（唐门废炉众）盯上了礼金箱");
    expect(heist.actions.climaxTalk).toBe("口才或魅力需达6才能说退");
    const assassin = ceremonyView(st({ wedding_1: wedding({ climax: { type: "assassin", npc: "骚胚子", faction: "欢喜教" } }) }), "wedding_1").climax;
    expect(assassin.line).toContain("宿敌骚胚子（欢喜教）");
  });
});

describe("ceremonyView · 白事与变体", () => {
  const funeral = (cast) => {
    const cfg = buildFuneralConfig({ id: "funeral_1", district: "天都镇" });
    return { ...startCeremony(cfg, "funeral_1|seed", { startHour: 5 }), cast: { kind: "funeral", district: "天都镇", deceased: "丹增", mourner: "拉姆", guests: [], ...cast } };
  };
  it("凶手灵堂：死者是你亲手害的才出；未识破写明风险，识破后血债血偿只能动武", () => {
    const quiet = ceremonyView(st({ funeral_1: funeral({}) }, { room: { name: "天都镇" } }), "funeral_1");
    expect(quiet.kindLabel).toBe("白事");
    expect(quiet.meters.map((m) => m.key)).toEqual(["礼数", "哀荣"]);
    expect(quiet.climax).toBeNull();
    const killer = ceremonyView(st({ funeral_1: funeral({ violent: true, killer: "玩家" }) }, { room: { name: "天都镇" } }), "funeral_1");
    expect(killer.climax).toMatchObject({ type: "feud", sparked: false });
    expect(killer.climax.line).toContain("丹增是你亲手害的");
    expect(killer.actions.feud).toContain("没人认出你");
    const sparked = ceremonyView(st({ funeral_1: funeral({ violent: true, killer: "玩家", feudSparked: true, mourned: true }) }, { room: { name: "天都镇" } }), "funeral_1");
    expect(sparked.climax.line).toContain("拉姆认出了你");
    expect(sparked.funeral).toMatchObject({ mourned: true, killerIsYou: true, feudSparked: true });
  });
  it("变体（寿宴）走变体配置与名称", () => {
    const cfg = buildVariantConfig("shou", { id: "shou_1", district: "鱼定村" });
    const cur = { ...startCeremony(cfg, "shou_1|seed", { startHour: 1 }), cast: { kind: "shou", district: "鱼定村", protagonist: "老孙", guests: [] } };
    const v = ceremonyView(st({ shou_1: cur }), "shou_1");
    expect(v.kindLabel).toBe("寿宴");
    expect(v.host).toBe("主家：老孙");
    expect(v.meters[0].key).toBe("礼数");
  });
  it("残缺账目不炸：某个判门抛错只置灰写原因", () => {
    const broken = wedding({ climax: { type: "heist" } });
    const v = ceremonyView(st({ wedding_1: broken }), "wedding_1");
    expect(typeof v.actions.climaxFight === "string" || v.actions.climaxFight === null).toBe(true);
  });
  it("没有这场或认不出类型时返回 null", () => {
    expect(ceremonyView(st({}), "nope")).toBeNull();
  });
});
