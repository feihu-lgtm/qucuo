// FEAST-3 掌勺三巡叙事先行行为验收：AI 失败/空正文零落账、成功才计巡、
// facts 不进正文、换房整条丢弃、没做菜 probe 拒零状态（与 weddingBeat 同口径锁）。
import { describe, expect, it } from "vitest";
import { gameStore, markGameReplaced, getGameEpoch, isGameEpochStale } from "../../store/gameStore.js";
import { readFileSync } from "node:fs";
import { staleSinceClick } from "./useBuildingHandlers.js";
import { bindTurnRuntime } from "../../features/turnRuntime.js";
import { getTurnContext, PHASE, turnMonitor, withTurnContext } from "../../infra/turnMonitor.js";
import { narrateFeastBanquetBeat } from "./feastBanquetBeat.js";
import { startCeremony } from "../../plugins/dungeon/rules/ceremony.js";
import { buildVariantConfig } from "../../plugins/dungeon/rules/feastVariants.js";

bindTurnRuntime({ getTurnContext, PHASE, turnMonitor, withTurnContext });

const ID = "shou_鱼定村_1";
const DISH = {
  seq: 1, name: "春笋汤", district: "鱼定村", time: 5, score: 62,
  techniqueId: "炖", flavorId: "qingdan", materials: ["熊猫笋"],
};
const mkInst = () => {
  const config = buildVariantConfig("shou", { id: ID, district: "鱼定村" });
  const inst = {
    ...startCeremony(config, "s", { startHour: 0, present: ["participant"] }),
    cast: { kind: "shou", protagonist: "老张头", guests: ["宾客甲"], district: "鱼定村", dishSeqMark: 0 },
  };
  // 快进到开席阶段
  inst.clock = { ...inst.clock, stageIndex: config.floors.findIndex((f) => f.id === "xi"), hour: 0, stageStartHour: 0 };
  return inst;
};
const prep = (dishes = [DISH], over = {}) => {
  gameStore.setState({
    time: 5,
    room: { name: "鱼定村", npcs: [] },
    char: { name: "主角", money: 100, hp: [80, 100], special: { 体魄: 5 } },
    varTree: { 世界: { 盛事: { [ID]: mkInst() }, 灶艺: { dishes, dishSeq: dishes.length } }, 角色: {} },
    inv: [], skills: [],
    ...over,
  });
};
const okNarrate = async () => ({ ok: true, text: "头一道汤菜上去，满堂宾客喝得眉开眼笑。" });
const failNarrate = async () => ({ ok: false });
const emptyNarrate = async () => ({ ok: true, text: "" });
const readInst = () => gameStore.getState().varTree?.世界?.盛事?.[ID];

describe("掌勺三巡叙事先行（FEAST-3 铁律）", () => {
  it("AI 失败：零落账——巡不计、time 不走、mark 不动", async () => {
    prep();
    await narrateFeastBanquetBeat({ payload: { id: ID }, narrateOverride: failNarrate, roomName: "鱼定村" });
    expect(readInst().banquet).toBeUndefined();
    expect(gameStore.getState().time).toBe(5);
  });

  it("空正文：同样零落账", async () => {
    prep();
    await narrateFeastBanquetBeat({ payload: { id: ID }, narrateOverride: emptyNarrate, roomName: "鱼定村" });
    expect(readInst().banquet).toBeUndefined();
  });

  it("AI 成功：巡账落账+time+1，正文进公屏而 facts 不进正文", async () => {
    prep();
    const screen = [];
    await narrateFeastBanquetBeat({
      payload: { id: ID },
      narrateOverride: okNarrate, roomName: "鱼定村",
      addLog: (lines) => screen.push(...lines),
    });
    expect(readInst().banquet.round).toBe(1);
    expect(readInst().banquet.mark).toBe(1);
    expect(gameStore.getState().time).toBe(6);
    const narrated = screen.filter((l) => l.t === "narrator").map((l) => l.text).join("");
    expect(narrated).toContain("眉开眼笑");
    expect(narrated).not.toContain("系统事实");
  });

  it("换房：整条丢弃零落账", async () => {
    prep();
    await narrateFeastBanquetBeat({ payload: { id: ID }, narrateOverride: okNarrate, roomName: "锦官城" });
    expect(readInst().banquet).toBeUndefined();
  });

  it("没做菜 probe 拒：零落账零叙事", async () => {
    prep([]);
    const screen = [];
    await narrateFeastBanquetBeat({
      payload: { id: ID }, narrateOverride: okNarrate, roomName: "鱼定村",
      addLog: (lines) => screen.push(...lines),
    });
    expect(readInst().banquet).toBeUndefined();
    expect(screen.filter((l) => l.t === "narrator")).toHaveLength(0);
  });
});

// ── 切片 3 Review 修：读档纪元须在点击当下抓住（掌勺三巡 / 厨艺大赛呈菜）──────────────
// 读档（纪元推进）发生在 AI 叙事途中时，旧点击整条丢弃，不得把旧档的巡次落进新档。
// AI 叙事途中发生一次读档（纪元推进），读档后档面与点击时同形，只差纪元
const loadDuringNarrate = async () => { markGameReplaced(); return { ok: true, text: "头一道汤菜上去，满堂宾客喝得眉开眼笑。" }; };

describe("点击时抓纪元", () => {
  it("staleSinceClick：抓住点击时的纪元，读档后判旧", () => {
    const isStale = staleSinceClick();
    expect(isStale()).toBe(false);
    markGameReplaced();
    expect(isStale()).toBe(true);
  });

  it("掌勺三巡：叙事途中读档，旧点击整条丢弃、巡次不落账", async () => {
    prep();
    await narrateFeastBanquetBeat({ payload: { id: ID }, narrateOverride: loadDuringNarrate, roomName: "鱼定村", isStale: staleSinceClick() });
    expect(readInst().banquet).toBeUndefined();
    expect(gameStore.getState().time).toBe(5);
  });

  it("对照：旧写法每次重读当前纪元，读档后仍判「不旧」而落账（即原缺陷）", async () => {
    prep();
    await narrateFeastBanquetBeat({ payload: { id: ID }, narrateOverride: loadDuringNarrate, roomName: "鱼定村", isStale: () => isGameEpochStale(getGameEpoch()) });
    expect(readInst().banquet?.round).toBe(1);
  });

  it("两处处理器都在点击当下取 staleSinceClick，不再每次重读当前纪元", () => {
    const src = readFileSync("src/app/hooks/useBuildingHandlers.js", "utf8");
    for (const name of ["handleBanquetRound", "handleCookoffEntry"]) {
      const body = src.slice(src.indexOf(`const ${name} = useCallback(`), src.indexOf("}, [captureUndo]);", src.indexOf(`const ${name} = useCallback(`)));
      expect(body).toMatch(/const isStale = staleSinceClick\(\);[\s\S]*narrate\w+Beat\(/);
    }
    expect(src).not.toContain("isGameEpochStale(getGameEpoch())");
  });
});
