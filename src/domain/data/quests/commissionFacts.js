// 委托卡片的事实标题：说书人还没写成或写不出时用。只把事实连起来，不是正文。
export function factTitle(c) {
  if (c?.kind === "punish") return `教训${c.target?.name || ""}`;
  if (c?.kind === "spar") return `切磋赢${c.target?.name || ""}一场`;
  return `捎一件「${c?.item?.name || ""}」`;
}
