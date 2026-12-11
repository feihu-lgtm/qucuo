// 禽畜横死不办白事：村口大公鸡被打死，村里不给它设灵堂；人照常办。
import { describe, expect, it } from "vitest";
import { deathsNeedingFuneral } from "./funeralLifeEvent.js";

describe("白事不为禽畜开张", () => {
  it("大公鸡（名册禽畜）与带 beast 标记的临时兽类都不进白事名单，人照常进", () => {
    const varTree = {
      世界: {
        生死: {
          大公鸡: { status: "dying", turn: 300, killer: "玩家", violent: true },
          瘸腿老狼: { status: "dying", turn: 300, killer: "玩家", violent: true, beast: true },
          老孙: { status: "dying", turn: 300, killer: "玩家", violent: true },
        },
      },
    };
    expect(deathsNeedingFuneral(varTree).map((d) => d.name)).toEqual(["老孙"]);
  });
});
