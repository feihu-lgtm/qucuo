import React, { useState } from "react";
import { hasApiCredentials } from "../../entry/apiKit.js";
import { CALL_TYPES, callRouteOf } from "../../../content/callTypes.js";
import { keyringOf } from "../../../content/keyring.js";
import CallModeChooser from "./CallModeChooser.jsx";
import KeyringStep from "./KeyringStep.jsx";
import CallRoutingBoard from "./CallRoutingBoard.jsx";
import PlanStep from "./PlanStep.jsx";
import ApiFlowGuide from "./ApiFlowGuide.jsx";
import "./callMode.css";
import "./apiSteps.css";

// API 配置的主体，设置页「说书人与判官」与开局「接通说书人」共用同一份。
// 顶部四步按顺序推进，每步一屏：一 章法 → 二 钥匙匣 → 三 调用分派 → 四 方案。右上问号打开图解。
//   collapsible：主钥匙卡能否收成摘要（设置页可，开局恒展开）
//   mainLead / mainFooter：主钥匙卡正文首尾的插槽（开局放「取用已存的配置」，设置页放连接测试）
//   detect：模型检测的状态与触发，由调用方持有（设置页的状态放在面板壳里，切 tab 不丢）
//   firstRun：开局用——从第一步开始，并把图解直接铺在章法上面
export const API_STEPS = Object.freeze([
  { id: 1, num: "一", label: "章法" },
  { id: 2, num: "二", label: "钥匙匣" },
  { id: 3, num: "三", label: "调用分派" },
  { id: 4, num: "四", label: "方案" },
]);

export default function ApiConfigBoard({ cfg, patch, detect, collapsible = false, mainLead = null, mainFooter = null, firstRun = false, initialStep }) {
  const mainReady = hasApiCredentials(cfg);
  const [step, setStep] = useState(() => initialStep || (firstRun && mainReady ? 1 : 2));
  const [dir, setDir] = useState("fwd");
  const [guideOpen, setGuideOpen] = useState(false);
  const [newKeyOpen, setNewKeyOpen] = useState(null);
  const go = (n) => { setDir(n >= step ? "fwd" : "back"); setStep(n); };
  const readyKeys = keyringOf(cfg).filter((k) => k.ready).length;
  const changed = CALL_TYPES.filter((t) => callRouteOf(t.id, cfg).changed).length;
  const status = {
    1: cfg.extractionEnabled ? "双调用" : "单调用",
    2: mainReady ? `${readyKeys} 把已配好` : "主钥匙未配",
    3: changed ? `改过 ${changed} 类` : "出厂分派",
    4: "存整套",
  };

  return (
    <div className="api-board api-steps" data-step={step}>
      <nav className="api-stepper" aria-label="设置步骤">
        <ol className="api-stepper-list">
          {API_STEPS.map((s) => (
            <li key={s.id}>
              <button type="button" className="api-stepper-item" aria-current={s.id === step ? "step" : undefined}
                data-done={s.id < step ? "" : undefined} onClick={() => go(s.id)}>
                <span className="api-stepper-num" aria-hidden="true">{s.id < step ? "✓" : s.num}</span>
                <span className="api-stepper-text">
                  <span className="api-stepper-label">{s.label}</span>
                  <span className="api-stepper-status">{status[s.id]}</span>
                </span>
              </button>
            </li>
          ))}
        </ol>
        <button type="button" className="api-guide-btn" aria-label="看图解：一回合里模型被叫几次" onClick={() => setGuideOpen(true)}>
          <span aria-hidden="true">?</span><span className="api-guide-btn-text">图解</span>
        </button>
        <div className="api-stepper-track" aria-hidden="true"><i /></div>
      </nav>

      <div className="api-step-pane" key={step} data-dir={dir}>
        {step === 1 && (
          <section className="api-step" aria-label="一 章法">
            {firstRun && <ApiFlowGuide />}
            <CallModeChooser cfg={cfg} patch={patch} />
            {!firstRun && <button type="button" className="api-inline-link" onClick={() => setGuideOpen(true)}>两种章法每回合各叫几次模型？看图解 →</button>}
          </section>
        )}
        {step === 2 && (
          <section className="api-step" aria-label="二 钥匙匣">
            <KeyringStep cfg={cfg} patch={patch} detect={detect} collapsible={collapsible} mainLead={mainLead} mainFooter={mainFooter}
              newKeyOpen={newKeyOpen} setNewKeyOpen={setNewKeyOpen} />
          </section>
        )}
        {step === 3 && (
          <section className="api-step" aria-label="三 调用分派">
            <CallRoutingBoard cfg={cfg} patch={patch} />
          </section>
        )}
        {step === 4 && (
          <section className="api-step" aria-label="四 方案">
            <PlanStep cfg={cfg} patch={patch} />
          </section>
        )}
      </div>

      <div className="api-step-nav">
        {step > 1 && <button type="button" className="api-btn" onClick={() => go(step - 1)}>← {API_STEPS[step - 2].label}</button>}
        <span className="api-step-nav-gap" />
        {step < 4 && <button type="button" className="api-btn api-btn-primary" onClick={() => go(step + 1)}>下一步　{API_STEPS[step].label} →</button>}
      </div>

      {guideOpen && <ApiFlowGuide modal onClose={() => setGuideOpen(false)} initialMode={cfg.extractionEnabled ? "dual" : "single"} />}
    </div>
  );
}
