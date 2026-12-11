// 盛事界面入口的会话态：手机端切回中栏；从门口进时入口未定，等玩家选身份。
import { describe, expect, it } from "vitest";
import { openCeremony, openCeremonyDoor, sessionUiStore } from "../../../store/sessionUiStore.js";

describe("openCeremony 手机端切回中栏（Review 修）", () => {
  it("手机端打开盛事界面时切到中栏；桌面端不动栏位", () => {
    sessionUiStore.setState({ isMobile: true, mobileColumn: "right", ceremonyOpenId: null });
    openCeremony("wedding_1");
    expect(sessionUiStore.getState()).toMatchObject({ ceremonyOpenId: "wedding_1", mobileColumn: "center" });
    sessionUiStore.setState({ isMobile: false, mobileColumn: "right" });
    openCeremony("wedding_2", "organizer");
    expect(sessionUiStore.getState()).toMatchObject({ ceremonyOpenId: "wedding_2", ceremonyEntrance: "organizer", mobileColumn: "right" });
  });
});

describe("openCeremonyDoor 停在门口", () => {
  it("入口为 null：不默认塞进宾客席，由玩家在门前选身份", () => {
    sessionUiStore.setState({ isMobile: false, ceremonyOpenId: null, ceremonyEntrance: "participant" });
    openCeremonyDoor("shou_1");
    expect(sessionUiStore.getState()).toMatchObject({ ceremonyOpenId: "shou_1", ceremonyEntrance: null });
  });
});
