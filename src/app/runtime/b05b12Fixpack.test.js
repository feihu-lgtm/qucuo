// B05-B12 小修合集回归：B08 裸字符串归一/B09 读档横幅压尾/B11 同回合去重/B12 满血打坐
import { describe, it, expect, beforeEach } from "vitest";
import { normalizeInventoryEntry } from "../../domain/data/items/catalog.js";
import { meditate } from "../../features/cultivation/logic.js";

describe("B08 背包裸字符串读档归一（I02）", () => {
  it("「半袋青稞」字符串转为带 id/name/category 的杂物对象，幂等", () => {
    const a = normalizeInventoryEntry("半袋青稞");
    expect(a).toMatchObject({ name: "半袋青稞", category: "misc" });
    expect(a.id).toContain("legacy_str_");
    expect(normalizeInventoryEntry("半袋青稞")).toEqual(a);
  });
  it("同名裸串两件 id 不撞（按 id 删物不错杀）", async () => {
    const { backfillInventoryFromCatalog } = await import("../../domain/data/items/catalog.js");
    const out = backfillInventoryFromCatalog(["半袋青稞", "半袋青稞"]);
    expect(out[0].id).not.toBe(out[1].id);
    expect(out[0].name).toBe("半袋青稞");
    expect(out[1].name).toBe("半袋青稞");
  });
  it("物件条目原样走 backfill，非字符串空值放过", () => {
    const obj = { name: "霜牙", id: "x1" };
    expect(normalizeInventoryEntry(obj)).toMatchObject({ name: "霜牙" });
    expect(normalizeInventoryEntry(null)).toBeNull();
  });
});

describe("B12 满血打坐（不记相等气血变动）", () => {
  const base = { char: { hp: [100, 100], neigong: 10, special: { 体魄: 5 } }, skills: {}, time: 6, pot: 100 };
  it("满血：无 stat 气血行、desc 不含「气血回转」", () => {
    const r = meditate(base);
    expect(r.logs.some((l) => l.t === "stat")).toBe(false);
    expect(r.logs.every((l) => !String(l.text).includes("气血回转"))).toBe(true);
    expect(r.changes.char).toBeUndefined();
    expect(r.changes.time).toBeUndefined();
  });
  it("残血：照旧回血记 stat", () => {
    const r = meditate({ ...base, char: { ...base.char, hp: [50, 100] } });
    expect(r.logs.some((l) => l.t === "stat" && l.text.includes("50→"))).toBe(true);
  });
});

describe("B11 同回合相同 err/sys 去重（I19）", () => {
  it("addLog 同时刻同 t 同 text 的 err/sys 不重复落账，desc/stat 不动", async () => {
    const { addLog } = await import("./gameRuntime.js");
    const { gameActions, gameStore } = await import("../../store/gameStore.js");
    gameActions.setLog(() => []);
    const err = { t: "err", text: "  潜能不足，运气尚需8点潜能（现有3）" };
    addLog([err]);
    addLog([err]);
    addLog([{ ...err }]);
    const log1 = gameStore.getState().log.filter((l) => l.t === "err");
    expect(log1.length).toBe(1);
    // 不同 text 的 err 照落
    addLog([{ t: "err", text: "  潜能不足，拆招尚需12点潜能（现有3）" }]);
    expect(gameStore.getState().log.filter((l) => l.t === "err").length).toBe(2);
    // desc 重复不去重（连出两招同文本合法）
    addLog([{ t: "desc", text: "  你一拳打出。" }]);
    addLog([{ t: "desc", text: "  你一拳打出。" }]);
    expect(gameStore.getState().log.filter((l) => l.t === "desc").length).toBe(2);
    // sys 也不去重——help 这类玩家主动重输的指令回应句句相同，去重则第二次石沉大海
    addLog([{ t: "sys", text: "  可用指令：看/走/打坐……" }]);
    addLog([{ t: "sys", text: "  可用指令：看/走/打坐……" }]);
    expect(gameStore.getState().log.filter((l) => l.t === "sys").length).toBe(2);
  });
});

describe("B09 读档恢复横幅压尾（I18）", () => {
  it("恢复提示追加在旧日志之后，不插到最前", async () => {
    const { buildInitialGameState } = await import("../../engine/newGame.js");
    const restored = {
      snap: {
        savedAt: Date.now(), time: 30,
        preset: { id: "x", name: "x" },
        log: [{ t: "sys", text: "旧条目甲" }, { t: "desc", text: "旧条目乙" }],
        char: { name: "测试", hp: [10, 10] }, room: { name: "鱼定村", npcs: [] },
      },
    };
    const state = buildInitialGameState(restored, 1);
    const texts = state.log.map((l) => l.text);
    const bannerIdx = texts.findIndex((t) => String(t).includes("已从上次自动存档恢复进度"));
    expect(bannerIdx).toBeGreaterThan(-1);
    expect(bannerIdx).toBe(texts.length - 1);
    expect(texts[0]).toBe("旧条目甲");
  });
});
