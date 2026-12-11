import React from "react";
import "./failureNotice.css";

// 检测 / 测试失败的说明卡：一句标题说清发生了什么，一句说为什么，再列出可以照做的几步。
// notice 由 utils/apiErrors.js 的 failureNotice 生成；lead 是标题前的前缀（如「检测失败：」）。
export default function FailureNotice({ notice, lead = "", compact = false }) {
  if (!notice) return null;
  return (
    <div className="failure-notice" data-kind={notice.kind} data-compact={compact ? "" : undefined} role="alert">
      <div className="failure-notice-head">
        <span className="failure-notice-mark" aria-hidden="true">✕</span>
        <span className="failure-notice-title">{lead}{notice.title}</span>
        {notice.code && <span className="failure-notice-code">{notice.code}</span>}
      </div>
      {notice.why && <p className="failure-notice-why">{notice.why}</p>}
      {notice.steps?.length > 0 && (
        <ol className="failure-notice-steps">
          {notice.steps.map((step) => <li key={step}>{step}</li>)}
        </ol>
      )}
    </div>
  );
}
