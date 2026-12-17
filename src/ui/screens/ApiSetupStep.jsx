// 开局一条线的第一步：接通说书人。没配 API 就点「开始游戏」时，不再落到一张「尚未配置 API 凭证」的告示页，
// 而是直接在创角同款卡片里把服务商、密钥、模型填好，点一下即测即走，接着进名号、形貌、七维、武学。
// 复用：外观用创角卡片与 entry-* 原件；配置主体（四步：章法 → 钥匙匣 → 调用分派 → 方案）与设置页「API 配置」
// 共用 settings/ApiConfigBoard.jsx，两边看到的是同一套；连接测试走 ui/entry/apiKit.js。
// 样式在 screens.css 的「开局接通说书人」段与 settings/callMode.css。
import React, { useEffect, useRef, useState } from "react";
import { readStartBgMode, startBgStyle } from "../entry/startBgMode.js";
import EntrySteps from "./EntrySteps.jsx";
import ApiConfigBoard from "./settings/ApiConfigBoard.jsx";
import FailureNotice from "./settings/FailureNotice.jsx";
import {
  hasApiCredentials, listConfigProfiles, listModels, loadConfigProfile, noticeFor, probeConnection,
} from "../entry/apiKit.js";

const COPY = {
  newGame: { title: "初入江湖", next: "接通，去报名号" },
  resume: { title: "重返江湖", next: "接通，回到江湖" },
};

export function failureLine(result) {
  return `${result.code} · ${result.cause}`;
}

export default function ApiSetupStep({ cfg, setCfg, newGame = true, onDone, onBack, probe = probeConnection }) {
  const copy = newGame ? COPY.newGame : COPY.resume;
  const [profiles] = useState(listConfigProfiles);
  const [phase, setPhase] = useState("idle"); // idle | testing | error
  const [failure, setFailure] = useState(null);
  const [modelList, setModelList] = useState(null);
  const [modelStatus, setModelStatus] = useState(null);
  const [modelErr, setModelErr] = useState("");
  const [modelPickerTarget, setModelPickerTarget] = useState(null);
  // 异步护栏：卸载或改了配置之后，迟到的测试 / 检测结果一律作废
  const seqRef = useRef(0);
  useEffect(() => () => { seqRef.current += 1; }, []);

  const ready = hasApiCredentials(cfg);
  const testing = phase === "testing";

  const invalidate = () => { seqRef.current += 1; setPhase("idle"); setFailure(null); };
  const patch = (fields) => {
    invalidate();
    // 换服务商顺带换模型已在共用的服务商组件里做（设置页同一行为），这里只合并字段
    setCfg((current) => ({ ...current, ...fields }));
  };
  const pickProfile = (name) => {
    const picked = loadConfigProfile(name);
    if (!picked) return;
    invalidate();
    setModelList(null);
    setCfg((current) => ({ ...current, ...picked }));
  };

  const connect = async () => {
    if (!ready || testing) return;
    const seq = ++seqRef.current;
    setPhase("testing");
    setFailure(null);
    const result = await probe(cfg);
    if (seq !== seqRef.current) return;
    if (result.ok) { onDone(); return; }
    setPhase("error");
    setFailure(result);
  };

  const detectModels = async (target = null) => {
    const seq = ++seqRef.current;
    setModelPickerTarget(target);
    setModelStatus("loading"); setModelErr(""); setModelList(null);
    try {
      const models = await listModels(cfg);
      if (seq !== seqRef.current) return;
      setModelList(models);
      setModelStatus(null);
    } catch (error) {
      if (seq !== seqRef.current) return;
      setModelStatus("error");
      setModelErr(noticeFor(error, { cfg }));
    }
  };

  return (
    <div className="character-create-root" data-theme="night">
      <div className="entry-backdrop" data-dim="deep" style={startBgStyle(readStartBgMode())} />
      <div className="character-create-card api-setup-card" data-step="api">
        <div className="character-create-title">{copy.title}</div>
        <div className="character-create-sub">先请一位说书人入座，曲措乡的人与事都由他来讲。</div>
        {newGame && <EntrySteps step="api" withApi />}

        <fieldset className="api-setup-form" disabled={testing}>
          <ApiConfigBoard cfg={cfg} patch={patch} firstRun
            detect={{ modelStatus, modelPickerTarget, modelErr, modelList, setModelList, onDetect: detectModels }}
            mainLead={profiles.length > 0 && (
              <div className="character-create-field">
                <span className="entry-label">取用已存的配置</span>
                <div className="api-setup-profiles">
                  {profiles.map((profile) => (
                    <button key={profile.name} type="button" className="entry-chip" onClick={() => pickProfile(profile.name)}>
                      {profile.name}
                    </button>
                  ))}
                </div>
              </div>
            )} />
        </fieldset>

        {!ready && (
          <p className="api-setup-missing" role="note">主钥匙还没填 API Key：在上方「二 钥匙匣」的主钥匙里填好，按钮就能点了。换过服务商的话，密钥按服务商各存一份，要在当前服务商下重填。</p>
        )}
        <div className="api-setup-status" role="status" aria-live="polite" data-state={phase}>
          {testing && "正在请说书人开口"}
          {phase === "error" && failure && (
            <>
              {failure.notice
                ? <FailureNotice lead="没接通：" notice={failure.notice} />
                : (
                  <>
                    <span className="api-setup-status-line">没接通：{failureLine(failure)}</span>
                    <span className="api-setup-status-fix">{failure.fix}</span>
                  </>
                )}
            </>
          )}
        </div>

        <div className="character-create-actions">
          <button
            type="button"
            className="entry-btn"
            data-variant="primary"
            data-block=""
            disabled={!ready || testing}
            onClick={connect}
          >
            {testing ? "正在接通" : copy.next}
          </button>
          {phase === "error" && (
            <button type="button" className="entry-btn" data-variant="text" onClick={onDone}>
              不测了，直接往下走
            </button>
          )}
        </div>

        <p className="api-setup-note">密钥只存在这台设备的浏览器里，只发给你选的服务商。以后可在设置的「API 配置」里改。</p>
        <button type="button" className="entry-btn api-setup-back" data-variant="text" onClick={onBack}>
          返回主菜单
        </button>
      </div>
    </div>
  );
}
