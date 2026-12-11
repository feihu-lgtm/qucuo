// 中栏「书信」：通讯录 + 往来对话 + 写信栏，长在中栏里，不再是浮在正文上的弹层
// （旧弹层把写信栏挤出屏外，最下面的回复栏根本看不见）。
// 通讯录按最近一封往来倒排，最新的在最上；点开一位，下面按时间排出你一封、他一封的往来，
// 对方随信寄来的礼挂在那封信上，点「领取」才入背包；写信栏可附礼，礼随信在途，信到之日交到对方手上。
// 手机上只有一栏：先看通讯录，点开某人进对话，左上「通讯录」返回。样式在 panels.css 的「书信」段。
import React, { useEffect, useRef, useState } from "react";
import { useGameStore } from "../../../store/gameStore.js";
import { useSessionUi, setLetterContact, setCenterView, sessionUiStore } from "../../../store/sessionUiStore.js";
import { useLetterContacts, useLetterThread, useLetterInTransit, useRendezvousPlaces, useRendezvousById, useRendezvousWith } from "../../../app/letters.js";
import { getTimeStr } from "../../../utils/mudHelpers.js";
import NpcAvatar from "../../components/NpcAvatar.jsx";
import ItemThumb from "../../components/ItemThumb.jsx";
import GiftPicker from "../../components/GiftPicker.jsx";
import RendezvousPicker from "../../components/RendezvousPicker.jsx";
import { contactTagsOf, inviteAnswerableOf, letterTagOf, presentWithYouOf, travelingWithYouOf } from "../../../store/letterView.js";

const EMPTY = [];

function ContactRow({ contact, active, onOpen, tag }) {
  const preview = contact.lastTurn == null ? "尚未通信" : `${contact.fromMe ? "你：" : ""}${contact.preview}`;
  return (
    <button type="button" className="letters-contact" aria-current={active ? "true" : undefined} onClick={() => onOpen(contact.name)}>
      <NpcAvatar name={contact.name} size="sm" />
      <span className="letters-contact-main">
        <span className="letters-contact-line">
          <span className="letters-contact-name">{contact.name}</span>
          {contact.lastTurn != null && <span className="letters-contact-time">{getTimeStr(contact.lastTurn).split("·").slice(0, 2).join("　")}</span>}
        </span>
        <span className="letters-contact-line">
          <span className="letters-contact-preview" data-silent={contact.lastTurn == null ? "" : undefined}>{preview}</span>
          {tag && <span className="letters-tag" data-tone={tag.tone}>{tag.label}</span>}
          {contact.pendingGifts > 0 && <span className="letters-tag" data-tone="gift">有礼</span>}
          {contact.unread > 0 && <span className="letters-tag" data-tone="unread">{contact.unread}</span>}
          {contact.inTransit && <span className="letters-tag">在途</span>}
        </span>
      </span>
    </button>
  );
}

const RDV_STATUS = {
  pending: ["在路上", "pending"],
  arrived: ["已到，等你", "arrived"],
  met: ["见到了", "met"],
  done: ["见到了", "met"],
  missed: ["没等到你", "missed"],
  declined: ["没来", "missed"],
};

function RendezvousCard({ rdv }) {
  if (!rdv) return null;
  let [label, tone] = RDV_STATUS[rdv.status] || ["", ""];
  // 回信到之前只知道信寄出去了；回信到了才知道应没应
  if (rdv.status === "pending") [label, tone] = rdv.replied ? ["已应约", "accepted"] : ["等回音", "pending"];
  if (rdv.status === "declined" && rdv.replied) [label, tone] = ["婉拒了", "missed"];
  const place = rdv.inner ? `${rdv.district}·${rdv.inner}` : rdv.district;
  return (
    <div className="letters-rdv" data-tone={tone}>
      <span className="letters-rdv-mark" aria-hidden="true">约</span>
      <span className="letters-rdv-main">
        <span className="letters-rdv-place">{place}</span>
        <span className="letters-rdv-time">{getTimeStr(rdv.arriveAt).split("·").slice(0, 2).join("　")}到，等到{getTimeStr(rdv.leaveAt).split("·").slice(0, 2).join("　")}</span>
      </span>
      <span className="letters-rdv-status">{label}</span>
    </div>
  );
}

function Bubble({ msg, name, onClaim, onAction, rendezvous, onInvite, inviteOpen }) {
  const senderLabel = !msg.fromMe && msg.coSenders?.length > 1 ? msg.coSenders.join("、") : name;
  const kindLabel = msg.fromMe ? "你寄出" : msg.kind === "reply" ? `${senderLabel}回信` : `${senderLabel}来信`;
  // MAIL-2：带事由的来信标频道事由（急报 / 邀约 / 节令……），寒暄不标
  const tag = msg.fromMe ? null : letterTagOf(msg);
  return (
    <div className="letters-msg" data-mine={msg.fromMe ? "" : undefined}>
      {!msg.fromMe && <NpcAvatar name={name} size="sm" />}
      <div className="letters-bubble">
        <div className="letters-bubble-meta">
          {kindLabel}　{getTimeStr(msg.turn).split("·").slice(0, 2).join("　")}
          {tag && <span className="letters-tag" data-tone={tag.tone}>{tag.label}</span>}
        </div>
        {!msg.fromMe && msg.causeEvents?.length > 0 && (
          <div className="letters-cause">为何来信：前些日子{msg.causeEvents[0]}。</div>
        )}
        <div className="letters-bubble-body">{msg.content}</div>
        {msg.rendezvousId && <RendezvousCard rdv={rendezvous?.[msg.rendezvousId]} />}
        {inviteOpen && (
          <div className="letters-invite" role="group" aria-label="邀约作答">
            <button type="button" className="entry-btn" data-variant="primary" data-size="sm" onClick={() => onInvite(msg.letterId, "accept")}>应下</button>
            <button type="button" className="entry-btn" data-size="sm" onClick={() => onInvite(msg.letterId, "decline")}>婉拒</button>
            <button type="button" className="entry-btn" data-size="sm" onClick={() => onInvite(msg.letterId, "defer")}>回头再说</button>
          </div>
        )}
        {msg.giftItem && (
          <div className="letters-gift">
            <ItemThumb item={msg.giftItem} size="sm" />
            <span className="letters-gift-main">
              <span className="letters-gift-label">{msg.fromMe ? "随信附礼" : "随信寄来"}</span>
              <span className="q" data-quality={msg.giftItem.quality || "白"}>{msg.giftItem.name}</span>
            </span>
            {msg.giftPending && (
              <button type="button" className="entry-btn" data-variant="primary" data-size="sm" onClick={() => onClaim(msg.index)}>领取</button>
            )}
            {!msg.fromMe && !msg.giftPending && <span className="letters-gift-done">已领</span>}
          </div>
        )}
        {!msg.giftItem && msg.gift && (
          <div className="letters-gift-text">{msg.fromMe ? `随信附礼「${msg.gift}」` : `随信回赠「${msg.gift}」`}</div>
        )}
        {!msg.fromMe && msg.moneyGift > 0 && (
          <div className="letters-gift letters-money-gift">
            <span className="letters-gift-main">
              <span className="letters-gift-label">随信附银</span>
              <span>{msg.moneyGift} 两</span>
            </span>
            {!msg.giftItem && msg.giftPending && (
              <button type="button" className="entry-btn" data-variant="primary" data-size="sm" onClick={() => onClaim(msg.index)}>领取</button>
            )}
            {msg.moneyClaimed && <span className="letters-gift-done">已领</span>}
          </div>
        )}
        {!msg.fromMe && msg.actions?.length > 0 && (
          <div className="letters-actions">
            {msg.actionDone
              ? <span className="letters-action-done">已选：{msg.actionLabel || msg.actionDone}</span>
              : msg.actions.map((act) => (
                <button
                  key={act.id}
                  type="button"
                  className="entry-btn letters-action-btn"
                  data-size="sm"
                  onClick={() => onAction?.(msg.index, act.id)}
                >
                  {act.label}
                </button>
              ))}
          </div>
        )}
      </div>
    </div>
  );
}

function Thread({ name, pigeonHandlers, onBack }) {
  const thread = useLetterThread(name);
  const inTransit = useLetterInTransit(name);
  const pigeons = useGameStore((s) => s.char?.pigeons || 0);
  const inv = useGameStore((s) => s.inv || EMPTY);
  const draftGift = useSessionUi((s) => s.letterGiftDraft);
  const hasUnread = useGameStore((s) => (s.varTree?.世界?.来信箱 || EMPTY).some((l) => l?.npcName === name && !l.read));
  // 打开谁就清谁的未读。只在真有未读时调用：处理器每次都会开一条追踪，无条件调用会和重渲染互相触发。
  const markRef = useRef(pigeonHandlers?.markLettersRead);
  markRef.current = pigeonHandlers?.markLettersRead;
  useEffect(() => { if (hasUnread) markRef.current?.(name); }, [name, hasUnread]);
  const places = useRendezvousPlaces();
  const rendezvous = useRendezvousById();
  const activeRdv = useRendezvousWith(name);
  const now = useGameStore((s) => s.time || 0);
  const varTree = useGameStore((s) => s.varTree);
  // 随你同行（出战或同行替补）的人就在身边：不写信、不约见，有话当面说
  const traveling = useGameStore((s) => travelingWithYouOf(s, name));
  const sameRoom = useGameStore((s) => !travelingWithYouOf(s, name) && presentWithYouOf(s, name));
  // MAIL-4：邀约信还没定论的，在信里出「应下 / 婉拒 / 回头再说」
  const inviteOpen = (msg) => inviteAnswerableOf(varTree, msg, now);
  return (
    <ThreadPane
      name={name} thread={thread} inTransit={inTransit} pigeons={pigeons} inv={inv}
      draftGift={draftGift} pigeonHandlers={pigeonHandlers} onBack={onBack}
      places={places} rendezvous={rendezvous} activeRdv={traveling ? null : activeRdv} now={now} inviteOpen={inviteOpen}
      traveling={traveling}
      sameRoom={sameRoom}
    />
  );
}

// 寄信结果可能是同步对象，也可能是调度层包出来的 Promise：落定且确实寄出才回调。
export function whenSent(outcome, onSent) {
  return Promise.resolve(outcome).then((result) => { if (result?.sent) onSent(); return !!result?.sent; });
}

// 往来对话（只吃 props，便于测试）：消息流 + 写信栏 + 附礼弹层。
export function ThreadPane({ name, thread = EMPTY, inTransit = false, pigeons = 0, inv = EMPTY, draftGift = null, pigeonHandlers, onBack, places = EMPTY, rendezvous = null, activeRdv = null, now = 0, inviteOpen = () => false, traveling = false, sameRoom = false }) {
  const [text, setText] = useState("");
  const [planning, setPlanning] = useState(false);
  const [gift, setGift] = useState(draftGift || null);
  const [picking, setPicking] = useState(false);
  const endRef = useRef(null);

  // 从人物页带来的附礼草稿用一次即清
  useEffect(() => { if (draftGift) sessionUiStore.setState({ letterGiftDraft: null }); }, [draftGift]);
  useEffect(() => { endRef.current?.scrollIntoView?.({ block: "end" }); }, [name, thread.length]);

  const canSend = pigeons > 0 && text.trim().length > 0;
  const send = () => {
    if (!canSend) return;
    // 指令调度包了一层，拿回来的是 Promise：等它落定再清写信栏，否则寄出后原文和附礼还留着，再点一下就重寄。
    whenSent(pigeonHandlers?.sendPigeonLetter?.(name, text, { channel: "pigeon", gift, fromLetters: true }), () => { setText(""); setGift(null); });
  };

  return (
    <div className="letters-thread">
      <div className="letters-thread-head">
        <button type="button" className="entry-btn letters-back" data-variant="text" onClick={onBack}>通讯录</button>
        <NpcAvatar name={name} size="sm" />
        <span className="letters-thread-name">{name}</span>
        {activeRdv
          ? <span className="letters-thread-status" data-tone="rdv">{activeRdv.status === "arrived"
            ? `正在${activeRdv.inner || activeRdv.district}等你`
            : activeRdv.replied
              ? `应约在${activeRdv.inner || activeRdv.district}，${getTimeStr(activeRdv.arriveAt).split("·").slice(0, 2).join("　")}到`
              : `约在${activeRdv.inner || activeRdv.district}，等回音`}</span>
          : inTransit && <span className="letters-thread-status">信在路上，等回音</span>}
      </div>
      <div className="letters-messages">
        {thread.length === 0 && <div className="letters-empty">还没有和{name}通过信。写一封吧，信鸽认得路。</div>}
        {thread.map((msg) => (
          <Bubble
            key={`${msg.index}-${msg.turn}`}
            msg={msg}
            name={name}
            rendezvous={rendezvous}
            onClaim={(index) => pigeonHandlers?.claimLetterGift?.(name, index)}
            onAction={(index, actionId) => pigeonHandlers?.resolveLetterAction?.(name, index, actionId)}
            inviteOpen={inviteOpen(msg)}
            onInvite={(letterId, answer) => pigeonHandlers?.answerInvite?.(letterId, answer)}
          />
        ))}
        <div ref={endRef} />
      </div>
      {traveling || sameRoom ? (
        <div className="letters-composer letters-composer--together" role="note">
          {traveling ? `${name}正随你同行，就在身边` : `${name}就在这间屋里`}——有话当面说，送礼也当面送（点人名或在人物页「送礼」），不必飞鸽传书。
        </div>
      ) : (
      <div className="letters-composer">
        {gift && (
          <div className="letters-composer-gift">
            <ItemThumb item={typeof gift === "object" ? gift : { name: gift }} size="sm" />
            <span>随信附礼<span className="q" data-quality={gift.quality || "白"}>「{gift.name || gift}」</span></span>
            <button type="button" className="entry-btn" data-variant="text" onClick={() => setGift(null)}>不附了</button>
          </div>
        )}
        <textarea
          className="letters-input"
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) { e.preventDefault(); send(); } }}
          placeholder={`写给${name}的信……`}
          rows={3}
        />
        <div className="letters-composer-bar">
          <button type="button" className="entry-btn" data-size="sm" onClick={() => setPicking(true)}>{gift ? "换一件礼" : "附礼"}</button>
          <button
            type="button"
            className="entry-btn letters-rdv-btn"
            data-size="sm"
            disabled={!!activeRdv}
            title={activeRdv ? `已约在${activeRdv.inner ? `${activeRdv.district}·${activeRdv.inner}` : activeRdv.district}` : `约${name}在某处相见`}
            onClick={() => setPlanning(true)}
          >
            {activeRdv ? "已有约" : "约会"}
          </button>
          <span className="letters-composer-hint">{pigeons > 0 ? `信鸽 ${pigeons} 只` : "没有信鸽：来信时鸽子会留下一只，或去驿站买"}</span>
          <button type="button" className="entry-btn" data-variant="primary" data-size="sm" disabled={!canSend} onClick={send}>放飞信鸽</button>
        </div>
      </div>
      )}
      {planning && (
        <RendezvousPicker
          name={name}
          places={places}
          now={now}
          pigeons={pigeons}
          onClose={() => setPlanning(false)}
          onPick={(place) => { whenSent(pigeonHandlers?.sendRendezvous?.(name, place), () => setPlanning(false)); }}
        />
      )}
      {picking && (
        <GiftPicker
          title={`随信寄给${name}`}
          note="礼随信在途，信到之日交到对方手上。"
          inv={inv}
          confirmLabel="附上"
          onClose={() => setPicking(false)}
          onPick={(item) => { setGift(item); setPicking(false); }}
        />
      )}
    </div>
  );
}

export default function LettersView({ hidden, pigeonHandlers }) {
  const contacts = useLetterContacts();
  const contact = useSessionUi((s) => s.letterContact);
  const varTree = useGameStore((s) => s.varTree);
  if (hidden) return null;
  return <LettersBoard contacts={contacts} contact={contact} pigeonHandlers={pigeonHandlers} contactTags={contactTagsOf(varTree)} />;
}

// 通讯录 + 对话两栏（只吃 props；对话栏仍经 Thread 读当前联系人的往来）。
export function LettersBoard({ contacts = EMPTY, contact = null, pigeonHandlers, renderThread, contactTags = {} }) {
  return (
    <section className="letters-view" data-open={contact ? "" : undefined} aria-label="书信">
      <aside className="letters-contacts">
        <div className="letters-contacts-head">
          <span className="entry-label">通讯录</span>
          <button type="button" className="entry-btn" data-variant="text" onClick={() => setCenterView("story")}>回到正文</button>
        </div>
        {contacts.length === 0 && <div className="letters-empty">还没有可通信的人。与人结识之后，就能互通书信。</div>}
        <div className="letters-contact-list">
          {contacts.map((c) => (
            <ContactRow key={c.name} contact={c} active={c.name === contact} onOpen={setLetterContact} tag={contactTags[c.name]} />
          ))}
        </div>
      </aside>
      {contact ? (
        renderThread
          ? renderThread(contact)
          : <Thread key={contact} name={contact} pigeonHandlers={pigeonHandlers} onBack={() => setLetterContact(null)} />
      ) : (
        <div className="letters-thread letters-thread--placeholder">
          <div className="letters-empty">从左边的通讯录里点开一位，就能看你们的往来，也能写信。</div>
        </div>
      )}
    </section>
  );
}
