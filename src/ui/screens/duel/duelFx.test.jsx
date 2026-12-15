// @vitest-environment jsdom
import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import TeamUnitCard from "./TeamUnitCard.jsx";
import PortraitZoom from "./PortraitZoom.jsx";

globalThis.IS_REACT_ACT_ENVIRONMENT = true;
let host, root;
beforeEach(() => { host = document.createElement("div"); document.body.appendChild(host); root = createRoot(host); });
afterEach(() => { act(() => root.unmount()); host.remove(); document.body.innerHTML = ""; });

const unit = (hp, alive = true) => ({ id: "chf", name: "陈狐飞", hp: [hp, 1997], energy: [4, 10], alive });

describe("切磋动效与立绘放大", () => {
  it("挨打：卡片进受击态、浮出伤害数；倒下盖印", () => {
    act(() => root.render(<TeamUnitCard unit={unit(1997)} color="red" right />));
    expect(host.querySelector(".dfx-float")).toBeNull();
    act(() => root.render(<TeamUnitCard unit={unit(1911)} color="red" right />));
    expect(host.querySelector(".dfx-card").className).toContain("is-hit");
    expect(host.querySelector(".dfx-float").textContent).toBe("−86");
    act(() => root.render(<TeamUnitCard unit={unit(0, false)} color="red" right />));
    expect(host.querySelector(".dfx-float.is-big")).not.toBeNull();
    expect(host.querySelector(".dfx-down-seal").textContent).toBe("倒下");
  });

  it("点头像交出放大目标；放大层点一下或按 Esc 收起", () => {
    const onZoom = vi.fn();
    act(() => root.render(<TeamUnitCard unit={unit(1997)} color="red" right onZoom={onZoom} />));
    act(() => host.querySelector(".dfx-zoomable").dispatchEvent(new MouseEvent("click", { bubbles: true })));
    expect(onZoom).toHaveBeenCalledWith({ name: "陈狐飞" });

    const onClose = vi.fn();
    act(() => root.render(<PortraitZoom target={{ name: "陈狐飞" }} onClose={onClose} />));
    expect(document.querySelector(".dfx-zoom-name").textContent).toBe("陈狐飞");
    act(() => window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" })));
    act(() => document.querySelector(".dfx-zoom").dispatchEvent(new MouseEvent("click", { bubbles: true })));
    expect(onClose).toHaveBeenCalledTimes(2);
  });
});
