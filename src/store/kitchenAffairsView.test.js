// COOK-7/8 灶事簿视图与动作：数值与判门全取后端同一函数；只读视图不写状态。
import { describe, expect, it } from "vitest";
import { cellarView, errandView, findRecipe, pouchFreshView, yuweiView } from "./kitchenAffairsView.js";
import { cellarResult, compostAllResult, compostResult, darkCookPayload, itemRefOf, resolveItemRef } from "./kitchenAffairsActions.js";
import { cellarOf, settleCellarDown, settleCellarUp } from "../domain/rules/kitchen/cellarBrewing.js";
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
    expect(v.recipes).toHaveLength(20);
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
    expect(compostResult(s, itemRefOf(s.inv, 1, DAY)).changes).toEqual({});
  });
  it("馊料下锅：入参交 cookMeal，成品是打包入包的黑暗料理", () => {
    const s = at({ inv });
    const payload = darkCookPayload(s, itemRefOf(s.inv, 0, DAY));
    expect(payload).toMatchObject({ materials: ["牦牛腱子肉"], invIndices: [0], techniqueId: "炖", cookwareId: "jiutieguo" });
    const out = cookMeal(s, payload);
    const after = typeof out.changes.inv === "function" ? out.changes.inv(s.inv) : out.changes.inv;
    expect(after.find((i) => i.darkDish)).toMatchObject({ category: "food" });
    expect(darkCookPayload(s, itemRefOf(s.inv, 1, DAY))).toBeNull();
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

// ── PR #915 Devin Review 回归 ──────────────────────────────────────────────
const applyResultTo = (state, result) => {
  const next = { ...state };
  for (const [k, v] of Object.entries(result.changes || {})) next[k] = typeof v === "function" ? v(state[k]) : v;
  return next;
};

describe("缺陷 1：同日起坛再封坛不撞号、起坛只移一坛", () => {
  it("同日封两坛 → 起首坛 → 再封第三坛 → 逐坛起酒，每次只少一坛、每次得一壶", () => {
    const mats = (n) => Array.from({ length: n }, () => [{ name: "鱼定村青稞" }, { name: "甜酒曲" }]).flat();
    let s = at({ inv: mats(3), varTree: { 世界: { 灶艺: { arts: { 内功: 60 } } } } }); // 米酒立等可取
    s = applyResultTo(s, settleCellarDown(s, { recipeId: "brew_qk_tian" }));
    s = applyResultTo(s, settleCellarDown(s, { recipeId: "brew_qk_tian" }));
    const [first, second] = cellarOf(s.varTree).tanks.map((t) => t.id);
    s = applyResultTo(s, settleCellarUp(s, { tankId: first }));
    expect(cellarOf(s.varTree).tanks.map((t) => t.id)).toEqual([second]);
    s = applyResultTo(s, settleCellarDown(s, { recipeId: "brew_qk_tian" }));
    const ids = cellarOf(s.varTree).tanks.map((t) => t.id);
    expect(new Set(ids).size).toBe(2);
    const wineBefore = s.inv.filter((i) => i.name === "溪边青稞米酒").length;
    for (const id of ids) {
      const before = cellarOf(s.varTree).tanks.length;
      s = applyResultTo(s, settleCellarUp(s, { tankId: id }));
      expect(cellarOf(s.varTree).tanks.length).toBe(before - 1);
    }
    expect(s.inv.filter((i) => i.name === "溪边青稞米酒").length).toBe(wineBefore + 2);
  });
});

describe("缺陷 2：黑暗料理精准取那件馊料，不误耗同名新鲜料；日志不再误报回血", () => {
  it("新鲜同名料在前、馊料在后：下锅的是馊料，新鲜那件留在包里，成品是黑暗料理", () => {
    const s = at({ inv: [{ name: "牦牛腱子肉", bornDay: DAY }, { name: "牦牛腱子肉", bornDay: DAY - 30 }] });
    const payload = darkCookPayload(s, itemRefOf(s.inv, 1, DAY));
    expect(payload.invIndices).toEqual([1]);
    const out = cookMeal(s, payload);
    const after = typeof out.changes.inv === "function" ? out.changes.inv(s.inv) : out.changes.inv;
    expect(after.filter((i) => i.name === "牦牛腱子肉")).toEqual([{ name: "牦牛腱子肉", bornDay: DAY }]);
    expect(after.some((i) => i.darkDish)).toBe(true);
    expect(out.changes.char).toBeUndefined();
    const line = out.logs.map((l) => l.text).join("\n");
    expect(line).not.toContain("气血回复");
    expect(line).toContain("盛出打包入包（不回血）");
  });
  it("不传精准选件时照旧按名取第一件（既有调用方不变）", () => {
    const s = at({ inv: [{ name: "牦牛腱子肉", bornDay: DAY }, { name: "牦牛腱子肉", bornDay: DAY - 30 }] });
    const out = cookMeal(s, { materials: ["牦牛腱子肉"], techniqueId: "炖", dish: { name: "炖牛肉" } });
    const after = typeof out.changes.inv === "function" ? out.changes.inv(s.inv) : out.changes.inv;
    expect(after.filter((i) => i.name === "牦牛腱子肉")).toEqual([{ name: "牦牛腱子肉", bornDay: DAY - 30 }]);
  });
});

describe("缺陷 3：命令排队时按件身份解析，不按裸下标错删", () => {
  const spoiledA = { name: "牦牛腱子肉", bornDay: DAY - 30 };
  const spoiledB = { name: "熊山松茸", bornDay: DAY - 40 };
  const fresh = { name: "熊猫笋", bornDay: DAY };
  it("沤肥连点两件：第二条执行时 B 已左移，仍只埋 B，新鲜笋不动", () => {
    let s = at({ inv: [spoiledA, fresh, spoiledB] });
    const refA = itemRefOf(s.inv, 0, DAY);
    const refB = itemRefOf(s.inv, 2, DAY);
    s = applyResultTo(s, compostResult(s, refA));
    expect(resolveItemRef(s.inv, refB, DAY)).toBe(1);
    s = applyResultTo(s, compostResult(s, refB));
    expect(s.inv).toEqual([fresh]);
  });
  it("炼黑暗料理连点两件：第二条按身份找到挪了位的 B，下锅的是 B 不是笋", () => {
    let s = at({ inv: [spoiledA, fresh, spoiledB] });
    const refA = itemRefOf(s.inv, 0, DAY);
    const refB = itemRefOf(s.inv, 2, DAY);
    s = applyResultTo(s, cookMeal(s, darkCookPayload(s, refA)));
    const payloadB = darkCookPayload(s, refB);
    expect(payloadB.materials).toEqual(["熊山松茸"]);
    s = applyResultTo(s, cookMeal(s, payloadB));
    expect(s.inv.filter((i) => !i.darkDish)).toEqual([fresh]);
  });
  it("那件已不在（被别处用掉、原槽换成别的料）：拒绝执行，不删顶到原下标的料", () => {
    const s0 = at({ inv: [spoiledA, fresh] });
    const refA = itemRefOf(s0.inv, 0, DAY);
    const s1 = { ...s0, inv: [fresh, { name: "牦牛腱子肉", bornDay: DAY }] };
    expect(resolveItemRef(s1.inv, refA, DAY)).toBe(-1);
    expect(compostResult(s1, refA).changes).toEqual({});
    expect(darkCookPayload(s1, refA)).toBeNull();
  });
  it("同签名孪生件：带对象引用只认原件本身；纯序列化身份（无对象引用）遇多件同签名即拒绝", () => {
    const ref = itemRefOf([fresh, spoiledA], 1, DAY);
    const twin = { ...spoiledA };
    expect(resolveItemRef([twin, fresh, spoiledA], ref, DAY)).toBe(2);
    expect(resolveItemRef([twin, fresh], ref, DAY)).toBe(-1);
    const serialized = { index: ref.index, sig: ref.sig };
    expect(resolveItemRef([spoiledA, fresh, twin], serialized, DAY)).toBe(-1);
    expect(resolveItemRef([fresh, twin], serialized, DAY)).toBe(1);
  });
  it("对象还在但已变质（签名对不上）：拒绝", () => {
    const item = { name: "熊猫笋", bornDay: DAY };
    const ref = itemRefOf([item], 0, DAY);
    expect(resolveItemRef([item], ref, DAY + 30)).toBe(-1);
  });
});

describe("缺陷 4：发布者不可用时，已交菜旧单作废、重新展示差事板", () => {
  it("已交菜未复命，发布者被记入生死簿：手上差事清空，差事板回来", () => {
    const week = Math.floor(DAY / 7);
    const active = { id: `tusi_w${week}`, key: "tusi", mark: 0, week, delivered: { avg: 70, offendedNames: [] } };
    const alive = errandView(at({ varTree: { 世界: { 请厨差事: { active } } } }));
    expect(alive.current.step).toBe("report");
    const dead = errandView(at({ varTree: { 世界: { 请厨差事: { active }, 生死: { 桑杰朵杰: { status: "dead" } } } } }));
    expect(dead.current).toBeNull();
    expect(dead.board.length).toBeGreaterThan(0);
    expect(dead.board.some((e) => e.key === "tusi")).toBe(false);
  });
});
