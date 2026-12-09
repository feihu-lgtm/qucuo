// @vitest-environment jsdom
// K7：专属浪漫 CG——默认典藏剧本、点按翻页、选项汇到结尾、纯赏画与收尾；现写演绎写不成只落事实。
import { afterEach, describe, expect, it, vi } from "vitest";
import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import RomanticCgPlayer from "./RomanticCgPlayer.jsx";
import { parseCgScript } from "../../../domain/rules/cg/parseCgScript.js";

// jsdom 环境里按仓库路径直接读剧本，再交给播放器（读取器本身在 node 环境的解析测试里另测）
const SCRIPT = parseCgScript(readFileSync(resolve(process.cwd(), "src/copy/cg/duoduo_yaochi.txt"), "utf8"));

vi.mock("../YuanDuoduoLiveStage.jsx", () => ({ default: () => <div data-testid="live-stage" /> }));
vi.mock("../../../app/calls/romanticCgLive.js", () => ({ writeLiveCg: async () => null }));
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

let host;
let root;
const mount = (props) => {
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  act(() => root.render(<RomanticCgPlayer cgId="duoduo_yaochi" record={{ heistMethod: "force", label: "心心相印" }} onClose={() => {}} script={SCRIPT} {...props} />));
};
const text = () => host.textContent;
const click = (el) => act(() => { el.click(); });
const byText = (sel, t) => [...host.querySelectorAll(sel)].find((el) => el.textContent.includes(t));

afterEach(() => { if (root) act(() => root.unmount()); root = null; host?.remove(); });

describe("专属浪漫 CG", () => {
  it("默认方案 A：开场在瑶池，翻页走到抢婚回忆（按 force），再到问话与选项", () => {
    mount();
    // jsdom 没有 WebGL：只垫静态首图，不挂动态层，舞台不会是一片空白（Devin Review，PR 1005）
    expect(host.querySelector(".cg-backdrop")).toBeTruthy();
    expect(host.querySelector("[data-testid=live-stage]")).toBeNull();
    expect(text()).toContain("热泉的水汽漫过石栏");
    click(host.querySelector(".cg-beat"));
    expect(text()).toContain("铁伯");
    click(host.querySelector(".cg-beat"));
    expect(text()).toContain("问你一句真话");
    click(host.querySelector(".cg-beat"));
    expect(host.querySelectorAll(".cg-opt")).toHaveLength(2);
  });

  it("选一个回应后汇到结尾；纯赏画藏起文字框；收尾随时可跳过", () => {
    const onClose = vi.fn();
    mount({ onClose });
    for (let i = 0; i < 3; i++) click(host.querySelector(".cg-beat"));
    click(host.querySelectorAll(".cg-opt")[1]);
    expect(text()).toContain("全天下只顾着算银子");
    click(host.querySelector(".cg-beat"));
    expect(text()).toContain("心心相印 · 矢志不渝");
    click(byText(".cg-tool", "纯赏画"));
    expect(host.querySelector(".cg-textbox")).toBeNull();
    click(byText(".cg-tool", "收尾"));
    expect(onClose).toHaveBeenCalled();
  });

  it("方案 B 写不成：只落一行事实，仍按典藏剧本走", async () => {
    mount({ write: async () => null });
    await act(async () => { byText(".cg-tool", "典藏剧本").click(); });
    expect(text()).toContain("现写没写成");
    expect(text()).toContain("热泉的水汽漫过石栏");
  });

  it("方案 B 写成：按说书人写的段落翻页", async () => {
    mount({ write: async () => ["第一拍。", "第二拍。"] });
    await act(async () => { byText(".cg-tool", "典藏剧本").click(); });
    expect(text()).toContain("第一拍。");
    click(host.querySelector(".cg-beat"));
    expect(text()).toContain("第二拍。");
  });
});


describe("专属浪漫 CG · 点原画空白处", () => {
  it("点舞台空白处翻页；点工具条、文字框不算舞台", async () => {
    const { isCgStageTarget } = await import("./RomanticCgPlayer.jsx");
    mount();
    const stage = host.querySelector(".cg-stage");
    expect(isCgStageTarget(stage)).toBe(true);
    expect(isCgStageTarget(host.querySelector(".cg-tool"))).toBe(false);
    expect(isCgStageTarget(host.querySelector(".cg-beat"))).toBe(false);
    click(stage);
    expect(text()).toContain("铁伯");
  });
});

describe("复审（PR 1005）：焦点与读屏", () => {
  it("打开时焦点进到工具条；收尾后焦点还给打开它的按钮；Esc 也能收尾", () => {
    const opener = document.createElement("button");
    document.body.appendChild(opener);
    opener.focus();
    const onClose = vi.fn();
    mount({ onClose });
    expect(host.contains(document.activeElement)).toBe(true);
    expect(document.activeElement.className).toBe("cg-tool");
    act(() => { document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true })); });
    expect(onClose).toHaveBeenCalled();
    act(() => root.unmount());
    root = null;
    expect(document.activeElement).toBe(opener);
    opener.remove();
  });

  it("正文单独一块、随翻页播报；翻页按钮指向这块正文", () => {
    mount();
    const passage = host.querySelector(".cg-passage");
    expect(passage.getAttribute("aria-live")).toBe("polite");
    expect(passage.textContent).toContain("热泉的水汽漫过石栏");
    expect(host.querySelector(".cg-beat").getAttribute("aria-describedby")).toBe(passage.id);
  });
});

