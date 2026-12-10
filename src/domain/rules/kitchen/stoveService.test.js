// 起灶统一·营业线（W1-D）行为回归：双态解耦/卯正–戌正/来客现请/吃饱离席事件/苏唐守灶/独身离灶打烊
import { describe, expect, it } from "vitest";
import {
  SERVICE_OPEN_IDX, SERVICE_LAST_IDX, inServiceHours, suTangMindingStove,
  lightStove, openService, closeService, exitStove, inviteGuest, guestLeave, tickServiceHours,
} from "./stoveService.js";
import { readStove, SERVICE, KITCHEN_EVENTS, ROUND_GUESTS } from "./qizaoLedger.js";

// 时辰格锚点：idx=t%24，卯正7、戌正21。day*24+idx 造任意时辰。
const atIdx = (idx, day = 3) => day * 24 + idx;

const suTangFollowing = { suTang: { unlocked: true, stationed: false, data: { name: "苏唐" } } };
const suTangStationed = { suTang: { unlocked: true, stationed: true, data: { name: "苏唐" } } };

const mkState = ({ time = atIdx(8), varTree = { 世界: {} }, companionState = {} } = {}) => ({
  time, varTree, companionState,
});
const apply = (state, result) => {
  const vt = typeof result.changes.varTree === "function" ? result.changes.varTree(state.varTree) : result.changes.varTree;
  return { ...state, varTree: vt };
};
// 点灯+挂牌连击到 open 的便利桩
const openAt = (state, venueId = "kitchen_laosun") => {
  let s = apply(state, lightStove(state));
  s = apply(s, openService(s, { venueId }));
  return s;
};

describe("①营业时段：卯正–戌正含两端，时段外不得挂牌", () => {
  it("idx 边界：卯正 7 开、戌正 21 开、卯初 6 不开、亥初 22 不开、半夜 0 不开", () => {
    expect(SERVICE_OPEN_IDX).toBe(7);
    expect(SERVICE_LAST_IDX).toBe(21);
    expect(inServiceHours(atIdx(7))).toBe(true);
    expect(inServiceHours(atIdx(21))).toBe(true);
    expect(inServiceHours(atIdx(6))).toBe(false);
    expect(inServiceHours(atIdx(22))).toBe(false);
    expect(inServiceHours(atIdx(0))).toBe(false);
  });

  it("时段内挂牌成功放 SERVICE_OPENED 并记 venueId；时段外零状态 null", () => {
    let s = apply(mkState({ time: atIdx(8) }), lightStove(mkState({ time: atIdx(8) })));
    const r = openService(s, { venueId: "kitchen_laosun" });
    expect(r.events).toEqual([{ type: KITCHEN_EVENTS.SERVICE_OPENED, venueId: "kitchen_laosun" }]);
    s = apply(s, r);
    expect(readStove(s.varTree).service).toBe(SERVICE.OPEN);
    expect(readStove(s.varTree).venueId).toBe("kitchen_laosun");

    for (const idx of [6, 22, 23, 0, 3]) {
      const late = apply(mkState({ time: atIdx(idx) }), lightStove(mkState({ time: atIdx(idx) })));
      expect(openService(late, {})).toBeNull();
    }
  });
});

describe("②双态解耦：起灶不挂牌、挂牌不等于人在灶", () => {
  it("lightStove 只置 atStove——service 仍 closed，不自动开张", () => {
    const s = apply(mkState(), lightStove(mkState()));
    const st = readStove(s.varTree);
    expect(st.atStove).toBe(true);
    expect(st.service).toBe(SERVICE.CLOSED);
    // 幂等：再点一次零状态
    expect(lightStove(s)).toBeNull();
  });

  it("苏唐在队代守：人不在灶前也能挂牌开张", () => {
    const s = mkState({ companionState: suTangFollowing });
    const r = openService(s, { venueId: "kitchen_laosun" });
    expect(r).toBeTruthy();
    expect(readStove(apply(s, r).varTree).service).toBe(SERVICE.OPEN);
  });

  it("人不在灶、苏唐也不在：挂牌拒绝零状态；苏唐留守（stationed）不算在队代守", () => {
    expect(openService(mkState({}), {})).toBeNull();
    expect(openService(mkState({ companionState: suTangStationed }), {})).toBeNull();
    expect(suTangMindingStove(suTangFollowing)).toBe(true);
    expect(suTangMindingStove(suTangStationed)).toBe(false);
    expect(suTangMindingStove({})).toBe(false);
  });
});

describe("③来客现请入座", () => {
  it("open 才能请；closing 不迎新；closed 不得请", () => {
    let s = openAt(mkState());
    const r = inviteGuest(s, "钱小菱");
    expect(r).toBeTruthy();
    s = apply(s, r);
    expect(readStove(s.varTree).queue).toEqual(["钱小菱"]);

    // closing 不迎新
    const closing = apply(s, closeService(s));
    expect(readStove(closing.varTree).service).toBe(SERVICE.CLOSING);
    expect(inviteGuest(closing, "崔大葱")).toBeNull();
  });

  it("一轮满三位不再入；同名不重复入座；空名拒绝", () => {
    let s = openAt(mkState());
    for (const n of ["甲", "乙", "丙"]) s = apply(s, inviteGuest(s, n));
    expect(readStove(s.varTree).queue).toHaveLength(ROUND_GUESTS);
    expect(inviteGuest(s, "丁")).toBeNull();
    expect(inviteGuest(s, "甲")).toBeNull();
    expect(inviteGuest(s, "")).toBeNull();
    expect(inviteGuest(s, null)).toBeNull();
  });
});

describe("④吃饱离席事件与座位账", () => {
  it("离席放 GUEST_LEFT 带名；closing 最后一位离席摊收讫转 closed 并放 SERVICE_CLOSED", () => {
    let s = openAt(mkState());
    s = apply(s, inviteGuest(s, "钱小菱"));
    s = apply(s, closeService(s)); // 有客 → closing
    expect(readStove(s.varTree).service).toBe(SERVICE.CLOSING);
    const r = guestLeave(s, "钱小菱");
    expect(r.events.map((e) => e.type)).toEqual([KITCHEN_EVENTS.GUEST_LEFT, KITCHEN_EVENTS.SERVICE_CLOSED]);
    expect(r.events[0].name).toBe("钱小菱");
    s = apply(s, r);
    const st = readStove(s.varTree);
    expect(st.service).toBe(SERVICE.CLOSED);
    expect(st.queue).toEqual([]);
  });

  it("served 指针跟座序退格：前位离席 served-1，后位离席不动；不在座的客零状态", () => {
    let s = openAt(mkState());
    for (const n of ["甲", "乙", "丙"]) s = apply(s, inviteGuest(s, n));
    // 手工垫 served=2（上菜线记账口径，本线只守不错指）
    s.varTree.世界.驻灶.served = 2;
    s = apply(s, guestLeave(s, "甲")); // 甲在 served 之前 → 退一格
    expect(readStove(s.varTree).served).toBe(1);
    expect(readStove(s.varTree).queue).toEqual(["乙", "丙"]);
    s = apply(s, guestLeave(s, "丙")); // 丙在 served 之后 → 不动
    expect(readStove(s.varTree).served).toBe(1);
    expect(guestLeave(s, "不在座的人")).toBeNull();
  });
});

describe("⑤苏唐守灶与独身离灶打烊", () => {
  it("苏唐在队代守：玩家离灶放 STOVE_EXITED，摊子照开不收幌", () => {
    let s = openAt(mkState({ companionState: suTangFollowing }));
    s = apply(s, inviteGuest(s, "钱小菱"));
    const r = exitStove(s);
    expect(r.events.map((e) => e.type)).toEqual([KITCHEN_EVENTS.STOVE_EXITED]);
    s = apply(s, r);
    const st = readStove(s.varTree);
    expect(st.atStove).toBe(false);
    expect(st.service).toBe(SERVICE.OPEN); // 苏唐守着，生意照开
  });

  it("独身离灶即打烊：有客 closing 不迎新、无客直接 closed 放 SERVICE_CLOSED", () => {
    // 有客：closing
    let s = openAt(mkState());
    s = apply(s, inviteGuest(s, "钱小菱"));
    const r1 = exitStove(s);
    expect(r1.events.map((e) => e.type)).toEqual([KITCHEN_EVENTS.STOVE_EXITED]);
    s = apply(s, r1);
    expect(readStove(s.varTree).service).toBe(SERVICE.CLOSING);
    expect(readStove(s.varTree).atStove).toBe(false);
    // closing 中新客请不进（独身离灶后摊子只送不迎）
    expect(inviteGuest(s, "崔大葱")).toBeNull();

    // 无客：closed + SERVICE_CLOSED
    let s2 = openAt(mkState());
    const r2 = exitStove(s2);
    expect(r2.events.map((e) => e.type)).toEqual([KITCHEN_EVENTS.STOVE_EXITED, KITCHEN_EVENTS.SERVICE_CLOSED]);
    s2 = apply(s2, r2);
    expect(readStove(s2.varTree).service).toBe(SERVICE.CLOSED);
  });

  it("不在灶前离灶幂等零状态", () => {
    expect(exitStove(mkState())).toBeNull();
  });
});

describe("⑥打烊与时段扫账", () => {
  it("主动打烊：有客 closing 不放 SERVICE_CLOSED、无客 closed 放；closed 幂等零状态", () => {
    let s = openAt(mkState());
    s = apply(s, inviteGuest(s, "甲"));
    const r1 = closeService(s);
    expect(r1.events).toEqual([]);
    s = apply(s, r1);
    expect(readStove(s.varTree).service).toBe(SERVICE.CLOSING);

    let s2 = openAt(mkState());
    const r2 = closeService(s2);
    expect(r2.events).toEqual([{ type: KITCHEN_EVENTS.SERVICE_CLOSED }]);
    s2 = apply(s2, r2);
    expect(readStove(s2.varTree).service).toBe(SERVICE.CLOSED);
    expect(closeService(s2)).toBeNull();
  });

  it("closing 中重新挂牌回 open（客未散幡再挂）", () => {
    let s = openAt(mkState());
    s = apply(s, inviteGuest(s, "甲"));
    s = apply(s, closeService(s));
    const r = openService(s, {});
    expect(r).toBeTruthy();
    expect(readStove(apply(s, r).varTree).service).toBe(SERVICE.OPEN);
  });

  it("tickServiceHours：时段扫到在营即打烊，时段内幂等零状态", () => {
    // 戌正过后亥初：有客 closing、无客 closed
    let s = openAt(mkState({ time: atIdx(20) }));
    s = apply(s, inviteGuest(s, "甲"));
    s.time = atIdx(22);
    const r1 = tickServiceHours(s);
    expect(r1.events).toEqual([]);
    s = apply(s, r1);
    expect(readStove(s.varTree).service).toBe(SERVICE.CLOSING);

    let s2 = openAt(mkState({ time: atIdx(20) }));
    s2.time = atIdx(22);
    const r2 = tickServiceHours(s2);
    expect(r2.events).toEqual([{ type: KITCHEN_EVENTS.SERVICE_CLOSED }]);
    s2 = apply(s2, r2);
    expect(readStove(s2.varTree).service).toBe(SERVICE.CLOSED);

    // 时段内/已 closed：幂等 null
    const inHours = openAt(mkState({ time: atIdx(12) }));
    expect(tickServiceHours(inHours)).toBeNull();
    expect(tickServiceHours(mkState())).toBeNull();
  });
});

describe("⑦旧档安全：读档兜底路径零炸", () => {
  it("空档/旧 active 档进营业线动作不炸", () => {
    expect(lightStove(mkState())).toBeTruthy();
    expect(guestLeave(mkState(), "谁")).toBeNull();
    expect(closeService(mkState())).toBeNull();
    expect(tickServiceHours(mkState({ time: atIdx(23) }))).toBeNull();
  });
});
