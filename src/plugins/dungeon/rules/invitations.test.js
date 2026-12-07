// FEAST-6 PR-B 请帖六档+捎信随礼+后台结算行为回归（设计稿 §6.3）。
import { describe, it, expect } from "vitest";
import { invitationTierFor, hostOfCast, regardsCheck, regardsCostOf, INVITE_TIERS } from "./invitations.js";
import { lifeEventsRule, playerTracesOf } from "./lifeEventsRule.js";
import { recordFavor } from "../../../domain/rules/life/favorLedger.js";

const vt = ({ favor = 0, host = "钱掌柜", renown = {}, favorLedger = [] } = {}) => ({
  角色: { [host]: { 好感度: favor } },
  世界: { 人生: { 名号: renown }, 人情: favorLedger },
});

describe("请帖六档确定性分档", () => {
  it("好感四档：不请/捎信/普通席/上席", () => {
    expect(invitationTierFor(vt({ favor: 0 }), { hostName: "钱掌柜" })).toBe("none");
    expect(invitationTierFor(vt({ favor: 19 }), { hostName: "钱掌柜" })).toBe("none");
    expect(invitationTierFor(vt({ favor: 20 }), { hostName: "钱掌柜" })).toBe("wordOnly");
    expect(invitationTierFor(vt({ favor: 39 }), { hostName: "钱掌柜" })).toBe("wordOnly");
    expect(invitationTierFor(vt({ favor: 40 }), { hostName: "钱掌柜" })).toBe("normalSeat");
    expect(invitationTierFor(vt({ favor: 59 }), { hostName: "钱掌柜" })).toBe("normalSeat");
    expect(invitationTierFor(vt({ favor: 60 }), { hostName: "钱掌柜" })).toBe("upperSeat");
  });
  it("聘档压席档：厨名 300 聘掌勺、商/侠名 300+好感 80 聘总管（总管压掌勺）", () => {
    expect(invitationTierFor(vt({ favor: 60, renown: { 厨名: 300 } }), { hostName: "钱掌柜" })).toBe("hireCook");
    expect(invitationTierFor(vt({ favor: 79, renown: { 厨名: 300 } }), { hostName: "钱掌柜" })).toBe("hireCook");
    expect(invitationTierFor(vt({ favor: 80, renown: { 商名: 300 } }), { hostName: "钱掌柜" })).toBe("hireSteward");
    expect(invitationTierFor(vt({ favor: 80, renown: { 厨名: 300, 侠名: 300 } }), { hostName: "钱掌柜" })).toBe("hireSteward");
    // 厨名不足/好感不足不聘
    expect(invitationTierFor(vt({ favor: 60, renown: { 厨名: 299 } }), { hostName: "钱掌柜" })).toBe("upperSeat");
    expect(invitationTierFor(vt({ favor: 79, renown: { 商名: 300 } }), { hostName: "钱掌柜" })).toBe("upperSeat");
  });
  it("人情账升档：主家欠玩家未结厚恩 weight≥2，席位升一级不落聘档", () => {
    const ledger = recordFavor([], { from: "玩家", to: "钱掌柜", kind: "help", weight: 2, day: 1 });
    expect(invitationTierFor(vt({ favor: 25, favorLedger: ledger }), { hostName: "钱掌柜" })).toBe("normalSeat");
    expect(invitationTierFor(vt({ favor: 45, favorLedger: ledger }), { hostName: "钱掌柜" })).toBe("upperSeat");
    // 已还清不升
    const settled = recordFavor([], { from: "玩家", to: "钱掌柜", kind: "help", weight: 2, day: 1, settled: true });
    expect(invitationTierFor(vt({ favor: 45, favorLedger: settled }), { hostName: "钱掌柜" })).toBe("normalSeat");
    // weight 1 薄恩不升
    const thin = recordFavor([], { from: "玩家", to: "钱掌柜", kind: "gift", weight: 1, day: 1 });
    expect(invitationTierFor(vt({ favor: 45, favorLedger: thin }), { hostName: "钱掌柜" })).toBe("normalSeat");
  });
  it("确定性：同档输入同结果；无主家不请", () => {
    const a = invitationTierFor(vt({ favor: 55 }), { hostName: "钱掌柜" });
    expect(invitationTierFor(vt({ favor: 55 }), { hostName: "钱掌柜" })).toBe(a);
    expect(invitationTierFor(vt(), { hostName: null })).toBe("none");
    expect(INVITE_TIERS.length).toBe(6);
  });
  it("hostOfCast：主角/师傅/新人夫妇/主丧家属溯源，绝不取死者（调度必修）", () => {
    expect(hostOfCast({ protagonist: "寿星公" })).toBe("寿星公");
    expect(hostOfCast({ master: "老孙" })).toBe("老孙");
    expect(hostOfCast({ coupleNames: ["甲", "乙"] })).toBe("甲");
    // 白事（#884 castFuneral 形状 { deceased, mourner, guests }）：主家=mourner 主丧家属
    expect(hostOfCast({ deceased: "逝者", mourner: "苦主" })).toBe("苦主");
    // 任何 kind 主家都不许是死者（防御： mourner 缺位时宁可 null 也不取 deceased）
    expect(hostOfCast({ deceased: "逝者" })).toBeNull();
    expect(hostOfCast({ deceased: "逝者", mourner: "逝者" })).toBeNull();
    expect(hostOfCast({})).toBeNull();
  });

  it("白事请帖按 mourner 好感分档、捎礼进 mourner 账（调度必修回归）", () => {
    // 白事 cast：deceased 是生死簿死者，mourner 是主丧家属
    const funeralCast = { kind: "funeral", district: "鱼定村", deceased: "老更夫", mourner: "更夫婆娘", guests: [] };
    expect(hostOfCast(funeralCast)).toBe("更夫婆娘");
    expect(hostOfCast(funeralCast)).not.toBe("老更夫");
    // 按 mourner 好感分档（不是 deceased 的）
    const v = {
      角色: { 更夫婆娘: { 好感度: 65 }, 老更夫: { 好感度: 95 } },
      世界: { 人生: { 名号: {} }, 人情: [] },
    };
    expect(invitationTierFor(v, { hostName: hostOfCast(funeralCast) })).toBe("upperSeat"); // 65→上席；若误取死者 95+厨名口径会变
    // 白事捎礼：核验通、host 是 mourner
    const fv = {
      角色: { 更夫婆娘: { 好感度: 65 } },
      世界: { 盛事: { funeral_鱼定村_9: { status: "running", cast: funeralCast } }, 人情: [], 人生: { 名号: {} } },
    };
    const chk = regardsCheck(fv, "funeral_鱼定村_9");
    expect(chk.ok).toBe(true);
    expect(chk.host).toBe("更夫婆娘");
  });
});

describe("捎信随礼核验", () => {
  const feastVt = () => ({
    角色: { 钱掌柜: { 好感度: 50 } },
    世界: {
      盛事: { shou_天都镇_7: { status: "running", cast: { kind: "shou", district: "天都镇", protagonist: "钱掌柜" } } },
      人情: [],
    },
  });
  it("定价确定性：2+floor(好感/20)，核验三态", () => {
    expect(regardsCostOf(0)).toBe(2);
    expect(regardsCostOf(50)).toBe(4);
    expect(regardsCostOf(100)).toBe(7);
    const chk = regardsCheck(feastVt(), "shou_天都镇_7");
    expect(chk.ok).toBe(true);
    expect(chk.cost).toBe(4);
    expect(chk.host).toBe("钱掌柜");
  });
  it("幂等：已捎过的宴事不再捎；查无此宴/无主家拒绝", () => {
    const v = feastVt();
    v.世界.人情 = recordFavor([], { from: "玩家", to: "钱掌柜", kind: "gift", weight: 1, day: 3, reason: "捎信随礼", source: "shou_天都镇_7" });
    expect(regardsCheck(v, "shou_天都镇_7").ok).toBe(false);
    expect(regardsCheck(v, "不存在的宴").reason).toBe("noFeast");
  });
});

describe("lifeEventsRule 请帖写入+散席后台记账", () => {
  const mkState = (feasts, events = []) => ({
    time: 7 * 24 + 5,
    varTree: {
      角色: { 钱掌柜: { 好感度: 50 } },
      世界: { 盛事: feasts, 事件录: events, 人生: { 名号: {} }, 人情: [] },
    },
  });
  it("running 盛事未发帖→按档写入 cast.invitation（一次性幂等）", () => {
    const st = mkState({ shou_天都镇_7: { status: "running", cast: { kind: "shou", district: "天都镇", protagonist: "钱掌柜" } } });
    const out = lifeEventsRule.run(st, {});
    expect(out).toBeTruthy();
    const next = out.changes.varTree(st.varTree);
    const inv = next.世界.盛事["shou_天都镇_7"].cast.invitation;
    expect(inv.tier).toBe("normalSeat"); // 好感 50
    expect(inv.host).toBe("钱掌柜");
    expect(inv.day).toBe(7);
    // 幂等：复跑零写入
    expect(lifeEventsRule.run({ ...st, varTree: next }, {})).toBeNull();
  });
  it("散席写事件录事实（谁办/何时/何事/请帖档/到场痕迹），不改好感银两", () => {
    const st = mkState({
      wedding_鱼定村_3: { status: "ended", cast: { kind: "wedding", district: "鱼定村", coupleNames: ["阿木", "卓玛"], invitation: { tier: "upperSeat", host: "阿木", day: 3 } }, doneRites: ["rite1"], meterLog: [] },
    });
    const before = JSON.stringify(st.varTree.角色);
    const out = lifeEventsRule.run(st, {});
    expect(out).toBeTruthy();
    const next = out.changes.varTree(st.varTree);
    const ev = next.世界.事件录.find((e) => e.id === "feastend_wedding_鱼定村_3");
    expect(ev).toBeTruthy();
    expect(ev.kind).toBe("宴事");
    expect(ev.text).toContain("阿木与卓玛");
    expect(ev.text).toContain("成亲喜宴");
    expect(ev.inviteTier).toBe("upperSeat");
    expect(ev.attended).toBe(true); // doneRites 有痕迹
    expect(ev.day).toBe(7);
    expect(JSON.stringify(next.角色)).toBe(before); // 好感分毫不动
    expect(next.世界.人情).toEqual([]); // 银两人情不碰
    // 幂等：复跑不重记（endRecorded 持久标记——事件录滚动挤出后也不把旧宴当新闻重报，Review 0001）
    expect(next.世界.盛事["wedding_鱼定村_3"].cast.endRecorded).toBe(true);
    expect(lifeEventsRule.run({ ...st, varTree: next }, {})).toBeNull();
    // 模拟事件录滚出：条目被挤掉后本体标记仍防重报
    const vt3 = JSON.parse(JSON.stringify(next));
    vt3.世界.事件录 = [];
    expect(lifeEventsRule.run({ ...st, varTree: vt3 }, {})).toBeNull();
  });
  it("FEAST-6 Review 锁：大赛实例不被写 invitation/endRecorded，事件录无其条目，并存真宴事输出不变", () => {
    const st = mkState({
      cookoff_jinguan_30: { status: "running", cast: { kind: "cookoff", cityKey: "jinguan", district: "锦官城" } },
      cookoff_tiandu_40: { status: "ended", cast: { kind: "cookoff", cityKey: "tiandu", district: "天都镇" } },
      shou_天都镇_7: { status: "running", cast: { kind: "shou", district: "天都镇", protagonist: "钱掌柜" } },
    });
    const out = lifeEventsRule.run(st, {});
    expect(out).toBeTruthy(); // 真宴事仍发帖
    const next = out.changes.varTree(st.varTree);
    // 大赛：running 不写请帖
    expect(next.世界.盛事["cookoff_jinguan_30"].cast.invitation).toBeUndefined();
    // 大赛：ended 不写 endRecorded、事件录无其条目
    expect(next.世界.盛事["cookoff_tiandu_40"].cast.endRecorded).toBeUndefined();
    expect(next.世界.事件录.filter((e) => String(e?.feastId || "").startsWith("cookoff_"))).toEqual([]);
    expect(next.世界.事件录.some((e) => String(e?.id || "").includes("cookoff"))).toBe(false);
    // 并存真宴事输出不变：照发帖
    expect(next.世界.盛事["shou_天都镇_7"].cast.invitation?.tier).toBe("normalSeat");
  });

  it("无到场痕迹记 attended=false；首跑不补历史", () => {
    expect(playerTracesOf({ doneRites: [], meterLog: [] })).toBe(false);
    expect(playerTracesOf({ doneRites: ["r"] })).toBe(true);
    // Review 0003：仪程钟自动罚扣（草草收场，无 entrance）不算玩家到场
    expect(playerTracesOf({ doneRites: [], meterLog: [{ key: "礼数", delta: -10, hour: 5, reason: "草草收场:x" }] })).toBe(false);
    // 带 entrance 的计量动作才是玩家真到场
    expect(playerTracesOf({ doneRites: [], meterLog: [{ key: "礼数", delta: 5, entrance: "participant", hour: 5 }] })).toBe(true);
    const st = mkState({ x: { status: "ended", cast: { kind: "shou", district: "天都镇", protagonist: "钱掌柜" } } });
    expect(lifeEventsRule.run(st, { firstRun: true })).toBeNull();
  });
  it("deps 为函数；无盛事零写入", () => {
    expect(typeof lifeEventsRule.deps).toBe("function");
    expect(lifeEventsRule.run(mkState({}), {})).toBeNull();
  });
});
