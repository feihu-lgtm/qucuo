import { useState } from "react";
import { providerGroups, resolveOpenAIEndpoint } from "./settings/apiKit.js";
import { switchMainProvider } from "../../content/apiMemory.js";
import { DEFAULT_VERTEX_MODEL } from "../../content/apiModel.js";
import { FieldLabel } from "../primitives/index.js";
import { Button } from "../primitives/index.js";
import "./settings/planNote.css";

const VERTEX_MODELS = [
  [DEFAULT_VERTEX_MODEL],
  ["google/gemini-3.7-flash"],
  ["google/gemini-3.6-flash"],
  ["google/gemini-3.5-flash"],
  ["google/gemini-3-flash-preview"],
  ["google/gemini-3.1-pro-preview"],
  ["google/gemini-3.5-flash-lite"],
  ["google/gemini-3.1-flash-lite"],
  ["google/gemini-2.5-flash"],
  ["google/gemini-2.5-pro"],
  ["google/gemini-4-argon", "需开通 Gemini 4 额度"],
  ["google/gemini-4-hydrogen", "需开通 Gemini 4 额度"],
  ["google/gemini-4-carbon", "需开通 Gemini 4 额度"],
];

// 设置里的折叠组：标题按钮 + 展开时浮现的正文。badge 是标题右侧的角签（如「开发中」）。
export function ApiSettingsGroup({ title, expanded, onToggle, children, badge = null }) {
  return (
    <section className="api-settings-group" data-open={expanded ? "" : undefined}>
      <Button variant="chrome" active={expanded} type="button" aria-expanded={expanded} onClick={onToggle} style={{ width: "100%", justifyContent: "flex-start", marginTop: 8 }}>
        <span className="api-settings-group-caret" aria-hidden="true">▸</span> {title}
        {badge && <span className="api-settings-group-badge">{badge}</span>}
      </Button>
      {expanded && <div className="api-settings-group-body" style={{ paddingTop: 6 }}>{children}</div>}
    </section>
  );
}

export default function ApiProviderSettings({
  cfg, patch, providers, migrateProvider, providerApiType,
  importCredential, hasCredential,
}) {
  const [status, setStatus] = useState("");
  const [endpointExpanded, setEndpointExpanded] = useState(false);
  const provider = providers[migrateProvider(cfg).provider] || providers.custom;
  const vertex = provider.protocol === "vertex";
  const vertexModel = cfg.vertexModel ?? DEFAULT_VERTEX_MODEL;
  const preset = VERTEX_MODELS.some(([id]) => id === vertexModel) ? vertexModel : "";

  // 换服务商：当前这家的 Key、地址、模型整份存起来，取出目标那家自己的一份；从没配过的那家
  // Key 留空、地址取默认、模型不在它清单里就取清单第一项（设置页与开局同一行为）。
  function selectProvider(providerId) {
    const selected = providers[providerId];
    patch(switchMainProvider(migrateProvider(cfg), providerId, {
      endpoint: selected.endpoint, models: selected.models || [], apiType: providerApiType(providerId),
    }));
  }

  async function importFile(event) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    try {
      const project = await importCredential(await file.text());
      patch({ vertexProject: project || cfg.vertexProject || "" });
      setStatus("");
    } catch (error) {
      setStatus(error.message);
    }
  }

  return (
    <>
      <label className="ui-field-label ui-field-label--block" htmlFor="api-provider">服务商</label>
      <select id="api-provider" className="ui-input" value={provider.id} onChange={e => selectProvider(e.target.value)}>
        {providerGroups(providers).map(group => (
          <optgroup key={group.id} label={group.label}>
            {group.items.map(item => <option key={item.id} value={item.id}>{item.label}</option>)}
          </optgroup>
        ))}
      </select>
      {provider.plan && (
        <div className="api-plan-note" data-testid="api-plan-note">
          <div>密钥：{provider.planKeyHint}</div>
          {provider.planTerms && <div>须知：{provider.planTerms}</div>}
        </div>
      )}
      {vertex ? (
        <>
          <label htmlFor="vertex-adc" className="ui-field-label ui-field-label--block">导入 ADC JSON</label>
          <input id="vertex-adc" type="file" accept=".json,application/json" onChange={importFile} className="ui-input" />
          {(status || hasCredential) && <div role="status">{status || "已导入 ADC 凭证"}</div>}
          <label htmlFor="vertex-project" className="ui-field-label ui-field-label--block">项目 ID</label>
          <input id="vertex-project" className="ui-input" value={cfg.vertexProject || ""} onChange={e => patch({ vertexProject: e.target.value })} />
          <label htmlFor="vertex-location" className="ui-field-label ui-field-label--block">位置</label>
          <input id="vertex-location" className="ui-input" value={cfg.vertexLocation ?? "global"} onChange={e => patch({ vertexLocation: e.target.value })} placeholder="global" />
          <div style={{ fontSize: "var(--fs-xs)", color: "var(--text-dim)", marginTop: 4 }}>
            每个浏览器只保存一份 ADC，导入新文件会替换旧的
            <br />
            凭证不会随配置、存档或报告导出。仅在信任的设备上使用。
          </div>
          <label htmlFor="vertex-model-preset" className="ui-field-label ui-field-label--block">Vertex 预设模型</label>
          <select id="vertex-model-preset" className="ui-input" value={preset} onChange={e => patch({ vertexModel: e.target.value })}>
            {!preset && <option value="" disabled hidden>自定义模型</option>}
            {VERTEX_MODELS.map(([id, note]) => <option key={id} value={id}>{note ? `${id}（${note}）` : id}</option>)}
          </select>
          <label htmlFor="api-model" className="ui-field-label ui-field-label--block">模型名称</label>
          <input id="api-model" className="ui-input" value={vertexModel} onChange={e => patch({ vertexModel: e.target.value })} placeholder={DEFAULT_VERTEX_MODEL} />
        </>
      ) : (
        <>
          {provider.id === "custom" && (
            <>
              <label className="ui-field-label ui-field-label--block" htmlFor="api-endpoint">API 地址（Endpoint）</label>
              <input id="api-endpoint" className="ui-input" value={cfg.endpoint || ""} onChange={e => patch({ endpoint: e.target.value })} placeholder="留空使用默认地址" />
            </>
          )}
          <Button variant="chrome" active={endpointExpanded}
            type="button"
            aria-expanded={endpointExpanded}
            onClick={() => setEndpointExpanded(value => !value)} style={{ width: "100%", justifyContent: "flex-start", marginTop: 6 }}
          >{endpointExpanded ? "▾" : "▸"} 接口地址</Button>
          {endpointExpanded && (
            <div>
              {provider.id !== "custom" && (
                <>
                  <label className="ui-field-label ui-field-label--block" htmlFor="api-endpoint">API 地址（Endpoint）</label>
                  <input id="api-endpoint" className="ui-input" value={cfg.endpoint || ""} onChange={e => patch({ endpoint: e.target.value })} placeholder="留空使用默认地址" />
                </>
              )}
              {provider.altEndpoints.length > 0 && (
                <div style={{ display: "flex", gap: 5, flexWrap: "wrap", marginTop: 5 }}>
                  {provider.altEndpoints.map(alt => (
                    <Button variant="chrome" active={cfg.endpoint === alt.url}
                      key={alt.url}
                      type="button"
                      onClick={() => patch({ endpoint: alt.url })}
                      aria-pressed={cfg.endpoint === alt.url} style={{ padding: "3px 8px", fontSize: "var(--fs-xs)" }}
                    >{alt.label}</Button>
                  ))}
                </div>
              )}
              {provider.id === "custom" && (
            <>
              <label style={{ display: "flex", alignItems: "center", gap: 6, marginTop: 5, cursor: "pointer" }}>
                <input type="checkbox" checked={!!cfg.openaiAutoComplete} onChange={e => patch({ openaiAutoComplete: e.target.checked })} style={{ cursor: "pointer" }} />
                <span style={{ fontSize: "var(--fs-xs)", color: "var(--text-dim)" }}>
                  自动补全地址（补上 /v1/chat/completions）
                </span>
              </label>
              <div style={{ fontSize: "var(--fs-xs)", color: "var(--text-dim)", marginTop: 3 }}>
                {cfg.openaiAutoComplete
                  ? "已开启：地址缺路径时自动补 /v1/chat/completions。填的是完整/非标准路径的家请关掉，否则可能补出 404。"
                : "默认：只填了域名，或填到 /v1 为止时，自动补成 /v1/chat/completions；填了完整地址或其他路径则原样发送。若你的家给的是别的 base 路径，可勾上让它一律补全。"}
              </div>
              {(cfg.endpoint || "").trim() && (
                <div data-testid="api-endpoint-preview" style={{ fontSize: "var(--fs-xs)", color: "var(--text-dim)", marginTop: 3, wordBreak: "break-all" }}>
                  实际请求地址：{resolveOpenAIEndpoint(cfg, provider)}
                </div>
              )}
            </>
              )}
            </div>
          )}
          <FieldLabel>API Key</FieldLabel>
          <input id="api-key" className="ui-input" type="password" value={cfg.apiKey || ""} onChange={e => patch({ apiKey: e.target.value })} placeholder={provider.plan ? provider.planKeyHint : "sk-..."} />
        </>
      )}
    </>
  );
}
