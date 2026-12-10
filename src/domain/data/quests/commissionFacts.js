// 委托卡片的事实标题与事实行：说书人还没写成或写不出时用。只把事实连起来，不是正文。
import { itemTier } from "../items/tierNames.js";
const CATEGORY_LABEL = { weapon: "兵刃", armor: "护甲", accessory: "饰物", misc: "杂物" };

export function factTitle(c) {
  if (c?.kind === "punish") return `教训${c.target?.name || ""}`;
  if (c?.kind === "spar") return `切磋赢${c.target?.name || ""}一场`;
  if (c?.kind === "deliver") return `替${c.giver || ""}捎信给${c.target?.name || ""}`;
  if (c?.kind === "cook") return `替${c.giver || ""}下厨做菜`;
  if (c?.kind === "collect_debt") return `替${c.giver || ""}向${c.target?.name || ""}收账`;
  if (c?.kind === "brawl") return `替${c.giver || ""}带打${c.target?.name || ""}`;
  if (c?.kind === "craft") return `替${c.giver || ""}造一件${c.craftReq?.minQuality || "绿"}品${CATEGORY_LABEL[c.craftReq?.category] || "器物"}`;
  return `捎一件「${c?.item?.name || ""}」`;
}

export function factLine(c) {
  if (!c) return "";
  if (c.factLine) return c.factLine;
  const who = (t) => `${t?.name || ""}${t?.title ? `（${t.title}）` : ""}`;
  if (c.kind === "punish") return `找${who(c.target)} · 人在${c.target?.district || ""}`;
  if (c.kind === "spar") return `跟${who(c.target)}切磋赢一场 · 人在${c.target?.district || ""}`;
  if (c.kind === "deliver") return `替${c.giver || ""}捎信给${who(c.target)} · 人在${c.target?.district || ""}`;
  if (c.kind === "cook") return `在${c.cookReq?.district || c.giverDistrict || ""}灶台做一道${c.cookReq?.minTier || "中品"}以上菜肴`;
  if (c.kind === "collect_debt") return `向${who(c.target)}追回${c.debtAmount || 30}两欠账 · 人在${c.target?.district || ""}`;
  if (c.kind === "brawl") return `替${c.giver || ""}出头打赢${who(c.target)} · 人在${c.target?.district || ""}`;
  if (c.kind === "craft") return `打造一件${c.craftReq?.minQuality || "绿"}品以上${CATEGORY_LABEL[c.craftReq?.category] || "器物"}交给${c.giver || ""}`;
  return `要「${c.item?.name || ""}」${c.item?.quality ? `（${itemTier(c.item).name}）` : ""} · ${c.item?.district || ""}「${c.item?.shopName || ""}」有卖`;
}
