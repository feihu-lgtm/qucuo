// 每一幕都要接住上一幕（任务设计原则·衔接）：说书人写任何一段任务戏之前，先知道
// 上一幕在哪、写到了哪、玩家选了什么；换了地方就交代怎么过来的，同一处就接着
// 上一幕最后的动作和话头写，人物记得刚才的事，不像初次见面。
// 这里只产提示词块，不碰状态。所有任务叙事通路（❢ 推进、分支抉择、战前过场、
// 本地任务、进门开场）都从这里取，单个任务不用各写一遍。
import { choiceDisplayLabel } from "./immersionText.js";
import { QUCUO_QUESTS } from "../../data/quests/qucuoQuests.js";

const clip = (text, max = 120) => {
  const s = String(text || "").replace(/\s+/g, "").trim();
  return s.length > max ? `${s.slice(0, max)}……` : s;
};

const placeLabel = (district, inner) => (district ? (inner ? `${district}·${inner}` : district) : "");

// 一幕发生在哪：段上锚了地点就认地点，否则认 at（「据点·内间」串）。认不出就空串——
// 说不清上一幕在哪时不硬猜「换了地方」。
function stagePlace(stage) {
  const rl = stage?.requireLocation;
  if (rl?.district) return placeLabel(rl.district, rl.inner);
  if (typeof stage?.at === "string" && stage.at) return stage.at;
  return "";
}

// 上一幕里玩家实际走的那一支：上一段的 completionFlag 里已立的那面旗对应的抉择。
function pickedChoice(stage, flags) {
  const hit = [].concat(stage?.completionFlag || []).find((flag) => flags.includes(flag));
  return hit ? (stage.choices || []).find((choice) => choice.flag === hit) || null : null;
}

// 段与段之间的衔接（本幕开头要接住上一段）。首段且接在前一个任务之后时，接前一个任务的收尾。
export function questSceneBridge(quest, state = {}, stage) {
  if (!quest?.stages?.length || !stage) return "";
  const flags = state.flags || [];
  const index = quest.stages.indexOf(stage);
  const here = placeLabel(state.room?.name, state.innerRoomName);
  const lines = [];
  if (index > 0) {
    const prev = quest.stages[index - 1];
    const choice = pickedChoice(prev, flags);
    lines.push(`上一幕：${clip(prev.opening || prev.description)}。`);
    if (choice) lines.push(`上一幕玩家选的是「${choiceDisplayLabel(choice)}」${choice.narration ? `，当时的情形：${clip(choice.narration, 90)}` : ""}。`);
    const prevPlace = stagePlace(prev);
    if (prevPlace && here && prevPlace !== here) {
      lines.push(`上一幕在${prevPlace}，这一幕在${here}。开头用一两句交代你是怎么从${prevPlace}来到${here}的，路上所见一笔带过，不要凭空切场。`);
    } else {
      lines.push("这一幕紧接上一幕，直接接着上一幕最后的动作、神情和话头往下写，不重新介绍场景和人物。");
    }
  } else {
    const priorId = [].concat(quest.requiresQuestCompleted || [])[0];
    const prior = priorId ? QUCUO_QUESTS.find((entry) => entry.id === priorId) : null;
    if (!prior) return "";
    lines.push(`这一章接在「${prior.title}」那件事之后${prior.rewardText ? `（那件事的收尾：${clip(prior.rewardText, 80)}）` : ""}，人物记得那件事的结果，开头可顺一句带出前因。`);
  }
  lines.push("在场的人记得上一幕发生的事，言行要接得上，不得像初次见面。");
  return `【衔接上一幕】${lines.join("")}`;
}

// 同一幕里的抉择：开场已经写过的段，抉择接着开场最后的情形写；没有开场的段退回段间衔接。
export function questChoiceBridge(quest, state = {}, stage) {
  if (stage?.opening && openingPlayed(state, quest, stage)) {
    return `【衔接本幕开场】本幕开场已经写过：${clip(stage.opening)}。接着开场最后的情形写玩家这一选择，不重复开场的描写。`;
  }
  return questSceneBridge(quest, state, stage);
}

// ── 进门开场（stage.opening + autoOnEnter）──
// 玩家走进这一段锚定的地方，系统先写一段开场戏（只写到局势悬停、等玩家表态），
// 开场写过之前不亮这一段的抉择按钮。写过的记在 varTree.世界.任务开场。
export const OPENING_LEDGER = "任务开场";

export const openingKey = (quest, stage) => `${quest.id}:${stage.id}`;

export function openingPlayed(state, quest, stage) {
  return !!state?.varTree?.世界?.[OPENING_LEDGER]?.[openingKey(quest, stage)];
}

export function needsOpening(state, quest, stage) {
  if (!stage || openingPlayed(state, quest, stage)) return false;
  // 搁置后回来的那一段：不管有没有设开场，都先写重逢再亮选项
  const progress = state?.questProgress?.[quest?.id];
  if (progress?.shelved?.stageId === stage.id && (!progress.status || progress.status === "active")) return true;
  return !!(stage.opening && stage.autoOnEnter);
}

export function markOpeningPlayed(varTree, quest, stage, time) {
  const tree = varTree || {};
  const world = tree.世界 || {};
  return { ...tree, 世界: { ...world, [OPENING_LEDGER]: { ...(world[OPENING_LEDGER] || {}), [openingKey(quest, stage)]: { turn: time ?? 0 } } } };
}

export const OPENING_RULES = "只写到局势悬停、在场的人等玩家表态为止：不替玩家说话、不替玩家拿主意，不提前说出下一幕才该揭开的事。";

// 搁置后回来：写一小段重逢，不重演整段开场。读 questProgress 里的搁置记录（questShelve.js 写）。
function reunionLine(quest, stage, state) {
  const shelf = state?.questProgress?.[quest.id]?.shelved;
  if (!shelf || shelf.stageId !== stage.id) return "";
  return `玩家上回在这里选了「${shelf.label}」${shelf.narration ? `（当时的情形：${clip(shelf.narration, 90)}）` : ""}，转身走了，今天又回到这里。只写一小段重逢：人物认得玩家、记得上回的事，态度随上回的选择而变（说过不管的，冷淡些、带点戒备；只是告辞的，平常相待），眼下的情形照实交代一两笔，写到人物等玩家开口为止，不重新铺陈初见的场面。`;
}

export function openingMessages(quest, stage, state = {}) {
  const sys = [
    "你是曲措乡的说书人，玩家刚走进一处地方，替这一刻写一段开场戏。",
    `一到两段，一百八十字以内，白话古文的说书人口吻，玩家一律写「你」，其余人名照抄，句子完整、每个动作都有主语，不用冒号破折号；凡人物开口一律用直角引号「」直接包住原话。${OPENING_RULES}`,
    "只输出这段正文，不要任何前后缀。",
  ].join("\n");
  const reunion = reunionLine(quest, stage, state);
  const bridge = reunion ? "" : questSceneBridge(quest, state, stage);
  const user = [
    `地点：${placeLabel(state.room?.name, state.innerRoomName) || "此地"}。`,
    `事由：${quest.title}。`,
    bridge,
    reunion ? `【重逢】${reunion}` : `开场要写：${stage.opening}`,
    `约束：${OPENING_RULES}`,
  ].filter(Boolean).join("\n");
  return { sys, user };
}
