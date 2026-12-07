// 地宫共屏头卡场景图解析：按出口 / 入口 / 房间事件 / 机关 / 陷阱箱 / 房型取图，缺类退本宫建筑图，整宫无图返回 null。
import { describe, expect, it } from "vitest";
import { sceneArtFor } from "./sceneArt.js";

describe("sceneArtFor", () => {
  it("出口按 exitId、入口取 entry、机关按序、陷阱箱按坐标取池内一张", () => {
    expect(sceneArtFor("white_pagoda_crypt", { roomKind: "exit", exitId: "exit_window" }).key).toBe("exit_window");
    expect(sceneArtFor("white_pagoda_crypt", { isAnchor: true }).key).toBe("entry");
    expect(sceneArtFor("tangmen_tianji_pavilion", { roomKind: "puzzle", puzzleIndex: 2 }).key).toBe("tangji_puzzle_counterweight");
    expect(sceneArtFor("white_pagoda_crypt", { roomKind: "trap_chest", x: 1, y: 1 }).key).toMatch(/^tc_/);
    expect(sceneArtFor("yuding_market_fair", { roomKind: "trap_chest", x: 0, y: 0 }).key).toMatch(/trap/);
  });
  it("房间事件有专图的取专图；首领 / 商贩按房型", () => {
    expect(sceneArtFor("yuding_market_fair", { roomKind: "trade", roomEvent: { kind: "wife_stall" } }).key).toBe("wife_stall");
    expect(sceneArtFor("white_pagoda_crypt", { roomKind: "boss" }).key).toBe("boss");
    expect(sceneArtFor("white_pagoda_crypt", { roomKind: "merchant" }).key).toBe("merchant");
  });
  it("URL 走 BASE_URL + 逐段编码；整宫无图返回 null", () => {
    expect(sceneArtFor("white_pagoda_crypt", { roomKind: "boss" }).url).toMatch(/^\/art\/.+\.webp$/);
    expect(sceneArtFor("no_such_dungeon", { roomKind: "boss" })).toBeNull();
  });
});
