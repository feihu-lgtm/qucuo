import React, { useState } from "react";
import {
  deleteConfigProfile, exportConfigProfiles, importConfigProfiles, listConfigProfiles, loadConfigProfile, migrateProvider, saveConfigProfile,
} from "../../entry/apiKit.js";
import { CALL_TYPES, callRouteOf } from "../../../content/callTypes.js";
import { keyringOf } from "../../../content/keyring.js";
import { downloadText, pickTextFile, ts } from "../../entry/fileIo.js";

// 第四步 · 存为方案：一个方案存整套——章法、全部钥匙、十九类调用各自的钥匙、型号与兜底。换方案就整套换。
export default function PlanStep({ cfg, patch }) {
  const [profiles, setProfiles] = useState(listConfigProfiles);
  const [name, setName] = useState("");
  const [note, setNote] = useState("");
  const keys = keyringOf(cfg).filter((k) => k.ready);
  const changed = CALL_TYPES.filter((t) => callRouteOf(t.id, cfg).changed).length;
  const fallbacks = CALL_TYPES.filter((t) => callRouteOf(t.id, cfg).fallback).length;
  const refresh = () => setProfiles(listConfigProfiles());
  const save = () => {
    const saved = saveConfigProfile(name || `方案-${ts()}`, cfg);
    refresh(); setName(""); setNote(`已存为「${saved}」`);
  };
  const load = (n) => {
    const picked = loadConfigProfile(n);
    if (!picked) return;
    patch(migrateProvider(picked));
    setNote(`已换成「${n}」`);
  };
  const remove = (n) => { deleteConfigProfile(n); refresh(); setNote(`已删去「${n}」`); };
  const exportAll = () => downloadText(`曲措乡-方案-${ts()}.json`, exportConfigProfiles(cfg));
  const importAll = () => pickTextFile((text) => {
    try { const n = importConfigProfiles(text); refresh(); setNote(`导入了 ${n} 套方案`); }
    catch (e) { setNote(`导入失败：${e.message}`); }
  });

  return (
    <div className="plan-step">
      <div className="plan-card">
        <label className="key-field"><span>方案名</span>
          <input className="ui-input plan-name" value={name} placeholder="如：PG 双号分流、全用 DeepSeek" onChange={(e) => setName(e.target.value)} />
        </label>
        <dl className="plan-summary">
          <dt>章法</dt><dd>{cfg.extractionEnabled ? "双调用" : "单调用"}</dd>
          <dt>钥匙</dt><dd>{keys.length ? keys.map((k) => k.name).join("、") : "还没有配好的钥匙"}</dd>
          <dt>分派</dt><dd>{CALL_TYPES.length} 类 · 改过 {changed} 类 · 设了兜底 {fallbacks} 类</dd>
          <dt>密钥</dt><dd>存在这台设备；导出的文件里带着密钥，别发给别人</dd>
        </dl>
        <div className="plan-actions">
          <button type="button" className="api-btn api-btn-primary" onClick={save}>存为方案</button>
          <button type="button" className="api-btn" onClick={exportAll}>导出全部</button>
          <button type="button" className="api-btn" onClick={importAll}>导入</button>
        </div>
        {note && <p className="plan-note" role="status">{note}</p>}
      </div>
      <div className="plan-list">
        <span className="plan-list-title">已存的方案</span>
        {profiles.length === 0 && <span className="plan-empty">还没有存过方案</span>}
        <ul>
          {profiles.map((p) => (
            <li key={p.name}>
              <span className="plan-list-name">{p.name}</span>
              <button type="button" className="api-btn" onClick={() => load(p.name)}>换成这套</button>
              <button type="button" className="api-btn api-btn-quiet" aria-label={`删去方案${p.name}`} onClick={() => remove(p.name)}>删去</button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
