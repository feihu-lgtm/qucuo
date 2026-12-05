// 批语链行为测试（夜色精修 P1-3 工单）：三档数据/空数据不出条/cap 裁剪/
// varTree 真实差值来源/同事务回滚零残留。
import { describe, expect, test } from "vitest";
import { BRIEF_CLASSES, ROUND_NOTES_CAP, appendRoundNote, buildRoundNote } from "./roundNotes.js";

const baseBefore = {
  varTree: { 角色: { 张三: { 好感度: 10, 心账: 2 } } },
  exp: 5, pot: 2, char: { money: 100, hp: [80, 100] },
  companionState: {}, time: 10, inv: [],
};
const baseAfter = {
  ...baseBefore,
  varTree: { 角色: { 张三: { 好感度: 15, 心账: 2 } } },
  time: 11,
};

describe("buildRoundNote：略批只出真实差值", () => {
  test("好感变化出「好感」条，前→后数值照实", () => {
    const note = buildRoundNote({ before: baseBefore, after: baseAfter, src: {} });
    const row = note.brief.find((n) => n.cls === "好感");
    expect(row).toMatchObject({ label: "张三.好感度", from: 10, to: 15 });
  });

  test("无变化不出条（空数据路径返回 null）", () => {
    const same = { ...baseBefore };
    const note = buildRoundNote({ before: same, after: { ...same }, src: {} });
    // 时辰不动、账不动、无 verdict——连一条都没有
    expect(note?.brief?.length || 0).toBe(0);
  });

  test("完全无输入变化时返回 null", () => {
    const frozen = { varTree: {}, exp: 0, pot: 0, char: {}, companionState: {}, time: 3, inv: [] };
    const note = buildRoundNote({ before: frozen, after: { ...frozen }, src: {} });
    expect(note).toBeNull();
  });

  test("心账/威望按叶名归类", () => {
    const after = {
      ...baseBefore, time: 10,
      varTree: { 角色: { 张三: { 好感度: 10, 心账: 5 } }, 世界: {} },
    };
    const note = buildRoundNote({ before: { ...baseBefore, time: 10 }, after, src: {} });
    const row = note.brief.find((n) => n.cls === "心账");
    expect(row).toMatchObject({ from: 2, to: 5 });
  });

  test("队友入队/留守/随行出「队友」条", () => {
    const before = { ...baseBefore, companionState: {} };
    const after = { ...baseBefore, companionState: { pearl: { unlocked: true, stationed: false, label: "珍珠" } } };
    const note = buildRoundNote({ before, after, src: {} });
    expect(note.brief.some((n) => n.cls === "队友" && /珍珠 入队/.test(n.text))).toBe(true);
  });

  test("经验/潜能/银两出「数值」条且前→后真实", () => {
    const after = { ...baseBefore, time: 10, exp: 9, char: { ...baseBefore.char, money: 90 } };
    const note = buildRoundNote({ before: { ...baseBefore, time: 10 }, after, src: {} });
    const exp = note.brief.find((n) => n.label === "经验");
    const money = note.brief.find((n) => n.label === "银两");
    expect(exp).toMatchObject({ from: 5, to: 9 });
    expect(money).toMatchObject({ from: 100, to: 90 });
  });

  test("时辰推进出「起居」条；搭话回合免费不动时辰则无条", () => {
    const note = buildRoundNote({ before: baseBefore, after: baseAfter, src: {} });
    expect(note.brief.some((n) => n.cls === "起居")).toBe(true);
    const talk = buildRoundNote({ before: baseBefore, after: { ...baseAfter, time: 10 }, src: {}, isTalk: true });
    expect(talk.brief.every((n) => n.cls !== "起居")).toBe(true);
  });
});

describe("气血批语用真实 char 结构（hp 为 [当前,上限] 数组，presets/qucuo.js 形态）", () => {
  const realChar = { name: "少侠", hp: [80, 100], neigong: 5, waigong: 8, money: 150, special: { 体魄: 5 } };

  test("受伤：hp[0] 下降出「气血」条，前→后真实", () => {
    const before = { ...baseBefore, time: 10, char: { ...realChar } };
    const after = { ...baseBefore, time: 10, char: { ...realChar, hp: [55, 100] } };
    const note = buildRoundNote({ before, after, src: {} });
    const row = note.brief.find((n) => n.label === "气血");
    expect(row).toMatchObject({ cls: "数值", from: 80, to: 55 });
  });

  test("治疗：hp[0] 回升同样出条", () => {
    const before = { ...baseBefore, time: 10, char: { ...realChar, hp: [40, 100] } };
    const after = { ...baseBefore, time: 10, char: { ...realChar, hp: [80, 100] } };
    const note = buildRoundNote({ before, after, src: {} });
    expect(note.brief.find((n) => n.label === "气血")).toMatchObject({ from: 40, to: 80 });
  });

  test("详批体感取 hp[0]/hp[1] 不再恒 null", () => {
    const after = { ...baseBefore, time: 11, char: { ...realChar } };
    const note = buildRoundNote({ before: { ...baseBefore, char: { ...realChar } }, after, src: {} });
    expect(note.detail["体感"]).toMatchObject({ hp: 80, maxHp: 100 });
  });
});

describe("buildRoundNote：详批只装真实数据", () => {
  const src = {
    verdict: {
      causalTier: 2,
      facts: [{ id: "f1", kind: "xfer", target: "张三", amount: 5, witnesses: ["李四", "王五"] }],
      warrants: [{}],
      notes: [],
    },
    budget: { tierCap: 2, lootLeft: 3 },
    intake: { actions: [{ kind: "gift", target: "张三" }], proposals: [{}] },
    visibleNpcNames: ["张三"],
  };

  test("听意/定案/授信/体感/活人/知晓齐出且字段是数据不是句子", () => {
    const note = buildRoundNote({ before: baseBefore, after: baseAfter, src });
    expect(note.detail["听意"].actions[0]).toMatchObject({ kind: "gift", target: "张三" });
    expect(note.detail["定案"]).toMatchObject({ causalTier: 2, warrantsCount: 1 });
    expect(note.detail["授信"]).toMatchObject({ tierCap: 2 });
    expect(note.detail["体感"]).toMatchObject({ hp: 80, maxHp: 100, money: 100 });
    expect(note.detail["活人"][0]).toMatchObject({ name: "张三", favor: 15 });
    expect(note.detail["知晓"][0].witnesses).toEqual(["李四", "王五"]);
  });

  test("认不出的事实码不出条（不再落「事实 xfer」这类占位）", () => {
    const note = buildRoundNote({ before: baseBefore, after: baseAfter, src });
    expect(note.brief.some((n) => n.cls === "事实")).toBe(false);
  });

  test("事实码译成人话：物件易手 霜牙短刀 → 才旦", () => {
    const facts = [{ id: "F1", op: "TRANSFER_ITEM", itemName: "霜牙短刀", from: "player", to: "才旦" }, { id: "F2", op: "GRANT_ITEM", itemName: "骨哨", to: "player" }];
    const note = buildRoundNote({ before: baseBefore, after: baseAfter, src: { verdict: { facts } } });
    expect(note.brief.filter((n) => n.cls === "事实").map((n) => n.text)).toEqual(["物件易手 霜牙短刀 → 才旦", "得物 骨哨 → 你"]);
  });

  test("时辰条写真实时辰，不露内部计数", () => {
    const note = buildRoundNote({ before: { ...baseBefore, time: 170 }, after: { ...baseAfter, time: 171 }, src: {} });
    const row = note.brief.find((n) => n.cls === "起居");
    expect(row.text).toMatch(/^第8日·.+ → 第8日·.+$/);
    expect(row.text).not.toContain("170");
  });

  test("无 verdict/intake 时详批对应类缺席而非空壳", () => {
    const note = buildRoundNote({ before: baseBefore, after: baseAfter, src: {} });
    expect(note.detail["听意"]).toBeUndefined();
    expect(note.detail["定案"]).toBeUndefined();
    expect(note.detail["授信"]).toBeUndefined();
  });
});

describe("略批类名契约", () => {
  test("brief 行只出七类（好感/心账/数值/队友/事实/威望/起居）", () => {
    expect(BRIEF_CLASSES).toEqual(["好感", "心账", "数值", "队友", "事实", "威望", "起居"]);
    const src = { verdict: { facts: [{ id: "f", kind: "xfer", target: "张三", amount: 1 }] }, intake: { actions: [] } };
    const after = {
      ...baseBefore, time: 11, exp: 9,
      varTree: { 角色: { 张三: { 好感度: 15, 心账: 9 } } },
      companionState: { pearl: { unlocked: true, label: "珍珠" } },
    };
    const note = buildRoundNote({ before: baseBefore, after, src });
    for (const row of note.brief) expect(BRIEF_CLASSES).toContain(row.cls);
  });
});

describe("appendRoundNote：cap 裁剪与覆盖", () => {
  test("超过 ROUND_NOTES_CAP 裁掉最旧回合，存档不无界增长", () => {
    let notes = {};
    for (let t = 1; t <= ROUND_NOTES_CAP + 10; t++) {
      notes = appendRoundNote(notes, t, { brief: [{ cls: "数值", label: "经验", from: 0, to: 1 }], detail: {} });
    }
    expect(Object.keys(notes).length).toBe(ROUND_NOTES_CAP);
    expect(notes[1]).toBeUndefined();
    expect(notes[ROUND_NOTES_CAP + 10]).toBeDefined();
  });

  test("同 turn 合并不顶没（免费搭话与动作同时辰两条都留）", () => {
    let notes = {};
    notes = appendRoundNote(notes, 5, { brief: [{ cls: "数值", label: "经验", from: 0, to: 1 }], detail: {} });
    notes = appendRoundNote(notes, 5, { brief: [{ cls: "好感", label: "张三.好感度", from: 1, to: 2 }], detail: {} });
    expect(Object.keys(notes).length).toBe(1);
    expect(notes[5].brief.length).toBe(2);
    expect(notes[5].brief[0].cls).toBe("数值");
    expect(notes[5].brief[1].cls).toBe("好感");
  });

  test("同 turn 合并有上限（连打免费动作不无界膨胀）", async () => {
    const { ROUND_NOTE_ROWS_CAP } = await import("./roundNotes.js");
    let notes = {};
    for (let i = 0; i < ROUND_NOTE_ROWS_CAP + 5; i++) {
      notes = appendRoundNote(notes, 5, { brief: [{ cls: "好感", label: "张三.好感度", from: i, to: i + 1 }], detail: {} });
    }
    expect(notes[5].brief.length).toBe(ROUND_NOTE_ROWS_CAP);
  });

  test("同时辰两笔定案 facts 拼接不丢（Review 回归）", () => {
    let notes = {};
    notes = appendRoundNote(notes, 5, {
      brief: [], detail: { "定案": { causalTier: 1, facts: [{ id: "f1", kind: "xfer" }], warrantsCount: 1 } },
    });
    notes = appendRoundNote(notes, 5, {
      brief: [], detail: { "定案": { causalTier: 2, facts: [{ id: "f2", kind: "gift" }], warrantsCount: 1 } },
    });
    const v = notes[5].detail["定案"];
    expect(v.facts.map((f) => f.id)).toEqual(["f1", "f2"]);
    expect(v.warrantsCount).toBe(2);
    expect(v.causalTier).toBe(2);
  });

  test("null note 不写、非法 turn 不写", () => {
    expect(appendRoundNote({}, 3, null)).toEqual({});
    expect(appendRoundNote({}, NaN, { brief: [{}], detail: {} })).toEqual({});
  });
});
