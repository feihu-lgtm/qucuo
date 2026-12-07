// COOK-9 食业网 · 掌柜飞鸽急报：在途（来信待发）与已到（来信箱）里带 foodMeta 的信，点开弹窗处理。
// 处理方式只有后端认的两条：回信出主意（飞鸽寄给该掌柜，后端按智谋/魅力确定性检定一次）或亲自回店镇场；
// 「记为已阅」走既有 markLettersRead（按写信人）。每店 7 日至多一封、每周至多起一桩风控，由后端限流。
import React, { useState } from "react";
import ModalShell from "../../primitives/ModalShell.jsx";
import { LETTER_COOLDOWN_DAYS } from "../../../store/foodNetworkView.js";

const KIND_LINE = { 求援: "连欠铺租三日，求东家拿主意", 挖角: "同行出高价挖帮厨", 加征: "官府差役上门加征铺税", 奇闻: "食客说菜里吃出怪事，满街议论", 怪料: "地宫商人兜售来路不明的怪料" };

function LetterDialog({ letter, pigeons, onClose, onReply, onMarkRead }) {
  const replyBlock = letter.writerStatusLabel ? `${letter.npcName}${letter.writerStatusLabel}，信送不到`
    : pigeons <= 0 ? "没有信鸽——去驿站买鸽子再回信"
      : letter.replyChecked ? "这桩已经按回信检定过了"
        : !letter.needsAction ? "这桩已经平了，不必再出主意" : null;
  return (
    <ModalShell title={`${letter.room} · ${letter.kind}`} onClose={onClose} layer="dialog" panelClassName="fn-letter-panel">
      <div className="fn-letter">
        <div className="fn-sub">{letter.district}分号掌柜{letter.npcName}，第 {letter.day} 日起事：{KIND_LINE[letter.kind] || "店里出了事"}{letter.kind === "求援" ? `（欠 ${letter.arrears} 两）` : ""}</div>
        <div className="fn-sub">现状：{letter.kind === "求援" ? (letter.needsAction ? "仍在连欠铺租" : "欠租已缓过来") : letter.incidentLabel || (letter.selfResolved ? "掌柜自己摆平了" : "—")}</div>
        {letter.where === "pending"
          ? <p className="fn-note">信鸽还在路上，信到了才看得见正文。</p>
          : <p className="fn-letter-text">{letter.content}</p>}
        <div className="fn-line">
          <span className="fn-act">
            <button type="button" className="fn-btn" data-variant="primary" disabled={Boolean(replyBlock)} onClick={() => onReply?.(letter.npcName)}>回信出主意</button>
            {replyBlock && <small className="fn-dim">{replyBlock}</small>}
          </span>
          {letter.where === "inbox" && !letter.read && <button type="button" className="fn-btn" onClick={() => onMarkRead?.(letter.npcName)}>记为已阅</button>}
        </div>
        <p className="fn-note">也可亲自回{letter.room}坐镇，风波当场平息。</p>
      </div>
    </ModalShell>
  );
}

function LettersSection({ view, onReply, onMarkRead }) {
  const [openId, setOpenId] = useState(null);
  const letter = view.letters.find((l) => l.id === openId) || null;
  return (
    <section className="fn-sec" aria-label="飞鸽急报">
      <h3 className="fn-sec-label">飞鸽急报<span>每店 {LETTER_COOLDOWN_DAYS} 日至多一封 · 信鸽 {view.pigeons}</span></h3>
      {view.letters.length === 0 && <p className="fn-dim">各分号眼下没有急报。</p>}
      {view.letters.map(l => (
        <button type="button" key={l.id} className="fn-letter-row" data-action={l.needsAction} data-read={l.read} onClick={() => setOpenId(l.id)}>
          <span>{l.room} · {l.kind}</span>
          <span className="fn-dim">{l.where === "pending" ? "在途" : l.read ? "已阅" : "未读"}{l.needsAction ? " · 待处理" : ""}</span>
        </button>
      ))}
      {letter && <LetterDialog letter={letter} pigeons={view.pigeons} onClose={() => setOpenId(null)} onReply={onReply} onMarkRead={onMarkRead} />}
    </section>
  );
}

export { LettersSection };
