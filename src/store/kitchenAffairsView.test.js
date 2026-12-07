// COOK-7/8 灶事簿视图与动作：数值与判门全取后端同一函数；只读视图不写状态。
import { describe, expect, it } from "vitest";
import { cellarView, errandView, findRecipe, pouchFreshView, yuweiView } from "./kitchenAffairsView.js";
import { cellarResult, compostAllResult, compostResult, darkCookPayload } from "./kitchenAffairsActions.js";
import { settleCellarDown } from "../domain/rules/kitchen/cellarBrewing.js";
import { cookMeal } from "../features/buildings/venue.js";
import { dayOfTime } from "../domain/rules/economy/pouch.js";

const T = 24 * 5 + 10;
const DAY = dayOfTime(T);
const at = (patch = {}) => ({
  time: T, room: { name: "鱼定村" }, innerRoomName: "灶房", char: { special: {}, money: 50, hp: [90, 100] },
  inv: [], varTree: {}, companionState: {}, flags: [], skills: [], questProgress: {}, ...patch,
});

describe("溪边酒窖", () => {
  it("十八配方、选基底与曲的预演、背包料齐才亮；不在灶房写明原因", () => {
    const s = at({ inv: [{ name: "鱼定村青稞" }, { name: "甜酒曲" }] });
    const v = cellarView(s, { base: "鱼定村青稞", qu: "甜酒曲", distilled: false });
    expect(v.recipes).toHaveLength(18);
    expect(v.recipes.filter((r) => r.ready).map((r) => r.result)).toEqual(["溪边青稞米酒"]);
    expect(v.preview).toMatchObject({ result: "溪边青稞米酒", ripenDays: 2, instant: false, haveBase: 1, haveQu: 1, block: null });
    expect(cellarView({ ...s, innerRoomName: "卧房" }, { base: "鱼定村青稞", qu: "甜酒曲" }).preview.block).toContain("溪边小屋灶房");
  });
  it("内功≥50 米酒立等可取；蒸馏系没有蒸馏器拒绝", () => {
    const s = at({ inv: [{ name: "鱼定村青稞" }, { name: "甜酒曲" }, { name: "大曲" }], varTree: { 世界: { 灶艺: { arts: { 内功: 60 } } } } });
    expect(cellarView(s, { base: "鱼定村青稞", qu: "甜酒曲" }).preview).toMatchObject({ instant: true, ripenDays: 0 });
    expect(cellarView(s, { base: "鱼定村青稞", qu: "大曲", distilled: true }).preview.block).toBe("这路烧酒非锦官城蒸馏器不可");
    expect(findRecipe("麦芽", "甜酒曲", true)).toBeNull();
  });
  it("坛子熟成进度、到期可起、逾期降质与酸败；苏唐看坛提示", () => {
    const tanks = [
      { id: "a", recipeId: "brew_qk_mai", downDay: DAY - 2, dueDay: DAY + 2, state: "brewing" },
      { id: "b", recipeId: "brew_qk_tian", downDay: DAY - 2, dueDay: DAY, state: "mature" },
      { id: "c", recipeId: "brew_dm_tian", downDay: DAY - 4, dueDay: DAY - 1, state: "mature" },
      { id: "d", recipeId: "brew_my_tian", downDay: DAY - 6, dueDay: DAY - 3, state: "spoiled" },
    ];
    const v = cellarView(at({ varTree: { 世界: { 酒窖: { tanks } } }, companionState: { suTang: { unlocked: true, brewing: 7 } } }));
    expect(v.tanks.map((t) => [t.id, t.status, t.progress])).toEqual([["a", "brewing", 0.5], ["b", "ready", 1], ["c", "degraded", 1], ["d", "spoiled", 1]]);
    expect(v.tanks[0].block).toContain("还不到日子");
    expect(v.tanks[1].block).toBeNull();
    expect(v.suTang).toEqual({ unlocked: true, tends: true, brewing: 7 });
  });
  it("下坛/起坛结果与后端结算同一份", () => {
    const s = at({ inv: [{ name: "鱼定村青稞" }, { name: "甜酒曲" }] });
    expect(JSON.stringify(cellarResult(s, "down", { recipeId: "brew_qk_tian" }).logs)).toBe(JSON.stringify(settleCellarDown(s, { recipeId: "brew_qk_tian" }).logs));
    expect(cellarResult(s, "bogus", {})).toBeNull();
  });
});

describe("食材袋新鲜度与馊料双出口", () => {
  const inv = [{ name: "牦牛腱子肉", bornDay: DAY - 30 }, { name: "熊猫笋", bornDay: DAY }, { name: "甜酒曲" }];
  it("单件新鲜度三档语义（发馊在前）；沤肥须回溪边小屋、炼黑暗料理须在灶边", () => {
    const v = pouchFreshView(at({ inv }));
    expect(v.items.map((i) => [i.name, i.label, i.tone])).toEqual([["牦牛腱子肉", "发馊", "spoiled"], ["熊猫笋", "新鲜", "fresh"], ["甜酒曲", "久放不坏", "keep"]]);
    expect(v.counts).toEqual({ fresh: 1, near: 0, spoiled: 1 });
    expect([v.compost.block, v.dark.block]).toEqual([null, null]);
    const away = pouchFreshView(at({ inv, room: { name: "雅江" }, innerRoomName: null }));
    expect(away.compost.block).toBe("沤肥得回溪边小屋的菜畦");
    expect(away.dark.block).toContain("站在灶边");
  });
  it("一键沤肥：馊料全出包、堆肥账逐件 +1；没馊的不动", () => {
    const s = at({ inv: [...inv, { name: "熊山松茸", bornDay: DAY - 40 }] });
    const r = compostAllResult(s);
    expect(r.changes.inv(s.inv).map((i) => i.name)).toEqual(["熊猫笋", "甜酒曲"]);
    expect(r.changes.varTree({}).世界.堆肥.batches).toBe(2);
    expect(compostResult(s, 1).changes).toEqual({});
  });
  it("馊料下锅：入参交 cookMeal，成品是打包入包的黑暗料理", () => {
    const s = at({ inv });
    const payload = darkCookPayload(s, 0);
    expect(payload).toMatchObject({ materials: ["牦牛腱子肉"], techniqueId: "炖", cookwareId: "jiutieguo" });
    const out = cookMeal(s, payload);
    const after = typeof out.changes.inv === "function" ? out.changes.inv(s.inv) : out.changes.inv;
    expect(after.find((i) => i.darkDish)).toMatchObject({ category: "food" });
    expect(darkCookPayload(s, 1)).toBeNull();
  });
});

describe("余味定星", () => {
  it("星账读 余味星；今日四线齐才给预估档", () => {
    const dishes = [
      { seq: 1, name: "红烧牦牛", score: 92, time: T, techniqueId: "烧" },
      { seq: 2, name: "松茸鸡汤", score: 90, time: T, techniqueId: "炖" },
      { seq: 3, name: "玫瑰酥", score: 88, time: T, techniqueId: "烤" },
    ];
    const v = yuweiView(at({ inv: [{ name: "陈年青稞酒", quality: "紫", tags: ["酒"] }], varTree: { 世界: { 灶艺: { dishes, 余味星: { tier: 1, pinned: [{ day: 3, tier: 1, avg: 78 }] } } } } }));
    expect(v.tier).toBe(1);
    expect(v.lines.map((l) => [l.key, l.score])).toEqual([["主菜", 92], ["汤", 90], ["小吃", 88], ["酒水", 82]]);
    expect(v.verdict).toMatchObject({ tier: 2 });
    expect(yuweiView(at()).verdict).toBeNull();
  });
});

describe("请厨差事与围炉夜话", () => {
  it("差事板带当面接单原因；没在打烊灶房围不了炉", () => {
    const v = errandView(at());
    expect(v.board.length).toBeGreaterThan(0);
    expect(v.board.find((e) => e.key === "tusi").block).toBe("得当面在桑杰朵杰跟前接这单。");
    expect(v.current).toBeNull();
    expect(v.fireside.block).toBe("今天还没营业收功，围炉要等打烊之后。");
  });
  it("接单后：筹备三道 → 交付 → 复命，步骤与判门原因来自后端", () => {
    const week = Math.floor(DAY / 7);
    const active = { id: `tusi_w${week}`, key: "tusi", mark: 0, week };
    const v = errandView(at({ varTree: { 世界: { 请厨差事: { active } } } }));
    expect(v.current).toMatchObject({ kind: "土司府", npcName: "桑杰朵杰", step: "prepare", made: [], need: 3 });
    expect(v.current.deliverSelf).toContain("得到");
    const delivered = errandView(at({ varTree: { 世界: { 请厨差事: { active: { ...active, delivered: { avg: 70, offendedNames: [] } } } } } }));
    expect(delivered.current.step).toBe("report");
    expect(delivered.current.report).toBe("得回桑杰朵杰跟前复命。");
    const expired = errandView(at({ varTree: { 世界: { 请厨差事: { active: { ...active, week: week - 1 } } } } }));
    expect(expired.current).toBeNull();
  });
});
