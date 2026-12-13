// 六维十一路大一统 PR A（A1–A5）行为测试：尺子与派生、武学映射、迁移、练功总线、潜能折算与剧情加减点。
import { afterEach, describe, expect, it } from "vitest";
import {
  SCORE_THRESHOLDS, START_DIM_TABLE, clamp10, dimToTier, scoreToSpecial, derivePostnatalSpecial,
  compatWaigong, syncDerivedCharStats, hpCapOf, setMartialV2, martialV2On, postnatalScore,
} from "./martialScale.js";
import { MARTIAL_MAPPING_TABLE } from "../../data/kungfu/martialMappingTable.js";
import { GONG17, artsOfSkill, proficiencyOf } from "../../data/kungfu/martialMapping.js";
import { SKILL_CATALOG } from "../../data/kungfu/catalog/index.js";
import { STARTER_SKILLS } from "../../data/kungfu/starterKungfu.js";
import { CLASSIC_STARTER_SKILLS } from "../../data/kungfu/classicKungfu.js";
import { migrateMartialDimsV2, startMartialDims, ensureMartialV2 } from "./martialMigrateV2.js";
import { applyPractice, potToPractice, applyPotSink, shiftSpecialV2, advanceSkillStages } from "./martialPractice.js";

const SWORD = { id: "kf_classic_liangyi", name: "两仪剑法", type: "招式", stage: "入门" };
const SPECIAL = { 体魄: 6, 根骨: 5, 身法: 7, 悟性: 4, 魅力: 5, 智谋: 5, 气运: 5 };
const newChar = (special = SPECIAL, skills = [SWORD]) => ensureMartialV2({ special, hp: [100, 100] }, { isNew: true, skills }).char;

afterEach(() => setMartialV2(false));

describe("A1 尺子与派生", () => {
  it("开关默认关闭", () => {
    expect(martialV2On()).toBe(false);
  });
  it("clamp10 钳 0–10 且非数字兜底 3", () => {
    expect([clamp10(-2), clamp10(11), clamp10(4.6), clamp10(undefined), clamp10("x")]).toEqual([0, 10, 5, 3, 3]);
  });
  it("dimToTier 在门槛上恰为整档，段内线性，100 为 10.0", () => {
    SCORE_THRESHOLDS.forEach((t, i) => expect(dimToTier(t)).toBeCloseTo(i, 10));
    expect(dimToTier(14)).toBeCloseTo(3.5, 10);
    expect(dimToTier(150)).toBe(10);
    expect(dimToTier(-5)).toBe(0);
    expect(scoreToSpecial(22)).toBe(3);
    expect(scoreToSpecial(23)).toBe(4);
    expect(scoreToSpecial(95)).toBe(8);
  });
  it("0–10 全投入开局后天四维恒为 3（含双毒术合成 22 < 23）", () => {
    for (let v = 0; v <= 10; v += 1) {
      const sp = { ...SPECIAL, 体魄: v, 根骨: v, 身法: v, 悟性: v };
      const c = newChar(sp, [SWORD, { id: "x", name: "辣子毒掌", type: "招式" }]);
      expect([c.special.体魄, c.special.根骨, c.special.身法, c.special.悟性]).toEqual([3, 3, 3, 3]);
      expect([c.special.魅力, c.special.智谋, c.special.气运]).toEqual([5, 5, 5]);
    }
    const md = startMartialDims({ 根骨: 10 }, [{ name: "百毒散" }, { name: "化毒术" }]);
    expect(postnatalScore(md, "根骨")).toBe(22);
  });
  it("验收基线：体魄 6 / 根骨 5 / 身法 7 / 悟性 4 + 入门剑法", () => {
    const { dims, arts } = newChar().martialDims;
    expect(dims).toEqual({ 内功: 10, 眼功: 9, 耳功: 9, 硬功: 12, 软功: 9, 轻功: 14 });
    expect([arts.拳掌, arts.长柄, arts.毒术, arts.医术, arts.腿法, arts.刀法, arts.暗器, arts.剑法, arts.指爪, arts.短柄, arts.琴功])
      .toEqual([6, 6, 5, 5, 7, 7, 7, 17, 5, 5, 5]);
    const c = newChar();
    expect([c.neigong, c.waigong]).toEqual([10, 15]);
    expect(0.8 + 0.04 * dimToTier(12)).toBeCloseTo(0.936, 3);
    expect(dimToTier(14)).toBe(3.5);
  });
  it("waigong 用整数运算，17/7/7 得 15", () => {
    expect(compatWaigong({ arts: { 剑法: 17, 刀法: 7, 长柄: 7 } })).toBe(15);
  });
  it("派生同步按十七功差值升降气血上限，升按比例、降钳当前值", () => {
    const c = newChar();
    const prev = c.martialDims;
    const up = { ...c, hp: [50, 100], martialDims: { ...prev, dims: { ...prev.dims, 内功: 40 } } };
    const synced = syncDerivedCharStats(up, prev);
    const dCap = hpCapOf(up.martialDims) - hpCapOf(prev);
    expect(synced.hp[1]).toBe(100 + dCap);
    expect(synced.hp[0]).toBe(Math.round(50 * (100 + dCap) / 100));
    const down = syncDerivedCharStats({ ...synced, hp: [synced.hp[1], synced.hp[1]], martialDims: prev }, up.martialDims);
    expect(down.hp).toEqual([100, 100]);
  });
});

describe("A2 武学映射", () => {
  it("已登记键名全在十七功内，至多两路", () => {
    for (const [id, e] of Object.entries(MARTIAL_MAPPING_TABLE)) {
      expect(e.arts.length, id).toBeGreaterThan(0);
      expect(e.arts.length, id).toBeLessThanOrEqual(2);
      for (const k of e.arts) expect(GONG17, `${id} ${k}`).toContain(k);
    }
  });
  it("打印未登记清单（不设门禁）", () => {
    const pool = [...Object.values(SKILL_CATALOG).flat(), ...STARTER_SKILLS, ...CLASSIC_STARTER_SKILLS];
    const miss = pool.filter((s) => !artsOfSkill(s).registered).map((s) => s.name);
    if (miss.length) console.log(`未登记武学 ${miss.length} 门：${miss.join("、")}`);
    expect(Array.isArray(miss)).toBe(true);
  });
  it("厨艺功法直读 links；合卷招取十一路最大值；未登记按名称再按类型兜底", () => {
    expect(artsOfSkill({ id: "ART-01" }).arts).toEqual(["刀法"]);
    expect(proficiencyOf({ dims: {}, arts: { 剑法: 30, 刀法: 70 } }, { id: "tome_art_guiyuan" })).toBe(70);
    expect(artsOfSkill({ id: "zz", name: "落英神剑", type: "招式" }).arts).toEqual(["剑法"]);
    expect(artsOfSkill({ id: "zz", name: "无名", type: "轻功" }).arts).toEqual(["轻功"]);
    expect(proficiencyOf({ dims: {}, arts: { 指爪: 50, 短柄: 10 } }, { id: "kf_yuquan_taoma" })).toBe(38);
  });
});

describe("A3 迁移", () => {
  const legacy = {
    neigong: 45, waigong: 62, hp: [300, 400],
    special: { 体魄: 8, 根骨: 6, 身法: 5, 悟性: 7, 魅力: 4, 智谋: 6, 气运: 5 },
    martialDims: { dims: { 内功: 45 }, arts: { 拳法: 62, 剑法: 62 }, base: { 内功: 45 } },
  };
  const skills = [{ id: "kf_hf_duanshui", name: "断水刀", type: "招式", stage: "小成" }];
  it("老档：非内功按七维抬到门槛，已学武学对口继承 waigong，其余路数不白送", () => {
    const md = migrateMartialDimsV2(legacy, { skills });
    expect(md.dims).toMatchObject({ 硬功: 90, 轻功: 41, 眼功: 77, 耳功: 77, 软功: 77, 内功: 45 });
    expect(md.arts.刀法).toBe(62);
    expect(md.arts.剑法).toBeLessThan(62);
    expect(md.arts.拳掌).toBeLessThan(62);
    const c = syncDerivedCharStats({ ...legacy, martialDims: md });
    expect([c.special.体魄, c.special.身法, c.special.悟性, c.special.根骨]).toEqual([8, 5, 7, 5]);
    expect(c.hp).toEqual([300, 400]);
  });
  it("老档体魄 10 封顶 90，不白嫖宗师档", () => {
    const md = migrateMartialDimsV2({ ...legacy, special: { ...legacy.special, 体魄: 10 } }, { skills });
    expect(md.dims.硬功).toBe(90);
  });
  it("无外功武学的老档由拳掌继承", () => {
    expect(migrateMartialDimsV2(legacy, { skills: [] }).arts.拳掌).toBe(62);
  });
  it("灶艺账只回并超出七维播种的修炼量", () => {
    const varTree = { 世界: { 灶艺: { arts: { 刀法: 75, 剑法: 65, 拳掌: 70 } } } };
    const md = migrateMartialDimsV2({ ...legacy, special: { ...legacy.special, 体魄: 6, 身法: 7 } }, { skills, varTree });
    const base = migrateMartialDimsV2({ ...legacy, special: { ...legacy.special, 体魄: 6, 身法: 7 } }, { skills });
    expect(md.arts.刀法).toBe(base.arts.刀法 + 10);
    expect(md.arts.剑法).toBe(base.arts.剑法);
    expect(md.arts.拳掌).toBe(base.arts.拳掌 + 5);
  });
  it("旧十二路 v2 档读入：拳法/掌法取大并入拳掌，枪棍斧并入长柄，毒术药理分给毒术与医术", () => {
    const md = migrateMartialDimsV2({ martialDims: { version: 2, dims: {}, arts: { 拳法: 12, 掌法: 30, 枪法: 8, 斧法: 20, 奇门: 9, 暗器投掷: 11, 毒术药理: 14 } } });
    expect(md.arts).toMatchObject({ 拳掌: 30, 长柄: 20, 短柄: 9, 暗器: 11, 毒术: 14, 医术: 14, 琴功: 0 });
    expect(Object.keys(md.arts)).toHaveLength(11);
  });
  it("低修为角色卡走起跑线，体魄 10 空白卡落回 5–20", () => {
    const md = migrateMartialDimsV2({ neigong: 5, waigong: 8, special: { 体魄: 10, 悟性: 10 } }, { fromCard: true });
    expect(md.dims.硬功).toBe(20);
    expect(Math.max(...Object.values(md.dims))).toBeLessThanOrEqual(20);
    const high = migrateMartialDimsV2({ neigong: 60, waigong: 60, special: { 体魄: 10 } }, { fromCard: true });
    expect(high.dims.硬功).toBe(90);
  });
  it("重复读档幂等；脏档不抛错", () => {
    const once = migrateMartialDimsV2(legacy, { skills });
    expect(migrateMartialDimsV2({ ...legacy, martialDims: once }, { skills })).toEqual(once);
    const dirty = { version: 2, dims: "坏", arts: 7, carry: { 剑法: 3, 妖术: 0.5 } };
    expect(() => migrateMartialDimsV2({ martialDims: dirty })).not.toThrow();
    expect(migrateMartialDimsV2({ martialDims: { dims: "坏", arts: 7 }, special: "x" })).toHaveProperty("version", 2);
    expect(migrateMartialDimsV2({ martialDims: dirty }).carry).toEqual({ 剑法: 0.75 });
  });
  it("老档首次迁移把旧潜能一次性折算，pot 归零", () => {
    const res = ensureMartialV2(legacy, { skills, pot: 40 });
    expect(res.pot).toBe(0);
    expect(res.char.martialDims.dims.内功).toBeGreaterThan(45);
  });
});

describe("A4 练功总线", () => {
  const state = (char, extra = {}) => ({ char, varTree: {}, time: 30, skills: [SWORD], ...extra });
  it("0.25 小数桶满 1 进位，只在真实进位出事实行", () => {
    const c = newChar();
    const r1 = applyPractice(state(c), { arts: { 剑法: 0.5 } });
    expect(r1.char.martialDims.arts.剑法).toBe(17);
    expect(r1.char.martialDims.carry.剑法).toBe(0.5);
    expect(r1.logs).toEqual([]);
    const r2 = applyPractice({ ...state(r1.char), varTree: r1.varTree }, { arts: { 剑法: 0.75 } });
    expect(r2.char.martialDims.arts.剑法).toBe(18);
    expect(r2.char.martialDims.carry.剑法).toBe(0.25);
    expect(r2.logs.map((l) => l.text)).toContain("  剑法 17→18");
  });
  it("单一日硬顶：外功 8、基本功 6、打坐 3 次；milestone 不计", () => {
    const c = newChar();
    const r = applyPractice(state(c), { arts: { 剑法: 20 }, dims: { 硬功: 20 } });
    expect(r.char.martialDims.arts.剑法).toBe(25);
    expect(r.char.martialDims.dims.硬功).toBe(18);
    const again = applyPractice({ ...state(r.char), varTree: r.varTree }, { arts: { 剑法: 1 } });
    expect(again.applied).toEqual({});
    const nextDay = applyPractice({ ...state(r.char), varTree: r.varTree, time: 30 + 24 }, { arts: { 剑法: 1 } });
    expect(nextDay.char.martialDims.arts.剑法).toBe(26);
    const ms = applyPractice({ ...state(r.char), varTree: r.varTree }, { arts: { 剑法: 10 }, milestone: true });
    expect(ms.char.martialDims.arts.剑法).toBe(35);
    let s = state(c);
    for (let i = 0; i < 4; i += 1) {
      const step = applyPractice(s, { dims: { 内功: 1 }, session: "打坐" });
      s = { ...s, char: step.char, varTree: step.varTree };
    }
    expect(s.char.martialDims.dims.内功).toBe(13);
    expect(s.varTree.世界.练功日志.sessions.打坐).toBe(3);
  });
  it("满 100 清零小数桶", () => {
    const c = newChar();
    const md = { ...c.martialDims, arts: { ...c.martialDims.arts, 剑法: 99 }, carry: { 剑法: 0.75 } };
    const r = applyPractice(state({ ...c, martialDims: md }), { arts: { 剑法: 1.5 }, milestone: true });
    expect(r.char.martialDims.arts.剑法).toBe(100);
    expect(r.char.martialDims.carry.剑法).toBeUndefined();
  });
  it("七维跃档补一行；武学境界随熟练度晋阶，只升不降", () => {
    const c = newChar();
    const r = applyPractice(state(c), { dims: { 硬功: 11 }, arts: { 剑法: 30 }, milestone: true });
    expect(r.promotedSpecial.体魄).toBe(1);
    expect(r.logs.map((l) => l.text)).toContain("  体魄 3→4");
    expect(r.skills[0].stage).toBe("大成");
    const high = advanceSkillStages([{ ...SWORD, stage: "圆满" }], c.martialDims);
    expect(high.skills[0].stage).toBe("圆满");
  });
  it("无 v2 十七功的旧对象原样返回", () => {
    const old = { special: SPECIAL, martialDims: { dims: {}, arts: {} } };
    expect(applyPractice({ char: old }, { arts: { 剑法: 1 } }).char).toBe(old);
  });
});

describe("A5 潜能折算与剧情加减点", () => {
  it("内功 30 进账潜能 40 折 6 点，内功与最高外功各 +3", () => {
    const c = newChar();
    const md = { ...c.martialDims, dims: { ...c.martialDims.dims, 内功: 30 } };
    expect(potToPractice({ martialDims: md }, 40)).toEqual({ dims: { 内功: 3 }, arts: { 剑法: 3 } });
    const r = applyPotSink({ char: { ...c, martialDims: md } }, 40);
    expect(r.char.martialDims.dims.内功).toBe(33);
    expect(r.char.martialDims.arts.剑法).toBe(20);
  });
  it("内功 80 进账 1 点保底 0.5，各 +0.25 入小数桶", () => {
    const c = newChar();
    const md = { ...c.martialDims, dims: { ...c.martialDims.dims, 内功: 80 } };
    expect(potToPractice({ martialDims: md }, 1)).toEqual({ dims: { 内功: 0.25 }, arts: { 剑法: 0.25 } });
    expect(potToPractice({ martialDims: md }, 0)).toBeNull();
  });
  it("剧情体魄 +1 抬硬功至门槛；-1 不倒扣外功；先天项直接加减", () => {
    const c = newChar();
    const up = shiftSpecialV2(c, "体魄", 1);
    expect(up.char.martialDims.dims.硬功).toBe(START_DIM_TABLE[6] > 23 ? START_DIM_TABLE[6] : 23);
    expect([up.cur, up.next]).toEqual([3, 4]);
    const down = shiftSpecialV2(up.char, "体魄", -1);
    expect(down.char.martialDims.dims.硬功).toBe(5);
    expect(down.char.martialDims.arts).toEqual(up.char.martialDims.arts);
    const wu = shiftSpecialV2(c, "悟性", 2);
    expect([wu.char.martialDims.dims.眼功, wu.char.martialDims.dims.耳功, wu.char.martialDims.dims.软功]).toEqual([41, 41, 41]);
    expect(wu.next).toBe(5);
    expect(shiftSpecialV2(c, "魅力", 3).next).toBe(8);
    expect(derivePostnatalSpecial(c.martialDims).体魄).toBe(3);
  });
});
