// 在身边（同一房间）的人当面送礼、当面说话，不走飞鸽寄信：随行与留守在此的队友也算在场。
import { describe, expect, it } from "vitest";
import { findPresentPerson, isPresentPerson, presentPeople } from "./presentPeople.js";

const room = { name: "鱼定村", npcs: [{ name: "鱼定大娘", innerRoom: "大娘家" }, { name: "老孙", innerRoom: "老孙饭馆" }] };
const companionState = {
  imported_元朵朵: { unlocked: true, label: "元朵朵", data: { name: "元朵朵", brief: "锦官元家千金" } },
};

describe("此刻在身边", () => {
  it("随行的元朵朵在哪都算在身边；本地人只算同一间房的", () => {
    const state = { room, innerRoomName: "大娘家", companionState };
    expect(isPresentPerson(state, "元朵朵")).toBe(true);
    expect(isPresentPerson(state, "鱼定大娘")).toBe(true);
    expect(isPresentPerson(state, "老孙")).toBe(false);
    expect(findPresentPerson(state, "元朵朵")).toMatchObject({ name: "元朵朵", party: true });
    expect(presentPeople(state).map((n) => n.name).sort()).toEqual(["元朵朵", "鱼定大娘"].sort());
  });
  it("留守在别处的队友不在身边；没有房间时谁都不在", () => {
    const stationedAway = { imported_元朵朵: { ...companionState.imported_元朵朵, stationed: { district: "锦官城", roomId: "锦官城", roomName: "锦官城" } } };
    expect(isPresentPerson({ room, innerRoomName: "大娘家", companionState: stationedAway }, "元朵朵")).toBe(false);
    expect(isPresentPerson({ room: null }, "元朵朵")).toBe(false);
  });
});
