// 起灶统一 W3-5（QZ-6.4）老孙饭馆教学线纯规则：开口条件、四步推进、基线挪动、跳过重入、旧档与借灶账不互相冲掉。
import { describe, expect, it } from "vitest";
import {
  GRADUATE_FAVOR, LAOSUN, TUTORIAL_STATUS, TUTORIAL_STEPS, acceptLaosunTutorial, advanceLaosunTutorial,
  laosunTutorialFacts, probeLaosunTutorialOffer, readLaosunTutorial, skipLaosunTutorial, writeLaosunTutorial,
} from "./laosunTutorial.js";
import { grantBorrow, markBorrowPending } from "./kitchenBorrow.js";
import { readBorrow } from "./qizaoLedger.js";

const stoveTree = ({ atStove = false, dishStore = [], roundLog = [], dishSeq = 0, almanac = [], extra = {} } = {}) => ({
  世界: {
    驻灶: { atStove, service: atStove ? "open" : "closed", venueId: atStove ? LAOSUN.kitchenId : null, dishStore, roundLog },
    灶艺: { dishSeq },
    黄历: { pages: almanac },
    ...extra,
  },
});
const at = (inner, varTree, npcs = [{ name: "老孙" }]) => ({
  time: 24 * 4 + 10, char: { name: "阿澈" }, room: { name: "鱼定村", npcs }, innerRoomName: inner, varTree,
});
const withTut = (state, write) => ({ ...state, varTree: write(state.varTree) });

describe("读账兜底", () => {
  it("旧档没有教学账：读作没开始，第一步是起灶", () => {
    expect(readLaosunTutorial({})).toMatchObject({ status: "none", step: "stove", startDay: null });
    expect(readLaosunTutorial({ 世界: { 借灶: { tutorial: { status: "乱写", step: "炒" } } } })).toMatchObject({ status: "none", step: "stove" });
    expect(TUTORIAL_STEPS.map((s) => s.key)).toEqual(["stove", "cook", "serve", "close"]);
  });

  it("写教学账保留借灶账的 borrowed/pending；借灶写入也不冲掉教学账", () => {
    const vt = markBorrowPending(grantBorrow({}, "kitchen_xingjiao"), "kitchen_mengji");
    const written = writeLaosunTutorial(vt, { status: "active", step: "cook" });
    expect(readBorrow(written).borrowed.kitchen_xingjiao).toBeTruthy();
    expect(readBorrow(written).pending.kitchen_mengji).toBeTruthy();
    const again = grantBorrow(written, "kitchen_dache");
    expect(readLaosunTutorial(again)).toMatchObject({ status: "active", step: "cook" });
  });
});

describe("开口条件", () => {
  it("只在鱼定村老孙饭馆前屋或后厨、老孙在村里时开口", () => {
    expect(probeLaosunTutorialOffer(at("老孙饭馆", stoveTree()))).toMatchObject({ ok: true, resume: false });
    expect(probeLaosunTutorialOffer(at(LAOSUN.stoveRoom, stoveTree()))).toMatchObject({ ok: true });
    expect(probeLaosunTutorialOffer(at("村口", stoveTree())).ok).toBe(false);
    expect(probeLaosunTutorialOffer(at("老孙饭馆", stoveTree(), [{ name: "才旦" }])).ok).toBe(false);
    expect(probeLaosunTutorialOffer({ ...at("老孙饭馆", stoveTree()), room: { name: "天都镇", npcs: [] } }).ok).toBe(false);
  });
});

describe("四步推进", () => {
  it("拜灶学艺：落教学账并借下老孙的灶；已借的不重复借", () => {
    const s0 = at("老孙饭馆", stoveTree());
    const res = acceptLaosunTutorial(s0);
    expect(res).toMatchObject({ ok: true, resumed: false, step: "stove", lent: true });
    const vt = res.write(s0.varTree);
    expect(readLaosunTutorial(vt)).toMatchObject({ status: "active", step: "stove", startDay: 4 });
    expect(readBorrow(vt).borrowed[LAOSUN.kitchenId]).toMatchObject({ via: "laosun_tutorial" });
    const lentBefore = at("老孙饭馆", grantBorrow(stoveTree(), LAOSUN.kitchenId, { via: "fee" }));
    const res2 = acceptLaosunTutorial(lentBefore);
    expect(res2.lent).toBe(false);
    expect(readBorrow(res2.write(lentBefore.varTree)).borrowed[LAOSUN.kitchenId].via).toBe("fee");
    expect(acceptLaosunTutorial(withTut(s0, res.write)).ok).toBe(false);
  });

  it("起灶 → 做一道 → 上一道 → 收功离灶，出师加老孙好感、此后幂等", () => {
    let s = at(LAOSUN.stoveRoom, stoveTree());
    s = withTut(s, acceptLaosunTutorial(s).write);
    expect(advanceLaosunTutorial(s)).toBeNull(); // 还没起灶

    s = { ...s, varTree: { ...s.varTree, 世界: { ...s.varTree.世界, 驻灶: { ...s.varTree.世界.驻灶, atStove: true, venueId: LAOSUN.kitchenId } } } };
    let adv = advanceLaosunTutorial(s);
    expect(adv).toMatchObject({ reached: ["stove"], graduated: false });
    s = withTut(s, adv.write);
    expect(readLaosunTutorial(s.varTree).step).toBe("cook");
    expect(advanceLaosunTutorial(s)).toBeNull();

    const cooked = { ...s.varTree.世界, 灶艺: { dishSeq: 1 }, 驻灶: { ...s.varTree.世界.驻灶, dishStore: [{ seq: 1, name: "酸菜鱼", portions: 2 }] } };
    s = { ...s, varTree: { ...s.varTree, 世界: cooked } };
    adv = advanceLaosunTutorial(s);
    expect(adv.reached).toEqual(["cook"]);
    s = withTut(s, adv.write);

    const served = { ...s.varTree.世界, 驻灶: { ...s.varTree.世界.驻灶, dishStore: [{ seq: 1, name: "酸菜鱼", portions: 1 }] } };
    s = { ...s, varTree: { ...s.varTree, 世界: served } };
    adv = advanceLaosunTutorial(s);
    expect(adv.reached).toEqual(["serve"]);
    s = withTut(s, adv.write);
    expect(readLaosunTutorial(s.varTree).step).toBe("close");

    const left = { ...s.varTree.世界, 驻灶: { ...s.varTree.世界.驻灶, atStove: false, service: "closed" } };
    s = { ...s, varTree: { ...s.varTree, 世界: left } };
    adv = advanceLaosunTutorial(s);
    expect(adv).toMatchObject({ reached: ["close"], graduated: true });
    s = withTut(s, adv.write);
    expect(readLaosunTutorial(s.varTree)).toMatchObject({ status: "done", step: "done", doneDay: 4 });
    expect(s.varTree.角色.老孙.好感度).toBe(GRADUATE_FAVOR);
    expect(advanceLaosunTutorial(s)).toBeNull();
    expect(probeLaosunTutorialOffer(s).ok).toBe(false);
  });

  it("上菜流水变长也算上了一道；黄历当日页变化算收功", () => {
    const tut = (step, marks) => ({ 借灶: { tutorial: { status: "active", step, marks } } });
    const s1 = at(LAOSUN.stoveRoom, stoveTree({ atStove: true, roundLog: [{ guest: "才旦" }], extra: tut("serve", { roundLog: 0 }) }));
    expect(advanceLaosunTutorial(s1).reached).toEqual(["serve"]);
    const page = { day: 4, served: 1, revenue: 30, dishes: ["酸菜鱼"] };
    const s2 = at(LAOSUN.stoveRoom, stoveTree({ atStove: true, almanac: [page], extra: tut("close", { almanac: "" }) }));
    expect(advanceLaosunTutorial(s2)).toMatchObject({ reached: ["close"], graduated: true });
  });

  it("人一进灶房就已在灶前：起灶当场勾掉，接着等做菜", () => {
    let s = at(LAOSUN.stoveRoom, stoveTree({ atStove: true, dishSeq: 7 }));
    s = withTut(s, acceptLaosunTutorial(s).write);
    const adv = advanceLaosunTutorial(s);
    expect(adv.reached).toEqual(["stove"]);
    expect(readLaosunTutorial(adv.write(s.varTree)).marks.dishSeq).toBe(7); // 拜师前做过的菜不算
  });

  it("别处做的菜不算：不在老孙灶前只挪基线，回来也不白捡", () => {
    const away = { ...at("村口", stoveTree({ dishSeq: 3, extra: { 借灶: { tutorial: { status: "active", step: "cook", marks: { dishSeq: 2 } } } } })) };
    const adv = advanceLaosunTutorial(away);
    expect(adv.reached).toEqual([]);
    const moved = withTut(away, adv.write);
    expect(readLaosunTutorial(moved.varTree).marks.dishSeq).toBe(3);
    const back = { ...moved, innerRoomName: LAOSUN.stoveRoom, varTree: { ...moved.varTree, 世界: { ...moved.varTree.世界, 驻灶: { atStove: true, venueId: LAOSUN.kitchenId } } } };
    expect(advanceLaosunTutorial(back)).toBeNull();
  });
});

describe("跳过与重入", () => {
  it("暂且搁下保留步子；回到饭馆接着学从原步续上并重记基线，不卡死", () => {
    let s = at("老孙饭馆", stoveTree({ dishSeq: 1, extra: { 借灶: { tutorial: { status: "active", step: "serve", startDay: 2, marks: { portions: { 1: 2 } } } } } }));
    const sk = skipLaosunTutorial(s);
    expect(sk).toMatchObject({ ok: true, step: "serve" });
    s = withTut(s, sk.write);
    expect(readLaosunTutorial(s.varTree)).toMatchObject({ status: "skipped", step: "serve", startDay: 2 });
    expect(advanceLaosunTutorial(s)).toBeNull();
    expect(skipLaosunTutorial(s).ok).toBe(false);
    expect(probeLaosunTutorialOffer(s)).toMatchObject({ ok: true, resume: true, step: "serve" });
    const re = acceptLaosunTutorial(s);
    expect(re).toMatchObject({ ok: true, resumed: true, step: "serve" });
    expect(readLaosunTutorial(re.write(s.varTree))).toMatchObject({ status: "active", step: "serve", startDay: 2, marks: { dishSeq: 1, portions: {} } });
  });

  it("没开始或已出师都不推进，非教学场景零写入", () => {
    expect(advanceLaosunTutorial(at(LAOSUN.stoveRoom, stoveTree({ atStove: true, dishSeq: 9 })))).toBeNull();
    expect(advanceLaosunTutorial(at("村口", stoveTree({ extra: { 借灶: { tutorial: { status: "done" } } } })))).toBeNull();
  });

  it("前屋开灶（venue 是老孙灶）也算站在老孙灶前；别家灶不算", () => {
    expect(laosunTutorialFacts(at("老孙饭馆", stoveTree({ atStove: true }))).atLaosunStove).toBe(true);
    const other = at("老孙饭馆", { 世界: { 驻灶: { atStove: true, venueId: "kitchen_xibian" } } });
    expect(laosunTutorialFacts(other).atLaosunStove).toBe(false);
    expect(TUTORIAL_STATUS.DONE).toBe("done");
  });
});
