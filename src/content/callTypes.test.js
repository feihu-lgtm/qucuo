import { describe, expect, it } from "vitest";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { CALL_TYPES, callRouteOf, callTypeOf, resolveCallRoute, setCallRoute, withModelOverride } from "./callTypes.js";

function sourceFiles(dir) {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) return sourceFiles(p);
    return /\.(js|jsx)$/.test(name) && !/\.test\./.test(name) ? [p] : [];
  });
}

describe("调用分派表", () => {
  it("全仓登记过的每一个调用都归到某一类（新增调用要在 callTypes 里补一行）", () => {
    const ids = new Set();
    for (const file of sourceFiles("src")) {
      for (const m of readFileSync(file, "utf-8").matchAll(/definePrompt\(\s*"call",\s*"([^"]+)"/g)) ids.add(m[1]);
    }
    const missing = [...ids].filter((id) => !callTypeOf(id, "")).sort();
    expect(ids.size).toBeGreaterThan(30);
    expect(missing).toEqual([]);
  });

  it("说书润色通道按用途标签细分", () => {
    const of = (label) => callTypeOf("storyteller.flavor", label)?.id;
    expect(of("切磋战报")).toBe("duel");
    expect(of("生死战报")).toBe("duel");
    expect(of("战前过场")).toBe("duel");
    expect(of("斗蛐蛐说书")).toBe("duel");
    expect(of("端详描写")).toBe("inspect");
    expect(of("环顾描写")).toBe("inspect");
    expect(of("浪漫CG现写")).toBe("romance");
    expect(of("结算描写")).toBe("main");
    expect(of("进门开场")).toBe("main");
    expect(of("酒馆夜报")).toBe("kitchen");
    expect(of("品尝场景")).toBe("kitchen");
    expect(of("地宫氛围润色")).toBe("dungeon");
    expect(of("companion-chatter")).toBe("flavor");
    expect(of("说书润色")).toBe("flavor");
  });

  it("出厂分派：切磋、日总结、端详、备料走小模型；书信、地宫、亲密场景留主模型", () => {
    const ch = (callId, label) => resolveCallRoute(callId, label, {}, {}).small;
    expect(ch("storyteller.flavor", "切磋战报")).toBe(true);
    expect(ch("day.summary")).toBe(true);
    expect(ch("inspect.describe")).toBe(true);
    expect(ch("world.prep")).toBe(true);
    expect(ch("pigeon.reply")).toBe(false);
    expect(ch("dungeon.beat")).toBe(false);
    expect(ch("storyteller.flavor", "浪漫CG现写")).toBe(false);
    expect(ch("turn.main")).toBe(false);
  });

  it("玩家改动覆盖出厂分派；改回出厂就不再存；旧版 channel 照认；表外调用沿用自己的 small 标记", () => {
    let routing = setCallRoute({}, "letters", { key: "small" });
    expect(routing).toEqual({ letters: { key: "small" } });
    expect(resolveCallRoute("pigeon.reply", "", {}, { callRouting: routing })).toMatchObject({ typeId: "letters", key: "small", small: true });
    routing = setCallRoute(routing, "letters", { key: "main" });
    expect(routing).toEqual({});
    routing = setCallRoute({}, "main", { model: " gemini-4-neon ", fallback: { key: "k1", model: "deepseek-chat" } });
    expect(callRouteOf("main", { callRouting: routing })).toMatchObject({ key: "main", model: "gemini-4-neon", fallback: { key: "k1", model: "deepseek-chat" }, changed: true });
    expect(callRouteOf("letters", { callRouting: { letters: { channel: "small" } } })).toMatchObject({ key: "small", channel: "small" });
    expect(resolveCallRoute("some.future.call", "", { small: true }, {})).toMatchObject({ typeId: null, key: "small", small: true, fallback: null });
  });

  it("指定型号换掉对应字段（Vertex 用 vertexModel）", () => {
    expect(withModelOverride({ apiType: "openai", model: "a" }, "b").model).toBe("b");
    expect(withModelOverride({ apiType: "vertex", vertexModel: "a" }, "b").vertexModel).toBe("b");
    expect(withModelOverride({ model: "a" }, "")).toEqual({ model: "a" });
  });

  it("类别 id 不重复", () => {
    const ids = CALL_TYPES.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});
