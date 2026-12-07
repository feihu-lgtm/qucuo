// ARC-5 局势介入接线：受阻只落说明不动状态；野路子执行后银两、账本、徽章即时变化；重复点击幂等
import { describe, expect, it } from "vitest";
import { interveneHub } from "./hubIntervention.js";
import { selectDistrictHubBadge, selectWorldHubs } from "../../store/worldHubView.js";

const strong = { 根骨: 9, 悟性: 9, 体魄: 9, 魅力: 9, 智谋: 9, 身法: 9, 气运: 9 };
const mk = (special = strong) => ({
  time: 72, flags: [], char: { money: 500, special },
  varTree: { 世界: { 势力声誉: { 鱼定土司府: 30, 黑风寨: 30, 康巴马帮: 30, 打箭炉: 30, 玉泉寨: 30 } } },
});
const apply = (st, r) => ({
  ...st, varTree: r.changes.varTree(st.varTree), char: r.changes.char ? r.changes.char(st.char) : st.char, flags: r.changes.flags(st.flags),
});

describe("局势介入（o_player_broker 两头搭桥）", () => {
  const hubId = selectWorldHubs({})[0].id;

  it("条件不足：只落一行说明，不产生任何状态改动", () => {
    const r = interveneHub(mk({ 智谋: 1 }), { hubId, optionId: "o_player_broker" });
    expect(r.ok).toBe(false);
    expect(r.changes).toBeUndefined();
    expect(r.logs[0].t).toBe("err");
    expect(r.logs[0].text).toContain("局势介入未成");
  });

  it("可行时执行：银两入账、枢纽定局、徽章转「已定」，日志写明抽水", () => {
    const st = mk();
    const r = interveneHub(st, { hubId, optionId: "o_player_broker", brokerMode: "dual_cut" });
    expect(r.ok).toBe(true);
    const after = apply(st, r);
    expect(after.char.money).toBeGreaterThan(st.char.money);
    const hub = selectWorldHubs(after)[0];
    expect(hub.broker).toMatchObject({ done: true, feasibilityLabel: "已暗契分利" });
    expect(selectDistrictHubBadge(after, "大草甸").severity).toBe("settled");
    expect(r.logs.map((l) => l.text).join("")).toMatch(/抽水/);
    const again = interveneHub(after, { hubId, optionId: "o_player_broker" });
    expect(again).toMatchObject({ ok: true, idempotent: true });
    expect(again.changes).toBeUndefined();
  });

  it("未知枢纽、未知路线都安全拒绝", () => {
    expect(interveneHub(mk(), { hubId: "nope", optionId: "o_player_broker" }).ok).toBe(false);
    expect(interveneHub(mk(), { hubId, optionId: "nope" }).ok).toBe(false);
  });
});
