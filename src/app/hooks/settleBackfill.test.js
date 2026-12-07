import { describe, expect, it, vi } from "vitest";
import { settleInBackground } from "./settleBackfill.js";

function harness({ ask = vi.fn(async () => "掌柜拨了拨算盘，把银票递过来。"), canAsk = () => true, npcs = [] } = {}) {
  let log = [{ t: "cmd", text: "> 取钱" }];
  let time = 10;
  let convo = [];
  let varTree = {};
  const deps = {
    addLog: (entries) => { log = [...log, ...entries]; },
    setLog: (update) => { log = update(log); },
    setTime: (update) => { time = update(time); },
    setConvo: (update) => { convo = update(convo); },
    setVarTree: (update) => { varTree = update(varTree); },
    jotNote: vi.fn(),
    noteAction: vi.fn(),
    getState: () => ({ room: { name: "钱庄", npcs }, time }),
    ask,
    canAsk,
  };
  return { deps, ask, get: () => ({ log, time, convo, varTree }) };
}

describe("settleInBackground", () => {
  it("事实行先落、时辰 +1、事实登记，描写回来插到事实行下面", async () => {
    const h = harness({ npcs: [{ name: "钱掌柜" }] });
    const pending = settleInBackground("在钱庄取出银两30两（含利息）", {}, h.deps);

    const before = h.get();
    expect(before.log.at(-1)).toMatchObject({ t: "cmd", text: "> 在钱庄取出银两30两（含利息）", fillSlot: 0 });
    expect(before.time).toBe(11);
    expect(before.convo).toEqual([
      { role: "user", content: "在钱庄取出银两30两（含利息）" },
      { role: "assistant", content: "在钱庄取出银两30两（含利息）", memory: "在钱庄取出银两30两（含利息）", turn: 10 },
    ]);
    expect(JSON.stringify(before.varTree)).toContain("钱掌柜");
    expect(h.deps.jotNote).toHaveBeenCalledWith(expect.objectContaining({ text: "在钱庄取出银两30两（含利息）" }));
    expect(h.deps.noteAction).toHaveBeenCalledWith("settle");

    await expect(pending).resolves.toBe(true);
    expect(h.ask).toHaveBeenCalledWith(expect.any(String), expect.stringContaining("地点：钱庄"), expect.objectContaining({ callLabel: "结算描写" }));
    expect(h.get().log.at(-1)).toMatchObject({ t: "desc", text: "  掌柜拨了拨算盘，把银票递过来。", fillProse: true });
  });

  it("结果另给了事实句就用它", () => {
    const h = harness({ canAsk: () => false });
    settleInBackground("在灶房生火下厨。这一番炮制，做出一道「松茸汤」。请写一两句。", { settleFact: "在灶房用松茸下厨，做出一道「松茸汤」，趁热吃了" }, h.deps);
    expect(h.get().log.at(-1).text).toBe("> 在灶房用松茸下厨，做出一道「松茸汤」，趁热吃了");
    expect(h.get().convo.at(-1).memory).toBe("在灶房用松茸下厨，做出一道「松茸汤」，趁热吃了");
  });

  it("没配 API 时只留事实行", async () => {
    const h = harness({ canAsk: () => false });
    await expect(settleInBackground("住下上房，花费5两", {}, h.deps)).resolves.toBe(false);
    expect(h.ask).not.toHaveBeenCalled();
    expect(h.get().log.at(-1).text).toBe("> 住下上房，花费5两");
    expect(h.get().time).toBe(11);
  });

  it("描写回来前回滚了，就不插回", async () => {
    let release;
    const h = harness({ ask: vi.fn(() => new Promise((resolve) => { release = resolve; })) });
    const pending = settleInBackground("点了一壶酒，花费2两", {}, h.deps);
    h.deps.setLog(() => [{ t: "cmd", text: "> 取钱" }]);
    release("小二端上酒来。");
    await pending;
    expect(h.get().log).toEqual([{ t: "cmd", text: "> 取钱" }]);
  });

  it("住客栈后台结算推进天数跨日时同步签定开盘衣，连续住店次日不撞衫", async () => {
    const { restAtInn } = await import("../../features/buildings/lodging.js");
    const { npcArtVariantContext, npcArtVariantKey } = await import("../../domain/rules/npc/npcArtVariant.js");
    let time = 10; // 第 1 天
    let varTree = { 角色: { 元朵朵: { 好感度: 30, 开盘衣: { day: 1, key: "立春", prevKey: null, mood: "如常" } } } };
    let log = [];
    const deps = {
      addLog: (e) => { log = [...log, ...e]; },
      setLog: (u) => { log = u(log); },
      setTime: (u) => { time = typeof u === "function" ? u(time) : u; },
      setConvo: () => {},
      setVarTree: (u) => { varTree = typeof u === "function" ? u(varTree) : u; },
      jotNote: vi.fn(),
      noteAction: vi.fn(),
      getState: () => ({ room: { name: "客栈", npcs: [] }, time, varTree }),
      canAsk: () => false,
    };

    const runInnDay = (curTime) => {
      const res = restAtInn({ char: { money: 100, hp: [50, 100] }, skills: {}, time: curTime, varTree }, { cost: 5, roomType: "上房", buildingName: "悦来客栈", district: "鱼定村" });
      time = res.changes.time; // +23
      settleInBackground(res.settle, {}, deps); // +1 → 合计 +24（跨整 1 天）
    };

    runInnDay(time); // 第 1 天 → 第 2 天
    expect(Math.floor(time / 24) + 1).toBe(2);
    const day2Key = npcArtVariantKey("元朵朵", npcArtVariantContext("元朵朵", { time, varTree }));
    expect(varTree.角色.元朵朵.开盘衣.day).toBe(2);
    expect(day2Key).not.toBe("立春");

    runInnDay(time); // 第 2 天 → 第 3 天
    expect(Math.floor(time / 24) + 1).toBe(3);
    const day3Key = npcArtVariantKey("元朵朵", npcArtVariantContext("元朵朵", { time, varTree }));
    expect(varTree.角色.元朵朵.开盘衣.day).toBe(3);
    expect(day3Key).not.toBe(day2Key);
  });
});
