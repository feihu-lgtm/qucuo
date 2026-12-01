import { describe, expect, it } from "vitest";
import { QUCUO_QUESTS } from "../../domain/data/quests/qucuoQuests.js";
import { getResidentNpcs } from "../../domain/data/npc/residentNpcs.js";
import { parseLocalCommand } from "../../engine/localCommands.js";
import { pendingGroundItems } from "../../domain/rules/quests/collect.js";
import { getCurrentStage } from "../../domain/rules/quests/questEngine.js";

const find = (id) => QUCUO_QUESTS.find((entry) => entry.id === id);
const apply = (state, result) => ({ ...state, ...Object.fromEntries(Object.entries(result.changes || {}).map(
  ([key, value]) => [key, typeof value === "function" ? value(state[key]) : value],
)) });
const base = (reps = {}, extra = {}) => ({
  char: { money: 500, special: { 悟性: 5, 根骨: 5 } },
  inv: [], skills: [], flags: [], time: 1, questProgress: {},
  varTree: { 世界: { 势力声誉: reps, 威望: 0 } },
  ...extra,
});
const at = (state, inner, district, npcs = []) => ({ ...state, room: { name: district, npcs }, innerRoomName: inner });
const advance = (state, id, choice = "") => apply(state, parseLocalCommand(`推进任务 ${id} ${choice}`.trim(), state, { surface: "cli" }).result);
const withItem = (state, name) => ({ ...state, inv: [...(state.inv || []), { name, category: "misc", quality: "白" }] });
const npcAt = (district, name) => {
  const npc = getResidentNpcs(district).find((entry) => entry.name === name);
  return npc ? { ...npc, id: `pool_${npc.id}` } : { name, id: `pool_x_${name}` };
};
const done = (...ids) => Object.fromEntries(ids.map((id) => [id, { status: "completed" }]));

describe("门派任务标题去内部编号", () => {
  it("百花/峨眉/丐帮/青城/唐门任务标题不含编号前缀", () => {
    const ids = [
      "baihuamen_1_huajiufengbo", "baihuamen_2_guyinganxiang", "baihuamen_side_1_tuimozhang", "baihuamen_3_shixinyudu",
      "baihuamen_4_wuxianjiuan", "baihuamen_5_hualuotusi", "baihuamen_side_2_shishuzudecha", "baihuamen_side_3_duanyucaique",
      "emei_1_xichengshiyao", "qingcheng_1_taogongdao", "qingcheng_2_maoming",
      "gaibang_1_yiwanxizhou", "gaibang_2_taomindejiaoyin", "gaibang_3_zhangmuhedui",
      "tangmen_1_anxianglaike", "tangmen_2_tuimoqingjiang", "tangmen_3_zhulintingfeng",
    ];
    for (const id of ids) {
      const quest = find(id);
      expect(quest, id).toBeTruthy();
      expect(quest.title, `${id}: ${quest.title}`).not.toMatch(/^(官|花|峨|丐|唐|青|雪|黑|仙|土司|锦)[123456789支\d]*[·．]/);
    }
  });
});

describe("跑腿闸：空手/收件人缺席不推进，办成复命才结案", () => {
  it("青城 qc1：药材没到手不能复命，带回松鹤道长跟前才结案", () => {
    const id = "qingcheng_1_taogongdao";
    const q = find(id);
    const report = q.stages[q.stages.length - 1];
    expect(report.deliver?.item).toBe("被扣的青城药材");
    expect(report.deliver?.to).toBe("松鹤道长");
    expect(report.collect?.item).toBe("被扣的青城药材");
    let s = base({ 青城派: 0 });
    const songhe = npcAt("雅江", "松鹤道长");
    // 直接铺旗到末段前置（模拟已办完前段），questProgress 置 active 且游标对准末段
    for (const stage of q.stages.slice(0, -1)) {
      s = apply(s, { flags: [...s.flags, ...(Array.isArray(stage.completionFlag) ? stage.completionFlag : [stage.completionFlag])] });
    }
    s = { ...s, questProgress: { [id]: { status: "active", currentStageIndex: q.stages.length - 1 } } };
    // 空手在剑坪点复命：不推进
    let dry = advance(at(s, "剑坪", "雅江", [songhe]), id);
    expect(dry.questProgress[id]?.status, "空手不应结案").not.toBe("completed");
    // 货到手但收件人不在场：不推进
    s = withItem(s, "被扣的青城药材");
    dry = advance(at(s, "剑坪", "雅江", [{ name: "青城门下弟子", id: "pool_other" }]), id);
    expect(dry.questProgress[id]?.status, "松鹤不在场不应结案").not.toBe("completed");
    // 货到手+松鹤在场：结案
    dry = advance(at(s, "剑坪", "雅江", [songhe]), id);
    expect(dry.questProgress[id]?.status).toBe("completed");
  });

  it("唐门 tangmen_1：货单抄录没到手不能复命", () => {
    const id = "tangmen_1_anxianglaike";
    const q = find(id);
    const report = q.stages[q.stages.length - 1];
    expect(report.deliver?.item).toBe("茶砖货单抄录");
    expect(report.deliver?.to).toBe("唐三少");
  });

  it("丐帮 gb2：情报筒须亲手交回周小满", () => {
    const q = find("gaibang_2_taomindejiaoyin");
    const report = q.stages.find((s) => s.id === "report");
    expect(report.deliver?.item).toBe("沾血的情报筒");
    expect(report.deliver?.to).toBe("周小满");
    const rescue = q.stages.find((s) => s.id === "rescue");
    expect(rescue.collect?.item).toBe("沾血的情报筒");
  });

  it("丐帮 gb5：军需须真从慈济佛堂押回并交周小满入库", () => {
    const q = find("gaibang_5_shiliudagouzhen");
    expect(q.stages.find((s) => s.id === "supply").collect?.item).toBe("峨眉军需伤药干粮");
    const intel = q.stages.find((s) => s.id === "intel");
    expect(intel.deliver?.item).toBe("峨眉军需伤药干粮");
    expect(intel.deliver?.to).toBe("周小满");
  });

  it("百花 bh1/bh2：毒粉与密信残片须实物呈堂", () => {
    const bh1 = find("baihuamen_1_huajiufengbo");
    expect(bh1.stages.find((s) => s.id === "report").collect?.item).toBe("三步醉药粉包");
    const bh1r = bh1.stages.find((s) => s.id === "report");
    expect(bh1r.deliver?.item).toBe("三步醉药粉包");
    expect(bh1r.deliver?.to).toBe("兰姐");
    const bh2 = find("baihuamen_2_guyinganxiang");
    expect(bh2.stages.find((s) => s.id === "report").collect?.item).toBe("麻九娘密信残片");
    expect(bh2.stages.find((s) => s.id === "report").deliver?.to).toBe("兰姐");
  });

  it("百花支线：矾水/解瘴露须实物交付", () => {
    const bhs1 = find("baihuamen_side_1_tuimozhang");
    expect(bhs1.stages.find((s) => s.id === "seize").collect?.item).toBe("退墨矾水瓷瓶");
    expect(bhs1.stages.find((s) => s.id === "report").deliver?.to).toBe("苏折柳");
    const bhs2 = find("baihuamen_side_2_shishuzudecha");
    expect(bhs2.stages.find((s) => s.id === "brew").collect?.item).toBe("百花解瘴露");
    expect(bhs2.stages.find((s) => s.id === "tea").deliver?.to).toBe("罗琦");
  });

  it("丐支2 借药：帖须亲手交了因师太，药须领回交白婶", () => {
    const q = find("gaibang_s2_jianluyiyao");
    expect(q.stages.find((s) => s.id === "ermei").deliver?.to).toBe("了因师太");
    const ret = q.stages.find((s) => s.id === "return");
    expect(ret.collect?.item).toBe("峨眉配药三箱");
    expect(ret.deliver?.to).toBe("白婶");
  });

  it("峨眉 emei_1：田契残页须实物交了因师太", () => {
    const q = find("emei_1_xichengshiyao");
    const report = q.stages[q.stages.length - 1];
    expect(report.deliver?.item).toBe("曲措旧田契残页");
    expect(report.deliver?.to).toBe("了因师太");
  });

  it("青城 qcs/qc3：药引采集与剑约复命挂实物", () => {
    const qc1f = find("qingcheng_1_taogongdao");
    expect(qc1f.stages.some((s) => s.collect)).toBe(true);
    const qc3 = find("qingcheng_3_fulongjianyue") || find("qingcheng_2_fulongxia");
    if (qc3) expect(qc3.stages.some((s) => s.collect || s.deliver)).toBe(true);
  });
});

describe("纯 collect 段：localOnly 采齐自动推进通路（复命铁律不波及无 deliver/choices 段）", () => {
  it("峨2 well 段陶坛在手即自动推进：旗落、stage 前进、不重复发奖", async () => {
    const { alreadySatisfiedCollectRule } = await import("../../domain/rules/quests/rules.js");
    const id = "emei_2_fodaoshilian";
    const q = find(id);
    expect(q, "emei_2 id").toBeTruthy();
    const well = q.stages.find((s) => s.id === "well");
    expect(well.collect?.item).toBe("封泥毒瘴陶坛");
    expect(well.deliver).toBeUndefined();
    expect(well.choices).toBeUndefined();
    const idx = q.stages.indexOf(well);
    let s = base({}, { questProgress: { [id]: { status: "active", currentStageIndex: idx } } });
    // 空手不触发
    expect(alreadySatisfiedCollectRule.run(s, { getNow: () => 1 })).toBeNull();
    // 陶坛在手触发：旗落、前进一格
    s = withItem(s, "封泥毒瘴陶坛");
    const out = alreadySatisfiedCollectRule.run(s, { getNow: () => 1 });
    expect(out, "采齐应触发自动推进").toBeTruthy();
    const next = { ...s, ...Object.fromEntries(Object.entries(out.changes || {}).map(([k, v]) => [k, typeof v === "function" ? v(s[k]) : v])) };
    expect(next.flags).toContain("quest_emei2_well");
    // 再跑一遍不重复推进/发奖（幂等）
    const again = alreadySatisfiedCollectRule.run(next, { getNow: () => 1 });
    expect(again === null || !again.changes || !Object.keys(again.changes).length, "重复触发不得再发").toBeTruthy();
  });

  it("collect+deliver 同段不被 alreadySatisfied 吞复命（唐2 s3 / 峨1 report 跳过）", async () => {
    const { alreadySatisfiedCollectStages } = await import("../../domain/rules/quests/collect.js");
    const { getCurrentStage } = await import("../../domain/rules/quests/questEngine.js");
    const probe = (id, stageId) => {
      const q = find(id);
      const stage = q.stages.find((s) => s.id === stageId);
      const idx = q.stages.indexOf(stage);
      const out = alreadySatisfiedCollectStages({
        questProgress: { [id]: { status: "active", currentStageIndex: idx } },
        quests: [q], getCurrentStage, inv: [{ name: stage.collect?.item || "x" }],
      });
      return out.length;
    };
    // 唐2 s2 纯 collect：采齐可自动推进（通）
    expect(probe("tangmen_2_tuimoqingjiang", "s2_ledger"), "唐2 s2 纯 collect 应自动推进").toBe(1);
    // 峨1 report 是 collect+deliver+choices 同段：不许自动吞
    expect(probe("emei_1_xichengshiyao", "report"), "report 同段 deliver/choices 不得自动推进").toBe(0);
  });
});

describe("各线真 advance 行为级：空手/收件人不在场不推进，办成回发布人处才结案", () => {
  const walkToLast = (id, preFlags = []) => {
    const q = find(id);
    let s = base({ 青城派: 0, 峨眉派: 0, 唐门: 0, 百花门: 0, 丐帮三星分舵: 0 }, { flags: preFlags });
    for (const stage of q.stages.slice(0, -1)) {
      s = apply(s, { flags: [...new Set([...s.flags, ...(Array.isArray(stage.completionFlag) ? [stage.completionFlag[0]] : [stage.completionFlag])])] });
    }
    s = { ...s, questProgress: { [id]: { status: "active", currentStageIndex: q.stages.length - 1 } } };
    return { q, s };
  };

  it("唐门 tangmen_2：抄本空手/唐老太不在场不结，齐了才结", () => {
    const id = "tangmen_2_tuimoqingjiang";
    const { s } = walkToLast(id, ["tangmen_invited"]);
    const laotai = npcAt("蜀南唐堡", "唐老太");
    const hall = (st, npcs) => at(st, "竹影正堂", "蜀南唐堡", npcs);
    expect(advance(hall(s, [laotai]), id, "账本只呈唐老太，家丑不外扬").questProgress[id].status).not.toBe("completed");
    let s2 = withItem(s, "三十年前褪墨旧账抄本");
    expect(advance(hall(s2, [{ name: "唐仲衡", id: "pool_x" }]), id, "账本只呈唐老太，家丑不外扬").questProgress[id].status).not.toBe("completed");
    expect(advance(hall(s2, [laotai]), id, "账本只呈唐老太，家丑不外扬").questProgress[id].status).toBe("completed");
  });

  it("丐帮 gb2 情报筒空手不结/周小满不在场不结/齐了才结", () => {
    const id = "gaibang_2_taomindejiaoyin";
    const { s } = walkToLast(id);
    const zhou = npcAt("广汉", "周小满");
    const room = (st, npcs) => at(st, "西厢鸽舍与察世房", "广汉", npcs);
    expect(advance(room(s, [zhou]), id, "只交严九斤").questProgress[id].status).not.toBe("completed");
    let s2 = withItem(s, "沾血的情报筒");
    expect(advance(room(s2, [{ name: "胡三爷", id: "pool_x" }]), id, "只交严九斤").questProgress[id].status).not.toBe("completed");
    expect(advance(room(s2, [zhou]), id, "只交严九斤").questProgress[id].status).toBe("completed");
  });

  it("百花 bh1 毒粉空手不结/兰姐不在场不结/齐了才结", () => {
    const id = "baihuamen_1_huajiufengbo";
    const { s } = walkToLast(id);
    const lan = npcAt("天都镇", "兰姐");
    const room = (st, npcs) => at(st, "百花楼", "天都镇", npcs);
    expect(advance(room(s, [lan]), id).questProgress[id].status).not.toBe("completed");
    let s2 = withItem(s, "三步醉药粉包");
    expect(advance(room(s2, [{ name: "小蝉", id: "pool_xc" }]), id).questProgress[id].status).not.toBe("completed");
    expect(advance(room(s2, [lan]), id).questProgress[id].status).toBe("completed");
  });

  it("峨眉 emei_1 田契空手不结/了因不在场不结/齐了才结", () => {
    const id = "emei_1_xichengshiyao";
    const { s } = walkToLast(id);
    const liaoyin = npcAt("锦官城", "了因师太");
    const room = (st, npcs) => at(st, "慈济佛堂", "锦官城", npcs);
    expect(advance(room(s, [liaoyin]), id, "交官府法办").questProgress[id].status).not.toBe("completed");
    let s2 = withItem(s, "曲措旧田契残页");
    expect(advance(room(s2, [{ name: "虚白道姑", id: "pool_xb" }]), id, "交官府法办").questProgress[id].status).not.toBe("completed");
    expect(advance(room(s2, [liaoyin]), id, "交官府法办").questProgress[id].status).toBe("completed");
  });

  it("localOnly 空名册（room.npcs=[]）点复命不推进——空数组不是从宽", () => {
    const id = "emei_1_xichengshiyao";
    const { s } = walkToLast(id);
    const s2 = withItem(s, "曲措旧田契残页");
    const out = advance(at(s2, "慈济佛堂", "锦官城", []), id, "交官府法办");
    expect(out.questProgress[id].status, "空名册=此地没人，不得放行").not.toBe("completed");
  });
});

describe("唐支3 解药兜底（喝掉/毁掉可补）", () => {
  const id = "tangmen_s3_qingchengjiuzhen";
  const ctxFor = (state) => ({
    questProgress: state.questProgress, quests: QUCUO_QUESTS, getCurrentStage,
    inv: state.inv, roomItems: [], flags: state.flags, varTree: state.varTree,
  });
  const activeAt = (idx, flags = []) => ({
    ...base({ 唐门: 50, 青城派: 10 }), flags: ["tangmen_2_done", ...flags],
    questProgress: { tangmen_2_tuimoqingjiang: { status: "completed" }, [id]: { status: "active", currentStageIndex: idx } },
  });

  it("s1_cure 段包里没药：竹影正堂地上能再讨到三转青霜散", () => {
    const out = pendingGroundItems("蜀南唐堡", ctxFor(activeAt(1, ["quest_tangs3_fetch"])));
    const hit = out.find((entry) => entry.name === "三转青霜散");
    expect(hit).toBeTruthy();
    expect(hit.innerRoom).toBe("竹影正堂");
    // 包里已有则不再刷
    expect(pendingGroundItems("蜀南唐堡", ctxFor(withItem(activeAt(1, ["quest_tangs3_fetch"]), "三转青霜散"))).some((e) => e.name === "三转青霜散")).toBe(false);
  });

  it("补到药后仍须亲手交玉真子才推进：空手/玉真子不在场不结，交了才进叛徒段", () => {
    const yuzhen = npcAt("雅江", "玉真子");
    const room = (st, npcs) => at(st, "药圃", "雅江", npcs);
    const s = activeAt(1, ["quest_tangs3_fetch"]);
    expect(advance(room(s, [yuzhen]), id).questProgress[id].currentStageIndex).toBe(1);
    const s2 = withItem(s, "三转青霜散");
    expect(advance(room(s2, [{ name: "药童", id: "pool_xt" }]), id).questProgress[id].currentStageIndex).toBe(1);
    expect(advance(room(s2, [yuzhen]), id).questProgress[id].currentStageIndex).toBe(2);
  });
});

describe("唐支3 s3_book 分支收件人（deliverTo 随分支走）", () => {
  const id = "tangmen_s3_qingchengjiuzhen";
  const atBook = () => {
    const flags = ["quest_tangs3_fetch", "quest_tangs3_cure", "quest_tangs3_traitor"];
    const s = {
      ...base({ 唐门: 50, 青城派: 10 }), flags,
      inv: [{ name: "半册毒经", category: "misc", quality: "蓝" }],
      questProgress: { tangmen_2_tuimoqingjiang: { status: "completed" }, [id]: { status: "active", currentStageIndex: 3 } },
    };
    return s;
  };

  it("选 a（交还唐老太）：唐老太在场才结，玉真子在场不算", () => {
    const laotai = npcAt("蜀南唐堡", "唐老太");
    const yuzhen = npcAt("雅江", "玉真子");
    const hall = (st, npcs) => at(st, "竹影正堂", "蜀南唐堡", npcs);
    expect(advance(hall(atBook(), [yuzhen]), id, "毒经交还唐老太").questProgress[id].status).not.toBe("completed");
    expect(advance(hall(atBook(), [laotai]), id, "毒经交还唐老太").questProgress[id].status).toBe("completed");
  });

  it("选 b（交给玉真子）：玉真子在场才结，唐老太在场不算——分支收件人随选择走", () => {
    const laotai = npcAt("蜀南唐堡", "唐老太");
    const yuzhen = npcAt("雅江", "玉真子");
    const yaopu = (st, npcs) => at(st, "药圃", "雅江", npcs);
    expect(advance(yaopu(atBook(), [laotai]), id, "毒经交给玉真子").questProgress[id].status).not.toBe("completed");
    expect(advance(yaopu(atBook(), [yuzhen]), id, "毒经交给玉真子").questProgress[id].status).toBe("completed");
  });
});
