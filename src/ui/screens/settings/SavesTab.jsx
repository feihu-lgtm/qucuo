import React from "react";
import { listSlots, saveToSlot, loadSlot, deleteSlot, clearAutoSave, autoSave, exportSave, exportFullSave, importSave } from "../../../infra/saves.js";
import { loadStorageConfig, saveStorageConfig, setStorageDriver, getCloudConflicts, getCloudQueue, resolveCloudConflict, wipeCloudAll, flushCloudQueue } from "../../../infra/storageDriver.js";
import { setRngState, setSeed } from "../../../utils/rng.js";
import { clearInspectCache, inspectCacheSize } from "../../../infra/inspectCache.js";
import { downloadText, pickTextFile, ts } from "../../entry/fileIo.js";
import { Button } from "../../primitives/index.js";

// 存档管理 tab。slots/slotLabel 状态由壳持有（切 tab 回来不丢），本组件只做渲染与事件。
// 左栏手上的存档（手动存、导出导入、槽位），右栏后台的事（自动存档、存在哪、查看缓存），重新开始单列在最下。
export default function SavesTab({ cfg, patch, dispatchCommand, currentSnapshot, onLoadSnapshot, slots, setSlots, slotLabel, setSlotLabel }) {
  const refreshSlots = () => setSlots(listSlots());

  const runCommand = (id, fn) => dispatchCommand ? dispatchCommand(id, fn) : fn();
  const runCommandWithAlert = (id, fn) => Promise.resolve(runCommand(id, fn)).then(result => {
    if (result?.status === "rejected" && result.message) alert(result.message);
    return result;
  });

  const handleManualSave = () => runCommand("save", () => {
    if (!currentSnapshot) return;
    saveToSlot(currentSnapshot(), slotLabel.trim() || undefined);
    setSlotLabel("");
    refreshSlots();
  });

  const handleLoadSlot = (id) => runCommandWithAlert("load", () => {
    const snap = loadSlot(id); if (!snap) return;
    onLoadSnapshot(snap); if (!setRngState(snap.rngState)) setSeed(Date.now());
  });

  const handleDeleteSlot = (id) => runCommand("save", () => { deleteSlot(id); refreshSlots(); });

  const exportCurrent = () => {
    if (!currentSnapshot) return;
    const snap = currentSnapshot();
    void exportFullSave(snap, slotLabel.trim() || undefined).then((text) => downloadText(`曲措乡-存档-${ts()}.json`, text));
  };
  const importFromFile = () => pickTextFile((text) => runCommand("save", () => {
    try { importSave(text); refreshSlots(); alert("已导入存档，可在槽位里读取。"); }
    catch (e) { alert("导入失败：" + e.message); }
  }));
  const exportSlot = (s) => {
    const snap = loadSlot(s.id);
    if (snap) void exportFullSave(snap, s.label).then((text) => downloadText(`曲措乡-${s.label}-${ts()}.json`, text));
  };
  const every = cfg.autoSaveEvery ?? 5;

  return (
    <div className="set-page">
      <div className="set-cols">
        <div className="set-col">
          <section className="set-sec">
            <div className="set-sec-head"><h3 className="set-sec-title">手动存档</h3></div>
            <div className="set-row">
              <input className="ui-input set-row-grow" aria-label="存档名称" value={slotLabel} onChange={e => setSlotLabel(e.target.value)} placeholder="存档名称（留空自动生成）" />
              <Button variant="settings" data-tone="primary" onClick={handleManualSave}>保存当前进度</Button>
            </div>
            <div className="set-actions">
              <Button variant="settings" onClick={exportCurrent}>导出当前进度到文件</Button>
              <Button variant="settings" onClick={importFromFile}>从文件导入存档</Button>
            </div>
          </section>

          <section className="set-sec">
            <div className="set-sec-head">
              <h3 className="set-sec-title">存档槽位</h3>
              <span className="set-sec-aside"><b>{slots.length}</b> 个</span>
            </div>
            {slots.length === 0 ? (
              <div className="set-empty">还没有手动存档。上面起个名字、点「保存当前进度」，这里就会多一格。</div>
            ) : (
              <ul className="set-list">
                {slots.map(s => (
                  <li key={s.id} className="set-list-row">
                    <span className="set-list-main">
                      <span className="set-list-name">{s.label}</span>
                      <span className="set-list-meta">{s.presetName} · {new Date(s.savedAt).toLocaleString()}</span>
                    </span>
                    <Button variant="settings" data-size="sm" onClick={() => handleLoadSlot(s.id)}>读取</Button>
                    <Button variant="settings" data-size="sm" onClick={() => exportSlot(s)}>导出</Button>
                    <Button variant="settings" data-size="sm" data-tone="danger" onClick={() => handleDeleteSlot(s.id)}>删除</Button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        <div className="set-col">
          <section className="set-sec">
            <div className="set-sec-head">
              <h3 className="set-sec-title">自动存档</h3>
              <span className="set-sec-aside">{every === 0 ? "每回合都写" : <>每 <b>{every}</b> 回合写一次</>}</span>
            </div>
            <div className="set-row">
              <span className="set-row-label">每</span>
              <input type="number" min="0" max="99" className="ui-input set-num" aria-label="自动存档间隔"
                value={every}
                onChange={e => patch({ autoSaveEvery: Math.max(0, Math.min(99, parseInt(e.target.value) || 0)) })} />
              <span className="set-row-unit">回合写一次（0 = 每回合都写）</span>
            </div>
            <p className="set-note">
              关闭或刷新页面时会自动补写一次，不会丢最近几回合；刷新后自动读取。间隔越大写入越省，回档最多丢对应回合数。
              进游戏时看到"已从上次自动存档恢复进度"，说明这次是接着上次玩的。
            </p>
            <div className="set-actions">
              <Button variant="settings"
                onClick={() => runCommand("save", () => {
                  if (!currentSnapshot) return;
                  const r = autoSave(currentSnapshot());
                  alert(r.ok ? "已立即写入自动存档" : `写入失败：${r.error}`);
                })}
              >立即写入自动存档</Button>
            </div>
          </section>

          <StorageDriverSection />

          <section className="set-sec">
            <div className="set-sec-head">
              <h3 className="set-sec-title">查看缓存</h3>
              <span className="set-sec-aside">当前 <b>{inspectCacheSize()}</b> 条</span>
            </div>
            <p className="set-note">
              "查看武学/物品"的说书人描述会缓存在本地，同一件东西只调用一次模型，之后再看直接读缓存，秒开且不耗 token。
              除非改了描述生成规则想强制刷新，否则不需要清空。
            </p>
            <div className="set-actions">
              <Button variant="settings"
                onClick={() => {
                  if (window.confirm("确定清空「查看武学/物品」的缓存文本？下次查看时会重新调用模型生成。")) {
                    clearInspectCache();
                    alert("已清空查看缓存");
                  }
                }}
              >清空查看缓存</Button>
            </div>
          </section>
        </div>
      </div>

      <section className="set-sec" data-tone="danger">
        <div className="set-sec-head"><h3 className="set-sec-title">重新开始</h3></div>
        <p className="set-note">清空自动存档并刷新页面，从头开始。手动存档槽位不受影响，此操作不可撤销。</p>
        <div className="set-actions">
          <Button variant="settings" data-tone="danger"
            onClick={() => runCommandWithAlert("newGame", () => {
              if (window.confirm("确定要清空自动存档、从头开始吗？此操作不可撤销（手动存档槽位不受影响）。")) {
                clearAutoSave();
                window.location.reload();
              }
            })}
          >清空自动存档，重新开始</Button>
        </div>
      </section>
    </div>
  );
}

// ── 存储驱动三档 ────────────────────────────────────────────
// local 默认离线可玩；cloud 双写+推送（服务端未部署，推送仅入队/退避，客户端逻辑真实生效）；
// file 走手动存档里的导入导出。云冲突绝不自动覆盖，必须玩家显式裁决。
export function StorageDriverSection() {
  const [, force] = React.useReducer((x) => x + 1, 0);
  const cfg = loadStorageConfig();
  const conflicts = getCloudConflicts();
  const queueLen = getCloudQueue().length;
  const patchCfg = (kv) => { saveStorageConfig({ ...loadStorageConfig(), ...kv }); force(); };
  const bound = cfg.cloudUrl && cfg.spaceId && cfg.hubToken;

  return (
    <section className="set-sec" data-testid="storage-driver-section">
      <div className="set-sec-head"><h3 className="set-sec-title">存档存在哪</h3></div>
      <div className="set-seg" data-fill role="group" aria-label="存档存储方式">
        {[["local", "本地（默认）"], ["cloud", "云端备份（单向）"], ["file", "文件备份"]].map(([k, label]) => (
          <button key={k} type="button" className="set-seg-btn" data-testid={`driver-${k}`} aria-pressed={cfg.driver === k}
            onClick={() => { setStorageDriver(k); force(); }}
          >{label}</button>
        ))}
      </div>
      <p className="set-note">
        {cfg.driver === "local" && "存档只存在这台设备的浏览器里，离线可玩，换设备请用文件导出。"}
        {cfg.driver === "cloud" && "本地照存一份，同时排队推送到云服务做备份——这是单向备份，换设备恢复随后续更新落地。断网不丢，恢复后自动补推。云服务器尚未部署，当前推送会在后台退避重试。「放弃本次推送」只是暂停同步该键，若服务端未回报版本号，下次推送仍可能冲突。"}
        {cfg.driver === "file" && "用手动存档里的「导出 / 导入」按钮手动备份整包（含回忆原文段落）。"}
      </p>
      {cfg.driver === "cloud" && (
        <>
          <input className="ui-input" aria-label="云服务地址" defaultValue={cfg.cloudUrl} placeholder="云服务地址（如 https://hub.example.com）"
            onBlur={(e) => { const v = e.target.value.trim(); if (v !== (cfg.cloudUrl || "")) patchCfg({ cloudUrl: v, hubToken: "", boundAt: v ? Date.now() : null }); }} />
          <div className="set-row">
            <input className="ui-input set-row-grow" aria-label="空间编号" defaultValue={cfg.spaceId || ""} placeholder="空间编号 spaceId（存档归属的云端空间）"
              onBlur={(e) => { const v = e.target.value.trim(); if (v !== (cfg.spaceId || "")) patchCfg({ spaceId: v, hubToken: "" }); }} />
            <input className="ui-input set-row-grow" type="password" aria-label="空间凭证" defaultValue={cfg.hubToken || ""} placeholder="memory-hub 空间凭证 token"
              onBlur={(e) => patchCfg({ hubToken: e.target.value.trim() })} />
          </div>
          <p className="set-note">
            三件套（地址、空间、空间凭证）缺一即不推送；快照在这台设备上加密后才上送，密钥只存在这台设备。
          </p>
          <div className="set-row">
            <span className="set-row-grow set-note">
              绑定状态：{bound ? `已绑定（设备 ${cfg.deviceId}）` : "未配齐（地址/空间/空间凭证缺一不可推）"}　待推送队列：{queueLen} 条
            </span>
            {queueLen > 0 && <Button variant="settings" data-size="sm" onClick={() => { void flushCloudQueue().then(force); }}>立即推送</Button>}
          </div>
          {conflicts.length > 0 && (
            <div className="set-col" data-testid="cloud-conflicts">
              <p className="set-note" data-tone="warn">云端与本地存档冲突（{conflicts.length}）——系统不会自动覆盖，请选择：</p>
              <ul className="set-list">
                {conflicts.map((c) => (
                  <li key={c.key} className="set-list-row">
                    <span className="set-list-main"><span className="set-list-name">{c.key}</span></span>
                    <Button variant="settings" data-size="sm" onClick={() => { resolveCloudConflict(c.key, "keep_local"); force(); }}>用本地覆盖云端</Button>
                    <Button variant="settings" data-size="sm" onClick={() => { resolveCloudConflict(c.key, "keep_cloud"); force(); }}>放弃本次推送</Button>
                  </li>
                ))}
              </ul>
            </div>
          )}
          <div className="set-actions">
            <Button variant="settings" data-tone="danger" data-testid="wipe-cloud"
              onClick={() => {
                if (!window.confirm("确定抹除云端全部存档与记忆？此操作不可撤销。")) return;
                if (!window.confirm("再确认一次：云端数据将被彻底删除，本地存档不受影响。继续？")) return;
                void wipeCloudAll().then((r) => { alert(r.ok ? "云端抹除请求已发送" : `抹除失败：${r.reason}`); force(); });
              }}
            >一键彻底抹除云端全部存档与记忆</Button>
          </div>
        </>
      )}
    </section>
  );
}
