// @vitest-environment jsdom
// 切片 5 × #897：暗流群战 3+ 敌生产入口 → duelLineup → TeamDuelScreen 车轮战接力条（渲染级集成）。
// 链路全用生产函数：foe.crimeGang（#897 生成即持久化的同伙）→ duelLineup（只读在册团伙，返回 3+ 敌）
// → TeamDuelScreen（前 2 人上场、其余排队）→ 真打一回合击倒一人 → refillField 原位顶上 → 接力条同步。
import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { duelLineup } from "../../../domain/rules/companion/companion.js";
import { ensureNpcCombatData } from "../../../domain/rules/npc/npcGeneration.js";
import TeamDuelScreen from "../TeamDuelScreen.jsx";

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

vi.mock("../../../copy/loadCopy.js", async () => {
  const { readFileSync: read } = await import("node:fs");
  return { loadCopy: (name) => read(`src/copy/${name}`, "utf8") };
});

// 主犯同生产里进对战前一样带齐战斗数据（ensureNpcCombatData）；同伙走 #897 的 crimeGang 在册名单。
const FOE = ensureNpcCombatData({
  name: "黑指姆", id: "crime_heizhimu_boss", forcedHostile: true, levelCap: 2, carry: [],
  crimeGang: [{ name: "黑指姆·甲", id: "gang_a", levelCap: 1 }, { name: "黑指姆·乙", id: "gang_b", levelCap: 1 }],
}, { levelCap: 2 });

// 玩家一方：最小真实角色；招式借团伙成员装配出的真实招谱（ensureNpcCombatData 生成）
const playerOf = (lineup) => ({
  char: { name: "你", hp: [300, 300], special: { 力量: 9, 身法: 9, 体魄: 9, 智谋: 5, 气运: 5 }, waigong: 80, neigong: 40 },
  moveset: lineup.enemies[1].moveset,
});

let host, root;
beforeEach(() => { host = document.createElement("div"); document.body.appendChild(host); root = createRoot(host); });
afterEach(() => { act(() => root.unmount()); host.remove(); vi.restoreAllMocks(); });
const clickEl = (el) => act(() => el.dispatchEvent(new MouseEvent("click", { bubbles: true })));
const findText = (sel, text) => [...host.querySelectorAll(sel)].find((el) => el.textContent.includes(text));
const relayText = () => host.querySelector(".gt-relay")?.textContent || "";

describe("暗流群战车轮战接力（#897 crimeGang → duelLineup → TeamDuelScreen）", () => {
  it("duelLineup 读在册团伙给出 3 敌、团战；进屏前 2 人上场，接力条列出替补", () => {
    const lineup = duelLineup({}, FOE);
    expect(lineup.enemies.map((e) => e.name)).toEqual(["黑指姆", "黑指姆·甲", "黑指姆·乙"]);
    expect(lineup.team).toBe(true);
    const { char, moveset } = playerOf(lineup);
    act(() => root.render(<TeamDuelScreen enemies={lineup.enemies} companions={[]} playerChar={char} playerInv={[]} playerMoveset={moveset} onFinish={() => {}} />));
    expect(relayText()).toContain("场上 2 / 2");
    expect(relayText()).toContain("敌方共 3 人 · 已倒下 0");
    expect(relayText()).toContain("替补：黑指姆·乙");
  });

  it("真打一回合击倒场上一人 → 替补原位顶上，接力条「已倒下 / 替补」同步", () => {
    // 回合内的命中/选目标随机固定住，免得偶发闪避让「必有人倒下」不成立
    const rand = vi.spyOn(Math, "random").mockReturnValue(0.42);
    const lineup = duelLineup({}, FOE);
    // 只把第一位改成一击即倒（其余装配原样），保证这一回合必有人倒下
    const enemies = lineup.enemies.map((e, i) => (i === 0 ? { ...e, combatStats: { ...(e.combatStats || {}), hp: [1, 100], energy: [10, 10] } } : e));
    const { char, moveset } = playerOf(lineup);
    act(() => root.render(<TeamDuelScreen enemies={enemies} companions={[]} playerChar={char} playerInv={[]} playerMoveset={moveset} onFinish={() => {}} />));
    expect(relayText()).toContain("替补：黑指姆·乙");
    // 出招向导：选一招（攻击类优先）→ 打谁选黑指姆 → 就绪 → 出击
    // BATTLE-3 四门：先开「出招」一门，招式卡才出来
    clickEl(findText(".bg-gate", "出招"));
    const moves = [...host.querySelectorAll(".move-button-1")].filter((el) => el.getAttribute("data-on") === "false");
    const attack = moves.find((el) => !/防|守|御/.test(el.textContent)) || moves[0];
    clickEl(attack);
    const target = [...host.querySelectorAll(".mobile-duel-control")].find((el) => el.textContent.startsWith("黑指姆（"));
    if (target) clickEl(target);
    const ready = findText("span", "就绪 ▸");
    if (ready) clickEl(ready);
    const fire = findText("span", "出击 ▸");
    expect(fire).toBeTruthy();
    clickEl(fire);
    expect(relayText()).toContain("已倒下 1");
    expect(relayText()).toContain("替补已尽");
    expect(relayText()).toContain("场上 2 / 2");
    rand.mockRestore();
  });
});
