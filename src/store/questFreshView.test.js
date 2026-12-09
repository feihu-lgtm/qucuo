// 任务面红点的签名：进行中的任务按「任务 + 当前段」算键，推进一段换新键；已完成的不算。
import { describe, expect, it } from "vitest";
import { questSignatures } from "./questFreshView.js";

describe("questSignatures", () => {
  it("只列进行中的段任务，段序进键；推进一段键就变", () => {
    expect(questSignatures({
      snow_leopard_quest: { status: "active", currentStageIndex: 0 },
      tutorial_four_estates: { status: "completed", currentStageIndex: 3 },
    })).toEqual([{ id: "snow_leopard_quest", key: "quest:snow_leopard_quest:0" }]);
    expect(questSignatures({ snow_leopard_quest: { status: "active", currentStageIndex: 1 } })[0].key)
      .toBe("quest:snow_leopard_quest:1");
    expect(questSignatures({})).toEqual([]);
  });
});
