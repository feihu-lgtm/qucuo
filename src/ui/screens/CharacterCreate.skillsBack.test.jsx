// @vitest-environment jsdom
// Devin Review #813：选武学页点「上一步」回七维再进来，已抽的乡野杂学与主修/辅修都要保留，也不能白送一次重抽。
// flaky 根因（#815 合并后 CI 偶发）：乡野杂学池含轻功「驴打滚」——首卡若抽中它，
// 主修=轻功与辅修「踏雪无痕」(轻功) 类型冲突，校验不过导致「踏入曲措乡」随机性禁用。
// 修法：进选武学步前用游戏内建 setSeed 桩定抽卡随机源（种子 42 首卡=野球拳/招式），全程确定性。
import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { describe, expect, it, beforeEach, afterEach } from "vitest";
import CharacterCreate from "./CharacterCreate.jsx";
import { setSeed } from "../../utils/rng.js";

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

describe("创角·选武学退回再进保留选择", () => {
  let host; let root;
  beforeEach(() => { host = document.createElement("div"); document.body.appendChild(host); root = createRoot(host); });
  afterEach(() => { act(() => root.unmount()); host.remove(); });
  const btn = (text) => [...host.querySelectorAll("button")].find((b) => b.textContent.includes(text));
  const folkNames = () => [...host.querySelectorAll(".starter-skill-group")]
    .find((g) => g.textContent.startsWith("乡野杂学"))
    .querySelectorAll(".starter-skill-name");

  it("退回七维再继续：抽卡、主修、辅修、重抽次数都不变", () => {
    act(() => root.render(<CharacterCreate onConfirm={() => {}} />));
    const input = host.querySelector("input.character-create-input");
    act(() => {
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set;
      setter.call(input, "测试侠");
      input.dispatchEvent(new Event("input", { bubbles: true }));
    });
    act(() => btn("下一步：选立绘与体貌").click());
    act(() => btn("下一步：分配七维").click());
    act(() => btn("随机").click());
    const toSkills = () => btn("选好了");
    setSeed(42); // 桩定抽卡随机源：种子 42 首卡=野球拳(招式)，不与轻功辅修冲突
    act(() => toSkills().click());
    // 默认立绘已是 54 侠客，选武学页默认停在「推荐」（也列乡野杂学）；切到「全部」让首卡落在乡野杂学。
    const showAll = () => act(() => [...host.querySelectorAll(".starter-filter-row button")].find((b) => b.textContent === "全部").click());
    showAll();

    const before = [...folkNames()].map((n) => n.textContent);
    expect(before).toHaveLength(3);
    const firstFolk = host.querySelector(".starter-skill-card-list > button");
    act(() => firstFolk.click());
    const mainName = firstFolk.querySelector(".starter-skill-name").textContent;
    act(() => btn("辅修").click());
    const auxCard = [...host.querySelectorAll(".starter-skill-card")].find((c) => c.querySelector(".starter-skill-name").textContent === "踏雪无痕");
    act(() => auxCard.click());
    expect(auxCard.dataset.slot).toBe("aux");

    act(() => btn("上一步").click());
    act(() => toSkills().click());
    showAll();

    expect([...folkNames()].map((n) => n.textContent)).toEqual(before);
    expect(host.querySelector('[data-slot="main"] .starter-skill-name').textContent).toBe(mainName);
    expect(host.querySelector('[data-slot="aux"] .starter-skill-name').textContent).toBe("踏雪无痕");
    expect(btn("重抽").textContent).toContain("剩 3 次");
    expect(btn("踏入曲措乡").disabled).toBe(false);
  });
});
