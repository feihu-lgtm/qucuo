import { describe, expect, it } from "vitest";
import { QUCUO_QUESTS } from "../../domain/data/quests/qucuoQuests.js";
import { getResidentNpcs } from "../../domain/data/npc/residentNpcs.js";
import { parseLocalCommand } from "../../engine/localCommands.js";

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
    expect(bh1.stages.find((s) => s.id === "meet").collect?.item).toBe("三步醉药粉包");
    const bh1r = bh1.stages.find((s) => s.id === "report");
    expect(bh1r.deliver?.item).toBe("三步醉药粉包");
    expect(bh1r.deliver?.to).toBe("兰姐");
    const bh2 = find("baihuamen_2_guyinganxiang");
    expect(bh2.stages.find((s) => s.id === "scout").collect?.item).toBe("麻九娘密信残片");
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
