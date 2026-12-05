// AI 说书器的公共件：hasApiKey 判断 + 短润色调用包装（经 withAI 统一门禁）。
// 斗蛐蛐战报（quickBattle/battleNarration）与酒馆夜报（tavernSim/simNarrator）共用本份；
// 两边的铁律一致：AI 只润色不改判，没 key/请求失败一律返回 null，由调用方静默落回模板文本。

import { definePrompt, getPromptDef } from "../../domain/rules/prompt/registry.js";
import { loadConfig, createWebAi, hasApiCredentials } from "./ai.js";
import { withAI } from "./withAI.js";

const webAi = createWebAi();

function ensureStorytellerPrompt() {
  if (getPromptDef("call", "storyteller.flavor")) return;
  definePrompt("block", "storyteller.sys", {
    label: "说书润色系统指令",
    slot: "sys",
    text: (ctx) => ctx.sys || "你是曲措乡的说书人。",
  });
  definePrompt("block", "storyteller.user", {
    label: "说书润色上下文",
    slot: "user",
    text: (ctx) => ctx.user || "",
  });
  definePrompt("call", "storyteller.flavor", {
    group: "async",
    label: (ctx) => ctx.callLabel || "说书润色",
    execution: "async_background",
    route: "light",
    tier: "flavor",
    reviewDesc: "flavor 档强制关闭思考并剥除 <thinking> 标签，失败静默落回模板正文",
    defaultMaxTokens: (ctx) => ctx.maxTokens ?? 2000,
    join: "",
    blocks: ["storyteller.sys", "storyteller.user"],
  });
}

ensureStorytellerPrompt();

// 当前配置里有没有可用的 key。判断从宽：有凭证即认为可用，
// 真正能不能通只有发出去才知道，失败自然走降级。
export function hasApiKey() {
  try {
    return hasApiCredentials(loadConfig());
  } catch {
    return false;
  }
}

// 短润色调用：经 withAI 的 flavor 档强制关思考（thinkingMode:off）并剥除思考标签——
// 思考与输出共享 token 预算，会把两三句正文截断在半句（项目已知坑）。
// 成功返回清理后的正文，任何失败返回 null，绝不抛出。
// 在全局温度上加 warmth，按厂商上限钳制：Anthropic 只收 0~1，其余厂商收到 2，这里取 1.5 封顶。
export function warmTemperature(cfg, warmth = 0) {
  const base = Number.isFinite(cfg?.temperature) ? cfg.temperature : 1;
  const cap = cfg?.apiType === "anthropic" ? 1 : 1.5;
  return Math.min(cap, base + warmth);
}

export async function askStoryteller(sys, user, { callLabel, maxTokens = 2000, warmth = 0 } = {}) {
  let cfg;
  try {
    cfg = loadConfig();
  } catch {
    return null;
  }
  ensureStorytellerPrompt();
  try {
    const res = await withAI(
      "storyteller.flavor",
      { sys, user, callLabel, maxTokens },
      { ai: webAi, apiCfg: cfg, throwOnError: false, ...(warmth ? { temperature: warmTemperature(cfg, warmth) } : {}) },
    );
    return res.ok && res.text ? res.text : null;
  } catch {
    return null; // 静默降级，调用方用模板兜底
  }
}
