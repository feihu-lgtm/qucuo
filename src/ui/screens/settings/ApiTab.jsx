import React from "react";
import { listModels, migrateProvider, probeConnection, noticeFor } from "./apiKit.js";
import { clearMemories } from "../../../infra/memoryStore.js";
import { ApiSettingsGroup } from "../ApiProviderSettings.jsx";
import ApiConfigBoard from "./ApiConfigBoard.jsx";
import ApiLengthFields from "./ApiLengthFields.jsx";
import ApiGenerationFields from "./ApiGenerationFields.jsx";
import ApiProfilesFields from "./ApiProfilesFields.jsx";
import FailureNotice from "./FailureNotice.jsx";
import { Button, Panel } from "../../primitives/index.js";

// API 配置 tab。状态由 SettingsPanel 壳持有（切 tab 卸载后回来不丢），本组件只做渲染与事件处理。
// 主体（章法 → 主模型卡 → 小模型卡）与开局「接通说书人」共用 ApiConfigBoard；
// 这里另加：主模型卡可收成摘要、卡底的连接测试，以及其后「开发中」的进阶折叠组。
export default function ApiTab({
  cfg, setCfg, patch, st,
}) {
  const {
    testStatus, setTestStatus, testMsg, setTestMsg,
    apiGroups, setApiGroups,
    modelList, setModelList, modelStatus, setModelStatus,
    modelPickerTarget, setModelPickerTarget, modelErr, setModelErr,
    memCount, setMemCount,
    cfgProfiles, setCfgProfiles, cfgProfileName, setCfgProfileName,
  } = st;

  const isVertex = migrateProvider(cfg).provider === "vertex";

  const handleClearMemory = async () => {
    if (!window.confirm("确定清空全部长期向量记忆？此操作不可撤销（存档本身不受影响）。")) return;
    try { await clearMemories(); setMemCount(0); } catch (e) { alert("清空失败：" + e.message); }
  };

  const handleTest = async () => {
    setTestStatus("testing"); setTestMsg("");
    const r = await probeConnection(cfg);
    setTestStatus(r.ok ? "ok" : "error");
    setTestMsg(r.ok ? `✓ 连通 · ${r.model} · ${r.ms}ms` : (r.notice || { title: `${r.code} · ${r.cause}`, steps: [r.fix] }));
  };

  const handleDetectModels = async (target = null) => {
    setModelPickerTarget(target);
    setModelStatus("loading"); setModelErr(""); setModelList(null);
    try {
      const models = await listModels(cfg);
      setModelList(models);
    } catch (e) {
      setModelStatus("error"); setModelErr(noticeFor(e, { cfg }));
      return;
    }
    setModelStatus(null);
  };

  const testFooter = (
    <>
      <Panel variant="section" style={{ display: "flex", alignItems: "center", gap: 10 }}>
        <Button variant="settings" onClick={handleTest}>连接测试</Button>
        {testStatus === "testing" && <span style={{ color: "var(--text-dim)" }}>测试中...</span>}
      </Panel>
      {testStatus === "ok" && (
        <div data-testid="api-test-result" role="status" className="api-test-ok">{testMsg}</div>
      )}
      {testStatus === "error" && (
        <div data-testid="api-test-result">
          <FailureNotice lead="没接通：" notice={typeof testMsg === "string" ? { title: testMsg, steps: [] } : testMsg} />
        </div>
      )}
    </>
  );

  return (
    <div className="api-tab">
      <ApiConfigBoard cfg={cfg} patch={patch} collapsible mainFooter={testFooter}
        detect={{ modelStatus, modelPickerTarget, modelErr, modelList, setModelList, onDetect: handleDetectModels }} />

      <div className="api-tab-dev-note" role="note">
        <span className="api-settings-group-badge">开发中</span>
        以下诸项尚在打磨，未必尽合心意，亦不保处处无虞；寻常游玩，保持原样即可。
      </div>

      <ApiSettingsGroup title="篇幅与超时" badge="开发中" expanded={apiGroups.length}
        onToggle={() => setApiGroups(groups => ({ ...groups, length: !groups.length }))}>
        <ApiLengthFields cfg={cfg} patch={patch} />
      </ApiSettingsGroup>

      <ApiSettingsGroup title="生成参数" badge="开发中" expanded={apiGroups.generation}
        onToggle={() => setApiGroups(groups => ({ ...groups, generation: !groups.generation }))}>
        <ApiGenerationFields cfg={cfg} patch={patch} isVertex={isVertex}
          onClearMemory={handleClearMemory} memCount={memCount} />
      </ApiSettingsGroup>

      <ApiSettingsGroup title="配置管理" badge="开发中" expanded={apiGroups.profiles}
        onToggle={() => setApiGroups(groups => ({ ...groups, profiles: !groups.profiles }))}>
        <ApiProfilesFields cfg={cfg} setCfg={setCfg} cfgProfiles={cfgProfiles} setCfgProfiles={setCfgProfiles}
          cfgProfileName={cfgProfileName} setCfgProfileName={setCfgProfileName} />
      </ApiSettingsGroup>
    </div>
  );
}
