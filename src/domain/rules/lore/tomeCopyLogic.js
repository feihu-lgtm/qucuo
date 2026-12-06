// LORE-1 L1-b：借阅抄录纯判门与裁决（domain 层）——叙事先行通道（narrateBeat）：gate 纯裁 → AI 叙事 → 落账。
// 抄录只得研读资格事实（varTree.世界.天烹录抄录 ai:false），归属不变、不产生第二个卷册物件。
// 在场铁律：NPC 须与玩家同 district+innerRoom（roomNpcs/innerMap 同源在场判定），异地隔空拒。
// 真实代价：润笔 30 两 + 抄录耗时 6 时辰（settle 时 time 前推）；AI 失败/空正文零状态（钱/时辰/账本不变）。
import { SCROLL_IDS, tomeLedgerOf } from "./heavenlyTome.js";
import { tomeCopyFactOf } from "./tomeArts.js";
import { resolveNpcById, resolveNpcIdByName } from "../npc/resolveNpcById.js";
import { isNpcVisibleInInnerRoom } from "../map/innerMap.js";

export const TOME_COPY_COST = 30;   // 抄录润笔（银两）
export const TOME_COPY_HOURS = 6;   // 闭门誊抄耗时（时辰）

const SCROLL_NAMES = { shu: "《天烹录·蜀卷》", zang: "《天烹录·藏卷》", dian: "《天烹录·滇卷》" };

// 名实归一：room 条目缺 id 时按名册反查补齐（重名不命中则保持原样，校验自会拒）
function withResolvedId(npc) {
  if (!npc?.name || npc.id) return npc;
  const id = resolveNpcIdByName(npc.name);
  return id ? { ...npc, id } : npc;
}

// 找出该 NPC 按账本实名持有的卷
export function scrollHeldByNpc(state, npc) {
  const ledger = tomeLedgerOf(state?.varTree);
  return SCROLL_IDS.find((s) => ledger[s]?.holderId === (npc?.id || npc?.name) && ledger[s]?.holderKind === "npc") || null;
}

// 在场同源判定：与 runTurn/quest 交付同一套（room.npcs + innerMap 可见性）
export function isNpcPresentHere(state, npc) {
  if (!npc?.name) return false;
  return (state?.room?.npcs || []).some((n) => n?.name === npc.name
    && isNpcVisibleInInnerRoom(state?.room?.name, state?.innerRoomName, n));
}

// gateTomeCopy(state, npc)：纯判门。pass 时带 scroll；refuse 为系统事实行（非正文）。
export function gateTomeCopy(state, npc, text = "") {
  npc = withResolvedId(npc);
  if (!npc?.name || !resolveNpcById(npc.id || npc.name)) {
    return { pass: false, refuse: "  此地没有这位人物。" };
  }
  if (!isNpcPresentHere(state, npc)) {
    return { pass: false, refuse: `  ${npc.name}不在此处——抄卷须当面求借，隔空无缘。` };
  }
  const scroll = scrollHeldByNpc(state, npc);
  if (!scroll) return { pass: false, refuse: `  ${npc.name}身上没有可抄的卷册。` };
  if ((state.inv || []).some((it) => it?.scrollId === scroll)) {
    return { pass: false, refuse: "  卷已在你手中，何须再抄。" };
  }
  if (tomeCopyFactOf(state, scroll)) {
    return { pass: false, refuse: "  这卷你已经抄录过了，字字都在心里。" };
  }
  const money = state.char?.money || 0;
  if (money < TOME_COPY_COST) {
    return { pass: false, refuse: `  抄卷要备纸墨润笔${TOME_COPY_COST}两，你囊中羞涩。` };
  }
  // 点名卷册 mismatch 拒：玩家明言要抄某卷（蜀/藏/滇），与 NPC 实持不符不乱账
  // 点名卷册极性分析：「而是X」为正、「而非/不是/并非/而不是X」为负、裸提为正。
  // 只按正向点名裁决——正向点名含实持卷则过，点名他卷则拒，全否/未点名按实持。
  text = String(text || "");
  const KEY2SCROLL = { 蜀卷: "shu", 藏卷: "zang", 滇卷: "dian" };
  const SCROLL_NAMES = { shu: "《天烹录·蜀卷》", zang: "《天烹录·藏卷》", dian: "《天烹录·滇卷》" };
  const positives = new Set();
  const re = /(蜀卷|藏卷|滇卷)/g;
  let m;
  while ((m = re.exec(text)) !== null) {
    const pre = text.slice(Math.max(0, m.index - 3), m.index);
    const negated = !pre.endsWith("而是") && /(而非|而不是|不是|并非)$/.test(pre);
    if (!negated) positives.add(KEY2SCROLL[m[1]]);
  }
  if (positives.size && !positives.has(scroll)) {
    const missed = [...positives][0];
    return { pass: false, refuse: `  ${npc.name}身上并没有${SCROLL_NAMES[missed]}——他持的是另一卷。` };
  }
  return { pass: true, scroll };
}

// 预裁/重裁同此一闸：pass→FeatureResult（真实 changes+narrationPrompt 提示词事实），拒→无 changes。
// narrateBeat 通道：AI 写成且最新状态重裁仍过闸才 applyResult——AI 失败/空正文此结果永不落账。
export function adjudicateTomeCopy(state, npc, { text } = {}) {
  const gate = gateTomeCopy(state, npc, text);
  if (!gate.pass) return { logs: gate.refuse ? [{ t: "sys", text: gate.refuse }] : [], kind: "blocked" };
  const scroll = gate.scroll;
  const scrollName = SCROLL_NAMES[scroll];
  const money = state.char?.money || 0;
  const day = Math.floor(Number(state?.time || 0) / 24);
  return {
    kind: "adjudicated",
    scroll,
    npcName: npc.name,
    changes: {
      char: { ...state.char, money: money - TOME_COPY_COST },
      time: (prev) => (prev || 0) + TOME_COPY_HOURS,
      varTree: (prev) => {
        const next = { ...(prev || {}) };
        next.世界 = { ...(next.世界 || {}) };
        next.世界.天烹录抄录 = { ...(next.世界.天烹录抄录 || {}), [scroll]: { from: npc.name, day } };
        return next;
      },
    },
    logs: [
      { t: "stat", text: `  银两 ${money} → ${money - TOME_COPY_COST}` },
      { t: "sys", text: `  誊抄耗时六时辰，${scrollName}妙义已录——卷册原样奉还${npc.name}。` },
    ],
    // 提示词事实（AI 只据此写正文；系统永不直出这些字句）
    narrationPrompt: `玩家当面求借${npc.name}珍藏的${scrollName}，备了纸墨润笔三十两。${npc.name}应允借阅，玩家闭门誊抄六个时辰，逐字录下妙义，卷册原样奉还。请写这段求借与誊抄的场面——卷册归属不变，玩家所得只是抄本里的学问。`,
  };
}
