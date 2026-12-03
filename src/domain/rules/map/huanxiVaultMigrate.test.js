// P2-8 Review 修：欢喜堂库房改购买制后，玩家寄存物一次性迁回溪边小屋库房
import { describe, expect, it, beforeEach } from "vitest";
import { migrateHuanxiVaultChest } from "./homestead.js";

const localStorageMock = (() => {
  let store = {};
  return {
    getItem: (k) => (k in store ? store[k] : null),
    setItem: (k, v) => { store[k] = String(v); },
    removeItem: (k) => { delete store[k]; },
    clear: () => { store = {}; },
  };
})();

beforeEach(() => {
  localStorageMock.clear();
  globalThis.localStorage = localStorageMock;
});

describe("migrateHuanxiVaultChest", () => {
  it("寄存物迁到溪边小屋库房，原键清除，幂等", () => {
    const sword = { id: "x1", name: "青城松纹剑", quality: "蓝" };
    localStorage.setItem("qucuo_chest_欢喜堂库房", JSON.stringify([sword]));
    localStorage.setItem("qucuo_chest_溪边小屋", JSON.stringify([{ id: "h1", name: "青稞酒", quality: "白" }]));
    const r = migrateHuanxiVaultChest();
    expect(r.migrated).toBe(1);
    const home = JSON.parse(localStorage.getItem("qucuo_chest_溪边小屋"));
    expect(home.map((i) => i.name)).toEqual(["青稞酒", "青城松纹剑"]);
    expect(localStorage.getItem("qucuo_chest_欢喜堂库房")).toBeNull();
    // 再跑零操作不重复
    expect(migrateHuanxiVaultChest().migrated).toBe(0);
    expect(JSON.parse(localStorage.getItem("qucuo_chest_溪边小屋"))).toHaveLength(2);
  });

  it("从未开过箱（键不存在）零操作；空箱清键不迁", () => {
    expect(migrateHuanxiVaultChest().migrated).toBe(0);
    localStorage.setItem("qucuo_chest_欢喜堂库房", "[]");
    expect(migrateHuanxiVaultChest().migrated).toBe(0);
    expect(localStorage.getItem("qucuo_chest_欢喜堂库房")).toBeNull();
  });

  it("溪边小屋从未开过：寄存物落在预填家底之后不丢", () => {
    localStorage.setItem("qucuo_chest_欢喜堂库房", JSON.stringify([{ id: "x1", name: "安神檀香", quality: "绿" }]));
    migrateHuanxiVaultChest();
    const home = JSON.parse(localStorage.getItem("qucuo_chest_溪边小屋"));
    expect(home.some((i) => i.name === "安神檀香")).toBe(true);
    expect(home.length).toBeGreaterThan(1); // 预填家底仍在
  });
});
