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

describe("民间委托的红点签名", () => {
  it("接下亮一次；惩戒、切磋打赢后换新键再亮一次；交了差就不再有键", async () => {
    const { questSignatures } = await import("./questFreshView.js");
    const snap = { radiant: true, kind: "punish", giver: "泽仁", title: "t" };
    expect(questSignatures({ rq_a: { active: true, count: 0, snapshot: snap } })).toContainEqual({ id: "rq_a", key: "rc:rq_a:open" });
    expect(questSignatures({ rq_a: { active: true, count: 1, snapshot: snap } })).toContainEqual({ id: "rq_a", key: "rc:rq_a:done" });
    expect(questSignatures({ rq_a: { active: false } }).some((s) => s.id === "rq_a")).toBe(false);
  });
});

describe("民间委托的红点签名 · 取物", () => {
  it("取物单包里有了够成色的那件就换新键；成色不够、穿在身上都不算", async () => {
    const { questSignatures } = await import("./questFreshView.js");
    const snap = { radiant: true, kind: "fetch", item: { name: "止血散", quality: "白" } };
    const key = (inv) => questSignatures({ rq_f: { active: true, count: 0, snapshot: snap } }, inv).filter((s) => s.id === "rq_f").map((s) => s.key);
    expect(key([])).toEqual(["rc:rq_f:open"]);
    expect(key([{ name: "止血散", quality: "白" }])).toEqual(["rc:rq_f:open", "rc:rq_f:done"]);
    expect(key([{ name: "止血散", quality: "绿" }])).toEqual(["rc:rq_f:open", "rc:rq_f:done"]);
    expect(key([{ name: "止血散", quality: "白", equipped: true }])).toEqual(["rc:rq_f:open"]);
  });
});


describe("复审（PR 1002）：东西丢了不误报", () => {
  it("接单时东西就在包里、看过之后东西丢了：没有新键", async () => {
    const { questSignatures } = await import("./questFreshView.js");
    const { unseenKeys } = await import("./activitySeenStore.js");
    const qp = { rq_f: { active: true, count: 0, snapshot: { radiant: true, kind: "fetch", item: { name: "止血散", quality: "白" } } } };
    const seen = questSignatures(qp, [{ name: "止血散", quality: "白" }]).map((s) => s.key);
    const after = questSignatures(qp, []).map((s) => s.key);
    expect(unseenKeys(after, seen)).toEqual([]);
  });
});
