// NPC 互动菜单
// 点击"此地之人"里的NPC名字，不再直接触发look，而是先弹出四选一菜单：
// 切磋（战斗系统，本版占位——见下方注释）
// 偷窃（成功率与好感度线性正相关，本版占位）
// 对话（复用现有 talk 交互模式，立即可用）
// 送礼（依赖 take 系统，把背包物品送给NPC，立即可用）
//
// 切磋和偷窃这次先只做入口和提示，不做具体战斗/概率逻辑——
// 那两块涉及独立的数据结构（招式表、性格权重、回合状态机），
// 量级足够大，应该单独验证 UI 骨架没问题之后再往里填，
// 不然一次性塞进来出了问题不好定位是骨架错了还是逻辑错了。

import GiftPicker from "./GiftPicker.jsx";
import { giftableItems } from "../../store/bagView.js";
import { useGameStore } from "../../store/gameStore.js";
import React, { useLayoutEffect, useState } from "react";
import ModalShell, { ModalCancel } from "../primitives/ModalShell.jsx";
import {
  beginPanelMorph, capture, captureList, consumeCapture, finishPanelMorph, play, playList, revealFrom, withFollowing,
} from "../motion/flip.js";
import NpcAvatar from "./NpcAvatar.jsx";
import { npcDisplayArtUrl } from "../art/art.js";
import { gameStore } from "../../store/gameStore.js";
import { useArtTier } from "../../store/sessionUiStore.js";
import ArtTierToggle from "./ArtTierToggle.jsx";
import { activeCrimeFor } from "../../store/crimeView.js";

// 会伤和气的动作：标题用朱红字提醒（夜色精修：朱红只给要紧处，其余动作用正文色）。
const DANGER_ACTIONS = new Set(["steal", "lethalDuel"]);
// 菜单态面板宽度；送礼态改用 GiftPicker 自己的 .gift-picker-panel 版式。
const MENU_PANEL = { width: 340 };

// 放大/收起时点中的面板：事件里记下、提交后的 useLayoutEffect 里取走（同一时刻只开一张菜单）。
let zoomPanel = null;

export default function NpcActionMenu({ npc, inv, initialZoom = false, onClose, onTalk, onGift, onDuel, onSteal, onCopyTome, tomeCopy = null, onLook, onLearnSkill, onTrade, onInviteCompanion, companionUnlocked, inviteBlocked = false, ocRoutes = [], onOcRecruit, onRecallCompanion, onGoldenEgg, nemesisActive = false, lethalBlockReason = null, sparBlockReason = null, extra = null }) {
  useArtTier(); // v0.24.20：订阅立绘档位（三档），切档即时重绘本组件立绘
  const [showGiftPicker, setShowGiftPicker] = useState(false);
  // 送礼可挑背包里的件，也可挑食盒（菜库）里的菜
  const varTree = useGameStore((st) => st.varTree);
  const giftable = giftableItems(inv, varTree);
  // 同壳换页（模式 b）：外壳不重挂，面板变大时外框从旧矩形揭示，新内容后半程淡入。
  useLayoutEffect(() => { finishPanelMorph(); }, [showGiftPicker]);
  // 点头像放大立绘（人物栏点头像时直接以放大态打开）；没有立绘的人物只有印章，不放大。
  const portraitUrl = npcDisplayArtUrl(npc?.name, npc, gameStore.getState());
  const [zoom, setZoom] = useState(Boolean(initialZoom && portraitUrl));
  // 头像↔立绘（模式 b）：两者是不同节点，按“旧图矩形→新图矩形”等比接力；名牌文字与下方操作让位平移，
  // 面板变高时外框揭示。以放大态打开时不播。
  const toggleZoom = (event, next) => {
    const src = event?.currentTarget;
    const panel = src?.closest?.(".ui-modal-panel") || null;
    zoomPanel = panel;
    if (panel) {
      capture("npc-zoom-panel", panel);
      capture("npc-zoom-art", src.querySelector("img") || src);
      const head = panel.querySelector(".npc-menu-head");
      captureList("npc-zoom-follow", [panel.querySelector(".npc-menu-head-text"), ...withFollowing(head?.nextElementSibling)]);
    }
    setZoom(next);
  };
  useLayoutEffect(() => {
    const panel = zoomPanel;
    zoomPanel = null;
    if (!panel) return;
    const target = zoom
      ? panel.querySelector(".npc-menu-portrait img")
      : panel.querySelector(".npc-menu-head > .npc-ava .npc-ava-img") || panel.querySelector(".npc-menu-head > .npc-ava");
    const first = consumeCapture("npc-zoom-art");
    if (target && first) play(target, first, { token: "--cont-menu", uniform: true });
    playList("npc-zoom-follow", { token: "--cont-menu" });
    revealFrom(panel, consumeCapture("npc-zoom-panel"));
  }, [zoom]);
  // SHOP-1 / PR-933：人人都有今日货、包裹除挂载外都能买；随行队友（未留守）同样开放交易并享队友折上折。
  const isMerchant = !npc.stationed;
  // 伙伴候选（雪豹/墨团等）：官方六件套之外单独一个"邀请入队"按钮，只在
  // 尚未解锁且已认人（inviteBlocked 由上层按 companionInviteBlock 算好）时出现——已经入队的伙伴角色不需要再邀请一次，六件套照常可用
  // （细看/送礼/拜师/偷窃仍然对已入队的雪豹开放；切磋自 B02 起对自己人收着，见下）。
  const canInvite = (!!npc.companionCandidate || !!npc.imported) && !companionUnlocked && !inviteBlocked;
  // B02：自己人不切磋——判据在 companion.js ownTeamSparBlock，由上层算好经 prop
  // 传入（照 lethalBlockReason 惯例）。不无声隐藏，给 deterministic 原因。

  const crime = activeCrimeFor(npc.name);
  const ACTIONS = [
    { key: "look", label: "细看", desc: "端详其人", available: true, onClick: () => { onLook(npc); onClose(); } },
    { key: "duel", label: "切磋", desc: sparBlockReason || "以武会友，点到为止", available: !sparBlockReason, onClick: sparBlockReason ? () => {} : () => { onDuel(npc); onClose(); } },
    // WO-23C2d：生死战显式入口——只对 active 宿敌出现，文案明写「也决生死」。
    // WO-23C7：任务关键/过客宿敌入口禁用给 deterministic 原因，不隐藏无声——
    // available:false 时 onClick 置空，菜单只剩一句解释。
    // BATTLE-1：眼前正在行凶的人——见义勇为即生死相搏
    ...(crime ? [{
      key: "lethalDuel", label: "见义勇为", desc: `制止${crime.victim}身上的这桩恶行，生死相搏`,
      available: true, onClick: () => { onDuel(npc, { lethal: true }); onClose(); },
    }] : []),
    ...(nemesisActive && !crime ? [{
      key: "lethalDuel", label: "生死战",
      desc: lethalBlockReason || "既分高下，也决生死",
      available: !lethalBlockReason,
      onClick: lethalBlockReason ? () => {} : () => { onDuel(npc, { lethal: true }); onClose(); },
    }] : []),
    { key: "steal", label: "偷窃", desc: "趁其不备，顺手牵羊", available: true, onClick: () => onSteal(npc) },
    { key: "talk", label: "对话", desc: "上前搭话", available: true, onClick: () => { onTalk(npc); onClose(); } },
    { key: "gift", label: "送礼", desc: "赠人以物，结个善缘", available: true, onClick: (event) => { beginPanelMorph(event?.currentTarget); setShowGiftPicker(true); } },
    { key: "learn", label: "拜师", desc: "求教一身本事", available: true, onClick: () => { onLearnSkill(npc); onClose(); } },
    // LORE-1b 借阅抄录：只对账上实名持卷的人出现；判门（在场/润笔/已抄过）与落账在处理器内重裁
    ...(tomeCopy && onCopyTome ? [{
      key: "copyTome", label: "借阅抄录", desc: `${tomeCopy.title} · 润笔 ${tomeCopy.cost} 两 · 闭门誊抄 ${tomeCopy.hours} 时辰`,
      available: true, button: true, onClick: () => { onCopyTome(npc); onClose(); },
    }] : []),
    ...(isMerchant ? [{ key: "trade", label: "交易", desc: "买卖货品", available: true, onClick: () => { onTrade(npc); onClose(); } }] : []),
    ...(canInvite ? [{ key: "invite", label: "邀请入队", desc: "结为同行的伙伴", available: true, onClick: () => { onInviteCompanion(npc); onClose(); } }] : []),
    // OC 冒险者四路招募（雇佣/凭交情/人情/青梅）——路线清单由 ocMenuRoutes 按条件给出
    ...ocRoutes.map((r) => ({
      key: `oc_${r.route}`, label: r.label, desc: r.desc, available: true,
      onClick: () => { onOcRecruit?.(npc, r.route); onClose(); },
    })),
    // 元朵朵专属：金鸟金蛋每日签到（每自然日一颗，当天已领会提示金鸟只来一趟）
    ...(npc.name === "元朵朵" ? [{ key: "goldenEgg", label: "金鸟金蛋", desc: "每日一颗，讨个彩头", available: true, onClick: () => { onGoldenEgg?.(npc); onClose(); } }] : []),
    // 留守队友在该房间可被唤回
    ...(npc.stationed && npc.companion ? [{ key: "recall", label: "跟上我", desc: "唤回身边，结伴同行", available: true, onClick: () => { onRecallCompanion?.(npc); onClose(); } }] : []),
  ];

  const backToMenu = (event) => { beginPanelMorph(event?.currentTarget); setShowGiftPicker(false); };

  // 送礼态与菜单态共用同一个外壳：Esc/点遮罩在送礼态是“返回菜单”，不播收回。
  return (
    <ModalShell
      onClose={showGiftPicker ? () => setShowGiftPicker(false) : onClose}
      exitAnimation={!showGiftPicker}
      layer="dialog" backdrop="soft" mobile="sheet" showClose={false}
      ariaLabel={showGiftPicker ? `送给${npc.name}` : `与${npc.name}互动`}
      panelClassName={showGiftPicker ? "gift-picker-panel" : ""}
      panelStyle={showGiftPicker ? undefined : MENU_PANEL}
    >
      {showGiftPicker ? (
        <GiftPicker
          bare
          title={`送给${npc.name}`}
          note="当面交到对方手上。"
          inv={giftable}
          confirmLabel="送出"
          onClose={backToMenu}
          onPick={(item) => { onGift(npc, item); onClose(); }}
        />
      ) : (<>
      {zoom && (
        <button type="button" className="npc-menu-portrait" onClick={(event) => toggleZoom(event, false)} title="收起立绘" aria-label={`收起${npc.name}的立绘`}>
          <img src={portraitUrl} alt={npc.name} />
        </button>
      )}
      {portraitUrl && (
        <div className="npc-menu-art-tier" data-zoom={zoom || undefined} onClick={(e) => e.stopPropagation()}>
          <ArtTierToggle />
        </div>
      )}
      <div className="npc-menu-head">
        {!zoom && (
          <NpcAvatar
            name={npc.name}
            src={portraitUrl}
            size="lg"
            onClick={portraitUrl ? (event) => toggleZoom(event, true) : undefined}
            title={portraitUrl ? "放大立绘" : undefined}
          />
        )}
        <div className="npc-menu-head-text">
          <div className="npc-menu-title">{npc.name}{npc.intimate ? " ♥" : ""}</div>
          <div className="npc-menu-brief">{npc.brief}</div>
        </div>
      </div>

      <div className="mobile-action-grid" style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 8 }}>
        {ACTIONS.map((a) => {
          // 借阅抄录用原生按钮（Review 修）：键盘 Tab 可聚焦、Enter/空格可触发；其余卡沿用原写法
          const Card = a.button ? "button" : "div";
          return (
            <Card
              key={a.key}
              type={a.button ? "button" : undefined}
              className="mobile-action-choice npc-action-card"
              onClick={a.onClick} data-on={Boolean(a.available)} data-tone={DANGER_ACTIONS.has(a.key) ? "danger" : undefined}
            >
              <div className="npc-action-label">{a.label}</div>
              <div className="npc-action-desc">{a.desc}</div>
            </Card>
          );
        })}
      </div>

      {/* 队友的装备三槽等额外区块（GlobalOverlays 按人物身份传入；非队友没有） */}
      {extra}

      <div style={{ textAlign: "center", marginTop: 14 }}>
        <ModalCancel className="mobile-touch-target" onClick={onClose} style={{ cursor: "pointer", color: "var(--text-dim)", fontSize: "var(--fs-xs)" }}>取消</ModalCancel>
      </div>
      </>)}
    </ModalShell>
  );
}
