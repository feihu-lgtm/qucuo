// COOK-7B 请厨差事行为回归：真实发布者/据点、三菜一酒、禁忌评分复用宴事掌勺、灶王 +20%、苏唐全包、红白喜事零结算。
import { describe, expect, it } from "vitest";
import { getResidentNpcByName, getResidentNpcs } from "../../domain/data/npc/residentNpcs.js";
import { RECIPES } from "../../domain/rules/economy/cooking.js";
import {
  ERRAND_PUBLISHERS, ZAOWANG_FLAG, errandBoard, errandPayout, isWineItem, judgeErrandMenu, publisherByKey, publisherNpc,
} from "../../domain/rules/kitchen/chefErrand.js";
import {
  probeErrandDeliver, settleErrandDeliver, settleErrandReport, settleErrandTake,
} from "./chefErrand.js";

const DAY = 14;
const tusiRoom = { name: "鱼定土司", npcs: [getResidentNpcByName("桑杰朵杰")] };
const lamaRoom = { name: "喇嘛庙", npcs: [getResidentNpcByName("喇嘛庙住持")] };
const base = (over = {}) => ({
  time: DAY * 24 + 10, room: tusiRoom, innerRoomName: null, flags: [], questProgress: {},
  char: { name: "主角", money: 100 }, inv: [{ name: "青稞酒" }], companionState: {},
  varTree: { 角色: {}, 世界: { 势力声誉: {} } }, ...over,
});
const apply = (state, out) => {
  const next = { ...state };
  for (const [k, v] of Object.entries(out.changes || {})) next[k] = typeof v === "function" ? v(state[k]) : v;
  return next;
};
const dish = (seq, district, inner, over = {}) => ({ seq, name: `菜${seq}`, district, inner, time: DAY * 24 + 9, score: 70, techniqueId: "炒", flavorId: null, materials: ["鱼定村野葱"], ...over });
const withDishes = (state, dishes) => ({ ...state, varTree: { ...state.varTree, 世界: { ...state.varTree.世界, 灶艺: { dishes, dishSeq: dishes.reduce((m, d) => Math.max(m, d.seq), 0) } } } });
const tusiId = `tusi_w${Math.floor(DAY / 7)}`;
const lamaId = `lama_w${Math.floor(DAY / 7)}`;

describe("发布者与名录", () => {
  it("每位发布者都是真实名册人物、站在真实据点（酒楼须同内室）", () => {
    expect(ERRAND_PUBLISHERS.length).toBeGreaterThanOrEqual(4);
    for (const p of ERRAND_PUBLISHERS) {
      const npc = publisherNpc(p);
      expect(npc?.name).toBe(p.npcName);
      expect(getResidentNpcs(p.district).some((n) => n.name === p.npcName)).toBe(true);
      if (p.inner) expect(npc.innerRoom).toBe(p.inner);
      expect(p.faction).toBeTruthy();
    }
    expect(publisherByKey("lama").strict).toBe(true);
  });
  it("一酒只认名录 tags 酒/酒饮/药酒，酒曲、醪糟与无 tag 物不算", () => {
    expect(isWineItem({ name: "青稞酒" })).toBe(true);
    expect(isWineItem({ name: "玫瑰花酿" })).toBe(true);
    expect(isWineItem({ name: "虎骨酒" })).toBe(true);
    expect(isWineItem({ name: "酒曲", tags: ["酒"] })).toBe(false);
    expect(isWineItem({ name: "醪糟" })).toBe(false);
    expect(isWineItem({ name: "无名烧酒" })).toBe(false);
  });
});

describe("评分复用宴事掌勺", () => {
  it("喇嘛庙严格禁荤：荤菜判犯忌，同菜素做不犯", () => {
    const diners = [getResidentNpcByName("喇嘛庙住持")];
    const meat = judgeErrandMenu([dish(1, "喇嘛庙", null, { materials: ["牦牛腱子肉"] })], diners, { strict: true });
    const veg = judgeErrandMenu([dish(1, "喇嘛庙", null)], diners, { strict: true });
    expect(meat.offendedNames).toEqual(["喇嘛庙住持"]);
    expect(veg.offendedNames).toEqual([]);
  });
  it("同桌异口味：同一道麻辣菜，嗜辣者与清淡者得分不同", () => {
    const d = [dish(1, "x", null, { flavorId: "mala", materials: ["鱼定村野葱", "汉源花椒"] })];
    const round = judgeErrandMenu(d, [{ name: "甲", likes: "麻辣" }, { name: "乙", likes: "清淡，忌辣" }]);
    const [a, b] = round.perDiner;
    expect(a.avg).toBeGreaterThan(b.avg);
    expect(b.offended).toBe(true);
  });
  it("西蜀灶王：请厨声望 ×1.2，酬银不变；犯忌不吃加成", () => {
    const p = publisherByKey("tusi");
    for (const avg of [65, 85]) {
      const plain = errandPayout(p, { roundAvg: avg, offendedNames: [] });
      const king = errandPayout(p, { roundAvg: avg, offendedNames: [] }, { zaowang: true });
      expect(king.rep).toBe(plain.rep * 1.2);
      expect(king.pay).toBe(plain.pay);
    }
    expect(errandPayout(p, { roundAvg: 90, offendedNames: ["甲"] }, { zaowang: true })).toMatchObject({ pay: 0, rep: -5 });
  });
});

describe("三步真实闭环", () => {
  it("接单须本人在发布者跟前；不在场零状态", () => {
    const away = base({ room: { name: "鱼定土司", npcs: [] } });
    expect(settleErrandTake(away, tusiId).changes).toEqual({});
    const out = settleErrandTake(base(), tusiId);
    const st = apply(base(), out);
    expect(st.varTree.世界.请厨差事.active).toMatchObject({ id: tusiId, key: "tusi", mark: 0, delivered: null });
    expect(errandBoard(st).some((e) => e.id === tusiId)).toBe(false);
  });

  it("交菜：须在差事据点、接单后亲手三道、一壶酒；缺一不可且零状态", () => {
    const pre = withDishes(base(), [dish(1, "鱼定土司", null)]);
    const taken = apply(pre, settleErrandTake(pre, tusiId));
    const three = withDishes(taken, [dish(1, "鱼定土司", null), dish(2, "鱼定土司", null), dish(3, "鱼定村", null), dish(4, "鱼定土司", null)]);
    three.varTree.世界.请厨差事 = taken.varTree.世界.请厨差事;
    expect(probeErrandDeliver(three).refuse).toMatch(/还差1道/); // 接单前的菜、别处的菜不算
    const full = withDishes(three, [...three.varTree.世界.灶艺.dishes, dish(5, "鱼定土司", null)]);
    full.varTree.世界.请厨差事 = taken.varTree.世界.请厨差事;
    const noWine = { ...full, inv: [{ name: "酒曲" }, { name: "醪糟" }] };
    expect(settleErrandDeliver(noWine).changes).toEqual({});
    expect(settleErrandDeliver({ ...full, room: { name: "鱼定村", npcs: [] } }).changes).toEqual({});
    const out = settleErrandDeliver(full);
    const st = apply(full, out);
    expect(st.inv).toEqual([]);
    expect(st.varTree.世界.请厨差事.active.delivered).toMatchObject({ dishes: ["菜2", "菜4", "菜5"], wine: "青稞酒", delegate: false });
    expect(st.char.money).toBe(100);
    expect(st.varTree.世界.势力声誉).toEqual({});
  });

  const deliveredTusi = (flags = []) => {
    const pre = base({ flags });
    const taken = apply(pre, settleErrandTake(pre, tusiId));
    const cooked = withDishes(taken, [1, 2, 3].map((i) => dish(i, "鱼定土司", null)));
    cooked.varTree.世界.请厨差事 = taken.varTree.世界.请厨差事;
    return apply(cooked, settleErrandDeliver(cooked));
  };

  it("复命须回发布者跟前；结算银两 + 当地势力声誉（applyFactionRipple），不碰其它世界账", () => {
    const st = deliveredTusi();
    expect(settleErrandReport({ ...st, room: { name: "鱼定土司", npcs: [] } }).changes).toEqual({});
    const out = settleErrandReport(st);
    const after = apply(st, out);
    const rec = after.varTree.世界.请厨差事.done[tusiId];
    expect(rec.pay).toBeGreaterThan(0);
    expect(after.char.money).toBe(100 + rec.pay);
    expect(after.varTree.世界.势力声誉.鱼定土司府).toBe(rec.rep);
    expect(after.varTree.世界.请厨差事.active).toBeNull();
    const keys = Object.keys(after.varTree.世界).filter((k) => !["请厨差事", "势力声誉", "威望", "灶艺"].includes(k));
    expect(keys).toEqual([]);
    expect(settleErrandReport(after).changes).toEqual({}); // 不重复结算
  });

  it("大阵仗喂数：余味在座+三线齐+一酒→授簪落账；缺线/不在座不判；只升不降", () => {
    const yuwei = { name: "余味" };
    const grandDish = (seq, name, score, over = {}) => dish(seq, "鱼定土司", null, { name, score, ...over });
    const mkFull = (dishes, roomNpcs) => {
      const pre = base({ room: { name: "鱼定土司", npcs: [getResidentNpcByName("桑杰朵杰"), ...roomNpcs] } });
      const taken = apply(pre, settleErrandTake(pre, tusiId));
      const cooked = withDishes({ ...taken, room: { name: "鱼定土司", npcs: [getResidentNpcByName("桑杰朵杰"), ...roomNpcs] } }, dishes);
      cooked.varTree.世界.请厨差事 = taken.varTree.请厨差事 || taken.varTree.世界.请厨差事;
      return cooked;
    };
    // 三菜名分三线：主菜（烤全羊）/汤（松茸汤）/小吃（酥饼）+青稞酒（白 50）——(90×3+50)/4=80→tier1
    const lines = [grandDish(1, "烤全羊", 90), grandDish(2, "松茸汤", 90), grandDish(3, "酥饼", 90)];
    const full = mkFull(lines, [yuwei]);
    const out = settleErrandDeliver(full);
    const st = apply(full, out);
    const stars = st.varTree.世界.灶艺?.余味星;
    expect(stars?.tier).toBe(1); // 真实三菜一酒授簪
    expect(stars.pinned.length).toBe(1);
    expect(out.logs.some((l) => l.text.includes("大阵仗定星"))).toBe(true);
    // 余味不在座：同席不判
    const noYu = apply(mkFull(lines, []), settleErrandDeliver(mkFull(lines, [])));
    expect(noYu.varTree.世界.灶艺?.余味星).toBeUndefined();
    // 缺线（三道全主菜）：四线不齐不判
    const noLine = [grandDish(1, "烤全羊", 95), grandDish(2, "红烧肉", 95), grandDish(3, "爆炒鸡", 95)];
    const fullNL = mkFull(noLine, [yuwei]);
    const stNL = apply(fullNL, settleErrandDeliver(fullNL));
    expect(stNL.varTree.世界.灶艺?.余味星).toBeUndefined();
    // 只升不降：先 tier2（全 90 配绿酒 62→(270+62)/4=83 tier1…改用更高分）后再低分席不降级
    const high = [grandDish(1, "烤全羊", 96), grandDish(2, "松茸汤", 96), grandDish(3, "酥饼", 96)];
    const hiFull = mkFull(high, [yuwei]);
    hiFull.inv = [{ name: "青稞酒", quality: "紫" }]; // 紫 82 → (288+82)/4=92.5→tier2
    const hiSt = apply(hiFull, settleErrandDeliver(hiFull));
    expect(hiSt.varTree.世界.灶艺?.余味星?.tier).toBe(2);
    // 第二席低分（已在账上 tier2）：合并 changes 后 tier 不降
    const lowFull = mkFull(lines, [yuwei]);
    lowFull.varTree.世界.灶艺 = { ...(lowFull.varTree.世界.灶艺 || {}), 余味星: hiSt.varTree.世界.灶艺.余味星 };
    const loSt = apply(lowFull, settleErrandDeliver(lowFull));
    expect(loSt.varTree.世界.灶艺?.余味星?.tier).toBe(2); // 只升不降
  });

  it("西蜀灶王旗在身：同一席复命声誉 ×1.2", () => {
    const plain = apply(deliveredTusi(), settleErrandReport(deliveredTusi())).varTree.世界.请厨差事.done[tusiId];
    const kingSt = deliveredTusi([ZAOWANG_FLAG]);
    const king = apply(kingSt, settleErrandReport(kingSt)).varTree.世界.请厨差事.done[tusiId];
    expect(king.rep).toBe(plain.rep * 1.2);
    expect(king.pay).toBe(plain.pay);
  });

  it("喇嘛庙：荤菜上席犯忌，复命零酬银、声誉 -5；不要酒也不扣酒", () => {
    const pre = base({ room: lamaRoom });
    const taken = apply(pre, settleErrandTake(pre, lamaId));
    const cooked = withDishes(taken, [1, 2, 3].map((i) => dish(i, "喇嘛庙", null, i === 2 ? { materials: ["牦牛腱子肉"] } : {})));
    cooked.varTree.世界.请厨差事 = taken.varTree.世界.请厨差事;
    const st = apply(cooked, settleErrandDeliver(cooked));
    expect(st.inv).toEqual([{ name: "青稞酒" }]);
    expect(st.varTree.世界.请厨差事.active.delivered.offendedNames).toContain("喇嘛庙住持");
    const after = apply(st, settleErrandReport(st));
    expect(after.char.money).toBe(100);
    expect(after.varTree.世界.势力声誉.喇嘛庙).toBe(-5);
  });

  it("苏唐全包（好感≥40、可用）只代做菜交菜：扣料扣酒；接单与复命仍须本人在发布者跟前", () => {
    const mats = RECIPES.slice(0, 3).flatMap((r) => r.materials).map((name) => ({ name }));
    const su = { suTang: { unlocked: true, data: {}, stationed: false } };
    const pre = base({ companionState: su, inv: [{ name: "青稞酒" }, ...mats], varTree: { 角色: { 苏唐: { 好感度: 45 } }, 世界: { 势力声誉: {} } } });
    expect(settleErrandDeliver(pre, { delegate: true }).changes).toEqual({}); // 没接单代不了
    const taken = apply(pre, settleErrandTake(pre, tusiId));
    const low = { ...taken, varTree: { ...taken.varTree, 角色: { 苏唐: { 好感度: 30 } } } };
    expect(settleErrandDeliver(low, { delegate: true }).changes).toEqual({});
    const out = settleErrandDeliver(taken, { delegate: true });
    const st = apply(taken, out);
    expect(st.inv).toEqual([]);
    expect(st.time).toBe(taken.time + 4);
    expect(st.varTree.世界.请厨差事.active.delivered).toMatchObject({ delegate: true, dishes: RECIPES.slice(0, 3).map((r) => r.name) });
    expect(settleErrandReport({ ...st, room: { name: "鱼定土司", npcs: [] } }).changes).toEqual({});
    expect(apply(st, settleErrandReport(st)).char.money).toBeGreaterThan(100);
  });

  it("红白喜事条目只作指引：接不了、零银两零声誉写入", () => {
    const pre = base({ varTree: { 角色: {}, 世界: { 势力声誉: {}, 盛事: { wedding_x: { status: "running", cast: { district: "鱼定村", protagonist: "老孙" } } } } } });
    const pointer = errandBoard(pre).find((e) => e.pointer);
    expect(pointer).toMatchObject({ kind: "红白喜事", eventId: "wedding_x" });
    expect(pointer.pay).toBeUndefined();
    expect(settleErrandTake(pre, pointer.id).changes).toEqual({});
    expect(settleErrandReport(pre).changes).toEqual({});
    expect(settleErrandDeliver(pre).changes).toEqual({});
  });
});
