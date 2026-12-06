// @vitest-environment jsdom
// 切片 5：四段策略板与车轮战接力条——喂预估/本地态即可渲染；改打法走回调；样式红线。
import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Race4Board } from "./Race4Board.jsx";
import { GauntletRelay, gauntletRelayOf } from "../../duel/GauntletRelay.jsx";

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

// jsdom 下 import.meta.url 不是 file:，文案加载器改从仓库相对路径读同一份文案。
vi.mock("../../../../copy/loadCopy.js", async () => {
  const { readFileSync: read } = await import("node:fs");
  return { loadCopy: (name) => read(`src/copy/${name}`, "utf8") };
});

const PLAN = {
  horse: { id: "h1", label: "青海骢", bonus: 6, spooked: false }, startStamina: 80, horseFed: true, meiduoPrepDone: false,
  field: ["梅朵", "丹增", "白玛次仁"], trippers: ["白玛次仁"], spook: null, championScore: 78,
  segments: [
    { name: "起跑", tactic: "qiangdao", rate: 55, forcedFail: false, staminaAfter: 60, scatterRisk: 0, tripRisk: 27 },
    { name: "河滩", tactic: "genfeng", rate: 55, forcedFail: false, staminaAfter: 52, scatterRisk: 25, tripRisk: 0 },
    { name: "山弯", tactic: "huma", rate: 65, forcedFail: false, staminaAfter: 64, scatterRisk: 0, tripRisk: 0 },
    { name: "冲刺", tactic: "chongci", rate: 0, forcedFail: true, staminaAfter: 14, scatterRisk: 0, tripRisk: 27 },
  ],
  estimate: "无绊估算",
};
const TACTICS = ["qiangdao", "genfeng", "huma", "chongci"];

let host, root;
beforeEach(() => { host = document.createElement("div"); document.body.appendChild(host); root = createRoot(host); });
afterEach(() => { act(() => root.unmount()); host.remove(); });

describe("四段策略板", () => {
  it("逐段打法、成功率、段后体力与风险提示；点选走回调", () => {
    const onPick = vi.fn();
    act(() => root.render(<Race4Board plan={PLAN} tactics={TACTICS} onPick={onPick} />));
    expect(host.textContent).toContain("坐骑 青海骢（坐骑加成 +6）");
    expect(host.textContent).toContain("会使绊子：白玛次仁");
    expect(host.textContent).toContain("对抗段被使绊子 27%");
    expect(host.textContent).toContain("河滩撒瓦 25% · 护马可避");
    expect(host.textContent).toContain("冲刺必失手");
    expect(host.querySelectorAll(".pm-tag")).toHaveLength(4);
    expect(host.textContent).toContain("逐段成功率与段后体力为无绊估算");
    expect(host.querySelectorAll('.pm-op[aria-checked="true"]')).toHaveLength(4);
    const huma = [...host.querySelectorAll(".pm-seg")][1].querySelector('.pm-op:nth-child(3)');
    act(() => huma.dispatchEvent(new MouseEvent("click", { bubbles: true })));
    expect(onPick).toHaveBeenCalledWith(1, "huma");
  });
  it("吃绊条件告警逐条列出", () => {
    const plan = { ...PLAN, segments: PLAN.segments.map((seg, i) => (i === 2 ? { ...seg, tripWarnings: [{ from: "起跑", chance: 27, kind: "sprintFail" }, { from: "河滩", chance: 27, kind: "exhausted" }] } : seg)) };
    act(() => root.render(<Race4Board plan={plan} tactics={TACTICS} onPick={() => {}} />));
    expect(host.textContent).toContain("若起跑段被使绊子（27%），到这段体力不足 30，冲刺必失手");
    expect(host.textContent).toContain("若河滩段被使绊子（27%），这段后体力跌破 20，下一段判定 -20");
  });
  it("没有预估（无马）时不渲染", () => {
    act(() => root.render(<Race4Board plan={null} tactics={TACTICS} onPick={() => {}} />));
    expect(host.textContent).toBe("");
  });
});

describe("车轮战接力条", () => {
  it("敌方不超过场上上限时不出现（旧行为不变）", () => {
    expect(gauntletRelayOf({ total: 2, field: [{}, {}], queue: [], fieldMax: 2 })).toBeNull();
  });
  it("替补队列、已倒下人数、场上人数", () => {
    const relay = gauntletRelayOf({ total: 5, field: [{ name: "甲", alive: true }, { name: "乙", alive: false }], queue: [{ name: "丙" }, { name: "丁" }], fieldMax: 2 });
    expect(relay).toEqual({ total: 5, onField: 1, fieldMax: 2, down: 2, queue: ["丙", "丁"] });
    act(() => root.render(<GauntletRelay total={5} field={[{ name: "甲", alive: true }]} queue={[{ name: "丙" }]} fieldMax={2} />));
    expect(host.textContent).toContain("敌方共 5 人 · 已倒下 3");
    expect(host.textContent).toContain("替补：丙");
  });
});

describe("切片 5 样式红线", () => {
  const files = ["src/ui/screens/buildings/paoma/Race4Board.jsx", "src/ui/screens/buildings/paoma/paoma.css", "src/ui/screens/duel/GauntletRelay.jsx", "src/ui/screens/duel/gauntletRelay.css"].map((f) => readFileSync(f, "utf8"));
  it("零内联 style、零 emoji、零渐变阴影、圆角只 0/2px、无裸色值", () => {
    for (const text of files) {
      expect(text).not.toMatch(/style=\{\{/);
      expect(text).not.toMatch(/\p{Extended_Pictographic}/u);
      expect(text).not.toMatch(/gradient|box-shadow|text-shadow|drop-shadow/);
      for (const m of text.matchAll(/border-radius:\s*([^;]+);/g)) expect(["0", "2px"]).toContain(m[1].trim());
      expect(text).not.toMatch(/#[0-9a-f]{3,8}\b/i);
    }
  });
});
