import React from "react";
import IntentRecognitionToggle from "../IntentRecognitionToggle.jsx";
import { Button } from "../../primitives/index.js";

const QUEST_TRIGGER_MODES = [
  ["prompt", "专属提示词（推荐）"],
  ["script", "对话自然演绎"],
];

// API 配置 ·「生成参数」组。左栏这一回合怎么生成（温度、识别、记账、流式），右栏任务触发与长期记忆。
// 双调用开关、小模型渠道与思考档已移到四步里的章法与钥匙匣。
export default function ApiGenerationFields({ cfg, patch, onClearMemory: handleClearMemory, memCount }) {
  const questMode = cfg.questTriggerMode || "prompt";
  return (
    <div className="set-cols">
      <div className="set-col">
        <section className="set-sec">
          <div className="set-sec-head"><h3 className="set-sec-title">生成</h3></div>
          <div className="set-row">
            <label className="set-row-label" htmlFor="api-temperature">温度</label>
            <input id="api-temperature" aria-label="温度" className="ui-input set-num" type="number" min="0" max="2" step="0.1"
              value={cfg.temperature} onChange={e => patch({ temperature: parseFloat(e.target.value) || 0 })} />
            <span className="set-row-unit">0 最稳，越高越跳脱</span>
          </div>
          <label className="set-check">
            <input type="checkbox" checked={!!cfg.streamEnabled} onChange={e => patch({ streamEnabled: e.target.checked })} />
            <span className="set-check-text">
              <span className="set-check-title">流式输出</span>
              <span className="set-check-desc">边生成边显示，不用等一整段返回完。</span>
            </span>
          </label>
          <IntentRecognitionToggle cfg={cfg} patch={patch} />
          <label className="set-check" htmlFor="bookkeepEnabled">
            <input type="checkbox" id="bookkeepEnabled" checked={cfg.bookkeepEnabled !== false} onChange={e => patch({ bookkeepEnabled: e.target.checked })} />
            <span className="set-check-text">
              <span className="set-check-title">回合记账（人物旧账）</span>
              <span className="set-check-desc">每回合结束后台记一笔人物旧账，多一次小调用；配了小钥匙时走小模型，否则由主模型兼任。</span>
            </span>
          </label>
          <p className="set-note api-thinking-moved" role="note">
            思考档已移到钥匙匣的两张钥匙卡里：说书人的在主钥匙卡底部，判官的在小钥匙卡里（选了双调用才出现）。
          </p>
        </section>
      </div>

      <div className="set-col">
        <section className="set-sec">
          <div className="set-sec-head"><h3 className="set-sec-title">感叹号任务</h3></div>
          <div className="set-seg" data-fill role="group" aria-label="感叹号任务面板触发方式">
            {QUEST_TRIGGER_MODES.map(([key, label]) => (
              <button key={key} type="button" className="set-seg-btn" aria-pressed={questMode === key} onClick={() => patch({ questTriggerMode: key })}>{label}</button>
            ))}
          </div>
          <p className="set-note">
            点感叹号面板里的任务时——「专属提示词」：触发由系统直接判定，模型只负责用一段独立提示词把已经确定发生的事写成叙事，确定性最高；
            「对话自然演绎」：送一句话给主线模型，由它在通常的叙事氛围里自然带出这段剧情，更有代入感但确定性略低。
          </p>
        </section>

        <section className="set-sec">
          <div className="set-sec-head">
            <h3 className="set-sec-title">向量记忆</h3>
            <span className="set-sec-aside">本地记忆库 <b>{memCount == null ? "…" : memCount}</b> 条</span>
          </div>
          <label className="set-check">
            <input type="checkbox" checked={!!cfg.embeddingEnabled} onChange={e => patch({ embeddingEnabled: e.target.checked })} />
            <span className="set-check-text">
              <span className="set-check-title">启用向量记忆（长期召回）</span>
              <span className="set-check-desc">
                开启后每轮额外记一条 50 字以内的事实摘要并向量化存入本地库；之后每轮发送前按语义相关度召回早已滑出对话窗口的旧事，
                让很久以前埋的伏笔、许过的诺、结过的怨重新被想起。不开则完全不触发。向量库存在浏览器里，不上传、不进存档文件。
              </span>
            </span>
          </label>
          {cfg.embeddingEnabled && (
            <>
              <label className="key-field"><span>向量接口地址（留空用 SiliconFlow 默认）</span>
                <input className="ui-input" value={cfg.embeddingEndpoint} onChange={e => patch({ embeddingEndpoint: e.target.value })} placeholder="https://api.siliconflow.cn/v1/embeddings" />
              </label>
              <label className="key-field"><span>向量接口密钥（可用逗号分隔多个轮询）</span>
                <input className="ui-input" type="password" value={cfg.embeddingKey} onChange={e => patch({ embeddingKey: e.target.value })} placeholder="sk-..." />
              </label>
              <label className="key-field"><span>向量模型</span>
                <input className="ui-input" value={cfg.embeddingModel} onChange={e => patch({ embeddingModel: e.target.value })} placeholder="例如 BAAI/bge-m3" />
              </label>
              <p className="set-note" data-tone="warn">换向量模型后旧向量不兼容，会被自动跳过；如需重建，建议清空后重新游玩积累。</p>
              <div className="set-actions">
                <Button variant="settings" data-tone="danger" onClick={handleClearMemory}>清空记忆库</Button>
              </div>
            </>
          )}
        </section>
      </div>
    </div>
  );
}
