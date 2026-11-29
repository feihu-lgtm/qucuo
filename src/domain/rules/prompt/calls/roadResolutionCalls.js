// WO-25Q · 路遇第二段说书人演绎（road.resolution）。
// 第一段照面停抉择（WO-25O）之后：玩家抉择已由系统确定性检定落账，
// 本调用只负责把【已定事实】演绎成收束叙事，并在尾章 ---SEAL--- 为天机券填空。
// 券键（warrantId）由系统在用户切片里点名，fills 必须逐键填到。
import { definePrompt } from "../registry.js";
import { loadCopy } from "../../../../copy/loadCopy.js";
import { buildResolutionNote } from "../../livingWorld/roadEvents.js";

const ROAD_RESOLUTION_SYS = loadCopy("roadResolution.sys.txt");

const QUALITY_LABEL = { 白: "白品", 绿: "绿品", 蓝: "蓝品", 紫: "紫品", 橙: "橙品", 红: "红品" };

export function buildRoadResolutionUserContent({ roll, outcome, warrants = [] } = {}) {
  const lines = [buildResolutionNote(roll, outcome)];
  if (warrants.length) {
    lines.push("", "【天机券券键】以下券键必须逐一在尾章 fills 里填空，键名一字不差：");
    for (const w of warrants) {
      const kind = w.op === "GRANT_ITEM"
        ? `兵刃器物（${w.category || "misc"}）`
        : `武学（${w.school || "江湖"}流）`;
      lines.push(`- ${w.warrantId}：${QUALITY_LABEL[w.quality] || w.quality || ""}${kind}`);
    }
  }
  return lines.join("\n");
}

export function registerRoadResolutionCalls() {
  definePrompt("block", "road.resolution.sys", {
    label: "路遇第二段演绎系统指令",
    slot: "sys",
    editable: "engine",
    text: () => ROAD_RESOLUTION_SYS,
  });

  definePrompt("block", "road.resolution.user", {
    label: "路遇结算切片",
    slot: "user",
    editable: "engine",
    text: (ctx) => buildRoadResolutionUserContent(ctx),
  });

  definePrompt("call", "road.resolution", {
    group: "async",
    label: "路遇第二段说书人演绎",
    execution: "async_background",
    route: "primary",
    reviewDesc: "路遇抉择结算后的收束叙事：照已定事实演绎，尾章 SEAL 为天机券填空，受 epoch 护栏保护",
    tokenLimitKey: "inspect",
    defaultMaxTokens: 1200,
    modelOptions: { disableThinking: true },
    join: "",
    matrixBlocks: ["road.resolution.sys", "road.resolution.user"],
    blocks: ["road.resolution.sys", "road.resolution.user"],
  });
}

registerRoadResolutionCalls();
