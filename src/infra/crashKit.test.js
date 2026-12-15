// @vitest-environment jsdom
// 崩溃救援工具：白话原因、报错全文、出错前存档的下载格式能被「从文件导入存档」读回、
// 续玩时写自动存档并把另一份留进槽位（同类只留最新一份）。
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  crashReportText, downloadSaveSnapshot, explainCrash, lastGoodSnapshot, RESCUE_SLOT_PREFIX, resumeFromSnapshot,
} from "./crashKit.js";
import { autoSave, importSave, listSlots, loadAutoSave, loadSlot, saveToSlot } from "./saves.js";

const snap = (tag, savedAt = 1000) => ({ preset: { id: "p", name: "曲措" }, char: { name: tag }, savedAt, time: 255 });

afterEach(() => { vi.restoreAllMocks(); });

describe("explainCrash", () => {
  it("未登记命令给出白话原因并点名动作", () => {
    const { known, reason } = explainCrash(new Error("Unregistered command: rdvMeet"));
    expect(known).toBe(true);
    expect(reason).toContain("「rdvMeet」");
    expect(reason).toContain("漏了登记");
  });
  it("读空属性、缺函数、分块下载失败都有白话", () => {
    expect(explainCrash(new TypeError("Cannot read properties of undefined (reading 'name')")).reason).toContain("「name」");
    expect(explainCrash(new TypeError("x.map is not a function")).reason).toContain("「x.map」");
    expect(explainCrash(new TypeError("Failed to fetch dynamically imported module: a.js")).reason).toContain("刷新");
  });
  it("没归类的照实说", () => {
    const { known, reason } = explainCrash(new Error("something odd"));
    expect(known).toBe(false);
    expect(reason).toContain("报错原文");
  });
});

describe("crashReportText", () => {
  it("包含白话原因、报错原文、程序调用栈与界面组件栈", () => {
    const error = new Error("Unregistered command: rdvMeet");
    const text = crashReportText({ error, info: { componentStack: "\n    at MudRPG" }, version: "测试版", label: "程序" });
    expect(text).toContain("【程序出错】");
    expect(text).toContain("测试版");
    expect(text).toContain("白话原因：");
    expect(text).toContain("报错原文：Error: Unregistered command: rdvMeet");
    expect(text).toContain("程序调用栈：");
    expect(text).toContain(error.stack.split("\n")[0]);
    expect(text).toContain("界面组件栈：");
    expect(text).toContain("at MudRPG");
  });
});

describe("lastGoodSnapshot", () => {
  it("优先撤销点，没有就退回自动存档", () => {
    autoSave(snap("auto", 2000));
    expect(lastGoodSnapshot(snap("undo"))).toMatchObject({ source: "undo", snapshot: { char: { name: "undo" } } });
    expect(lastGoodSnapshot(null)).toMatchObject({ source: "autosave", snapshot: { char: { name: "auto" } } });
  });
});

describe("downloadSaveSnapshot", () => {
  it("下载的文件能被「从文件导入存档」读回", async () => {
    let blob = null;
    URL.createObjectURL = vi.fn((b) => { blob = b; return "blob:test"; });
    URL.revokeObjectURL = vi.fn();
    const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
    const file = downloadSaveSnapshot(snap("good"), "出错前存档");
    expect(file).toMatch(/^曲措-出错前存档-\d{8}-\d{6}\.json$/);
    expect(click).toHaveBeenCalledTimes(1);
    const id = importSave(await blob.text());
    expect(loadSlot(id).char.name).toBe("good");
  });
  it("没有快照就不下载", () => {
    expect(downloadSaveSnapshot(null)).toBeNull();
  });
});

describe("resumeFromSnapshot", () => {
  it("写成自动存档并盖上新时间，另一份留进槽位且同类只留最新一份", async () => {
    const before = Date.now();
    await resumeFromSnapshot(snap("undo", 10), { keep: snap("crash-1"), keepKind: "出错时进度" });
    await resumeFromSnapshot(snap("undo", 10), { keep: snap("crash-2"), keepKind: "出错时进度" });
    const auto = loadAutoSave();
    expect(auto.char.name).toBe("undo");
    expect(auto.savedAt).toBeGreaterThanOrEqual(before);
    const kept = listSlots().filter((s) => s.rescueKind === "出错时进度");
    expect(kept).toHaveLength(1);
    expect(loadSlot(kept[0].id).char.name).toBe("crash-2");
  });
  it("只清救援自己写的留存槽：同名前缀的导入文件与手动存档不碰（Devin Review #1166）", async () => {
    const manual = saveToSlot(snap("手动"), `${RESCUE_SLOT_PREFIX}出错前一步 我自己留的`);
    const text = JSON.stringify({ kind: "qucuo-save-export", label: `${RESCUE_SLOT_PREFIX}出错前一步 旧文件`, snapshot: snap("导入") });
    const imported = importSave(text);
    await resumeFromSnapshot(snap("当下"), { keep: snap("前一步-1"), keepKind: "出错前一步" });
    await resumeFromSnapshot(snap("当下"), { keep: snap("前一步-2"), keepKind: "出错前一步" });
    expect(loadSlot(manual).char.name).toBe("手动");
    expect(loadSlot(imported).char.name).toBe("导入");
    const rescue = listSlots().filter((s) => s.rescueKind === "出错前一步");
    expect(rescue).toHaveLength(1);
    expect(loadSlot(rescue[0].id).char.name).toBe("前一步-2");
  });

  it("存储写不进去就抛错，不让调用方刷新（Devin Review #1166）", async () => {
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => { throw new DOMException("full", "QuotaExceededError"); });
    await expect(resumeFromSnapshot(snap("当下"), { keep: snap("前一步"), keepKind: "出错前一步" })).rejects.toThrow("没能写入");
    await expect(resumeFromSnapshot(snap("当下"))).rejects.toThrow("自动存档没能写入");
  });

  it("没有快照时拒绝", async () => {
    await expect(resumeFromSnapshot(null)).rejects.toThrow("没有可用的快照");
  });
});
