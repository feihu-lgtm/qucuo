// 书信赴约互动与记忆闭环·PR1：独立幕 rdv.scene（见面开戏 meet / 成交补戏 settled 共用）。
// 事实种子全部取自系统真账（约会条目/agenda/makeItem 真实字段），AI 只写正文；
// 失败或没配 API 只少戏文，事实标头、底栏按钮、交易叠加与 settleAgenda 结算照常生效。
import { definePrompt, getPromptDef } from "../registry.js";
import { itemTierFact } from "../../../data/items/tierNames.js";

export const RDV_STYLE =
  "白话古文，主角称「你」；人话用「」直引，禁冒号破折号、禁阿拉伯数字、禁账面词。";

const CATEGORY_LABEL = { weapon: "兵器", armor: "护具", accessory: "饰物", misc: "杂物" };

// 与 groundPickupBeatLines 同源：只喂真实字段，绝不喂数值、绝不硬猜
export function itemFactLines(item) {
  if (!item) return "";
  const gains = Object.keys(item.sixDim || {});
  const hasEffect = Boolean(item.effect && Object.keys(item.effect).length);
  return [
    `物件：${item.name}（${CATEGORY_LABEL[item.category] || "物件"}｜${itemTierFact(item)}）`,
    item.desc ? `样子：${item.desc}` : "",
    gains.length ? `佩用长：${gains.join("、")}（只借手感气色点到为止，不写数值）` : "",
    hasEffect ? "另有妙处（只可暗示，不许编造）" : "",
  ].filter(Boolean).join("\n");
}

export const RDV_SCENE_MEET_SYS = `你是曲措乡说书人。熟人依信赴约刚碰面。贴着她的人设与前信把事挑明；看货便照【物件】与【样子】亮货报汉字价，成色与档次相称（六档之一二只写寻常旧物里的可取处），可顺口露半句收货来路作话头（不讲透、不添字段外的材质与功效）；其余事由亦直说。收在等「你」接话处，不替你拍板。${RDV_STYLE}`;

export const RDV_SCENE_SETTLED_SYS = `你是曲措乡说书人。承接前文，照【结果】写完这一拍：成交写钱物相交与临别余韵，婉拒写体面收场且不纠缠，切磋只写摆架，同游只写动身。沿用【已定来历】不改口，未讲过则不必硬补。${RDV_STYLE}`;

// user 事实种子（按 phase 与 agenda.kind 动态拼行）。facts 字段全部由调用方从真账取好。
export function rdvSceneUserLines(facts = {}) {
  const {
    district = "", inner = "", timeLabel = "", othersHere = "", npcLine = "", relationWord = "",
    letterBody = "", agendaLabel = "", agendaFactLine = "", item = null, mismatchNote = "",
    phase = "meet", meetScene = "", lore = "", outcomeFact = "", via = "",
  } = facts;
  return [
    `${district}·${inner}｜${timeLabel}｜同场：${othersHere || "无"}`,
    `约主：${npcLine}｜交情：${relationWord}`,
    `前信：${letterBody}`,
    `事由：${agendaLabel}｜${agendaFactLine}`,
    item ? itemFactLines(item) : "",
    mismatchNote ? `注：${mismatchNote}` : "",
    phase === "settled"
      ? `前文：${meetScene}\n已定来历：${lore || "无"}\n结果：${outcomeFact}${via === "trade" ? "（主角是在她摊位交易里直接拍板买下的）" : ""}`
      : "",
  ].filter(Boolean).join("\n");
}

export function registerRendezvousCalls() {
  definePrompt("block", "rdv.scene.sys", {
    label: "赴约开戏说书指令",
    slot: "sys",
    text: (ctx) => ctx.request?.sys || "",
  });
  definePrompt("block", "rdv.scene.user", {
    label: "赴约开戏事实种子",
    slot: "user",
    text: (ctx) => ctx.request?.user || "",
  });
  definePrompt("call", "rdv.scene", {
    group: "async",
    label: "赴约见面开戏与收结补戏",
    execution: "async_background",
    route: "primary",
    reviewDesc: "见面开戏与按钮/交易成交补戏共用一幕，事实由系统定好，失败只少戏文不影响结算",
    defaultMaxTokens: 500,
    join: "",
    blocks: ["rdv.scene.sys", "rdv.scene.user"],
  });
}

if (!getPromptDef("call", "rdv.scene")) registerRendezvousCalls();
