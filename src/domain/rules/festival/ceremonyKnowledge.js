// 盛事的事实与「你怎么知道的」（小狐狸钦定：玩家不全知）。
// 各地的喜事、白事、六种变体由地宫插件的世界规则开张；玩家只经三条路知道一场盛事：
//   1. 目睹：人到了那个据点，眼前就是（本文件 ceremonySightRule 记账）；
//   2. 书信：主家或受邀宾客里有熟人，来信相请（letters/worldNews.js 起信，来信落地时约会条目带 ceremonyId）；
//   3. 主栏有人提起：回合末小模型判定后记账（ceremonyRumor.js，via「风声」）。
// 行程只列玩家知道的盛事；不知道的一概不列、不告示。纯函数、确定性、零 AI。
import { ceremonyKindOfState, ceremonyTitle, isSupportedCeremony } from "./ceremonyKinds.js";
import { getResidentNpcs } from "../../data/npc/residentNpcs.js";
import { getDistrictAnchor, getResidentRoomForNpc } from "../map/innerMap.js";

const names = (list) => (Array.isArray(list) ? list.filter(Boolean) : []);

// 主家：喜宴写新人，满月酒写那对夫妇，白事写逝者，其余写主角
export function ceremonyHosts(id, cur) {
  const cast = cur?.cast || {};
  const kind = ceremonyKindOfState(id, cur);
  if (kind === "wedding") return names(cast.couple);
  if (kind === "manyue") return names(cast.coupleNames);
  if (kind === "funeral") return names([cast.deceased]);
  return names([cast.protagonist]);
}

function residentTitle(district, name) {
  return (getResidentNpcs(district) || []).find((n) => n?.name === name)?.title || "";
}

// 为什么办：只写账上查得到的事实，不编情节
function causeOf(kind, hosts, cast, varTree) {
  const [a, b] = hosts;
  if (kind === "wedding") return b ? `${a}与${b}成亲` : `${a}成亲`;
  if (kind === "manyue") return `${hosts.join("、")}家的孩子满月`;
  if (kind === "shou") return `${a}做寿`;
  if (kind === "kaiye") return `${a}的铺子开张`;
  if (kind === "biwu") return `${a}比武招亲`;
  if (kind === "baishi") return `你拜${a}为师`;
  if (kind === "chushi") return `你学成出师，${a}设宴`;
  if (kind === "funeral") {
    const rec = varTree?.世界?.生死?.[a];
    if (rec?.violent || rec?.killer) return `${a}${rec.place ? `在${rec.place}` : ""}遇害身亡`;
    return `${a}过世`;
  }
  return "";
}

// 一场盛事的事实：显示名、缘由、在哪（主家所在的内层房，查不到只写据点）、主家身份、宾客
export function ceremonyFacts(id, cur, varTree = null) {
  const cast = cur?.cast || {};
  const district = cast.district || "";
  const kind = ceremonyKindOfState(id, cur);
  const hosts = ceremonyHosts(id, cur);
  const inner = hosts.map((n) => getResidentRoomForNpc(district, n)).find(Boolean) || null;
  return {
    id, kind, district, inner, title: ceremonyTitle(id, cur),
    place: inner ? `${district}·${inner}` : district,
    cause: causeOf(kind, hosts, cast, varTree),
    hosts, hostTitle: hosts[0] ? residentTitle(district, hosts[0]) : "",
    guests: names(cast.guests).filter((g) => typeof g === "string"),
  };
}

// 会场在哪：主家所在的内层房；查不到主家住处就落据点锚点（没有内层图的据点两者都是 null）
export function ceremonyVenue(id, cur) {
  const facts = ceremonyFacts(id, cur);
  return { district: facts.district, inner: facts.inner || getDistrictAnchor(facts.district) || null };
}

// 人在不在会场门前：同一据点、同一间内层房才算（与约会 playerAtPlace 同口径）。
// 人在家里、隔着几间房，盛事只是「此地有这么一场」，进门得自己走过去。
export function isAtCeremonyVenue(state, id, cur) {
  const venue = ceremonyVenue(id, cur);
  if (!venue.district || state?.room?.name !== venue.district) return false;
  const here = state?.innerRoomName || getDistrictAnchor(venue.district) || null;
  return here === venue.inner;
}

// 正在办、种类受支持、有据点的盛事
export function runningCeremonies(varTree) {
  return Object.entries(varTree?.世界?.盛事 || {})
    .filter(([id, cur]) => isSupportedCeremony(id, cur) && cur?.cast?.district);
}

// 你怎么知道这场的：{ via: "自家" | "目睹" | "风声" | "书信", from? }；不知道返回 null
export function ceremonyKnownVia(varTree, id, cur) {
  if (cur?.cast?.playerCentered) return { via: "自家" };
  const seen = varTree?.世界?.盛事知悉?.[id];
  if (seen?.via) return seen;
  const letter = (Array.isArray(varTree?.世界?.约会) ? varTree.世界.约会 : []).find((r) => r?.ceremonyId === id);
  if (letter) return { via: "书信", from: letter.npcName || "" };
  return null;
}

// 目睹：人在盛事所在的据点就算看见了，记一笔「盛事知悉」，之后离开也仍列在行程里
export const ceremonySightRule = {
  id: "festival.ceremony-sight",
  deps: (state) => {
    const here = state?.room?.name || "";
    return [here, runningCeremonies(state?.varTree).filter(([, cur]) => cur.cast.district === here).map(([id]) => id).join("|")];
  },
  run(state) {
    const here = state?.room?.name;
    if (!here) return null;
    const time = Number(state?.time) || 0;
    const fresh = runningCeremonies(state?.varTree)
      .filter(([id, cur]) => cur.cast.district === here && !state?.varTree?.世界?.盛事知悉?.[id])
      .map(([id]) => id);
    if (!fresh.length) return null;
    return {
      changes: {
        varTree: (prev) => {
          const world = prev?.世界 || {};
          // 散席后盛事账里已没有的场次一并清掉，知悉账不随存档无限长
          const alive = world.盛事 || {};
          const known = Object.fromEntries(Object.entries(world.盛事知悉 || {}).filter(([id]) => alive[id]));
          for (const id of fresh) if (!known[id]) known[id] = { via: "目睹", at: time, district: here };
          return { ...(prev || {}), 世界: { ...world, 盛事知悉: known } };
        },
      },
    };
  },
};
