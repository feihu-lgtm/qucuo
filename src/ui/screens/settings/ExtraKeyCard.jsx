import React, { useState } from "react";
import { listModels, noticeFor, probeConnection, providerApiType, providerGroups, PROVIDERS } from "../../entry/apiKit.js";
import { keyCfg, removeKey, upsertKey } from "../../../content/keyring.js";
import "./planNote.css";

// 钥匙匣里自己添的一把钥匙：收起时一行摘要，展开填名号、服务商、地址、密钥、默认型号，可检测型号、测连通。
// Vertex 要凭证文件，只能当主钥匙用，这里不列。
const KEY_PROVIDER_GROUPS = () => providerGroups(PROVIDERS, (p) => p.id !== "vertex");

const CUSTOM = "__custom__";

export default function ExtraKeyCard({ cfg, patch, keyItem, defaultOpen = false }) {
  const [open, setOpen] = useState(defaultOpen);
  const [status, setStatus] = useState(null); // { state: "busy" | "ok" | "fail", text }
  const [typing, setTyping] = useState(() => Boolean(keyItem.model) && !(keyItem.models || []).includes(keyItem.model)
    && !((PROVIDERS[keyItem.provider] || PROVIDERS.custom).models || []).includes(keyItem.model));
  const provider = PROVIDERS[keyItem.provider] || PROVIDERS.custom;
  const update = (fields) => {
    const next = { ...keyItem, ...fields };
    if (fields.provider) next.apiType = providerApiType(fields.provider);
    patch({ keyring: upsertKey(cfg, next) });
    setStatus(null);
  };
  const remove = () => patch({ keyring: removeKey(cfg, keyItem.id) });
  const asCfg = () => keyCfg({ ...cfg, keyring: upsertKey(cfg, keyItem) }, keyItem.id, cfg);
  const detect = async () => {
    setStatus({ state: "busy", text: "检测中…" });
    try {
      const models = await listModels(asCfg());
      update({ models, model: keyItem.model || models[0] || "" });
      setStatus({ state: "ok", text: `拉到 ${models.length} 个型号` });
    } catch (e) {
      setStatus({ state: "fail", text: noticeFor(e, { cfg: asCfg() })?.title || e.message });
    }
  };
  const test = async () => {
    setStatus({ state: "busy", text: "测试中…" });
    const r = await probeConnection(asCfg());
    setStatus(r.ok ? { state: "ok", text: `通 · ${r.model} · ${r.ms}ms` } : { state: "fail", text: r.notice?.title || `${r.code} · ${r.cause}` });
  };
  const ready = Boolean(keyItem.apiKey && (keyItem.endpoint || keyItem.provider !== "custom"));
  // 型号库：检测拉回的 + 这家服务商（含编程套餐）预制的；库里没有的可手填
  const library = [...new Set([...(keyItem.models || []), ...(provider.models || [])])];
  return (
    <section className="key-card" data-open={open ? "" : undefined}>
      <button type="button" className="key-card-head" aria-expanded={open} onClick={() => setOpen((v) => !v)}>
        <span className="key-card-name">{keyItem.name || "未命名钥匙"}</span>
        <span className="key-card-meta">{provider.label}{keyItem.model ? ` · ${keyItem.model}` : ""}</span>
        <span className="key-card-state" data-ok={ready ? "" : undefined}>{ready ? "已填" : "未填全"}</span>
      </button>
      <div className="key-reveal" data-open={open ? "" : undefined}>
        <div className="key-reveal-inner" inert={!open}>
          <div className="key-form">
            <label className="key-field"><span>名号</span>
              <input className="ui-input" value={keyItem.name || ""} placeholder="如：GG 小号、智谱" onChange={(e) => update({ name: e.target.value })} />
            </label>
            <label className="key-field"><span>服务商</span>
              <select className="ui-input" value={keyItem.provider || "custom"} onChange={(e) => update({ provider: e.target.value })}>
                {KEY_PROVIDER_GROUPS().map((g) => (
                  <optgroup key={g.id} label={g.label}>
                    {g.items.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
                  </optgroup>
                ))}
              </select>
            </label>
            <label className="key-field key-field-wide"><span>地址</span>
              <input className="ui-input" value={keyItem.endpoint || ""} placeholder={provider.id === "custom" ? "https://… 只填域名也行" : `留空用默认：${provider.endpoint || ""}`}
                onChange={(e) => update({ endpoint: e.target.value })} />
            </label>
            <label className="key-field key-field-wide"><span>密钥</span>
              <input className="ui-input" type="password" autoComplete="off" value={keyItem.apiKey || ""} placeholder={provider.plan ? provider.planKeyHint : "sk-..."} onChange={(e) => update({ apiKey: e.target.value })} />
            </label>
            {provider.plan && provider.planTerms && <div className="key-field key-field-wide api-plan-note">须知：{provider.planTerms}</div>}
            <label className="key-field key-field-wide"><span>默认型号</span>
              <select className="ui-input" value={typing ? CUSTOM : (keyItem.model || "")}
                onChange={(e) => { const v = e.target.value; if (v === CUSTOM) { setTyping(true); return; } setTyping(false); update({ model: v }); }}>
                <option value="">{library.length ? "从库里挑一个型号" : "先点「检测型号」拉出型号库"}</option>
                {library.map((m) => <option key={m} value={m}>{m}</option>)}
                <option value={CUSTOM}>手填型号…</option>
              </select>
              {typing && <input className="ui-input" value={keyItem.model || ""} placeholder="填服务商要求的型号名" onChange={(e) => update({ model: e.target.value })} />}
            </label>
          </div>
          <div className="key-actions">
            <button type="button" className="api-btn" onClick={detect} disabled={!ready || status?.state === "busy"}>检测型号</button>
            <button type="button" className="api-btn" onClick={test} disabled={!ready || !keyItem.model || status?.state === "busy"}>测连通</button>
            <span className="key-status" data-state={status?.state} role="status">{status?.text || ""}</span>
            <button type="button" className="api-btn api-btn-quiet" onClick={remove}>删去这把</button>
          </div>
        </div>
      </div>
    </section>
  );
}
