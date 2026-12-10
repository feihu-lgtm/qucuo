import { definePrompt, getPromptDef } from "../registry.js";
import { getTimeStr } from "../../../../utils/mudHelpers.js";
import { isPoliteNpc } from "../../npc/manners.js";
import { loadCopy } from "../../../../copy/loadCopy.js";
import { buildNpcContext } from "../../npc/npcContext.js";
import { LETTER_REASONS } from "../../letters/reasons.js";
import { penProfileOf, penStyleLine } from "../../letters/penProfile.js";
import { RESIDENT_NPCS } from "../../../data/npc/residentNpcs.js";
import { CATALOG_INDEX } from "../../../data/items/catalog.js";
import { COMPANION_PROFILES } from "../../../data/npc/companionProfiles.js";
import { NPC_POOL } from "../../../data/npc/npcPool.js";
import { ADVENTURER_POOL } from "../../../data/adventurers/adventurers.js";
import { ADVENTURER_POOL_IP, FIXED_OC_REGISTRY } from "../../../data/adventurers/adventurersIP.js";

// B07 修：来信/旁白里具名人物裸名出现，模型把「鱼丽」当一条鱼（「和一条鱼丽动起手」
// 实证穿帮）。提示词注入人物身份对照表——提到的具名人物都是人不是物件鱼虫。
const FIGURE_LOOKUP = new Map(
  [...Object.values(RESIDENT_NPCS).flat(), ...NPC_POOL, ...ADVENTURER_POOL, ...ADVENTURER_POOL_IP, ...FIXED_OC_REGISTRY]
    .filter((n) => n?.name)
    .map((n) => [n.name, n]),
);
// 物件名 Blank-out：人名可能是物件名的子串（马「珍珠」vs 簪子「南海珍珠簪」，
// Review 实证）——扫描前先把图鉴物件名抹成空白，人名命中不再被物件名蹭出。
const CATALOG_NAMES_BY_LEN = Object.keys(CATALOG_INDEX || {}).filter((n) => n.length >= 3)
  .sort((a, b) => b.length - a.length);
function blankCatalogItems(text) {
  let out = text;
  for (const itemName of CATALOG_NAMES_BY_LEN) {
    if (out.includes(itemName)) out = out.split(itemName).join(" ".repeat(itemName.length));
  }
  return out;
}
// 化形灵兽同伴：beastName→{key, humanName}。兽形按兽写，化形人形按人写——
// 一刀切「不拟人」会与化形场景打架（Review 实证）。
const COMPANION_BY_BEAST = new Map(
  Object.values(COMPANION_PROFILES || {}).map((prof) => [prof.beastName, prof]),
);
export function figureIdentityLegend(text, state) {
  if (!text) return "";
  const scan = blankCatalogItems(text);
  const known = state?.varTree?.世界?.已认识人物 || [];
  const seen = new Set();
  const rows = [];
  // 化形同伴的人名（白栖雪/夏明珠）独立成候选——入队账只记兽名，但化形后
  // 叙事与书信都用人名，只扫兽名会漏（Review 实证）。
  const candidates = [...known];
  for (const prof of Object.values(COMPANION_PROFILES || {})) {
    if (prof?.humanName && state?.companionState?.[prof.key]?.unlocked && !candidates.includes(prof.humanName)) {
      candidates.push(prof.humanName);
    }
  }
  for (const name of candidates) {
    if (typeof name !== "string" || name.length < 2 || seen.has(name) || !scan.includes(name)) continue;
    seen.add(name);
    // 人名直接命中化形同伴：反查 profile 按人形标注
    const byHuman = Object.values(COMPANION_PROFILES || {}).find((prof) => prof?.humanName === name);
    if (byHuman && state?.companionState?.[byHuman.key]?.unlocked) {
      rows.push(`${name}（${byHuman.beastName}化形的女子，灵兽人形——按人物写、用对人称）`);
      continue;
    }
    // 化形同伴优先按当前形态标注——lookup 里的 beast 底档会被形态覆盖。
    const prof = COMPANION_BY_BEAST.get(name);
    if (prof && state?.companionState?.[prof.key]?.unlocked) {
      const form = state.companionState[prof.key]?.form;
      if (form === "human") {
        rows.push(`${name}（即${prof.humanName}，灵兽化形的女子，此刻是人形——按人物写、用对人称）`);
        continue;
      }
      rows.push(`${name}（兽类，灵兽）`);
      continue;
    }
    const npc = FIGURE_LOOKUP.get(name);
    // 查无实据（池子/名册外的合成龙套）不标注——身份不明时宁缺勿错。
    if (!npc) continue;
    const bits = [npc?.gender, npc?.title || npc?.brief].filter(Boolean).join("，");
    rows.push(npc.beast
      ? `${name}（兽类${bits ? `，${bits}` : ""}）`
      : `${name}（人物${bits ? `，${bits}` : ""}）`);
  }
  if (!rows.length) return "";
  return `提及的角色身份对照——人物是活生生的人（不是物件/鱼虫/牲口，用对人称、配人的量词），兽类是兽（按兽写）：${rows.join("、")}`;
}

export function registerSideCalls() {
// 7.26-7.28 书信守则（文案外置 src/copy/letterRules.txt）：今日几时、往事时间词、不编造人事、信里约的事附约定标记。
const LETTER_RULES = loadCopy("letterRules.txt").trim();
const letterRules = (state) => LETTER_RULES.replace("{today}", getTimeStr(state.time || 0));

  definePrompt("block", "pigeon.sys", {
    label: "飞鸽回信系统指令",
    slot: "sys",
    text: (ctx, render) => {
      const state = ctx.state || {};
      const { npcName, giftName, channel } = ctx.letter || {};
      const preset = ctx.preset || {};
      // 夜班急修：调用方（usePigeonReplies）已按 findNpcObject 全链路解析完整条目
      // 随 letter 传入；不在场 NPC 不再 {name} 裸壳——人设/随身/品阶全量进 bio。
      const npcObj = (ctx.letter?.npc && ctx.letter.npc.name === npcName ? ctx.letter.npc : null)
        || state.room?.npcs?.find((npc) => npc.name === npcName) || { name: npcName };
      const { bio } = buildNpcContext(npcObj, state);
      const scope = { ...state, npcName, bio, scenario: preset.scenario || "", promptRefOptions: { factLimit: 12 } };
      const facts = render("@事实摘要", scope);
      const factsBlock = facts ? "你也隐约知道的近来见闻（可自然带一两句，不要生硬罗列）：\n" + facts : "";
      const legendBlock = figureIdentityLegend(`${facts || ""}\n${render("@通信.往来", scope) || ""}`, state);
      // 附礼：驿站与飞鸽两路都真带礼（itemDelivery），回信都要对礼有所表示
      const gaveGift = !!giftName;
      // 约信：答不答应系统已定，回信只照着表态（features/pigeon/rendezvous.js decideRendezvous）
      const rdv = ctx.letter?.rendezvous;
      const rdvReason = rdv?.reason === "angry" ? "你还在生主角的气" : rdv?.reason === "stranger" ? "你与主角交情尚浅" : "";
      const polite = isPoliteNpc(npcObj);
      const giftRule = gaveGift ? (polite ? "你是知礼的人，收了礼一定要回一件，回礼标记必须写。" : "你不讲究这些礼数，回不回礼看你的心情和交情。") : "";
      const rdvBlock = rdv
        ? `这封信是主角约你在「${rdv.place}」相见，约在${rdv.when}${rdv.note ? `，信末还添了一句：${rdv.note}` : ""}。系统已定：你${rdv.answer === "accept" ? "【答应赴约】，回信要明白应下，说你会到" : `【婉拒】（${rdvReason || "你另有缘故"}），回信要明白推掉，给一个合乎你身份与处境的理由`}，不得改口、不得含糊两可。`
        : "";
      return render(`你是武侠世界「曲措乡」中的【@npcName】@bio
你与主角的关系：好感度 @通信.好感度/100@通信.态度。好感越低越冷淡疏离，越高越亲近热络。
剧本背景：@scenario
你收到主角${gaveGift ? `${channel === "postgift" ? "托驿卒捎来" : "托信鸽捎来"}的信，并随信附赠了「@giftName」` : "寄来的信"}。${rdvBlock}你们此前往来的信件（须前后连贯、不自相矛盾）：
@通信.往来
@factsBlock
@legendBlock
@letterRules
请以【@npcName】的口吻，用白话古文书信体写回信。只写正文（可含简短落款），约 80–160 字，关系冷淡则简短公事甚至推拒、亲厚则温言絮语${gaveGift ? `；收了礼要有所表示（谢或却）。${giftRule}正文里说要送什么，就必须附回礼标记；不附标记就不要在正文里许诺送东西` : ""}。
正文后另起附两个隐藏标记（系统读走、玩家看不到，不要在正文提）：
① ⟦好感X⟧：X 为整数，表示这次通信${gaveGift ? "与收礼" : ""}让你对主角好感升降多少。@{尺度.飞鸽}
${gaveGift ? `② ⟦回礼:物品名|类别⟧：${polite ? "回赠一件" : "若你确实想回赠一件礼"}（类别取 weapon/armor/accessory/misc 之一），从你身份/处境合理拿得出手的东西里挑一件（如僧人回赠念珠、猎户回赠兽皮、富贵者回赠玉器）${polite ? "，这条必写" : "；不想回或拿不出就整条省略"}。` : "（这次不涉及回礼，无需第二个标记。）"}`, { ...scope, factsBlock, legendBlock, giftName, letterRules: letterRules(state) });
    },
  });

  definePrompt("block", "pigeon.user", {
    label: "飞鸽来信正文",
    slot: "user",
    text: (ctx) => `主角的来信：${ctx.letter?.sentContent ?? ctx.sentContent ?? ""}`,
  });

  definePrompt("call", "pigeon.reply", {
    group: "async",
    label: "飞鸽回信",
    execution: "async_background",
    route: "primary",
    reviewDesc: "核对 epoch/letterId 防切档串台，截出 ⟦好感X⟧ 与回礼并在白名单内落盘",
    tokenLimitKey: "pigeonReply",
    defaultMaxTokens: 3000,
    join: "",
    blocks: ["pigeon.sys", "pigeon.user"],
  });

  definePrompt("block", "pigeon.inbound.sys", {
    label: "主动来信系统指令",
    slot: "sys",
    text: (ctx, render) => {
      const state = ctx.state || {};
      const { npcName, npc } = ctx.letter || {};
      const preset = ctx.preset || {};
      const npcObj = (npc && npc.name === npcName ? npc : null)
        || state.room?.npcs?.find((n) => n.name === npcName)
        || { name: npcName };
      const npcCtx = buildNpcContext(npcObj, state);
      const { bought, sold } = npcCtx.tradeCounts;
      const carryNames = npcCtx.carryNames.join("、");
      const 近况 = [
        npcCtx.location ? `眼下身在「${npcCtx.location}」` : "",
        carryNames ? `随身带着：${carryNames}` : "",
        npcCtx.exposure ? `此刻${npcCtx.exposure}` : "",
        // 台账是写信人（NPC）视角：sold=他卖给主角、bought=他从主角手里收下。
        bought || sold ? `与主角的买卖往来：你卖给他 ${sold} 件、从他手里买走 ${bought} 件` : "",
        // WO-25J：近期真实事件与银囊窘迫——写信由头锚定系统真账，不编空泛近况。
        ctx.letter?.hint?.events?.length ? `你近日卷入的事：${ctx.letter.hint.events.join("；")}` : "",
        ctx.letter?.hint?.poorPurse ? "你近来银囊窘迫，手头紧得很" : "",
      ].filter(Boolean).join("；") || "近况平平";
      const scope = { ...state, npcName, bio: npcCtx.bio, scenario: preset.scenario || "", promptRefOptions: { factLimit: 12 } };
      const facts = render("@事实摘要", scope);
      const factsBlock = facts ? "你与主角的共同记忆与近来见闻（自然带一两句，不要生硬罗列）：\n" + facts : "";
      const legendBlock = figureIdentityLegend(`${facts || ""}\n${render("@通信.往来", scope) || ""}\n${(ctx.letter?.hint?.events || []).join("；")}`, state);
      // WO-22B-P4a：契约信（pactMeta 非空）换「这封信是为一桩约定而写」块，
      // 替换原「心血来潮」段——违约后收到闲谈的叙事错位由这里消除。
      // 非契约信 pactView 为 null，走原心血来潮段一字不变。
      const pv = ctx.letter?.pactView || null;
      const evLetter = !pv && ctx.letter?.reason && ctx.letter.reason !== "chitchat" && ctx.letter?.facts?.summary ? ctx.letter : null;
      const evBlock = evLetter ? (() => {
        const label = LETTER_REASONS[evLetter.reason]?.label || evLetter.reason;
        const extras = [
          evLetter.coSenders?.length > 1 ? `联名写信人：${evLetter.coSenders.join("、")}（两位口吻交替、互相拆台，末行双落款）` : "",
          evLetter.giftItem?.name ? `系统已随信附上「${evLetter.giftItem.name}」（可自然提及，不得再编造其他赠物）` : "",
          Number(evLetter.moneyGift) > 0 ? `系统已随信附上银两 ${evLetter.moneyGift} 两（可自然提及，不得改写数额）` : "",
          evLetter.itinerary?.district ? `约定行程：${evLetter.itinerary.district}${evLetter.itinerary.inner ? `·${evLetter.itinerary.inner}` : ""}——${evLetter.itinerary.note || "相见"}` : "",
        ].filter(Boolean).join("\n");
        return `【这封信是因特定事由而写，严禁写成无关寒暄】\n事由类型：${label}\n必写核心事实：${evLetter.facts.summary}${extras ? `\n${extras}` : ""}\n\n第一句即切入上述事由，按你的身份与口吻写成书信，事实与人名地名一字不差，不许编造事实之外的新物品或新承诺。`;
      })() : null;
      // MAIL-2 书信性情卡：识字、纸张、落款、口气只作写法事实，信文由你现写
      const 书信体 = penStyleLine(penProfileOf(npcObj || {}, state?.varTree?.角色?.[npcName] || {}));
      const 写信缘起Base = pv
        ? `【这封信是为一桩约定而写】
事由：${pv.reasonLabel}
约定：${pv.place ? `在${pv.place}` : ""}说定「${pv.promise}」，${pv.deadlineText}
允诺的酬谢：${pv.rewardText}
写信人：${pv.npcName}，${pv.factionName || "散人"}
口吻取材：${pv.factionToneHint}
分寸：${pv.severityGuide}

写成书信，四到八句，第一句就点明是哪一桩约定。立诺留凭的，只记事由与期限；如约致谢的，写清酬谢怎么交到对方手上；逾期催问的，按上面的分寸定轻重。不许许下约定之外的新酬谢，不许编造写信人不在场时发生的事。`
        : evBlock || "你心血来潮，主动给主角写信。按你的性情与近况起笔：落魄就诉穷借钱、受过恩惠就问候致谢、被他怠慢过或卖过他东西就夹枪带棒埋怨两句、油滑风流就婊里婊气撩拨——写什么由你的成色定。";
      const 写信缘起 = `${写信缘起Base}\n${书信体}`;
      return render(`你是武侠世界「曲措乡」中的【@npcName】@bio
你与主角的关系：好感度 @通信.好感度/100@通信.态度。好感越低越冷淡疏离，越高越亲近热络。
剧本背景：@scenario
你的近况：@近况
你们此前往来的信件（须前后连贯、不自相矛盾）：
@通信.往来
@factsBlock
@legendBlock
@写信缘起
@letterRules
请以【@npcName】的口吻，用白话古文书信体写信。只写正文（可含简短落款），约 80–160 字。不要在信里许诺随信送东西（随信的东西由系统另给）。`, { ...scope, factsBlock, legendBlock, 近况, 写信缘起, letterRules: letterRules(state) });
    },
  });

  definePrompt("block", "pigeon.inbound.user", {
    label: "主动来信任务",
    slot: "user",
    text: () => "请写这封信。",
  });

  definePrompt("call", "pigeon.inbound", {
    group: "async",
    label: "主动来信",
    execution: "async_background",
    route: "primary",
    reviewDesc: "由统一 NPC 上下文拼装近况，校验 isStale 后存入信箱",
    tokenLimitKey: "pigeonReply",
    defaultMaxTokens: 3000,
    join: "",
    blocks: ["pigeon.inbound.sys", "pigeon.inbound.user"],
  });

  definePrompt("block", "fact.summary.sys", {
    label: "事实摘要系统指令",
    slot: "sys",
    text: "你是只负责生成简短设定文本的工具。用户给一个事件线索，你只返回一句话（≤30字）的中文简要描述，白话古文风格，客观陈述。只返回这句话本身，不要解释、引号、标点装饰或多余内容。",
  });

  definePrompt("block", "fact.summary.user", {
    label: "事实摘要线索",
    slot: "user",
    text: (ctx) => `事件线索：${ctx.cue}\n请用一句话简要描述这件事。`,
  });

  definePrompt("call", "fact.summary", {
    group: "sync",
    label: "事实摘要",
    execution: "sync_pipeline",
    route: "light",
    small: true, // 结构化小调用：玩家填了小模型渠道就走那条渠道（engine/ports/withAI.js）
    reviewDesc: "截取首行 ≤40 字落入知识账本摘要，失败留空下回合自愈",
    tokenLimitKey: "knowledge",
    defaultMaxTokens: 120,
    join: "",
    blocks: ["fact.summary.sys", "fact.summary.user"],
  });

  definePrompt("block", "fact.summaryFromRecall.sys", {
    label: "旧事归纳系统指令",
    slot: "sys",
    text: "你是只负责归纳的工具。用户给一个事件线索和游戏中真实发生过的若干旧事片段。你只**依据这些旧事片段**，用一句话（≤30字）的中文、白话古文风格概括该事件。严禁编造素材里没有的情节；素材不足以说清，就只概括素材确实提到的部分。只返回这句话本身，不要解释、引号或多余内容。",
  });

  definePrompt("block", "fact.summaryFromRecall.user", {
    label: "旧事归纳素材",
    slot: "user",
    text: (ctx) => {
      const 素材 = (ctx.recallTexts || []).map((t, i) => `${i + 1}. ${t}`).join("\n");
      return `事件线索：${ctx.cue}\n\n相关旧事片段（真实发生过）：\n${素材}\n\n请据以上旧事，用一句话概括这件事。`;
    },
  });

  definePrompt("call", "fact.summaryFromRecall", {
    group: "sync",
    label: "旧事归纳摘要",
    execution: "sync_pipeline",
    route: "light",
    small: true, // 结构化小调用：玩家填了小模型渠道就走那条渠道（engine/ports/withAI.js）
    reviewDesc: "严格基于召回旧事截取 ≤40 字摘要，严禁编造片段外情节",
    tokenLimitKey: "knowledge",
    defaultMaxTokens: 120,
    join: "",
    blocks: ["fact.summaryFromRecall.sys", "fact.summaryFromRecall.user"],
  });
}

export function ensureSideCalls() {
  if (!getPromptDef("call", "fact.summary")) registerSideCalls();
}

registerSideCalls();
