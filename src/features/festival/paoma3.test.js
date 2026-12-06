// PAOMA-3 赛事 features 转移：到场/真马门禁、四段跑马使绊子落仇账、赛绩账本与赏银、八人签。
import { describe, expect, it } from "vitest";
import {
  probeEnterContest, judgeContest, settleEnterContest, settleWubiBracket, readPaomaRecords,
} from "./logic.js";
import { contestFlag, FESTIVAL_CONTESTS } from "../../domain/data/festival/festivalData.js";
import { readStable, rollHorse, normalizeHorse, spookCheck } from "../../domain/rules/festival/horseStable.js";
import { getPaomaCycleInfo } from "../../domain/rules/festival/paomaSchedule.js";
import { isProtectedMvuPath } from "../../domain/rules/state/applyWrite.js";

const DAY = 29; // 第 30 天正日
const at = (hour) => DAY * 24 + hour;
const VENUE = { room: { name: "后山平台", npcs: [] }, innerRoomName: "跑马场" };
const mk = (over = {}) => ({
  time: at(8), flags: [], inv: [], questProgress: {}, skills: [],
  char: { name: "主角", money: 100, hp: [80, 100], special: { 根骨: 5, 悟性: 5, 体魄: 5, 魅力: 5, 智谋: 5, 身法: 5, 气运: 5 } },
  varTree: {}, ...VENUE, ...over,
});
const apply = (state, r) => {
  const next = { ...state };
  for (const [k, v] of Object.entries(r.changes || {})) next[k] = typeof v === "function" ? v(state[k]) : v;
  return next;
};
const withHorse = (over = {}) => {
  const h = normalizeHorse({ ...rollHorse("paoma3|t", "马帮", [50, 50]), ...over });
  return { 世界: { 马厩: { horses: [h], active: h.id } } };
};
const monthIndex = getPaomaCycleInfo(at(8)).monthIndex;

// 改动前 main 的 judgeContest("saima") 无马实跑 golden。
const LEGACY_JUDGE_GOLDEN = "74:111,47:010,47:010,57:110,60:110,38:010,38:010,38:010,64:111,44:010,44:010,54:110,74:111,47:010,47:010,47:010,74:111,47:010,47:010,57:110,17:110,10:000,10:010,10:000,20:110,10:000,10:010,10:000,14:110,10:000,10:010,10:000,24:110,10:000,10:010,10:000,17:110,10:000,10:010,10:000,74:111,47:010,47:010,57:110,60:110,38:010,38:010,38:010,64:111,44:010,44:010,54:110,74:111,47:010,47:010,47:010,74:111,47:010,47:010,57:110,75:110,65:010,65:010,75:110,100:111W,78:011,56:010,78:110,82:111W,72:011,62:010,72:110,92:111W,75:011,65:010,65:010,75:110,65:010,65:010,75:110,100:111W,100:111W,100:111W,100:111W,100:111W,100:011W,100:011W,100:110W,100:111W,100:111W,100:111W,100:111W,100:111W,100:111W,100:111W,100:111W,100:111W,100:111W,100:111W,100:111W";

describe("旧跑马裁决无马逐分不变", () => {
  it("5 组七维 × 5 组旧策略 × 4 个届次，与改动前 golden 一致", () => {
    const specials = [{}, { 身法: 0, 体魄: 0, 气运: 0 }, { 身法: 5, 体魄: 5, 气运: 5 }, { 身法: 9, 体魄: 7, 气运: 3 }, { 身法: 10, 体魄: 10, 气运: 10 }];
    const tacticSets = [undefined, ["inner", "inner", "inner"], ["steady", "steady", "steady"], ["sprint", "inner", "steady"], ["bogus", "inner", "sprint"]];
    const got = [];
    for (const s of specials) for (const t of tacticSets) for (const day of [0, 30, 60, 95]) {
      const r = judgeContest({ time: day * 24 + 8, char: { special: s }, flags: [], varTree: {} }, "saima", { tactics: t });
      got.push(`${r.score}:${r.segments.map((x) => (x.ok ? 1 : 0)).join("")}${r.win ? "W" : ""}`);
    }
    expect(got.join(",")).toBe(LEGACY_JUDGE_GOLDEN);
  });
});

describe("参赛须本人到跑马场", () => {
  it("不在后山平台·跑马场一律拒，零变化；到场才开闸", () => {
    for (const where of [{ innerRoomName: "马厩后帐" }, { room: { name: "打箭炉", npcs: [] }, innerRoomName: "跑马场" }, { innerRoomName: null }]) {
      const r = settleEnterContest(mk(where), "saima");
      expect(r.changes).toEqual({});
      expect(r.logs[0].text).toContain("得本人到场");
    }
    expect(probeEnterContest(mk(), "saima").pass).toBe(true);
  });

  it("新赛事按各自时段开闸：拾彩 8~12、摔跤/斗厨 12~16、对歌/斗酒 18~22", () => {
    const open = (id, h) => probeEnterContest(mk({ time: at(h), varTree: withHorse() }), id).pass;
    expect([open("shicai", 8), open("shicai", 12)]).toEqual([true, false]);
    for (const id of ["shuaijiao", "douchu"]) expect([open(id, 11), open(id, 12), open(id, 15), open(id, 16)]).toEqual([false, true, true, false]);
    for (const id of ["duige", "doujiu"]) expect([open(id, 17), open(id, 18), open(id, 21), open(id, 22)]).toEqual([false, true, true, false]);
  });
});

describe("马背赛事只认马厩里真实的马", () => {
  it("拾彩：无马拒；伤病 4 拒；伤病 3 可上场", () => {
    expect(probeEnterContest(mk(), "shicai").refuse).toContain("没有出赛的马");
    expect(probeEnterContest(mk({ varTree: withHorse({ 伤病: 4 }) }), "shicai").refuse).toContain("伤病未愈");
    expect(probeEnterContest(mk({ varTree: withHorse({ 伤病: 3 }) }), "shicai").pass).toBe(true);
  });

  it("四段跑马无马拒；旧三段策略无马照旧可跑", () => {
    const four = ["qiangdao", "genfeng", "huma", "chongci"];
    expect(settleEnterContest(mk(), "saima", { tactics: four }).changes).toEqual({});
    expect(probeEnterContest(mk(), "saima", undefined, { tactics: four }).pass).toBe(false);
    expect(probeEnterContest(mk(), "saima", undefined, { tactics: ["inner", "steady", "sprint"] }).pass).toBe(true);
  });
});

describe("四段跑马：具名使绊子经 recordTrip 落马厩仇账", () => {
  const four = Array(4).fill("qiangdao");
  const state = mk({ char: { ...mk().char, special: { 身法: 0, 体魄: 5, 气运: 5, 智谋: 5 } }, varTree: withHorse({ 胆气: 0 }) });

  it("被白玛次仁绊倒：坐骑记仇、伤病 +1/次、心情 −10/次，系统账有记", () => {
    const judged = judgeContest(state, "saima", { tactics: four });
    expect(judged.mode).toBe("four");
    expect(judged.trips.length).toBeGreaterThan(0);
    const r = settleEnterContest(state, "saima", { tactics: four });
    const next = apply(state, r);
    const before = readStable(state.varTree).horses[0];
    const after = readStable(next.varTree).horses[0];
    const n = judged.trips.length;
    expect(after.grudges).toEqual({ 白玛次仁: Math.min(3, n) });
    expect(after.伤病).toBe(Math.min(5, before.伤病 + n));
    expect(after.心情).toBe(Math.max(0, before.心情 - 10 * n));
    expect(r.logs.filter((l) => l.text.includes("【马厩】") && l.text.includes("白玛次仁"))).toHaveLength(n);
    expect(r.facts).toContain("白玛次仁使绊子");
    // 再遇仇家：同届种子下按 spookCheck 判惊马
    const again = judgeContest({ ...next, flags: [] }, "saima", { tactics: Array(4).fill("huma") });
    const s = spookCheck(after, "白玛次仁", monthIndex);
    expect(again.spook).toEqual(s.spooked ? { rider: "白玛次仁", npcId: "resident_baimaciren", delta: -10 } : null);
  });

  it("全护马不对抗：不吃绊子，马厩不变", () => {
    const tactics = Array(4).fill("huma");
    const judged = judgeContest(state, "saima", { tactics });
    expect(judged.trips).toEqual([]);
    const next = apply(state, settleEnterContest(state, "saima", { tactics }));
    expect(readStable(next.varTree)).toEqual(readStable(state.varTree));
  });
});

describe("新赛事：策略选择确定性影响结果", () => {
  const cases = {
    shicai: [["ji", "ji", "ji"], ["huan", "huan", "huan"], ["wen", "ji", "huan"]],
    shuaijiao: [["xieli", "xieli", "xieli"], ["qiangba", "qiangba", "qiangba"], ["yingding", "xieli", "qiangba"]],
    duige: [["qingge", "qingge", "qingge"], ["pange", "pange", "pange"], ["zange", "qingge", "pange"]],
    doujiu: [["yinghe", "yinghe", "yinghe"], ["laijiu", "laijiu", "laijiu"], ["bijiu", "yinghe", "laijiu"]],
    douchu: [["yingcai", "yingcai", "yingcai"], ["qingxian", "qingxian", "qingxian"], ["yingcai", "yaoshan", "qingxian"]],
  };
  for (const [id, combos] of Object.entries(cases)) {
    it(`${FESTIVAL_CONTESTS[id].title}：同选择逐分一致，不同选择裁决不同`, () => {
      const s = mk({ varTree: withHorse() });
      const runs = combos.map((c) => judgeContest(s, id, { choices: c }));
      expect(judgeContest(s, id, { choices: combos[0] })).toEqual(runs[0]);
      const keys = runs.map((r) => JSON.stringify({ ...r, mount: null }));
      expect(new Set(keys).size).toBeGreaterThan(1);
    });
  }
});

describe("赛绩账本与赏银", () => {
  it("夺魁发赏银、记赛绩；未夺魁只记赛绩不发钱；同日不可重赛", () => {
    const s = mk({ time: at(13) });
    const win = settleEnterContest(s, "shuaijiao", { judged: { score: 67, win: true, bouts: [] } });
    const next = apply(s, win);
    expect(next.char.money).toBe(100 + FESTIVAL_CONTESTS.shuaijiao.purse);
    expect(win.logs.some((l) => l.text.includes(`夺魁，赏银 ${FESTIVAL_CONTESTS.shuaijiao.purse} 两`))).toBe(true);
    expect(readPaomaRecords(next.varTree)[monthIndex].shuaijiao).toEqual({ day: DAY, score: 67, win: true });
    expect(next.flags).toContain(contestFlag("shuaijiao", "enter", DAY));
    expect(settleEnterContest(next, "shuaijiao").changes).toEqual({});
    const lose = apply(s, settleEnterContest(s, "shuaijiao", { judged: { score: 33, win: false, bouts: [] } }));
    expect(lose.char.money).toBe(100);
    expect(readPaomaRecords(lose.varTree)[monthIndex].shuaijiao.win).toBe(false);
  });

  it("赛绩账本对叙事 MVU 写入是受保护路径；坏账本按空读", () => {
    expect(isProtectedMvuPath("世界.跑马赛绩")).toBe(true);
    expect(readPaomaRecords({ 世界: { 跑马赛绩: "胡写" } })).toEqual({});
  });

  it("facts 只含结构化事实与真实对手名", () => {
    const s = mk({ time: at(13) });
    const out = settleEnterContest(s, "shuaijiao", { choices: ["xieli", "xieli", "xieli"] });
    expect(out.facts).toContain("康巴总教头·扎巴");
    expect(out.facts).toMatch(/第1跤：你卸力/);
  });
});

describe("八人淘汰比武", () => {
  const s = () => mk({ time: at(18) });
  it("相位/到场/时段/每日一次门禁", () => {
    expect(settleWubiBracket(s()).changes).toBeTruthy();
    expect(settleWubiBracket(mk({ time: at(18), innerRoomName: "集市外围" })).changes).toBeUndefined();
    expect(settleWubiBracket(mk({ time: at(14) })).changes).toBeUndefined();
    expect(settleWubiBracket(mk({ time: 3 * 24 + 18 })).changes).toBeUndefined();
    const done = apply(s(), settleWubiBracket(s()));
    expect(settleWubiBracket(done).logs[0].text).toContain("今日已上过擂");
  });

  it("带伤晋级：伤势扣气血（不低于 1）、记赛绩；同种子同架势结果一致", () => {
    const r = settleWubiBracket(s(), { stances: ["quanli", "quanli"] });
    expect(settleWubiBracket(s(), { stances: ["quanli", "quanli"] }).rounds).toEqual(r.rounds);
    const next = apply(s(), r);
    expect(next.char.hp).toEqual([Math.max(1, 80 - r.injury), 100]);
    const rec = readPaomaRecords(next.varTree)[monthIndex].wubi;
    expect(rec).toMatchObject({ day: DAY, reachedFinal: r.reachedFinal, injury: r.injury });
    expect(r.reachedFinal).toBe(r.rounds.length === 2 && r.rounds.every((x) => x.won));
    const low = apply(mk({ time: at(18), char: { ...mk().char, hp: [3, 100] } }), settleWubiBracket(mk({ time: at(18), char: { ...mk().char, hp: [3, 100] } })));
    expect(low.char.hp[0]).toBe(1);
    const downed = mk({ time: at(18), char: { ...mk().char, hp: [0, 100] } });
    expect(apply(downed, settleWubiBracket(downed)).char.hp[0]).toBe(0);
  });

  it("首届（第 30 天）实力碾压者也能进决赛——胜率上限 100", () => {
    const strong = mk({ time: at(18), char: { ...mk().char, special: { 根骨: 20, 体魄: 20, 身法: 20 } } });
    expect(settleWubiBracket(strong).reachedFinal).toBe(true);
  });

  it("架势改写签表结果（全力 vs 留力）", () => {
    const a = settleWubiBracket(s(), { stances: ["quanli", "quanli"] });
    const b = settleWubiBracket(s(), { stances: ["liuli", "liuli"] });
    expect(a.rounds.map((x) => x.chance)).not.toEqual(b.rounds.map((x) => x.chance));
  });
});
