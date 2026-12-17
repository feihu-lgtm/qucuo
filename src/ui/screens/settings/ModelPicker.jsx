import React from "react";
import { API_TYPES } from "../../entry/apiKit.js";
import FailureNotice from "./FailureNotice.jsx";

// 模型检测结果的展示块：失败说明卡 + 可点选列表（原 api tab 里重复 3 份的同一结构）。
// target 命中 modelPickerTarget 时才显示；shortHeader 用于意图行里的紧凑文案。
export default function ModelPicker({ target, modelPickerTarget, modelStatus, modelErr, modelList, apiType, current, onPick, onClose, indent = 0, shortHeader = false }) {
  if (modelPickerTarget !== target) return null;
  return (
    <>
      {modelStatus === "error" && (
        <div className="model-pick-wrap" data-indent={indent ? "" : undefined}>
          {/* modelErr 是 apiKit.noticeFor 生成的说明；旧调用方传字符串时退成只有标题的说明 */}
          <FailureNotice lead="检测失败：" compact={!!indent}
            notice={typeof modelErr === "string" ? { title: modelErr || "没拿到模型列表", steps: [] } : modelErr} />
        </div>
      )}
      {modelList && modelList.length > 0 && (
        <div className="model-pick" data-indent={indent ? "" : undefined}>
          <div className="model-pick-head">
            <span>{apiType === API_TYPES.ANTHROPIC
              ? (shortHeader ? "静态清单" : "Anthropic 官方无公开模型列表接口，以下是已知模型的静态清单")
              : (shortHeader ? `共 ${modelList.length} 个，点击选用` : `共 ${modelList.length} 个模型，点击选用`)}</span>
            {/* 之前这个列表没有任何关闭方式：选了模型也不会自动收起，
                也没有×按钮，列表会一直挂着退不掉。补齐两条退出路径。 */}
            <button type="button" className="model-pick-close" onClick={onClose}>✕ 收起</button>
          </div>
          {modelList.map(m => (
            <div
              key={m}
              onClick={() => onPick(m)} className="model-picker-1" data-on={Boolean(m === current)}
            >{m}{m === current && " ◂"}</div>
          ))}
        </div>
      )}
    </>
  );
}
