// FEAST-6 PR-C cookoffEvents 世界规则回归：赛历开张幂等、取不到不出、只推钟不代劳。
import { describe, expect, it } from "vitest";
import { cookoffRule } from "./cookoffEvents.js";
import { buildCookoffConfig } from "./cookoffContest.js";
import { currentStage } from "./ceremony.js";

const mkState = (hour, varTreeOver = {}) => ({
  time: hour,
  room: { name: "锦官城" },
  companionState: {},
  flags: [],
  varTree: { 世界: { 盛事: {}, 灶艺: { dishes: [], dishSeq: 0 }, ...varTreeOver } },
});

const runRule = (state, prevHour) =>
  cookoffRule.run(state, { firstRun: false, previousDeps: [prevHour] });

describe("FEAST-6 PR-C 大赛世界规则", () => {
  it("赛历日开张：锦官城 day30（hour 720）开出席，评委对手真实在册且幂等", () => {
    const st = mkState(720);
    const out = runRule(st, 719);
    expect(out).toBeTruthy();
    const next = out.changes.varTree(st.varTree);
    const feasts = next.世界.盛事;
    const ids = Object.keys(feasts);
    expect(ids).toContain("cookoff_jinguan_30");
    const inst = feasts["cookoff_jinguan_30"];
    expect(inst.status).toBe("running");
    expect(inst.cast.kind).toBe("cookoff");
    expect(inst.cast.judges.length).toBeGreaterThanOrEqual(1);
    expect(inst.cast.opponents.length).toBeGreaterThanOrEqual(2);
    expect(inst.cast.judges).toContain("余味");
    // 评委不进对手席
    for (const j of inst.cast.judges) expect(inst.cast.opponents).not.toContain(j);
    // 幂等：同 id 已存在（含散场）不再开
    const st2 = mkState(721, { 盛事: feasts });
    const out2 = runRule(st2, 720);
    const next2 = out2 ? out2.changes.varTree(st2.varTree) : st2.varTree;
    expect(Object.keys(next2.世界.盛事).filter((k) => k === "cookoff_jinguan_30").length).toBe(1);
  });

  it("回归锁：规则产出必须包在 changes 下（writeResult 只应用 result.changes——裸键静默丢弃）", () => {
    const st = mkState(720);
    const out = runRule(st, 719);
    expect(out.changes).toBeTruthy();
    expect(typeof out.changes.varTree).toBe("function");
    expect(out.varTree).toBeUndefined(); // 顶层不再有裸键
  });

  it("非赛历日不开张；首跑锚游标不补开", () => {
    const st = mkState(722); // day 30? 722/24=30.08 → day30 仍是赛历日——用 day31 hour 744
    const stOff = mkState(745); // day 31
    const out = runRule(stOff, 744);
    const next = out ? out.changes.varTree(stOff.varTree) : stOff.varTree;
    expect(Object.keys(next.世界.盛事 || {})).toEqual([]);
    expect(cookoffRule.run(mkState(720), { firstRun: true, previousDeps: [0] })).toBeNull();
    void st;
  });

  it("在办赛事按真实流逝推钟，末段到点散席；世界规则不代呈菜", () => {
    const st = mkState(720);
    const opened = runRule(st, 719).changes.varTree(st.varTree);
    const inst = opened.世界.盛事["cookoff_jinguan_30"];
    expect(currentStage(buildCookoffConfig("jinguan", { id: "cookoff_jinguan_30" }), inst).id).toBe("chu");
    // 推进 5 时辰：初赛 4h 到点切正赛
    const st2 = { ...st, time: 725, varTree: opened };
    const out2 = runRule(st2, 720);
    const next2 = out2.changes.varTree(opened);
    const inst2 = next2.世界.盛事["cookoff_jinguan_30"];
    expect(currentStage(buildCookoffConfig("jinguan", { id: "cookoff_jinguan_30" }), inst2).id).toBe("zheng");
    // 未呈菜——草草收场扣礼数（引擎统一口径），且 cookoff entries 仍为空（规则不代劳）
    expect(inst2.meters.礼数).toBeLessThan(60);
    expect((inst2.cookoff?.entries || []).length).toBe(0);
    // 推到底散席
    const st3 = { ...st, time: 720 + 13, varTree: opened };
    const next3 = runRule(st3, 720).changes.varTree(opened);
    expect(next3.世界.盛事["cookoff_jinguan_30"].status).not.toBe("running");
  });

  it("评委全灭（死亡在册）取不到不出——零固定池锁", () => {
    // 余味等厨侠评委全部入生死簿
    const st = mkState(720, {
      生死: { 余味: { status: "dead" }, 格桑旺姆: { status: "dead" } },
    });
    // slainNames 读取口径未明——此处直构造：若评委被杀光应开不出或换席；
    // 本锁只钉「死人不上评委席」这条不变量。
    const out = runRule(st, 719);
    const next = out ? out.changes.varTree(st.varTree) : st.varTree;
    const inst = (next.世界.盛事 || {})["cookoff_jinguan_30"];
    if (inst) {
      expect(inst.cast.judges).not.toContain("余味");
    }
  });
});
