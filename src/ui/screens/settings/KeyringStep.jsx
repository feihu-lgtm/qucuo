import React, { useState } from "react";
import {
  getApiModel, hasApiCredentials, importVertexCredential, listModels, migrateProvider, providerApiType, PROVIDERS, testConnection,
} from "./apiKit.js";
import { applySmallChannel, smallChannelOf, smallChannelReady } from "../../../content/smallChannel.js";
import { applyMainPatch } from "../../../content/apiMemory.js";
import { extraKeys, newKeyId, upsertKey } from "../../../content/keyring.js";
import ApiProviderSettings from "../ApiProviderSettings.jsx";
import DualCallFields from "./DualCallFields.jsx";
import ModelPicker from "./ModelPicker.jsx";
import MainThinkingFields from "./MainThinkingFields.jsx";
import ExtraKeyCard from "./ExtraKeyCard.jsx";
import { Button, FieldLabel } from "../../primitives/index.js";

// 第二步 · 钥匙匣：主钥匙（原主模型配置）、小钥匙（原小模型渠道）、自己添的钥匙。
// 主钥匙卡沿用原来的服务商、型号检测、思考档与卡底插槽（开局「取用已存的配置」、设置页连接测试）。
export default function KeyringStep({ cfg, patch, detect, collapsible, mainLead, mainFooter, newKeyOpen, setNewKeyOpen }) {
  const { modelStatus, modelPickerTarget, modelErr, modelList, setModelList, onDetect } = detect;
  const providerId = migrateProvider(cfg).provider;
  const isVertex = providerId === "vertex";
  const mainReady = hasApiCredentials(cfg);
  const [mainOpenState, setMainOpen] = useState(() => !collapsible || !mainReady);
  const mainOpen = !collapsible || mainOpenState;
  const smallReady = smallChannelReady(cfg);
  const [smallOpen, setSmallOpen] = useState(() => !smallReady && !!cfg.extractionEnabled);
  const small = smallChannelOf(cfg);
  const detecting = modelStatus === "loading";
  const patchMain = (fields) => patch(applyMainPatch(cfg, fields));
  const addKey = () => {
    const id = newKeyId(cfg);
    patch({ keyring: upsertKey(cfg, { id, name: "", provider: "custom", apiType: providerApiType("custom"), endpoint: "", apiKey: "", model: "", models: [] }) });
    setNewKeyOpen(id);
  };

  return (
    <div className="keyring">
      <section className="api-card" data-role="main" data-open={mainOpen ? "" : undefined}>
        <header className="api-card-head">
          <span className="call-mode-seal" aria-hidden="true">主</span>
          <div className="api-card-titles">
            <div className="api-card-title">主钥匙 · 说书人</div>
            <div className="api-card-sub">写正文的大模型；调用分派里没改过的正文都走它</div>
          </div>
          <span className="api-card-state" data-ok={mainReady ? "" : undefined}>{mainReady ? `已配好 · ${getApiModel(cfg) || "未填型号"}` : "尚未配置"}</span>
          {collapsible && (
            <button type="button" className="api-card-toggle" aria-expanded={mainOpen} aria-label={mainOpen ? "收起主钥匙" : "展开主钥匙"}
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
                  onPick={(m) => { patchMain({ model: m, knownModels: modelList || [] }); setModelList(null); }} />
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

      <section className="api-card" data-role="small" data-open={smallOpen ? "" : undefined}>
        <header className="api-card-head">
          <span className="call-mode-seal" aria-hidden="true">小</span>
          <div className="api-card-titles">
            <div className="api-card-title">小钥匙 · 判官</div>
            <div className="api-card-sub">判断与后台默认走它：听意、记账、端详、地图预跑、日总结</div>
          </div>
          <span className="api-card-state" data-ok={smallReady ? "" : undefined}>{smallReady ? `已配好 · ${small.model}` : "未另配 · 由主钥匙兼任"}</span>
          <button type="button" className="api-card-toggle" aria-expanded={smallOpen} aria-label={smallOpen ? "收起小钥匙" : "展开小钥匙"}
            onClick={() => setSmallOpen((v) => !v)}>{smallOpen ? "收起" : "修改"}</button>
        </header>
        <div className="call-mode-reveal" data-open={smallOpen ? "" : undefined} aria-hidden={!smallOpen}>
          <div className="call-mode-reveal-inner api-card-body" inert={!smallOpen}>
            <DualCallFields cfg={cfg} patch={patch}
              onDetectModels={onDetect}
              modelStatus={modelStatus} modelPickerTarget={modelPickerTarget} modelErr={modelErr}
              modelList={modelList} setModelList={setModelList}
              onTestSmallChannel={(c) => testConnection(applySmallChannel(c, c))}
              onDetectSmallChannel={(c) => listModels(applySmallChannel(c, { ...c, smallChannel: { ...c.smallChannel, model: c.smallChannel?.model || "-" } }))} />
          </div>
        </div>
      </section>

      <div className="keyring-extra">
        <div className="keyring-extra-head">
          <span className="keyring-extra-title">自添钥匙</span>
          <span className="keyring-extra-sub">再备几个接口，下一步每类调用都能挑；也可以当兜底</span>
        </div>
        {extraKeys(cfg).map((k) => <ExtraKeyCard key={k.id} cfg={cfg} patch={patch} keyItem={k} defaultOpen={newKeyOpen === k.id} />)}
        <button type="button" className="keyring-add" onClick={addKey}>＋ 添一把钥匙</button>
      </div>

      <p className="api-pg-line">密钥只存在这台设备的浏览器里。PG 渠道按次计额度、免费号每个型号一天几十次，曲措平均每回合要调用八次上下，不建议拿它当唯一的钥匙。</p>
    </div>
  );
}
