// @vitest-environment jsdom
// 切片 3·盛事界面：喂 ceremonyView 一帧即可渲染；三入口切换、仪程/随礼/吊唁/开灶/压轴四路都走回调；样式红线。
import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CeremonyBody } from "./CeremonyScreen.jsx";
import { ceremonyView } from "./ceremonyView.js";
import { buildWeddingConfig } from "../../../../plugins/dungeon/rules/weddingFeast.js";
import { buildFuneralConfig } from "../../../../plugins/dungeon/rules/funeralVariants.js";
import { buildVariantConfig } from "../../../../plugins/dungeon/rules/feastVariants.js";
import { startCeremony } from "../../../../plugins/dungeon/rules/ceremony.js";

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

vi.mock("../../../../copy/loadCopy.js", async () => {
  const { readFileSync: read } = await import("node:fs");
  return { loadCopy: (name) => read(`src/copy/${name}`, "utf8") };
});

const state = (cer, patch = {}) => ({ time: 100, room: { name: "鱼定村" }, char: { money: 10, special: { 口才: 7 }, hp: [100, 100], moveset: [{ id: "m" }] }, varTree: { 世界: { 盛事: cer } }, ...patch });
const weddingView = (cast = {}) => {
  const cfg = buildWeddingConfig({ id: "wedding_1", district: "鱼定村" });
  const cur = { ...startCeremony(cfg, "wedding_1|seed", { startHour: 100 }), cast: { couple: ["阿甲", "阿乙"], guests: ["老孙"], district: "鱼定村", ...cast } };
  return ceremonyView(state({ wedding_1: cur }), "wedding_1");
};

let host, root;
beforeEach(() => { host = document.createElement("div"); document.body.appendChild(host); root = createRoot(host); });
afterEach(() => { act(() => root.unmount()); host.remove(); });
const click = (el) => act(() => el.dispatchEvent(new MouseEvent("click", { bubbles: true })));
const btn = (text) => [...host.querySelectorAll("button")].find((b) => b.textContent.includes(text));

function render(view, entrance = "participant", handlers = {}, extra = {}) {
  act(() => root.render(<CeremonyBody view={view} entrance={entrance} handlers={handlers}
    onEntrance={extra.onEntrance || (() => {})} onKitchen={extra.onKitchen || (() => {})} onLeave={extra.onLeave || (() => {})} />));
}

describe("盛事界面", () => {
  it("仪程钟六段、当前段高亮；13×13 共 169 格、你的入口高亮；双计量细条；三入口页签", () => {
    const onEntrance = vi.fn();
    render(weddingView(), "participant", {}, { onEntrance });
    expect([...host.querySelectorAll(".cm-step")].map((s) => s.dataset.phase)).toEqual(["current", "upcoming", "upcoming", "upcoming", "upcoming", "upcoming"]);
    expect(host.querySelectorAll(".cm-grid i")).toHaveLength(169);
    expect(host.querySelectorAll('.cm-grid i[data-here="true"]')).toHaveLength(1);
    expect(host.querySelectorAll(".cm-bar")).toHaveLength(2);
    expect(host.textContent).toContain("偏院（开席段）闭");
    click([...host.querySelectorAll(".cm-tab")].find((t) => t.textContent.includes("掌勺者")));
    expect(onEntrance).toHaveBeenCalledWith("artisan");
  });

  it("参与者：办仪程、随礼、敬酒走对应处理器；银两不够的厚礼置灰写原因", () => {
    const h = { handleWeddingRite: vi.fn(), handleWeddingGift: vi.fn(), handleWeddingToast: vi.fn() };
    render(weddingView(), "participant", h);
    click(btn("办「合八字」"));
    expect(h.handleWeddingRite).toHaveBeenCalledWith("wedding_1", "合八字");
    click(btn("平礼 5 两"));
    expect(h.handleWeddingGift).toHaveBeenCalledWith("wedding_1", 5);
    expect(btn("厚礼 20 两").disabled).toBe(true);
    expect(host.textContent).toContain("银两不够这份礼");
    click(btn("敬老孙"));
    expect(h.handleWeddingToast).toHaveBeenCalledWith("wedding_1", "老孙");
  });

  it("掌勺者：一键去灶棚开灶（切片 1 驻灶）；未到开席掌勺三巡置灰", () => {
    const onKitchen = vi.fn();
    render(weddingView(), "artisan", {}, { onKitchen });
    click(btn("去灶棚开灶"));
    expect(onKitchen).toHaveBeenCalledTimes(1);
    expect(btn("掌勺三巡").disabled).toBe(true);
  });

  it("压轴四路：A 说退、B 武解走处理器，C 旁观不落账，D 离席；暗流抢礼金箱如实描述", () => {
    const h = { handleClimaxTalk: vi.fn(), handleClimaxFight: vi.fn() };
    const onLeave = vi.fn();
    render(weddingView({ climax: { type: "heist", group: "heizhimu", label: "黑指姆", kind: "唐门废炉众" } }), "participant", h, { onLeave });
    expect(host.textContent).toContain("暗流抢礼金箱 · 未到压轴段");
    expect(host.textContent).toContain("黑指姆（唐门废炉众）盯上了礼金箱");
    click(btn("A 文解"));
    expect(h.handleClimaxTalk).toHaveBeenCalledWith("wedding_1");
    click(btn("B 武解"));
    expect(h.handleClimaxFight).toHaveBeenCalledWith("wedding_1");
    expect(host.textContent).toContain("C 冷眼旁观");
    click(btn("D 离席"));
    expect(onLeave).toHaveBeenCalled();
  });

  it("白事凶手灵堂：血债说不退；识破后 B 血债血偿走 handleFeudFight", () => {
    const cfg = buildFuneralConfig({ id: "funeral_1", district: "天都镇" });
    const cur = { ...startCeremony(cfg, "funeral_1|seed", { startHour: 5 }), cast: { kind: "funeral", district: "天都镇", deceased: "丹增", mourner: "拉姆", guests: [], violent: true, killer: "玩家", feudSparked: true, mourned: true } };
    const view = ceremonyView(state({ funeral_1: cur }, { room: { name: "天都镇" } }), "funeral_1");
    const h = { handleFeudFight: vi.fn(), handleFuneralMourn: vi.fn() };
    render(view, "participant", h);
    expect(host.textContent).toContain("凶手灵堂 · 血债血偿");
    expect(btn("A 说退").disabled).toBe(true);
    expect(host.textContent).toContain("已吊唁");
    const fight = btn("B 血债血偿");
    expect(fight.disabled).toBe(false);
    click(fight);
    expect(h.handleFeudFight).toHaveBeenCalledWith("funeral_1");
  });
});

describe("比武招亲登台（Review 修）", () => {
  it("比武段出「登台 · 车轮战挑擂」，点击走 handleBiwuChallenge；胜后提示可办擂台", () => {
    const cfg = buildVariantConfig("biwu", { id: "biwu_1", district: "鱼定村" });
    const cur = { ...startCeremony(cfg, "biwu_1|seed", { startHour: 0 }), cast: { kind: "biwu", district: "鱼定村", protagonist: "卓玛", guests: ["甲", "乙"] } };
    cur.clock = { ...cur.clock, stageIndex: 1, hour: 2, stageStartHour: 2 };
    const h = { handleBiwuChallenge: vi.fn(), handleVariantRite: vi.fn() };
    render(ceremonyView(state({ biwu_1: cur }), "biwu_1"), "participant", h);
    click(btn("登台 · 车轮战挑擂"));
    expect(h.handleBiwuChallenge).toHaveBeenCalledWith("biwu_1");
    expect(btn("办「擂台」").disabled).toBe(true);
    render(ceremonyView(state({ biwu_1: { ...cur, cast: { ...cur.cast, gauntletWon: true } } }), "biwu_1"), "participant", h);
    expect(host.textContent).toContain("擂台车轮战已胜");
    click(btn("办「擂台」"));
    expect(h.handleVariantRite).toHaveBeenCalledWith("biwu_1", "擂台");
  });
});

describe("盛事界面样式红线", () => {
  const files = ["CeremonyParts.jsx", "CeremonyScreen.jsx", "CeremonyEntry.jsx", "ceremony.css"].map((f) => readFileSync(`src/ui/screens/${f.startsWith("CeremonyEntry") ? "ceremony" : "dungeon/ceremony"}/${f}`, "utf8"));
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
