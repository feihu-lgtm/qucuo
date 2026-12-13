// 起灶统一 W1-C 上菜线纯规则（设计稿《起灶统一》线 3）：评分三式结算器、⟦心愿⟧ 提取、踢馆认栽。
// 铁律：确定性纯函数零 AI；只写上菜线自己的字段（驻灶.wishes/roundLog）与既有人物账
// （好感/银两/背包）——queue/served/service 是营业线字段，本模块只读不写；
// dishStore 消耗是上菜这一动作的定义性行为（份数-1 经函数式补丁，不覆盖同 tick 其他写入）。
import { readStove, isServeDestination } from "./qizaoLedger.js";
import { dishTierName } from "../../data/items/tierNames.js";
import { deriveCulinaryProfile, scoreDishForDiner } from "./culinaryProfile.js";
import { readDuelLedger, DUEL_LEDGER_KEY } from "./chefDuel.js";
import { dayOfTime } from "../economy/pouch.js";
import { applyWrite, add, set } from "../state/applyWrite.js";
import { INITIAL_FAVORABILITY } from "../npc/npcAwareness.js";
import { makeNamedItem } from "../../data/items/catalog.js";
import { findNpcObject } from "../npc/npcLookup.js";

// ── W1-C2 ⟦心愿⟧ 提取 ────────────────────────────────────────────────────
// 说书人在客人说出想吃什么时埋隐藏标记：⟦心愿⟧客人原话⟦/心愿⟧（单行简式 ⟦心愿：…⟧ 兼容）。
// 说了什么就是什么——原话一字不改入账，绝不改写不摘要。
const WISH_BLOCK_RE = /⟦心愿⟧([^⟦⟧]+?)⟦\/心愿⟧/g;
const WISH_LINE_RE = /⟦心愿[：:]([^⟦⟧\n]+?)⟧/g;

export function extractWishes(text) {
  const out = [];
  const src = String(text || "");
  for (const m of src.matchAll(WISH_BLOCK_RE)) if (m[1].trim()) out.push(m[1].trim());
  for (const m of src.matchAll(WISH_LINE_RE)) if (m[1].trim()) out.push(m[1].trim());
  return out;
}

// 剥标记后的展示文本（连同标记本身一起剥掉，正文不留残壳）。
export function stripWishMarkers(text) {
  return String(text || "").replace(WISH_BLOCK_RE, "").replace(WISH_LINE_RE, "").replace(/⟦心愿⟧|⟦\/心愿⟧/g, "");
}

// 心愿入账补丁：驻灶.wishes[guest] = 原话（上菜线自己的字段）。后写覆盖先写——客人改了主意以新话为准。
export function wishWritePatch(guest, wishText) {
  return (prev) => {
    const cur = readStove(prev);
    return {
      ...(prev || {}),
      世界: { ...((prev || {}).世界 || {}), 驻灶: { ...((prev || {}).世界?.驻灶 || {}), wishes: { ...cur.wishes, [guest]: wishText } } },
    };
  };
}

// ── 心愿匹配加分（西蜀口径：味型+5/技法+3/点名食材+4，封顶+10，不命中不加）──
// 味型词表按曲措十五味型 id 对齐（suanla/tian/mala/qingdan/xianxiang 五组与原谱同义）。
const WISH_FLAVOR = [
  ["suanla", ["酸", "开胃"]],
  ["tian", ["甜", "蜜"]],
  ["mala", ["辣", "麻"]],
  ["qingdan", ["清淡", "素", "清爽"]],
  ["xianxiang", ["咸", "鲜"]],
];
const WISH_TECH = ["炖", "炒", "烤", "蒸", "炸", "腌"];
export const WISH_BONUS_CAP = 10;

export function wishMatchScore(wish, dish) {
  if (!wish || !dish) return 0;
  let pts = 0;
  for (const [fid, words] of WISH_FLAVOR) {
    if (words.some((w) => wish.includes(w)) && dish.flavorId === fid) { pts += 5; break; }
  }
  for (const t of WISH_TECH) {
    if (wish.includes(t) && (dish.techniqueId === t || dish.technique === t)) { pts += 3; break; }
  }
  for (const m of dish.materials || []) {
    if (wish.includes(m)) { pts += 4; break; }
  }
  return Math.min(WISH_BONUS_CAP, pts);
}

// ── W1-C1 评分三式结算器 ─────────────────────────────────────────────────
// 三式=味型/技法/点名食材逐项对上加分（走 scoreDishForDiner 唯一出处），心愿分另加。
// 返回 { score, hits, violations, wishBonus, offended }——hits 是事实种子喂 AI 评语。
export function scoreServeDish(dish, profile, wish) {
  const base = scoreDishForDiner(dish, profile);
  const wishBonus = wishMatchScore(wish, dish);
  const hits = [...base.hits];
  if (wishBonus > 0) hits.push(`心愿对味+${wishBonus}`);
  return { score: Math.max(0, Math.min(100, base.score + wishBonus)), hits, violations: base.violations, wishBonus, offended: base.offended };
}

// 结付档（沿用旧 serve.js 口径，键改为客人实评分数段）：银两与好感永远对得上日志里的实评分。
// 六档（起灶统一后菜品档改名扩档）：旧四档分界 60/75/90 与收银、好感不动，两头各拆一档——
// 0–39 劣品（1 两、好感不涨），97 以上仙品（16 两、好感 +5）。label 是档 id，显示名走 dishTierName。
export const SERVE_PAY_BANDS = Object.freeze([
  { min: 97, pay: 16, favor: 5, label: "仙品" },
  { min: 90, pay: 12, favor: 4, label: "绝品" },
  { min: 75, pay: 8, favor: 3, label: "上品" },
  { min: 60, pay: 5, favor: 2, label: "中品" },
  { min: 40, pay: 2, favor: 1, label: "下品" },
  { min: 0, pay: 1, favor: 0, label: "劣品" },
]);
export const serveBandOf = (score) => SERVE_PAY_BANDS.find((b) => score >= b.min) || SERVE_PAY_BANDS[SERVE_PAY_BANDS.length - 1];

// 座上客的口味档案：口味要从此人的档案（likes/fullBio/culinary）推，不能只拿名字——
// 只传 { name } 时除名厨外人人推不出味型/技法/馋的料，上菜永远吃不到合口分（2026-12-13 实证，史燕 33 分 +0）。
// 名册本尊打底、房间副本覆盖（副本不抄 likes，本尊有）。
export function diningProfileOf(state, guest, dish = null) {
  const canonical = findNpcObject({}, guest);
  const roomHit = (state?.room?.npcs || []).find((npc) => npc?.name === guest) || null;
  const npc = roomHit ? { ...canonical, ...roomHit, likes: roomHit.likes || canonical.likes, fullBio: roomHit.fullBio || canonical.fullBio } : canonical;
  const profile = deriveCulinaryProfile(npc);
  return { ...profile, cravings: cravedMaterials(npc, dish) };
}

// 馋的料（西蜀每位客人都有一样 fav）：此人 likes 里点到的料。料名先剥产地前缀再比，
// 「酥油」对上「酥油糌粑」、「狼曲冷水鱼」剥成「冷水鱼」去比——只认 likes 原文，不猜。
const ORIGIN_PREFIX_RE = /^(鱼定村|熊山|雪山|大草甸|贡措海|锦官城|黑风寨|雅江|汉源|青衣江|潼川|内江|天都镇|喇嘛庙|宣威|叙府|峨眉|康定|打箭炉|狼曲|鹰曲|熊曲)/;
function cravedMaterials(npc, dish) {
  const likes = String(npc?.likes || "");
  if (!likes || !Array.isArray(dish?.materials)) return [];
  return dish.materials.filter((m) => {
    const core = String(m || "").replace(ORIGIN_PREFIX_RE, "");
    return core.length >= 2 && likes.includes(core);
  });
}

// 好感（照西蜀豆花庄 affDeltaFor）：按实评档给底数，味型合口再 +1、点了他馋的料再 +1；只增不扣。
export function serveFavorOf(band, profile, dish) {
  const flavorMatch = !!(dish?.flavorId && profile?.flavors?.includes(dish.flavorId));
  const cravingMatch = !!(profile?.cravings || []).some((c) => (dish?.materials || []).includes(c));
  return (band?.favor || 0) + (flavorMatch ? 1 : 0) + (cravingMatch ? 1 : 0);
}

const REFUSE = (text) => ({ pass: false, refuse: text });
const itemNameOf = (it) => (typeof it === "object" ? it?.name : it);

// 营业上菜去处（isServeDestination 契约形状）：
// picks = [{ seq, guest, wine? }]——seq 是菜库条目序号，guest 是座上客，wine 可选配酒（背包真物）。
// settle 全确定性：闸拒绝零状态；通过则份数-1、消耗酒水、按客人实评分结银两与好感、
// roundLog 追事实、心愿对味则销账（心愿已了）。
export function makeStoveServeDestination() {
  return {
    key: "stoveOpen",
    label: "营业上席",
    maxFood: 3,
    wineRule: "optional",
    settle(state, picks) {
      const stove = readStove(state?.varTree);
      if (!stove.atStove) return { changes: {}, logs: [{ t: "err", text: "  人不在灶前。" }] };
      const list = Array.isArray(picks) ? picks.slice(0, 3) : [];
      if (!list.length) return { changes: {}, logs: [{ t: "err", text: "  还没拣菜。" }] };
      // 逐拣校验——任一不合格整批拒绝零状态（不半结半扣）。
      const day = dayOfTime(state?.time);
      const lines = [];
      let payTotal = 0;
      for (const pick of list) {
        const dish = stove.dishStore.find((d) => d.seq === pick?.seq);
        if (!dish) return { changes: {}, logs: [{ t: "err", text: `  菜库里没有第${pick?.seq ?? "？"}样菜。` }] };
        if ((dish.portions || 1) < 1) return { changes: {}, logs: [{ t: "err", text: `  「${dish.name}」已经上完。` }] };
        const guest = String(pick?.guest || "");
        if (!guest || !stove.queue.includes(guest)) return { changes: {}, logs: [{ t: "err", text: `  ${guest || "？"}不在座上。` }] };
        let wine = null;
        if (pick?.wine) {
          const inv = state?.inv || [];
          const idx = inv.findIndex((it) => itemNameOf(it) === pick.wine);
          if (idx < 0) return { changes: {}, logs: [{ t: "err", text: `  背包里没有「${pick.wine}」。` }] };
          wine = { name: pick.wine, index: idx };
        }
        lines.push({ pick, dish, guest, wine });
      }
      // 评分与结付（纯算）
      const settled = lines.map(({ pick, dish, guest, wine }) => {
        const profile = diningProfileOf(state, guest, dish);
        const wish = stove.wishes[guest] || null;
        const scored = scoreServeDish({ score: dish.base, techniqueId: dish.techniqueId, flavorId: dish.flavorId, materials: dish.materials }, profile, wish);
        const wineBonus = wine ? 5 : 0;
        const finalScore = Math.min(100, scored.score + wineBonus);
        const band = serveBandOf(finalScore);
        const favor = serveFavorOf(band, profile, dish);
        payTotal += band.pay;
        return { pick, dish, guest, wine, scored, finalScore, band, favor, wish, wishHit: scored.wishBonus > 0, wineBonus };
      });
      // 落账（全函数式补丁，不覆盖同 tick 其他写入）
      const roundEntries = settled.map((s) => ({
        day, seq: s.dish.seq, guest: s.guest, dish: s.dish.name, score: s.finalScore,
        band: s.band.label, pay: s.band.pay, favor: s.favor,
        hits: s.scored.hits, violations: s.scored.violations, wishBonus: s.scored.wishBonus, wine: s.wine?.name || null,
      }));
      const changes = {
        char: { ...(state.char || {}), money: (state.char?.money || 0) + payTotal },
        time: (Number(state?.time) || 0) + 2, // 一巡上菜 2 时辰（沿用旧驻灶口径）
        varTree: (prev) => {
          const cur = readStove(prev);
          // 份数-1；1 份上完即离库（契约 normalizeDishEntry 份数下限 1，零档不可表示——上完只能下架）
          const dishStore = cur.dishStore.map((d) => {
            const hit = settled.find((s) => s.dish.seq === d.seq);
            return hit ? { ...d, portions: Math.max(0, (d.portions || 1) - 1) } : d;
          }).filter((d) => d.portions > 0);
          // 心愿对味销账
          const wishes = { ...cur.wishes };
          for (const s of settled) if (s.wishHit && wishes[s.guest]) delete wishes[s.guest];
          let vt = {
            ...(prev || {}),
            世界: {
              ...((prev || {}).世界 || {}),
              驻灶: {
                ...((prev || {}).世界?.驻灶 || {}),
                dishStore, wishes,
                roundLog: [...cur.roundLog, ...roundEntries],
              },
            },
          };
          // 好感逐客累加（照过面累加、没照过面按初始起底，与既有分赠口径同源）
          for (const s of settled) {
            const existing = vt.角色?.[s.guest]?.好感度;
            const write = typeof existing === "number"
              ? add(["角色", s.guest, "好感度"], s.favor)
              : set(["角色", s.guest, "好感度"], INITIAL_FAVORABILITY + s.favor);
            vt = applyWrite({ varTree: vt }, write).state.varTree;
          }
          return vt;
        },
      };
      // 酒水消耗（背包真物逐拣扣一件）
      const wineIdxs = settled.filter((s) => s.wine).map((s) => s.wine.index).sort((a, b) => b - a);
      if (wineIdxs.length) {
        changes.inv = (prev) => {
          const inv = [...(prev || [])];
          for (const idx of wineIdxs) if (idx >= 0 && idx < inv.length) inv.splice(idx, 1);
          return inv;
        };
      }
      const logs = settled.map((s) => ({
        t: "stat",
        text: `  「${s.dish.name}」端给${s.guest} · 实评 ${s.finalScore}（${dishTierName(s.band.label)}）· 收银 ${s.band.pay} 两 · 好感 +${s.favor}${s.scored.wishBonus ? ` · 心愿对味+${s.scored.wishBonus}` : ""}${s.wine ? ` · 配${s.wine.name}` : ""}`,
      }));
      // served 带够写品尝戏的事实（菜牌、命中、犯忌、心愿、配酒），说书人照此写、不越档
      return { changes, logs, served: settled.map((s) => ({
        guest: s.guest, dish: s.dish.name, menuDesc: s.dish.menuDesc || "", by: s.dish.by || "玩家",
        score: s.finalScore, band: s.band.label, pay: s.band.pay, favor: s.favor,
        hits: s.scored.hits, violations: s.scored.violations, wish: s.wish || null, wishHit: s.wishHit, wine: s.wine?.name || null,
      })) };
    },
  };
}

export const STOVE_SERVE_DESTINATION = makeStoveServeDestination();

// ── W1-C3 踢馆认栽 ────────────────────────────────────────────────────────
// 打赢踢馆斗厨（账里 won）后对手认栽：赔钱、掏看家料、收为常客（好感+15）。
// 纯规则幂等——认栽过一次不再重复结。赔付与菜系的档位挂钩（cap 越高赔越多）。
export const CONCEDE_FAVOR = 15;
export const concedePayOf = (cap) => Math.max(5, (Number(cap) || 1) * 5);
// 认栽看家料：八大菜系各一味真实名录料（测试锁全在 CATALOG）。
export const CONCEDE_DROPS = Object.freeze({
  川菜: "锦官豆瓣酱", 滇菜: "黑风寨苞谷醋", 粤菜: "天都镇酱油", 鲁菜: "大草甸孜然",
  苏菜: "雅江菜籽油", 闽菜: "贡措海盐", 浙菜: "雪山野蜂蜜", 湘菜: "熊山花椒",
});

export function probeDuelConcede(state, chef) {
  if (!chef?.key) return REFUSE("没这个对手");
  const ledger = readDuelLedger(state?.varTree);
  if (!ledger[chef.key]?.won) return REFUSE("还没赢下这场斗厨");
  if (ledger[chef.key]?.conceded) return REFUSE("他已经认过栽了");
  return { pass: true };
}

export function settleDuelConcede(state, chef) {
  const probe = probeDuelConcede(state, chef);
  if (!probe.pass) return { changes: {}, logs: [{ t: "err", text: `  ${probe.refuse}` }] };
  const pay = concedePayOf(chef.cap);
  const dropName = CONCEDE_DROPS[chef.cuisine] || null;
  const dropItem = dropName ? makeNamedItem(dropName) : null;
  const day = dayOfTime(state?.time);
  const changes = {
    char: { ...(state.char || {}), money: (state.char?.money || 0) + pay },
    varTree: (prev) => {
      const stove = prev?.世界?.灶艺 || {};
      const ledger = { ...(stove[DUEL_LEDGER_KEY] || {}) };
      ledger[chef.key] = { ...ledger[chef.key], conceded: true, concedeDay: day };
      let vt = { ...(prev || {}), 世界: { ...((prev || {}).世界 || {}), 灶艺: { ...stove, [DUEL_LEDGER_KEY]: ledger } } };
      const existing = vt.角色?.[chef.name]?.好感度;
      const write = typeof existing === "number"
        ? add(["角色", chef.name, "好感度"], CONCEDE_FAVOR)
        : set(["角色", chef.name, "好感度"], INITIAL_FAVORABILITY + CONCEDE_FAVOR);
      vt = applyWrite({ varTree: vt }, write).state.varTree;
      return vt;
    },
  };
  if (dropItem) changes.inv = (prev) => [...(prev || []), dropItem];
  return {
    changes,
    logs: [{
      t: "stat",
      text: `  ${chef.name}认栽：赔 ${pay} 两${dropItem ? `、掏出看家料「${dropItem.name}」` : ""}，从此收为常客（好感 +${CONCEDE_FAVOR}）。`,
    }],
    conceded: { chef: chef.name, pay, drop: dropItem?.name || null, favor: CONCEDE_FAVOR },
  };
}

// 契约自检：去处形状必须符合 isServeDestination（测试锁）。
export const SERVE_DESTINATION_VALID = isServeDestination(STOVE_SERVE_DESTINATION);
