// LORE-1c：赛场边跨界换物——纯判门与原子结算（domain 层）。
// 设计稿 §3.4：身怀紫/红神兵，厨道人物以传世锅具/★奇珍求置换（神兵换奇物）。
// 铁律：对手须名册真实 NPC；易物双方物件均须名录已有；原子交换——物物守恒、银两不动不负债；
// 每 NPC 一单终局（ai:false 账本防复刷）；AI 只叙事，失败零状态。
import { resolveNpcById, resolveNpcIdByName } from "../npc/resolveNpcById.js";
import { CATALOG, makeItemSmart } from "../../data/items/catalog.js";
import { makeItem } from "../economy/equipment.js";

// 换物名册：want=玩家神兵品阶门槛，give=名录已有物件名（守卫测试锁真实性）。
// 厨侠全为踢馆名册/常驻表真实人物（测试锁 resolveNpcById 命中）。
export const SWAP_OFFERS = Object.freeze([
  Object.freeze({ npcName: "孟三娘", give: "孟记熟铁炒锅", wantQuality: ["紫", "红"],
    hint: "女铁匠盯上你腰间的神兵——好钢难得，她愿拿自家打的熟铁炒锅换。" }),
  Object.freeze({ npcName: "阿姆曲珍", give: "熊山陶炖罐", wantQuality: ["紫", "红"],
    hint: "熊山屠婆看中了你的兵刃，愿以十年老汤的陶炖罐相换。" }),
  Object.freeze({ npcName: "谢竹溪", give: "竹编蒸笼（三层）", wantQuality: ["红"],
    hint: "煎铛书生只对传世红兵动心——三层竹蒸笼是他压箱的诚意。" }),
]);

export const swapLedgerOf = (state) => state?.varTree?.世界?.跨界换物 || {};

const catalogHas = (name) => CATALOG.some((e) => e.name === name);

// 玩家背包里可押的神兵：weapon 且品阶达标
export function swappableWeaponOf(inv, qualities) {
  return (inv || []).find((it) => typeof it === "object" && it?.category === "weapon"
    && qualities.includes(it?.quality) && !it?.equipped) || null;
}

export function offerOfNpc(npc) {
  return SWAP_OFFERS.find((o) => o.npcName === npc?.name) || null;
}

// 判门：真实 NPC+在场由调用链同管（抄录同闸），此处锁名册/货色/持兵/复刷
export function gateCrossSwap(state, npc) {
  if (!npc?.name || !resolveNpcById(npc.id || resolveNpcIdByName(npc.name) || npc.name)) {
    return { pass: false, refuse: "  此地没有这位人物。" };
  }
  const offer = offerOfNpc(npc);
  if (!offer) return { pass: false, refuse: `  ${npc.name}对你的兵刃没有兴趣。` };
  if (!catalogHas(offer.give)) return { pass: false, refuse: "  对方答应的东西拿不出来。" }; // 结构性不应命中，测试锁
  if (swapLedgerOf(state)[npc.name]) {
    return { pass: false, refuse: `  ${npc.name}已经与你换过一回了——好聚好散，莫再纠缠。` };
  }
  const weapon = swappableWeaponOf(state.inv, offer.wantQuality);
  if (!weapon) {
    return { pass: false, refuse: `  ${npc.name}想要的是紫/红神兵——你身上没有拿得出手又舍得放手的。` };
  }
  return { pass: true, offer, weapon };
}

// 原子结算：神兵出包、易物入包、账本记名——物物守恒、银两不动。
export function adjudicateCrossSwap(state, npc) {
  const gate = gateCrossSwap(state, npc);
  if (!gate.pass) return { logs: [{ t: "sys", text: gate.refuse }], kind: "blocked" };
  const { offer, weapon } = gate;
  const moneyBefore = state.char?.money || 0;
  return {
    kind: "adjudicated",
    changes: {
      inv: (prev) => {
        const out = (prev || []).filter((it) => it !== weapon && it?.name !== weapon.name);
        const goods = makeItemSmart({ name: offer.give }, makeItem);
        goods.swappedFrom = npc.name;
        return [...out, goods];
      },
      varTree: (prev) => {
        const next = { ...(prev || {}) };
        next.世界 = { ...(next.世界 || {}) };
        next.世界.跨界换物 = { ...(next.世界.跨界换物 || {}), [npc.name]: { gave: weapon.name, got: offer.give, day: Math.floor(Number(state?.time || 0) / 24) } };
        return next;
      },
    },
    logs: [
      { t: "sys", text: `  「${weapon.name}」易「${offer.give}」——两讫，银两未动分毫。` },
    ],
    narrationPrompt: `${npc.name}看中了玩家身上的「${weapon.name}」（${weapon.quality}品神兵），提出以「${offer.give}」置换。玩家应允，两人当场验货两讫。请写这场以物易物的场面——${offer.hint}`,
    moneyCheck: moneyBefore, // 测试锚点：结算前后银两不变
  };
}
