import { describe, expect, it, vi } from "vitest";
import CrimeEventBar from "./CrimeEventBar.jsx";
import { Button } from "../primitives/index.js";

// 仓库无 jsdom/RTL：沿用 RoadEventBar 的 vnode 树断言惯例，hook 与视图打桩成纯数据。
let mockView = null;
vi.mock("../../store/gameStore.js", () => ({ useGameStore: () => null }));
vi.mock("../../store/crimeView.js", () => ({ crimeHereView: () => mockView }));

const buttons = (node, out = []) => {
  if (!node || typeof node !== "object") return out;
  if (Array.isArray(node)) { node.forEach((n) => buttons(n, out)); return out; }
  if (node.type === Button) out.push(node);
  const kids = node.props?.children;
  (Array.isArray(kids) ? kids : [kids]).forEach((k) => buttons(k, out));
  return out;
};

describe("CrimeEventBar 市井恶行抉择条", () => {
  it("没有眼前的恶行不显示", () => {
    mockView = null;
    expect(CrimeEventBar({})).toBeNull();
  });

  it("按视图给的几条路出按钮，点击回传路的键", () => {
    mockView = { choices: [{ key: "help", label: "见义勇为：对刘癞子出手" }, { key: "watch", label: "袖手旁观" }, { key: "abet", label: "助纣为虐：帮刘癞子打老孙" }] };
    const onChoose = vi.fn();
    const btns = buttons(CrimeEventBar({ onChoose }));
    expect(btns.map((b) => b.props.children)).toEqual(["见义勇为：对刘癞子出手", "袖手旁观", "助纣为虐：帮刘癞子打老孙"]);
    btns[2].props.onClick();
    expect(onChoose).toHaveBeenCalledWith("abet");
  });
});
