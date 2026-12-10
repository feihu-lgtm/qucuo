// 告示栏民间委托的卡片文字：系统只给事实（谁托的、找谁、去哪买、报酬的品类品阶、反差变体的写法方案），
// 标题、事由、箱底报酬的名字与来历一律由说书人现写。铁律：预制的只有这份提示词，没有一句正文。
import { definePrompt, getPromptDef } from "../registry.js";

const KIND_LABEL = { punish: "教训一个人", spar: "切磋赢一场", fetch: "捎一件东西", deliver: "替人捎信", cook: "下厨做菜", collect_debt: "替人收账", brawl: "替人出头带打", craft: "打造器物", bounty: "官府悬赏", escort: "镖局差事" };
const QUALITY_HINT = { 紫: "紫品，委托人压箱底的好东西", 橙: "橙品，难得一见的老物件" };

function personLine(label, p) {
  if (!p) return "";
  return `${label}：${p.name}${p.title ? `（${p.title}）` : ""}，在${p.district}${p.personality ? `；性情：${p.personality}` : ""}${p.likes ? `；喜好：${p.likes}` : ""}`;
}

export function commissionCardFacts(c) {
  // 官府悬赏、镖局差事：系统只给事实行，标题照抄差事名，事由写成告示或镖单的口吻
  if (Array.isArray(c.factLines)) {
    return [
      `【${c.id}】${KIND_LABEL[c.kind] || "差事"}「${c.name || ""}」`,
      ...c.factLines,
      "写法：title 照抄差事名；reason 写成告示或镖单上的口吻，一到两句，交代这件事为什么要人去办；报酬已定，rewardName、rewardDesc 留空字符串",
    ].join("\n");
  }
  const lines = [
    `【${c.id}】${KIND_LABEL[c.kind] || "差事"}`,
    personLine("委托人", c.facts?.giver),
    personLine(c.kind === "fetch" ? "相关的人" : "对手", c.kind === "fetch" ? c.facts?.related : c.facts?.target),
    c.kind === "fetch" && c.item ? `要的东西：「${c.item.name}」，${c.item.district}「${c.item.shopName}」有卖` : (c.factLine ? `差事要求：${c.factLine}` : ""),
    c.quirk ? `反差变体「${c.variantLabel}」写法：${c.cue}` : "这是一张寻常委托：事由写得具体、贴着委托人的性情与喜好即可。",
    c.reward?.heirloom ? `箱底报酬：${c.reward.item.category === "weapon" ? "一件兵刃" : c.reward.item.category === "armor" ? "一件护身之物" : "一件随身旧物"}，${QUALITY_HINT[c.reward.item.quality] || c.reward.item.quality}；请起名并写来历` : "报酬已由系统定好，不用起名（rewardName、rewardDesc 留空字符串）",
  ];
  return lines.filter(Boolean).join("\n");
}

export function registerCommissionCalls() {
  definePrompt("block", "commission.board.sys", {
    label: "告示栏民间委托卡片系统指令",
    slot: "sys",
    text: () => [
      "你是武侠MUD《天都·曲措》的江湖说书人，替告示栏写民间委托的卡片。",
      "每张卡片的人、地、物、报酬品阶都已由系统定死，你只把它写成有人情味的一张委托：",
      "title：委托名，不超过 14 字，像街坊口耳相传的叫法，不要写成「替某某做某事」的公文腔。",
      "reason：事由，一到两句，不超过 70 字，第三人称写委托人为什么托这件事；贴着他的性情与喜好，写一个具体的小细节，不要空泛。",
      "有箱底报酬时：rewardName 不超过 8 字，rewardDesc 不超过 40 字，写这件东西的来历，要和委托人的身份对得上。",
      "铁律：不改人名、地名、物名，不添系统没给的人，不许许诺别的好处；不写年龄与岁数；不用冒号破折号；不输出卡片以外的任何文字。",
    ].join("\n"),
  });

  definePrompt("block", "commission.board.user", {
    label: "告示栏民间委托卡片事实",
    slot: "user",
    text: (ctx) => [
      `告示栏所在：${ctx.district || ""}`,
      ...(ctx.cards || []).map(commissionCardFacts),
      "按上面每张卡片的【编号】逐张输出，id 原样照抄。",
    ].join("\n\n"),
  });

  definePrompt("call", "commission.board", {
    group: "async",
    label: "告示栏民间委托卡片",
    execution: "sync_pipeline",
    route: "primary",
    tier: "flavor",
    reviewDesc: "委托卡片文字现写：人地物与报酬品阶系统定死，AI 只写标题、事由与箱底报酬名、来历；失败时卡片只显示事实行",
    defaultMaxTokens: 1200,
    join: "",
    blocks: ["commission.board.sys", "commission.board.user"],
    schema: {
      name: "commission_board",
      schema: {
        type: "object",
        additionalProperties: false,
        required: ["cards"],
        properties: {
          cards: {
            type: "array",
            items: {
              type: "object",
              additionalProperties: false,
              required: ["id", "title", "reason", "rewardName", "rewardDesc"],
              properties: {
                id: { type: "string" }, title: { type: "string" }, reason: { type: "string" },
                rewardName: { type: "string" }, rewardDesc: { type: "string" },
              },
            },
          },
        },
      },
    },
  });
}

if (!getPromptDef("call", "commission.board")) registerCommissionCalls();
