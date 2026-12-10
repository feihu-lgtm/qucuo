import { readFileSync, readdirSync } from "node:fs";
import { Linter } from "eslint";
import { expect, it } from "vitest";

const hooks = {
useScreenHandlers: "handleNpcLook handleNpcTalk handleNpcGift handleInviteCompanion handleRecruitNemesis handleOcRecruit handleGoldenEgg handleStationCompanion handleRecallCompanion handleConsumeItem handleCollectGround handleNpcTrade handleNpcLearnSkill handleNpcCopyTome handleNpcSteal giftToCharacter handleToggleEquip claimMilestone",
  useBuildingHandlers: "handleFestivalEnter handleFestivalBet handleFestivalIntel handleFestivalDope handleFestivalBank handleFestivalRumor handleFestivalInvite handleFestivalNight handleFestivalWubi handleFestivalMidnight handleFestivalMidnightResolve handlePaomaInnEvent handlePaomaFeed handlePaomaBath handleBanquetRound handleCookoffEntry handlePaomaFair handlePaomaStable handleVariantRite handleClimaxTalk handleClimaxFight handleBiwuChallenge handleOrganizerSetup handleOrganizerVendors handleFuneralMourn handleInheritance handleFeudFight handleSendRegards handleWeddingRite handleWeddingGift handleWeddingToast handleFoodNetwork handleBuyTangmenItem handleSellFactionItem handleBuildingInn handleBuildingHeal handleClinicService handleChaojing handleBuySkill handleGamble handleTravel handleServiceOrder handleVenueService handleXueyaoService handleBlackMarketService handleCook handlePray handleReadBook handleReadChronicle handleBuyBook handleDeposit handleWithdraw handlePledge handleRedeem handleBuyBlindBox handleAppraise handleDuoduoCovet handleSecludedAdmire handleAcceptEscort handleAcceptBounty handleClaimBounty handleAcceptCommission handleClaimCommission handleAcceptDynamicBounty handleClaimDynamicBounty handleGambleSettle handleForgeCommission handleCookwareCommission handleJadeCraft handleListenRumor handleJoinSect handleLeaveSect handleAuctionWin handleAuctionExtraWin handleKitchenEnter handleKitchenExit handleKitchenServe handleKitchenDraft handleSuTangSnack handleCellar handleCompost handleDarkCook handleWorldHub handleSmithyService",
  useProgressionHandlers: "confessToNarrator meditate trainNeigong trainWaigong breakthroughSkill",
  usePlayerActionHandlers: "handleComfort handleSwitchCompanion handleResolveTrauma enterSeaOfMind leaveSeaOfMind handleCompanionEquip",
  usePigeonHandlers: "pigeonDelayShichen applyPigeonResult sendPigeonLetter buyPigeon handleCollectPigeons handlePostSend claimLetterGift resolveLetterAction markLettersRead sendRendezvous answerInvite",
  useCardImportHandlers: "handleImportNpcs handleImportPlayer handleImportWorld handleCreateCharacter handleOpeningFinish handleBodyProfileChange",
  useDuel: "handleNpcDuel confirmDuel cancelDuel duelFinishHandler resetDuel chooseCrime chooseAgenda",
  useQuestPanel: "forceAdvanceQuest triggerQuestFromPanel triggerQuestChoice savePersuasionProgress finishPersuasion",
};
const nonMutating = new Set(["pigeonDelayShichen", "handleOpeningFinish"]);

function parse(source, visitors = {}) {
  let program;
  const messages = new Linter().verify(source, {
    languageOptions: { parserOptions: { ecmaFeatures: { jsx: true } } },
    plugins: { test: { rules: { capture: { create: () => ({ ...visitors, Program: (node) => { program = node; } }) } } } },
    rules: { "test/capture": "error" },
  });
  expect(messages).toEqual([]);
  return program;
}

function calls(node) {
  return node?.type === "CallExpression" ? [node.callee.name]
    : (node?.body || []).filter((statement) => statement.type === "ExpressionStatement")
      .map((statement) => statement.expression.callee?.name);
}

it("enumerates all hook handler keys and checks gameplay handlers enter the monitor", () => {
  const directory = new URL(".", import.meta.url);
  expect(readdirSync(directory).filter((file) => /^use\w+Handlers\.js$/.test(file)).sort())
    .toEqual(Object.keys(hooks).filter((name) => name.endsWith("Handlers")).map((name) => `${name}.js`).sort());
  for (const [name, keys] of Object.entries(hooks)) {
    const ast = parse(readFileSync(new URL(`${name}.js`, directory), "utf8"));
    const body = ast.body.find((node) => node.declaration?.id?.name === name).declaration.body.body;
    const handlers = body.find((node) => node.type === "ReturnStatement").argument.properties.map((prop) => prop.key.name);
    expect(handlers, name).toEqual(keys.split(" "));
    const definitions = new Map(body.flatMap((node) => (node.declarations || []).map((decl) => [decl.id.name, decl.init])));
    for (const key of handlers.filter((key) => !nonMutating.has(key))) {
      const declaration = definitions.get(key);
      const handler = declaration.callee?.name === "useCallback" ? declaration.arguments[0] : declaration;
      const entries = calls(handler.body);
      if (key === "applyPigeonResult") expect(entries[0], key).toBe("applyResult");
      // forceAdvanceQuest 先算 feature 结果验空 changes（未推进不落写入口），
      // 推进才 captureUndo+applyResult——undo 快照是写前必备，结构白名单放行。
      // undo 快照改由面板调用点在叙事前捕获（pre-act）——wrapper 内 capture 会
      // 落在叙事之后、回滚重放已录场景，故此处只查写入口，快照职责上移。
      else if (key === "forceAdvanceQuest") expect(entries, key).toEqual(["applyResult"]);
      else if (key === "handlePostSend") expect(entries, key).toEqual(["setActiveBuilding", "sendPigeonLetter"]);
      // #752 U9：参赛/同游/夜话是异步叙事先行 beat——先在通道内 AI 写正文，
      // 落账在 narrateFestivalBeat 内重裁后经 applyResult 写入（dungeonBeat 同构，不可能同步进 applyResult）。
      else if (["handleFestivalEnter","handleFestivalBet","handleFestivalIntel","handleFestivalDope","handleFestivalBank","handleFestivalRumor","handleFestivalMidnightResolve","handleFestivalInvite","handleFestivalNight","handlePaomaInnEvent","handlePaomaFeed","handlePaomaBath"].includes(key)) {
        expect(entries, key).toEqual(["narrateFestivalBeat"]);
      }
      else if (["handleWeddingRite","handleWeddingGift","handleWeddingToast"].includes(key)) {
        expect(entries, key).toEqual(["narrateWeddingBeat"]);
      }
      else if (key === "handleFoodNetwork") expect(entries, key).toEqual(["narrateFoodBeat"]);
      else if (key === "handlePaomaFair") expect(entries, key).toEqual(["narratePaomaFairBeat"]);
      // #875 红白事变仪/高潮/比武挑战：异步叙事先行 beat——variantBeat 内 narrateFeastVariantBeat
      // 先 AI 后落账（同 narrateFestivalBeat 构），不可能同步进 applyResult。
      // FEAST-3：掌勺三巡同为异步叙事先行 beat——narrateFeastBanquetBeat 内重裁 settle 落账
      else if (key === "handleBanquetRound") expect(entries, key).toEqual(["narrateFeastBanquetBeat"]);
      // FEAST-6：大赛呈菜同为异步叙事先行 beat——narrateCookoffBeat 内重裁 settle 落账
      else if (key === "handleCookoffEntry") expect(entries, key).toEqual(["narrateCookoffBeat"]);
      else if (["handleVariantRite","handleClimaxTalk","handleClimaxFight","handleBiwuChallenge","handleOrganizerSetup","handleOrganizerVendors","handleFuneralMourn","handleInheritance","handleFeudFight"].includes(key)) {
        expect(entries, key).toEqual(["variantBeat"]);
      }
      // 合龙自查接线：sendRegards 确定性无 AI——applyResult 直落（拒绝零状态只回事实行）
      else if (key === "handleSendRegards") expect(entries, key).toEqual(["applyResult"]);
      else if (key === "triggerQuestChoice" || key === "finishPersuasion") {
        const delegate = key === "triggerQuestChoice" ? "runQuestChoice" : "settlePersuasion";
        expect(entries, key).toEqual([delegate]);
        const definition = ast.body.find((node) => node.declaration?.id?.name === delegate).declaration;
        expect(definition.body.body[0].argument.callee.name).toBe("applyResult");
      }
      else expect(entries, key).toEqual(["applyResult"]);
    }
  }
});

function directMutations(source) {
  const presentation = new Set(["setCharacterPageTarget", "setActiveNpcMenu", "setActiveItemMenu"]);
  const found = [];
  parse(source, { CallExpression(node) {
    const { callee } = node;
    for (let child = node; child.parent; child = child.parent) {
      const parent = child.parent;
      if (parent.type === "CallExpression" && parent.arguments[1] === child
        && parent.callee.type === "MemberExpression" && parent.callee.property.name === "dispatchCommand") return;
    }
    const name = callee.type === "MemberExpression" ? callee.property.name ?? callee.property.value : callee.name;
    const owner = callee.object?.name;
    if (owner === "localStorage" && name === "setItem") return;
    if (owner === "gameActions" || owner === "gameStore" && name === "setState"
      || !presentation.has(name) && /^(set[A-Z]|addLog$|applySnapshot$)/.test(name)) found.push(name);
  } });
  return found;
}

it("keeps inline gameplay mutations out of overlay and host components", () => {
  const fixture = '<Screen onFinish={() => { if (won) ctx.setChar(update); gameActions.setInv(items); }} />';
  expect(directMutations(fixture)).toEqual(["setChar", "setInv"]);
  expect(directMutations('<Screen onSave={() => ctx.dispatchCommand("settings", () => ctx.setApiCfg(update))} />')).toEqual([]);
  for (const path of ["../../ui/panels/GlobalOverlays.jsx", "../../ui/OverlayHost.jsx"]) {
    expect(directMutations(readFileSync(new URL(path, import.meta.url), "utf8")), path).toEqual([]);
  }
});
