// @vitest-environment jsdom
// 门前一步与离场自动收起（小狐狸实测：在家和人说着话，点一下就被塞进寿宴宾客席，身份不明、走不了路）：
// 一、入口未定时只在中栏给门前一步，不接管两栏；写明请帖，三种身份各写能做什么，可以不进；
// 二、选了身份才接管两栏，主栏落一行事实；
// 三、人一离开会场那间房，会场自动收起，交还两栏。
import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { gameStore } from "../../../../../store/gameStore.js";
import { sessionUiStore, openCeremonyDoor } from "../../../../../store/sessionUiStore.js";
import { closeDungeonShell, dungeonShellStore } from "../../shell/shellStore.js";
import { buildVariantConfig } from "../../../rules/feastVariants.js";
import { startCeremony } from "../../../rules/ceremony.js";
import { CeremonyScreen } from "./CeremonyScreen.jsx";

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

vi.mock("../../../../../copy/loadCopy.js", async () => {
  const { readFileSync: read } = await import("node:fs");
  return { loadCopy: (name) => read(`src/copy/${name}`, "utf8") };
});
const ID = "shou_鱼定村_5";
const shou = () => ({
  ...startCeremony(buildVariantConfig("shou", { id: ID, district: "鱼定村" }), `${ID}|seed`, { startHour: 128, present: ["participant"] }),
  cast: { kind: "shou", district: "鱼定村", day: 5, protagonist: "鱼定大娘", guests: ["才旦"], invitation: { tier: "normalSeat", host: "鱼定大娘", day: 5 } },
});
const place = (innerRoomName) => act(() => gameStore.setState({
  time: 128, room: { name: "鱼定村", npcs: [] }, innerRoomName, inv: [], log: [],
  char: { money: 10, special: {}, hp: [100, 100], moveset: [{ id: "m" }] }, companionState: {},
  varTree: { 世界: { 盛事: { [ID]: shou() } } },
}));

let host; let root;
beforeEach(() => { host = document.createElement("div"); document.body.appendChild(host); root = createRoot(host); });
afterEach(() => {
  act(() => root.unmount()); host.remove();
  closeDungeonShell("*");
  sessionUiStore.setState({ ceremonyOpenId: null, ceremonyEntrance: "participant" });
});

describe("盛事门前一步", () => {
  it("入口未定：中栏给门前一步，写请帖与三种身份，不接管两栏；不进去了就收起", () => {
    place("大娘家");
    act(() => openCeremonyDoor(ID));
    act(() => root.render(<CeremonyScreen handlers={{}} />));
    const door = host.querySelector('[data-part="ceremony-door"]');
    expect(door).not.toBeNull();
    expect(door.textContent).toContain("主家给你留了普通席");
    expect(door.textContent).toContain("以宾客身份进门");
    expect(door.textContent).toContain("进灶棚帮厨");
    expect(door.textContent).toContain("去礼账台帮着张罗");
    expect(dungeonShellStore.getState().open).toBe(false);
    const no = [...door.querySelectorAll("button")].find((b) => b.textContent === "不进去了");
    act(() => no.click());
    expect(sessionUiStore.getState().ceremonyOpenId).toBeNull();
  });

  it("选了身份才进门：接管两栏、主栏落一行事实、中栏写明以什么身份在哪", () => {
    place("大娘家");
    act(() => openCeremonyDoor(ID));
    act(() => root.render(<CeremonyScreen handlers={{}} />));
    const guest = [...host.querySelectorAll(".cm-door-role")].find((b) => b.textContent.includes("以宾客身份进门"));
    act(() => guest.click());
    expect(sessionUiStore.getState().ceremonyEntrance).toBe("participant");
    expect(dungeonShellStore.getState()).toMatchObject({ open: true, mode: "ceremony", ceremonyId: ID });
    expect(gameStore.getState().log.some((l) => l.text?.includes("你以宾客身份进了") && l.text.includes("大娘家"))).toBe(true);
    expect(host.textContent).toContain("你以参与者身份在大娘家");
  });

  it("人离开会场那间房：会场自动收起，交还两栏", () => {
    place("大娘家");
    act(() => sessionUiStore.setState({ ceremonyOpenId: ID, ceremonyEntrance: "participant" }));
    act(() => root.render(<CeremonyScreen handlers={{}} />));
    expect(dungeonShellStore.getState().open).toBe(true);
    act(() => gameStore.setState({ innerRoomName: "溪边小屋" }));
    expect(sessionUiStore.getState().ceremonyOpenId).toBeNull();
    expect(dungeonShellStore.getState().open).toBe(false);
  });

  it("人在家里（不在会场）时被打开：不接管，直接收起", () => {
    place("溪边小屋");
    act(() => sessionUiStore.setState({ ceremonyOpenId: ID, ceremonyEntrance: "participant" }));
    act(() => root.render(<CeremonyScreen handlers={{}} />));
    expect(sessionUiStore.getState().ceremonyOpenId).toBeNull();
    expect(dungeonShellStore.getState().open).toBe(false);
  });
});
