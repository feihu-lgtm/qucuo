import React from "react";
import "./failureNotice.css";

// 检测 / 测试失败的说明卡：一句标题说清发生了什么，一句说为什么，再列出可以照做的几步；
// 对方回了原话（已脱敏）且正文没引用时，附在最后，玩家可以照着原话找对应设置。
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
          {notice.steps.map(step => <li key={step}>{step}</li>)}
        </ol>
      )}
      {notice.vendor && !notice.why?.includes(notice.vendor) && (
        <p className="failure-notice-vendor"><span>对方原话</span>{notice.vendor}</p>
      )}
    </div>
  );
}
