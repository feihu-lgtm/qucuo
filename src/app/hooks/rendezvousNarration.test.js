// epoch 防串戏回归（书信赴约闭环 §6）：读档/换档后 rdv.scene 补写一字不落。
// 放 app 层：features 层不许 import app 模块（层级红线）。
import { describe, it, expect } from "vitest";
import { narrateRendezvousInBackground } from "../../app/hooks/rendezvousNarration.js";
import { markGameReplaced } from "../../store/gameStore.js";
import { backfillInBackground } from "../../engine/ports/backfill.js";
// ── epoch 防串戏（书信赴约闭环 §6）：读档/换档后回到的补写一字不落 ──

describe("PR1-④ epoch 过期不落日志", () => {
  it("换档 epoch 轮转后，rdv.scene 回填不写进日志", async () => {
    const log = [];
    const setLog = (fn) => {
      const next = typeof fn === "function" ? fn(log) : fn;
      log.length = 0; log.push(...next);
    };
    // 先落一行带 fillKey 的事实标头（模拟见面标头已在日志）
    log.push({ t: "sys", text: "  ✦ 赴约·鱼丽｜雅江·熊猫谷", fillKey: "rdvscene:rdv_x" });
    const narration = { key: "rdvscene:rdv_x", request: { sys: "s", user: "u" } };
    const p = narrateRendezvousInBackground(narration, { canAsk: () => true, setLog, apiCfg: { provider: "none" } });
    // AI 飞行中玩家读档——epoch 轮转
    markGameReplaced();
    await p;
    // 无论是失败还是过期，日志里不许出现 fillProse 回填行
    expect(log.some((e) => e.fillProse)).toBe(false);
  });

  it("backfill 机制本身：isStale 为真时即使 ask 成功也不落", async () => {
    const written = [];
    const setLog = (fn) => {
      const next = typeof fn === "function" ? fn(written) : fn;
      written.length = 0; written.push(...next);
    };
    written.push({ t: "sys", text: "锚", fillKey: "k1" });
    await backfillInBackground("k1", {
      canAsk: () => true,
      isStale: () => true,
      setLog,
      ask: async () => "描写正文",
      parse: (t) => ({ 0: t }),
    });
    expect(written.some((e) => e.fillProse)).toBe(false);
  });
});
