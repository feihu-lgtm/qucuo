// 书房与茶馆：读书 / 买书 / 听传闻。
// 从 logic.js 按动作分组拆出。
import { potWord } from "../../domain/rules/combat/martialScale.js";
import { invalidAmountResult, noOpResult, isPositiveAmount } from "./helpers.js";
import { buildDefaultRegistry } from "../../domain/data/livingWorld/index.js";
import { commissionBoard } from "../../domain/rules/quests/radiantCommission.js";
import { commissionBoardArgs } from "../quest/logic.js";

export function readBook(_state, book) {
  if (!book?.name || !book?.topic) return noOpResult();
  return { settle: `翻开「${book.name}」细细阅读，对${book.topic}有了更多了解` };
}

export function buyBook(state, book) {
  if (!book?.name || !book.skillEntry) return noOpResult();
  if (!isPositiveAmount(book.price)) return invalidAmountResult();
  if ((state.skills || []).some((skill) => skill.id === book.skillEntry.id)) return noOpResult();
  if ((state.char.money || 0) < book.price) return noOpResult();

  return {
    changes: {
      char: { ...state.char, money: (state.char.money || 0) - book.price },
      skills: [...(state.skills || []), { ...book.skillEntry }],
    },
    settle: `购得「${book.name}」，花费${book.price}两，习得${book.skillEntry.name}`,
  };
}

const LISTEN_RUMOR_REGISTRY = buildDefaultRegistry();

// 茶馆听掌柜：掌柜说什么由说书人现写，这里只交此刻真有的风声当事实（forcedEvent），不预制一个字。
// heard：界面按新鲜度挑好的风声（世界传闻账、已传到本据点的事件，均为系统记下的事实），最多取三条；
// 另补本地告示栏上真有人托的事（民间委托），智谋够高再交局势的剩余天数与背后原委（WO-25L）。
// 一条事实都没有时，也只交「眼下没什么新鲜事」这一事实，台词仍由说书人写。
export function teahouseFacts(state, heard = []) {
  const facts = (Array.isArray(heard) ? heard : [heard]).map((t) => String(t || "").trim()).filter(Boolean).slice(0, 3);
  const district = state?.room?.name || "";
  const day = Math.floor((state?.time || 0) / 24);
  const board = district ? commissionBoard(commissionBoardArgs(state, district)) : [];
  const asks = board.slice(0, 2).map((c) => {
    const what = c.kind === "fetch" ? `想要一件「${c.item.name}」` : c.kind === "spar" ? `想找人去跟${c.target.name}切磋一场` : `想找人去教训${c.target.name}`;
    return `${c.giver}${c.giverTitle ? `（${c.giverTitle}）` : ""}${what}`;
  });
  const secret = [];
  const wit = state?.char?.special?.智谋 ?? state?.char?.智谋 ?? 5;
  if (wit >= 6 && district) {
    const cards = state?.varTree?.世界?.据点局势?.[district] || [];
    const first = cards.find((c) => !(Number.isFinite(c?.expireDay) && day > c.expireDay));
    if (first) {
      if (Number.isFinite(first.expireDay)) secret.push(`眼下这阵势约莫还得${Math.max(1, first.expireDay - day)}天才散`);
      const decl = LISTEN_RUMOR_REGISTRY.situations?.find((sit) => sit.id === first.id);
      if (wit >= 8 && typeof decl?.factionHint === "string" && decl.factionHint) secret.push(`背后的原委：${decl.factionHint}`);
    }
  }
  return { district, facts, asks, secret, wit };
}

export function teahouseForcedEvent({ district, facts, asks, secret, wit }, cost) {
  const lines = [
    `玩家在${district || "此地"}的茶馆花了${cost}两银子，请掌柜说说本地风声。`,
    facts.length || asks.length
      ? "下面是此刻真有的风声，掌柜只许从中挑一两条说，不许编出这里没有的消息、人和事："
      : "眼下本地没有什么新鲜风声。",
    ...facts.map((t) => `· ${t}`),
    ...asks.map((t) => `· 有人托事：${t}`),
    secret.length ? `玩家智谋${wit}，掌柜会压低嗓子多透一句底：${secret.join("；")}` : "",
    "写掌柜说这几句的样子与口气，台词用「」直接包住；说完补一笔茶馆里的动静。不许许诺任何好处。",
  ];
  return lines.filter(Boolean).join("\n");
}

export function listenToRumor(state, heard, cost) {
  if (!isPositiveAmount(cost)) return invalidAmountResult();
  if ((state.char.money || 0) < cost) return noOpResult();
  const facts = teahouseFacts(state, heard);
  return {
    changes: {
      char: (previous) => ({ ...previous, money: (previous.money || 0) - cost }),
    },
    // 这一行只是玩家动作的事实；掌柜说的风声是付了钱买的，走后台补写时也得交到说书人手上，
    // 由 narrationContext 带进结算描写（Devin Review #989：后台补写原先只带动作行）
    settle: `在茶馆花${cost}两，听掌柜说几句本地风声`,
    settleOptions: (() => {
      const event = teahouseForcedEvent(facts, cost);
      return { forcedEvent: event, narrationContext: event, displayCmd: "听掌柜说几句" };
    })(),
  };
}

// ── WO-26K 近事抄本：读重大事件辑录得少量潜能，未传到本据点的一件标为已知 ──
import { chronicleCopyEntries, CHRONICLE_COPY_POT } from "../../domain/rules/livingWorld/buildingRules/library.js";

export function readChronicleCopy(state) {
  const district = state?.room?.name;
  if (!district) return noOpResult();
  const { known, unknown } = chronicleCopyEntries(state, district);
  if (!known.length && !unknown.length) return noOpResult();
  const fresh = unknown[0] || null;
  const titles = [...unknown, ...known].slice(0, 3)
    .map((ev) => `${ev.district || "江湖"}${(ev.text || ev.summary || "").replace(/。\s*$/, "")}`)
    .filter(Boolean);
  return {
    changes: {
      pot: (previous) => (previous || 0) + CHRONICLE_COPY_POT,
      ...(fresh ? {
        varTree: (previous) => {
          const 世界 = { ...(previous?.世界 || {}) };
          世界.事件录 = (世界.事件录 || []).map((ev) => (ev.id === fresh.id && !(ev.knownDistricts || []).includes(district)
            ? { ...ev, knownDistricts: [...(ev.knownDistricts || []), district] }
            : ev));
          return { ...previous, 世界 };
        },
      } : {}),
    },
    settle: `翻看「近事抄本」，辑录了近来${titles.length}件大事：${titles.join("；")}。读后对江湖局势了然几分（${potWord()} +${CHRONICLE_COPY_POT}）`
      + (fresh ? "，其中一桩新鲜事也就此传开了。" : "。"),
  };
}
