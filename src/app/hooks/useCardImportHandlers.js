import { useCallback } from "react";
import { featureCtx } from "../runtime/gameRuntime.js";
import { gameActions, gameStore, markGameReplaced } from "../../store/gameStore.js";
import { applyResult } from "../../features/run.js";
import { applyCharacterCard } from "../../features/character/logic.js";
import * as importedRegistry from "../../domain/rules/cards/importedRegistry.js";
import { deriveMovesetFromSkills, hpFromNeigong } from "../../domain/rules/npc/npcGeneration.js";
import { starterHp, starterSkillEntries } from "../../domain/rules/character/starterBuild.js";
import { unlockImportedCompanion } from "../../domain/rules/companion/companion.js";
import { childhoodStarterEffect, withChildhoodFavor } from "../../features/npc/ocRecruit.js";
import { FIXED_OC_BY_ID } from "../../domain/data/adventurers/adventurersIP.js";
import { OVERLAY, closeOverlay } from "../../store/uiStore.js";
import { stampLogEntries } from "../../domain/rules/log/logTypes.js";
import { migrateMartialDims } from "../../domain/rules/combat/martialDims.js";
import { martialV2On, hpCapOf, setMartialV2, MARTIAL_V2_FLAG } from "../../domain/rules/combat/martialScale.js";
import { ensureMartialV2 } from "../../domain/rules/combat/martialMigrateV2.js";

export function useCardImportHandlers({
  setVarTree, schedulerRef,
}) {
  // Store 直读（路线一）：char/skills/inv/companionState/log 的写全走 gameActions。
  const { setChar, setSkills, setInv, setCompanionState, setLog, setFlags } = gameActions;
  const addLog = (lines) => setLog((p) => [...p, ...stampLogEntries(lines, gameStore.getState().time)]);
  const handleImportNpcs = useCallback((npcs) => applyResult(featureCtx(), () => {
    const n = importedRegistry.registerImported(npcs, {});
    const withAff = npcs.filter(x => (x.affection || 0) !== 0);
    if (withAff.length) {
      setVarTree(t => {
        const chars = { ...(t.角色 || {}) };
        for (const x of withAff) {
          chars[x.name] = { ...(chars[x.name] || {}), 好感度: Math.max(0, Math.min(100, x.affection)) };
        }
        return { ...t, 角色: chars };
      });
    }
    const here = importedRegistry.getImportedResidentNames()
      .filter(nm => npcs.some(x => x.name === nm));
    addLog([
      { t: "sys", text: `  ${n} 人已入册：${npcs.map(x => x.name).join("、")}` },
      { t: "sys", text: "  他们的人设已挂上世界书，行走江湖时遇到便会照此登场。" },
      ...(here.length
        ? [{ t: "sys", text: `  其中 ${here.join("、")} 驻场于此，此刻已在场。` }]
        : []),
    ]);
  }, { feature: "cards.importNpcs" }), [setVarTree, addLog]);

  const handleImportPlayer = useCallback((player, opening) => applyResult(featureCtx(), () => {
    setChar(c => {
      const next = { ...c };
      if (player.name) next.name = player.name;
      if (player.gender) next.gender = player.gender;
      if (player.special) next.special = { ...(c.special || {}), ...player.special };
      if (player.bodyProfile || player.bodyProfilePrivate) {
        next.bodyProfile = { ...(c.bodyProfile || {}), ...(player.bodyProfile || {}), ...(player.bodyProfilePrivate || {}) };
      }
      if (Number.isFinite(player.neigong)) next.neigong = player.neigong;
      if (Number.isFinite(player.waigong)) next.waigong = player.waigong;
      // 新版武学体系：卡片改写了修为或七维，按角色卡口径重迁移十七功，派生七维与内外功摘要随之同步
      const v2Rewrite = martialV2On() && (player.special || Number.isFinite(player.neigong) || Number.isFinite(player.waigong));
      if (v2Rewrite) {
        delete next.martialDims;
        Object.assign(next, ensureMartialV2(next, { skills: player.skills, fromCard: true, varTree: gameStore.getState().varTree }).char);
      }
      const maxHp = v2Rewrite ? hpCapOf(next.martialDims) : hpFromNeigong(next.neigong ?? 5, next.special?.体魄 ?? 5);
      const curRatio = (c.hp?.[1] ? c.hp[0] / c.hp[1] : 1);
      next.hp = [Math.max(1, Math.round(maxHp * curRatio)), maxHp];
      return next;
    });
    const cardResult = applyCharacterCard(gameStore.getState(), player, `ci${Date.now().toString(36)}_`);
    applyResult(featureCtx(), cardResult);
    const carried = cardResult.carriedCount;
    const filled = Object.values(player.bodyProfile || {}).filter(v => (v || "").trim()).length;
    const sk = (player.skills || []).length;
    addLog([
      { t: "sys", text: `  已按卡改写自身：体貌填了 ${filled}/7 项，七维已录${sk ? `，带 ${sk} 门武学` : ""}${carried ? `，${carried} 件随身物已入包` : ""}。` },
      ...(filled < 7 ? [{ t: "sys", text: "  余下几项去右栏「◈ 体貌」自己补，私密层那五项只能手填。" }] : []),
      // 开场改写是叙事正文（desc），不是旁白角色（narrator）；原先写成 "narr"，颜色表和正文样式都认不出
      ...(opening?.rewritten ? [{ t: "desc", text: `  ${opening.rewritten}` }] : []),
    ]);
  }, { feature: "cards.importPlayer" }), [setChar, setSkills, setInv, addLog]);

  const handleImportWorld = useCallback((items) => applyResult(featureCtx(), () => {
    const n = importedRegistry.registerImportedWorld(items, {});
    if (n) addLog([{ t: "sys", text: `  ${n} 条地理与规矩已入册，提到时自会浮现。` }]);
  }, { feature: "cards.importWorld" }), [addLog]);

  const handleCreateCharacter = ({ name, gender, fromCard, special, starterSkillId, starterAuxSkillId, starterCarry, bodyProfile, portraitUrl, childhood, heroOrigin = null, martialMode = "legacy" }) => applyResult(featureCtx(), () => {
    // 武学体系二选一（测试期）：先定开关再建角，新版在 flags 落旗，存档与读档据此沿用
    const v2Mode = martialMode === "v2";
    setMartialV2(v2Mode);
    setFlags((prev) => {
      const rest = (prev || []).filter((f) => f !== MARTIAL_V2_FLAG);
      return v2Mode ? [...rest, MARTIAL_V2_FLAG] : rest;
    });
    // v0.24.22：主修 + 可选辅修；正统通用武学与乡野杂学同走 findStarterSkill，查不到的 id 不落档。
    const starterEntries = fromCard ? [] : starterSkillEntries({ mainId: starterSkillId, auxId: starterAuxSkillId });
    const initialSkills = starterEntries.length && starterEntries[0].id === starterSkillId ? starterEntries : null;
    const createCharacter = () => {
      setChar(c => {
        const next = { ...c, name, gender };
        if (fromCard) {
          if (fromCard.special) next.special = { ...(c.special || {}), ...fromCard.special };
          if (fromCard.bodyProfile || fromCard.bodyProfilePrivate) {
            next.bodyProfile = { ...(c.bodyProfile || {}), ...(fromCard.bodyProfile || {}), ...(fromCard.bodyProfilePrivate || {}) };
          }
          if (Number.isFinite(fromCard.neigong)) next.neigong = fromCard.neigong;
          if (Number.isFinite(fromCard.waigong)) next.waigong = fromCard.waigong;
          const maxHp = hpFromNeigong(next.neigong ?? 5, next.special?.体魄 ?? 5);
          next.hp = [maxHp, maxHp];
          // MARTIAL-1：内外功被卡片覆盖后，预设迁移来的 martialDims 已 stale——
          // 丢弃后按卡片修为重迁移（底子快照=卡片值，不白送也不欠账）。
          delete next.martialDims;
          if (martialV2On()) {
            // 低修为卡（内外功都不高于 20）走起跑线，其余按老档口径迁移；skills 取卡上自带的武学
            Object.assign(next, ensureMartialV2(next, { skills: fromCard.skills, fromCard: true, varTree: gameStore.getState().varTree }).char);
            next.hp = [hpCapOf(next.martialDims), hpCapOf(next.martialDims)];
          } else next.martialDims = migrateMartialDims(next);
        } else if (special && initialSkills) {
          next.special = { ...special };
          if (bodyProfile) next.bodyProfile = { ...(c.bodyProfile || {}), ...bodyProfile };
          // 当前气血按含内功被动（如太极吐纳功 +12）的有效上限补满，hp[1] 只记基础上限（Devin Review #813）。
          if (martialV2On()) {
            delete next.martialDims;
            Object.assign(next, ensureMartialV2(next, { skills: initialSkills, isNew: true }).char);
            next.hp = starterHp(hpCapOf(next.martialDims), initialSkills);
          } else next.hp = starterHp(hpFromNeigong(next.neigong ?? 5, special.体魄), initialSkills);
          next.moveset = deriveMovesetFromSkills(initialSkills);
        }
        // 新角色自带头像标识：开局选的立绘记在本存档里，不去动别的存档共用的头像偏好。
        next.avatarId = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
        next.portrait = !fromCard && portraitUrl ? portraitUrl : "";
        if (!fromCard && heroOrigin) next.heroOrigin = heroOrigin;
        return next;
      });
      if (fromCard) {
        const cardResult = applyCharacterCard(gameStore.getState(), fromCard, "cc_");
        applyResult(featureCtx(), cardResult);
        const n = cardResult.carriedCount;
        const sk = (fromCard.skills || []).length;
        if (fromCard.persona || sk || n) {
          addLog([{ t: "sys", text: `  （已按入册的角色卡定下体貌与天赋${sk ? `，带 ${sk} 门武学` : ""}${n ? `，${n} 件随身物已入包、装备已上身` : ""}）` }]);
        }
      } else if (initialSkills) {
        setSkills(initialSkills);
        // 54 侠客预设的随身装备：与入册角色卡同一条落包/上身路径，兵刃护身各上身品阶最高的一件。
        if (Array.isArray(starterCarry) && starterCarry.length) {
          // 随身物说明里写的是原主名（「立春·折柳剑的随身兵刃」）——如今是你自己的东西
          const ownCarry = heroOrigin
            ? starterCarry.map((it) => (it && typeof it === "object" && typeof it.desc === "string"
              ? { ...it, desc: it.desc.split(`${heroOrigin}的`).join("你的").split(heroOrigin).join("你") }
              : it))
            : starterCarry;
          applyResult(featureCtx(), applyCharacterCard(gameStore.getState(), { carry: ownCarry }, "hero_"));
        }
      }
      const starterName = importedRegistry.getPendingStarterCompanion();
      if (starterName) {
        const npcData = importedRegistry.getImportedNpc(starterName);
        importedRegistry.clearPendingStarterCompanion();
        if (npcData) {
          setCompanionState(prev => unlockImportedCompanion(prev, npcData));
          addLog([{ t: "sys", text: `  （开局同行「${starterName}」已随队）` }]);
        }
      }
      // 单 B「青梅竹马同行」：旗与入队同一事务落这份新档（本函数即创角边界，全程同步无
      // await，markGameReplaced 收尾换代——写不到旧档）。不走 recruitOC（局中再邀语义），
      // 直接 childhoodStarterEffect 入槽 bondRoute=childhood 终身绑定；提示只报机制无成品叙事。
      if (childhood?.checked) {
        const adv = FIXED_OC_BY_ID[childhood.id] || FIXED_OC_BY_ID.adv_xu_mingyue;
        const eff = adv && childhoodStarterEffect(gameStore.getState().companionState, adv, childhood.name);
        if (eff) {
          setFlags((prev) => ((prev || []).includes(eff.flag) ? prev : [...(prev || []), eff.flag]));
          setCompanionState(eff.companionState);
          applyResult(featureCtx(), {
            changes: { varTree: (t) => withChildhoodFavor(t, eff.displayName) },
          }, { feature: "cards.childhoodFavor" });
          addLog([{ t: "sys", text: `  （${eff.displayName}随行入队${eff.followerName ? `，随从${eff.followerName}同行` : ""}）` }]);
        }
      }
      markGameReplaced();
    };
    const scheduler = schedulerRef.current;
    if (scheduler) scheduler.runSilently(createCharacter);
    else createCharacter();
    scheduler?.resetPlayed();
    closeOverlay(OVERLAY.CHAR_CREATE);
  }, { feature: "cards.createCharacter" });

  const handleOpeningFinish = () => {
    schedulerRef.current?.resetPlayed();
    closeOverlay(OVERLAY.OPENING);
  };

  const handleBodyProfileChange = (next) => applyResult(featureCtx(), {
    changes: { char: (c) => ({ ...c, bodyProfile: next }) },
  }, { feature: "character.bodyProfile" });

  return {
    handleImportNpcs,
    handleImportPlayer,
    handleImportWorld,
    handleCreateCharacter,
    handleOpeningFinish,
    handleBodyProfileChange,
  };
}
