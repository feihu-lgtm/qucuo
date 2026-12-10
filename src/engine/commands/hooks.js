// Web 侧 hook → 命令 id 映射，作为注册表条目并入 COMMAND_REGISTRY：
// 每条 {id, hooks:{组名:[handler 名]}}，HOOK_COMMANDS 由此生成（旧 infra/commands.js
// 字面量的一对一搬运，handler→id 映射完全不变）。
export const HOOK_ENTRIES = [
  { id: "npcLook", hooks: { useScreenHandlers: ["handleNpcLook"] } },
  { id: "npcTalk", hooks: { useScreenHandlers: ["handleNpcTalk"] } },
  { id: "npcGift", hooks: { useScreenHandlers: ["handleNpcGift"] } },
  { id: "companionInvite", hooks: { useScreenHandlers: ["handleInviteCompanion", "handleRecruitNemesis", "handleOcRecruit", "handleStationCompanion", "handleRecallCompanion"] } },
  { id: "goldenEgg", hooks: { useScreenHandlers: ["handleGoldenEgg"] } },
  { id: "itemUseCollect", hooks: { useScreenHandlers: ["handleConsumeItem", "handleCollectGround"] } },
  { id: "npcTrade", hooks: { useScreenHandlers: ["handleNpcTrade"] } },
  { id: "npcLearnSkill", hooks: { useScreenHandlers: ["handleNpcLearnSkill"], useBuildingHandlers: ["handleBuySkill"] } },
  { id: "npcCopyTome", hooks: { useScreenHandlers: ["handleNpcCopyTome"] } },
  { id: "npcSteal", hooks: { useScreenHandlers: ["handleNpcSteal"] } },
  { id: "characterGift", hooks: { useScreenHandlers: ["giftToCharacter"] } },
  { id: "menuEquip", hooks: { useScreenHandlers: ["handleToggleEquip"] } },
  { id: "milestoneClaim", hooks: { useScreenHandlers: ["claimMilestone"] } },
  { id: "inn", hooks: { useBuildingHandlers: ["handleBuildingInn", "handleBuildingHeal", "handleClinicService", "handleSecludedAdmire"] } },
  { id: "generalShop", hooks: { useBuildingHandlers: ["handleGamble", "handleServiceOrder", "handleVenueService", "handleXueyaoService", "handleBlackMarketService", "handleForgeCommission", "handleCookwareCommission", "handleJadeCraft", "handleAuctionWin", "handleAuctionExtraWin"] } },
  { id: "shopBuy", hooks: { useBuildingHandlers: ["handleBuyTangmenItem"] } },
  { id: "shopSell", hooks: { useBuildingHandlers: ["handleSellFactionItem"] } },
  { id: "carriage", hooks: { useBuildingHandlers: ["handleTravel"] } },
  { id: "homeCooking", hooks: { useBuildingHandlers: ["handleCook", "handleFoodNetwork", "handleKitchenEnter", "handleKitchenExit", "handleKitchenServe", "handleKitchenDraft", "handleSuTangSnack", "handleCellar", "handleCompost", "handleDarkCook"] } },
  { id: "prayer", hooks: { useBuildingHandlers: ["handlePray"] } },
  { id: "book", hooks: { useBuildingHandlers: ["handleReadBook", "handleReadChronicle", "handleBuyBook", "handleChaojing"] } },
  { id: "bank", hooks: { useBuildingHandlers: ["handleDeposit", "handleWithdraw", "handlePledge", "handleRedeem", "handleBuyBlindBox", "handleAppraise", "handleDuoduoCovet"] } },
  {
    id: "questChoice",
    hooks: {
      useBuildingHandlers: ["handleAcceptEscort", "handleAcceptBounty", "handleClaimBounty", "handleAcceptCommission", "handleClaimCommission", "handleAcceptDynamicBounty", "handleClaimDynamicBounty", "handleJoinSect", "handleLeaveSect", "handleWorldHub", "handleSmithyService"],
      useQuestPanel: ["forceAdvanceQuest", "triggerQuestFromPanel", "triggerQuestChoice"],
    },
  },
  { id: "gambleTalk", hooks: { useBuildingHandlers: ["handleGambleSettle"], useCraftingAI: ["handleGambleTalk"] } },
  { id: "wedding", hooks: { useBuildingHandlers: ["handleWeddingRite", "handleWeddingGift", "handleWeddingToast"] } },
  { id: "variant", hooks: { useBuildingHandlers: ["handleVariantRite", "handleClimaxTalk", "handleClimaxFight", "handleBiwuChallenge", "handleOrganizerSetup", "handleOrganizerVendors", "handleFuneralMourn", "handleInheritance", "handleFeudFight"] } },
  { id: "regards", hooks: { useBuildingHandlers: ["handleSendRegards"] } },
  { id: "banquet", hooks: { useBuildingHandlers: ["handleBanquetRound"] } },
  { id: "cookoff", hooks: { useBuildingHandlers: ["handleCookoffEntry"] } },
  { id: "festival", hooks: { useBuildingHandlers: ["handleFestivalEnter", "handleFestivalBet", "handleFestivalIntel", "handleFestivalDope", "handleFestivalBank", "handleFestivalRumor", "handleFestivalInvite", "handleFestivalNight", "handleFestivalWubi", "handleFestivalMidnight", "handleFestivalMidnightResolve", "handlePaomaInnEvent", "handlePaomaFeed", "handlePaomaBath", "handlePaomaFair", "handlePaomaStable"] } },
  { id: "typedAction", hooks: { useBuildingHandlers: ["handleListenRumor"] } },
  {
    id: "rightPanelSkills",
    hooks: {
      useProgressionHandlers: ["confessToNarrator", "trainNeigong", "trainWaigong", "breakthroughSkill"],
      usePlayerActionHandlers: ["handleComfort", "handleResolveTrauma", "enterSeaOfMind", "leaveSeaOfMind"],
    },
  },
  { id: "meditate", hooks: { useProgressionHandlers: ["meditate"] } },
  { id: "pigeonLetter", hooks: { usePigeonHandlers: ["pigeonDelayShichen", "sendPigeonLetter", "buyPigeon", "handleCollectPigeons", "handlePostSend", "claimLetterGift", "resolveLetterAction", "markLettersRead", "sendRendezvous", "answerInvite"] } },
  { id: "pigeonReply", hooks: { usePigeonHandlers: ["applyPigeonResult"] } },
  { id: "persuasionTurn", hooks: { useQuestPanel: ["savePersuasionProgress", "finishPersuasion"] } },
  { id: "duel", hooks: { useDuel: ["handleNpcDuel", "confirmDuel", "cancelDuel", "duelFinishHandler", "resetDuel", "chooseCrime", "chooseAgenda"] } },
  { id: "companionSwitch", hooks: { usePlayerActionHandlers: ["handleSwitchCompanion", "handleCompanionEquip"] } },
  { id: "cardImport", hooks: { useCardImportHandlers: ["handleImportNpcs", "handleImportPlayer", "handleImportWorld"] } },
  { id: "characterCreation", hooks: { useCardImportHandlers: ["handleCreateCharacter", "handleOpeningFinish"] } },
  { id: "bodyProfile", hooks: { useCardImportHandlers: ["handleBodyProfileChange"] } },
  { id: "gambleInspect", hooks: { useCraftingAI: ["handleGambleInspect"] } },
  { id: "forgeGeneration", hooks: { useCraftingAI: ["handleForgeDesign"] } },
  { id: "jadeGeneration", hooks: { useCraftingAI: ["handleJadeDesign"] } },
  { id: "inspect", hooks: { useAiInspect: ["inspectItem"] } },
  { id: "outfitAdvice", hooks: { useOutfitAdvice: ["recommendOutfit"] } },
];

// {useScreenHandlers:{handleNpcLook:"npcLook",...},...}——与旧 HOOK_COMMANDS 字面量同构。
export function buildHookCommands(entries) {
  const groups = {};
  for (const entry of entries) {
    for (const [group, names] of Object.entries(entry.hooks || {})) {
      const map = groups[group] || (groups[group] = {});
      for (const name of names) map[name] = entry.id;
    }
  }
  return Object.freeze(Object.fromEntries(
    Object.entries(groups).map(([group, map]) => [group, Object.freeze(map)]),
  ));
}
