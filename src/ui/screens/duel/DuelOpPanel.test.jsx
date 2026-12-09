// #667 胜负措辞按战斗性质分档：切磋维持原文，地宫遭遇战与镇宫首领战不再写「切磋」。
import { describe, expect, it } from "vitest";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import DuelOpPanel, { DUEL_WORDING } from "./DuelOpPanel.jsx";

const panelHtml = (props) => renderToStaticMarkup(
  <DuelOpPanel selecting={false} moveset={[]} playerEnergy={[0, 0]} battleItems={[]} npcMovesetLocal={[]} revealedNpcMoves={[]} {...props} />,
);

describe("胜负措辞分档（#667）", () => {
  it("默认切磋维持原措辞", () => {
    const html = panelHtml({ outcome: "win", phase: "result" });
    expect(html).toContain("切磋已分胜负");
    expect(html).toContain("结束切磋");
  });

  it("镇宫首领战胜出：明示首领伏诛、地宫已打通，收尾按钮引向清点战利品", () => {
    const result = panelHtml({ kind: "boss", outcome: "win", phase: "result" });
    expect(result).toContain("镇宫首领伏诛");
    expect(result).toContain("地宫已打通");
    expect(result).not.toContain("切磋");
    expect(panelHtml({ kind: "boss", outcome: "win", phase: "over" })).toContain("清点战利品");
  });

  it("地宫遭遇战不写切磋", () => {
    const html = panelHtml({ kind: "fight", outcome: "win", phase: "result" });
    expect(html).toContain(DUEL_WORDING.fight.win.replace("◆ ", ""));
    expect(html).not.toContain("切磋");
  });
});

describe("BATTLE-3 四门", () => {
  const gates = {
    satchel: { tabs: { 丹药: [], 膳食: [{ item: { name: "黄金家族诈马全席" }, total: 1, ok: true, eff: { kind: "荤膳", hpRestore: 0.46, bellyCost: 1, scale: 1 } }] }, bellyUsed: 0, bellyMax: 3 },
    withdraw: { allowed: true, label: "抽身", baseOdds: 0.6, methods: [], attempts: 0 },
  };
  it("选招时先见四门：出招、锦囊、易位、抽身，抽身写明成算", () => {
    const html = panelHtml({ selecting: true, phase: "select", npc: { name: "甲" }, combatBuff: {}, gates });
    for (const word of ["出招", "锦囊", "易位", "抽身", "约6成", "腹余3"]) expect(html).toContain(word);
    expect(html).not.toContain("用道具");
  });
  it("切磋时抽身一门作拱手", () => {
    const html = panelHtml({ selecting: true, phase: "select", npc: { name: "甲" }, combatBuff: {}, gates: { ...gates, withdraw: { allowed: true, label: "拱手" } } });
    expect(html).toContain("拱手");
  });
  it("抽身而去、拱手认输各有收场措辞", () => {
    expect(panelHtml({ outcome: "withdraw", phase: "result", endNote: "withdraw" })).toContain("你抽身而去");
    expect(panelHtml({ outcome: "lose", phase: "result", endNote: "yield" })).toContain("你拱手认输");
  });
});

describe("BATTLE-3 破境", () => {
  const gates = { satchel: { tabs: { 丹药: [], 膳食: [] }, bellyUsed: 0, bellyMax: 3 }, withdraw: { allowed: true, label: "拱手" } };
  it("心火满时四门上沿亮出破境；未满不出", () => {
    const on = panelHtml({ selecting: true, phase: "select", npc: { name: "甲" }, combatBuff: {}, gates, canBreak: true, formOptions: [{ id: "怒目", name: "金刚怒目", gain: "", loss: "" }] });
    expect(on).toContain("破 境");
    const off = panelHtml({ selecting: true, phase: "select", npc: { name: "甲" }, combatBuff: {}, gates });
    expect(off).not.toContain("破 境");
  });
  it("破境当回合提示惊鸿一式", () => {
    expect(panelHtml({ selecting: true, phase: "select", npc: { name: "甲" }, combatBuff: {}, gates, jingHongPending: true })).toContain("惊鸿一式");
  });
});
