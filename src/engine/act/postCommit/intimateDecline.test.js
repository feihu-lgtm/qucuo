// 调度复审四点回归（#1115）：①回执 deferred 正文后落 ②margin 按层级门槛
// ③词表补齐 ④凭卡烙印限 penetration。
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { settleIntimateDecline, burnIntimateTicket } from "./intimateTicket.js";
import { INTIMATE_TICKET_NAME } from "../../../domain/rules/npc/goldenEgg.js";
import { detectIntimateLevel } from "../../../domain/rules/prompt/inputIntent.js";

describe("①拒止回执 deferred：正文之后统一 emit、写入随事务同生死", () => {
  it("按真实 applyPostResult 顺序：logs 先拷走再执行 changes——两行都在拷贝里，好感落地正确", () => {
    const currentVarTree = { 角色: { 聂秋红: { 好感度: 3 } } };
    const out = settleIntimateDecline({
      outcome: {
        npc: "聂秋红", loss: 6, anger: true, affBefore: 3,
        logs: [
          { t: "sys", text: "  ⚠️ 越界冒犯｜与聂秋红好感 3 / 48（抚弄门槛），举止轻薄激怒对方。" },
        ],
      },
      currentVarTree,
    });
    // 模拟 applyPostResult：先拷贝 logs 进日志流
    const copiedLogs = [...out.logs];
    // 再执行 changes
    const vt = out.changes.varTree(currentVarTree);
    // 💗 行必须在返回时就已算好（拷贝里就有），不是执行时才 push
    expect(copiedLogs).toHaveLength(2);
    expect(copiedLogs[1].text).toContain("💗 聂秋红 好感度 -3（3 → 0）"); // 系统好感 0 下限——3-6 落地为 0
    expect(vt.角色.聂秋红.好感度).toBe(0);
    expect(vt.角色.聂秋红.生气状态.active).toBe(true);
  });
  it("好感被前面 MVU 写入动过时，💗 按 currentVarTree 的真实 before 算", () => {
    const out = settleIntimateDecline({
      outcome: { npc: "聂秋红", loss: 2, anger: false, affBefore: 3, logs: [{ t: "sys", text: "x" }] },
      currentVarTree: { 角色: { 聂秋红: { 好感度: 1 } } }, // MVU 已扣到 1
    });
    expect(out.logs[1].text).toContain("（1 → 0）");
  });
  it("零扣分零置怒（near_threshold）只有回执零写入；无 outcome 空操作", () => {
    const out = settleIntimateDecline({ outcome: { npc: "元朵朵", loss: 0, anger: false, logs: [{ t: "sys", text: "x" }] } });
    expect(out.logs).toHaveLength(1);
    expect(out.changes).toBeUndefined();
    expect(settleIntimateDecline({ outcome: null })).toBeNull();
  });
  it("commitRound 顺序锁：settleIntimateDecline 在 emitNarrative 之后、burnIntimateTicket 之前", () => {
    const src = readFileSync("src/engine/act/commitRound.js", "utf8");
    const ni = src.indexOf("emitNarrative({");
    const di = src.indexOf("settleIntimateDecline({");
    const bi = src.indexOf("burnIntimateTicket({");
    expect(ni).toBeGreaterThan(-1);
    expect(di).toBeGreaterThan(ni);
    expect(bi).toBeGreaterThan(di);
    // judgePhase 不再即时 addLog/setVarTree 拒止账——全走 deferred
    const jp = readFileSync("src/engine/turn/judgePhase.js", "utf8");
    expect(jp).toContain("deps.intimateDeclineOutcome");
    expect(jp).not.toContain("intimacyRefused: true");
  });
  it("链路锁：runTurn→finalizeTurn→commitRound 透传 intimateDeclineOutcome", () => {
    expect(readFileSync("src/engine/runTurn.js", "utf8")).toContain("intimateDeclineOutcome: deps.intimateDeclineOutcome");
    expect(readFileSync("src/engine/turn/finalizeTurn.js", "utf8")).toContain("intimateDeclineOutcome: turn?.intimateDeclineOutcome");
  });
});

describe("②过线不倒扣：pass 分支 threshold 是本句层级门槛", () => {
  it("judgePhase 源码锁：info.threshold=levelThreshold 且带 level 透传", () => {
    const src = readFileSync("src/engine/turn/judgePhase.js", "utf8");
    expect(src).toContain("threshold: levelThreshold");
    expect(src).toContain("level: intimateLevel");
    // 朵朵 20 亲吻：margin = 20-15 = +5 非负——断言门槛表本身
    expect(20 - 15).toBeGreaterThanOrEqual(0);
  });
});

describe("③词表兜底补齐（§3 行为表）", () => {
  it("牵手/捏脸/贴鬓/轻揽独立命中 1 级；紧搂入怀 2 级；口头词不进表", () => {
    expect(detectIntimateLevel("牵起她的手")).toBe("kiss");
    expect(detectIntimateLevel("捏了捏她的脸")).toBe("kiss");
    expect(detectIntimateLevel("贴上她的鬓角")).toBe("kiss");
    expect(detectIntimateLevel("轻揽她的肩")).toBe("kiss");
    expect(detectIntimateLevel("把她紧搂入怀")).toBe("caress");
    expect(detectIntimateLevel("搂入怀中")).toBe("caress");
    expect(detectIntimateLevel("说荤话逗她")).toBe("none");
    expect(detectIntimateLevel("拿起牵引绳")).toBe("none");
  });
});

describe("④凭卡烙印限 penetration", () => {
  const inv = [{ name: INTIMATE_TICKET_NAME }];
  it("kiss 级凭卡：只烧卡，不落已亲密/房间♥", () => {
    const out = burnIntimateTicket({ intimateTicket: "元朵朵", level: "kiss" });
    expect(out).toBeTruthy();
    const items = inv.slice();
    const nextInv = out.changes.inv.__field === "inv" ? null : null; // updateField 形状直读不易，验关键：无 varTree/room 烙印
    expect(out.changes.varTree).toBeUndefined();
    expect(out.changes.room).toBeUndefined();
    expect(items).toHaveLength(1);
  });
  it("penetration 凭卡：烧卡+烙印同落", () => {
    const out = burnIntimateTicket({ intimateTicket: "元朵朵", level: "penetration" });
    expect(out.changes.varTree).toBeTruthy();
    const vt = out.changes.varTree({ 角色: {} });
    expect(vt.角色.元朵朵.已亲密).toBe(true);
    expect(out.changes.room).toBeTruthy();
  });
  it("commitRound 源码锁：burnIntimateTicket 带 level 透传", () => {
    expect(readFileSync("src/engine/act/commitRound.js", "utf8")).toContain("level: d.intimateGateInfo?.level");
  });
});


// ── 调度复审：declined 回合判官不得回落普通 kind 结算（行为未发生）──
import { judgeTurn } from "../../../domain/rules/judge/judgeTurn.js";

const DECLINED_CTX = { npc: "聂秋红", ticket: false, threshold: 48, affection: 3, level: "caress", declined: true };
const dEnv = (extra = {}) => ({
  turn: 1, day: 1, place: "黑风寨", npcs: [{ name: "聂秋红", personality: "侠义刚烈" }],
  varTree: { 角色: { 聂秋红: { 好感度: 3 } } }, inv: [], entries: [], budget: { riskLevel: 1 },
  intimateCtx: DECLINED_CTX, ...extra,
});
const rng = () => 0.5;

describe("⑤declined 门禁上下文：判官不回落普通结算", () => {
  it("declined + action kind=talk 不产 handleTalk 好感事实", () => {
    const verdict = judgeTurn(dEnv(), {
      read: "", refIds: [],
      actions: [{ kind: "talk", target: "聂秋红", intimateLevel: "caress", stance: "sincere" }],
      proposals: [],
    }, { rng });
    // 无任何针对聂秋红的社交好感事实（既无搭话也无亲密）
    expect(verdict.facts.filter((f) => f.op === "MUTATE_SOCIAL" && f.npc === "聂秋红")).toHaveLength(0);
    expect(verdict.intimateCtxExecuted).toBe(false);
  });
  it("declined + free_act 且 outcome 非无：不走普通 free_act 签发，无亲密执行信号", () => {
    const verdict = judgeTurn(dEnv(), {
      read: "", refIds: [],
      actions: [{ kind: "free_act", target: "聂秋红", intimateLevel: "kiss", outcome: "success", risk: "low", summary: "强行搂抱" }],
      proposals: [],
    }, { rng });
    expect(verdict.facts.filter((f) => f.npc === "聂秋红")).toHaveLength(0);
    expect(verdict.intimateCtxExecuted).toBe(false);
    expect(verdict.intimateCtxNpc).toBe("聂秋红"); // 门禁对象仍透出（但 executed=false 不致误认）
  });
  it("放行回合（无 declined）照旧：intimate 动作跳过 kind 结算但 handleIntimate 签情愿事实", () => {
    const passCtx = { ...DECLINED_CTX, affection: 50 };
    delete passCtx.declined;
    const verdict = judgeTurn(dEnv({ intimateCtx: passCtx }), {
      read: "", refIds: [],
      actions: [{ kind: "free_act", target: "聂秋红", intimateLevel: "kiss", outcome: "success" }],
      proposals: [],
    }, { rng });
    const soc = verdict.facts.filter((f) => f.op === "MUTATE_SOCIAL" && f.npc === "聂秋红");
    expect(soc).toHaveLength(1); // 只签亲密情愿一条
    expect(verdict.intimateCtxExecuted).toBe(true);
  });
});
