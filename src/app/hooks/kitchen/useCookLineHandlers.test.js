// 起灶统一 W2-1（QZ-2.3）主厨开火叙事流：预裁不过不调 AI、面板留着；AI 成功才扣料入库，
// 自由组合用 ⟦菜名⟧ 起名，苏唐批进苏唐栏；AI 失败/空正文/换房零落账；菜库三用法同步落账。
import { beforeEach, describe, expect, it, vi } from "vitest";
import { gameStore } from "../../../store/gameStore.js";
import { bindTurnRuntime } from "../../../features/turnRuntime.js";
import { getTurnContext, PHASE, turnMonitor, withTurnContext } from "../../../infra/turnMonitor.js";
import { readStove } from "../../../domain/rules/kitchen/qizaoLedger.js";
import { unlockSuTang } from "../../../domain/rules/companion/companionAnimals.js";
import { getPromptDef } from "../../../domain/rules/prompt/registry.js";
import { COOK_FAIL_TEXT, applyStoredDishUse, narrateCookFire } from "./useCookLineHandlers.js";
import { mergeKitchenLineHandlers } from "./lineHandlers.js";

vi.mock("../../../copy/loadCopy.js", async () => {
  const { readFileSync } = await import("node:fs");
  return { loadCopy: (name) => readFileSync(`src/copy/${name}`, "utf8") };
});

bindTurnRuntime({ getTurnContext, PHASE, turnMonitor, withTurnContext });

const draft = (patch = {}) => ({ slots: ["雅江嫩豆腐", "贡措海盐", null, null, null], techniqueId: "炖", cookwareId: null, flavorId: null, intent: "汤要清", ...patch });
const prep = (patch = {}) => gameStore.setState({
  time: 10 * 24 + 8, room: { name: "鱼定村", npcs: [] }, innerRoomName: "老孙饭馆", flags: [], questProgress: {}, log: [],
  char: { name: "主角", money: 10, hp: [40, 100], special: { 体魄: 5, 身法: 5, 根骨: 5, 悟性: 5 } },
  inv: [{ name: "雅江嫩豆腐" }, { name: "大葱" }, { name: "牦牛腱子肉" }, { name: "贡措海盐" }],
  companionState: {},
  varTree: { 角色: {}, 世界: { 灶艺: {}, 驻灶: { atStove: true, service: "closed", venueId: "laosun_kitchen", district: "鱼定村", innerRoom: "老孙饭馆" } } },
  ...patch,
});
const store = () => readStove(gameStore.getState().varTree).dishStore;
const texts = () => (gameStore.getState().log || []).map((l) => l.text);

beforeEach(() => prep());

describe("主厨开火 · 叙事先行", () => {
  it("未启用前哨的等待间隙换房也不写掌火日志、不调用叙事", async () => {
    const narrateOverride = vi.fn();
    const pending = narrateCookFire({ draft: draft(), narrateOverride });
    gameStore.setState({ innerRoomName: "歇马居" });
    expect((await pending).ok).toBe(false);
    expect(narrateOverride).not.toHaveBeenCalled();
    expect(texts()).toEqual([]);
    expect(store()).toEqual([]);
  });
  it("提示词已登记且含「」直引规范与两种标记写法", () => {
    const sys = getPromptDef("block", "kitchen.cook.sys").text();
    expect(sys).toMatch(/「」/);
    expect(sys).toMatch(/无引号/);
    expect(sys).toContain("⟦菜名:");
    expect(sys).toContain("⟦苏唐批⟧");
    expect(getPromptDef("call", "kitchen.cook").blocks).toEqual(["kitchen.cook.sys", "kitchen.cook.user"]);
    const user = getPromptDef("block", "kitchen.cook.user").text({ beat: { technique: "炖", facts: "x" } });
    expect(user).toContain("菜名：须起名");
  });

  it("空料槽预裁不过：不调 AI、不写日志、零状态", async () => {
    const narr = vi.fn();
    const before = gameStore.getState();
    const r = await narrateCookFire({ draft: draft({ slots: [null, null, null, null, null] }), narrateOverride: narr });
    expect(r.ok).toBe(false);
    expect(r.refuse).toContain("先下料");
    expect(narr).not.toHaveBeenCalled();
    expect(gameStore.getState().inv).toEqual(before.inv);
    expect(texts()).toEqual([]);
  });

  it("未练成的技法预裁不过并说明原因", async () => {
    const r = await narrateCookFire({ draft: draft({ techniqueId: "爆" }), narrateOverride: vi.fn() });
    expect(r.refuse).toContain("还没练成");
  });

  it("自由组合：说书人 ⟦菜名⟧ 起名，扣料入库，主栏依次出练功行、出菜正文、出锅行", async () => {
    let beat = null;
    const r = await narrateCookFire({
      draft: draft(),
      narrateOverride: async (b) => { beat = b; return { ok: true, text: "豆腐滑进汤里，盐花化开。\n⟦菜名:盐花豆腐汤⟧" }; },
    });
    expect(r.ok).toBe(true);
    expect(beat.dishName).toBeNull();
    expect(beat.intent).toBe("汤要清");
    expect(beat.materials).toBe("雅江嫩豆腐、贡措海盐");
    const s = store();
    expect(s).toHaveLength(1);
    expect(s[0].name).toBe("盐花豆腐汤");
    expect([1, 2]).toContain(s[0].portions);
    const inv = gameStore.getState().inv.map((it) => it.name);
    expect(inv).not.toContain("雅江嫩豆腐");
    expect(inv).not.toContain("贡措海盐");
    expect(inv).toContain("大葱");
    const lines = texts();
    expect(lines[0]).toMatch(/^ {2}这一锅用到.*基础分 \d+。$/);
    expect(lines[1]).toBe("  豆腐滑进汤里，盐花化开。");
    expect(lines[2]).toBe(`  盐花豆腐汤出锅，入菜库 ${s[0].portions} 份。`);
    expect(lines.join("")).not.toContain("⟦");
  });

  it("命中菜谱用谱名，⟦菜名⟧ 不得改名；苏唐在队时苏唐批进苏唐栏", async () => {
    prep({ companionState: unlockSuTang({}, { now: 100 }) });
    let beat = null;
    await narrateCookFire({
      draft: draft({ slots: ["牦牛腱子肉", "贡措海盐", null, null, null] }),
      narrateOverride: async (b) => { beat = b; return { ok: true, text: "骨汤滚了三滚。⟦菜名:乱改的名⟧\n⟦苏唐批⟧盐下早了。⟦/苏唐批⟧" }; },
    });
    expect(beat.dishName).toBe("牦牛骨汤");
    expect(beat.suTang).toBe(true);
    expect(store()[0].name).toBe("牦牛骨汤");
    const su = gameStore.getState().log.filter((l) => l.channel === "sutang");
    expect(su.map((l) => l.text)).toEqual(["  苏唐批：盐下早了。"]);
  });

  it("说书人漏写 ⟦菜名⟧ 时按 cookDish 默认起名，不丢菜", async () => {
    await narrateCookFire({ draft: draft(), narrateOverride: async () => ({ ok: true, text: "汤成了。" }) });
    expect(store()[0].name).toBe("炖雅江嫩豆腐");
  });

  for (const [label, narr] of [["AI 失败", async () => ({ ok: false })], ["AI 空正文", async () => ({ ok: true, text: " ⟦菜名:空⟧ " })]]) {
    it(`${label}：料不扣、菜不入库、灶艺账不动，只记一行系统提示`, async () => {
      const before = gameStore.getState();
      const r = await narrateCookFire({ draft: draft(), narrateOverride: narr });
      expect(r.ok).toBe(false);
      const after = gameStore.getState();
      expect(after.inv).toEqual(before.inv);
      expect(after.varTree).toEqual(before.varTree);
      expect(texts().at(-1)).toBe(COOK_FAIL_TEXT);
    });
  }

  it("叙事飞行期间人离开了灶房：整条丢弃，零落账、不写失败行", async () => {
    const before = gameStore.getState();
    await narrateCookFire({
      draft: draft(),
      narrateOverride: async () => { gameStore.setState({ innerRoomName: "歇马居" }); return { ok: true, text: "……" }; },
    });
    const after = gameStore.getState();
    expect(after.inv).toEqual(before.inv);
    expect(after.varTree).toEqual(before.varTree);
    expect(texts()).not.toContain(COOK_FAIL_TEXT);
  });

  it("同名菜第二锅叠份数，出锅行写叠份", async () => {
    prep({ inv: [{ name: "雅江嫩豆腐" }, { name: "雅江嫩豆腐" }] });
    const one = draft({ slots: ["雅江嫩豆腐", null, null, null, null] });
    const ok = async () => ({ ok: true, text: "豆腐下锅。" });
    await narrateCookFire({ draft: one, narrateOverride: ok });
    const first = store()[0].portions;
    gameStore.setState({ time: gameStore.getState().time + 2 });
    await narrateCookFire({ draft: one, narrateOverride: ok });
    expect(store()).toHaveLength(1);
    expect(store()[0].portions).toBeGreaterThan(first);
    expect(texts().at(-1)).toContain("同名的又添");
  });
});

describe("菜库三用法（上菜走备餐面板）", () => {
  const seed = () => prep({
    varTree: {
      角色: { 老孙: { 好感度: 10 } },
      世界: { 灶艺: {}, 驻灶: { atStove: true, dishStore: [{ seq: 1, name: "炖豆腐", materials: ["雅江嫩豆腐"], techniqueId: "炖", portions: 2 }] } },
    },
  });
  it("吃一份回血、份数减一，写事实行", () => {
    seed();
    expect(applyStoredDishUse(1, "eat").ok).toBe(true);
    expect(gameStore.getState().char.hp[0]).toBeGreaterThan(40);
    expect(store()[0].portions).toBe(1);
    expect(texts().at(-1)).toMatch(/^ {2}吃了一份炖豆腐，气血回了 \d+。$/);
  });
  it("分赠涨好感，打包进行囊并在份数归零时除名", () => {
    seed();
    applyStoredDishUse(1, "gift", { target: "老孙" });
    expect(gameStore.getState().varTree.角色.老孙.好感度).toBe(14);
    applyStoredDishUse(1, "pack");
    expect(store()).toEqual([]);
    expect(gameStore.getState().inv.some((it) => it.name === "炖豆腐")).toBe(true);
  });
  it("没人可送、库里没有都拒做零状态", () => {
    seed();
    expect(applyStoredDishUse(1, "gift").refuse).toBeTruthy();
    expect(applyStoredDishUse(9, "eat").refuse).toBeTruthy();
    expect(store()[0].portions).toBe(2);
  });
});

describe("处理器合并", () => {
  it("主厨与副厨处理器同表合并不重名", () => {
    const merged = mergeKitchenLineHandlers({ handleCook: () => {} }, { handleSnackPrepare: () => {} }, { handleCookFire: () => {}, handleCookDishUse: () => {} });
    expect(Object.keys(merged)).toEqual(["handleCook", "handleSnackPrepare", "handleCookFire", "handleCookDishUse"]);
  });
});

describe("仙品菜记流光（档位改名 · 第六档流光）", () => {
  it("withDishGlow 只改菜库里那一条的 glow 键；没有流光原样返回", async () => {
    const { withDishGlow } = await import("./useCookLineHandlers.js");
    const changes = { varTree: (vt) => ({ ...vt, 世界: { 驻灶: { dishStore: [{ seq: 1, name: "甲" }, { seq: 2, name: "乙" }] } } }) };
    const out = withDishGlow(changes, 2, { h: 9, o: 9, d: "v", t: 3 });
    expect(out.varTree({}).世界.驻灶.dishStore).toEqual([{ seq: 1, name: "甲" }, { seq: 2, name: "乙", glow: { h: 9, o: 9, d: "v", t: 3 } }]);
    expect(withDishGlow(changes, 2, null)).toBe(changes);
  });
});
