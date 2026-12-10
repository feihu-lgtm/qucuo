// 起灶统一 · 线 6（QZ-6.4）老孙饭馆教学线叙事：阶段、刚走完的步子与下一步由 laosunTutorial 纯规则定死，
// 说书人只写老孙怎么带人；进度落账不等叙事，叙事失败或没配 API 只是少一段正文，教学线照常往下走。
import { definePrompt, getPromptDef } from "../registry.js";
import { loadCopy } from "../../../../copy/loadCopy.js";

const LAOSUN_TUTORIAL_SYS = loadCopy("laosunTutorial.sys.txt").trim();

const PHASE_LABEL = { accept: "拜灶学艺", resume: "接着学灶", step: "学灶途中", graduate: "出师", skip: "暂且搁下" };

/** 任务行：beat 由 app 层拼好，这里只排版，不加任何正文 */
export function laosunTutorialBeatLines(beat = {}) {
  return [
    "场景：老孙饭馆学灶",
    `阶段：${PHASE_LABEL[beat.phase] || PHASE_LABEL.step}`,
    beat.place ? `地点：${beat.place}` : "",
    beat.reached ? `刚走完：${beat.reached}` : "",
    beat.next ? `下一步：${beat.next}` : "",
    beat.dish ? `主角刚出锅的菜：${beat.dish}` : "",
    `系统事实：${beat.facts || ""}`,
    "请写老孙这一段。",
  ].filter(Boolean).join("\n");
}

export function registerLaosunTutorialCalls() {
  definePrompt("block", "kitchen.laosunTutorial.sys", {
    label: "老孙学灶叙事系统指令",
    slot: "sys",
    text: () => LAOSUN_TUTORIAL_SYS,
  });
  definePrompt("block", "kitchen.laosunTutorial.user", {
    label: "老孙学灶叙事任务",
    slot: "user",
    text: (ctx) => laosunTutorialBeatLines(ctx.beat || {}),
  });
  definePrompt("call", "kitchen.laosunTutorial", {
    group: "async",
    label: "老孙学灶叙事",
    execution: "sync_pipeline",
    route: "primary",
    reviewDesc: "教学线叙事：只写老孙怎么带人并带出下一步；进度由 laosunTutorial 纯规则先落账，AI 失败只少正文不卡进度",
    defaultMaxTokens: 400,
    join: "",
    blocks: ["kitchen.laosunTutorial.sys", "kitchen.laosunTutorial.user"],
  });
}

if (!getPromptDef("call", "kitchen.laosunTutorial")) registerLaosunTutorialCalls();
