// 委托卡片的事实行与「还差什么」：告示栏与右栏任务面共用，只把事实连起来，不是正文。
import { itemTier } from "../../../domain/data/items/tierNames.js";
export const factLine = (c) => {
  if (c.kind === "punish") return `找${c.target.name}${c.target.title ? `（${c.target.title}）` : ""} · 人在${c.target.district}`;
  if (c.kind === "spar") return `跟${c.target.name}${c.target.title ? `（${c.target.title}）` : ""}切磋赢一场 · 人在${c.target.district}`;
  return `要「${c.item.name}」${c.item.quality ? `（${itemTier(c.item).name}）` : ""} · ${c.item.district}「${c.item.shopName}」有卖`;
};
export const waitLine = (c) => (c.kind === "fetch" ? "东西还没到手" : c.kind === "spar" ? "还没赢下这一场" : "人还没打服");
