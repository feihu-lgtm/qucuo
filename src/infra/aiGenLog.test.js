import "fake-indexeddb/auto";
import { describe, expect, it, vi } from "vitest";
import {
  _resetAiGenLogForTest, addAiGenRecord, getAiGenRecords, getAiGenVersion, importAiGenRecords, subscribeAiGen,
} from "./aiGenLog.js";

const rec = (id, extra = {}) => ({ id, ts: 1, turn: 3, branchId: "b1", category: "书信", names: ["苏唐"], output: `输出${id}`, ...extra });

describe("aiGenLog", () => {
  it("记下的记录能读回，并真正落进 IndexedDB（重置内存后仍在）", async () => {
    expect(await addAiGenRecord(rec("A1"))).toBe(true);
    expect((await getAiGenRecords()).map((r) => r.id)).toContain("A1");
    _resetAiGenLogForTest();
    expect((await getAiGenRecords()).find((r) => r.id === "A1")?.output).toBe("输出A1");
  });

  it("库还没读进来时就有新写入：之后读取时库里的旧记录照样并进来", async () => {
    await addAiGenRecord(rec("B1"));
    _resetAiGenLogForTest(); // 模拟刷新页面：内存空、库里有 B1
    await addAiGenRecord(rec("B2", { ts: 2 })); // 游戏一开局就有生成，先于任何读取
    const ids = (await getAiGenRecords()).map((r) => r.id);
    expect(ids).toEqual(expect.arrayContaining(["B1", "B2"]));
  });

  it("按时间线过滤：分叉出去的（旧分支 upTo 之后）不算这份存档的", async () => {
    await importAiGenRecords([
      rec("C1", { branchId: "root", turn: 5, ts: 10 }),
      rec("C2", { branchId: "root", turn: 9, ts: 11 }), // 回滚到第 6 回合后被抛弃的未来
      rec("C3", { branchId: "fork", turn: 7, ts: 12 }),
    ]);
    const lineage = [{ b: "root", upTo: 6 }, { b: "fork", upTo: null }];
    const ids = (await getAiGenRecords({ lineage, currentTurn: 8 })).map((r) => r.id).filter((id) => id.startsWith("C"));
    expect(ids).toEqual(["C1", "C3"]);
  });

  it("导入按 id 幂等，结果按时间先后", async () => {
    await importAiGenRecords([rec("D2", { ts: 20 }), rec("D1", { ts: 19 })]);
    await importAiGenRecords([rec("D2", { ts: 20, output: "新" })]);
    const d = (await getAiGenRecords()).filter((r) => r.id.startsWith("D"));
    expect(d.map((r) => r.id)).toEqual(["D1", "D2"]);
    expect(d[1].output).toBe("新");
  });

  it("新记一条会通知订阅方、版本号递增", async () => {
    const fn = vi.fn();
    const off = subscribeAiGen(fn);
    const v = getAiGenVersion();
    await addAiGenRecord(rec("E1"));
    expect(fn).toHaveBeenCalled();
    expect(getAiGenVersion()).toBeGreaterThan(v);
    off();
  });
});
