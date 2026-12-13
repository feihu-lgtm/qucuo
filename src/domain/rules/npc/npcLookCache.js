// 端详簿：看 NPC 时 AI 写的外貌描写存进存档（varTree.世界.端详簿），
// 此人「看得见的状态」没变就直接复用，不再请 AI。
//
// 签名只收影响「容貌装束、气色伤势、神态里的生熟」的字段：
//   来历、人设、装束（含品类）、收着的礼、衣着状态、伤势档、好感档、生熟。
// 地点与最近交谈的逐字内容不进签名——每说一句话都会变，进了就永远命中不了；
// 生熟只认「有没有过往/交谈/书信」这一位，初见变相识时自然重写一次。
// 好感与伤势按档分，不按点数：好感 +1 不该让描写重写，跨档（冷淡→亲近）才该。
// 每人只留最新一条（覆盖写），簿子大小以见过的人数为上限。
// 存在存档而不是 localStorage：人物状态是这一局的，换档、云存档都要跟着走；
// 物品/武学的描述与局无关，仍走 infra/inspectCache 的跨档缓存。

import { buildNpcContext } from "./npcContext.js";
import { labeledGear } from "./npcLookBrief.js";

export const LOOK_BOOK = "端详簿";

function hurtTier(hp) {
  if (!Array.isArray(hp) || !(hp[1] > 0)) return "无恙";
  const ratio = hp[0] / hp[1];
  if (ratio >= 1) return "无恙";
  return ratio >= 0.5 ? "轻伤" : "重伤";
}

function favorTier(fav) {
  if (typeof fav !== "number") return "";
  return String(Math.max(0, Math.min(4, Math.floor(fav / 20))));
}

export function npcLookSignature(npc, { trade = null, state = {}, familiar = false } = {}) {
  if (!npc?.name) return "";
  const ctx = buildNpcContext(npc, state, { trade });
  const kept = [...new Set((npc.keptItems || []).map((i) => (typeof i === "string" ? i : i?.name)).filter(Boolean))];
  return JSON.stringify([
    ctx.brief,
    ctx.persona,
    labeledGear(npc, ctx.gear),
    kept,
    ctx.exposure || "",
    hurtTier(ctx.hp),
    favorTier(ctx.favorability),
    familiar ? "相识" : "初见",
  ]);
}

export function readNpcLook(varTree, name, sig) {
  if (!name || !sig) return null;
  const entry = varTree?.世界?.[LOOK_BOOK]?.[name];
  return entry && entry.sig === sig && typeof entry.text === "string" && entry.text.trim() ? entry.text : null;
}

export function writeNpcLook(varTree, name, sig, text) {
  const tree = varTree || {};
  if (!name || !sig || typeof text !== "string" || !text.trim()) return tree;
  const world = tree.世界 || {};
  return { ...tree, 世界: { ...world, [LOOK_BOOK]: { ...(world[LOOK_BOOK] || {}), [name]: { sig, text } } } };
}
