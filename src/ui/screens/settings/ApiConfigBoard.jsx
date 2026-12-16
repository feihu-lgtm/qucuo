import React, { useState } from "react";
import {
  getApiModel, hasApiCredentials, importVertexCredential, listModels, migrateProvider,
  providerApiType, PROVIDERS, testConnection,
} from "./apiKit.js";
import { applySmallChannel, smallChannelOf, smallChannelReady } from "../../../content/smallChannel.js";
import { applyMainPatch } from "../../../content/apiMemory.js";
import ApiProviderSettings from "../ApiProviderSettings.jsx";
import CallModeChooser from "./CallModeChooser.jsx";
import CallRoutingBoard from "./CallRoutingBoard.jsx";
import DualCallFields from "./DualCallFields.jsx";
import ModelPicker from "./ModelPicker.jsx";
import MainThinkingFields from "./MainThinkingFields.jsx";
import { Button, FieldLabel } from "../../primitives/index.js";
import "./callMode.css";

// API 配置的主体，设置页「API 配置」与开局「接通说书人」共用同一份：
// 章法（单调用 / 双调用）→ 说书人 · 主模型卡 →（选双调用时）金线接上判官 · 小模型卡。
//   collapsible：主模型卡能否收成摘要（设置页可，开局恒展开）
//   mainLead / mainFooter：主模型卡正文首尾的插槽（开局放「取用已存的配置」，设置页放连接测试）
//   detect：模型检测的状态与触发，由调用方持有（设置页的状态放在面板壳里，切 tab 不丢）
export default function ApiConfigBoard({ cfg, patch, detect, collapsible = false, mainLead = null, mainFooter = null }) {
  const { modelStatus, modelPickerTarget, modelErr, modelList, setModelList, onDetect } = detect;
  const providerId = migrateProvider(cfg).provider;
  const isVertex = providerId === "vertex";
  const mainReady = hasApiCredentials(cfg);
  const [mainOpenState, setMainOpen] = useState(() => !collapsible || !mainReady);
  const mainOpen = !collapsible || mainOpenState;
  const dual = !!cfg.extractionEnabled;
  const smallReady = smallChannelReady(cfg);
  const small = smallChannelOf(cfg);
  const detecting = modelStatus === "loading";
  // 主模型字段统一经 applyMainPatch 写：换服务商 / 模型时取回该模型自己记过的思考档。
  const patchMain = (fields) => patch(applyMainPatch(cfg, fields));

  return (
    <div className="api-board">
      <div className="api-pg-note" role="note">
        <div className="api-pg-note-title">不建议用 PG 渠道玩曲措</div>
        <p>
          PG（AI Studio 网页执行端）按次计额度，免费账号每个模型一天只有几十次。曲措每写一回合正文，背后还有记账、端详、地图描写等调用，
          12 月中旬实测平均每回合要调用八次上下，玩不了多久额度就会用完。
        </p>
        <p>
          若一定要用，请选双调用并给小模型另配一条渠道分流；主界面右下角的调用球会显示今天已经用了多少次。
        </p>
      </div>
      <CallModeChooser cfg={cfg} patch={patch} />

      <section className="api-card" data-role="main" data-open={mainOpen ? "" : undefined}>
        <header className="api-card-head">
          <span className="call-mode-seal" aria-hidden="true">执笔</span>
          <div className="api-card-titles">
            <div className="api-card-title">说书人 · 主模型</div>
            <div className="api-card-sub">{dual ? "写正文的大模型；双调用时只管写，判断交给下面的小模型" : "写正文的大模型；单调用时叙事与判定都由它来"}</div>
          </div>
          <span className="api-card-state" data-ok={mainReady ? "" : undefined}>{mainReady ? `已配好 · ${getApiModel(cfg) || "未填模型"}` : "尚未配置"}</span>
          {collapsible && (
            <button type="button" className="api-card-toggle" aria-expanded={mainOpen} aria-label={mainOpen ? "收起主模型设置" : "展开主模型设置"}
              onClick={() => setMainOpen((v) => !v)}>{mainOpen ? "收起" : "修改"}</button>
          )}
        </header>
        <div className="call-mode-reveal" data-open={mainOpen ? "" : undefined} aria-hidden={!mainOpen}>
          <div className="call-mode-reveal-inner api-card-body" inert={!mainOpen}>
            {mainLead}
            <ApiProviderSettings cfg={cfg} patch={patchMain} providers={PROVIDERS}
              migrateProvider={migrateProvider} providerApiType={providerApiType}
              importCredential={importVertexCredential} hasCredential={isVertex && mainReady} />
            {!isVertex && (
              <>
                <FieldLabel as="label" htmlFor="api-model" style={{ display: "block" }}>模型名称</FieldLabel>
                <div className="api-model-row">
                  <input id="api-model" list="provider-model-suggestions" className="ui-input" value={cfg.model || ""}
                    onChange={(e) => patchMain({ model: e.target.value })} placeholder="输入服务商要求的模型名称" />
                  <datalist id="provider-model-suggestions">
                    {(PROVIDERS[providerId]?.models || []).map((model) => <option key={model} value={model} />)}
                  </datalist>
                  <Button variant="settings" style={{ whiteSpace: "nowrap", opacity: detecting ? 0.5 : 1 }}
                    onClick={detecting ? undefined : () => onDetect(null)}>
                    {detecting && modelPickerTarget === null ? "检测中…" : "自动检测"}
                  </Button>
                </div>
                <ModelPicker target={null} modelPickerTarget={modelPickerTarget} modelStatus={modelStatus} modelErr={modelErr}
                  modelList={modelList} apiType={cfg.apiType} current={cfg.model} onClose={() => setModelList(null)}
                  onPick={(m) => { patchMain({ model: m }); setModelList(null); }} />
                {modelPickerTarget === null && modelList && modelList.length === 0 && (
                  <div className="api-model-empty">接口未返回任何模型，请手动填写模型名称</div>
                )}
              </>
            )}
            <MainThinkingFields cfg={cfg} patch={patchMain} />
            {mainFooter}
          </div>
        </div>
      </section>

      <div className="call-mode-reveal api-card-link" data-open={dual ? "" : undefined} aria-hidden={!dual}>
        <div className="call-mode-reveal-inner" inert={!dual}>
          <section className="api-card" data-role="small">
            <header className="api-card-head">
              <span className="call-mode-seal" aria-hidden="true">判官</span>
              <div className="api-card-titles">
                <div className="api-card-title">小模型 · 双调用专用</div>
                <div className="api-card-sub">只做判断题：听懂你想做什么、判成败、记人情旧账，不写正文</div>
              </div>
              <span className="api-card-state" data-ok={smallReady ? "" : undefined}>{smallReady ? `已配好 · ${small.model}` : "未另配 · 由主模型兼任"}</span>
            </header>
            <div className="api-card-body">
              <DualCallFields cfg={cfg} patch={patch}
                onDetectModels={onDetect}
                modelStatus={modelStatus} modelPickerTarget={modelPickerTarget} modelErr={modelErr}
                modelList={modelList} setModelList={setModelList}
                onTestSmallChannel={(c) => testConnection(applySmallChannel(c, c))}
                onDetectSmallChannel={(c) => listModels(applySmallChannel(c, { ...c, smallChannel: { ...c.smallChannel, model: c.smallChannel?.model || "-" } }))} />
            </div>
          </section>
        </div>
      </div>
      <CallRoutingBoard cfg={cfg} patch={patch} />
    </div>
  );
}
