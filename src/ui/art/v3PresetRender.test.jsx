// @vitest-environment jsdom
// v0.24.20 捏人网格三档渲染级回归：切档后已挂载的预设 img src 即时变化——
// 女侠（有 V3）取 ·v3，男侠（无 V3）回退 ·lite，回常服复原。
import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { describe, expect, it, beforeEach, afterEach } from "vitest";
import PortraitBodyStep from "../screens/PortraitBodyStep.jsx";
import { setArtTier } from "../../store/sessionUiStore.js";
import { emptyBodyProfile } from "../../domain/rules/character/bodyProfile.js";

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

describe("捏人立绘网格三档即时重绘（v0.24.20）", () => {
  let host; let root;
  beforeEach(() => {
    setArtTier("normal");
    host = document.createElement("div");
    document.body.appendChild(host);
    root = createRoot(host);
    act(() => {
      root.render(<PortraitBodyStep
        base="/"
        selectedPortraitId="h54_02"
        bodyProfile={emptyBodyProfile()}
        onSelectPortrait={() => {}}
        onBodyChange={() => {}}
        includeIntimate={false}
        onIncludeIntimateChange={() => {}}
        onBack={() => {}}
        onContinue={() => {}}
      />);
    });
  });
  afterEach(() => { act(() => root.unmount()); host.remove(); setArtTier("normal"); });

  const imgFor = (alt) => [...host.querySelectorAll("img")].find((i) => i.getAttribute("alt") === alt);

  it("女侠：normal 常服 → lite 清凉 → v3 更清凉 ·v3 → 回常服", () => {
    const female = () => imgFor("雨水·青箬笠").getAttribute("src");
    expect(decodeURIComponent(female())).toContain("雨水·青箬笠.webp");
    act(() => setArtTier("lite"));
    expect(decodeURIComponent(female())).toContain("雨水·青箬笠·lite.webp");
    act(() => setArtTier("v3"));
    expect(decodeURIComponent(female())).toContain("雨水·青箬笠·v3.webp");
    act(() => setArtTier("normal"));
    expect(decodeURIComponent(female())).toContain("雨水·青箬笠.webp");
    expect(decodeURIComponent(female())).not.toContain("·lite");
  });

  it("男侠：v3 档无 V3 回退 ·lite，常服不受影响", () => {
    const male = () => imgFor("立春·折柳剑").getAttribute("src");
    expect(decodeURIComponent(male())).toContain("立春·折柳剑.webp");
    act(() => setArtTier("v3"));
    expect(decodeURIComponent(male())).toContain("立春·折柳剑·lite.webp");
    expect(decodeURIComponent(male())).not.toContain("·v3");
    act(() => setArtTier("normal"));
    expect(decodeURIComponent(male())).toContain("立春·折柳剑.webp");
  });
});
