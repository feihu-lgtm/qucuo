// U12 金蛋链：gate/settle 纯函数行为测试。
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { gateGoldenEgg, settleEggNarrative, eggSignInChange, isDuoduo } from "./goldenEgg.js";
import { eggAlreadyClaimed, eggGameDay } from "../../domain/rules/npc/goldenEgg.js";

const duoduo = { name: "元朵朵" };
const mkState = (time = 0, npcState = {}) => ({
  time, npcState, char: { special: { 气运: 5 } }, inv: [],
  room: { name: "村口", npcs: [] }, innerRoomName: null,
});
const aiPrize = { name: "铜铃小鼓", category: "misc", desc: "摇起来叮当作响。", mood: "small", reaction: "朵朵抢过去摇了两下。", narrative: "金鸟扑棱棱落在她肩头，尾羽一抖落下一颗金蛋。你接过来当场敲开——里头滚出一只铜铃小鼓。朵朵抢过去先摇了两下。" };

describe("gateGoldenEgg", () => {
  it("非朵朵拒、今日已领拒、可开带品阶", () => {
    expect(gateGoldenEgg(mkState(), { name: "张三" }).pass).toBe(false);
    const claimed = mkState(0, { duoduoGoldenEgg: { lastDay: 0 } });
    const g2 = gateGoldenEgg(claimed, duoduo);
    expect(g2.pass).toBe(false);
    expect(g2.alreadyClaimed).toBe(true);
    const ok = gateGoldenEgg(mkState(), duoduo, { quality: "绿" });
    expect(ok.pass).toBe(true);
    expect(ok.quality).toBe("绿");
  });
  it("跨日可再领", () => {
    const s = mkState(24, { duoduoGoldenEgg: { lastDay: 0 } });
    expect(gateGoldenEgg(s, duoduo).pass).toBe(true);
  });
});

describe("settleEggNarrative", () => {
  it("AI 正文进日志、奖品按品阶落真物件、签到记账、目击记忆", () => {
    const state = mkState();
    const res = settleEggNarrative(state, { prize: aiPrize, quality: "绿", narrativeText: aiPrize.narrative, openingState: state });
    expect(res).toBeTruthy();
    expect(res.item.name).toBe("铜铃小鼓");
    expect(res.item.quality).toBe("绿");
    expect(res.item.goldenEgg).toBe(true);
    const all = res.logs.map((l) => l.text).join("");
    expect(all).toContain("金鸟扑棱棱落在她肩头");
    expect(all).toContain("已入行囊");
    // 签到账与行囊都是函数式/值写入
    const npcStateAfter = res.changes.npcState({});
    expect(npcStateAfter.duoduoGoldenEgg.lastDay).toBe(0);
    expect(res.changes.inv([])).toHaveLength(1);
    expect(res.fact.摘要).toContain("铜铃小鼓");
  });

  it("空正文/无奖品——零落账（返回 null）", () => {
    const state = mkState();
    expect(settleEggNarrative(state, { prize: aiPrize, quality: "绿", narrativeText: "", openingState: state })).toBeNull();
    expect(settleEggNarrative(state, { prize: null, quality: "绿", narrativeText: "有正文", openingState: state })).toBeNull();
  });

  it("正文不含预制句——开场两行与手写兜底句不得直出（grep 守卫同口径）", () => {
    const state = mkState();
    const res = settleEggNarrative(state, { prize: aiPrize, quality: "绿", narrativeText: aiPrize.narrative, openingState: state });
    const all = res.logs.map((l) => l.text).join("");
    // 预制开场两行原句
    expect(all).not.toContain("才不情不愿递过来：开吧开吧");
    // 手写兜底反应原句
    expect(all).not.toContain("那是她的鸟！她的金蛋！");
    expect(all).not.toContain("你的手气比我的鸟还抠");
  });

  it("同日重裁防重——签到写入后 gate 即拒（重裁落空零落账）", () => {
    const state = mkState();
    const res = settleEggNarrative(state, { prize: aiPrize, quality: "绿", narrativeText: aiPrize.narrative, openingState: state });
    const npcState = res.changes.npcState(state.npcState);
    const after = { ...state, npcState };
    expect(eggAlreadyClaimed(npcState, state.time)).toBe(true);
    expect(gateGoldenEgg(after, duoduo).pass).toBe(false);
  });
});

describe("U12 grep 守卫：预制句只作提示词 facts，不得直出玩家正文", () => {
  const PREWRITTEN = [
    "才不情不愿递过来",
    "那是她的鸟！她的金蛋！",
    "你的手气比我的鸟还抠",
    "越描越黑，最后跺着脚",
  ];
  it("features/app 落账链源码不含预制开场/兜底句", () => {
    for (const f of ["src/features/npc/goldenEgg.js", "src/app/hooks/eggBackfill.js", "src/app/hooks/useScreenHandlers.js"]) {
      const src = readFileSync(f, "utf8");
      for (const line of PREWRITTEN) {
        expect(src.includes(line), `${f} 不应含预制句「${line}」`).toBe(false);
      }
    }
  });
  it("预制句只留在 domain 提示词素材区", () => {
    const src = readFileSync("src/domain/rules/npc/goldenEgg.js", "utf8");
    expect(src).toContain("只作提示词 facts");
  });
});
