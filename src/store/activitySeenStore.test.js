// 「新活动」红点的已看账：点开即记，持久化到 localStorage，读写出错不炸，超额只丢最旧的。
import { describe, expect, it } from "vitest";
import { ACTIVITY_SEEN_CAP, ACTIVITY_SEEN_KEY, createActivitySeenStore, unseenKeys } from "./activitySeenStore.js";

const memoryStorage = (initial = {}) => {
  const data = { ...initial };
  return { getItem: (k) => (k in data ? data[k] : null), setItem: (k, v) => { data[k] = String(v); }, data };
};

describe("activitySeenStore", () => {
  it("记已看：去重、只追加新键，写回 localStorage，下次启动读得回来", () => {
    const storage = memoryStorage();
    const { store, markSeen } = createActivitySeenStore(storage);
    expect(markSeen(["dungeon:a", "dungeon:a", "", null])).toBe(true);
    expect(markSeen(["dungeon:a"])).toBe(false);
    markSeen(["quest:q:1"]);
    expect(store.getState().keys).toEqual(["dungeon:a", "quest:q:1"]);
    expect(JSON.parse(storage.data[ACTIVITY_SEEN_KEY])).toEqual(["dungeon:a", "quest:q:1"]);
    expect(createActivitySeenStore(storage).store.getState().keys).toEqual(["dungeon:a", "quest:q:1"]);
  });

  it("超过上限只丢最旧的；坏数据与抛错的存储都退回空账，照常能记", () => {
    const { store, markSeen } = createActivitySeenStore(memoryStorage());
    markSeen(Array.from({ length: ACTIVITY_SEEN_CAP + 5 }, (_, i) => `k${i}`));
    expect(store.getState().keys).toHaveLength(ACTIVITY_SEEN_CAP);
    expect(store.getState().keys[0]).toBe("k5");
    expect(createActivitySeenStore(memoryStorage({ [ACTIVITY_SEEN_KEY]: "{oops" })).store.getState().keys).toEqual([]);
    const broken = { getItem: () => { throw new Error("private"); }, setItem: () => { throw new Error("quota"); } };
    const b = createActivitySeenStore(broken);
    expect(b.markSeen(["x"])).toBe(true);
    expect(b.store.getState().keys).toEqual(["x"]);
  });

  it("unseenKeys 保持顺序，接受数组或 Set", () => {
    expect(unseenKeys(["a", "b", "c"], ["b"])).toEqual(["a", "c"]);
    expect(unseenKeys(["a", "b"], new Set(["a"]))).toEqual(["b"]);
  });
});

describe("已看账按局号分开", () => {
  it("换一局（局号变了）就不继承上一局看过的键；老存档没局号时照旧", async () => {
    const { gameStore } = await import("./gameStore.js");
    const { activitySeenStore, markActivitySeen, keysInScope } = await import("./activitySeenStore.js");
    gameStore.setState({ varTree: { 世界: { 局号: "第一局" } } });
    markActivitySeen(["quest:snow:0"]);
    expect(keysInScope(activitySeenStore.getState().keys, "第一局")).toContain("quest:snow:0");
    expect(keysInScope(activitySeenStore.getState().keys, "第二局")).not.toContain("quest:snow:0");
    gameStore.setState({ varTree: { 世界: {} } });
    markActivitySeen(["quest:old:0"]);
    expect(keysInScope(activitySeenStore.getState().keys, "")).toContain("quest:old:0");
    expect(keysInScope(activitySeenStore.getState().keys, "第一局")).not.toContain("quest:old:0");
  });

  it("新开一局发新局号", async () => {
    const { withNewRunId } = await import("../utils/runId.js");
    const a = withNewRunId({ 世界: { 威望: 3, 局号: "旧" } });
    expect(a.世界.威望).toBe(3);
    expect(a.世界.局号).toBeTruthy();
    expect(a.世界.局号).not.toBe("旧");
  });
});
