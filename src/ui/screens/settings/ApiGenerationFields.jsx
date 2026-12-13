import React from "react";
import IntentRecognitionToggle from "../IntentRecognitionToggle.jsx";
import { Button, FieldLabel, Panel } from "../../primitives/index.js";
import { describeZhipuThinking, migrateProvider } from "./apiKit.js";
import { applyMainPatch } from "../../../content/apiMemory.js";

// 思考档位的固定说明：玩家选的是想要多深，实际参数按型号换算，下方一行写明当前模型收到什么。
const THINKING_NOTE = "这一项选的是你希望模型想多深，实际发给接口的参数会按所选模型自动换成它认得的那一档，"
  + "每个模型各记各的档位，换模型时会取回它自己那一档。不能关闭思考的模型（如智谱 GLM-5.3、5.4 系列）选「关闭」时改用它最轻的一档；"
  + "只能开或关、不分深浅的模型，「低」「中」「高」效果相同；不支持思考参数的老模型，这一项不起作用。"
  + "自定义预算对按预算计算思考的模型（如 Gemini 2.5）精确生效，对其他模型会折算成最接近的一档。"
  + "默认「关闭」：把 token 尽量留给正文，避免思考过程吃穿额度、导致正文被截断。想让模型多想再答可调高，代价是更慢更贵，且可能需要把上面的目标字数调大。";

// API 配置 ·「生成参数」组：温度、意图识别、回合记账、任务触发、流式、思考、向量记忆。
export default function ApiGenerationFields({ cfg, patch: rawPatch, isVertex, onClearMemory: handleClearMemory, memCount }) {
  // 思考档改动记到当前「服务商:模型」名下（见 content/apiMemory.js）
  const patch = (fields) => rawPatch(applyMainPatch(cfg, fields));
  const providerId = migrateProvider(cfg).provider;
  const modelLine = providerId === "zhipu" ? describeZhipuThinking(cfg.model) : null;
  return (
    <>
    <div style={{ marginBottom: 10 }}>
      <FieldLabel as="label" htmlFor="api-temperature">Temperature</FieldLabel>
      <input id="api-temperature" aria-label="温度" className="ui-input" type="number" min="0" max="2" step="0.1" value={cfg.temperature} onChange={e => patch({ temperature: parseFloat(e.target.value) || 0 })} />
    </div>
    <IntentRecognitionToggle cfg={cfg} patch={patch} />
    {/* 双调用开关、小模型渠道与提取模型已移到 API 设置最前面的「调用方式」（CallModeChooser） */}
    <div style={{ borderTop: "1px solid var(--ink-divider-blue)", paddingTop: 12, marginTop: 12, marginBottom: 10 }}>
      <label htmlFor="bookkeepEnabled" style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 6, fontSize: "var(--fs-sm)", color: "var(--accent)", cursor: "pointer", userSelect: "none" }}><input type="checkbox" id="bookkeepEnabled" checked={cfg.bookkeepEnabled !== false} onChange={e => patch({ bookkeepEnabled: e.target.checked })} style={{ cursor: "pointer" }} />回合记账（人物旧账）</label>
      <div style={{ fontSize: "var(--fs-xs)", color: "var(--text-dim)", lineHeight: 1.5 }}>每回合结束后台记一笔人物旧账，多一次小调用；配了小模型渠道时走小模型，否则由主模型兼任。</div>
    </div>

    <FieldLabel>❢ 感叹号任务面板触发方式</FieldLabel>
    <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 4 }}>
      {[
        { key: "prompt", label: "专属prompt harness（推荐）" },
        { key: "script", label: "对话自然演绎" },
      ].map(opt => (
        <button key={opt.key}
          onClick={() => patch({ questTriggerMode: opt.key })} className="api-generation-fields-1" data-on={Boolean((cfg.questTriggerMode || "prompt") === opt.key)}
        >{opt.label}</button>
      ))}
    </div>
    <div style={{ fontSize: "var(--fs-xs)", color: "var(--text-dim)", marginTop: -6, marginBottom: 6 }}>
      点击感叹号面板里的任务时——「专属prompt harness」：触发本身由系统直接判定（不再等AI自己决定要不要演），AI只负责用一段独立的专属提示词把这件已经确定发生的事写成叙事文字，确定性最高；「对话自然演绎」：送一句话给主线AI，由AI在通常的叙事氛围里自然带出这段剧情，更有代入感但确定性略低。
    </div>

    <FieldLabel style={{ display: "flex", alignItems: "center", gap: 8 }}>
      <input
        type="checkbox" checked={!!cfg.streamEnabled}
        onChange={e => patch({ streamEnabled: e.target.checked })}
      />
      <span>流式输出（边生成边显示，不用等一整段返回完）</span>
    </FieldLabel>

    <FieldLabel>思考 / 推理模式</FieldLabel>
    <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 4 }}>
      {["off", "low", "medium", "high", "custom"].map(m => (
        <button key={m}
          onClick={() => patch({ thinkingMode: m })} className="api-generation-fields-2" data-on={Boolean((cfg.thinkingMode || "off") === m)}>
          {{ off: "关闭", low: "低", medium: "中", high: "高", custom: "自定义" }[m]}
        </button>
      ))}
    </div>
    {(cfg.thinkingMode || "off") === "custom" && (
      <input className="ui-input" type="number" min="0" step="256" value={cfg.thinkingBudget ?? 1024}
        onChange={e => patch({ thinkingBudget: parseInt(e.target.value) || 0 })}
        placeholder="自定义思考 token 预算，0=关闭" />
    )}
    {modelLine && (
      <div className="api-thinking-model-line" role="status" style={{ fontSize: "var(--fs-xs)", color: "var(--accent)", marginTop: 3 }}>
        {modelLine}
      </div>
    )}
    <div style={{ fontSize: "var(--fs-xs)", color: "var(--text-dim)", marginTop: 3, marginBottom: 6 }}>
      {THINKING_NOTE}
      {isVertex && " Vertex 的「关闭」会使用模型支持的最低思考档位，仍可能消耗输出 token。"}
    </div>

    <Panel variant="section">
      <label style={{ display: "flex", alignItems: "center", gap: 8, cursor: "pointer", color: "var(--accent)", fontSize: "var(--fs-sm)" }}>
        <input type="checkbox" checked={!!cfg.embeddingEnabled} onChange={e => patch({ embeddingEnabled: e.target.checked })} style={{ cursor: "pointer" }} />
        启用向量记忆（长期召回）
      </label>
      <div style={{ fontSize: "var(--fs-xs)", color: "var(--text-dim)", marginTop: 3 }}>
        开启后，AI 每轮会额外记一条 ≤50 字的事实摘要并向量化存入本地库；此后每轮发送前，
        会按语义相关度从库里召回可能早已滑出对话窗口的旧事注入 prompt，让"很久以前埋的伏笔/许过的诺/结过的怨"重新被想起。
        不开则完全不触发，游戏行为与之前一致。向量库存在浏览器 IndexedDB，不上传、不进存档文件。
      </div>
      {cfg.embeddingEnabled && (
        <div style={{ marginTop: 8 }}>
          <FieldLabel>Embedding Endpoint（留空用 SiliconFlow 默认）</FieldLabel>
          <input className="ui-input" value={cfg.embeddingEndpoint} onChange={e => patch({ embeddingEndpoint: e.target.value })} placeholder="https://api.siliconflow.cn/v1/embeddings" />
          <FieldLabel>Embedding Key（支持逗号分隔多个轮询）</FieldLabel>
          <input className="ui-input" type="password" value={cfg.embeddingKey} onChange={e => patch({ embeddingKey: e.target.value })} placeholder="sk-..." />
          <FieldLabel>Embedding 模型</FieldLabel>
          <input className="ui-input" value={cfg.embeddingModel} onChange={e => patch({ embeddingModel: e.target.value })} placeholder="例如 BAAI/bge-m3" />
          <div style={{ display: "flex", alignItems: "center", gap: 12, marginTop: 8, fontSize: "var(--fs-xs)", color: "var(--text-dim)" }}>
            <span>本地记忆库：{memCount == null ? "…" : `${memCount} 条`}</span>
            <Button variant="settings" style={{ padding: "3px 10px", color: "var(--ink-danger)", borderColor: "var(--ink-danger-edge)" }} onClick={handleClearMemory}>清空记忆库</Button>
          </div>
          <div style={{ fontSize: "var(--fs-xs)", color: "var(--ink-caution)", marginTop: 4 }}>
            ⚠ 换 embedding 模型后旧向量不兼容，会被自动跳过（指纹校验）；如需重建，建议清空后重新游玩积累。
          </div>
        </div>
      )}
    </Panel>
    </>
  );
}
