// 起灶统一 W2-1（QZ-2.3）主厨开火叙事：食材、技法、锅、味型、评分都由 cookDish 定死，说书人只写出菜。
// 自由组合由说书人用 ⟦菜名:…⟧ 交回菜名，苏唐在灶边时另交一句 ⟦苏唐批⟧，仙品那一锅另交 ⟦流光⟧ 四个数；标记由 cookFire.extractCookMarks 剥除。
// 叙事先行：AI 失败或空正文零落账（料不扣、菜不入库），走 app/hooks/kitchen/useCookLineHandlers 的 narrateBeat 通道。
import { definePrompt, getPromptDef } from "../registry.js";
import { loadCopy } from "../../../../copy/loadCopy.js";
import { KITCHEN_INTAKE_SCHEMA, kitchenIntakeUserLines } from "../../kitchen/kitchenIntake.js";

const COOK_SYS = loadCopy("kitchenCook.sys.txt").trim();
// 仙品那一锅：请说书人另交 ⟦流光⟧ 四个数，存进菜库条目，界面按它配第六档流光
const COOK_GLOW_ASK = loadCopy("kitchenCookGlow.txt").trim();

/** 任务行：beat 由 app 层拼好，这里只排版，不加任何正文 */
export function cookBeatLines(beat = {}) {
  return [
    "场景：主厨开火",
    beat.place ? `地点：${beat.place}` : "",
    beat.materials ? `食材：${beat.materials}` : "",
    beat.technique ? `技法：${beat.technique}` : "",
    beat.cookware ? `炊具：${beat.cookware}` : "",
    beat.flavor ? `味型：${beat.flavor}` : "",
    beat.dishName ? `菜名：${beat.dishName}` : "菜名：须起名",
    beat.recipeNames ? `现成菜谱（起名不许重名）：${beat.recipeNames}` : "",
    beat.suTang ? "苏唐在灶边" : "",
    beat.diners ? `在座：${beat.diners}` : "",
    beat.intent ? `玩家的打算：${beat.intent}` : "",
    beat.glowAsk ? COOK_GLOW_ASK : "",
    `系统事实：${beat.facts || ""}`,
    "请把这一锅写成正文。",
  ].filter(Boolean).join("\n");
}

export function registerCookCalls() {
  definePrompt("block", "kitchen.cook.sys", {
    label: "主厨开火叙事系统指令",
    slot: "sys",
    text: () => COOK_SYS,
  });
  definePrompt("block", "kitchen.cook.user", {
    label: "主厨开火叙事任务",
    slot: "user",
    text: (ctx) => cookBeatLines(ctx.beat || {}),
  });
  definePrompt("call", "kitchen.cook", {
    group: "async",
    label: "主厨开火叙事",
    execution: "sync_pipeline",
    route: "primary",
    reviewDesc: "叙事先行通道：正文只许依照系统事实写，自由组合以 ⟦菜名⟧ 交回菜名；落账由 cookDish 重裁后执行，AI 失败零落账",
    defaultMaxTokens: 700,
    join: "",
    blocks: ["kitchen.cook.sys", "kitchen.cook.user"],
  });
}

// PR C2 厨艺前哨 kitchen.intake：读做法备注判这一锅练哪几门十八功；裁决在 kitchen/kitchenIntake.js
export function registerKitchenIntakeCalls() {
  definePrompt("block", "kitchen.intake.sys", {
    label: "厨艺前哨系统指令",
    slot: "sys",
    text: () => loadCopy("kitchenIntake.sys.txt").trim(),
  });
  definePrompt("block", "kitchen.intake.user", {
    label: "厨艺前哨喂料",
    slot: "user",
    text: (ctx) => kitchenIntakeUserLines(ctx.feed || {}),
  });
  definePrompt("call", "kitchen.intake", {
    group: "async",
    label: "厨艺前哨",
    execution: "sync_pipeline",
    route: "extraction",
    small: true, // 结构化小调用：玩家填了小模型渠道就走那条渠道（engine/ports/withAI.js）
    reviewDesc: "读做法备注判这一锅练哪几门十八功；键、出处、把握、门数由 judgeKitchenIntake 确定性裁决，失败退回技法映射",
    defaultMaxTokens: 512,
    join: "",
    blocks: ["kitchen.intake.sys", "kitchen.intake.user"],
    schema: KITCHEN_INTAKE_SCHEMA,
  });
}

if (!getPromptDef("call", "kitchen.cook")) registerCookCalls();
if (!getPromptDef("call", "kitchen.intake")) registerKitchenIntakeCalls();
