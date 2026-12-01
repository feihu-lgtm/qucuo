// WO-27B 风月统一服务行为测试（清单单元二验收口径）。
import { describe, expect, it } from "vitest";
import { handleVenueService, venueServicePrice, VENUE_SERVICE_DEFS } from "../../domain/rules/judge/rules/venueService.js";
import { handleVenueServiceTyping } from "../../domain/rules/judge/rules/venueService.js";
import { prepareBrothelService, settleBrothelService, pickHuanhuaIntelRumor } from "./brothel.js";
import { narrateBeat } from "../../app/hooks/narrativeBeat.js";
import { canInviteToDual } from "../../domain/rules/prompt/companionDualPrompt.js";

const baseChar = {
  money: 300, hp: [50, 100], special: { 根骨: 5, 悟性: 5, 体魄: 5, 魅力: 5, 智谋: 5, 身法: 5, 气运: 5 },
  conditions: [{ name: "寒噤", untilTurn: 999, negative: true }],
};
const lamu = { name: "拉姆曲珍", id: "resident_lamuquzhen" };
const liu = { name: "柳含烟", id: "resident_liuhanyan" };

function stateIn(buildingId, npcs = [], over = {}) {
  return {
    char: { ...baseChar, ...(over.char || {}) },
    skills: {},
    inv: [],
    flags: over.flags || [],
    time: 500,
    pot: 0,
    varTree: over.varTree || {},
    room: { name: "天都镇", buildingId, npcs },
    questProgress: {},
    world: {},
    ...over.spread,
  };
}

describe("① 叙事先行闸：预裁重裁同一道闸，闸不过零落账", () => {
  it("建筑不对/人不在/钱不够 → changes 为空对象（narrateBeat 不落账）", () => {
    // 建筑不对：在迎客花厅点药浴
    const wrong = handleVenueService(stateIn("brothel_tiandu_huachi", [lamu]), "huachi_bath");
    expect(wrong.ok).toBe(false);
    expect(Object.keys(wrong.changes)).toHaveLength(0);
    // 人不在：汤池里没有拉姆曲珍
    const absent = handleVenueService(stateIn("bath_tiandu_huachi", []), "huachi_bath");
    expect(absent.ok).toBe(false);
    expect(absent.reason).toBe("npc_absent");
    // 钱不够：30 两点 35 两药浴
    const poor = handleVenueService(stateIn("bath_tiandu_huachi", [lamu], { char: { money: 30 } }), "huachi_bath");
    expect(poor.ok).toBe(false);
    expect(poor.reason).toBe("money_short");
    expect(Object.keys(poor.changes)).toHaveLength(0);
  });

  it("过闸全账：药浴 35 两扣银/气血回满/根骨 flag/寒噤清除/拉姆曲珍好感", () => {
    const res = handleVenueService(stateIn("bath_tiandu_huachi", [lamu]), "huachi_bath");
    expect(res.ok).toBe(true);
    expect(res.price).toBe(35);
    expect(res.changes.char.money).toBe(265);
    expect(res.changes.char.hp[0]).toBe(res.changes.char.hp[1]); // 回满
    expect(res.changes.flags.some((f) => f.startsWith("buff_根骨+2_untilturn_"))).toBe(true);
    expect((res.changes.char.conditions || []).some((c) => c.name === "寒噤")).toBe(false);
    expect(res.changes.varTree?.角色?.["拉姆曲珍"]?.好感度).toBeGreaterThan(0);
    // 提示词外置 copy、绝不进正文——settle/innerSettle 都是【已定硬账】提示词形状
    expect(res.settle).toContain("【已定硬账");
    expect(res.innerSettle).toContain("【已定硬账");
  });

  it("huachi_vip 8 折与 huanhua_comb 置 vip 旗", () => {
    const vip = handleVenueService(stateIn("brothel_tiandu_huachi", [], { flags: ["huachi_vip"] }), "huachi_song");
    expect(vip.price).toBe(12); // 15*0.8
    const comb = handleVenueService(stateIn("brothel_jinguan_huanhua", []), "huanhua_comb");
    expect(comb.ok).toBe(true);
    expect(comb.price).toBe(200);
    expect(comb.changes.flags).toContain("huanhua_vip_patron");
  });
});

describe("② 双通道同源：打字 facts 与面板 changes 扣银/回血/buff/好感一致", () => {
  it("typing huachi_bath 签出的 facts 与面板同账", () => {
    const st = stateIn("bath_tiandu_huachi", [lamu]);
    const panel = handleVenueService(st, "huachi_bath");
    const facts = [];
    const notes = [];
    let fid = 0;
    const J = {
      envelope: {
        char: st.char, skills: st.skills, inv: st.inv, flags: st.flags,
        time: st.time, varTree: st.varTree, npcs: [lamu],
        roomName: "天都镇", innerRoomName: "白石花汤池", buildingId: "bath_tiandu_huachi",
      },
      facts, notes, nextFactId: () => `f${++fid}`,
      money: { run: st.char.money },
    };
    handleVenueServiceTyping(J, { venueServiceKey: "huachi_bath", kind: "free_act" });
    // 银两：typing -35 与面板 -35 一致
    const moneyFact = facts.find((f) => f.op === "CHANGE_VITALS_SILVER" && f.moneyDelta);
    expect(moneyFact.moneyDelta).toBe(-(st.char.money - panel.changes.char.money));
    expect(moneyFact.moneyDelta).toBe(-35);
    // 回血：面板回满差额 = typing hpDelta
    const hpFact = facts.find((f) => f.hpDelta);
    const panelHpGain = panel.changes.char.hp[0] - st.char.hp[0];
    expect(hpFact.hpDelta).toBe(panelHpGain);
    // buff：根骨+2 同额同长
    const buffFact = facts.find((f) => f.op === "APPLY_CONDITION" && f.attr === "根骨");
    expect(buffFact.val).toBe(2);
    expect(buffFact.durationTurns).toBe(60);
    // 好感：拉姆曲珍 +2 同额
    const affFact = facts.find((f) => f.op === "MUTATE_SOCIAL" && f.npc === "拉姆曲珍");
    expect(affFact.affectionDelta).toBe(2);
    // 定案单提示词注入 envelope
    expect(J.envelope.venueServiceSettle?.settle).toContain("【已定硬账");
  });

  it("银两不足 typing 直接拒决，不回退 free_act", () => {
    const facts = [];
    const notes = [];
    const J = {
      envelope: {
        char: { ...baseChar, money: 10 }, inv: [], flags: [], time: 500, varTree: {},
        npcs: [lamu], roomName: "天都镇", innerRoomName: "白石花汤池", buildingId: "bath_tiandu_huachi",
      },
      facts, notes, nextFactId: () => "f1",
      money: { run: 10 },
    };
    handleVenueServiceTyping(J, { venueServiceKey: "huachi_bath", kind: "free_act", outcome: "破费" });
    expect(facts).toHaveLength(0); // 零签发——绝无破费 fallback
    expect(notes.join("")).toContain("拒决");
    expect(notes.join("")).toContain("35");
  });
});

describe("③ narrateBeat 结构保证：AI 失败/空正文/闸不过零扣零发", () => {
  it("AI 失败 → 不落账，只一行 failText", async () => {
    const applied = [];
    const logs = [];
    const st = stateIn("bath_tiandu_huachi", [lamu]);
    await narrateBeat({
      addLog: (l) => logs.push(...l),
      adjudicate: () => settleBrothelService(st, "huachi_bath"),
      narrate: async () => ({ ok: false }),
      failText: "  天机暂阻",
      notYetText: "  办不成",
      apply: (r) => applied.push(r),
    });
    expect(applied).toHaveLength(0); // 零落账
    expect(logs.some((l) => l.text.includes("天机暂阻"))).toBe(true);
  });

  it("闸不过（人走了）→ 不落账，notYetText", async () => {
    const applied = [];
    const logs = [];
    const st = stateIn("bath_tiandu_huachi", []); // 人不在
    await narrateBeat({
      addLog: (l) => logs.push(...l),
      adjudicate: () => settleBrothelService(st, "huachi_bath"),
      narrate: async () => ({ ok: true, narrated: true }),
      failText: "  天机暂阻",
      notYetText: "  这会子办不成",
      apply: (r) => applied.push(r),
    });
    expect(applied).toHaveLength(0);
    expect(logs.some((l) => l.text.includes("办不成"))).toBe(true);
  });

  it("AI 成功 → 重裁落账一次且 settle/innerSettle 可剥离不二次派发", async () => {
    const applied = [];
    const st = stateIn("bath_tiandu_huachi", [lamu]);
    const strip = (r) => { const { settle, innerSettle, ...rest } = r; return rest; };
    await narrateBeat({
      addLog: () => {},
      adjudicate: () => settleBrothelService(st, "huachi_bath"),
      narrate: async () => ({ ok: true, narrated: true }),
      failText: "x", notYetText: "y",
      apply: (post) => applied.push(strip(post)),
    });
    expect(applied).toHaveLength(1);
    expect(applied[0].settle).toBeUndefined(); // 剥离——applyResult 不再二次派发叙事
    expect(applied[0].changes.char.money).toBe(265);
  });
});

describe("④ 双修资格：canInviteToDual 双通道一致，forbidden 硬锁", () => {
  it("无亲密配置/forbidden 剔除；有配置未过线仍可点（清谈态）", () => {
    expect(canInviteToDual({ intimacy: { forbidden: true } }, 99)).toBe(false);
    expect(canInviteToDual({}, 99)).toBe(false); // 无配置
    expect(canInviteToDual({ intimacy: { threshold: 50, style: "x" } }, 10)).toBe(true); // 未过线也可邀
    expect(canInviteToDual({ intimacy: { threshold: 50, style: "x" } }, 60)).toBe(true);
  });

  it("双修闸：过线全账（pot+35/回血/同契 buff/日冷却），未过线半价零回血零 buff", () => {
    const profile = { intimacy: { threshold: 30, style: "x" } };
    const stOpen = stateIn("bath_tiandu_huachi", [lamu], { varTree: { 角色: { 测试伴: { 好感度: 50 } } } });
    const open = handleVenueService(stOpen, "huachi_companion_dual", { companionName: "测试伴", companionProfile: profile });
    expect(open.ok).toBe(true);
    expect(open.price).toBe(48);
    expect(open.receipt.gateUnlocked).toBe(true);
    expect(open.receipt.actualPotDelta).toBe(35);
    expect(open.receipt.hpRestored).toBe(true);
    expect(open.changes.flags.some((f) => f.startsWith("buff_根骨+2_untilturn_"))).toBe(true);
    // 未过线：半价 24、零回血、零 buff、零 pot
    const stLocked = stateIn("bath_tiandu_huachi", [lamu], { varTree: { 角色: { 测试伴: { 好感度: 5 } } } });
    const locked = handleVenueService(stLocked, "huachi_companion_dual", { companionName: "测试伴", companionProfile: profile });
    expect(locked.ok).toBe(true);
    expect(locked.price).toBe(24);
    expect(locked.receipt.gateUnlocked).toBe(false);
    expect(locked.receipt.hpRestored).toBe(false);
    expect(locked.receipt.actualPotDelta).toBe(0);
    expect(locked.changes.flags.some((f) => f.startsWith("buff_"))).toBe(false);
    // forbidden：闸死
    const nope = handleVenueService(stOpen, "huachi_companion_dual", { companionName: "测试伴", companionProfile: { intimacy: { forbidden: true } } });
    expect(nope.ok).toBe(false);
    expect(nope.reason).toBe("forbidden");
  });

  it("双修日冷却：当日已修拒决", () => {
    const profile = { intimacy: { threshold: 30 } };
    const st = stateIn("bath_tiandu_huachi", [lamu], {
      varTree: { 角色: { 测试伴: { 好感度: 50 } } },
      spread: { world: { lastHuachiDualDay: Math.floor(500 / 100) } },
    });
    const res = handleVenueService(st, "huachi_companion_dual", { companionName: "测试伴", companionProfile: profile });
    expect(res.ok).toBe(false);
    expect(res.reason).toBe("daily_cooldown");
  });
});

describe("⑤ 浣花舫情报与传闻抽取", () => {
  it("huanhua_intel 全账：40 两、柳含烟在场闸、传闻入提示词", () => {
    const st = stateIn("inn_jinguan_jiangsha", [liu]);
    const rumor = pickHuanhuaIntelRumor(st);
    expect(typeof rumor).toBe("string");
    expect(rumor.length).toBeGreaterThan(10);
    const res = handleVenueService(st, "huanhua_intel", { rumorText: rumor, intelWin: true });
    expect(res.ok).toBe(true);
    expect(res.price).toBe(40);
    expect(res.innerSettle).toContain(rumor);
    expect(res.innerSettle).toContain("胜出获赠香帕");
  });

  it("prepareBrothelService 面板预检不做任何落账", () => {
    const st = stateIn("bath_tiandu_huachi", [lamu]);
    const pre = prepareBrothelService(st, "huachi_bath");
    expect(pre.buildingOk).toBe(true);
    expect(pre.npcOk).toBe(true);
    expect(pre.moneyOk).toBe(true);
    expect(st.char.money).toBe(300); // 纯预检，分毫未动
  });
});
