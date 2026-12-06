// PAOMA-3 八大赛事纯函数：每条规则与边界的行为级回归。
import { describe, expect, it } from "vitest";
import { seededRand } from "../../../utils/seededRandom.js";
import { resolveHorseRace } from "./rules.js";
import { normalizeHorse, spookCheck } from "./horseStable.js";
import {
  HORSE_RACE_INJURY_MAX, RACE4_TACTICS, isRace4Tactics, raceStartStamina, tripChance, resolveRace4,
  resolveShicai, resolveWrestling, resolveDuige, resolveDrinking, laijiuCaughtChance,
  resolveCookOff, cookArtsOf, resolveWubiBracket, WUBI_STANCES,
} from "./paomaEvents.js";
import { RACE_FIELD, PAOMA_COOK_JUDGES, WUBI_ENTRANTS, FESTIVAL_CONTESTS } from "../../data/festival/festivalData.js";
import { resolveNpcById } from "../npc/resolveNpcById.js";
import { seedCulinaryArts } from "../kitchen/culinaryArts.js";

const S5 = { 根骨: 5, 悟性: 5, 体魄: 5, 魅力: 5, 智谋: 5, 身法: 5, 气运: 5 };
const always = (v) => () => v;
const seq = (values) => { let i = 0; return () => values[i++ % values.length]; };
const horse = (over = {}) => normalizeHorse({
  id: "horse|t", label: "测试马", 速度: 50, 耐力: 50, 胆气: 50, 性子: "稳", 伤病: 0, 心情: 50, grudges: {}, ...over,
});

// 旧三段 golden（改动前 main 实跑生成）：finalScore:逐段成败[W=夺魁]。
const LEGACY_RACE_GOLDEN = "35:100,35:100,42:001,35:100,35:100,52:101,41:100,41:100,48:001,41:100,41:100,58:101,54:100,54:100,86:111W,54:100,54:100,86:111W,60:100,60:100,92:111W,60:100,60:100,92:111W,38:100,16:000,38:001,38:100,38:100,38:001,44:100,22:000,44:001,44:100,44:100,44:001,58:100,58:100,76:011,58:100,58:100,76:011,64:100,64:100,82:011W,64:100,64:100,82:011W,54:110,54:110,54:011,54:110,54:110,64:111,60:110,60:110,60:011,60:110,60:110,70:111,67:110,76:111,76:111,67:110,76:111,76:111,73:110,82:111W,82:111W,73:110,82:111W,82:111W,42:100,42:100,35:001,42:100,42:100,35:001,48:100,48:100,41:001,48:100,48:100,41:001,59:100,68:101,72:011,59:100,68:101,86:111W,65:100,74:101,78:011,65:100,74:101,92:111W,35:100,35:100,42:001,35:100,35:100,52:101,41:100,41:100,48:001,41:100,41:100,58:101,54:100,54:100,86:111W,54:100,54:100,86:111W,60:100,60:100,92:111W,60:100,60:100,92:111W,10:000,10:000,10:001,10:000,10:000,10:001,10:000,10:000,10:001,10:000,10:000,10:001,10:000,10:000,19:001,14:100,10:000,19:001,11:000,11:000,25:001,20:100,11:000,25:001,10:000,10:000,10:001,10:000,10:000,10:001,10:000,10:000,10:001,10:000,10:000,10:001,10:000,10:000,18:001,10:000,10:000,18:001,10:000,10:000,24:001,10:000,10:000,24:001,10:000,10:000,10:001,10:000,10:000,10:001,10:000,10:000,10:001,10:000,10:000,10:001,10:000,10:000,18:001,18:100,10:000,18:001,15:000,15:000,24:001,24:100,15:000,24:001,10:000,10:000,10:001,10:000,10:000,10:001,10:000,10:000,10:001,10:000,10:000,10:001,10:000,10:000,14:001,10:000,10:000,14:001,11:000,11:000,20:001,11:000,11:000,20:001,10:000,10:000,10:001,10:000,10:000,10:001,10:000,10:000,10:001,10:000,10:000,10:001,10:000,10:000,19:001,14:100,10:000,19:001,11:000,11:000,25:001,20:100,11:000,25:001,35:100,35:100,42:001,35:100,35:100,52:101,41:100,41:100,48:001,41:100,41:100,58:101,54:100,54:100,86:111W,54:100,54:100,86:111W,60:100,60:100,92:111W,60:100,60:100,92:111W,38:100,16:000,38:001,38:100,38:100,38:001,44:100,22:000,44:001,44:100,44:100,44:001,58:100,58:100,76:011,58:100,58:100,76:011,64:100,64:100,82:011W,64:100,64:100,82:011W,54:110,54:110,54:011,54:110,54:110,64:111,60:110,60:110,60:011,60:110,60:110,70:111,67:110,76:111,76:111,67:110,76:111,76:111,73:110,82:111W,82:111W,73:110,82:111W,82:111W,42:100,42:100,35:001,42:100,42:100,35:001,48:100,48:100,41:001,48:100,48:100,41:001,59:100,68:101,72:011,59:100,68:101,86:111W,65:100,74:101,78:011,65:100,74:101,92:111W,35:100,35:100,42:001,35:100,35:100,52:101,41:100,41:100,48:001,41:100,41:100,58:101,54:100,54:100,86:111W,54:100,54:100,86:111W,60:100,60:100,92:111W,60:100,60:100,92:111W,75:110,75:110,92:111W,75:110,75:110,92:111W,81:110W,81:110W,98:111W,81:110W,81:110W,98:111W,90:110W,90:110W,100:111W,90:110W,90:110W,100:111W,96:110W,96:110W,100:111W,96:110W,96:110W,100:111W,78:110,100:111W,100:111W,78:110,100:111W,100:111W,84:110W,100:111W,100:111W,84:110W,100:111W,100:111W,100:111W,100:111W,100:111W,100:111W,100:111W,100:111W,100:111W,100:111W,100:111W,100:111W,100:111W,100:111W,72:110,82:111W,82:111W,72:110,82:111W,82:111W,78:110,88:111W,88:111W,78:110,88:111W,88:111W,94:111W,94:111W,94:111W,94:111W,94:111W,94:111W,100:111W,100:111W,100:111W,100:111W,100:111W,100:111W,82:110W,75:011,75:011,82:110W,75:011,75:011,88:110W,81:011W,81:011W,88:110W,81:011W,81:011W,100:111W,90:011W,90:011W,100:111W,100:111W,90:011W,100:111W,96:011W,96:011W,100:111W,100:111W,96:011W,75:110,75:110,92:111W,75:110,75:110,92:111W,81:110W,81:110W,98:111W,81:110W,81:110W,98:111W,90:110W,90:110W,100:111W,90:110W,90:110W,100:111W,96:110W,96:110W,100:111W,96:110W,96:110W,100:111W,100:111W,100:111W,100:111W,100:111W,100:111W,100:111W,100:111W,100:111W,100:111W,100:111W,100:111W,100:111W,100:111W,100:111W,100:111W,100:111W,100:111W,100:111W,100:111W,100:111W,100:111W,100:111W,100:111W,100:111W,100:111W,100:111W,100:111W,100:111W,100:111W,100:111W,100:111W,100:111W,100:111W,100:111W,100:111W,100:111W,100:111W,100:111W,100:111W,100:111W,100:111W,100:111W,100:111W,100:111W,100:111W,100:111W,100:111W,100:111W,100:111W,100:111W,100:111W,100:111W,100:111W,100:111W,100:111W,100:111W,100:111W,100:111W,100:111W,100:111W,100:111W,100:111W,100:111W,100:111W,100:111W,100:111W,100:111W,100:111W,100:111W,100:111W,100:111W,100:111W,100:111W,100:111W,100:111W,100:111W,100:111W,100:111W,100:111W,100:111W,100:111W,100:111W,100:111W,100:111W,100:111W,100:111W,100:111W,100:111W,100:111W,100:111W,100:111W,100:111W,100:111W,100:111W,100:111W,100:111W,100:111W,100:111W,100:111W,100:111W,100:111W,100:111W,100:111W,100:111W,100:111W,100:111W,100:111W,100:111W,100:111W,100:111W,100:111W,100:111W,100:111W,100:111W,100:111W,100:111W,100:111W,100:111W,100:111W,100:111W";
export const LEGACY_JUDGE_GOLDEN = "74:111,47:010,47:010,57:110,60:110,38:010,38:010,38:010,64:111,44:010,44:010,54:110,74:111,47:010,47:010,47:010,74:111,47:010,47:010,57:110,17:110,10:000,10:010,10:000,20:110,10:000,10:010,10:000,14:110,10:000,10:010,10:000,24:110,10:000,10:010,10:000,17:110,10:000,10:010,10:000,74:111,47:010,47:010,57:110,60:110,38:010,38:010,38:010,64:111,44:010,44:010,54:110,74:111,47:010,47:010,47:010,74:111,47:010,47:010,57:110,75:110,65:010,65:010,75:110,100:111W,78:011,56:010,78:110,82:111W,72:011,62:010,72:110,92:111W,75:011,65:010,65:010,75:110,65:010,65:010,75:110,100:111W,100:111W,100:111W,100:111W,100:111W,100:011W,100:011W,100:110W,100:111W,100:111W,100:111W,100:111W,100:111W,100:111W,100:111W,100:111W,100:111W,100:111W,100:111W,100:111W";

describe("旧三段跑马：无马/旧调用同 rng 逐分不变", () => {
  it("5 组七维 × 5 组策略 × 珍珠/喂料/梅朵 × 3 种子，与改动前 golden 逐条一致", () => {
    const specials = [{}, { 身法: 0, 体魄: 0, 气运: 0 }, { 身法: 5, 体魄: 5, 气运: 5 }, { 身法: 9, 体魄: 7, 气运: 3 }, { 身法: 10, 体魄: 10, 气运: 10 }];
    const tacticSets = [undefined, ["inner", "inner", "inner"], ["steady", "steady", "steady"], ["sprint", "inner", "steady"], ["bogus", "inner", "sprint"]];
    const got = [];
    for (const s of specials) for (const t of tacticSets) for (const pearl of [false, true]) for (const fed of [false, true]) for (const m of [false, true]) for (const seed of ["a", "b", "c"]) {
      const r = resolveHorseRace({ special: s, tactics: t, rodePearl: pearl, horseFed: fed, meiduoPrepDone: m, rng: seededRand(0, `g|${seed}`) });
      got.push(`${r.finalScore}:${r.segments.map((x) => (x.ok ? 1 : 0)).join("")}${r.won ? "W" : ""}`);
    }
    expect(got.join(",")).toBe(LEGACY_RACE_GOLDEN);
  });

  it("4 段但含旧策略键仍走旧三段（只裁前三段）", () => {
    const r = resolveHorseRace({ special: S5, tactics: ["inner", "inner", "inner", "inner"], rng: always(0) });
    expect(r.mode).toBeUndefined();
    expect(r.segments).toHaveLength(3);
  });
});

describe("四段策略跑马", () => {
  it("isRace4Tactics：恰 4 段且每段都是四择之一", () => {
    expect(isRace4Tactics(["qiangdao", "genfeng", "huma", "chongci"])).toBe(true);
    expect(isRace4Tactics(["qiangdao", "genfeng", "huma"])).toBe(false);
    expect(isRace4Tactics(["qiangdao", "genfeng", "huma", "inner"])).toBe(false);
    expect(isRace4Tactics(["huma", "huma", "huma", "huma", "huma"])).toBe(false);
    expect(isRace4Tactics(null)).toBe(false);
    expect(Object.keys(RACE4_TACTICS)).toEqual(["qiangdao", "genfeng", "huma", "chongci"]);
  });

  it("resolveHorseRace 四择入参分派到四段赛道，魁首线取跑马魁首", () => {
    const r = resolveHorseRace({ special: S5, tactics: ["huma", "huma", "huma", "huma"], rng: always(0) });
    expect(r.mode).toBe("four");
    expect(r.segments.map((s) => s.name)).toEqual(["起跑", "河滩", "山弯", "冲刺"]);
    expect(r.won).toBe(r.finalScore > FESTIVAL_CONTESTS.saima.champion.score);
  });

  it("全抢道 + 手黑骑手同场：每段被白玛次仁使绊子 −8，河滩另吃撒瓦 −4", () => {
    const r = resolveRace4({ special: S5, tactics: Array(4).fill("qiangdao"), field: RACE_FIELD, rng: always(0) });
    expect(r.trips).toHaveLength(4);
    expect(r.trips.every((t) => t.rider === "白玛次仁" && t.npcId === "resident_baimaciren")).toBe(true);
    expect(r.segments.map((s) => s.delta)).toEqual([2, -2, 2, 2]);
    expect(r.segments[1].events.map((e) => e.type)).toEqual(["撒瓦", "使绊子"]);
    expect(r.finalScore).toBe(44); // 七维底分 40 + 2 − 2 + 2 + 2
  });

  it("全护马：不对抗不吃绊子、河滩不吃撒瓦，体力逐段回升", () => {
    const r = resolveRace4({ special: S5, tactics: Array(4).fill("huma"), field: RACE_FIELD, rng: always(0) });
    expect(r.trips).toEqual([]);
    expect(r.segments.every((s) => s.events.length === 0)).toBe(true);
    expect(r.segments.map((s) => s.stamina)).toEqual([62, 74, 86, 98]);
    expect(r.finalScore).toBe(48);
  });

  it("策略选择确定性改写结果：同种子不同四择分数不同，同四择逐分一致", () => {
    const run = (t) => resolveRace4({ special: S5, tactics: t, field: RACE_FIELD, horse: horse(), rng: seededRand(0, "r4|1") });
    expect(run(Array(4).fill("huma"))).toEqual(run(Array(4).fill("huma")));
    expect(run(Array(4).fill("huma")).finalScore).not.toBe(run(Array(4).fill("qiangdao")).finalScore);
  });

  it("全失手：抢道每段 −6，无事件；位次夹 1~8、总分夹 10~100", () => {
    const r = resolveRace4({ special: { 身法: 0, 体魄: 0, 气运: 0 }, tactics: Array(4).fill("qiangdao"), field: [], rng: always(0.99) });
    expect(r.segments.map((s) => s.delta)).toEqual([-6, -6, -6, -6]);
    expect(r.segments.every((s) => s.position >= 1 && s.position <= 8)).toBe(true);
    expect(r.finalScore).toBe(10);
    const top = resolveRace4({ special: { 身法: 30, 体魄: 30, 气运: 30 }, tactics: Array(4).fill("chongci"), rng: always(0) });
    expect(top.finalScore).toBe(100);
  });

  it("冲刺体力门槛：段前体力 30 可冲、29 强制失手（起跑体力 = 50 + 耐力/2）", () => {
    expect(raceStartStamina(null)).toBe(50);
    expect(raceStartStamina(horse({ 耐力: 100 }))).toBe(100);
    const ok = resolveRace4({ special: S5, tactics: ["chongci", "chongci", "huma", "huma"], horse: horse({ 耐力: 20 }), rng: always(0) });
    expect(ok.segments[1]).toMatchObject({ ok: true, forcedFail: false });
    const tired = resolveRace4({ special: S5, tactics: ["chongci", "chongci", "huma", "huma"], horse: horse({ 耐力: 18 }), rng: always(0) });
    expect(tired.segments[1]).toMatchObject({ ok: false, forcedFail: true, delta: -9 }); // −5 失手 + 河滩撒瓦 −4
  });

  it("体力见底（<20）成功率 −20，夹底 20", () => {
    const r = resolveRace4({ special: S5, tactics: ["chongci", "genfeng", "genfeng", "genfeng"], horse: horse({ 耐力: 0 }), rng: always(0) });
    // 冲刺后体力 20：不算见底；再跟风 −8 → 12 见底
    expect(r.segments[1].rate).toBe(55);
    expect(r.segments[2].rate).toBe(35);
  });

  it("使绊子几率：身法与马胆越高越低，夹 5~60", () => {
    expect(tripChance(S5, null)).toBe(35);
    expect(tripChance({ 身法: 0 }, null)).toBe(55);
    expect(tripChance({ 身法: -10 }, null)).toBe(60);
    expect(tripChance({ 身法: 20 }, null)).toBe(5);
    expect(tripChance(S5, horse({ 胆气: 100 }))).toBe(25);
  });

  it("记仇惊马：同场有记恨的骑手，按 spookCheck 同种子判，惊则 −10 只罚一次", () => {
    const grudged = horse({ grudges: { 白玛次仁: 3 }, 性子: "怯", 胆气: 0 });
    for (const k of [1, 2, 3, 4, 5, 6]) {
      const a = resolveRace4({ special: S5, tactics: Array(4).fill("huma"), horse: grudged, field: RACE_FIELD, seedKey: k, rng: always(0.5) });
      const b = resolveRace4({ special: S5, tactics: Array(4).fill("huma"), horse: horse({ 性子: "怯", 胆气: 0 }), field: RACE_FIELD, seedKey: k, rng: always(0.5) });
      const s = spookCheck(grudged, "白玛次仁", k);
      expect(a.spook).toEqual(s.spooked ? { rider: "白玛次仁", npcId: "resident_baimaciren", delta: -10 } : null);
      expect(a.finalScore - b.finalScore).toBe(s.spooked ? -10 : 0);
    }
  });

  it("魁首线严格大于", () => {
    const r = resolveRace4({ special: S5, tactics: Array(4).fill("huma"), rng: always(0), championScore: 48 });
    expect(r.finalScore).toBe(48);
    expect(r.won).toBe(false);
  });
});

describe("马上拾彩", () => {
  it("三趟疾/稳/缓：成功得分 = 档分 + 马速/20，满额夹 100；全失手 0", () => {
    const fast = horse({ 速度: 100 });
    expect(resolveShicai({ special: S5, horse: fast, paces: ["ji", "ji", "ji"], rng: always(0) }).finalScore).toBe(100);
    expect(resolveShicai({ special: S5, horse: fast, paces: ["huan", "huan", "huan"], rng: always(0) }).finalScore).toBe(57);
    const miss = resolveShicai({ special: S5, horse: fast, paces: ["ji", "ji", "ji"], rng: always(0.99), championScore: 66 });
    expect(miss.finalScore).toBe(0);
    expect(miss.won).toBe(false);
  });

  it("风险博弈：疾档成功率比缓档低 30；伤病每级再 −5；非法档按稳", () => {
    const r = resolveShicai({ special: S5, horse: horse(), paces: ["ji", "huan", "bogus"], rng: always(0.5) });
    expect(r.passes.map((p) => p.rate)).toEqual([20, 50, 40]);
    expect(r.passes[2].pace).toBe("wen");
    const hurt = resolveShicai({ special: S5, horse: horse({ 伤病: 3 }), paces: ["huan"], rng: always(0.5) });
    expect(hurt.passes[0].rate).toBe(35);
    expect(resolveShicai({ special: { 身法: 30 }, horse: horse(), paces: ["huan"], rng: always(0) }).passes[0].rate).toBe(95);
    expect(resolveShicai({ special: { 身法: 0 }, horse: horse({ 伤病: 5 }), paces: ["ji"], rng: always(0) }).passes[0].rate).toBe(10);
  });

  it("同种子同选择逐分一致；换档改写结果", () => {
    const run = (p) => resolveShicai({ special: S5, horse: horse(), paces: p, rng: seededRand(0, "sc|1") });
    expect(run(["ji", "ji", "ji"])).toEqual(run(["ji", "ji", "ji"]));
    expect(run(["ji", "ji", "ji"]).passes.map((p) => p.rate)).not.toEqual(run(["huan", "huan", "huan"]).passes.map((p) => p.rate));
  });

  it("坐骑伤病上场线为 3", () => {
    expect(HORSE_RACE_INJURY_MAX).toBe(3);
  });
});

describe("康巴摔跤（三跤两胜，三择相克）", () => {
  it("卸力克硬顶 +15、抢把被硬顶克 −15、同招 0", () => {
    // 首抽 0 → 扎巴出硬顶；七维 5 对 7 战力
    expect(resolveWrestling({ special: S5, moves: ["xieli"], rng: seq([0, 0.99]) }).bouts[0].chance).toBe(55);
    expect(resolveWrestling({ special: S5, moves: ["qiangba"], rng: seq([0, 0.99]) }).bouts[0].chance).toBe(25);
    expect(resolveWrestling({ special: S5, moves: ["yingding"], rng: seq([0, 0.99]) }).bouts[0].chance).toBe(40);
  });

  it("先赢两跤即止，67 分夺魁；连输两跤 0 分；2:1 也是 67", () => {
    const w = resolveWrestling({ special: S5, moves: ["xieli", "xieli", "xieli"], rng: seq([0, 0]) });
    expect(w).toMatchObject({ boutsWon: 2, finalScore: 67, won: true });
    expect(w.bouts).toHaveLength(2);
    const l = resolveWrestling({ special: S5, moves: ["xieli", "xieli", "xieli"], rng: seq([0, 0.99]) });
    expect(l).toMatchObject({ boutsWon: 0, finalScore: 0, won: false });
    const m = resolveWrestling({ special: S5, moves: ["xieli", "xieli", "xieli"], rng: seq([0, 0, 0, 0.99, 0, 0]) });
    expect(m).toMatchObject({ boutsWon: 2, finalScore: 67, won: true });
    expect(m.bouts).toHaveLength(3);
    expect(m.finalScore > FESTIVAL_CONTESTS.shuaijiao.champion.score).toBe(true);
  });

  it("同一随机下选招决定胜负", () => {
    const rng = () => seq([0, 0.5]);
    expect(resolveWrestling({ special: S5, moves: ["xieli", "xieli"], rng: rng() }).won).toBe(true);
    expect(resolveWrestling({ special: S5, moves: ["qiangba", "qiangba"], rng: rng() }).won).toBe(false);
  });
});

describe("藏汉对歌", () => {
  it("回对歌手起的调 +15，各歌路吃各自一维", () => {
    const sp = { ...S5, 魅力: 9 };
    // 首抽 0 → 拉姆起情歌
    expect(resolveDuige({ special: sp, songs: ["qingge"], rng: seq([0, 0.99]) }).rounds[0].chance).toBe(80);
    expect(resolveDuige({ special: sp, songs: ["pange"], rng: seq([0, 0.99]) }).rounds[0].chance).toBe(45);
    expect(resolveDuige({ special: sp, songs: ["qingge", "qingge"], rng: seq([0, 0.6]) }).won).toBe(true);
    expect(resolveDuige({ special: sp, songs: ["pange", "pange"], rng: seq([0, 0.6]) }).won).toBe(false);
  });
});

describe("草原斗酒", () => {
  it("硬喝醉意累积：每轮成功率递减 10", () => {
    const r = resolveDrinking({ special: S5, tactics: ["yinghe", "yinghe", "yinghe"], rng: seq([0.5, 0.0, 0.5, 0.99]) });
    expect(r.rounds.map((x) => x.chance)).toEqual([45, 35, 25]);
  });

  it("赖酒被识破：本轮判负，之后每轮再 −10", () => {
    const r = resolveDrinking({ special: S5, tactics: ["laijiu", "yinghe", "yinghe"], rng: seq([0, 0, 0.5, 0, 0.5, 0.99]) });
    expect(r.rounds[0]).toMatchObject({ caught: true, won: false });
    expect(r.rounds[1].chance).toBe(35);
  });

  it("识破几率随智谋：5→40、0→70，夹 5~80", () => {
    expect(laijiuCaughtChance(S5)).toBe(40);
    expect(laijiuCaughtChance({ 智谋: 0 })).toBe(70);
    expect(laijiuCaughtChance({ 智谋: 20 })).toBe(5);
    expect(laijiuCaughtChance({ 智谋: -10 })).toBe(80);
  });
});

describe("斗厨台", () => {
  const arts = { 刀法: 50, 内功: 50, 轻功: 50 };
  it("三评委按口味打分，草原硬菜吃香；三道菜路各异另加 6", () => {
    const hard = resolveCookOff({ arts, styles: ["yingcai", "yingcai", "yingcai"], judges: PAOMA_COOK_JUDGES, rng: always(0.5) });
    expect(hard.courses[0].marks.map((m) => m.mark)).toEqual([8, 7, 7]);
    expect(hard).toMatchObject({ finalScore: 73, variety: 0 });
    const mixed = resolveCookOff({ arts, styles: ["yingcai", "yaoshan", "qingxian"], judges: PAOMA_COOK_JUDGES, rng: always(0.5) });
    expect(mixed).toMatchObject({ finalScore: 69, variety: 6 });
  });

  it("单评委分夹 0~10；灶艺账本在场读账本，缺账按七维播种", () => {
    const top = resolveCookOff({ arts: { 刀法: 100 }, styles: ["yingcai"], judges: PAOMA_COOK_JUDGES, rng: always(0.99) });
    expect(top.courses[0].marks.every((m) => m.mark === 10)).toBe(true);
    expect(cookArtsOf({}, S5)).toEqual(seedCulinaryArts(S5));
    expect(cookArtsOf({ 世界: { 灶艺: { arts: { 刀法: 77 } } } }, S5).刀法).toBe(77);
  });
});

describe("八人淘汰比武", () => {
  it("同种子签表一致；八进四、半决都赢才进决赛", () => {
    const run = (st) => resolveWubiBracket({ special: S5, stances: st, entrants: WUBI_ENTRANTS, rng: seededRand(0, "wb|1") });
    expect(run(["wenshou", "wenshou"])).toEqual(run(["wenshou", "wenshou"]));
    const win = resolveWubiBracket({ special: S5, entrants: WUBI_ENTRANTS, rng: always(0) });
    expect(win.reachedFinal).toBe(true);
    expect(win.rounds.map((r) => r.stage)).toEqual(["八进四", "半决"]);
    expect(win.injury).toBe(12);
  });

  it("首轮落败当场止步，伤势 = 架势伤 + 败伤 6", () => {
    const lose = resolveWubiBracket({ special: S5, stances: ["quanli"], entrants: WUBI_ENTRANTS, rng: always(0.99) });
    expect(lose.rounds).toHaveLength(1);
    expect(lose.reachedFinal).toBe(false);
    expect(lose.injury).toBe(WUBI_STANCES.quanli.injury + 6);
  });

  it("架势改胜率：全力 +12、留力 −6；首轮伤势带进半决（每 4 点伤 −1）", () => {
    const opp = [{ name: "甲", npcId: "a", power: 5 }];
    const chance = (st) => resolveWubiBracket({ special: S5, stances: [st], entrants: opp, rng: always(0.99) }).rounds[0].chance;
    expect([chance("quanli"), chance("wenshou"), chance("liuli")]).toEqual([62, 50, 44]);
    const two = [{ name: "甲", npcId: "a", power: 5 }, { name: "乙", npcId: "b", power: 5 }];
    const r = resolveWubiBracket({ special: S5, stances: ["quanli", "wenshou"], entrants: two, rng: always(0) });
    expect(r.rounds[1].chance).toBe(47);
  });
});

describe("赛场人物全部真实存在", () => {
  it("同场骑手、新赛事魁首与下注人、斗厨评委、比武签表：npcId 均能在名册解析到同名人物", () => {
    const people = [
      ...RACE_FIELD, ...PAOMA_COOK_JUDGES, ...WUBI_ENTRANTS,
      ...["shicai", "shuaijiao", "douchu", "duige", "doujiu"].flatMap((id) => [FESTIVAL_CONTESTS[id].champion, ...FESTIVAL_CONTESTS[id].bettors]),
    ];
    for (const p of people) {
      expect(p.npcId, p.name).toBeTruthy();
      expect(resolveNpcById(p.npcId)?.name, p.npcId).toBe(p.name);
    }
    expect(RACE_FIELD).toHaveLength(7);
    expect(RACE_FIELD.filter((r) => r.dirty).map((r) => r.name)).toEqual(["白玛次仁"]);
  });
});
