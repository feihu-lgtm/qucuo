// 行程（MAIL-1，设计稿 §六；右栏独立一面）：每条一行，点开看详情——何人何事、在哪、几时、因何而来，
// 能当场做的事（走到会场门前进盛事、人不到时托人捎礼、写信问一声）就在详情里给按钮。纯展示，喂 itineraryView 一帧即可渲染。
// 色调：soon 黄（6 时辰内开始）、late 红（等候时段内人不在约定处）、arrived 绿（人在等 / 盛事就在此地）、missed 灰。
// 零内联样式，颜色只取令牌；组件写成普通 function、文件末尾统一导出。
import React, { useState } from "react";
import { QUCUO_QUESTS } from "../../../domain/data/quests/qucuoQuests.js";
import { openCeremonyDoor, openLetters } from "../../../store/sessionUiStore.js";
import "./itinerary.css";

const ORIGIN_TEXT = Object.freeze({
  player: "你飞鸽约下的", letter: "对方来信里约下的", invite: "对方邀你会面",
  npc_birthday: "熟人的生辰", missing_contact: "久未通信的熟人",
});

function timeNote(item) {
  if (item.ongoing) return "正在办";
  if (item.status === "pending") return item.hoursLeft === null ? "" : item.hoursLeft === 0 ? "此刻开始" : `还有 ${item.hoursLeft} 时辰`;
  if (item.status === "arrived") return `再等 ${item.hoursToEnd} 时辰`;
  if (item.status === "met") return "已见上";
  if (item.status === "missed") return "已错过";
  return "";
}

const questTitle = (id) => (id ? QUCUO_QUESTS.find((q) => q.id === id)?.title || "" : "");

function DetailLine({ label, children }) {
  if (!children) return null;
  return (
    <div className="itin-detail-line">
      <span className="itin-detail-label">{label}</span>
      <span className="itin-detail-value">{children}</span>
    </div>
  );
}

// 盛事是怎么知道的：亲眼见过、熟人来信、有人提起、自家的事（玩家不全知，不知道的根本不会列出来）
function knownText(item) {
  if (item.knownVia === "目睹") return `你在${item.district}亲眼见着`;
  if (item.knownVia === "书信") return item.knownFrom ? `${item.knownFrom}来信相告` : "来信相告";
  if (item.knownVia === "风声") return item.knownFrom ? `${item.knownFrom}说话间提起` : "听人提起";
  if (item.knownVia === "自家") return "你自己的事";
  return "";
}

function guestText(guests) {
  if (!guests?.length) return "";
  const shown = guests.slice(0, 6).join("、");
  return guests.length > 6 ? `${shown}等 ${guests.length} 人` : shown;
}

function ItineraryDetail({ item, onRegards, onGo = null, currentDistrict = "" }) {
  const ceremony = item.source === "ceremony";
  const when = ceremony
    ? (item.startLabel ? `${item.startLabel}开办，仪程随时辰推进，去晚了可能已散席` : "")
    : [item.startLabel && `${item.startLabel}起`, item.endLabel && item.endLabel !== item.startLabel && `等到${item.endLabel}`].filter(Boolean).join("，");
  const status = [timeNote(item), item.toneNote].filter(Boolean).join("，");
  const matter = item.agendaLabel ? `${item.agendaLabel}：${item.agendaText}` : (!ceremony && item.note && item.note !== item.title ? item.note : "");
  const place = item.place ? (item.here ? `${item.place}（你就在此地）` : item.place) : "";
  return (
    <div className="itin-detail">
      <DetailLine label={ceremony ? "何事" : "何人"}>{ceremony ? item.title : item.npcName}</DetailLine>
      <DetailLine label="何处">{place}</DetailLine>
      <DetailLine label="时辰">{when}</DetailLine>
      <DetailLine label="眼下">{status}</DetailLine>
      <DetailLine label="事由">{matter}</DetailLine>
      <DetailLine label="缘由">{item.cause}</DetailLine>
      <DetailLine label="宾客">{guestText(item.guests)}</DetailLine>
      <DetailLine label="来由">{ceremony ? knownText(item) : ORIGIN_TEXT[item.origin] || ""}</DetailLine>
      <DetailLine label="关联任务">{questTitle(item.questId)}</DetailLine>
      <div className="itin-detail-actions">
        {ceremony && item.atVenue && item.ceremonyId && (
          <button type="button" className="itin-detail-btn" data-gold="" onClick={() => openCeremonyDoor(item.ceremonyId)}>
            到门口看看
          </button>
        )}
        {ceremony && item.here && !item.atVenue && <span className="itin-detail-hint">会场设在{item.place}，走到那间房门前才进得去。</span>}
        {ceremony && !item.here && <span className="itin-detail-hint">到了{item.place}，在本面「此地可入」就能进去。</span>}
        {ceremony && !item.here && item.ceremonyId && onRegards && (
          <button type="button" className="itin-detail-btn" onClick={() => onRegards(item.ceremonyId)}>人不到礼到 · 托人捎礼</button>
        )}
        {!ceremony && onGo && item.source === "rendezvous" && item.district && item.district !== currentDistrict && (item.status === "pending" || item.status === "arrived" || item.agendaOpen) && (
          <button type="button" className="itin-detail-btn" data-gold="" onClick={() => onGo(item.district)}>
            前往{item.district}
          </button>
        )}
        {!ceremony && item.npcName && item.status !== "missed" && (
          <button type="button" className="itin-detail-btn" onClick={() => openLetters(item.npcName)}>写信给{item.npcName}</button>
        )}
      </div>
    </div>
  );
}

function ItineraryRow({ item, open, onToggle, onRegards, onGo, currentDistrict }) {
  return (
    <div className="itin-item" data-open={open}>
      <button type="button" className="itin-row" data-tone={item.tone} data-kind={item.kind}
        aria-expanded={open} onClick={onToggle}>
        <span className="itin-kind">{item.kindLabel}</span>
        <span className="itin-main">
          <span className="itin-who">{item.title || item.npcName || item.note}</span>
          <span className="itin-place">{item.place}</span>
        </span>
        <span className="itin-time">
          {timeNote(item)}
          {item.toneNote && <small>{item.toneNote}</small>}
        </span>
      </button>
      {open && <ItineraryDetail item={item} onRegards={onRegards} onGo={onGo} currentDistrict={currentDistrict} />}
    </div>
  );
}

function ItineraryList({ view, onRegards = null, onGo = null, currentDistrict = "" }) {
  const [openId, setOpenId] = useState(null);
  if (!view.all.length) return <div className="quest-empty-hint">眼下没有约下的行程。飞鸽约人、应下邀约或赶赴盛事，都会记在这里。</div>;
  return (
    <div className="itin-list" aria-label="行程">
      {view.all.map(item => (
        <ItineraryRow key={item.id} item={item} open={openId === item.id} onRegards={onRegards} onGo={onGo} currentDistrict={currentDistrict}
          onToggle={() => setOpenId(cur => (cur === item.id ? null : item.id))} />
      ))}
    </div>
  );
}

export { ItineraryList };
