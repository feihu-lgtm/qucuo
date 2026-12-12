// 地上拾到兵器、护具、饰物：落账在前（收进行囊），叙事在后——说书人补一段怎么拾到这件好东西。
// 失败或没配 API 只少这一段正文，物件照常在囊中。
import { definePrompt, getPromptDef } from "../registry.js";
import { loadCopy } from "../../../../copy/loadCopy.js";

const GROUND_PICKUP_SYS = loadCopy("groundPickup.sys.txt").trim();

const CATEGORY_LABEL = { weapon: "兵器", armor: "护具", accessory: "饰物" };

/** 拾物这一拍的事实行：beat 由 app 层从状态里取，这里只排版，不加任何正文 */
export function groundPickupBeatLines(beat = {}) {
  const gains = Object.keys(beat.sixDim || {});
  return [
    "场景：拾物",
    beat.place ? `地点：${beat.place}` : "",
    beat.shichen ? `时辰：${beat.shichen}` : "",
    `物件：${beat.name || ""}`,
    `类别：${CATEGORY_LABEL[beat.category] || "物件"}`,
    beat.tierFact ? `成色：${beat.tierFact}` : "",
    beat.desc ? `描述：${beat.desc}` : "",
    gains.length ? `佩用之后长：${gains.join("、")}（只点到为止，不写数值）` : "",
    beat.hasEffect ? "另有特别的妙处（只可暗示，不可点破或编造）" : "",
    `系统事实：你拾起「${beat.name || ""}」，收入囊中。`,
    "请写这一段。",
  ].filter(Boolean).join("\n");
}

export function isGearCategory(category) {
  return Object.hasOwn(CATEGORY_LABEL, category);
}

export function registerGroundPickupCalls() {
  definePrompt("block", "items.groundPickup.sys", {
    label: "拾物叙事系统指令",
    slot: "sys",
    text: () => GROUND_PICKUP_SYS,
  });
  definePrompt("block", "items.groundPickup.user", {
    label: "拾物叙事任务",
    slot: "user",
    text: (ctx) => groundPickupBeatLines(ctx.beat || {}),
  });
  definePrompt("call", "items.groundPickup", {
    group: "async",
    label: "拾物叙事",
    execution: "sync_pipeline",
    route: "primary",
    reviewDesc: "地上拾到兵器、护具、饰物后补一段怎么拾到的；物件先由 pickGroundItem 收进行囊，AI 失败只少正文",
    defaultMaxTokens: 400,
    join: "",
    blocks: ["items.groundPickup.sys", "items.groundPickup.user"],
  });
}

if (!getPromptDef("call", "items.groundPickup")) registerGroundPickupCalls();
