// PR #967 Review：随从赴约期间收到的礼物不随散约丢失。
// 驻守白栖雪被约会放进灶房（companionNpcEntry 临时副本，带 rendezvousId）——
//   直接送礼（giftNpc → itemDelivery）与判官结算送礼（materializeFacts TRANSFER_ITEM）都写进随从花名册；
//   散约撤副本时，副本身上若还有花名册没有的现场礼物（旧状态）按多重集差归并回花名册，不重复复制；房间副本彻底清除。
import { describe, expect, it } from "vitest";
import { runRendezvous } from "./rendezvous.js";
import { giftNpc } from "../npc/exchange.js";
import { materializeFacts } from "../../domain/rules/effects/materializeFacts.js";
import { locateRecipient } from "../../domain/rules/npc/itemDelivery.js";

const KEY = "snowLeopard";
const OLD = { id: "it_old_comb", name: "旧木梳", category: "misc", quality: "白" };
const RDV = { id: "rb", npcName: "白栖雪", district: "鱼定村", inner: "灶房", sentAt: 0, arriveAt: 10, leaveAt: 34, status: "pending", kind: "invite", questId: "comp_quest_baiqixue" };
const apply = (s, r) => {
  if (!r) return s;
  const next = { ...s };
  for (const [k, v] of Object.entries(r.changes || {})) next[k] = typeof v === "function" ? v(s[k]) : (v && typeof v === "object" && typeof v.apply === "function" ? v.apply(s) : v);
  return next;
};
const start = () => ({
  time: 10, room: { name: "鱼定村", npcs: [], items: [] }, innerRoomName: "灶房", roomCache: {},
  inv: [{ id: "it_jade", name: "雪线玉坠", category: "accessory", quality: "蓝" }],
  char: { name: "主角", money: 10, special: {} }, flags: [], questProgress: {},
  companionState: { [KEY]: { unlocked: true, active: false, stationed: { at: "鱼定村" }, form: "human", label: "白栖雪", data: { name: "雪豹", humanName: "白栖雪", carriedItems: [OLD] } } },
  varTree: { 世界: { 约会: [RDV] }, 角色: {} },
});
const meet = () => apply(start(), runRendezvous(start(), { roomMap: {} }));
const end = (s) => { const t = { ...s, time: 34 }; return apply(t, runRendezvous(t, { roomMap: {} })); };
const roster = (s) => s.companionState[KEY].data.carriedItems;

describe("随从赴约期间送礼", () => {
  it("赴约副本在场：交付路径认作随从花名册", () => {
    const s = meet();
    const copy = s.room.npcs.find((n) => n.id === KEY);
    expect(copy).toMatchObject({ rendezvousId: "rb" });
    expect(locateRecipient(s, copy.name)).toEqual({ kind: "companion", key: KEY });
  });
  it("直接送礼：礼进花名册；散约后仍在、只一份，旧物不重复，房间副本已清", () => {
    let s = meet();
    const copy = s.room.npcs.find((n) => n.id === KEY);
    s = apply(s, giftNpc(s, copy, s.inv[0]));
    expect(s.inv.some((it) => it.name === "雪线玉坠")).toBe(false);
    expect(roster(s).filter((it) => it.name === "雪线玉坠")).toHaveLength(1);
    const after = end(s);
    expect(after.varTree.世界.约会[0].status).toBe("done");
    expect(after.room.npcs.some((n) => n.id === KEY || n.rendezvousId === "rb")).toBe(false);
    expect(roster(after).filter((it) => it.name === "雪线玉坠")).toHaveLength(1);
    expect(roster(after).filter((it) => it.id === OLD.id)).toHaveLength(1);
  });
  it("判官结算送礼（TRANSFER_ITEM）：同样写进花名册补丁，不进房间副本", () => {
    const s = meet();
    const copy = s.room.npcs.find((n) => n.id === KEY);
    const out = materializeFacts(s, [{ id: "FG1", op: "TRANSFER_ITEM", itemId: "it_jade", from: "player", to: copy.name }], {});
    const patch = out.patches.find((p) => p.path.join(".") === `companionState.${KEY}.data.carriedItems`);
    expect(patch).toBeTruthy();
    expect(patch.value([OLD]).map((it) => it.id)).toEqual([OLD.id, "it_jade"]);
    expect((out.changes.room?.npcs || []).find((n) => n.id === KEY)?.carriedItems?.some((it) => it.id === "it_jade")).toBeFalsy();
  });
  it("兜底旧状态：副本身上已有现场礼物（花名册里没有）→ 散约归并回花名册，不重复复制已有物件", () => {
    let s = meet();
    const GIFT = { id: "it_legacy_gift", name: "雪莲花", category: "misc", quality: "绿", gift: true };
    s = { ...s, room: { ...s.room, npcs: s.room.npcs.map((n) => (n.id === KEY ? { ...n, carriedItems: [...(n.carriedItems || []), GIFT] } : n)) } };
    const after = end(s);
    expect(after.room.npcs.some((n) => n.id === KEY)).toBe(false);
    expect(roster(after).map((it) => it.id)).toEqual([OLD.id, GIFT.id]);
  });
});
