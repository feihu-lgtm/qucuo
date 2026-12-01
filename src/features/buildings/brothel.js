// 风月服务 features 层（WO-27B）：预检/结算/传闻抽取纯函数。
// 裁决主体在 domain/rules/judge/rules/venueService.js（面板与打字同一道闸），
// 本层只负责：面板预检展示、narrateBeat 重裁入口、浣花舫情报传闻真实抽取。
import { handleVenueService, venueServiceDefOf, venueServicePrice, VENUE_SERVICE_DEFS } from "../../domain/rules/judge/rules/venueService.js";

// JSX 转口：ui 不直 import domain/rules（层级棘轮），面板数据经 features 层转一手。
export { venueServiceDefOf, venueServicePrice, VENUE_SERVICE_DEFS };
import { intimacyGate } from "../../domain/rules/npc/intimacy.js";

// 面板预检：返回该房间可售档位及每档状态（可买/缺钱/人不在/日冷却），不做任何落账。
export function prepareBrothelService(state, key) {
  const def = venueServiceDefOf(key);
  if (!def) return null;
  const probe = handleVenueService(state, key, {
    companionName: "（_probe）", companionProfile: { intimacy: { threshold: 0 } },
  });
  // 双修档无同伴时 probe 会 no_companion——面板只看档位级门槛，同伴资格逐枚芯片再判
  const money = state?.char?.money || 0;
  const price = venueServicePrice(state, key);
  return {
    key, def, price,
    buildingOk: def.buildings.includes(state?.room?.buildingId),
    npcOk: !def.requireNpc || (state?.room?.npcs || []).some((n) => n?.name === def.requireNpc),
    moneyOk: money >= price,
    money,
    probeReason: probe.ok ? null : probe.reason,
  };
}

// narrateBeat 重裁同源入口：AI 成功后用最新状态再过同一道闸。
// opts 与 handleVenueService 相同；双修档必须带 companionName/companionProfile。
export function settleBrothelService(state, key, opts = {}) {
  return handleVenueService(state, key, opts);
}

// 同伴资格复核（双修芯片两态皆可点，但 forbidden 硬锁双通道拦截）：
// 返回 { forbidden, unlocked }——forbidden 一律拒；unlocked 决定全价双修还是半价清谈。
export function dualGateFor(profile, favor) {
  const gate = intimacyGate(profile, favor || 0);
  return { forbidden: !!gate.forbidden, unlocked: !!gate.unlocked };
}

// ── 浣花舫情报：从真实世界事件账抽一条锦官风声 ──
// 优先 varTree.世界.传闻 里锦官相关未读条目；枯竭后走静态江湖边角料池
// （静态池也是提示词素材，不是系统剧透——全是已发生的世界底色）。
const HUANHUA_RUMOR_FALLBACK = [
  "北巡检司裴九江同都事府孙文墨为了一船罚没盐引暗地里别苗头，两边都在招人手",
  "城南暗巷桥洞底下每逢三八入夜有鬼灯市，见不得光的好东西都在那里换手",
  "唐门外围铺面新近收了一批抄家古董，来路烫手，价钱压得极低",
  "都事府上月押进京的边饷旧案卷宗半路少了一页，经手的书吏第二天就投了江",
  "岷江上游水涨，跑船的说有旧水匪的影子在浣花溪口晃，像是冲着画舫生意来的",
];

export function pickHuanhuaIntelRumor(state) {
  const rumors = state?.varTree?.世界?.传闻;
  if (Array.isArray(rumors)) {
    const unread = rumors.find((r) => {
      const text = typeof r === "string" ? r : r?.text;
      return text && (text.includes("锦官") || text.includes("都事府") || text.includes("鬼灯")) && !r?.read;
    });
    if (unread) return typeof unread === "string" ? unread : unread.text;
  }
  // 静态池按日 seed 轮换，同一日再来听到的闲话一致
  const day = Math.floor((state?.time || 0) / 100);
  return HUANHUA_RUMOR_FALLBACK[day % HUANHUA_RUMOR_FALLBACK.length];
}
