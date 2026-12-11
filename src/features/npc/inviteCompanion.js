import { isNpcAngry } from "../../domain/rules/combat/stealSystem.js";
import { appeaseAngryNpc } from "./anger.js";
import { companionInviteBlock, companionKeyByName, unlockImportedCompanion, unlockPanda, unlockPearl, unlockSnowLeopard, unlockSuTang } from "../../domain/rules/companion/companion.js";
import { setCompanionDescForm } from "../../domain/rules/companion/companionForms.js";
import { getCompanionProfile } from "../../domain/data/npc/companionProfiles.js";
import { markNpcAsKnown as markNpcKnown } from "../../domain/rules/npc/npcAwareness.js";
import { removeNpc } from "../../domain/rules/npc/roomNpcs.js";
import { SNOW_QUEST_ID, SNOW_INVITED } from "../../domain/rules/quests/snowLeopardQuest.js";
import { createQuestProgress } from "../../domain/rules/quests/questEngine.js";
import { npcBusyInQuest } from "./ocRecruit.js";
import { systemAffectionPin, hasNoAffectionTrack } from "../../domain/rules/state/affection.js";
import { AFFECTION_RULES } from "../../domain/rules/state/fields.js";
import { writePath } from "../../domain/rules/state/applyWrite.js";

export function inviteCompanion(state, npc, ctx = {}) {
  if (!npc) return { logs: [{ t: "err", text: "  此地没有这位人物。" }] };
  if (isNpcAngry(state.varTree, npc.name)) return appeaseAngryNpc(state, npc, { kind: "invite" });
  // 撞车守卫：出现在进行中任务链 giver/打手名单的 NPC 不可邀走——OC 散人天然通过
  const busyQuest = npcBusyInQuest(state, npc.name);
  if (busyQuest) return { logs: [{ t: "sys", text: `  ${npc.name}眼下有事缠身（${busyQuest}），不便同行。` }] };
  const key = companionKeyByName(npc.name);
  let companionState = state.companionState || {};
  if ((key === "snowLeopard" || key === "panda" || key === "suTang") && companionState[key]?.unlocked) return {};
  const trustBlock = companionInviteBlock(state.flags, npc.name);
  if (trustBlock) return { logs: [{ t: "sys", text: trustBlock }] };
  const now = ctx.getNow?.() ?? Date.now();
  if (key === "snowLeopard") companionState = unlockSnowLeopard(companionState, { now });
  else if (key === "pearl") companionState = unlockPearl(companionState, { now });
  else if (key === "panda") companionState = unlockPanda(companionState);
  else if (key === "suTang") companionState = unlockSuTang(companionState, { now });
  else if (npc.imported) companionState = unlockImportedCompanion(companionState, npc);
  else return {};

  const rawProfile = key ? getCompanionProfile(key) : null;
  const profile = rawProfile?.beastName ? rawProfile : null;
  if (profile) setCompanionDescForm(profile.key, "human");
  const knownName = profile?.beastName || npc.name;

  return {
    changes: {
      companionState,
      ...(profile ? {
        flags: (f) => [...new Set([
          ...f,
          ...(key === "snowLeopard" ? [SNOW_INVITED] : []),
          profile.humanFormFlag,
        ])],
      } : {}),
      ...(key === "snowLeopard" ? {
        questProgress: (p) => ({ ...p, [SNOW_QUEST_ID]: { ...(p?.[SNOW_QUEST_ID] || createQuestProgress(SNOW_QUEST_ID, now)), status: "completed", currentStageIndex: 2, completedAt: now } }),
      } : {}),
      varTree: (prev) => {
        let tree = markNpcKnown(prev || {}, knownName);
        if (profile) {
          tree = writePath(tree, ["角色", profile.beastName, "化形人名"], profile.humanName);
          tree = writePath(tree, ["角色", profile.beastName, "形态"], "人形");
          tree = writePath(tree, ["角色", profile.beastName, "已化形"], true);
          return systemAffectionPin(tree, profile.beastName, AFFECTION_RULES.companion.example).tree;
        }
        // WO-16B：同行情谊钉初始好感 deterministic；兽类/无好感轨道跳过。
        if (hasNoAffectionTrack(npc)) return tree;
        return systemAffectionPin(tree, npc.name, AFFECTION_RULES.companion.example).tree;
      },
      room: (prev) => ({
        ...prev,
        npcs: removeNpc(
          prev.npcs,
          (entry) => (entry.name === npc.name || (profile && profile.aliases.includes(entry.name)))
            && (entry.companionCandidate || entry.imported),
        ),
      }),
    },
    ...(profile ? {
      logs: [{ t: "sys", text: `  灵光流转间，${profile.beastName}褪去兽身化作人形女子「${profile.humanName}」同行。` }],
    } : {}),
    settle: `向${npc.name}伸出手，郑重邀${inviteePronoun(npc)}同行`,
    settleOptions: {
      settleNpc: npc.name,
      settleKind: "companion_invite",
      settleBeast: !!npc.beast,
      ...(profile ? {
        companionKey: profile.key,
        firstTransform: true,
        humanName: profile.humanName,
        beastName: profile.beastName,
      } : {}),
    },
  };
}

// 邀同行的代词：兽称「它」，人按性别称「她」「他」，性别不明称「其」
export function inviteePronoun(npc) {
  if (npc?.beast || npc?.gender === "雄" || npc?.gender === "雌") return "它";
  if (npc?.gender === "女") return "她";
  if (npc?.gender === "男") return "他";
  return "其";
}
