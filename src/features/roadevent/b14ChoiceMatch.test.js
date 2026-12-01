// B14 验收：matchRoadEventChoice 编号写法有限域穷举证明 + 挂起生命周期口径
import { describe, it, expect } from "vitest";
import { matchRoadEventChoice } from "./settle.js";
import { formatRoadOptionsLine, rateToCheng, formatRoadOptionLabel } from "../../domain/rules/livingWorld/roadEvents.js";

const roll = {
  eventId: "P10",
  options: [
    { key: "main", label: "下场一试", check: "智谋", rate: 70 },
    { key: "alt", label: "帮忙抬货", check: null, rate: 100 },
    { key: "leave", label: "离开", check: null, rate: 100 },
  ],
};

// I10 有限域穷举证明：全部编号写法 × 全部三个选项位——枚举即证明。
// 每个写法对期望命中的选项 key，错一个即为反例。
describe("B14 matchRoadEventChoice 编号写法穷举", () => {
  const CASES = [];
  const DIGITS = [
    ["1", "2", "3"],       // 阿拉伯
    ["１", "２", "３"],    // 全角
    ["一", "二", "三"],    // 中文
  ];
  const keys = ["main", "alt", "leave"];
  // 整句直写
  for (const digitSet of DIGITS) {
    digitSet.forEach((d, i) => CASES.push([d, keys[i]]));
  }
  // 前缀缀式：选X/第X个/选第X
  for (const [d, i] of [["1", 0], ["2", 1], ["3", 2], ["一", 0], ["二", 1], ["三", 2], ["１", 0], ["２", 1], ["３", 2]]) {
    CASES.push([`选${d}`, keys[i]]);
    CASES.push([`第${d}个`, keys[i]]);
    CASES.push([`选第${d}`, keys[i]]);
  }
  // 后缀缀式：1. / 1、/ 1。
  for (const [d, i] of [["1", 0], ["2", 1], ["3", 2]]) {
    for (const suffix of [".", "、", "。", "个"]) CASES.push([`${d}${suffix}`, keys[i]]);
  }
  it(`穷举 ${CASES.length} 组编号写法全部命中正确选项`, () => {
    const failures = [];
    for (const [input, expectKey] of CASES) {
      const got = matchRoadEventChoice(roll, input);
      if (got !== expectKey) failures.push(`${input}→${got}(望${expectKey})`);
    }
    expect(failures).toEqual([]);
  });

  it("选项原文命中：精确照抄/敲半截（头部片段）", () => {
    expect(matchRoadEventChoice(roll, "下场一试")).toBe("main");
    expect(matchRoadEventChoice(roll, "下场一")).toBe(null);
    expect(matchRoadEventChoice(roll, "离开")).toBe("leave");
  });

  it("嵌饰长句不做猜测（Review 五轮定论）：选项嵌在长句一律不吞，宁漏不颠倒", () => {
    // 肯定嵌句与否定嵌句无法机器区分——玩家有编号/照抄/按钮三条确定性通道
    expect(matchRoadEventChoice(roll, "我要下场一试")).toBe(null);
    expect(matchRoadEventChoice(roll, "我才不下场一试")).toBe(null);
  });

  it("不吞无关输入：长句里的孤立数字与无关话不命中", () => {
    expect(matchRoadEventChoice(roll, "走1号栈道去北门")).toBe(null);
    expect(matchRoadEventChoice(roll, "看看算命先生")).toBe(null);
    expect(matchRoadEventChoice(roll, "北")).toBe(null);
    expect(matchRoadEventChoice(roll, "")).toBe(null);
  });
});

describe("B14 系统印出行与按钮文案", () => {
  it("印出行带检定属性与成数", () => {
    const line = formatRoadOptionsLine(roll);
    expect(line).toContain("1. 下场一试（智谋检定·七成把握）");
    expect(line).toContain("2. 帮忙抬货");
    expect(line).toContain("可行之事：");
  });
  it("成数换算：必成/几成", () => {
    expect(rateToCheng(100)).toBe("必成");
    expect(rateToCheng(70)).toBe("七成把握");
    expect(rateToCheng(35)).toBe("四成把握");
  });
  it("无检定选项不带检定字样", () => {
    expect(formatRoadOptionLabel({ label: "离开", check: null, rate: 100 })).toBe("离开");
  });
});

// I10 生命周期：挂起只在离开据点/换账时作废（pendingExpiry 纯函数证明）
import { pendingExpiry } from "./pending.js";

describe("B14 挂起生命周期（I10）", () => {
  const pending = { roll: { eventId: "P10" }, district: "天都镇", epoch: 5 };
  it("同据点任何输入存续——看人/搭话不吞挂起", () => {
    expect(pendingExpiry(pending, { currentDistrict: "天都镇", fresh: true })).toBe(null);
  });
  it("离开本据点作废且须补白描（expire-district）", () => {
    expect(pendingExpiry(pending, { currentDistrict: "雅江", fresh: true })).toBe("expire-district");
  });
  it("epoch 换账静默作废", () => {
    expect(pendingExpiry(pending, { currentDistrict: "天都镇", fresh: false })).toBe("expire-epoch");
  });
  it("老挂起无 district 字段（存档兼容）不因移动误废", () => {
    const legacy = { roll: { eventId: "P10" }, epoch: 5 };
    expect(pendingExpiry(legacy, { currentDistrict: "雅江", fresh: true })).toBe(null);
  });
});

describe("Review 回归", () => {
  const tollRoll = { options: [
    { key: "pay", label: "交买路钱" },
    { key: "refuse", label: "拒不交钱" },
    { key: "leave", label: "绕道离开" },
  ] };
  it("否定句不吞成交：「我不交买路钱」不匹配「交买路钱」", () => {
    expect(matchRoadEventChoice(tollRoll, "我不交买路钱")).toBeNull();
    expect(matchRoadEventChoice(tollRoll, "不交买路钱")).toBeNull();
    expect(matchRoadEventChoice(tollRoll, "我偏不交买路钱，要打便打")).toBeNull();
  });
  it("否定句精确照抄按钮原文仍认（拒绝类选项自身含否定词）", () => {
    expect(matchRoadEventChoice(tollRoll, "拒不交钱")).toBe("refuse");
  });
  it("「非常/非要」嵌句同样不吞：肯定嵌句不做猜测与否定嵌句同口径", () => {
    expect(matchRoadEventChoice({ options: [{ key: "fight", label: "下场一试" }] }, "我非常想下场一试")).toBe(null);
    expect(matchRoadEventChoice({ options: [{ key: "pay", label: "交买路钱" }] }, "我非要交买路钱")).toBe(null);
  });
  it("「并非/非也」是真否定：我并非要交买路钱不吞成交", () => {
    expect(matchRoadEventChoice(tollRoll, "我并非要交买路钱")).toBeNull();
    expect(matchRoadEventChoice(tollRoll, "此钱非我愿交")).toBeNull();
  });
  it("「是非也太多了」类长句不误判也不强吞：编号与照抄原文直通", () => {
    expect(matchRoadEventChoice({ options: [{ key: "detour", label: "掉头绕路" }] }, "这地方是非也太多了，我还是掉头绕路吧")).toBe(null);
    expect(matchRoadEventChoice({ options: [{ key: "detour", label: "掉头绕路" }] }, "掉头绕路")).toBe("detour");
    expect(matchRoadEventChoice({ options: [{ key: "detour", label: "掉头绕路" }] }, "一")).toBe("detour");
  });
  it("尾部否定「非我所愿」不吞成交", () => {
    expect(matchRoadEventChoice(tollRoll, "交买路钱非我所愿")).toBeNull();
  });
  it("嵌饰/截断一概不吞", () => {
    expect(matchRoadEventChoice(tollRoll, "交买路")).toBe(null);
    expect(matchRoadEventChoice(tollRoll, "我交买路钱吧")).toBe(null);
  });
  it("全角句号编号可认：１．/一．/1．", () => {
    expect(matchRoadEventChoice(tollRoll, "１．")).toBe("pay");
    expect(matchRoadEventChoice(tollRoll, "一．")).toBe("pay");
    expect(matchRoadEventChoice(tollRoll, "1．")).toBe("pay");
    expect(matchRoadEventChoice(tollRoll, "选２．")).toBe("refuse");
  });
});

describe("Review 六轮定论：displayLabel 照抄与截断碰撞", () => {
  it("按钮上印的 displayLabel（带检定成数括注）照抄直发可认", () => {
    const roll = { options: [{ key: "fight", label: "下场一试", displayLabel: "下场一试（膂力检定·七成把握）" }] };
    expect(matchRoadEventChoice(roll, "下场一试（膂力检定·七成把握）")).toBe("fight");
    expect(matchRoadEventChoice(roll, "下场一试")).toBe("fight");
  });
  it("括注剥落废除（Review 七轮）：玩家自写括注批注不吞——「交买路钱（非我所愿）」不成交", () => {
    const toll = { options: [{ key: "pay", label: "交买路钱" }] };
    expect(matchRoadEventChoice(toll, "交买路钱（非我所愿）")).toBeNull();
    const roll = { options: [{ key: "fight", label: "下场一试", displayLabel: "下场一试（膂力检定·七成把握）" }] };
    expect(matchRoadEventChoice(roll, "下场一试（七成把握）")).toBeNull();
    // 但照抄 displayLabel 原文仍直发
    expect(matchRoadEventChoice(roll, "下场一试（膂力检定·七成把握）")).toBe("fight");
  });
});
