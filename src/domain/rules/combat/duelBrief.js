// 切磋战报 · 简报形态（系统一行事实 + AI 一两句描写，结局一句）
//
// 系统那一行只写算死的事实：招式名、伤害、状态，不写任何描写，所以不会出现
// 「打的是拳、写成双刀」这种出戏。描写交给 AI 在后台补写：系统行先落日志、
// 玩家立刻可以继续行动（刷级不用等），AI 写完再按 duelKey 原位插到对应的
// 系统行下面；AI 没配或失败时改用短语池拼句兜底；期间玩家回滚就只留系统行。插回走 log/backfill.js 公共件。

import { tagBackfill } from "../log/backfill.js";
import { isQuietMove } from "./moveVerb.js";
import { formatClashFact } from "./clashFact.js";
import { normalizeFightKind } from "./vitalityScale.js";
import { itemTierFact } from "../../data/items/tierNames.js";

// 玩家一侧一律写「你」：名字是纯数字（如「123」）时，「123−41」这种写法会让说书人把伤害读反。
const sideName = (round, tag) => (tag === "A" ? "你" : round?.result?.nameB || "对手");
const moveName = (round, tag) => (tag === "A" ? round?.playerMove?.name : round?.npcMove?.name)
  || round?.result?.[`moveName${tag}`] || "";
const num = (value) => Number(value) || 0;
const hpLeft = (hp) => {
  const value = Array.isArray(hp) ? hp[0] : hp;
  return value == null ? null : Math.max(0, Number(value) || 0);
};

// 倒下的写法：切磋写「倒下了」，生死战写「气绝身亡」。
const fallText = (name, lethal) => (lethal ? `${name}气绝身亡` : `${name}倒下了`);

// 一回合的事实行（BATTLE-1）：「第1回合 你以「漫天花雨」打元朵朵32点；元朵朵以「回气」调息。元朵朵倒下了。」
// 写成「谁以什么招打谁多少点」，谁倒下单独成句，说书人照此扩写。
export function duelFactLine(round, { lethal = false } = {}) {
  const n = round?.round ?? "?";
  if (Array.isArray(round?.teamLines)) {
    // 团战每一击的事实行（招式、谁受创多少）就在 teamText 里，原样给出；只写"某某吃亏"
    // 会让说书人既拿不到招式名，也不知道谁倒下，只好自己编，结局还对不上前面的回合。
    // teamText 只含直接伤害，回合末的中毒/流血等状态伤另从 result 补上，倒下才有来由。
    const texts = round.teamLines.map((entry) => {
      const text = String(entry.teamText || entry.text || "").trim();
      const dots = ["A", "B"]
        .filter((tag) => num(entry.result?.[`statusDamage${tag}`]) > 0 && entry.result?.[`name${tag}`])
        .map((tag) => `${entry.result[`name${tag}`]}又受状态伤${num(entry.result[`statusDamage${tag}`])}。`);
      return `${text}${dots.join("")}`;
    }).filter(Boolean);
    const fallen = [...new Set(round.teamLines.flatMap((entry) => ["A", "B"]
      .filter((tag) => hpLeft(entry.result?.[`hpAfter${tag}`]) === 0)
      .map((tag) => entry.result?.[`name${tag}`])
      .filter(Boolean)))];
    const fallLine = fallen.map((name) => `${fallText(name, lethal)}。`).join("");
    if (!texts.length) return `第${n}回合 团战交锋。${fallLine}`;
    return `第${n}回合 ${texts.join("")}${fallLine}`;
  }
  const result = round?.result || {};
  const facts = [];
  // 每一方的这一手：打中对方多少点 / 回了多少血 / 让对方中了什么状态；全无写「没打中」
  for (const [tag, foe] of [["A", "B"], ["B", "A"]]) {
    const me = sideName(round, tag);
    const them = sideName(round, foe);
    const move = moveName(round, tag);
    const hit = num(result[`damageTo${foe}`]);
    const heal = num(result[`hpRestore${tag}`]);
    const status = result[`statusAppliedTo${foe}`];
    const statusName = typeof status === "string" ? status : status?.name;
    const parts = [];
    if (hit > 0) parts.push(`打${them}${hit}点`);
    if (statusName) parts.push(`令${them}中了「${statusName}」`);
    if (heal > 0) parts.push(`回了${heal}点气血`);
    const lead = move ? `${me}以「${move}」` : me;
    // 回气、守势这类不伤人的招，没打中不写「没打中」，写运起了什么
    const moveObj = (tag === "A" ? round?.playerMove : round?.npcMove) || { name: move };
    const quiet = move && isQuietMove(moveObj);
    facts.push(parts.length ? `${lead}${parts.join("，")}` : quiet ? `${me}运起「${move}」` : `${lead}出手，没打中`);
    const dot = num(result[`statusDamage${foe}`]);
    if (dot > 0) facts.push(`${them}又受状态伤${dot}点`);
  }
  const fallen = ["A", "B"].filter((tag) => hpLeft(result[`hpAfter${tag}`]) === 0).map((tag) => fallText(sideName(round, tag), lethal));
  return `第${n}回合 ${facts.join("；")}。${fallen.map((t) => `${t}。`).join("")}`;
}

// BATTLE-2 喂说书人的去数字事实句：团战用 TeamDuelScreen 产出的 promptFact，
// 单挑现场按交叉动作矩阵出句；只给打击力度与剩余体态档位，不含任何气血或伤害点数。
export function duelPromptLine(round, { fightKind = "spar" } = {}) {
  const n = round?.round ?? "?";
  const kind = normalizeFightKind(fightKind);
  if (Array.isArray(round?.teamLines)) {
    const facts = round.teamLines.map((entry) => String(entry.promptFact || "").trim()).filter(Boolean);
    return `第${n}回合 ${facts.length ? facts.join("") : "团战交锋。"}`;
  }
  const result = round?.result || {};
  const fact = formatClashFact({
    a: { name: "你", isPlayer: true, move: round?.playerMove || { name: result.moveNameA }, hp: result.hpAfterA },
    b: { name: result.nameB || "对手", move: round?.npcMove || { name: result.moveNameB }, hp: result.hpAfterB },
    dmgToA: result.damageToA, dmgToB: result.damageToB, healA: result.hpRestoreA, healB: result.hpRestoreB,
    statusToA: result.statusAppliedToA, statusToB: result.statusAppliedToB, fightKind: kind,
  });
  return `第${n}回合 ${fact.promptFact}`;
}

// 标杆样片（Few-Shot）：完全去数字，档位写成体感，主谓宾齐全。
const FEW_SHOT_ROUND = "魇兽幼体低吼一声，周身黑毛乍起，稳稳运起「铁布衫」摆出守势。云无月眉峰微蹙，袖袍收拢正要运起「回气」调息，你岂肯放她喘息，脚步一错便趁隙再催「漫天花雨」，凌厉暗劲破空掠去，又在她肋下添了一处轻创，只是她身形稳如磐石，仍旧神色淡漠游刃有余。";
const FEW_SHOT_RESULT = "这一场生死相搏终究是你败了。你周身气血耗得一干二净，重伤卧地连抬手的力气都没了。云无月气息匀长几乎毫发无损，连多看你一眼都懒得，唤过伏地的魇兽幼体转身便走，你自然也无从缴获分文。";

export const DUEL_END_SLOT = "end";
// BATTLE-2：战果描写槽——挂在【战果】账行下，与战报同批产出。
export const DUEL_RESULT_SLOT = "result";
// B17：战利品交接白描槽——与战报同批 AI 调用产出，原位插到末条战利品账行下。
export const DUEL_LOOT_SLOT = "loot";

export function duelFactLogs(rounds, key, outcomeText, { lethal = false } = {}) {
  const list = Array.isArray(rounds) ? rounds : [];
  return tagBackfill([
    ...list.map((round) => ({ t: "sys", text: `  ${duelFactLine(round, { lethal })}`, foldOnFill: true })),
    { t: "sys", text: `  结局 ${outcomeText || "切磋作罢"}`, fillSlot: DUEL_END_SLOT },
  ], key);
}

// 给 AI 的数据：只列去数字的档位事实，要求每回合一段、收场一段（结局情态与战果合写），输出 JSON
export function buildDuelNarrationPrompt(rounds, { outcomeText = "", place = "", aftermath = "", summary = false, lootFacts = null, lethal = false, fightKind, personas = [], resultFact = "" } = {}) {
  const list = Array.isArray(rounds) ? rounds : [];
  const kind = normalizeFightKind(fightKind || (lethal ? "lethal" : "spar"));
  // B17：战利品交接白描与战报同批产出——事实（名目/银两）入 user，
  // 输出多要一个 loot 键：一句交接收束，贴胜负情态，不改判不添新物。
  const lootLines = [];
  if (lootFacts) {
    for (const item of lootFacts.items || []) lootLines.push(`· ${item.name}${item.quality ? `（${itemTierFact(item)}）` : ""}`);
    if (lootFacts.money > 0) lootLines.push(`· 银两 ${lootFacts.money} 两`);
  }
  const lootHint = lootLines.length
    ? "\n末尾另附「战利品」清单：另写一句交接收束（不超过四十字），交代这些东西怎么到主角手里——是对方依约递出、愿赌服输，还是倒地遗落，贴胜负情态写，名目照抄不添新物，记作 loot。\n"
    : "";
  const fightWord = { spar: "切磋", hostile: "恶战", lethal: "生死相搏" }[kind];
  const fallRule = {
    spar: "气血耗尽的一方写力竭认输，可以抱拳认输或致意",
    hostile: "倒下的一方写重伤倒地或退避，严禁写抱拳致意",
    lethal: "敌方倒下写气绝身亡，你倒下恒写重伤倒地，严禁写抱拳致意",
  }[kind];
  const sys = `你是曲措乡的说书人。下面是一场${fightWord}已经由系统算好的逐回合结果，每条写清谁以什么招对谁出手、造成了哪一档打击、对方此刻是什么体态、谁倒下了。
每回合写一段六十到一百二十字的武侠正文：谁先出手、招式落在哪里、对方怎么招架闪避、结果如何。打击档位与体态档位要写成身体的体感（擦皮轻伤只拂破衣衫，致命绝杀是沛然巨力透体而过），写出双方实力的落差。倒下紧跟在致命一击之后写，不拖到回合末尾。多人协战或团战时，不要每回合都从同一个人起手，按这一回合的态势轮换切入，这回合从你的动作写起，下回合可以从同伴或敌方的抢攻写起，谁先发难就先写谁。
再写一段收场（不超过一百二十字）：先写尘埃落定时双方的情态与场面，再照「战果」一行交代胜负、你的体态${lootLines.length ? "（缴获另有交接一句，收场里不再列缴获）" : "与缴获"}。收场只写这一段，同一件事不说两遍。${fallRule}。
铁律：严禁在正文里出现任何气血点数或伤害数字，阿拉伯数字与汉字数字都不许，银两数额与招式固有名称除外；招式名、谁对谁出手、谁中了什么状态、谁倒下，一律照给定事实，不改判、不补造回合、不添新战果；玩家一律写「你」，其余人名照抄；收场段的胜负照「结局」一行写，输的是你就写你，不得颠倒主语；地点照给定写，不要泛化成村口、街头；兵器与招式的样子贴着招式名写；不用冒号破折号，凡人物开口说话一律用直角引号「」直接包住原话、禁无引号逗号转述（须写「喝道「……」」，禁写「喝道，……」）；不照抄「占了上风」这类系统用语，白话古文的说书人口吻，句子完整，每个动作都有主语。
标杆样片（回合）：${FEW_SHOT_ROUND}
标杆样片（收场）：${FEW_SHOT_RESULT}
${aftermath ? "末尾另附「收尾」梗概：结局段必须把它写成有过程的完整收尾，用画面、神态、动作、情绪转折和人物对话把这件事怎么作结、主角怎么回归一步步写出来；梗概里的事实照用不另造，但句子严禁照抄梗概原文，不许写成一句干瘪的交代。\n" : ""}${summary ? "另给整场写一句客观概述（不超过三十字，白话古文，只陈述谁和谁交手、胜负如何），记作 summary。\n" : ""}${lootHint}只输出一个 JSON 对象，不要任何前后缀：{"rounds":["第1回合的描写", …共${list.length}条],"ending":"收场一段"${summary ? ',"summary":"一句话概述"' : ""}${lootLines.length ? ',"loot":"交接收束一句"' : ""}}`;
  const user = [
    place ? `地点：${place}` : "",
    ...(personas || []).filter(Boolean).map((p) => `人物：${p}`),
    ...list.map((round) => duelPromptLine(round, { fightKind: kind })),
    `结局：${outcomeText || "未分胜负"}`,
    resultFact ? `战果：${resultFact}` : "",
    aftermath ? `收尾：${aftermath}` : "",
    lootLines.length ? `战利品：\n${lootLines.join("\n")}` : "",
  ].filter(Boolean).join("\n");
  return { sys, user };
}

export function parseDuelNarration(text, roundCount) {
  if (typeof text !== "string" || !text.trim()) return null;
  const body = text.replace(/^```(?:json)?\s*|\s*```$/g, "").trim();
  const start = body.indexOf("{");
  const end = body.lastIndexOf("}");
  if (start < 0 || end <= start) return null;
  let data;
  try {
    data = JSON.parse(body.slice(start, end + 1));
  } catch {
    return null;
  }
  const rounds = Array.isArray(data?.rounds) ? data.rounds.map((line) => String(line ?? "").trim()) : [];
  const ending = typeof data?.ending === "string" ? data.ending.trim() : "";
  if (!rounds.some(Boolean) && !ending) return null;
  const summary = typeof data?.summary === "string" ? data.summary.trim() : "";
  const loot = typeof data?.loot === "string" ? data.loot.trim() : "";
  const result = typeof data?.result === "string" ? data.result.trim() : "";
  return { rounds: rounds.slice(0, Math.max(0, Number(roundCount) || 0)), ending, summary, ...(loot ? { loot } : {}), ...(result ? { result } : {}) };
}

// 无 API 或 AI 失败时的兜底描写：用短语池按招式拼好的句子（buildDuelReportRounds 的 text）
export function phraseNarration(rounds) {
  // B10 修（I19 同一战斗结算不记两遍）：团战的 round.text 本身就是 teamText
  // 事实行的紧凑拼装——整段插回去与系统事实行逐字撞车（第 2172/2173 条实证）。
  // 但团战 verdict（谁吃亏）不在事实行里（Review 实证：全丢则净亏信息）——
  // 兜底只留 verdict 一行，逐击过程不复述。单挑 round.text 是短语池散文照旧。
  const lines = (Array.isArray(rounds) ? rounds : []).map((round) => {
    // BATTLE-2：废除「（某某吃亏）」——团战事实行已是主谓宾齐全的交叉矩阵句，兜底不再补括号短语。
    if (round?.teamLines) return "";
    return String(round?.text ?? "").trim();
  });
  return lines.some(Boolean) ? { rounds: lines, ending: "" } : null;
}

// 解析结果转成 backfill 的 slot → 描写：回合按下标，结局用 DUEL_END_SLOT
export function duelNarrationSlots(narration) {
  if (!narration) return null;
  const slots = { ...(narration.rounds || []), [DUEL_END_SLOT]: narration.ending };
  if (narration.loot) slots[DUEL_LOOT_SLOT] = narration.loot;
  // 收场只要一段：结局收势与战果已合写进 ending；模型仍多给了 result 时不再并插第二段（12 日存档：两段说同一件事）
  if (narration.result && !narration.ending) slots[DUEL_RESULT_SLOT] = narration.result;
  return slots;
}

// 战果（BATTLE-1 续）：整场打完后单独一段，交代胜负、你的气血、银两与掉落。
// spoils=null 表示数据侧明写点到为止的比试（擂台/试炼）；其余一律给 { money, items }。
export function battleResultLine({ outcome, foeName = "对手", lethal = false, fightKind, remainingHp = null, spoils = null } = {}) {
  const kind = normalizeFightKind(fightKind || (lethal ? "lethal" : "spar"));
  const foeFall = { spar: "抱拳认输", hostile: "重伤倒地", lethal: "气绝身亡" }[kind];
  const verdict = outcome === "win"
    ? `你胜，${foeName}${foeFall}`
    : outcome === "lose" ? `你败了，${kind === "spar" ? `向${foeName}抱拳认输` : "被打得重伤倒地"}` : "双方未分胜负";
  const hp = Array.isArray(remainingHp) ? `你余气血${Math.max(0, remainingHp[0])}/${remainingHp[1]}。` : "";
  let gain = "";
  if (!spoils) gain = "这是点到为止的比试，按赛规另有赏格，不夺对方的银两与东西。";
  else if (outcome === "win") {
    const parts = [spoils.money > 0 ? `银两${spoils.money}两` : "", ...(spoils.items || []).map((n) => `「${n}」`)].filter(Boolean);
    gain = parts.length ? `缴获${parts.join("、")}。` : `${foeName}身上没搜出什么。`;
  }
  return { t: "sys", text: `  【战果】${verdict}。${hp}${gain}`, battleResult: true };
}
