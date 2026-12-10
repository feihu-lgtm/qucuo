// 开局一条线的步骤栏：接通说书人 → 名号 → 形貌 → 七维 → 武学。
// 创角页与开局接通说书人（ApiSetupStep）共用，当前步下一条朱红短线，样式在 screens.css 的 .character-create-steps。
import React from "react";

export const API_STEP = { id: "api", label: "说书人" };

export const CREATE_STEPS = [
  { id: "identity", label: "名号" },
  { id: "appearance", label: "形貌" },
  { id: "stats", label: "七维" },
  { id: "skills", label: "武学" },
];

// withApi：本局开头走过接通说书人，就把它排在线首（已完成或当前）；onlyIdentity：用入册卡开局只剩名号一步
export function entryStepItems({ withApi = false, onlyIdentity = false } = {}) {
  const create = onlyIdentity ? CREATE_STEPS.slice(0, 1) : CREATE_STEPS;
  return withApi ? [API_STEP, ...create] : create;
}

export default function EntrySteps({ step, withApi = false, onlyIdentity = false }) {
  const items = entryStepItems({ withApi, onlyIdentity });
  const at = items.findIndex((item) => item.id === step);
  return (
    <ol className="character-create-steps" aria-label="开局步骤">
      {items.map((item, i) => (
        <li
          key={item.id}
          className="character-create-step"
          data-state={i < at ? "done" : i === at ? "current" : "todo"}
          aria-current={i === at ? "step" : undefined}
        >
          {item.label}
        </li>
      ))}
    </ol>
  );
}
