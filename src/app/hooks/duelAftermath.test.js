// PR-4 战后主栏四段顺序：① 结算账单 →【战果】 ② 逐回合战报与结局（结局描写 + 战果叙事回填）
// ③ 市井恶行收场 ④ 同伴反应。回填按锚点原位插入，AI 回包早晚不改段落先后。
import { describe, expect, it } from "vitest";
import { foldResultIntoEnding, orderDuelAftermath } from "./duelAftermath.js";
import { battleResultLine, duelFactLogs, DUEL_END_SLOT, DUEL_RESULT_SLOT } from "../../domain/rules/combat/duelBrief.js";
import { insertBackfill } from "../../domain/rules/log/backfill.js";

const KEY = "duel_t1";
const rounds = [{ text: "你一掌拍去" }, { text: "对方倒地" }];
const settleLogs = [
  { t: "sys", text: "  ── 与恶丐切磋 ──" },
  { t: "sys", text: "  账：战斗结算 银两 +5" },
];
const resultLine = battleResultLine({ outcome: "lose", foeName: "恶丐", fightKind: "hostile", remainingHp: [3, 100], spoils: { money: 0, items: [] } });
const texts = (log) => log.map((e) => e.text.trim());

describe("orderDuelAftermath", () => {
  it("抬头 → 结算账单 →【战果】→ 逐回合 → 结局", () => {
    const ordered = orderDuelAftermath({ settleLogs, factLines: duelFactLogs(rounds, KEY, "你败了", {}), resultLine });
    const t = texts(ordered);
    expect(t[0]).toBe("── 与恶丐切磋 ──");
    expect(t[1]).toBe("账：战斗结算 银两 +5");
    expect(t[2]).toMatch(/^【战果】你败了/);
    expect(t.at(-1)).toBe("结局 你败了");
    expect(ordered[2].fillKey).toBeUndefined();
  });
  it("没有抬头时结算账单打头", () => {
    const t = texts(orderDuelAftermath({ settleLogs: [settleLogs[1]], factLines: duelFactLogs(rounds, KEY, "你败了", {}), resultLine }));
    expect(t[0]).toBe("账：战斗结算 银两 +5");
  });
});

describe("foldResultIntoEnding", () => {
  it("战果叙事并进结局段（结局在前），战果槽清掉；没有战果原样", () => {
    expect(foldResultIntoEnding({ 0: "a", [DUEL_END_SLOT]: "尘埃落定。", [DUEL_RESULT_SLOT]: "这一场终究是你败了。" }))
      .toEqual({ 0: "a", [DUEL_END_SLOT]: "尘埃落定。\n\n这一场终究是你败了。" });
    expect(foldResultIntoEnding({ [DUEL_RESULT_SLOT]: "只有战果" })).toEqual({ [DUEL_END_SLOT]: "只有战果" });
    const plain = { 0: "a" };
    expect(foldResultIntoEnding(plain)).toBe(plain);
  });
});

describe("四段顺序在回填后仍成立（回包后到也一样）", () => {
  it("① 结算 →【战果】② 回合描写、结局描写与战果叙事 ③ 恶行收场 ④ 同伴反应", () => {
    let log = orderDuelAftermath({ settleLogs, factLines: duelFactLogs(rounds, KEY, "你败了", {}), resultLine });
    // ③ 恶行收场与 ④ 同伴反应先落（模拟 AI 战报回包晚到）
    log = [...log, { t: "sys", text: "  市井恶行收场：恶丐逃了。", fillKey: "crime_1:end", fillSlot: 0 }, { t: "npc", text: "  夏明珠：你没事吧？" }];
    // 战报回包晚到，按锚点插回
    log = insertBackfill(log, KEY, foldResultIntoEnding({ 0: "第一回合描写", 1: "第二回合描写", [DUEL_END_SLOT]: "结局描写", [DUEL_RESULT_SLOT]: "战果叙事" }));
    const t = texts(log).filter(Boolean);
    const at = (s) => t.findIndex((x) => x.startsWith(s));
    expect(at("账：战斗结算")).toBeLessThan(at("【战果】"));
    expect(at("【战果】")).toBeLessThan(at("第一回合描写"));
    expect(at("第二回合描写")).toBeLessThan(at("结局描写"));
    expect(t[at("结局描写")]).toContain("战果叙事");
    expect(at("结局描写")).toBeLessThan(at("市井恶行收场"));
    expect(at("市井恶行收场")).toBeLessThan(at("夏明珠"));
  });
});
