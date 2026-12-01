// 戏台亮账验收：人名对人名条目、传闻/直陈口吻分层、地理传播过滤、封顶。
import { describe, expect, it } from "vitest";
import { buildDramaEntries } from "./dramaLedger.js";
import { buildDefaultRegistry } from "../../data/livingWorld/index.js";

const registry = buildDefaultRegistry();
const mkEvent = (over = {}) => ({
  id: "wev_1", day: 3, turn: 72, kind: "编队冲突",
  text: "打箭炉一带，康巴茶马帮与黑风寨游骑遭遇交手，康巴茶马帮占了上风。",
  district: "打箭炉", knownDistricts: ["打箭炉", "鱼定村"],
  winnerSquad: "sq_chama_caravan", loserSquad: "sq_heifeng_raiders",
  ...over,
});

describe("戏台亮账 buildDramaEntries", () => {
  it("编队交手事件翻成人名对人名的传闻条目（主体+对象+描叙）", () => {
    const state = {
      room: { name: "打箭炉" },
      varTree: { 世界: { 事件录: [mkEvent()] } },
    };
    const [entry] = buildDramaEntries(state, registry);
    expect(entry.tone).toBe("rumor");
    expect(entry.text).toContain("听说");
    // 人名对人名：茶马帮首位成员 张商人、黑风游骑首位 大胡子朱四
    expect(entry.text).toContain("张商人");
    expect(entry.text).toContain("大胡子朱四");
    expect(entry.text).toContain("占了上风");
    expect(entry.text).toContain("放话");
  });

  it("风声未传到的据点不收录（地理传播纪律）", () => {
    const far = {
      room: { name: "锦官城" },
      varTree: { 世界: { 事件录: [mkEvent()] } },
    };
    expect(buildDramaEntries(far, registry)).toHaveLength(0);
    const near = {
      room: { name: "鱼定村" },
      varTree: { 世界: { 事件录: [mkEvent()] } },
    };
    expect(buildDramaEntries(near, registry)).toHaveLength(1);
  });

  it("关系册边用直陈口吻、按亲密度递进的措辞", () => {
    const state = {
      room: { name: "天都镇" },
      varTree: { 世界: { 关系册: { "阿旺|张商人": { closeness: 3, lastTurn: 96, tag: "同好" } } } },
    };
    const [entry] = buildDramaEntries(state, registry);
    expect(entry.tone).toBe("direct");
    expect(entry.text).not.toContain("听说");
    expect(entry.text).toContain("阿旺");
    expect(entry.text).toContain("张商人");
    expect(entry.text).toContain("同好相交");
    expect(entry.text).toContain("过命的交情");
  });

  it("合并排序按回合新→旧并封顶", () => {
    // 用不同胜/负编队组合造 15 条异文事件——同对子重复事件按新教义本就该去重，
    // 封顶测的是异文条目的排序与截取。
    const squads = ["sq_chama_caravan", "sq_heifeng_raiders", "sq_tusi_patrol", "sq_xueshan_pilgrims", "sq_kagyu_doctors"];
    const combos = [];
    for (const w of squads) for (const l of squads) if (w !== l) combos.push([w, l]);
    const events = Array.from({ length: 15 }, (_, i) => mkEvent({
      id: `wev_${i}`, turn: i * 10,
      winnerSquad: combos[i][0], loserSquad: combos[i][1],
    }));
    const state = {
      room: { name: "打箭炉" },
      varTree: { 世界: { 事件录: events } },
    };
    const entries = buildDramaEntries(state, registry, { limit: 12 });
    expect(entries).toHaveLength(12);
    expect(entries[0].turn).toBeGreaterThan(entries[entries.length - 1].turn);
  });

  it("同文条目去重只留最新一条——一字差不并排躺", () => {
    const state = {
      room: { name: "打箭炉" },
      varTree: { 世界: { 事件录: [mkEvent({ id: "wev_a", turn: 10 }), mkEvent({ id: "wev_b", turn: 20 })] } },
    };
    const entries = buildDramaEntries(state, registry);
    expect(entries).toHaveLength(1);
    expect(entries[0].id).toBe("wev_b");
  });

  it("缺成员编队回落编队名直录事件原文", () => {
    const state = {
      room: { name: "打箭炉" },
      varTree: { 世界: { 事件录: [mkEvent({ winnerSquad: "sq_unknown_x", loserSquad: "sq_unknown_y" })] } },
    };
    const [entry] = buildDramaEntries(state, registry);
    expect(entry.text).toContain("康巴茶马帮");
  });
});
