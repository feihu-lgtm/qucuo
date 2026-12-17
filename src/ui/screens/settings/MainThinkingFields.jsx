import React from "react";
import { FieldLabel } from "../../primitives/index.js";
import { describeZhipuThinking, migrateProvider } from "../../entry/apiKit.js";

// 说书人 · 主模型卡里的思考档。思考档分两处：这里管主模型，判官 · 小模型卡里另有一处管小模型。
const MODES = Object.freeze(["off", "low", "medium", "high", "custom"]);
const LABEL = Object.freeze({ off: "关闭", low: "低", medium: "中", high: "高", custom: "自定义" });

const WHERE_NOTE = "这里只管说书人（主模型）的思考。选了双调用并另配了小模型时，判断题的思考在下方「判官 · 小模型」卡里单独设，两边互不影响；"
  + "小模型选「沿用主配置」时，判断题由主模型兼任，也按这里的档位，只有听意、行动识别这类短判断一律取最低档。";
const HOW_NOTE = "这一项选的是你希望模型想多深，实际发给接口的参数会按所选模型自动换成它认得的那一档，"
  + "每个模型各记各的档位，换模型时会取回它自己那一档。不能关闭思考的模型（如智谱 GLM-5.3、5.4 系列）选「关闭」时改用它最轻的一档；"
  + "只能开或关、不分深浅的模型，「低」「中」「高」效果相同；不支持思考参数的老模型，这一项不起作用。"
  + "自定义预算对按预算计算思考的模型（如 Gemini 2.5）精确生效，对其他模型会折算成最接近的一档。"
  + "默认「关闭」：把 token 尽量留给正文，避免思考过程吃穿额度、导致正文被截断。想让模型多想再答可调高，代价是更慢更贵，且可能需要把「篇幅与超时」里的目标字数调大。";

function ModeButtons({ current, onPick }) {
  const buttons = MODES.map((mode) => (
    <button key={mode} type="button" className="api-generation-fields-2" data-on={current === mode}
      onClick={() => onPick(mode)}>{LABEL[mode]}</button>
  ));
  return <div className="api-thinking-modes" role="group" aria-label="主模型思考档">{buttons}</div>;
}

// patch 由 ApiConfigBoard 传入，已经过 applyMainPatch：改档位会记到当前「服务商:模型」名下。
export default function MainThinkingFields({ cfg, patch }) {
  const mode = cfg.thinkingMode || "off";
  const providerId = migrateProvider(cfg).provider;
  const modelLine = providerId === "zhipu" ? describeZhipuThinking(cfg.model) : null;
  return (
    <section className="api-thinking" aria-label="说书人思考档">
      <FieldLabel>思考档 · 说书人（主模型）</FieldLabel>
      <ModeButtons current={mode} onPick={(picked) => patch({ thinkingMode: picked })} />
      {mode === "custom" && (
        <input className="ui-input" type="number" min="0" step="256" aria-label="自定义思考预算" value={cfg.thinkingBudget ?? 1024}
          onChange={(e) => patch({ thinkingBudget: parseInt(e.target.value) || 0 })}
          placeholder="自定义思考 token 预算，0=关闭" />
      )}
      {modelLine && <div className="api-thinking-model-line" role="status">{modelLine}</div>}
      <div className="api-thinking-note">{WHERE_NOTE}</div>
      <div className="api-thinking-note">
        {HOW_NOTE}
        {providerId === "vertex" && " Vertex 的「关闭」会使用模型支持的最低思考档位，仍可能消耗输出 token。"}
      </div>
    </section>
  );
}
