// @vitest-environment jsdom
// 切片 2·组织者后台界面：两类切换、单行配置器、撤空设伏朱红险兆、招商报价、定后台/招商唱账走处理器；样式红线。
import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { OrganizerBody } from "./OrganizerScreen.jsx";
import { buildWeddingConfig } from "../../../../domain/rules/dungeon/weddingFeast.js";
import { startCeremony } from "../../../../domain/rules/dungeon/ceremony.js";

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

vi.mock("../../../../copy/loadCopy.js", async () => {
  const { readFileSync: read } = await import("node:fs");
  return { loadCopy: (name) => read(`src/copy/${name}`, "utf8") };
});

const cfg = buildWeddingConfig({ id: "wedding_1", district: "鱼定村" });
const STATE = {
  time: 24 * 3 + 8, room: { name: "鱼定村" }, char: { money: 300, special: {} },
  varTree: { 世界: { 盛事: { wedding_1: { ...startCeremony(cfg, "wedding_1|seed", { startHour: 80 }), cast: { couple: ["阿甲", "阿乙"], guests: ["老孙", "拉姆"], district: "鱼定村" } } } } },
};
const TARGET = { id: "wedding_1", kindLabel: "成亲", district: "鱼定村", here: true, configured: false, settled: false };

let host, root;
beforeEach(() => { host = document.createElement("div"); document.body.appendChild(host); root = createRoot(host); });
afterEach(() => { act(() => root.unmount()); host.remove(); });
const click = (el) => act(() => el.dispatchEvent(new MouseEvent("click", { bubbles: true })));
const btn = (text) => [...host.querySelectorAll("button")].find((b) => b.textContent.includes(text));

describe("组织者后台", () => {
  it("红白喜事：八维单行配置；撤空设伏亮鸿门宴险兆；招商开席位后认购簿出人；定后台带上当前配置", () => {
    const h = { handleOrganizerSetup: vi.fn(), handleOrganizerVendors: vi.fn() };
    act(() => root.render(<OrganizerBody mode="feast" target={TARGET} state={STATE} handlers={h} onMode={() => {}} onTarget={() => {}} />));
    expect([...host.querySelectorAll(".og-dim-label")].map((e) => e.textContent)).toEqual(["规格", "预算", "规矩", "席面", "礼乐", "宾客座次", "安保", "招商外售"]);
    expect(host.textContent).toContain("主家拨银");
    click(btn("撤空安保 · 设鸿门宴请君入瓮"));
    expect(host.textContent).toContain("险兆：安保撤空，这是一场鸿门宴");
    click(btn("席位"));
    expect(host.querySelectorAll(".og-buyer").length).toBeGreaterThan(0);
    click(btn("定下后台"));
    expect(h.handleOrganizerSetup).toHaveBeenCalledWith("wedding_1", expect.objectContaining({ 安保: "撤空设伏", 招商外售: [{ kind: "席位", price: 5 }] }));
    expect(btn("招商唱账结算").disabled).toBe(true);
  });

  it("跑马会首：多出赛程/裁判/会期招商三维，定后台走 handlePaomaFair(organizerSetup)", () => {
    const h = { handlePaomaFair: vi.fn() };
    act(() => root.render(<OrganizerBody mode="paoma" target={null} state={{ ...STATE, room: { name: "后山平台" } }} handlers={h} onMode={() => {}} onTarget={() => {}} />));
    expect([...host.querySelectorAll(".og-dim-label")].map((e) => e.textContent).slice(-3)).toEqual(["赛程", "裁判", "会期招商"]);
    expect(host.textContent).toContain("开张 人气");
    click(btn("定下后台"));
    expect(h.handlePaomaFair).toHaveBeenCalledWith("organizerSetup", expect.objectContaining({ config: expect.objectContaining({ 赛程: ["saima", "shejian", "wubi"] }) }));
  });

  it("已定后台锁住配置，只开招商唱账", () => {
    const h = { handleOrganizerVendors: vi.fn() };
    act(() => root.render(<OrganizerBody mode="feast" target={{ ...TARGET, configured: true }} state={STATE} handlers={h} onMode={() => {}} onTarget={() => {}} />));
    expect(host.querySelector("fieldset.og-config").disabled).toBe(true);
    expect(btn("定下后台").disabled).toBe(true);
    click(btn("招商唱账结算"));
    expect(h.handleOrganizerVendors).toHaveBeenCalledWith("wedding_1");
  });
});

describe("组织者后台样式红线", () => {
  const files = ["OrganizerParts.jsx", "OrganizerScreen.jsx", "organizer.css"].map((f) => readFileSync(`src/ui/screens/dungeon/organizer/${f}`, "utf8"));
  it("零内联 style、零 emoji、零渐变阴影、圆角只 0/2px、无裸色值", () => {
    for (const text of files) {
      expect(text).not.toMatch(/style=\{\{/);
      expect(text).not.toMatch(/\p{Extended_Pictographic}/u);
      expect(text).not.toMatch(/gradient|box-shadow|text-shadow|drop-shadow/);
      for (const m of text.matchAll(/border-radius:\s*([^;]+);/g)) expect(["0", "2px"]).toContain(m[1].trim());
      expect(text).not.toMatch(/#[0-9a-f]{3,8}\b/i);
    }
  });
});
