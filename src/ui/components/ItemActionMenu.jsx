// 物品次级操作面板（⑤消耗品服用 / ⑧地上物采摘 共用）
// 打开来源：
//   ·「包袱」里消耗品的「⊙用」按钮 → 探索态物品：查看 / 服食 / 送人(选房间NPC) / 卖掉(选房间商人)
//   ·「此地之物」里地上物的名字        → 地上物：查看 / 采摘
// 送人/卖掉需要"指定房间里的人"——本面板内嵌一个房间NPC选择器（picker）。
// 一切结算仍走父组件传进来的确定性 handler，本组件只负责选择与转交，不自行改状态。
import React, { useLayoutEffect, useState } from "react";
import { QUCUO_SHOPS, hasOcShop } from "../../domain/data/shops/qucuoShops.js";
import { recipeNameOfItem } from "../../domain/data/items/catalogOps.js";
import { buildItemMenuFacts } from "../../app/buildingWorld.js";
import ModalShell, { ModalCancel } from "../primitives/ModalShell.jsx";
import {
  beginPanelMorph, capture, captureList, consumeCapture, finishPanelMorph, play, playList, revealFrom, withFollowing,
} from "../motion/flip.js";
import ItemIcon from "./ItemIcon.jsx";
import { itemArtUrl } from "../art/art.js";
import TierName from "./TierName.jsx";
import { itemTier } from "../../domain/data/items/tierNames.js";
import { useGameStore } from "../../store/gameStore.js";
import { setTicketArmed } from "../../store/sessionUiStore.js";
import { INTIMATE_TICKET_NAME } from "../../store/intimateTicketView.js";

// 放大/收起时点中的面板：事件里记下、提交后的 useLayoutEffect 里取走（同一时刻只开一张菜单）。
let zoomPanel = null;

export default function ItemActionMenu({
  item, mode = "inventory", roomNpcs = [], initialZoom = false,
  canConsume = false,
  onClose, onInspect, onConsume, onGive, onSell, onCollect, onEquip,
  awakenReady = false, onInscribe,
}) {
  const [picker, setPicker] = useState(null); // null | "give" | "sell" | "ticket"
  const companionState = useGameStore((st) => st.companionState);
  // 主菜单与选人子页同壳换页（模式 b）：外框揭示 + 新内容后半程淡入。
  const openPicker = (event, next) => { beginPanelMorph(event?.currentTarget); setPicker(next); };
  useLayoutEffect(() => { finishPanelMorph(); }, [picker]);
  // 物品实物图：菜单抬头放一枚，点一下放大；从包袱/装备的图标点进来时直接以放大态打开。
  const hasArt = Boolean(itemArtUrl(item));
  const [zoom, setZoom] = useState(Boolean(initialZoom && hasArt));
  // 放大/收起（模式 b）：图从小图矩形等比缩放到大图矩形，下方标题与操作让位平移，
  // 面板变高时外框揭示；以放大态打开时不播。
  const toggleZoom = (event) => {
    const btn = event?.currentTarget;
    const panel = btn?.closest?.(".ui-modal-panel") || null;
    zoomPanel = panel;
    if (panel) {
      capture("item-zoom-panel", panel);
      capture("item-zoom-art", btn.querySelector(".item-art") || btn);
      captureList("item-zoom-follow", withFollowing(btn.nextElementSibling));
    }
    setZoom((z) => !z);
  };
  useLayoutEffect(() => {
    const panel = zoomPanel;
    zoomPanel = null;
    if (!panel) return;
    const art = panel.querySelector(".item-menu-art .item-art") || panel.querySelector(".item-menu-art");
    const first = consumeCapture("item-zoom-art");
    if (art && first) play(art, first, { token: "--cont-menu", uniform: true });
    playList("item-zoom-follow", { token: "--cont-menu" });
    revealFrom(panel, consumeCapture("item-zoom-panel"));
  }, [zoom]);
  const name = typeof item === "object" ? item.name : item;
  const quality = typeof item === "object" ? item.quality : null;
  // 可装备判定：武器/护甲/饰品三类。右栏「装备」区本来就能点着穿脱，但玩家捡到一件甲
  // 多半是直接在「包袱」里点开它——那时这个面板若只有查看/服食/送人/卖掉，就会显得
  // "这甲穿不上"。故此处也给一个装备入口，两处同走 toggleEquip，状态一致。
  const isObj = typeof item === "object";
  const canEquip = isObj && ["weapon", "armor", "accessory"].includes(item.category);
  const isRecipeScroll = !!recipeNameOfItem(item);
  const equipped = isObj && !!item.equipped;
  const statLabel = isObj ? (item.atk != null ? `攻${item.atk}` : item.def != null ? `防${item.def}` : "") : "";
  const menuFacts = buildItemMenuFacts(item);

  const merchantsHere = roomNpcs.filter(n => QUCUO_SHOPS[n.name] || hasOcShop(n.name));

  // 外壳给面板默认的底色（--bg-panel）、描边（--border）、内边距 20 与 90vw 上限，与原写法相同。
  // 原 z 410 并入 dialog 档：它在 GlobalOverlays 里挂在 NpcActionMenu 之后，同档仍压在上面。
  const shellProps = { onClose, layer: "dialog", backdrop: "soft", mobile: "sheet", showClose: false, panelStyle: { width: 320 } };
  const cell = (enabled) => ({
    cursor: enabled ? "pointer" : "not-allowed", padding: "12px 10px", borderRadius: 0, textAlign: "center",
    background: "var(--bg)", border: `1px solid var(--border)`, opacity: enabled ? 1 : 0.4,
  });

  // 「女眷一次卡」主动使用（小狐狸钦定：从物品详情里用，不在输入栏上点）：选定对谁亮卡，
  // 下一句对她的亲密举动发出时附上亮卡；只是备下，不当场烧卡，也不替玩家说话。
  const isTicket = name === INTIMATE_TICKET_NAME;
  const ticketTargets = isTicket ? [
    ...roomNpcs.filter((n) => n?.name && !n.beast),
    ...Object.values(companionState || {}).filter((c) => c?.unlocked && c?.data && !c?.stationed && !c?.beast && !c?.data?.beast)
      .map((c) => ({ name: c.label || c.data.name, brief: c.data.brief || "随行同伴" })),
  ].filter((n, i, all) => all.findIndex((m) => m.name === n.name) === i) : [];

  // ── 房间NPC选择器（送人/卖掉/亮卡）──
  if (picker) {
    const list = picker === "sell" ? merchantsHere : picker === "ticket" ? ticketTargets : roomNpcs;
    const title = picker === "sell" ? "卖给谁（此地商家）" : picker === "ticket" ? "对谁亮卡（下一句亲密举动时亮出）" : "送给谁（此地之人）";
    const act = picker === "sell" ? onSell : picker === "ticket" ? (n) => setTicketArmed(n.name) : onGive;
    return (
      <ModalShell {...shellProps} ariaLabel={title}>
        <div style={{ color: "var(--accent)", fontSize: "var(--fs-md)", marginBottom: 12 }}>{title}</div>
        {list.length === 0 ? (
          <div style={{ color: "var(--text-dim)", fontSize: "var(--fs-sm)", marginBottom: 12 }}>
            {picker === "sell" ? "此地没有肯收货的商家。" : picker === "ticket" ? "眼前没有可以亮卡的人。" : "此地无人可赠。"}
          </div>
        ) : (
          <div className="mobile-action-grid mobile-action-list" style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            {list.map((n) => (
              <div key={n.name}
                className="mobile-action-choice item-target-row"
                onClick={() => { act(n, item); onClose(); }}>
                <span style={{ color: "var(--accent)", fontSize: "var(--fs-md)" }}>{n.name}</span>
                <span style={{ color: "var(--text-dim)", fontSize: "var(--fs-2xs)", marginLeft: 6 }}>{n.brief}</span>
              </div>
            ))}
          </div>
        )}
        <div style={{ textAlign: "center", marginTop: 14 }}>
          <span className="mobile-touch-target" onClick={(event) => openPicker(event, null)} style={{ cursor: "pointer", color: "var(--text-dim)", fontSize: "var(--fs-xs)" }}>返回</span>
        </div>
      </ModalShell>
    );
  }

  // ── 主菜单 ──
  const actions = mode === "ground"
    ? [
        { key: "collect", label: "采摘", desc: "收入囊中", enabled: true, onClick: () => { onCollect(item); onClose(); } },
        { key: "look", label: "查看", desc: "端详此物", enabled: true, onClick: () => { onInspect(item); onClose(); } },
      ]
    : [
        // WO-23D2 器物觉醒入口：账本 ready 且仍装备中才出现——可觉醒是系统账，UI 只读
        ...(awakenReady && typeof onInscribe === "function"
          ? [{ key: "inscribe", label: "铭文", desc: "兵器灵性已醒，为它刻下铭文", enabled: true, onClick: () => { onInscribe(item); onClose(); } }]
          : []),
        { key: "look", label: "查看", desc: "端详此物", enabled: true, onClick: () => { onInspect(item); onClose(); } },
        // 可装备之物：把「服食」位换成「穿戴/卸下」；不可装备的照旧显示服食。
        canEquip
          ? { key: "equip", label: equipped ? "卸下" : "穿戴", desc: equipped ? "解下此物" : (statLabel ? `装备（${statLabel}）` : "装备此物"), enabled: !!onEquip, onClick: () => { if (onEquip) { onEquip(item); onClose(); } } }
          : isRecipeScroll
            ? { key: "eat", label: "使用", desc: "研读食谱，学会此菜", enabled: true, onClick: () => { onConsume(item); onClose(); } }
            : { key: "eat", label: "服食", desc: "当场服用", enabled: canConsume, onClick: () => { if (canConsume) { onConsume(item); onClose(); } } },
        ...(isTicket
          ? [{ key: "ticket", label: "主动使用", desc: "选定对谁亮卡", enabled: ticketTargets.length > 0, onClick: (event) => { if (ticketTargets.length) openPicker(event, "ticket"); } }]
          : []),
        { key: "give", label: "送人", desc: "赠予此地之人", enabled: roomNpcs.length > 0, onClick: (event) => { if (roomNpcs.length) openPicker(event, "give"); } },
        { key: "sell", label: "卖掉", desc: "卖给此地商家", enabled: merchantsHere.length > 0, onClick: (event) => { if (merchantsHere.length) openPicker(event, "sell"); } },
      ];

  return (
    <ModalShell {...shellProps} ariaLabel={`${name} 的操作`}>
      {hasArt && (
        <button
          type="button"
          className="item-menu-art"
          data-zoom={zoom}
          onClick={toggleZoom}
          title={zoom ? "收起" : "放大看看"}
          aria-label={zoom ? `收起${name}的图` : `放大${name}的图`}
        >
          <ItemIcon item={item} size={zoom ? "zoom" : "lg"} />
        </button>
      )}
      <div style={{ color: quality ? undefined : "var(--accent)", fontSize: "var(--fs-base)", marginBottom: 4 }}>
        {name}{quality ? <span style={{ fontSize: "var(--fs-xs)", color: "var(--text-dim)", marginLeft: 6 }}>（<TierName tier={itemTier(item).tier} glow={item.glow}>{itemTier(item).name}</TierName>）</span> : null}
      </div>
      <div style={{ color: "var(--text-dim)", fontSize: "var(--fs-xs)", marginBottom: menuFacts.length ? 8 : 16 }}>
        {mode === "ground" ? "地上之物"
          : canEquip ? `${{ weapon: "兵器", armor: "护身之具", accessory: "随身饰物" }[item.category]}${equipped ? " · 已在身" : ""}`
          : isRecipeScroll ? "可研读菜谱" : canConsume ? "可服用之物" : "随身之物"}
      </div>
      {menuFacts.length > 0 && (
        <div className="item-menu-facts">
          {menuFacts.map(fact => <div key={fact}>{fact}</div>)}
        </div>
      )}
      <div className="mobile-action-grid" style={{ display: "grid", gridTemplateColumns: mode === "ground" ? "1fr 1fr" : "1fr 1fr", gap: 8 }}>
        {actions.map((a) => (
          <div key={a.key} className="mobile-action-choice" onClick={a.onClick} style={cell(a.enabled)}>
            <div style={{ color: "var(--accent)", fontSize: "var(--fs-md)", marginBottom: 3 }}>{a.label}</div>
            <div style={{ color: "var(--text-dim)", fontSize: "var(--fs-2xs)" }}>{a.desc}</div>
          </div>
        ))}
      </div>
      <div style={{ textAlign: "center", marginTop: 14 }}>
        <ModalCancel className="mobile-touch-target" onClick={onClose} style={{ cursor: "pointer", color: "var(--text-dim)", fontSize: "var(--fs-xs)" }}>取消</ModalCancel>
      </div>
    </ModalShell>
  );
}
