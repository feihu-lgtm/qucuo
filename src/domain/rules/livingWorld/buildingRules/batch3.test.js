// 建筑接入活世界·第三批（WO-26K/L/M/N）：书坊抄本、鸽笼来由、节庆人流赌注、茶馆去重。
// 每张工单两条铁律：无局势时与改前完全一致（回归）；有局势时规则生效。
import { describe, expect, it } from "vitest";
import { buildDefaultRegistry } from "../../../data/livingWorld/index.js";
import { buildingLens } from "../buildingLens.js";
import { festivalBetCap, festivalOddsMult, festivalNote, FESTIVAL_BASE_BET_CAP } from "./festival.js";
import { chronicleCopyBook, chronicleCopyEntries, isMajorChronicleEvent, CHRONICLE_COPY_POT } from "./library.js";
import { readChronicleCopy, readBook } from "../../../../features/buildings/study.js";
import { placeBet } from "../../../../features/festival/logic.js";
import { applyInboundLetter } from "../../../../features/pigeon/inbound.js";
import { threadOf } from "../../letters/threads.js";
import { FESTIVAL_CONTESTS } from "../../../data/festival/festivalData.js";
import { stepLivingWorld } from "../worldPulse.js";

const registry = buildDefaultRegistry();
const lensOf = (situations, district = "打箭炉") => buildingLens(
  { time: 24 * 10 + 9, varTree: { 世界: { 据点局势: { [district]: situations } } }, room: { name: district, npcs: [] }, innerRoomName: null },
  { district },
  { registry, stats: { 智谋: 5, 魅力: 5 } },
);
const PILGRIM = [{ id: "sit_pilgrim_flow", sinceDay: 9, expireDay: 12 }];
const TEA_HORSE = [{ id: "sit_tea_horse_fair", sinceDay: 9, expireDay: 12 }];
const HERB = [{ id: "sit_herb_shortage", sinceDay: 9, expireDay: 12 }];

// ── WO-26M 节庆：局势影响人流与赌注 ──
describe("WO-26M 节庆局势", () => {
  it("无局势：注上 50、赔率 1、无说明——与改前一致", () => {
    const lens = lensOf([]);
    expect(festivalBetCap(lens)).toBe(FESTIVAL_BASE_BET_CAP);
    expect(festivalOddsMult(lens)).toBe(1);
    expect(festivalNote(lens)).toBe("");
    expect(festivalBetCap(lensOf(HERB))).toBe(FESTIVAL_BASE_BET_CAP); // 非人流局势不影响
  });

  it("香客盈门：注上抬到 1.25 倍；茶马云集 1.5 倍；有说明", () => {
    expect(festivalBetCap(lensOf(PILGRIM))).toBe(Math.round(50 * 1.25));
    expect(festivalBetCap(lensOf(TEA_HORSE))).toBe(75);
    expect(festivalOddsMult(lensOf(PILGRIM))).toBeCloseTo(1.1, 5);
    expect(festivalNote(lensOf(PILGRIM))).toContain("香客盈门");
    // 双局势叠加有上限：注上至多翻倍、热度至多两成
    expect(festivalBetCap(lensOf([...PILGRIM, ...TEA_HORSE]))).toBeLessThanOrEqual(100);
    expect(festivalOddsMult(lensOf([...PILGRIM, ...TEA_HORSE]))).toBeLessThanOrEqual(1.2);
  });

  const contestId = Object.keys(FESTIVAL_CONTESTS).find((id) => FESTIVAL_CONTESTS[id].bettors?.length);
  const bettor = FESTIVAL_CONTESTS[contestId]?.bettors?.[0]?.name;

  // 确定性窗口：第 30 天正日（time = 29*24+10，day=floor/24+1=30 即 active）+ 上午 10 时，
  // 赛马窗 [6,11] 开着——不扫日不降级，窗口不对就红。
  const activeState = (situations) => ({
    time: 29 * 24 + 10,
    // PAOMA-4b：下注须本人在后山平台·跑马场，局势按所在据点读。
    varTree: { 世界: { 据点局势: { 后山平台: situations } }, 角色: {} },
    room: { name: "后山平台", npcs: [] },
    innerRoomName: "跑马场",
    char: { money: 1000, hp: [50, 100], special: { 智谋: 5, 魅力: 5 } },
    flags: [],
  });

  it("结算：无局势 51 两被拒报「五十两」；茶马云集 60 两可下、赔率按热度放大", () => {
    const base = activeState([]);
    const over = placeBet(base, contestId, bettor, 51);
    expect(over.logs?.[0]?.text || "").toContain("五十两");
    // 无局势 50 两照下（与改前完全一致）
    const okBase = placeBet(base, contestId, bettor, 50);
    expect(okBase.changes?.char?.money ?? okBase.changes).toBeTruthy();
    // 茶马云集：60 两可下（超过旧上限 50）
    const crowd = activeState(TEA_HORSE);
    const ok = placeBet(crowd, contestId, bettor, 60);
    expect(ok.changes).toBeTruthy();
    expect((ok.logs?.[0]?.text || "").includes("至多")).toBe(false);
    // 赢注赔付乘盘口热度：同一注赢时 payout 比无局势大（逐注重裁同种子，胜负一致）
    const winBase = placeBet(base, contestId, bettor, 50);
    const winCrowd = placeBet(crowd, contestId, bettor, 50);
    const payoutOf = (r) => (r.logs?.[0]?.text || "").match(/赢了 (\d+) 两/);
    const pb = payoutOf(winBase);
    const pc = payoutOf(winCrowd);
    if (pb && pc) expect(Number(pc[1])).toBeGreaterThan(Number(pb[1]));
  });

  it("结算：香客盈门 60 两可下、76 两被拒且报抬高后的上限 63 两", () => {
    const crowd = activeState(PILGRIM);
    const ok = placeBet(crowd, contestId, bettor, 60);
    expect(ok.changes).toBeTruthy();
    const over = placeBet({ ...crowd, flags: [] }, contestId, bettor, 76);
    expect(over.logs?.[0]?.text || "").toContain("至多63两");
  });
});

// ── WO-26K 书坊：近事抄本 ──
const MAJOR_EVENT = {
  id: "ev_x", kind: "编队冲突", turn: 24 * 8, day: 8, district: "大草甸",
  text: "茶马帮与大路马交火，伤了三个人", knownDistricts: [],
};
const MINOR_EVENT = {
  id: "ev_y", importance: 1, turn: 24 * 8, day: 8, district: "大草甸",
  text: "商贩拌了几句嘴", knownDistricts: [],
};
const libState = (events, district = "打箭炉") => ({
  time: 24 * 10 + 9,
  varTree: { 世界: { 事件录: events } },
  room: { name: district, npcs: [] },
  char: { money: 100, pot: 0, hp: [50, 100] },
  flags: [],
});

describe("WO-26K 书坊近事抄本", () => {
  it("有重大事件时抄本上架上书目，无事件时不上架（与改前一致）", () => {
    expect(chronicleCopyBook(libState([]), "打箭炉")).toBeNull();
    expect(chronicleCopyBook(libState([MINOR_EVENT]), "打箭炉")).toBeNull(); // 非重大不上架
    const book = chronicleCopyBook(libState([MAJOR_EVENT]), "打箭炉");
    expect(book?.id).toBe("chronicle_copy");
    expect(book.titles[0]).toContain("茶马帮");
  });

  it("重大口径与 WO-25M isChronicleMajor 同律（importance>=2 或编队冲突）", async () => {
    const { isChronicleMajor } = await import("../../../../engine/ports/recallBlock.js");
    for (const ev of [MAJOR_EVENT, MINOR_EVENT, { importance: 2, id: "z" }, { importance: 0, id: "w" }]) {
      expect(isMajorChronicleEvent(ev)).toBe(isChronicleMajor(ev));
    }
  });

  it("读后得潜能，未传到本据点的一件标为已知；再读不重复标记", () => {
    const state = libState([MAJOR_EVENT]);
    const r1 = readChronicleCopy(state);
    expect(r1.settle).toContain("近事抄本");
    // 潜能是顶层 state.pot（cultivation 花销同源），不是 char.pot——0001 回归锁
    expect(typeof r1.changes.pot).toBe("function");
    expect(r1.changes.pot(state.pot || 0)).toBe(CHRONICLE_COPY_POT);
    expect(r1.changes.char).toBeUndefined();
    const vt1 = r1.changes.varTree(state.varTree);
    expect(vt1.世界.事件录[0].knownDistricts).toContain("打箭炉");
    // 再读：已知后 varTree 不再变（无 unknown），潜能照得（温故）
    const state2 = { ...state, varTree: vt1 };
    const r2 = readChronicleCopy(state2);
    expect(r2.changes.varTree).toBeUndefined();
    expect(r2.changes.pot(state2.pot || 0)).toBe(CHRONICLE_COPY_POT);
  });

  it("无事件时 readChronicleCopy 零落账；普通读书不受影响", () => {
    const r = readChronicleCopy(libState([]));
    expect(r.changes).toBeUndefined();
    const plain = readBook(libState([]), { name: "拳经", topic: "拳理" });
    expect(plain.settle).toContain("拳经");
  });
});

// ── WO-26L 鸽笼来信：锚事件来由可见 ──
describe("WO-26L 来信来由", () => {
  const baseState = () => ({
    time: 24 * 10,
    char: { pigeons: 0, name: "主角" },
    varTree: { 世界: { 来信待发: [], 来信箱: [] }, 角色: {} },
  });
  const letter = {
    id: "letter_in_梅朵_1", npcName: "梅朵", arriveTime: 24 * 10, sentAt: 24 * 9,
    hint: { events: ["茶马帮在大草甸遭了劫"] },
  };

  it("锚了事件的来信：来由写入信箱与书信往来，取信日志带来由行", () => {
    const r = applyInboundLetter(baseState(), letter, "见字如面，那件事一言难尽。");
    const vt = r.changes.varTree(baseState().varTree);
    expect(vt.世界.来信箱[0].causeEvents).toEqual(["茶马帮在大草甸遭了劫"]);
    expect(vt.角色.梅朵.飞鸽[0].causeEvents).toEqual(["茶马帮在大草甸遭了劫"]);
    expect(r.logs.some((l) => l.text.includes("为何来信") && l.text.includes("茶马帮"))).toBe(true);
  });

  it("书信往来 threadOf 透传来由（界面取数不断链）", () => {
    const r = applyInboundLetter(baseState(), letter, "见字如面。");
    const vt = r.changes.varTree(baseState().varTree);
    const thread = threadOf(vt, "梅朵");
    expect(thread[0].causeEvents).toEqual(["茶马帮在大草甸遭了劫"]);
  });

  it("普通来信（无锚事件）不变：无来由字段、无来由日志", () => {
    const plain = { id: "l2", npcName: "桑杰", arriveTime: 24 * 10, sentAt: 24 * 9 };
    const r = applyInboundLetter(baseState(), plain, "近来可好。");
    const vt = r.changes.varTree(baseState().varTree);
    expect(vt.世界.来信箱[0].causeEvents).toBeUndefined();
    expect(vt.角色.桑杰.飞鸽[0].causeEvents).toBeUndefined();
    expect(r.logs.some((l) => l.text.includes("为何来信"))).toBe(false);
  });
});

// ── WO-26M 节庆 A 案：pilgrim 编队签发链（Review 0002 修复的行为锁） ──
function simulateDays(days) {
  let state = { time: 0, varTree: { 世界: {} } };
  const snaps = [];
  for (let d = 1; d <= days; d += 1) {
    const r = stepLivingWorld({ ...state, time: d * 24 }, registry);
    if (r) state = { ...state, time: d * 24, varTree: r.changes.varTree(state.varTree) };
    else state = { ...state, time: d * 24 };
    snaps.push({ day: d, state });
  }
  return snaps;
}

describe("WO-26M A案 编队签发链", () => {
  const snaps = simulateDays(20);

  it("转山客潮真签发：出现的节点必是仪仗队路线节点，且卡在编队脚下（真到达才签发）", () => {
    let seen = 0;
    for (const { state } of snaps) {
      const boards = state.varTree?.世界?.据点局势 || {};
      for (const [node, cards] of Object.entries(boards)) {
        if (!(cards || []).some((c) => c.id === "sit_pilgrim_crowded")) continue;
        seen += 1;
        expect(["丹霞城", "喇嘛庙", "白塔", "后山平台"]).toContain(node);
        // 离站收市同口径：卡只躺在编队当前所在节点
        expect(state.varTree.世界.编队册?.sq_sakya_procession?.node).toBe(node);
      }
    }
    expect(seen).toBeGreaterThan(0); // 二十天里仪仗队一直在走，客潮不可能一天都不生
  });

  it("香客盈门真签发：只落雪山弟子游历队路线三站", () => {
    let seen = 0;
    for (const { state } of snaps) {
      const boards = state.varTree?.世界?.据点局势 || {};
      for (const [node, cards] of Object.entries(boards)) {
        if (!(cards || []).some((c) => c.id === "sit_pilgrim_flow")) continue;
        seen += 1;
        expect(["大草甸", "鱼定村", "喇嘛庙"]).toContain(node);
      }
    }
    expect(seen).toBeGreaterThan(0);
  });

  it("局势在才抬倍率：仪仗队站后山平台时节庆注上抬高，平时 50", () => {
    // 逐日扫到仪仗队正在后山平台的一天——路线四站 ping-pong，二十天内必到
    const hit = snaps.find(({ state }) => state.varTree?.世界?.编队册?.sq_sakya_procession?.node === "后山平台");
    expect(hit, "20 天模拟内仪仗队应到过后山平台").toBeTruthy();
    const cards = hit.state.varTree.世界.据点局势?.["后山平台"] || [];
    expect(cards.some((c) => c.id === "sit_pilgrim_crowded")).toBe(true);
    const lens = buildingLens(
      { time: hit.state.time, varTree: hit.state.varTree, room: { name: "后山平台", npcs: [] }, innerRoomName: null },
      { district: "后山平台" },
      { registry, stats: { 智谋: 5, 魅力: 5 } },
    );
    expect(festivalBetCap(lens)).toBe(Math.round(50 * 1.25));
    expect(festivalOddsMult(lens)).toBeGreaterThan(1);
    // 对照：没有客潮卡的节点倍率恒 1
    expect(festivalBetCap(lensOf([], "后山平台"))).toBe(50);
  });
});
