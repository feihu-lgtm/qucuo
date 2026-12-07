// PAOMA-5a 会期副本叙事先行：进场/移动/仪程/会场行动走 festival.beat，
// AI 失败/空正文/stale/换房零状态；成功才落 paomaFestival 系统态 + 真实耗时；世界规则只开张推钟。
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { gameStore } from "../../store/gameStore.js";
import { bindTurnRuntime } from "../../features/turnRuntime.js";
import { getTurnContext, PHASE, turnMonitor, withTurnContext } from "../../infra/turnMonitor.js";
import { narratePaomaFairBeat } from "./paomaFairBeat.js";
import { paomaFairRule } from "../../features/dungeon/paomaFair.js";
import { fairOf } from "../../plugins/dungeon/rules/paomaFair.js";

bindTurnRuntime({ getTurnContext, PHASE, turnMonitor, withTurnContext });

const t = (day, hour) => (day - 1) * 24 + hour;
const prep = (over = {}) => gameStore.setState({
  time: t(28, 2), room: { name: "后山平台", npcs: [] }, innerRoomName: "跑马场",
  flags: [], char: { name: "主角", money: 100 }, varTree: {}, inv: [], paomaFestival: null, ...over,
});
const ok = async () => ({ ok: true, text: "经幡猎猎，你挤进了会场。" });
const enter = (narrateOverride, extra = {}) => narratePaomaFairBeat({
  kind: "enter", payload: { entrance: "participant" }, narrateOverride, roomName: "后山平台", ...extra,
});
const snap = () => {
  const s = gameStore.getState();
  return JSON.stringify({ time: s.time, pf: s.paomaFestival, vt: s.varTree, money: s.char.money });
};

describe("PAOMA-5a 会期叙事先行零状态铁律", () => {
  it("AI 失败 / 空正文：零状态（不进场不耗时）", async () => {
    for (const fail of [async () => ({ ok: false }), async () => ({ ok: true, text: "  " })]) {
      prep();
      const before = snap();
      await enter(fail);
      expect(snap()).toBe(before);
    }
  });

  it("stale / 换房：整条丢弃零状态", async () => {
    prep();
    const before = snap();
    await enter(ok, { isStale: () => true });
    expect(snap()).toBe(before);
    prep();
    await enter(async () => {
      gameStore.setState({ room: { name: "天都镇", npcs: [] } });
      return { ok: true, text: "人潮涌动。" };
    });
    const s = gameStore.getState();
    expect(s.time).toBe(t(28, 2));
    expect(s.paomaFestival).toBeNull();
  });

  it("不在后山平台：探闸拒，零状态", async () => {
    prep({ room: { name: "天都镇", npcs: [] } });
    const before = snap();
    await enter(ok, { roomName: "天都镇" });
    expect(snap()).toBe(before);
  });

  it("AI 成功：落脚入口房、耗 1 时辰、只写系统态不碰 varTree/银两；正文不含 facts", async () => {
    prep();
    const screen = [];
    await enter(ok, { addLog: (lines) => screen.push(...lines) });
    const s = gameStore.getState();
    expect(s.time).toBe(t(28, 3));
    expect(fairOf(s.paomaFestival, 1).cursor).toEqual({ entrance: "participant", room: "会场彩门" });
    expect(s.varTree).toEqual({});
    expect(s.char.money).toBe(100);
    const narrated = screen.filter((l) => l.t === "narrator").map((l) => l.text).join("");
    expect(narrated).toContain("经幡猎猎");
    expect(narrated).not.toContain("事件：");
  });

  it("仪程不在落点房：拒且零状态", async () => {
    prep();
    await enter(ok);
    const before = snap();
    await narratePaomaFairBeat({ kind: "rite", payload: { riteId: "验马" }, narrateOverride: ok, roomName: "后山平台" });
    expect(snap()).toBe(before);
  });
});

describe("PAOMA-5a 世界规则只开张推钟", () => {
  it("会期内开张，只写 paomaFestival，不替玩家进场；会期外零变化", () => {
    const out = paomaFairRule.run({ time: t(28, 5), room: { name: "后山平台" }, paomaFestival: null });
    expect(Object.keys(out.changes)).toEqual(["paomaFestival"]);
    expect(fairOf(out.changes.paomaFestival, 1)).toMatchObject({ status: "running", cursor: null, doneRites: [] });
    expect(paomaFairRule.run({ time: t(12, 5), room: { name: "后山平台" }, paomaFestival: null })).toBeNull();
    expect(paomaFairRule.run({ time: t(28, 5), room: { name: "后山平台" }, paomaFestival: out.changes.paomaFestival })).toBeNull();
  });
});

it("Review 0001：地宫插件禁用（VITE_QUCUO_DISABLE_DUNGEON=1）时会期世界规则不注册", () => {
  const src = readFileSync(new URL("./useWorldRulesRunner.js", import.meta.url), "utf8");
  const uses = src.split("\n").filter((l) => /\bpaomaFairRule\b/.test(l) && !/^import /.test(l));
  expect(uses).toHaveLength(1);
  expect(uses[0]).toMatch(/weddingRuleEnabled\(import\.meta\.env\) \? \[[^\]]*\bpaomaFairRule\b[^\]]*\] : \[\]/);
});

describe("PAOMA-5b 会期世界规则子时只钉签", () => {
  it("正日子时钉当届一路进 midnightDraw，不落 midnight 记录、不动权威与生死", async () => {
    const out = paomaFairRule.run({ time: t(30, 23), room: { name: "后山平台" }, paomaFestival: null, varTree: {} });
    const fest = out.changes.paomaFestival;
    expect(fest.midnightDraw[1].eventId).toBeTruthy();
    expect(fest.midnight || {}).toEqual({});
    expect(fest.authorityScore ?? 60).toBe(60);
    expect(Object.keys(out.changes)).toEqual(["paomaFestival"]);
  });

  it("会首安保读组织者后台安保档；5c 前后台缺省视同无安保", async () => {
    const { midnightSecurityOf } = await import("../../features/dungeon/paomaFair.js");
    const { SECURITY_TIERS } = await import("../../plugins/dungeon/rules/organizerBackend.js");
    expect(midnightSecurityOf({ time: t(30, 23), varTree: {} })).toBe(SECURITY_TIERS.无);
    const vt = { 世界: { 盛事: { paomaFair_1: { 后台: { configured: true, config: { 安保: "土司兵" } } } } } };
    expect(midnightSecurityOf({ time: t(30, 23), varTree: vt })).toBe(SECURITY_TIERS.土司兵);
  });
});

describe("PAOMA-5c 会首后台叙事先行零状态铁律", () => {
  const config = {
    规格: "大宴", 预算: { 垫付: 30 }, 规矩: "康巴藏人", 席面: "全羊席", 礼乐: "锣鼓班", 宾客座次: [],
    安保: "镖局护院", 招商外售: [], 赛程: ["saima", "shejian", "wubi"], 裁判: "驯马老汉", 会期招商: [],
  };
  const setup = (narrateOverride, extra = {}) => narratePaomaFairBeat({
    kind: "organizerSetup", payload: { config }, narrateOverride, roomName: "后山平台", ...extra,
  });
  const prepSetup = () => prep({ time: t(20, 8), char: { name: "主角", money: 100 }, companionState: {} });

  it("AI 失败 / 空正文 / stale：零状态（不扣垫付聘金、不耗时、不落后台）", async () => {
    for (const run of [
      () => setup(async () => ({ ok: false })),
      () => setup(async () => ({ ok: true, text: " " })),
      () => setup(ok, { isStale: () => true }),
    ]) {
      prepSetup();
      const before = snap();
      await run();
      expect(snap()).toBe(before);
    }
  });

  it("AI 成功：扣垫付+聘金、耗 2 时辰、落 盛事.paomaFair_1 后台", async () => {
    prepSetup();
    await setup(async () => ({ ok: true, text: "大帐里，你拍板定下章程。" }));
    const s = gameStore.getState();
    expect(s.char.money).toBe(100 - 30 - 10);
    expect(s.time).toBe(t(20, 10));
    expect(s.varTree.世界.盛事.paomaFair_1.后台.configured).toBe(true);
  });
});

describe("G3 年度总魁领奖经 handlePaomaFair 透传（kind annualClaim）", () => {
  const LEDGER = { 总魁: { 1: { key: "player", name: "主角", points: 120, wins: 12, player: true, claimed: false } } };
  const claimPrep = (over = {}) => prep({
    time: t(400, 8), room: { name: "鱼定土司", npcs: [] }, innerRoomName: "前厅",
    varTree: { 世界: { 跑马赛绩: LEDGER } }, ...over,
  });
  const claim = (narrateOverride, extra = {}) => narratePaomaFairBeat({ kind: "annualClaim", payload: {}, narrateOverride, roomName: "鱼定土司", ...extra });
  const full = () => {
    const s = gameStore.getState();
    return JSON.stringify({ time: s.time, flags: s.flags, inv: s.inv, vt: s.varTree, money: s.char.money });
  };

  it("AI 失败 / stale / 不在土司府：零状态", async () => {
    claimPrep();
    let before = full();
    await claim(async () => ({ ok: false }));
    expect(full()).toBe(before);
    await claim(ok, { isStale: () => true });
    expect(full()).toBe(before);
    claimPrep({ room: { name: "后山平台", npcs: [] } });
    before = full();
    await claim(ok, { roomName: "后山平台" });
    expect(full()).toBe(before);
  });

  it("AI 成功：称号旗 + 侠名 +30 + 金鞍一副，清待领；再领零状态", async () => {
    claimPrep();
    await claim(async () => ({ ok: true, text: "土司亲手把金鞍交到你手里。" }));
    const s = gameStore.getState();
    expect(s.flags).toContain("title_paoma_zongkui");
    expect(s.varTree.世界.人生.名号.侠名).toBe(30);
    expect(s.inv.filter((it) => it.name === "跑马山传世金鞍")).toHaveLength(1);
    expect(s.varTree.世界.跑马赛绩.总魁[1]).toMatchObject({ claimed: true, saddle: true });
    const before = full();
    await claim(ok);
    expect(full()).toBe(before);
  });
});
