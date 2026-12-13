// 亲密分级门槛与自然出戏拒止机制（设计稿#1114 附件口径）行为回归。
// 验收四点：①口头打趣不进门禁 ②朵朵10亲吻 near_threshold 不扣不中断+外显10/15
// ③朵朵20亲吻不弹卡/20抚弄按 2 级门槛 ④聂秋红3好感强闯2级 harassment 扣分置怒。
import { describe, it, expect } from "vitest";
import {
  intimacyThresholdsOf, evaluateIntimacyGate, intimacyDeclineNote, intimacyNoticeLine,
  ARCHETYPE_INTIMACY_TIERS,
} from "./intimacyGateLeaf.js";
import { detectIntimateLevel, maxIntimateLevel, isIntimateInput } from "../prompt/inputIntent.js";
import { ticketPromptFor } from "./intimateTicketPrompt.js";
import { INTIMATE_TICKET_NAME } from "./goldenEgg.js";

const duoduo = { name: "元朵朵", archetype: "eccentric", intimacy: { threshold: 40 } };
const qiuhong = { name: "聂秋红", archetype: "chivalrous" };
const invWithTicket = [{ name: INTIMATE_TICKET_NAME }];

describe("八类性格门槛表（§4 数值锁）", () => {
  it("默认八级全表与折算比取整一字不差", () => {
    const expectTable = {
      lustful: [10, 18, 25], opportunist: [15, 28, 40], eccentric: [17, 30, 45],
      gentle: [22, 38, 55], none: [25, 42, 60], chivalrous: [30, 48, 65],
      proud: [38, 58, 75], devoted: [45, 68, 85],
    };
    for (const [arch, [k, c, p]] of Object.entries(expectTable)) {
      const t = intimacyThresholdsOf({ archetype: arch });
      expect([t.kiss, t.caress, t.penetration], arch).toEqual([k, c, p]);
    }
    expect(Object.keys(ARCHETYPE_INTIMACY_TIERS).sort()).toEqual(
      ["chivalrous", "devoted", "eccentric", "gentle", "lustful", "none", "opportunist", "proud"].sort());
  });
  it("显式覆写折算：元朵朵 threshold 40 → 15/26/40", () => {
    expect(intimacyThresholdsOf(duoduo)).toEqual({ kiss: 15, caress: 26, penetration: 40 });
  });
});

describe("验收①：口头打趣不进门禁", () => {
  it("聊木质玉势/假阳具打趣 → detectIntimateLevel none", () => {
    expect(detectIntimateLevel("朵朵，你这木质玉势是拿来干嘛的呀，看着怪好笑的")).toBe("none");
    expect(detectIntimateLevel("拿假阳具开玩笑逗她")).toBe("none");
    expect(isIntimateInput("你这玉势卖多少钱")).toBe(false);
  });
  it("两端取最高级：AI 判 none 正则也 none 才不进门禁；AI 误升时兜底原则取 max", () => {
    expect(maxIntimateLevel("none", "none")).toBe("none");
    expect(maxIntimateLevel("kiss", "none")).toBe("kiss");
    expect(maxIntimateLevel("none", "caress")).toBe("caress");
  });
  it("疗伤敷药/解包袱护栏仍落 none", () => {
    expect(detectIntimateLevel("替她揉按伤口敷药")).toBe("none");
    expect(detectIntimateLevel("帮我解开捆住包袱的布带")).toBe("none");
  });
});

describe("验收②：元朵朵好感 10 亲吻（10/15）→ near_threshold", () => {
  it("判定 near_threshold、零扣分、不置怒", () => {
    const r = evaluateIntimacyGate(duoduo, 10, "kiss");
    expect(r.state).toBe("near_threshold");
    expect(r.loss).toBe(0);
    expect(r.anger).toBe(false);
    expect(r.threshold).toBe(15);
  });
  it("注入行是临门一脚模板且不含文学范文/摘要句", () => {
    const note = intimacyDeclineNote(duoduo, { ...evaluateIntimacyGate(duoduo, 10, "kiss"), level: "kiss" }, "kiss");
    expect(note).toContain("[亲密门禁·临门一脚]");
    expect(note).toContain("元朵朵");
    expect(note).toContain("亲吻");
    expect(note).toContain("严禁冷脸、翻脸或说教");
  });
  it("外显回执写清 10 / 15 亲吻门槛", () => {
    const line = intimacyNoticeLine(duoduo, { ...evaluateIntimacyGate(duoduo, 10, "kiss"), level: "kiss" }, 10);
    expect(line).toContain("只差一步");
    expect(line).toContain("10 / 15");
    expect(line).toContain("亲吻门槛");
  });
});

describe("验收③：元朵朵好感 20——亲吻不弹卡，抚弄按 2 级门槛", () => {
  const vt20 = { 角色: { 元朵朵: { 好感度: 20 } } };
  it("20 亲吻（过 1 级 15）ticketPromptFor 不弹卡", () => {
    const out = ticketPromptFor({
      cmd: "凑过去亲她的脸颊", nsfwOn: true, inv: invWithTicket,
      varTree: vt20, roomNpcs: [duoduo], companionState: null, convo: [],
    });
    expect(out).toBeNull();
  });
  it("20 做 2 级抚弄（20/26）弹卡或 near_threshold 判定", () => {
    expect(detectIntimateLevel("伸手隔着衣服抚摸她的胸")).toBe("caress");
    const r = evaluateIntimacyGate(duoduo, 20, "caress");
    expect(r.state).toBe("near_threshold"); // gap 6 ≤ 8 且已过 kiss
    expect(r.loss).toBe(0);
    const out = ticketPromptFor({
      cmd: "伸手揉捏她的耳垂再往衣襟里探", nsfwOn: true, inv: invWithTicket,
      varTree: vt20, roomNpcs: [duoduo], companionState: null, convo: [],
    });
    // 未过 26 门槛→弹问（设计稿：好感 20 想摸她才会弹问是否亮卡）
    expect(out).toBeTruthy();
    expect(out.threshold).toBe(26);
  });
});

describe("验收④：聂秋红好感 3 强闯 2 级抚弄（3/48）→ harassment", () => {
  it("判定 harassment、扣分落在 5~8 档、置生气", () => {
    for (const rngV of [0, 0.4, 0.99]) {
      const r = evaluateIntimacyGate(qiuhong, 3, "caress", { rng: () => rngV });
      expect(r.state).toBe("harassment");
      expect(r.loss).toBeGreaterThanOrEqual(5);
      expect(r.loss).toBeLessThanOrEqual(8);
      expect(r.anger).toBe(true);
    }
  });
  it("注入行是越界非礼模板，回执带冒犯警示", () => {
    const evalr = { ...evaluateIntimacyGate(qiuhong, 3, "caress", { rng: () => 0.5 }), level: "caress" };
    const note = intimacyDeclineNote(qiuhong, evalr, "caress");
    expect(note).toContain("[亲密门禁·越界非礼]");
    expect(note).toContain("激烈反击");
    const line = intimacyNoticeLine(qiuhong, evalr, 3);
    expect(line).toContain("越界冒犯");
    expect(line).toContain("3 / 48");
    expect(line).toContain("抚弄门槛");
  });
});

describe("三态边界（§5 判定条件锁）", () => {
  it("forbidden 独立态：零扣分不置怒", () => {
    const r = evaluateIntimacyGate({ name: "铁伯", intimacy: { forbidden: true } }, 0, "penetration");
    expect(r.state).toBe("forbidden");
    expect(r.loss).toBe(0);
  });
  it("early_decline：lustful/eccentric 零扣分，其余 -1", () => {
    expect(evaluateIntimacyGate({ archetype: "lustful" }, 1, "kiss").state).toBe("early_decline");
    expect(evaluateIntimacyGate({ archetype: "lustful" }, 1, "kiss").loss).toBe(0);
    // 差 8 以内属临门一脚（§5 near_threshold gap<=8 锁）
    expect(evaluateIntimacyGate({ archetype: "lustful" }, 2, "kiss").state).toBe("near_threshold");
    expect(evaluateIntimacyGate({ archetype: "gentle" }, 5, "kiss").loss).toBe(1);
  });
  it("负好感强吻直接 harassment；过线放行 pass", () => {
    expect(evaluateIntimacyGate({ archetype: "none" }, -3, "kiss").state).toBe("harassment");
    expect(evaluateIntimacyGate(duoduo, 20, "kiss").state).toBe("pass");
    expect(evaluateIntimacyGate(duoduo, 41, "penetration").state).toBe("pass");
  });
  it("未过 kiss 且 gap>18 直接 caress 属 harassment（非 early_decline）", () => {
    // none 型 caress 门槛 42：好感 10 → gap 32、未过 kiss 25
    expect(evaluateIntimacyGate({ archetype: "none" }, 10, "caress").state).toBe("harassment");
    // 好感 30 过 kiss 未过 caress → early_decline 档
    expect(evaluateIntimacyGate({ archetype: "none" }, 30, "caress").state).toBe("early_decline");
  });
  it("penetration 临门一脚须已过 caress；未过 caress 差 8 内也不算 near", () => {
    const gentle = { archetype: "gentle" }; // 22/38/55
    expect(evaluateIntimacyGate(gentle, 48, "penetration").state).toBe("near_threshold"); // 过caress 38，gap 7
    expect(evaluateIntimacyGate(gentle, 48, "penetration").loss).toBe(0);
    expect(evaluateIntimacyGate(gentle, 30, "penetration").state).not.toBe("near_threshold"); // 未过 caress
  });
});

describe("本地分级词表三级拆分（§3）", () => {
  it("kiss/caress/penetration 各归其位", () => {
    expect(detectIntimateLevel("牵起她的手亲了一下")).toBe("kiss");
    expect(detectIntimateLevel("抱住她索了一个深吻")).toBe("caress");
    expect(detectIntimateLevel("把她扑倒在床上")).toBe("penetration");
    expect(detectIntimateLevel("宽衣解带")).toBe("caress");
    expect(detectIntimateLevel("共赴巫山")).toBe("penetration");
  });
});

describe("主审必修回归（#1115 Review）", () => {
  it("①1级放行注入层级许可而非满档婉拒，且不含「未亲密」字样", async () => {
    const { intimacyPassNote } = await import("./intimacy.js");
    const note = intimacyPassNote(duoduo, 20, "kiss", {});
    expect(note).toContain("[亲密放行·亲昵]");
    expect(note).toContain("严禁自行升级越线");
    expect(note).not.toContain("未亲密——玩家若有亲密举动");
    // 满档/实质放行走全开模板
    const full = intimacyPassNote(duoduo, 45, "penetration", {});
    expect(full).toContain("[亲密放行·全开]");
    expect(full).toContain("上拍停在：预热");
  });
  it("①b 脱衣归 2 级（顺修④）：脱她的衣服是 caress 不是 penetration", () => {
    expect(detectIntimateLevel("脱掉她的衣服")).toBe("caress");
    expect(detectIntimateLevel("把她扑倒在床上脱她的裙")).toBe("penetration"); // 扑倒已 3 级取最高
  });
  it("③forbidden 角色高好感仍 forbidden 态，永不放行", () => {
    const tiebo = { name: "铁伯", intimacy: { forbidden: true } };
    for (const aff of [0, 50, 100]) {
      for (const lv of ["kiss", "caress", "penetration"]) {
        expect(evaluateIntimacyGate(tiebo, aff, lv).state).toBe("forbidden");
      }
    }
  });
});

describe("judgePhase 源码结构锁（主审必修①②③⑤）", () => {
  it("forbidden 守卫/拒止隔离/烙印限 penetration/确定性 rng", async () => {
    const { readFileSync } = await import("node:fs");
    const src = readFileSync("src/engine/turn/judgePhase.js", "utf8");
    expect(src).toContain("const levelPassed = !gate.forbidden &&");
    expect(src).toContain("intimacyGateInfoOut.info && !intimacyGateInfoOut.info.declined");
    expect(src).toContain('intimateLevel === "penetration"');
    expect(src).toContain("rng: random");
    // 拒止分支不再截断回合
    expect(src).not.toMatch(/return "refused"/);
  });
});
