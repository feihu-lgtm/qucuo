// 六维十二路大一统 PR D1/D3：生活玩法练功并账、车轮战收尾练功、任务与参悟门槛改读十八功、界面视图。
import { afterEach, describe, expect, it } from "vitest";
import { setMartialV2 } from "./martialScale.js";
import { ensureMartialV2 } from "./martialMigrateV2.js";
import { withPractice, withBattlePractice, LIFE_PRACTICE } from "./lifePractice.js";
import { insightGateOf } from "./insightGate.js";
import { meditate } from "../../../features/cultivation/logic.js";
import { questGateReqs } from "../quests/questEngine.js";
import { dugu } from "../../data/kungfu/catalog/dugu.js";
import { startPreviewOf, specialTierLabel, postnatalNoteOf, skillProficiencyOf, martialPanelOf } from "../../../store/martialView.js";

const SWORD = { id: "kf_classic_liangyi", name: "两仪剑法", type: "招式", stage: "入门", active: true };
const SPECIAL = { 体魄: 6, 根骨: 5, 身法: 7, 悟性: 4, 魅力: 5, 智谋: 5, 气运: 5 };
const char = () => ensureMartialV2({ name: "主角", special: SPECIAL, hp: [60, 118] }, { isNew: true, skills: [SWORD] }).char;
const state = (c = char()) => ({ char: c, skills: [SWORD], varTree: {}, time: 30, flags: [] });
const apply = (st, res) => ({ ...st, char: res.changes.char, varTree: res.changes.varTree ? res.changes.varTree(st.varTree) : st.varTree });

afterEach(() => setMartialV2(false));

describe("D1 生活玩法练功", () => {
  it("开关关时原样返回；开关开、零变化的结算不练", () => {
    const st = state();
    const res = { changes: { time: 31 }, logs: [] };
    expect(withPractice(res, st, "寒榻")).toBe(res);
    setMartialV2(true);
    const empty = { changes: {}, logs: [{ t: "sys", text: "x" }] };
    expect(withPractice(empty, st, "寒榻")).toBe(empty);
  });
  it("打坐：内功 +1、耳功 +0.25，每日至多 3 次，回血照常", () => {
    setMartialV2(true);
    let st = state();
    for (let i = 0; i < 4; i += 1) st = apply(st, meditate(st));
    expect(st.char.martialDims.dims.内功).toBe(13);
    expect(st.char.martialDims.carry.耳功).toBe(0.75);
    expect(st.char.hp[0]).toBeGreaterThan(60);
    expect(st.varTree.世界.练功日志.sessions.打坐).toBe(3);
  });
  it("叠在玩法自己的 char 变化之上：银两扣了，眼功也涨（识破再加一份）", () => {
    setMartialV2(true);
    const st = state({ ...char(), money: 100 });
    const res = withPractice({ changes: { char: (c) => ({ ...c, money: c.money - 5 }) }, logs: [] }, st, "鉴宝", { bonus: true });
    expect(res.changes.char.money).toBe(95);
    expect(res.changes.char.martialDims.dims.眼功).toBe(10);
  });
  it("行窃未被察觉多加一份；练功量按设计稿登记", () => {
    setMartialV2(true);
    const st = state();
    const res = withPractice({ changes: { inv: [] } }, st, "行窃", { bonus: true });
    expect(res.changes.char.martialDims.carry).toEqual({ 轻功: 0.75, 指爪: 0.5 });
    expect(LIFE_PRACTICE.赛马.gain).toEqual({ 轻功: 1, 腿法: 0.5 });
    expect(LIFE_PRACTICE.射箭.gain).toEqual({ 眼功: 1, 暗器投掷: 0.5 });
  });
  it("车轮战收尾按战报统计一次（{ round, turnLog } 形状）", () => {
    setMartialV2(true);
    const log = [{ round: 1, turnLog: [{ actor: { id: "player", move: { type: "攻击", sourceSkill: "两仪剑法" } }, target: { id: "x" }, result: { damageToA: 3 } }] }];
    const res = withBattlePractice({ changes: { char: { ...char(), hp: [50, 118] } }, facts: "" }, state(), log, "win");
    expect(res.changes.char.martialDims.arts.剑法).toBe(19);
    expect(res.changes.char.hp[0]).toBe(50);
    expect(res.logs.map((l) => l.text)).toContain("  剑法 17→19");
  });
});

describe("D3 门槛改读十八功", () => {
  it("任务功法门槛：新开局不会直接满足硬功 ≥ 35、剑法/刀法 ≥ 50；灶艺账不再混读", () => {
    setMartialV2(true);
    const c = char();
    const vt = { 世界: { 灶艺: { arts: { 刀法: 80, 硬功: 80 } } } };
    const reqs = questGateReqs({ requiresMartialDim: { 硬功: 35 }, requiresMartialArtAny: { arts: ["剑法", "刀法"], min: 50 } }, vt, [], c);
    expect(reqs.map((r) => [r.key, r.have, r.ok])).toEqual([["dim:硬功", 12, false], ["artAny", 17, false]]);
  });
  it("独孤参悟：外功门槛改读剑法单路", () => {
    setMartialV2(true);
    const gate = insightGateOf(char(), dugu[1]);
    expect(gate).toEqual({ label: "剑法", value: 17, threshold: 80 });
    setMartialV2(false);
    expect(insightGateOf({ waigong: 66 }, dugu[1])).toEqual({ label: "外功", value: 66, threshold: 80 });
  });
});

describe("D2 界面视图", () => {
  it("档名与创角预览：后天四项距四·林间鸣鸠差 11 / 13 / 9 / 14", () => {
    expect(specialTierLabel(4)).toBe("四·林间鸣鸠");
    expect(specialTierLabel(8)).toBe("八·九天鹏举");
    expect(startPreviewOf(SPECIAL)).toBeNull();
    setMartialV2(true);
    expect(startPreviewOf(SPECIAL).map((p) => [p.stat, p.base, p.gap])).toEqual([["体魄", 12, 11], ["根骨", 10, 13], ["身法", 14, 9], ["悟性", 9, 14]]);
  });
  it("右栏、悬停卡与武学页读数", () => {
    setMartialV2(true);
    const c = char();
    expect(martialPanelOf(c).arts.find((a) => a.key === "剑法").value).toBe(17);
    expect(postnatalNoteOf(c, "体魄").gap).toBe("距升至四·林间鸣鸠（23）还差 11 点");
    expect(postnatalNoteOf(c, "魅力")).toBeNull();
    expect(skillProficiencyOf(c, SWORD)).toEqual({ proficiency: 17, nextStage: "小成", need: 23 });
  });
});

describe("新版存档的旧修炼口与显示名", () => {
  it("新版存档里练内功、练外功、突破武学一律不开；潜能显示为「历练」", async () => {
    const { trainNeigong, trainWaigong, breakthroughSkill } = await import("../../../features/cultivation/logic.js");
    const { potWord } = await import("./martialScale.js");
    expect(potWord()).toBe("潜能");
    setMartialV2(true);
    const st = { ...state(), pot: 999 };
    for (const r of [trainNeigong(st), trainWaigong(st), breakthroughSkill(st, SWORD.id)]) {
      expect(r.changes).toBeUndefined();
      expect(r.logs[0].text).toContain("六维十二路");
    }
    expect(potWord()).toBe("历练");
  });
});
