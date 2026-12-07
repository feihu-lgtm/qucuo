// @vitest-environment jsdom
// ARC-5 局势徽章与详情：空档安全降级、各严重度渲染、o_player_broker 可行/受阻/已完成三态与按钮参数、层级与样式红线
import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { WorldHubDetail } from "./WorldHubDrawer.jsx";
import HubBadgeMark, { SEVERITY_LABEL, badgeLabelOf } from "../../components/worldHub/HubBadgeMark.jsx";
import WorldHubStrip from "../../components/worldHub/WorldHubStrip.jsx";
import ClickableMap from "../../components/ClickableMap.jsx";
import { interveneHub } from "../../../features/livingWorld/hubIntervention.js";
import { selectActiveWorldHubs, selectWorldHubs } from "../../../store/worldHubView.js";
import { closeWorldHub, openWorldHub, sessionUiStore } from "../../../store/sessionUiStore.js";

globalThis.IS_REACT_ACT_ENVIRONMENT = true;
let host, root;
beforeEach(() => { host = document.createElement("div"); document.body.appendChild(host); root = createRoot(host); });
afterEach(() => { act(() => root.unmount()); host.remove(); });
const render = (el) => act(() => root.render(el));
const click = (el) => act(() => el.dispatchEvent(new MouseEvent("click", { bubbles: true })));
const btn = (text) => [...host.querySelectorAll("button")].find((b) => b.textContent.includes(text));

const baseHub = () => selectWorldHubs({})[0];
const withBroker = (patch) => { const h = baseHub(); return { ...h, broker: { ...h.broker, ...patch } }; };

describe("空档与安全降级", () => {
  it("没有枢纽视图时详情给一句说明，不崩", () => {
    render(<WorldHubDetail hub={null} />);
    expect(host.textContent).toContain("这处局势已经散了");
  });
  it("无活跃枢纽时总览条不占位", () => {
    render(<WorldHubStrip hubs={[]} />);
    expect(host.innerHTML).toBe("");
  });
  it("空档里视图本身就能给出活跃枢纽与总览文案", () => {
    const active = selectActiveWorldHubs({});
    render(<WorldHubStrip hubs={active} onOpen={() => {}} />);
    expect(host.textContent).toContain(active[0].shortName);
  });
});

describe("各严重度渲染", () => {
  it.each(["critical", "tense", "watch", "settled", "calm"])("%s 徽章与详情都带上严重度", (severity) => {
    const badge = { hubId: "h", shortName: "狼曲熊山走廊", stageLabel: "设卡抽厘", severity, isAnchor: severity === "critical" };
    render(<svg><HubBadgeMark badge={badge} pos={{ cx: 100, cy: 100, ph: 30 }} /></svg>);
    const g = host.querySelector(".whub-badge");
    expect(g.getAttribute("data-severity")).toBe(severity);
    expect(g.getAttribute("aria-label")).toContain(SEVERITY_LABEL[severity]);
    expect(host.textContent).toBe(badgeLabelOf(badge));
    render(<WorldHubDetail hub={{ ...baseHub(), severity }} />);
    expect(host.querySelector(".whub-sev").textContent).toBe(SEVERITY_LABEL[severity]);
  });
  it("锚点据点徽章标「锚」；徽章画在节点框上方，不压据点名", () => {
    render(<svg><HubBadgeMark badge={{ hubId: "h", shortName: "x", stageLabel: "设卡抽厘", severity: "watch", isAnchor: true }} pos={{ cx: 100, cy: 100, ph: 30 }} /></svg>);
    expect(host.textContent).toBe("设卡抽厘·锚");
    expect(Number(host.querySelector(".whub-badge-pill").getAttribute("y")) + 16).toBeLessThanOrEqual(100 - 15);
  });
  it("点徽章只开详情、不冒泡触发据点赶路", () => {
    const onOpen = vi.fn();
    const onNode = vi.fn();
    render(<svg><g onClick={onNode}><HubBadgeMark badge={{ hubId: "hub_x", shortName: "x", stageLabel: "s", severity: "tense" }} pos={{ cx: 0, cy: 0, ph: 0 }} onOpen={onOpen} /></g></svg>);
    click(host.querySelector(".whub-badge"));
    expect(onOpen).toHaveBeenCalledWith("hub_x");
    expect(onNode).not.toHaveBeenCalled();
  });
});

describe("徽章在真实大地图里可点、可按键（#927 Review）", () => {
  const badge = { hubId: "hub_langqu_xiongshan_corridor", shortName: "狼曲熊山走廊", stageLabel: "设卡抽厘", severity: "watch", isAnchor: true };
  const nodes = [
    { name: "大草甸", x: 0, y: 0, explored: true, links: ["鱼定村"], reachable: true, dir: "east", dest: "大草甸", hubBadge: badge },
    { name: "鱼定村", x: 1, y: 0, explored: true, current: true, links: ["大草甸"], dir: null, dest: "鱼定村" },
  ];
  const fire = (el, type) => act(() => el.dispatchEvent(new MouseEvent(type, { bubbles: true, clientX: 5, clientY: 5 })));

  it("经 ClickableMap 渲染：按下再点徽章打开详情，不进入拖拽、不触发赶路", () => {
    const onHubBadge = vi.fn();
    const onGo = vi.fn();
    render(<ClickableMap nodes={nodes} onGo={onGo} onHubBadge={onHubBadge} />);
    const el = host.querySelector(".whub-badge");
    expect(el.hasAttribute("data-map-node-hit-target")).toBe(true);
    fire(el, "pointerdown");
    fire(el, "pointerup");
    fire(el, "click");
    expect(onHubBadge).toHaveBeenCalledWith("hub_langqu_xiongshan_corridor");
    expect(onGo).not.toHaveBeenCalled();
  });

  it("键盘：可 Tab 聚焦，Enter 与空格打开，其他键不响应", () => {
    const onOpen = vi.fn();
    render(<svg><HubBadgeMark badge={badge} pos={{ cx: 50, cy: 50, ph: 20 }} onOpen={onOpen} /></svg>);
    const el = host.querySelector(".whub-badge");
    expect(el.getAttribute("tabindex")).toBe("0");
    const key = (k) => { const ev = new KeyboardEvent("keydown", { key: k, bubbles: true, cancelable: true }); act(() => el.dispatchEvent(ev)); return ev; };
    expect(key("Enter").defaultPrevented).toBe(true);
    expect(key(" ").defaultPrevented).toBe(true);
    key("a");
    expect(onOpen).toHaveBeenCalledTimes(2);
  });
});

describe("野路子逐模式报价与实际入账一致（#927 Review）", () => {
  const strong = { 根骨: 9, 悟性: 9, 体魄: 9, 魅力: 9, 智谋: 9, 身法: 9, 气运: 9 };
  const st = () => ({ time: 72, flags: [], char: { money: 500, special: strong },
    varTree: { 世界: { 势力声誉: { 鱼定土司府: 30, 黑风寨: 30, 康巴马帮: 30, 打箭炉: 30, 玉泉寨: 30 } } } });

  it("两种斡旋模式各自的报价 = 执行后真正到手的银两；两模式报价不同", () => {
    const hub = selectWorldHubs(st())[0];
    const quotes = Object.fromEntries(hub.broker.modes.map((m) => [m.id, m.cutEstimate]));
    expect(quotes.dual_cut).not.toBe(quotes.bridge_truce);
    for (const mode of ["dual_cut", "bridge_truce"]) {
      const s0 = st();
      const r = interveneHub(s0, { hubId: hub.id, optionId: "o_player_broker", brokerMode: mode });
      expect(r.changes.char(s0.char).money - s0.char.money, mode).toBe(quotes[mode]);
    }
  });

  it("详情里每种模式按钮与说明各报各的价", () => {
    const hub = selectWorldHubs(st())[0];
    render(<WorldHubDetail hub={hub} onAct={vi.fn()} />);
    for (const m of hub.broker.modes) {
      expect(host.textContent).toContain(`${m.label}：预估抽水 ${m.cutEstimate} 两`);
      expect(btn(m.label).textContent).toContain(`约 ${m.cutEstimate} 两`);
    }
  });
});

describe("详情：阶段、指标、各方立场与野路子三态", () => {
  it("阶段摘要、张力/阻滞、余几日决断、各方立场都在", () => {
    const hub = baseHub();
    render(<WorldHubDetail hub={hub} />);
    expect(host.textContent).toContain(hub.stageSummary);
    expect(host.textContent).toContain(`张力 ${hub.tensionScore}`);
    expect(host.textContent).toContain(`余 ${hub.daysRemaining} 日决断`);
    for (const side of hub.sides) expect(host.textContent).toContain(side.label);
  });

  it("可行：每种斡旋模式一个按钮，按钮带 hubId/optionId/brokerMode", () => {
    const onAct = vi.fn();
    const hub = withBroker({ available: true, done: false, feasibilityLabel: "可居中吃利", blockedReason: null });
    render(<WorldHubDetail hub={hub} onAct={onAct} />);
    const card = host.querySelector(".whub-broker");
    expect(card.getAttribute("data-state")).toBe("ready");
    expect(card.textContent).toContain(`预估抽水 ${hub.broker.cutEstimate} 两`);
    expect(card.textContent).toContain("可居中牵线");
    click(btn("阴阳暗账·两头抽水"));
    expect(onAct).toHaveBeenLastCalledWith({ hubId: hub.id, optionId: "o_player_broker", brokerMode: "dual_cut" });
    click(btn("保人牵线·分账借道"));
    expect(onAct).toHaveBeenLastCalledWith({ hubId: hub.id, optionId: "o_player_broker", brokerMode: "bridge_truce" });
  });

  it("受阻：不出执行按钮，写明受阻原因与缺席人物", () => {
    const hub = withBroker({ available: false, done: false, feasibilityLabel: "缺关键中间人", blockedReason: "关键人物已身故", unavailableActors: [{ name: "调停客宗喀" }] });
    render(<WorldHubDetail hub={hub} onAct={vi.fn()} />);
    const card = host.querySelector(".whub-broker");
    expect(card.getAttribute("data-state")).toBe("blocked");
    expect(card.querySelector("button")).toBeNull();
    expect(card.textContent).toContain("缺席：调停客宗喀");
    expect(card.textContent).toContain("关键人物已身故");
  });

  it("已完成：标明已暗契分利，不再出按钮", () => {
    const hub = withBroker({ available: false, done: true, feasibilityLabel: "已暗契分利", hint: "已由野路子居中拍板，累计落袋抽水 75 两。" });
    render(<WorldHubDetail hub={{ ...hub, brokerCutSilver: 75 }} onAct={vi.fn()} />);
    const card = host.querySelector(".whub-broker");
    expect(card.getAttribute("data-state")).toBe("done");
    expect(card.querySelector("button")).toBeNull();
    expect(host.textContent).toContain("已落袋抽水 75 两");
  });

  it("定局后其他路线一律置为无从插手", () => {
    render(<WorldHubDetail hub={{ ...baseHub(), isResolved: true, resolutionLabel: "尘埃落定" }} onAct={vi.fn()} />);
    expect(host.textContent).toContain("局势已定，无从再插手");
    expect(btn("走这条路")).toBeUndefined();
  });
});

describe("层级、开合与样式红线", () => {
  it("手机端详情压过建筑全屏容器（500）与大地图；打开切回中栏，关掉只撤这一层", () => {
    const css = readFileSync("src/ui/screens/worldHub/worldHub.css", "utf8");
    const zTop = Number(readFileSync("src/ui/tokens.css", "utf8").match(/--z-top:\s*(\d+)/)[1]);
    const buildingZ = Number(readFileSync("src/ui/mobile.css", "utf8").match(/\.mobile-building-root[^{]*\{[^}]*?z-index:\s*(\d+)/)[1]); // 兼容 :where(…) 等伪类后缀（#925）
    expect(buildingZ).toBe(500);
    const add = Number(css.match(/\.ui-modal-root\.whub-modal-root\s*\{\s*z-index:\s*calc\(var\(--z-top\) \+ (\d+)\)/)[1]);
    expect(zTop + add).toBeGreaterThan(buildingZ);
    sessionUiStore.setState({ isMobile: true, mobileColumn: "left", stableOpen: true });
    openWorldHub("hub_x");
    expect(sessionUiStore.getState()).toMatchObject({ worldHubOpenId: "hub_x", mobileColumn: "center" });
    closeWorldHub();
    expect(sessionUiStore.getState()).toMatchObject({ worldHubOpenId: null, stableOpen: true });
    sessionUiStore.setState({ isMobile: false, stableOpen: false });
  });

  it("组件零内联样式、零硬编码颜色；只读视图层、不直连规则层与地宫插件", () => {
    const files = ["src/ui/screens/worldHub/WorldHubDrawer.jsx", "src/ui/components/worldHub/HubBadgeMark.jsx", "src/ui/components/worldHub/WorldHubStrip.jsx"];
    for (const f of files) {
      const src = readFileSync(f, "utf8");
      expect(src, f).not.toMatch(/style=\{\{/);
      expect(src, f).not.toMatch(/#[0-9a-fA-F]{3,8}\b|rgba?\(/);
      const imports = src.split("\n").filter((l) => l.startsWith("import ")).join("\n");
      expect(imports, f).not.toMatch(/domain\/rules|plugins\/dungeon/);
    }
    expect(readFileSync("src/ui/screens/worldHub/worldHub.css", "utf8")).not.toMatch(/#[0-9a-fA-F]{3,8}\b|rgba?\(/);
  });
});
