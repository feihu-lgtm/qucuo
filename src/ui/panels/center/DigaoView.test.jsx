// @vitest-environment jsdom
import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const records = [
  { id: "G1", turn: 5, branchId: "b", clock: "第1日·辰时　第5回合", route: "turn.main", label: "主叙事回合", category: "正文", ok: true, names: ["苏唐"], output: "她鬓边斜挂半张面具。", ms: 3000 },
  { id: "G2", turn: 5, branchId: "b", clock: "第1日·辰时　第5回合", route: "pigeon.reply", label: "飞鸽回信", category: "书信", ok: true, names: ["苏唐"], output: "师兄见字如面。" },
];
const getAiPrompt = vi.fn(async (id) => (id === "G1" ? { id, system: "你是曲措乡的说书人", messages: [{ role: "user", content: "看 苏唐" }] } : null));
vi.mock("../../hooks/useTurnTrace.js", () => ({ PROMPT_KEEP_TURNS: 40, getAiPrompt, useAiGenRecords: () => records }));
const { default: DigaoView } = await import("./DigaoView.jsx");
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

let host; let root;
beforeEach(() => { host = document.createElement("div"); document.body.appendChild(host); root = createRoot(host); });
afterEach(() => { act(() => root.unmount()); host.remove(); });

describe("DigaoView", () => {
  it("默认列正文回合；点开读提示词拼出全文；切全部看到书信", async () => {
    act(() => root.render(<DigaoView hidden={false} />));
    const rows = () => [...host.querySelectorAll(".journal-row")];
    expect(rows().map((r) => r.textContent)).toEqual([expect.stringContaining("主叙事回合")]);
    expect(getAiPrompt).not.toHaveBeenCalled(); // 不展开不读提示词
    await act(async () => { rows()[0].click(); });
    const full = host.querySelector(".digao-text").textContent;
    expect(full).toContain("[System]\n你是曲措乡的说书人");
    expect(full).toContain("[user]\n看 苏唐");
    expect(full).toContain("[输出]\n她鬓边斜挂半张面具。");
    const all = [...host.querySelectorAll(".journal-chip")].find((b) => b.textContent === "全部");
    act(() => all.click());
    expect(rows().map((r) => r.textContent)).toEqual([expect.stringContaining("主叙事回合"), expect.stringContaining("飞鸽回信")]);
    expect(host.querySelector(".digao-count").textContent).toBe("2 次调用");
  });

  it("隐藏时不渲染", () => {
    act(() => root.render(<DigaoView hidden />));
    expect(host.querySelector("[data-testid='digao-view']")).toBeNull();
  });
});
