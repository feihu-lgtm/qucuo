import { describe, it, expect } from "vitest";
import { questVisitorsOf } from "./questVisitors.js";
import { serveReqMet, draftReqMet, stageServeGateMet } from "./questServeGate.js";
import { QUCUO_QUESTS } from "../../data/quests/qucuoQuests.js";

const chagang = QUCUO_QUESTS.find((q) => q.id === "sutang_2_chagang");

describe("任务到场者：姐姐查岗把苏酥请到鱼定村", () => {
  it("门槛已开、尚未接下时，苏酥已在村口等着", () => {
    const state = { questProgress: { sutang_1_xibian: { status: "completed" }, sutang_1b_zaoqian: { status: "completed" } }, flags: [], varTree: {}, time: 30 };
    const v = questVisitorsOf(state, [chagang]);
    expect(v).toEqual([{ name: "苏酥", district: "鱼定村", inner: "村口", questId: "sutang_2_chagang" }]);
  });
  it("第二段在灶房，苏酥跟到灶房；查岗完了回锦官城", () => {
    const active = { questProgress: { sutang_2_chagang: { status: "active", currentStageIndex: 1 } } };
    expect(questVisitorsOf(active, [chagang])[0].inner).toBe("灶房");
    const done = { questProgress: { sutang_2_chagang: { status: "completed", currentStageIndex: 3 } } };
    expect(questVisitorsOf(done, [chagang])).toEqual([]);
  });
  it("前一章没完，苏酥不来", () => {
    const state = { questProgress: { sutang_1_xibian: { status: "completed" } }, flags: [], varTree: {}, time: 30 };
    expect(questVisitorsOf(state, [chagang])).toEqual([]);
  });
});

describe("待客闸与点将闸", () => {
  const tree = (roundLog, draft = []) => ({ 世界: { 驻灶: { roundLog, draft } } });
  it("只认本段激活后端上桌的菜，按客人名与排除名判", () => {
    const vt = tree([{ guest: "苏唐" }, { guest: "鱼定大娘" }]);
    expect(serveReqMet(vt, { to: "苏唐" }, 0)).toBe(true);
    expect(serveReqMet(vt, { to: "苏唐" }, 1)).toBe(false);
    expect(serveReqMet(vt, { exclude: ["苏唐"] }, 1)).toBe(true);
    expect(serveReqMet(tree([{ guest: "苏唐" }]), { exclude: ["苏唐"] }, 0)).toBe(false);
  });
  it("点将名单里有人才算请了客", () => {
    expect(draftReqMet(tree([], []), true)).toBe(false);
    expect(draftReqMet(tree([], ["鱼定大娘"]), true)).toBe(true);
    expect(stageServeGateMet(tree([]), { id: "x" }, {})).toBe(true);
  });
});
