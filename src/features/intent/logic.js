// 行动识别通过系统闸门后，每个原子步骤落到现有功能逻辑上（与点按钮走同一套实现）。
// 单步行动保留原功能的结算叙事；复合行动去掉逐步结算，由一次合并叙事统一描写。
import { ACTION_KINDS, SILVER, UNEQUIP_RE, itemNameOf, visibleNpcs } from "../../domain/rules/intent/actionKinds.js";
import { giftNpc, giftSilver, learnNpcSkill, stealFromNpc } from "../npc/logic.js";
import { followingCompanionKey, companionNpcEntry } from "../../domain/rules/companion/companion.js";
import { appeaseAngryNpc } from "../npc/anger.js";
import { inviteCompanion } from "../npc/inviteCompanion.js";
import { adjudicateTomeCopy } from "../npc/tomeCopy.js";
import { adjudicateTomeUnity } from "../../domain/rules/lore/tomeUnity.js";
import { adjudicateCrossSwap } from "../../domain/rules/lore/crossSwap.js";
import { consumeItem, pickGroundItem } from "../items/logic.js";
import { recipeByResult, probeCellarDown, settleCellarDown, harvestableTanks, probeCellarUp, settleCellarUp, CELLAR_RECIPES } from "../../domain/rules/kitchen/cellarBrewing.js";
import { compostSpoiled } from "../../domain/rules/economy/spoilage.js";
import { getGroundItems } from "../../domain/rules/map/groundScope.js";

export function findStepNpc(state, step) {
  const local = visibleNpcs(state).find((npc) => npc.name === step.target);
  if (local) return local;
  // D6 Review 修：跟随同伴（含非出战位）就在玩家身边、判官/听意名单里可见，
  // 执行链也按 buildPresence 同口径找得到——否则「跟非出战同伴切磋」被接受后
  //  deferred 处理器在 room.npcs 里找不到人，切磋确认永远不开。
  const ckey = followingCompanionKey(state?.companionState, step.target);
  return ckey ? companionNpcEntry(state.companionState, ckey, { party: true }) : null;
}

// id 优先寻址（WO-16F-F2a Review 修）：同名两件并存时，带 itemId 的步骤必须命中
// 编号指定的那个副本，按名第一件会错杀/错穿/错捡。无 id 的老调用退回按名第一件。
// 三态寻址（抽核 blocker 修）：id 命中且名匹配→按 id；id 不存在→按名；
// id 命中但名不符→mismatch 绝不 fallback（否则字符串按名仍会动错物）。
export function findInvItem(state, name, id) {
  if (id) {
    const byId = (state.inv || []).find((entry) => typeof entry === "object" && entry?.id === id);
    if (byId) return { item: itemNameOf(byId) === name ? byId : null, mismatch: itemNameOf(byId) !== name };
  }
  return { item: (state.inv || []).find((entry) => itemNameOf(entry) === name) || null, mismatch: false };
}

function findGroundItem(state, name, id) {
  if (id) {
    const byId = getGroundItems(state).find((entry) => typeof entry === "object" && entry?.id === id);
    if (byId) return { item: itemNameOf(byId) === name ? byId : null, mismatch: itemNameOf(byId) !== name };
  }
  return { item: getGroundItems(state).find((entry) => itemNameOf(entry) === name) || null, mismatch: false };
}

// 立即结算类步骤（送礼/学艺/用物品/偷窃/邀同行/平息/拾取/装备）；切磋、购买、移动需要交互或走路，由调用方在叙事后接上原有入口。
// 原话排除判定（Review：「不要糯米甜酒」不能把被排除的名当兜底命中）：
// 名字每次出现都紧跟在否定词（不要/别/莫/勿/甭）后 6 字内 → 视为被玩家明确排除。
function excludedByText(text, name) {
  if (!text || !name) return false;
  let idx = -1;
  let any = false;
  let allNegated = true;
  while ((idx = text.indexOf(name, idx + 1)) >= 0) {
    any = true;
    const before = text.slice(Math.max(0, idx - 8), idx);
    if (!/(不要(?!了|忘)|(?<![特分告区个性])别(?!了|忘|客气)|莫(?!忘)|勿(?!忘)|甭)[^，。,.]{0,6}$/.test(before)) allNegated = false;
  }
  return any && allNegated;
}

export function stepEffect(state, step) {
  const npc = findStepNpc(state, step);
  switch (step.kind) {
    case ACTION_KINDS.GIFT:
      return step.item === SILVER ? giftSilver(state, npc, step.amount) : giftNpc(state, npc, findInvItem(state, step.item).item);
    case ACTION_KINDS.LEARN: return learnNpcSkill(state, npc);
    case ACTION_KINDS.USE_ITEM: {
      const found = findInvItem(state, step.item, step.itemId);
      if (found.mismatch) return { logs: [{ t: "err", text: `  找不到「${step.item}」（名/号矛盾，未动他物）。` }] };
      return consumeItem(state, found.item);
    }
    case ACTION_KINDS.STEAL: return stealFromNpc(state, npc);
    case ACTION_KINDS.COPY_TOME: return adjudicateTomeCopy(state, npc, { text: step.text });
    case ACTION_KINDS.UNIFY_TOME: return adjudicateTomeUnity(state);
    case ACTION_KINDS.SWAP_GOODS: return adjudicateCrossSwap(state, npc, { text: step.text || "" });
    case ACTION_KINDS.INVITE: return inviteCompanion(state, npc);
    case ACTION_KINDS.APPEASE: {
      const result = appeaseAngryNpc(state, npc, { kind: "apologize", detail: step.text || "" });
      // 玩家原话随 settleOptions 传进裁决段，软结算判断「说得够不够诚意」才有据可依。
      if (step.text) result.settleOptions = { ...result.settleOptions, attempt: step.text };
      return result;
    }
    case ACTION_KINDS.PICKUP: {
      const found = findGroundItem(state, step.item, step.itemId);
      if (found.mismatch) return { logs: [{ t: "err", text: `  找不到「${step.item}」（名/号矛盾，未动他物）。` }] };
      return pickGroundItem(state, found.item || step.item);
    }
    case ACTION_KINDS.BREW_DOWN: {
      // COOK-7A 下坛：按产物名反查配方（判官链 item 常为空——兜底扫原话里的成品名），地点/料/蒸馏器闸全在 probe——拒绝零状态。
      // item 无效/为「无」时兜底扫原话——仅当原话唯一命中一个成品名才采纳：
      // 「不要糯米甜酒，要青稞黄酒」这类多名单（含玩家明确排除的）一律不兜，拒绝零状态。
      const scanHits = CELLAR_RECIPES.filter((r) => (step.text || "").includes(r.result) && !excludedByText(step.text, r.result));
      const recipe = recipeByResult(step.item) || (scanHits.length === 1 ? scanHits[0] : null);
      if (!recipe) return { logs: [{ t: "err", text: `  没听说过「${step.item}」这个酿法。` }] };
      const probe = probeCellarDown(state, { recipeId: recipe.id });
      if (!probe.pass) return { logs: [{ t: "err", text: `  ${probe.refuse}` }] };
      return settleCellarDown(state, { recipeId: recipe.id });
    }
    case ACTION_KINDS.BREW_UP: {
      // COOK-7A 起坛：按产物名找最老一坛到期坛，地点/到期闸在 probe——拒绝零状态。
      const upScan = [...new Set(harvestableTanks(state).filter((tk) => (step.text || "").includes(tk.result) && !excludedByText(step.text, tk.result)).map((tk) => tk.result))];
      const hit = harvestableTanks(state).find((tk) => tk.result === step.item)
        || (upScan.length === 1 ? harvestableTanks(state).find((tk) => tk.result === upScan[0]) : null);
      if (!hit) return { logs: [{ t: "err", text: `  窖里没有到期的「${step.item || "酒"}」。` }] };
      const probe = probeCellarUp(state, { tankId: hit.tankId });
      if (!probe.pass) return { logs: [{ t: "err", text: `  ${probe.refuse}` }] };
      return settleCellarUp(state, { tankId: hit.tankId });
    }
    case ACTION_KINDS.COMPOST: {
      // 沤肥（COOK-8）：itemId 优先寻址（同名两件不错副本，与 equip 同模），
      // 无 id 退同名第一件——走 spoilage 域地点闸+账；
      // 没馊/不在溪边小屋/找不到一律零状态（err 行事实，不预制正文）。
      const inv = state.inv || [];
      let idx = -1;
      if (step.itemId) {
        idx = inv.findIndex((it) => typeof it === "object" && it?.id === step.itemId && itemNameOf(it) === step.item);
      }
      if (idx < 0) idx = inv.findIndex((it) => itemNameOf(it) === step.item);
      if (idx < 0) return { logs: [{ t: "err", text: `  背包里没有「${step.item}」。` }] };
      const res = compostSpoiled(state, idx);
      if (!res) return { logs: [{ t: "err", text: `  「${step.item}」还馊不到沤肥的时候，或此地埋不得。` }] };
      return res;
    }
    case ACTION_KINDS.EQUIP: {
      const found = findInvItem(state, step.item, step.itemId);
      const item = found.mismatch ? null : found.item;
      if (!item?.id) return { logs: [{ t: "err", text: `  背包里没有${step.item || "这件装备"}。` }] };
      // 按原话定方向，不做盲目取反：「穿上已穿好的」不该反而脱下。
      const wantsOff = UNEQUIP_RE.test(step.text || "");
      return { changes: { inv: (inv) => inv.map((it) => (it?.id === item.id ? { ...it, equipped: !wantsOff } : it)) } };
    }
    default: return null;
  }
}

export const DEFERRED_KINDS = new Set([ACTION_KINDS.DUEL, ACTION_KINDS.BUY, ACTION_KINDS.MOVE]);

export function withoutSettle(result) {
  if (!result) return result;
  const { settle: _settle, settleOptions: _settleOptions, ...rest } = result;
  return rest;
}
