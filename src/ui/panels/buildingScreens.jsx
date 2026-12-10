// 建筑屏映射表：BUILDING_TYPE → 屏渲染函数。
// ---------------------------------------------------------------------------
// 原先 24 种建筑的"哪个类型开哪块屏"散在 CenterPanel 的一长串条件分支里，
// 新建筑要改主渲染函数才能挂上屏。这里收成一张表：每行 = 一个建筑类型 +
// 它的渲染函数（入参 ctx 是 CenterPanel 打包好的共享 props 袋）。
// 新建筑只需在本表登记一行。行为与原先逐分支一致（含 ESCORT.shopKey、
// craft 现货/定制页签这类同类型多屏的分支）。
import { BUILDING_TYPE } from "../../domain/data/buildings/qucuoBuildings.js";
import { findNpcObject } from "../../domain/rules/npc/npcLookup.js";
import { Suspense, lazy } from "react";
import { dungeonPlugin } from "../plugins/dungeonPlugin.js";
import { NOTE_SOURCE } from "../../domain/rules/memory/note.js";
import { questPropNeededByProgress } from "../../domain/rules/quests/legworkGate.js";
import { blackMarketLens, dailyBundles, bundleOpenedIndexes, washableFactions, BRIBE_PRICE, DISGUISE_PRICE } from "../../features/buildings/blackMarket.js";
import { QUCUO_SHOPS } from "../../domain/data/shops/shopCatalog.js";
import { buildShopInventory, rollShopStock } from "../../domain/data/shops/qucuoShops.js";
import { factionShopOffer, factionShopOutlet, isFactionShop } from "../../features/buildings/factionShop.js";
import { isNpcVisibleInInnerRoom } from "../../domain/rules/map/innerMap.js";
import { buildingClosedReason } from "../../domain/rules/economy/strongholdGate.js";
import { buildingArtUrl } from "../art/art.js";
import TradingScreen from "../screens/TradingScreen.jsx";
import { LaosunTutorialLead } from "./kitchen/LaosunTutorialPanel.jsx";
import BuildingWorldStrip from "../components/BuildingWorldStrip.jsx";
import { applyWorldPriceToShopItems, lensFor, worldPriceNotes, paomaMarketPriceMod, chronicleCopyBook } from "../../app/buildingWorld.js";
import { factionShopCoef } from "../../domain/rules/economy/factionRep.js";
import InnScreen from "../screens/buildings/InnScreen.jsx";
import PaomaServiceScreen from "../screens/buildings/PaomaServiceScreen.jsx";
import WuguanScreen from "../screens/buildings/WuguanScreen.jsx";
import GamblingScreen from "../screens/buildings/GamblingScreen.jsx";
import PigeonCoopScreen from "../screens/buildings/PigeonCoopScreen.jsx";
import TransportScreen from "../screens/buildings/TransportScreen.jsx";
import ServiceScreen, { venueTiersFor } from "../screens/buildings/ServiceScreen.jsx";
import XueyaoBedScreen from "../screens/buildings/XueyaoBedScreen.jsx";
import { buildXueyaoView } from "../../features/buildings/xueyaoBed.js";
import { listEligibleDualCompanions, canInviteToDual } from "../../domain/rules/prompt/companionDualPrompt.js";
import { intimacyGate } from "../../domain/rules/npc/intimacy.js";
import { gameStore } from "../../store/gameStore.js";
import TempleScreen from "../screens/buildings/TempleScreen.jsx";
import LibraryScreen from "../screens/buildings/LibraryScreen.jsx";
import BankScreen from "../screens/buildings/BankScreen.jsx";
import PawnScreen from "../screens/buildings/PawnScreen.jsx";
import EscortScreen from "../screens/buildings/EscortScreen.jsx";
import BountyScreen from "../screens/buildings/BountyScreen.jsx";
import ForgeScreen from "../screens/buildings/ForgeScreen.jsx";
import JadeShopScreen from "../screens/buildings/JadeShopScreen.jsx";
import GambleStoneScreen from "../screens/buildings/GambleStoneScreen.jsx";
import TeahouseScreen from "../screens/buildings/TeahouseScreen.jsx";
import SectEntryScreen from "../screens/buildings/SectEntryScreen.jsx";
import AuctionScreen from "../screens/buildings/AuctionScreen.jsx";
import CookingScreen from "../screens/buildings/CookingScreen.jsx";
import ChestScreen from "../screens/buildings/ChestScreen.jsx";
import FestivalScreen from "../screens/buildings/FestivalScreen.jsx";
import { Button } from "../primitives/index.js";
import SmithyServicesPanel from "../screens/buildings/SmithyServicesPanel.jsx";
import { smithyServiceView } from "../../store/smithyServiceView.js";

// DUNGEON-1：地宫只经插件门面懒加载；插件禁用时不挂 DUNGEON 屏幕。
const DungeonScreen = dungeonPlugin.loadScreen ? lazy(dungeonPlugin.loadScreen) : null;
const DEDICATED_ART_ONLY = { byType: {} };

// 既卖现货又接定制的铺子（SHOP 族 + craft 字段）：现货/定制页签切换。
function shopWithCraftScreen(c, shopData, trading) {
  if (!c.building.craft) return trading;
  return (
    <>
      {c.tabs("mobile-trading-tabs-desktop")}
      {c.craftTab === "shop" ? trading : (c.isJade
        ? <JadeShopScreen building={{ ...c.building, flags: c.flags }} char={c.char} inv={c.inv} time={c.time} inline onClose={c.closeBuilding} onDesign={c.handleJadeDesign} onCraft={c.handleJadeCraft} />
        : <ForgeScreen building={c.building} char={c.char} time={c.time} flags={c.flags} inline onClose={c.closeBuilding} onCommission={c.handleForgeCommission} onCookwareCommission={c.handleCookwareCommission} onDesign={c.handleForgeDesign} />)}
    </>
  );
}

const BM_SHOP_KEYS = new Set(["渡鸦暗市", "桥洞鬼灯市", "九袋鬼墟", "摸骨换皮寮"]);

function shopScreen(c) {
  const shopData = rollShopStock(c.building.shopKey, c.time) || buildShopInventory(c.building.shopKey);
  if (!shopData) return null;
  // SMITHY 进阶：铁匠铺商店屏底部挂「本地改造 + 镇店锻造」面板（走 TradingScreen 的 footer 插槽）
  const smithyPanel = c.building.type === BUILDING_TYPE.SMITHY
    ? <SmithyServicesPanel view={smithyServiceView({ inv: c.inv, varTree: c.varTree }, c.building.shopKey)} onService={c.handleSmithyService} />
    : null;
  // WO-27E：三大黑市透镜——议价三档/子夜孤品/阶梯销赃（设计稿 §6.2）
  const bmLens = BM_SHOP_KEYS.has(c.building.shopKey)
    ? blackMarketLens({ char: c.char, inv: c.inv, flags: c.flags, dao: c.dao, varTree: c.varTree, time: c.time, questProgress: c.questProgress }, c.building.shopKey)
    : null;
  const isKarma = shopData.currency === "karma";
  const factionShop = isFactionShop(c.building.shopKey)
    ? factionShopOffer(c.building.shopKey, c.varTree, factionShopOutlet(c.building.shopKey, c.building.id), c.flags) : null;
  // 建筑接入活世界（打样）：普通银两商铺按据点局势物价 + 议价改价，标签写实际倍率。
  // 门派商铺、功德商铺另有成交路线（不按 buyPrice 扣钱），暂不改价，见 docs/_archive/建筑接入活世界工单.md。
  const worldPriced = !factionShop && !isKarma;
  const world = worldPriced ? lensFor({ time: c.time, varTree: c.varTree, room: c.room, innerRoomName: c.innerRoomName }, c.building, c.effectiveSpecialNow || {}) : null;
  // paoma_caidan_discount 死旗消费点：大会彩蛋「彩旗情面」让跑马集市全场八折，
  // 乘进 repCoef——TradingScreen 的显示价与 onBuy 实付同源，两边自动一致。
  const paomaMod = c.building.shopKey === "跑马集市" ? paomaMarketPriceMod(c.flags) : 1;
  const trading = (
    <TradingScreen inline queueCount={c.queueCount}
      buildingArtSrc={buildingArtUrl(c.building, DEDICATED_ART_ONLY)}
      worldStrip={<BuildingWorldStrip building={c.building} />}
      priceNotes={[...(world ? worldPriceNotes(world) : []), ...(bmLens ? [...new Set(bmLens.items.map((i) => i.priceBadge).filter(Boolean))] : []), ...(paomaMod < 1 ? ["彩旗情面·全场八折"] : [])]}
      shopName={factionShop ? `${c.building.name}${factionShop.closed ? `（${factionShop.closed}）` : ""}` : shopData.shopName}
      shopItems={factionShop ? factionShop.items : (() => {
        const priced = applyWorldPriceToShopItems(shopData.items, world?.effectivePriceMod);
        if (!bmLens) return priced;
        // 黑市透镜按货名覆盖：议价后买价 + 子夜孤品白昼锁（notForSale 灰标）
        return priced.map((it) => {
          const bm = bmLens.items.find((x) => x.name === it.name);
          if (!bm) return it;
          return { ...it, buyPrice: bm.price || it.buyPrice, notForSale: bm.notForSale || it.notForSale, nightHint: bm.nightHint };
        });
      })()}
      playerInv={c.inv} playerMoney={isKarma ? (c.dao.karma || 0) : (c.char.money || 0)}
      currencyName={isKarma ? "功德" : "银两"} currencyUnit={isKarma ? "点" : "两"} canSell={!isKarma}
      headerContent={c.building.craft ? c.tabs("mobile-trading-tabs-header") : null}
      sellCoef={bmLens?.sellCoef ?? 1}
      footer={bmLens ? (
        <div className="bm-footer">
          {/* 每日三只摸骨盲包（§6.2.4）：包名+实付价+拆封钮；有压胜铜筹可半价保底 */}
          {bmLens.bundle && dailyBundles({ time: c.time }, c.building.shopKey).map((b) => {
            const opened = bundleOpenedIndexes({ time: c.time, varTree: c.varTree }, c.building.shopKey).includes(b.idx);
            const hasToken = (c.inv || []).some((i) => (typeof i === "string" ? i : i?.name) === "黑市压胜铜筹");
            return (
              <span key={b.idx} className="bm-bundle">
                <Button variant="chrome" font="native" type="button" disabled={opened}
                  onClick={() => c.handleBlackMarketService?.("bundle", { shopKey: c.building.shopKey, idx: b.idx, useToken: hasToken })}>
                  {opened ? "已拆封" : `拆《${b.name}》${hasToken ? Math.floor(b.price / 2) : b.price}两${hasToken ? "（铜筹半价）" : ""}`}
                </Button>
              </span>
            );
          })}
          {/* 换皮寮两门绝活（§6.5）：破碗消灾按交恶势力出钮、百衲换皮 */}
          {c.building.shopKey === "摸骨换皮寮" && washableFactions({ varTree: c.varTree }).map((f) => (
            <Button key={f} variant="chrome" font="native" type="button"
              onClick={() => c.handleBlackMarketService?.("bribe", { faction: f })}>
              破碗消灾·平{f}（{BRIBE_PRICE}两）
            </Button>
          ))}
          {c.building.shopKey === "摸骨换皮寮" && (
            <Button variant="chrome" font="native" type="button"
              onClick={() => c.handleBlackMarketService?.("disguise", {})}>
              百衲换皮（{DISGUISE_PRICE}两）
            </Button>
          )}
        </div>
      ) : smithyPanel}
      playerWit={c.effectiveSpecialNow?.智谋 ?? 5} repCoef={(factionShop ? factionShop.coef : isKarma ? 1 : factionShopCoef(c.varTree, c.building.district ?? c.room?.name)) * paomaMod} onClose={c.closeBuilding} onInspect={c.inspectItem}
      onBuy={factionShop
        ? (item) => c.handleBuyTangmenItem(item.name, c.building.shopKey)
        : (item) => c.runCommand("shopBuy", () => { if (isKarma) { if ((c.dao.karma||0)<item.buyPrice) return; c.captureUndo(); c.setDao(d=>({...d,karma:d.karma-item.buyPrice})); } else { if ((c.char.money||0)<item.buyPrice) return; c.captureUndo(); c.setChar(ch=>({...ch,money:ch.money-item.buyPrice})); if (shopData.karmaLoss) c.setDao(d=>({...d,karma:(d.karma||0)-shopData.karmaLoss})); } c.setInv(prev=>[...prev,{...item,id:`${item.name}_${Date.now()}`,equipped:false}]); c.addLog([{t:"item",text:`  购得「${item.name}」（${item.quality}），花费${item.buyPrice}${isKarma?"功德":"两"}。`}]); c.jotNote({ text:`购得「${item.name}」，花${item.buyPrice}${isKarma?"功德":"两"}。`, source: NOTE_SOURCE.DUMB }); })}
      onSell={factionShop
        ? (item) => c.runCommand("shopSell", () => { if (item.equipped) return; c.handleSellFactionItem(item, c.building.shopKey); })
        : (item) => c.runCommand("shopSell", () => { if (item.equipped||isKarma) return;const qh=questPropNeededByProgress(c.questProgress,item?.name);if(qh){c.addLog([{t:"sys",text:`  「${item.name}」是「${qh.title}」还要用的东西，掌柜的摆手不收——先紧着任务用。`}]);return;} c.captureUndo(); c.setInv(prev=>prev.filter(i=>(typeof i==="object"?i.id:i)!==item.id)); c.setChar(ch=>({...ch,money:(ch.money||0)+item.sellPrice})); c.addLog([{t:"item",text:`  卖出「${item.name}」，得${item.sellPrice}两。`}]); c.jotNote({ text:`卖出「${item.name}」，得银${item.sellPrice}两。`, source: NOTE_SOURCE.DUMB }); })}
    />
  );
  return shopWithCraftScreen(c, shopData, trading);
}

function escortScreen(c) {
  // 镖局本体是护镖任务屏；带 shopKey 的镖局同时卖防身器，走商店屏。
  if (!c.building.shopKey) {
    return (
      <EscortScreen building={c.building} char={c.char} flags={c.flags} questProgress={c.questProgress}
        currentRoom={c.room.name} inline onClose={c.closeBuilding}
        time={c.time} onAcceptEscort={c.handleAcceptEscort} />
    );
  }
  const shopData = rollShopStock(c.building.shopKey, c.time) || buildShopInventory(c.building.shopKey);
  // 镖局都有 shopKey（卖防身器）：镖单嵌进交易屏的 footer 槽，外层堆叠在移动端会被 fixed 全屏商店盖住。
  const escortBoard = (
    <EscortScreen building={c.building} char={c.char} flags={c.flags} questProgress={c.questProgress}
      currentRoom={c.room.name} inline onClose={c.closeBuilding}
      time={c.time} onAcceptEscort={c.handleAcceptEscort} />
  );
  return shopData ? (
    <TradingScreen inline queueCount={c.queueCount} shopName={shopData.shopName} shopItems={shopData.items} footer={escortBoard}
      playerInv={c.inv} playerMoney={c.char.money||0} playerWit={c.effectiveSpecialNow?.智谋 ?? 5} repCoef={factionShopCoef(c.varTree, c.building.district ?? c.room?.name)} onInspect={c.inspectItem}
      onClose={c.closeBuilding}
      onBuy={(item)=>c.runCommand("shopBuy",()=>{if((c.char.money||0)<item.buyPrice)return;c.captureUndo();c.setChar(ch=>({...ch,money:ch.money-item.buyPrice}));c.setInv(prev=>[...prev,{...item,id:`${item.name}_${Date.now()}`,equipped:false}]);c.addLog([{t:"item",text:`  购得「${item.name}」，花费${item.buyPrice}两。`}]); c.jotNote({ text:`购得「${item.name}」，花${item.buyPrice}两。`, source: NOTE_SOURCE.DUMB });})}
      onSell={(item)=>c.runCommand("shopSell",()=>{if(item.equipped)return;const qh=questPropNeededByProgress(c.questProgress,item?.name);if(qh){c.addLog([{t:"sys",text:`  「${item.name}」是「${qh.title}」还要用的东西，掌柜的摆手不收——先紧着任务用。`}]);return;}c.captureUndo();c.setInv(prev=>prev.filter(i=>(typeof i==="object"?i.id:i)!==item.id));c.setChar(ch=>({...ch,money:(ch.money||0)+item.sellPrice}));c.addLog([{t:"item",text:`  卖出「${item.name}」，得${item.sellPrice}两。`}]); c.jotNote({ text:`卖出「${item.name}」，得银${item.sellPrice}两。`, source: NOTE_SOURCE.DUMB });})}
    />
  ) : null;
}

function venueServiceScreen(c) {
  return (
    <ServiceScreen building={c.building} char={c.char} time={c.time} flags={c.flags} inline onClose={c.closeBuilding} onOrder={c.handleServiceOrder}
      onEnterBasement={c.openBasement} onVenueService={c.handleVenueService} dualCompanions={dualChipsOf(c)}
      varTree={c.varTree} presentNpcNames={(c.room?.npcs || []).map((n) => n?.name).filter(Boolean)} />
  );
}
// 风月楼所在房型（客栈/医院/茶坊）若有可售风月档位，整屏走 ServiceScreen——
// 原类型屏没有购买入口（Review 实证：花池药汤与两档留宿在面板里根本点不到）。
const venueOr = (fallback) => (c) => (venueTiersFor(c.building).length ? venueServiceScreen(c) : fallback(c));
function innScreen(c) {
  return (
    <InnScreen building={c.building} char={c.char} skills={c.skills} time={c.time} varTree={c.varTree} flags={c.flags} inline
      onClose={c.closeBuilding} onRest={c.handleBuildingInn} onHeal={c.handleBuildingHeal} onClinic={c.handleClinicService} />
  );
}


// #752 U10：会场三服务建筑按 id 分流到 PaomaServiceScreen（先 AI 后落账通道）。
const PAOMA_SERVICE_IDS = new Set(["inn_paoma_grand", "paoma_stable_feed", "paoma_inn_bath"]);
function paomaServiceScreen(c) {
  return (
    <PaomaServiceScreen building={c.building} char={c.char} flags={c.flags} time={c.time} inv={c.inv}
      innerRoomName={c.innerRoomName} inline onClose={c.closeBuilding}
      onInnEvent={c.handlePaomaInnEvent} onFeed={c.handlePaomaFeed} onBath={c.handlePaomaBath} onRest={c.handleBuildingInn} />
  );
}
function paomaAware(base) {
  return (c) => (PAOMA_SERVICE_IDS.has(c.building?.id) ? paomaServiceScreen(c) : base(c));
}


// WO-27B 双态邀伴芯片：候选池走 listEligibleDualCompanions（随行+化形+亲密配置三重过滤），
// 面板与打字同源；forbidden 在候选池已被 canInviteToDual 剔除，unlocked 决定全价/半价档。
function dualChipsOf(c) {
  const state = {
    companionState: c.companionState || gameStore.getState().companionState, room: c.room, innerRoomName: c.innerRoomName,
    varTree: c.varTree, char: c.char, flags: c.flags, inv: c.inv,
  };
  return listEligibleDualCompanions(state).map((entry) => {
    const gate = intimacyGate(entry.profile, entry.favor);
    return { key: entry.key, name: entry.name, profile: entry.profile, favor: entry.favor, unlocked: !!gate.unlocked };
  });
}

export const BUILDING_SCREENS = {
  [BUILDING_TYPE.FESTIVAL]: (c) => (
    <FestivalScreen building={c.building} char={c.char} flags={c.flags} time={c.time} varTree={c.varTree} questProgress={c.questProgress} paomaFestival={c.paomaFestival} inline onClose={c.closeBuilding}
      onEnter={c.handleFestivalEnter} onBet={c.handleFestivalBet} onInvite={c.handleFestivalInvite}
      onNight={c.handleFestivalNight} onWubi={c.handleFestivalWubi} onMidnight={c.handleFestivalMidnight} />
  ),
  // U10 会场三建筑 id 分流（paomaAware）× WO-27B 风月服务（venueOr）——两层都裹，单键不重复（Review F1）。
  [BUILDING_TYPE.INN]: paomaAware(venueOr(innScreen)),
  [BUILDING_TYPE.HOSPITAL]: venueOr(innScreen),
  [BUILDING_TYPE.WUGUAN]: (c) => (
    <WuguanScreen building={c.building} char={c.char} skills={c.skills} flags={c.flags} questProgress={c.questProgress} varTree={c.varTree} inline
      onClose={c.closeBuilding} onBuySkill={c.handleBuySkill} />
  ),
  [BUILDING_TYPE.GAMBLING]: (c) => (
    <GamblingScreen building={c.building} char={c.char} flags={c.flags} time={c.time} inline onClose={c.closeBuilding} onGamble={c.handleGamble} />
  ),
  [BUILDING_TYPE.PIGEON_COOP]: (c) => (
    <PigeonCoopScreen building={c.building} char={c.char} flags={c.flags} time={c.time} inline onClose={c.closeBuilding} onCollect={c.handleCollectPigeons} />
  ),
  [BUILDING_TYPE.TRANSPORT]: (c) => (
    <TransportScreen building={c.building} char={c.char} mapData={c.mapData} currentRoom={c.room.name} inline
      flags={c.flags} questProgress={c.questProgress}
      inv={c.inv} metNpcs={(c.varTree.世界?.曾经出现人物 || []).filter((n) => !findNpcObject({ room: c.room }, n).beast)} onBuyPigeon={c.buyPigeon} onSendLetter={c.handlePostSend} onClose={c.closeBuilding} onTravel={c.handleTravel} />
  ),
  [BUILDING_TYPE.RESTAURANT]: (c) => (
    <ServiceScreen building={c.building} char={c.char} time={c.time} flags={c.flags} inline onClose={c.closeBuilding} onOrder={c.handleServiceOrder}
      onEnterBasement={c.openBasement} onVenueService={c.handleVenueService} dualCompanions={dualChipsOf(c)}
      varTree={c.varTree} presentNpcNames={(c.room?.npcs || []).map((n) => n?.name).filter(Boolean)} />
  ),
  [BUILDING_TYPE.THEATER]: (c) => (
    <ServiceScreen building={c.building} char={c.char} time={c.time} flags={c.flags} inline onClose={c.closeBuilding} onOrder={c.handleServiceOrder}
      onEnterBasement={c.openBasement} onVenueService={c.handleVenueService} dualCompanions={dualChipsOf(c)}
      varTree={c.varTree} presentNpcNames={(c.room?.npcs || []).map((n) => n?.name).filter(Boolean)} />
  ),
  [BUILDING_TYPE.XUEYAO_BED]: (c) => (
    <XueyaoBedScreen building={c.building} char={c.char} inline onClose={c.closeBuilding}
      xueyaoView={buildXueyaoView({ ...gameStore.getState(), room: c.room })}
      onXueyaoService={c.handleXueyaoService} />
  ),
  [BUILDING_TYPE.TEMPLE]: (c) => (
    <TempleScreen building={c.building} char={c.char} dao={c.dao} varTree={c.varTree} flags={c.flags} time={c.time} inline onClose={c.closeBuilding} onPray={c.handlePray} onClinic={c.handleClinicService} />
  ),
  [BUILDING_TYPE.LIBRARY]: (c) => (
    <LibraryScreen building={c.building} char={c.char} skills={c.skills} flags={c.flags} time={c.time} inline
      chronicleCopy={chronicleCopyBook({ time: c.time, varTree: c.varTree }, c.room?.name || c.building.district)}
      onClose={c.closeBuilding} onReadBook={c.handleReadBook} onReadChronicle={c.handleReadChronicle} onBuyBook={c.handleBuyBook} onChaojing={c.handleChaojing} />
  ),
  [BUILDING_TYPE.BANK]: (c) => (
    <BankScreen building={c.building} char={c.char} time={c.time} deposit={c.deposit} depositedAt={c.depositedAt} inline onClose={c.closeBuilding} onDeposit={c.handleDeposit} onWithdraw={c.handleWithdraw} />
  ),
  [BUILDING_TYPE.PAWN]: (c) => (
    <PawnScreen building={c.building} char={c.char} inv={c.inv} pledgedItems={c.pledgedItems} inline onClose={c.closeBuilding} onPledge={c.handlePledge} onRedeem={c.handleRedeem}
      time={c.time} flags={c.flags} companionState={c.companionState || gameStore.getState().companionState} onBuyBlind={c.handleBuyBlindBox} onAppraise={c.handleAppraise} effectiveSpecial={c.effectiveSpecialNow}
      covet={c.varTree?.世界?.朵朵心动 || null} onCovet={c.handleDuoduoCovet} />
  ),
  [BUILDING_TYPE.BOUNTY]: (c) => (
    <BountyScreen building={c.building} flags={c.flags} questProgress={c.questProgress} varTree={c.varTree} inline onClose={c.closeBuilding} onAcceptBounty={c.handleAcceptBounty} onClaimBounty={c.handleClaimBounty} onAcceptDynamicBounty={c.handleAcceptDynamicBounty} onClaimDynamicBounty={c.handleClaimDynamicBounty} onAcceptCommission={c.handleAcceptCommission} onClaimCommission={c.handleClaimCommission} />
  ),
  [BUILDING_TYPE.FORGE]: (c) => (
    <ForgeScreen building={c.building} char={c.char} time={c.time} flags={c.flags} inline onClose={c.closeBuilding} onCommission={c.handleForgeCommission} onCookwareCommission={c.handleCookwareCommission} onDesign={c.handleForgeDesign} />
  ),
  [BUILDING_TYPE.JEWELRY]: (c) => (
    <JadeShopScreen building={{ ...c.building, flags: c.flags }} char={c.char} inv={c.inv} time={c.time} inline onClose={c.closeBuilding} onDesign={c.handleJadeDesign} onCraft={c.handleJadeCraft} />
  ),
  [BUILDING_TYPE.GAMBLESTONE]: (c) => (
    <GambleStoneScreen building={c.building} char={c.char} time={c.time}
      onMinimizeChange={c.setGambleStoneMinimized} onClose={c.closeBuilding}
      roomNpcs={(c.room.npcs || []).filter(n => (n.gambleBidder || n.name === "兰姐" || n.name === "温掌柜") && isNpcVisibleInInnerRoom(c.room.name, c.innerRoomName, n))}
      negotiation={c.gambleNegotiation} suwanFavor={c.varTree?.角色?.苏宛?.好感度} playerSpecial={c.effectiveSpecialNow}
      onTalk={c.handleGambleTalk} onSettle={c.handleGambleSettle} onInspect={c.handleGambleInspect} />
  ),
  [BUILDING_TYPE.TEAHOUSE]: venueOr((c) => (
    <TeahouseScreen building={c.building} char={c.char} flags={c.flags} time={c.time} inline onClose={c.closeBuilding} onListenRumor={c.handleListenRumor} />
  )),
  [BUILDING_TYPE.SECT_ENTRY]: (c) => (
    <SectEntryScreen building={c.building} char={c.char} flags={c.flags} varTree={c.varTree} inline
      narratorAffection={c.sectMasterAffection} questProgress={c.questProgress} onClose={c.closeBuilding} onJoinSect={c.handleJoinSect} onLeaveSect={c.handleLeaveSect} />
  ),
  [BUILDING_TYPE.AUCTION]: (c) => (
    <AuctionScreen building={c.building} char={c.char} inv={c.inv} inline onClose={c.closeBuilding} onWin={c.handleAuctionWin} onExtraWin={c.handleAuctionExtraWin} />
  ),
  [BUILDING_TYPE.KITCHEN]: (c) => (
    <CookingScreen building={c.building} char={c.char} inv={c.inv} inline onClose={c.closeBuilding} onCook={c.handleCook}
      onEnterKitchen={c.handleKitchenEnter} kitchenActive={c.varTree?.世界?.驻灶?.active === true}
      lead={<LaosunTutorialLead building={c.building} handlers={c.kitchenHandlers} />} />
  ),
  [BUILDING_TYPE.CHEST]: (c) => (
    <ChestScreen building={c.building} inv={c.inv} setInv={c.setInv} inline onClose={c.closeBuilding} />
  ),
  [BUILDING_TYPE.ESCORT]: escortScreen,
  ...(DungeonScreen ? { [BUILDING_TYPE.DUNGEON]: (c) => (
    <Suspense fallback={null}>
      <DungeonScreen
        building={c.building}
        char={c.char}
        inv={c.inv}
        skills={c.skills}
        effectiveSpecialNow={c.effectiveSpecialNow}
        onClose={c.closeBuilding}
        inline
        addLog={c.addLog}
        jotNote={c.jotNote}
        captureUndo={c.captureUndo}
        runCommand={c.runCommand}
        act={c.act}
        onGoldenEgg={c.handleGoldenEgg}
      />
    </Suspense>
  ) } : {}),
};

// 现货商店族：8 种商店类型共用同一块 TradingScreen（含 craft 定制页签）。
for (const type of [
  BUILDING_TYPE.SHOP, BUILDING_TYPE.SMITHY, BUILDING_TYPE.ANTIQUE, BUILDING_TYPE.MEDICINE,
  BUILDING_TYPE.CLOTH, BUILDING_TYPE.GROCERY, BUILDING_TYPE.BLACKMARKET, BUILDING_TYPE.SECTSHOP,
]) {
  BUILDING_SCREENS[type] = paomaAware(shopScreen);
}

function ClosedBuilding({ c, text }) {
  return (
    <div style={{ padding: 12, color: "var(--text)", fontSize: "var(--fs-sm)" }}>
      <div style={{ color: "var(--accent)", marginBottom: 6 }}>{c.building.name}</div>
      <div style={{ marginBottom: 10 }}>{text}</div>
      <Button variant="chrome" font="native" type="button" onClick={c.closeBuilding}>离开</Button>
    </div>
  );
}

export function renderBuildingScreen(type, c) {
  const closed = buildingClosedReason(c.building, c.building?.district ?? c.room?.name, c.varTree);
  if (closed) return <ClosedBuilding c={c} text={closed} />;
  return BUILDING_SCREENS[type]?.(c) ?? null;
}
