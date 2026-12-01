// WO-27C 雪瑶寒榻行为测试（清单单元三 ②③④⑤；①叙事先行结构测试在 app/hooks/venueBeat.test.js）
import { describe, expect, it } from "vitest";
import { soloMeditateOnXueyao, dualCultivateOnXueyao, refineMedicineOnXueyao } from "../../domain/rules/judge/rules/xueyaoBedRules.js";
import { buildXueyaoView } from "./xueyaoBed.js";
import { canInviteToDual } from "../../domain/rules/prompt/companionDualPrompt.js";
import { handleVenueServiceTyping } from "../../domain/rules/judge/rules/venueService.js";

const baseChar = {
  money: 100, hp: [60, 100], neigong: 5,
  special: { 根骨: 5, 悟性: 5, 体魄: 5, 魅力: 5, 智谋: 5, 身法: 5, 气运: 5 },
  conditions: [],
};
function stateIn(over = {}) {
  return {
    char: { ...baseChar, ...(over.char || {}) },
    skills: {}, inv: over.inv || [], flags: over.flags || [], time: over.time ?? 500, pot: over.pot ?? 0,
    varTree: over.varTree || {}, room: { name: "雪山派", buildingId: over.buildingId ?? "xueyao_bed_xueshan", npcs: over.npcs ?? [] },
    innerRoomName: over.innerRoomName ?? "雪瑶寒榻室",
    questProgress: {}, world: {},
  };
}
const huyanxue = { name: "呼延雪", id: "resident_huyanxue", archetype: "proud", intimacy: { threshold: 65 } };
const shiduner = { name: "石墩儿", id: "resident_shiduner", intimacy: { forbidden: true } };

describe("② 单修门槛与反噬", () => {
  it("内功/体魄不足且无暖身凭据 → 寒毒反噬：扣血不致死、挂寒噤、不扣日次数、零潜能", () => {
    const st = stateIn({ char: { neigong: 2, special: { ...baseChar.special, 体魄: 2 }, hp: [60, 100] } });
    const res = soloMeditateOnXueyao(st);
    expect(res.backlash).toBe(true);
    expect(res.changes.char.hp[0]).toBe(45); // 60-15
    expect(res.changes.char.conditions.some((c) => c.name === "寒噤")).toBe(true);
    expect(res.changes.pot).toBeUndefined(); // 无潜能账
    expect(JSON.stringify(res.changes)).not.toContain("xueyao_solo_day"); // 不扣日次数
    expect(res.settle).toContain("寒毒反噬");
  });
  it("hp 不足 15 时扣血不致死（留 1 点）", () => {
    const st = stateIn({ char: { neigong: 2, special: { ...baseChar.special, 体魄: 2 }, hp: [10, 100] } });
    const res = soloMeditateOnXueyao(st);
    expect(res.changes.char.hp[0]).toBe(1);
  });
  it("达标安然获潜能+25（弟子+35）、挂雪瑶清心双 buff、置日冷却", () => {
    const st = stateIn();
    const res = soloMeditateOnXueyao(st);
    expect(res.backlash).toBe(false);
    expect(res.changes.pot).toBe(25);
    expect(res.changes.flags.some((f) => f.startsWith("buff_根骨+2_untilturn_"))).toBe(true);
    expect(res.changes.flags.some((f) => f.startsWith("buff_悟性+2_untilturn_"))).toBe(true);
    expect(res.changes.flags).toContain(`xueyao_solo_day${Math.floor(500 / 24)}`);
    const stDisciple = stateIn({ flags: ["雪山派弟子"] });
    expect(soloMeditateOnXueyao(stDisciple).changes.pot).toBe(35);
  });
  it("当日冷却幂等：次日放行", () => {
    const day = Math.floor(500 / 24);
    const st = stateIn({ flags: [`xueyao_solo_day${day}`] });
    expect(soloMeditateOnXueyao(st).reason).toBe("daily_cooldown");
    const st2 = stateIn({ flags: [`xueyao_solo_day${day}`], time: 500 + 24 });
    expect(soloMeditateOnXueyao(st2).ok).toBe(true);
  });
  it("持雪域红景天拙火散弱者不反噬", () => {
    const st = stateIn({ char: { neigong: 2, special: { ...baseChar.special, 体魄: 2 } }, inv: [{ name: "雪域红景天拙火散" }] });
    expect(soloMeditateOnXueyao(st).backlash).toBe(false);
  });
});

describe("③ 两态芯片均可点", () => {
  it("未过线正坐护法：pot+20、hpRestored、好感+3、无同契 buff", () => {
    const st = stateIn({ varTree: { 角色: { 呼延雪: { 好感度: 30 } } }, npcs: [{ name: "玄女", id: "resident_xuannv" }, huyanxue] });
    const res = dualCultivateOnXueyao(st, { companionName: "呼延雪", companionProfile: huyanxue });
    expect(res.ok).toBe(true);
    expect(res.receipt.gateUnlocked).toBe(false);
    expect(res.receipt.potDelta).toBe(20);
    expect(res.receipt.hpRestored).toBe(true);
    expect(res.receipt.favorReceipts[0].base).toBe(3);
    expect(res.changes.flags.some((f) => f.startsWith("buff_根骨+2"))).toBe(false);
  });
  it("已过线寒榻同契：pot+45、好感+5、已亲密、瑶台同契三维 buff", () => {
    const st = stateIn({ varTree: { 角色: { 呼延雪: { 好感度: 80 } } }, npcs: [{ name: "玄女", id: "resident_xuannv" }, huyanxue] });
    const res = dualCultivateOnXueyao(st, { companionName: "呼延雪", companionProfile: huyanxue });
    expect(res.receipt.gateUnlocked).toBe(true);
    expect(res.receipt.potDelta).toBe(45);
    expect(res.receipt.favorReceipts[0].base).toBe(5);
    expect(res.changes.varTree.角色.呼延雪.已亲密).toBe(true);
    for (const attr of ["根骨+2", "身法+2", "魅力+1"]) {
      expect(res.changes.flags.some((f) => f.startsWith(`buff_${attr}_untilturn_`))).toBe(true);
    }
    expect(res.receipt.appliedBuffName).toBe("瑶台同契");
  });
});

describe("④ forbidden 双路径硬拦截", () => {
  it("石墩儿面板候选池不上屏", () => {
    const st = stateIn({ npcs: [shiduner], varTree: { 角色: { 石墩儿: { 好感度: 99 } } } });
    const view = buildXueyaoView(st);
    expect(view.dual.chips.some((c) => c.name === "石墩儿")).toBe(false);
  });
  it("石墩儿 dual 裁决 forbidden 拒决零落账", () => {
    const st = stateIn({ varTree: { 角色: { 石墩儿: { 好感度: 99 } } }, npcs: [{ name: "玄女", id: "resident_xuannv" }, shiduner] });
    const res = dualCultivateOnXueyao(st, { companionName: "石墩儿", companionProfile: shiduner });
    expect(res.ok).toBe(false);
    expect(["forbidden","companion_absent"]).toContain(res.reason);
    expect(res.changes).toEqual({});
  });
  it("canInviteToDual 同源：forbidden 一概不邀", () => {
    expect(canInviteToDual(shiduner, 99)).toBe(false);
  });
});

describe("⑤ 温髓炼药终生限次", () => {
  it("拙火散耗 1 份、hp 上限永久+5 回满、置终生旗", () => {
    const st = stateIn({ inv: [{ name: "雪域红景天拙火散" }, { name: "干粮" }] });
    const res = refineMedicineOnXueyao(st, "雪域红景天拙火散");
    expect(res.ok).toBe(true);
    expect(res.changes.char.hp[1]).toBe(105);
    expect(res.changes.char.hp[0]).toBe(105);
    expect(res.changes.inv.some((i) => i.name === "雪域红景天拙火散")).toBe(false);
    expect(res.changes.inv.some((i) => i.name === "干粮")).toBe(true);
    expect(res.changes.flags).toContain("xueyao_refined_雪域红景天拙火散");
  });
  it("阴阳龙凤交泰宝鉴催化不消耗但同样终生一次", () => {
    const st = stateIn({ inv: [{ name: "阴阳龙凤交泰宝鉴" }] });
    const res = refineMedicineOnXueyao(st, "阴阳龙凤交泰宝鉴");
    expect(res.receipt.consumed).toBe(false);
    expect(res.changes.inv.some((i) => i.name === "阴阳龙凤交泰宝鉴")).toBe(true);
    expect(res.changes.flags).toContain("xueyao_refined_阴阳龙凤交泰宝鉴");
    // 不可重复炼化
    const st2 = stateIn({ inv: [{ name: "阴阳龙凤交泰宝鉴" }], flags: ["xueyao_refined_阴阳龙凤交泰宝鉴"] });
    expect(refineMedicineOnXueyao(st2, "阴阳龙凤交泰宝鉴").reason).toBe("lifetime_used");
  });
  it("无物/错房/未知物全拒决零落账", () => {
    expect(refineMedicineOnXueyao(stateIn(), "千年冰魄莲").reason).toBe("item_missing");
    expect(refineMedicineOnXueyao(stateIn({ buildingId: "inn_xueshan", inv: [{ name: "千年冰魄莲" }] }), "千年冰魄莲").reason).toBe("wrong_building");
    expect(refineMedicineOnXueyao(stateIn({ inv: [{ name: "松子糖" }] }), "松子糖").reason).toBe("unknown_item");
  });
});
describe("④b 打字通道：xueyao_solo 签发与 xueyao_dual 拒决", () => {
  const mkJ = (over = {}) => {
    const facts = [];
    const notes = [];
    let fid = 0;
    return {
      J: {
        envelope: {
          char: { ...baseChar, ...(over.char || {}) }, inv: over.inv || [], flags: over.flags || [],
          time: 500, pot: 0, varTree: {}, npcs: [], innerRoomName: "雪瑶寒榻室",
          roomName: "雪山派", innerRoomName: null, buildingId: "xueyao_bed_xueshan",
        },
        facts, notes, nextFactId: () => `f${++fid}`,
        money: { run: 100 },
      },
      facts, notes,
    };
  };
  it("打字 xueyao_solo 达标签发 pot+双 buff+日戳旗，与面板同账", () => {
    const { J, facts } = mkJ();
    handleVenueServiceTyping(J, { venueServiceKey: "xueyao_solo", kind: "free_act" });
    expect(facts.find((f) => f.op === "PROGRESS_CULTIVATION")?.potDelta).toBe(25);
    expect(facts.filter((f) => f.op === "APPLY_CONDITION" && f.attr).length).toBe(2);
    expect(facts.find((f) => f.op === "ADVANCE_QUEST")?.flag).toContain("xueyao_solo_day");
    expect(J.envelope.venueServiceSettle?.key).toBe("xueyao_solo");
  });
  it("打字 xueyao_solo 弱者签反噬（hpDelta+寒噤具名状态），不签日戳", () => {
    const { J, facts } = mkJ({ char: { neigong: 2, special: { ...baseChar.special, 体魄: 2 } } });
    handleVenueServiceTyping(J, { venueServiceKey: "xueyao_solo", kind: "free_act" });
    expect(facts.find((f) => f.hpDelta)?.hpDelta).toBe(-15);
    expect(facts.find((f) => f.flag === "寒噤")?.negative).toBe(true);
    expect(facts.some((f) => f.op === "ADVANCE_QUEST")).toBe(false);
  });
  it("打字 xueyao_dual 一律拒决零签发（石墩儿同此拦截）", () => {
    const { J, facts, notes } = mkJ();
    handleVenueServiceTyping(J, { venueServiceKey: "xueyao_dual", kind: "free_act" });
    expect(facts).toHaveLength(0);
    expect(notes.join("")).toContain("拒决");
  });
  it("日冷却当日打字拒决零签发", () => {
    const day = Math.floor(500 / 24);
    const { J, facts, notes } = mkJ({ flags: [`xueyao_solo_day${day}`] });
    handleVenueServiceTyping(J, { venueServiceKey: "xueyao_solo", kind: "free_act" });
    expect(facts).toHaveLength(0);
    expect(notes.join("")).toContain("今日");
  });
});
describe("协调者裁决：房间校验+名册解析防伪", () => {
  it("不在雪瑶寒榻室 → 三卡全拒零落账（room.name/innerRoomName 校验）", () => {
    const st = stateIn({ innerRoomName: "后山温泉", buildingId: "hospital_xueshan_wenquan",
      inv: [{ name: "千年冰魄莲" }], varTree: { 角色: { 呼延雪: { 好感度: 80 } } } });
    expect(soloMeditateOnXueyao(st).reason).toBe("wrong_building");
    expect(dualCultivateOnXueyao(st, { companionName: "呼延雪" }).reason).toBe("wrong_building");
    expect(refineMedicineOnXueyao(st, "千年冰魄莲").reason).toBe("wrong_building");
    expect(soloMeditateOnXueyao(st).changes).toEqual({});
  });
  it("在寒榻室且无他人在场也可用——雪瑶是床不是人，无守榻人闸", () => {
    const st = stateIn({ npcs: [] });
    expect(soloMeditateOnXueyao(st).ok).toBe(true);
  });
  it("伪造 profile（不带 forbidden）邀石墩儿仍拒——名册解析不信 payload", () => {
    const st = stateIn({
      npcs: [{ name: "玄女", id: "resident_xuannv" }, shiduner],
      varTree: { 角色: { 石墩儿: { 好感度: 99 } } },
    });
    // 攻击面：payload 递一份无 forbidden 的假档案——真实实现根本不读 payload，
    // 石墩儿 forbidden 硬锁在名册里，且他不在双修候选池，无论哪层都拒决零落账
    const res = dualCultivateOnXueyao(st, { companionName: "石墩儿", companionProfile: { name: "石墩儿", intimacy: {} } });
    expect(res.ok).toBe(false);
    expect(res.changes).toEqual({});
  });
  it("同伴不在队不在场 → companion_absent 拒决", () => {
    const st = stateIn({ varTree: { 角色: { 路人甲: { 好感度: 99 } } } });
    expect(dualCultivateOnXueyao(st, { companionName: "路人甲" }).reason).toBe("companion_absent");
  });
});

describe("Review 修：pot 入 changes 落账+hpMaxBonus 永久账", () => {
  it("solo 成功 changes.pot 实涨（applyResult 只落 changes）", () => {
    const res = soloMeditateOnXueyao(stateIn({ pot: 10 }));
    expect(res.changes.pot).toBe(35);
  });
  it("refine 置 hpMaxBonus+5——内功突破重算不丢永久上限", () => {
    const st = stateIn({ inv: [{ name: "千年冰魄莲" }] });
    const res = refineMedicineOnXueyao(st, "千年冰魄莲");
    expect(res.changes.char.hpMaxBonus).toBe(5);
  });
});
describe("Review 修：候选名册——雪山女角色对账", () => {
  it("陆寒枝（大师兄·男）结识也不入候选；何雨谢结识后入候选", async () => {
    const { listXueyaoDualCandidates } = await import("../../domain/rules/judge/rules/xueyaoBedRules.js");
    const st = stateIn({ varTree: { 角色: { 陆寒枝: { 好感度: 90 }, 何雨谢: { 好感度: 65 } } } });
    const names = listXueyaoDualCandidates(st).map((c) => c.name);
    expect(names).not.toContain("陆寒枝");
    expect(names).toContain("何雨谢");
  });
  it("何雨谢未结识（无好感记录）不入候选", async () => {
    const { listXueyaoDualCandidates } = await import("../../domain/rules/judge/rules/xueyaoBedRules.js");
    const names = listXueyaoDualCandidates(stateIn({ varTree: { 角色: {} } })).map((c) => c.name);
    expect(names).not.toContain("何雨谢");
  });
});
