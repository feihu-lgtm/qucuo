// 「女眷一次卡」由玩家自己决定（小狐狸实测：正在调情却被自动烧卡、按「闺房被迫」扣 3 点）：
// 导入卡版本的人物回到名册原档门槛；只有明说用卡才亮；发出前该问才问。
import { describe, expect, it } from "vitest";
import { isTicketUseCommand, withCanonicalIntimacy } from "./intimacy.js";
import { intimacyGate } from "./intimacyGateLeaf.js";
import { TICKET_MARK, hasIntimateTicket, ticketPromptFor, withTicketMark } from "./intimateTicketPrompt.js";

const TICKET = { name: "女眷一次卡·不可拒绝" };
const imported = { name: "元朵朵", id: "imported_元朵朵" }; // 导入角色卡槽位：没有 intimacy / archetype

describe("名册原档补齐门槛", () => {
  it("导入卡版本的元朵朵回到原档 40，好感 47.5 已过线", () => {
    expect(intimacyGate(imported, 47.5).unlocked).toBe(false); // 旧口径掉回通用 60
    const npc = withCanonicalIntimacy(imported);
    expect(npc.intimacy.threshold).toBe(40);
    expect(intimacyGate(npc, 47.5).unlocked).toBe(true);
  });
  it("槽位自带的字段优先，不被原档覆盖；名册里没有的人原样返回", () => {
    expect(withCanonicalIntimacy({ name: "元朵朵", intimacy: { threshold: 70 } }).intimacy.threshold).toBe(70);
    const stranger = { name: "无名过客" };
    expect(withCanonicalIntimacy(stranger)).toBe(stranger);
  });
});

describe("明说用卡", () => {
  it("提到一次卡、亮卡、不可拒绝才算；寻常调情不算", () => {
    for (const t of ["我要用那个女眷一次卡了哦", "亮出那张卡", "（亮出「女眷一次卡·不可拒绝」）"]) expect(isTicketUseCommand(t)).toBe(true);
    for (const t of ["（轻轻抚上她的双乳，害羞地看着她）", "叫哥哥", "抱住她"]) expect(isTicketUseCommand(t)).toBe(false);
  });
  it("补亮卡的话：原话末尾补一句，已明说就不重复", () => {
    expect(withTicketMark("抱住她")).toBe(`抱住她${TICKET_MARK}`);
    expect(withTicketMark("用卡，抱住她")).toBe("用卡，抱住她");
    expect(isTicketUseCommand(withTicketMark("抱住她"))).toBe(true);
  });
});

describe("发出前问一声", () => {
  const base = { nsfwOn: true, inv: [TICKET], roomNpcs: [{ name: "苏唐", archetype: "gentle", intimacy: { threshold: 60 } }] };
  it("亲密举动 + 有卡 + 没到线 + 没明说：问", () => {
    // 设计稿#1114§4：弹问基准换本句层级门槛——亲吻是 1 级，gentle 60 锚折算 kiss=24（0.40×60）
    const hit = ticketPromptFor({ ...base, cmd: "抱住苏唐亲吻她", varTree: { 角色: { 苏唐: { 好感度: 10 } } } });
    expect(hit).toEqual({ npc: "苏唐", affection: 10, threshold: 24 });
    // 3 级实质仍按满档 60 判
    const hit3 = ticketPromptFor({ ...base, cmd: "把苏唐扑倒在床上求欢", varTree: { 角色: { 苏唐: { 好感度: 30 } } } });
    expect(hit3).toEqual({ npc: "苏唐", affection: 30, threshold: 60 });
    // 好感 25 过 1 级线亲吻不再弹（设计稿验收③同口径）
    expect(ticketPromptFor({ ...base, cmd: "抱住苏唐亲吻她", varTree: { 角色: { 苏唐: { 好感度: 25 } } } })).toBeNull();
  });
  it("到线了、没卡、不是亲密举动、已明说用卡、关了风月：都不问", () => {
    const vt = { 角色: { 苏唐: { 好感度: 10 } } };
    expect(ticketPromptFor({ ...base, cmd: "抱住苏唐亲吻她", varTree: { 角色: { 苏唐: { 好感度: 80 } } } })).toBeNull();
    expect(ticketPromptFor({ ...base, inv: [], cmd: "抱住苏唐亲吻她", varTree: vt })).toBeNull();
    expect(ticketPromptFor({ ...base, cmd: "苏唐，今天吃什么", varTree: vt })).toBeNull();
    expect(ticketPromptFor({ ...base, cmd: "亮卡，抱住苏唐亲吻她", varTree: vt })).toBeNull();
    expect(ticketPromptFor({ ...base, nsfwOn: false, cmd: "抱住苏唐亲吻她", varTree: vt })).toBeNull();
  });
  it("随行同伴也认得出，按原档门槛判：导入卡的元朵朵 47.5 已过线，不问", () => {
    const companionState = { imported_元朵朵: { unlocked: true, label: "元朵朵", data: imported } };
    const r = ticketPromptFor({ nsfwOn: true, inv: [TICKET], roomNpcs: [], companionState, cmd: "（轻轻抚上元朵朵的双乳）", varTree: { 角色: { 元朵朵: { 好感度: 47.5 } } } });
    expect(r).toBeNull();
    expect(hasIntimateTicket(["女眷一次卡·不可拒绝"])).toBe(true);
  });
});
