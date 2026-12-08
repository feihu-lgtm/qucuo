// 书信：通讯录与往来对话（纯函数，只读存档）。
// ---------------------------------------------------------------------------
// 存档里每个人的书信往来都在 varTree.角色[名].飞鸽，一条一封：
//   dir: "send" 我寄出 / "reply" 对方回信 / "recv" 对方主动来信；content、turn，
//   gift 礼名，giftItem 礼本体，giftClaimed=false 表示对方寄来的礼还没领。
// 世界.来信箱只是「主动来信」的收件记录（带 read 已读位），未读数从它算。
// 通讯录按最近一封往来的时间倒排：最新的在最上面。

const DIR_FROM_ME = new Set(["send"]);

function lettersOf(varTree, name) {
  const list = varTree?.角色?.[name]?.飞鸽;
  return Array.isArray(list) ? list : [];
}

// 一位联系人的往来，按时间正序；index 是在 飞鸽 数组里的原始下标（领礼按它寻址）。
export function threadOf(varTree, name) {
  return lettersOf(varTree, name)
    .map((entry, index) => ({
      index,
      fromMe: DIR_FROM_ME.has(entry?.dir),
      kind: entry?.dir || "recv",
      content: String(entry?.content || ""),
      turn: Number.isFinite(entry?.turn) ? entry.turn : 0,
      gift: entry?.gift || null,
      giftItem: entry?.giftItem || null,
      giftPending: (!!entry?.giftItem && entry.giftClaimed === false) || (Number(entry?.moneyGift) > 0 && entry.moneyClaimed === false),
      moneyGift: Number(entry?.moneyGift) || 0,
      moneyClaimed: entry?.moneyClaimed === true,
      rendezvousId: entry?.rendezvousId || null,
      causeEvents: Array.isArray(entry?.causeEvents) ? entry.causeEvents : null,
      channel: entry?.channel || null, // MAIL-2：来信频道与事由（老信无，视作寒暄）
      letterId: entry?.letterId || null, // MAIL-4：邀约信作答按 letterId 对账
      reason: entry?.reason || null,
      ...(Array.isArray(entry?.coSenders) ? { coSenders: entry.coSenders } : {}),
      ...(Array.isArray(entry?.actions) ? { actions: entry.actions } : {}),
      ...(entry?.actionDone ? { actionDone: entry.actionDone, actionLabel: entry.actionLabel || entry.actionDone } : {}),
    }))
    .sort((a, b) => a.turn - b.turn || a.index - b.index);
}

// 通讯录：有过书信往来的人，外加 extraNames（已认识、可通信的人）作为「尚未通信」的联系人。
// 每项 { name, lastTurn, preview, fromMe, unread, pendingGifts, inTransit }，最新往来在前，
// 尚未通信的排在最后、按名字排。
export function buildContacts(varTree, { extraNames = [], exclude = [] } = {}) {
  const chars = varTree?.角色 || {};
  const skip = new Set(exclude.filter(Boolean));
  const inbox = varTree?.世界?.来信箱 || [];
  const pending = varTree?.世界?.飞鸽待回 || [];
  const unreadBy = {};
  for (const letter of inbox) {
    if (letter && !letter.read && letter.npcName) unreadBy[letter.npcName] = (unreadBy[letter.npcName] || 0) + 1;
  }
  const transitBy = {};
  for (const letter of pending) if (letter?.npcName) transitBy[letter.npcName] = true;

  const withMail = [];
  for (const name of Object.keys(chars)) {
    if (skip.has(name)) continue;
    const thread = threadOf(varTree, name);
    if (!thread.length) continue;
    const last = thread[thread.length - 1];
    withMail.push({
      name,
      lastTurn: last.turn,
      preview: last.content,
      fromMe: last.fromMe,
      unread: unreadBy[name] || 0,
      pendingGifts: thread.filter((m) => m.giftPending).length,
      inTransit: !!transitBy[name],
    });
  }
  withMail.sort((a, b) => b.lastTurn - a.lastTurn || b.unread - a.unread || a.name.localeCompare(b.name));

  const listed = new Set(withMail.map((c) => c.name));
  const silent = [...new Set(extraNames.filter((n) => n && !listed.has(n) && !skip.has(n)))]
    .sort((a, b) => a.localeCompare(b))
    .map((name) => ({ name, lastTurn: null, preview: "", fromMe: false, unread: 0, pendingGifts: 0, inTransit: !!transitBy[name] }));
  return [...withMail, ...silent];
}
