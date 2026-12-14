import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it, vi } from "vitest";

describe("存档整包：AI 生成记录随档导出/导入", () => {
  beforeEach(() => {
    const data = new Map();
    vi.stubGlobal("localStorage", {
      getItem: (k) => (data.has(k) ? data.get(k) : null),
      setItem: (k, v) => { data.set(k, String(v)); },
      removeItem: (k) => { data.delete(k); },
      clear: () => data.clear(),
    });
  });

  it("导出只带这份存档时间线上的生成、一条一行、整个文件仍是合法 JSON", async () => {
    const { importAiGenRecords } = await import("./aiGenLog.js");
    await importAiGenRecords([
      { id: "G5_a", ts: 1, turn: 5, branchId: "root", category: "书信", names: ["苏唐"], output: "见字如面\n第二行" },
      { id: "G9_b", ts: 2, turn: 9, branchId: "root", category: "心账", names: [], output: "被回滚掉的未来" },
      { id: "G7_c", ts: 3, turn: 7, branchId: "fork", category: "端详", names: ["老孙"], output: "老孙抹了把汗" },
    ]);
    const { exportFullSave } = await import("./saves.js");
    const snap = { savedAt: 1, time: 8, preset: { id: "p" }, char: {}, room: {}, proseLineage: [{ b: "root", upTo: 6 }, { b: "fork", upTo: null }] };
    const text = await exportFullSave(snap, "测试");
    const parsed = JSON.parse(text);
    expect(parsed.aiLog.map((r) => r.id)).toEqual(["G5_a", "G7_c"]);
    expect(parsed.aiLog[0].output).toBe("见字如面\n第二行");
    const lines = text.split("\n");
    expect(lines.filter((l) => l.includes("苏唐") && l.includes("\"G5_a\"") && l.includes("见字如面"))).toHaveLength(1);
    expect(lines.some((l) => l.includes("老孙") && l.includes("\"G7_c\""))).toBe(true);
  });

  it("没有生成记录时 aiLog 是空数组，文件照样合法", async () => {
    const { exportFullSave } = await import("./saves.js");
    const snap = { savedAt: 1, time: 1, preset: { id: "p" }, char: {}, room: {}, proseLineage: [{ b: "空分支", upTo: null }] };
    expect(JSON.parse(await exportFullSave(snap)).aiLog).toEqual([]);
  });

  it("导入：随段落一起换到导入私域分支、id 加同一个戳；不覆盖本机，重复导入不增生", async () => {
    const { importSave } = await import("./saves.js");
    const { getAiGenRecords, importAiGenRecords } = await import("./aiGenLog.js");
    await importAiGenRecords([{ id: "G3_x", ts: 5, turn: 3, branchId: "b9", output: "本机原有" }]);
    const file = JSON.stringify({
      kind: "qucuo-save-export", version: 2,
      snapshot: { savedAt: 77, preset: { id: "p" }, char: {}, room: {}, proseLineage: [{ b: "b9", upTo: null }] },
      prose: [{ id: "P3_1", turn: 3, seq: 1, branchId: "b9", publicText: "段", witnesses: ["*"] }],
      aiLog: [{ id: "G3_x", ts: 6, turn: 3, branchId: "b9", output: "异机记录" }],
    });
    importSave(file);
    importSave(file);
    await new Promise((r) => setTimeout(r, 40));
    const all = await getAiGenRecords();
    expect(all.find((r) => r.id === "G3_x")?.output).toBe("本机原有");
    const imported = all.filter((r) => r.id.startsWith("G3_x_imp"));
    expect(imported).toHaveLength(1);
    expect(imported[0].branchId).toMatch(/^b9_imp/);
    expect(imported[0].output).toBe("异机记录");
  });
});
