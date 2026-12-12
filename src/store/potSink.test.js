// A5 potSink：martialV2 开启后 setPot 把潜能进账化为十八功成长、pot 恒 0；raw 原样写；落盘循环 pot 最后写，不被同批 char 覆盖。
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { gameStore, gameActions } from "./gameStore.js";
import { setMartialV2 } from "../domain/rules/combat/martialScale.js";
import { ensureMartialV2 } from "../domain/rules/combat/martialMigrateV2.js";
import { applyPostResult } from "../engine/act/postCommit/applyPostResult.js";

const SWORD = { id: "kf_classic_liangyi", name: "两仪剑法", type: "招式", stage: "入门" };
const freshChar = () => ensureMartialV2({ special: { 体魄: 6, 根骨: 5, 身法: 7, 悟性: 4 }, hp: [100, 100] }, { isNew: true, skills: [SWORD] }).char;

beforeEach(() => {
  gameStore.setState({ char: freshChar(), skills: [SWORD], pot: 0, log: [], time: 30, varTree: {} });
});
afterEach(() => setMartialV2(false));

describe("setPot · potSink", () => {
  it("关开关时逐字照旧", () => {
    gameActions.setPot(12);
    gameActions.setPot((p) => p + 3);
    expect(gameStore.getState().pot).toBe(15);
  });
  it("开开关后数值与函数式 updater 都折算，pot 恒 0，进位出事实行", () => {
    setMartialV2(true);
    gameActions.setPot(40); // 内功 10：40 / 5 = 8 点，内功与剑法各 +4
    let s = gameStore.getState();
    expect(s.pot).toBe(0);
    expect(s.char.martialDims.dims.内功).toBe(14);
    expect(s.char.martialDims.arts.剑法).toBe(21);
    expect(s.char.neigong).toBe(14);
    expect(s.log.some((l) => l.text === "  剑法 17→21")).toBe(true);
    gameActions.setPot((p) => p + 1);
    s = gameStore.getState();
    expect(s.char.martialDims.carry).toEqual({ 内功: 0.25, 剑法: 0.25 });
  });
  it("raw 写不触发折算；非正增量不折算", () => {
    setMartialV2(true);
    gameActions.setPot(50, { raw: true });
    expect(gameStore.getState().pot).toBe(50);
    expect(gameStore.getState().char.martialDims.dims.内功).toBe(10);
    gameActions.setPot(20);
    expect(gameStore.getState().pot).toBe(0);
    expect(gameStore.getState().char.martialDims.dims.内功).toBe(10);
  });
  it("同批 changes 里 char 排在 pot 后也不覆盖折算结果", () => {
    setMartialV2(true);
    const staleChar = { ...gameStore.getState().char, name: "改名" };
    applyPostResult({ ...gameActions, addLog: () => {} }, { changes: { pot: 40, char: staleChar } });
    const s = gameStore.getState();
    expect(s.char.name).toBe("改名");
    expect(s.char.martialDims.dims.内功).toBe(14);
  });
});
