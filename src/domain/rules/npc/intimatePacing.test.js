import { describe, expect, it } from "vitest";
import {
  ARCHETYPE_INTIMATE_PSYCH, INTIMATE_STAGES, capIntimateStage, normalizeIntimateScene,
} from "./intimacyGateLeaf.js";
import { intimacyPassNote, intimateSceneLiveNote } from "./intimacy.js";
import { nsfwRulesForStyle } from "../prompt/modePrimer.js";

const duoduo = {
  name: "元朵朵", archetype: "eccentric",
  intimacy: { threshold: 40, style: "活泼大胆" },
  nsfw: "【nsfw】她动情时藏不住好奇。",
};

describe("缠绵长篇展开：八类心理底盘与六阶段表", () => {
  it("八类 archetype 一行不少，六阶段键与所需层级锁定", () => {
    expect(Object.keys(ARCHETYPE_INTIMATE_PSYCH).sort()).toEqual(
      ["chivalrous", "devoted", "eccentric", "gentle", "lustful", "none", "opportunist", "proud"].sort());
    expect(Object.keys(INTIMATE_STAGES)).toEqual(["warmup", "foreplay", "early", "mid_late", "climax", "afterglow"]);
    expect(INTIMATE_STAGES.warmup.requiredLevel).toBe("kiss");
    expect(INTIMATE_STAGES.foreplay.requiredLevel).toBe("caress");
    expect(INTIMATE_STAGES.early.requiredLevel).toBe("penetration");
    expect(INTIMATE_STAGES.afterglow.requiredLevel).toBe("none");
  });
});

describe("intimateScene 校验与封顶（§八.1/§八.2）", () => {
  const scene = { stage: "early", posture: "她半坐在案边", attire: "外袍滑落肩头", freezeFrame: "指尖停在腰带结处" };
  it("只过 2 级报 early，落账封顶为 foreplay", () => {
    expect(normalizeIntimateScene(scene, { maxLevel: "caress" })).toMatchObject({ stage: "foreplay" });
    expect(capIntimateStage("climax", "caress")).toBe("foreplay");
    expect(capIntimateStage("foreplay", "kiss")).toBe("warmup");
    expect(capIntimateStage("afterglow", "kiss")).toBe("afterglow");
  });
  it("缺字段、超长或非法 stage 整键作废", () => {
    expect(normalizeIntimateScene({ ...scene, posture: "" }, { maxLevel: "penetration" })).toBeNull();
    expect(normalizeIntimateScene({ ...scene, posture: "很长".repeat(11) }, { maxLevel: "penetration" })).toBeNull();
    expect(normalizeIntimateScene({ ...scene, stage: "middle" }, { maxLevel: "penetration" })).toBeNull();
    expect(normalizeIntimateScene(null, { maxLevel: "penetration" })).toBeNull();
  });
});

describe("放行注记与凭卡共用模板（§六.1/§八.4/§八.5）", () => {
  it("凭卡 kiss 走亲昵档模板，不带全开与 nsfw 段", () => {
    const note = intimacyPassNote(duoduo, 0, "kiss", { ticket: true });
    expect(note).toContain("[亲密放行·亲昵]");
    expect(note).toContain("凭「女眷一次卡·不可拒绝」强开，这一次无从推拒，仍按其性情落笔");
    expect(note).toContain("性情：活泼大胆");
    expect(note).not.toContain("[亲密放行·全开]");
    expect(note).not.toContain("【nsfw】");
  });
  it("1/2 级放行也在同一场缠绵未收束时接 [私密现场实况]", () => {
    const note = intimacyPassNote(duoduo, 30, "caress", {
      sceneSnapshot: { stage: "foreplay", posture: "被揽腰半坐", attire: "外袍滑落肩头", freezeFrame: "指尖停在腰带结处" },
    });
    expect(note).toContain("[亲密放行·抚弄]");
    expect(note).toContain("[私密现场实况]");
    expect(note).toContain("阶段：前戏");
  });
  it("全开注记写上拍停在并自判当前阶段；afterglow 后重开预热", () => {
    const sceneSnapshot = { stage: "foreplay", posture: "被揽腰半坐", attire: "外袍滑落肩头", freezeFrame: "指尖停在腰带结处" };
    const continuing = intimacyPassNote(duoduo, 45, "penetration", { sceneSnapshot });
    expect(continuing).toContain("上拍停在：前戏，本轮自判当前阶段，只展开一个阶段");
    const restart = intimacyPassNote(duoduo, 45, "penetration", { sceneSnapshot: { ...sceneSnapshot, stage: "afterglow" } });
    expect(restart).toContain("上拍停在：预热，本轮自判当前阶段，只展开一个阶段");
    expect(restart).not.toContain("[私密现场实况]");
  });
  it("非凭卡时按当前已解锁最高档选模板：满档好感只说亲吻也走全开", () => {
    const note = intimacyPassNote(duoduo, 45, "kiss", {});
    expect(note).toContain("[亲密放行·全开]");
  });
  it("凭卡 penetration 走全开模板，nsfw 段只出现一次", () => {
    const note = intimacyPassNote(duoduo, 0, "penetration", { ticket: true });
    expect(note).toContain("[亲密放行·全开]");
    expect(note).toContain("凭「女眷一次卡·不可拒绝」强开");
    expect(note.match(/【nsfw】/g)).toHaveLength(1);
  });
  it("afterglow 不再拼 [私密现场实况]，有效快照按四行拼接", () => {
    const sceneNow = { stage: "foreplay", posture: "被揽腰半坐", attire: "外袍滑落肩头", freezeFrame: "指尖停在腰带结处" };
    expect(intimateSceneLiveNote({ ...sceneNow, stage: "afterglow" })).toBe("");
    const note = intimateSceneLiveNote(sceneNow);
    expect(note).toContain("[私密现场实况]");
    expect(note).toContain("阶段：前戏");
    expect(note).toContain("姿势：被揽腰半坐");
    expect(note).toContain("衣着：外袍滑落肩头");
    expect(note).toContain("定格：指尖停在腰带结处");
  });
});

describe("三档画风整段替换（§八.3）", () => {
  it("soft/detailed/intense 只替换第 3 条，节奏句与四条纪律常驻", () => {
    const soft = nsfwRulesForStyle("soft");
    const detailed = nsfwRulesForStyle("detailed");
    const intense = nsfwRulesForStyle("intense");
    expect(soft).toContain("3. 温存舒缓。");
    expect(soft).not.toContain("3. 细腻直白。");
    expect(soft).not.toContain("3. 浓烈尽兴。");
    expect(detailed).toContain("3. 细腻直白。");
    expect(intense).toContain("3. 浓烈尽兴。");
    for (const text of [soft, detailed, intense]) {
      expect(text).toContain("2. 慢速拉扯。亲密过程讲究起承层次，严禁单回合快进到底草草写完，留出试探、触碰、衣衫渐解到深入交融的互动余地。");
      expect(text).toContain("5. 单拍停顿铁律。");
      expect(text).toContain("6. 禁破坏美感的临床/解剖词。");
      expect(text).toContain("7. 自由间接引语融心理。");
      expect(text).toContain("8. 多拍防复读。");
      expect(text).not.toContain("[soft]");
      expect(text).not.toContain("[detailed]");
      expect(text).not.toContain("[intense]");
    }
    expect(nsfwRulesForStyle("bad")).toBe(detailed);
  });
});
