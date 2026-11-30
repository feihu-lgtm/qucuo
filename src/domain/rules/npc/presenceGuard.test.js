import { describe, expect, it } from "vitest";
import { absentKnownPeople, salientAbsentPeople, stripAbsentPresence } from "./presenceGuard.js";
import { buildAbsentPeopleNote } from "../../../engine/prompt/roundNotes.js";

// 取自 2026-11-30 存档：李逍遥按游走册在锦官城·锦华戏楼，驻足锁到 613，玩家在雅江·熊猫谷（time 608）
const varTree = {
  角色: { 李逍遥: { 所在地: "锦官城", 好感度: 18 }, 严九斤: {} },
  世界: {
    游走册: {
      李逍遥: { at: "锦官城", inner: "锦华戏楼", since: 518 },
      唐三少: { at: "雅江", inner: "清风茶馆", since: 500 },
      苏宛: { at: "丹霞城", since: 300 },
    },
    驻足锁: { 李逍遥: 613 },
    上次同框回合: { 李逍遥: 602 },
    来信箱: [{ npcName: "严九斤", content: "连蜀中李逍遥那小子都在你手底下吃了瘪", read: false }],
    日总结: [{ text: "这日遇着那李逍遥，二人连番切磋。" }],
  },
};

const ARRIVAL = [
  "你自东城门转步向南，沿着湿漉漉的青石阶一路行去。",
  "穿过一片幽深竹坞，眼前豁然开朗，已是到了熊猫谷。",
  "李逍遥正抱臂斜倚在溪边的一块青石上，嘴里嚼着半截草茎，神情颇为闲散。",
];

describe("presenceGuard 在场核验", () => {
  it("只认游走册登记在别处的人：同据点的唐三少不算不在场", () => {
    const names = absentKnownPeople({ varTree, here: "雅江" }).map((p) => p.name);
    expect(names).toContain("李逍遥");
    expect(names).toContain("苏宛");
    expect(names).not.toContain("唐三少");
  });

  it("近来常被提起的才点名：李逍遥有来信、日总结、同框与驻足锁，苏宛一样都没有", () => {
    const salient = salientAbsentPeople({ varTree, here: "雅江", time: 608 });
    expect(salient).toEqual([{ name: "李逍遥", at: "锦官城·锦华戏楼" }]);
  });

  it("把不在此地的李逍遥写成在场的末段被剥掉，前两段照留", () => {
    const { lines, stripped } = stripAbsentPresence(ARRIVAL, { varTree, here: "雅江" });
    expect(lines).toEqual(ARRIVAL.slice(0, 2));
    expect(stripped).toHaveLength(1);
    expect(stripped[0]).toMatchObject({ name: "李逍遥", at: "锦官城·锦华戏楼" });
  });

  it("回想、转述与信里提到他不剥", () => {
    const lines = [
      "你想起李逍遥那日在锦官城抱拳认输的模样。",
      "严九斤信里说李逍遥那小子吃了瘪。",
      "听说李逍遥还留在锦华戏楼。",
    ];
    expect(stripAbsentPresence(lines, { varTree, here: "雅江" }).stripped).toEqual([]);
  });

  it("他人就在此地（游走册 at 等于此地）或在在场名单里时不剥", () => {
    expect(stripAbsentPresence(ARRIVAL, { varTree, here: "锦官城" }).stripped).toEqual([]);
    expect(stripAbsentPresence(ARRIVAL, { varTree, here: "雅江", presentNames: ["李逍遥"] }).stripped).toEqual([]);
  });

  it("整段正文都在写他时不剥，留给追踪记录人工看", () => {
    const only = ["李逍遥正抱臂斜倚在青石上。"];
    expect(stripAbsentPresence(only, { varTree, here: "雅江" }).lines).toEqual(only);
  });

  it("主叙事注记点名不在此地的熟人与其所在；没有这样的人就不注入", () => {
    const note = buildAbsentPeopleNote({ isTalk: false, lockedDestName: null, room: { name: "雅江", npcs: [] }, varTree, time: 608 });
    expect(note).toContain("【不在此地的熟人】李逍遥（眼下在锦官城·锦华戏楼）");
    expect(note).toContain("不得写成站在眼前");
    const none = buildAbsentPeopleNote({ isTalk: false, lockedDestName: "锦官城", room: { name: "雅江", npcs: [] }, varTree, time: 608 });
    expect(none).toBe("");
  });
});
