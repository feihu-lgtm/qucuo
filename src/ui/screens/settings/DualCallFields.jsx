import React, { useState } from "react";
import { getApiModel } from "./apiKit.js";
import ModelPicker from "./ModelPicker.jsx";
import SmallChannelFields from "./SmallChannelFields.jsx";
import { Button, FieldLabel } from "../../primitives/index.js";

const EXTRACTION_INTENT_LABELS = [
  ["LOOK",           "查看 / 环顾"],
  ["MOVE",           "移动"],
  ["TALK_CASUAL",    "日常对话 / 送礼"],
  ["EXPLORE_ACTION", "调查 / 搜索"],
  ["COMBAT",         "战斗 / 切磋"],
  ["UNKNOWN",        "未知意图（兜底）"],
];

// 小模型卡正文：三步说明、小模型渠道；没配小模型时才用得上的提取模型细调收在最后。
export default function DualCallFields({
  cfg, patch, onDetectModels: handleDetectModels,
  modelStatus, modelPickerTarget, modelErr, modelList, setModelList, onTestSmallChannel, onDetectSmallChannel,
}) {
  const [tuneOpen, setTuneOpen] = useState(false);
  const picker = (target, current, onPick, extra = {}) => (
    <ModelPicker target={target} modelPickerTarget={modelPickerTarget} modelStatus={modelStatus} modelErr={modelErr}
      modelList={modelList} apiType={cfg.apiType} current={current}
      onClose={() => setModelList(null)} onPick={(m) => { onPick(m); setModelList(null); }} {...extra} />
  );
  return (
    <div className="dual-call">
      <ol className="dual-call-steps">
        <li><b>选一家渠道</b>：OpenRouter 免费模型、智谱 GLM 的 flash 系列都不花钱；选「沿用主配置」则由主模型兼任判断，每回合多花一倍。</li>
        <li><b>填密钥</b>：到渠道官网建一把 API Key，粘进来。</li>
        <li><b>挑模型、测一下</b>：点「检测可用模型」拉出列表，点「选用」，再点「测试小模型渠道」，看到「连接成功」就成了。</li>
      </ol>
      <SmallChannelFields cfg={cfg} patch={patch} onTest={onTestSmallChannel} onDetect={onDetectSmallChannel} showIntro={false} />

      <div className="dual-call-tune">
        <button type="button" className="dual-call-tune-toggle" aria-expanded={tuneOpen} onClick={() => setTuneOpen((v) => !v)}>
          <span className="dual-call-tune-caret" aria-hidden="true">▸</span>
          提取模型细调<span className="dual-call-tune-note">（未配小模型渠道时才用得上）</span>
          <span className="api-settings-group-badge">开发中</span>
        </button>
        <div className="call-mode-reveal" data-open={tuneOpen ? "" : undefined} aria-hidden={!tuneOpen}>
          <div className="call-mode-reveal-inner" inert={!tuneOpen}>
            <FieldLabel>默认提取模型（所有意图共用，空则沿用主模型；填了小模型渠道时以渠道为准）</FieldLabel>
            <div style={{ display: "flex", gap: 6 }}>
              <input className="ui-input" style={{ flex: 1 }} aria-label="默认提取模型"
                value={cfg.extractionModel || ""}
                onChange={(e) => patch({ extractionModel: e.target.value })}
                placeholder={`留空则使用主模型 ${getApiModel(cfg)}`} />
              <Button variant="settings" style={{ whiteSpace: "nowrap", opacity: modelStatus === "loading" ? 0.5 : 1 }}
                onClick={modelStatus === "loading" ? undefined : () => handleDetectModels("extractionModel")}>
                {modelStatus === "loading" && modelPickerTarget === "extractionModel" ? "检测中…" : "检测"}
              </Button>
            </div>
            {picker("extractionModel", cfg.extractionModel, (m) => patch({ extractionModel: m }))}

            <FieldLabel style={{ marginTop: 10 }}>各意图单独指定模型（空则使用默认提取模型）</FieldLabel>
            <div className="dual-call-tune-hint">
              每行都是可填写的输入框，灰字是当前会沿用的模型。要为某个意图单独指定，直接填写，或点「检测」从列表里挑。
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 5, marginBottom: 6 }}>
              {EXTRACTION_INTENT_LABELS.map(([key, label]) => {
                const cur = cfg.extractionModels?.[key] ?? "";
                const placeholder = cfg.extractionModel || getApiModel(cfg) || "主模型";
                const setIntent = (m) => patch({ extractionModels: { ...(cfg.extractionModels || {}), [key]: m } });
                return (
                  <div key={key}>
                    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                      <span style={{ width: 120, fontSize: "var(--fs-xs)", color: "var(--text-dim)", flexShrink: 0 }}>{label}</span>
                      <input className="ui-input" aria-label={`${label}的提取模型`}
                        style={{ flex: 1, borderColor: cur ? "var(--ink-edge-active)" : "var(--border)" }}
                        value={cur} onChange={(e) => setIntent(e.target.value)} placeholder={placeholder} />
                      <Button variant="settings" style={{ whiteSpace: "nowrap", fontSize: "var(--fs-2xs)", padding: "4px 8px", flexShrink: 0, opacity: modelStatus === "loading" ? 0.5 : 1 }}
                        onClick={modelStatus === "loading" ? undefined : () => handleDetectModels(key)}>
                        {modelStatus === "loading" && modelPickerTarget === key ? "检测中…" : "检测"}
                      </Button>
                    </div>
                    {picker(key, cur, setIntent, { indent: 128, shortHeader: true })}
                  </div>
                );
              })}
            </div>
            <div style={{ fontSize: "var(--fs-2xs)", color: "var(--ink-note-teal)", lineHeight: 1.5 }}>
              优先级：小模型渠道（填全时整套接管）→ 意图专属模型 → 默认提取模型 → 主模型。
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
