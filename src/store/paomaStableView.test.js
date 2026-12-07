// PAOMA-2 马厩视图：只读 世界.马厩；禁用原因与后端 stableAction 同源；六维/记仇/借期/今日已喂已歇；空马厩边界。
import { describe, expect, it } from "vitest";
import { paomaStableView, stableBlockOf } from "./paomaStableView.js";
import { stableAction } from "../features/festival/logic.js";

const T = 24 * 20 + 10;
const horse = (id, extra = {}) => ({ id, label: `马${id}`, source: "马帮", origin: {}, 速度: 60, 耐力: 55, 胆气: 40, 性子: "烈", 伤病: 1, 心情: 50, grudges: {}, ...extra });
const at = (patch = {}) => ({
  time: T, room: { name: "溪边小屋", npcs: [] }, char: { money: 300, special: {} }, inv: [], flags: [], questProgress: {},
  varTree: { 世界: { 马厩: { horses: [], active: null } } }, ...patch,
});

describe("空马厩与来源", () => {
  it("空马厩：零匹、无出赛马；三来源按地点人物写明原因（与 stableAction 原话一致）", () => {
    const s = at();
    const v = paomaStableView(s);
    expect(v).toMatchObject({ count: 0, cap: 3, activeId: null, inStable: true, horses: [] });
    expect(v.sources.buy.block).toBe("得找锅庄大掌柜兰措才买得到马帮的马。");
    expect(v.sources.tame.block).toBe("这里没有野马群出没。");
    expect(v.sources.borrow.block).toBe("得找康巴总教头·扎巴才借得到跑马山的马。");
    expect(v.sources.buy.block).toBe(stableAction(s, "buy").logs[0].text.trim());
  });
  it("兰措在场：钱够可买；钱不够写明这匹马的实价", () => {
    const room = { name: "锅庄", npcs: [{ name: "锅庄大掌柜兰措" }] };
    expect(paomaStableView(at({ room })).sources.buy.block).toBeNull();
    expect(paomaStableView(at({ room, char: { money: 10, special: {} } })).sources.buy.block).toMatch(/^银两不够（这匹.+要 \d+ 两）。$/);
  });
  it("草甸野地可套；当日套过写明；扎巴在场可借、本届借过写明", () => {
    expect(paomaStableView(at({ room: { name: "草甸边缘", npcs: [] } })).sources.tame.block).toBeNull();
    const tried = paomaStableView(at({ room: { name: "草甸边缘", npcs: [] }, flags: [`paoma_tame_${Math.floor(T / 24)}_草甸边缘`] }));
    expect(tried.sources.tame.block).toBe("这片野地今天已经套过马了，马群早跑远了。");
    const zhaba = { name: "演武场", npcs: [{ name: "康巴总教头·扎巴" }] };
    expect(paomaStableView(at({ room: zhaba })).sources.borrow.block).toBeNull();
  });
  it("马厩满三匹：买马写明拴不下", () => {
    const s = at({ room: { name: "锅庄", npcs: [{ name: "锅庄大掌柜兰措" }] }, varTree: { 世界: { 马厩: { horses: [horse("a"), horse("b"), horse("c")], active: "horse|a" } } } });
    expect(paomaStableView(s).sources.buy.block).toBe("马厩只拴得下 3 匹马。");
  });
});

describe("坐骑卡", () => {
  const stable = (h, active = h[0]?.id) => ({ 世界: { 马厩: { horses: h, active } } });
  it("六维、性子说明、赛马加成、记仇与惊马几率、借期余日", () => {
    const s = at({ varTree: stable([horse("a", { grudges: { 白玛次仁: 2 } }), horse("b", { source: "暂借", 性子: "稳", loanUntil: T + 24 * 5 })]) });
    const v = paomaStableView(s);
    const [a, b] = v.horses;
    expect(a).toMatchObject({ active: true, 速度: 60, 耐力: 55, 胆气: 40, 性子: "烈", 伤病: 1, 心情: 50, temperNote: "烈性难驯，遇仇家易惊" });
    expect(a.grudges).toEqual([{ rider: "白玛次仁", count: 2, max: 3, spookChance: 62 }]);
    expect(b).toMatchObject({ sourceLabel: "跑马山暂借", loanDaysLeft: 5, active: false });
    expect(v.activeLabel).toBe("马a");
  });
  it("喂料：包里草料按名合并计数；今日喂过、不在马厩写明", () => {
    const inv = [{ name: "黑豆健蹄料" }, { name: "黑豆健蹄料" }, { name: "雪山野蜂蜜" }, { name: "熊猫笋" }];
    const day = Math.floor(T / 24);
    const v = paomaStableView(at({ inv, varTree: stable([horse("a", { fedDay: day }), horse("b")]) }));
    expect(v.feeds.map((f) => [f.name, f.count])).toEqual([["黑豆健蹄料", 2], ["雪山野蜂蜜", 1]]);
    expect(v.horses[0].feed[0].block).toBe("马a今天已经喂过了。");
    expect(v.horses[1].feed[0].block).toBeNull();
    const away = paomaStableView(at({ inv, room: { name: "打箭炉", npcs: [] }, varTree: stable([horse("a")]) }));
    expect(away.horses[0].feed[0].block).toBe("得牵回马厩才好喂料。");
    expect(away.horses[0].rest).toBe("得牵回马厩才好歇蹄。");
    expect(away.inStable).toBe(false);
  });
  it("歇蹄今日歇过写明；换出赛马：已是出赛马 / 不在马厩各写明", () => {
    const day = Math.floor(T / 24);
    const v = paomaStableView(at({ varTree: stable([horse("a", { restDay: day }), horse("b")]) }));
    expect(v.horses[0].rest).toBe("马a今天已经歇过了。");
    expect(v.horses[0].setActive).toBe("已是出赛马");
    expect(v.horses[1].setActive).toBeNull();
    const away = paomaStableView(at({ room: { name: "打箭炉", npcs: [] }, varTree: stable([horse("a"), horse("b")]) }));
    expect(away.horses[1].setActive).toBe("得回马厩才好换出赛马。");
  });
  it("借期到期的马不再列出，出赛马顺延", () => {
    const v = paomaStableView(at({ varTree: stable([horse("a", { source: "暂借", loanUntil: T - 1 }), horse("b")], "a") }));
    expect(v.horses.map((h) => h.id)).toEqual(["b"]);
    expect(v.activeId).toBe("b");
  });
  it("stableBlockOf：可做的动作回 null，未知动作回后端原话", () => {
    expect(stableBlockOf(at(), "nope")).toBe("马厩里没有这个活计。");
  });
});
