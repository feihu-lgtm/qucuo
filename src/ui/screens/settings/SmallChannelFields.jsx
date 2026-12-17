import React, { useEffect, useRef, useState } from "react";
import {
  SMALL_CHANNEL_FREE_MODELS, SMALL_CHANNEL_PROVIDERS, SMALL_THINKING_CHOICES, freeModelsFrom, setSmallThinkingChoice,
  smallChannelOf, smallChannelProbesOf, smallChannelReady, smallThinkingChoice, switchSmallChannelProvider,
  withSmallChannelProbes, isSmallChannelPlan, SMALL_CHANNEL_PLAN_ENDPOINTS,
} from "../../../content/smallChannel.js";
import { describeZhipuThinking, noticeFor, PROVIDERS, resolveOpenAIEndpoint, zhipuCanDisableThinking } from "../../entry/apiKit.js";
import FailureNotice from "./FailureNotice.jsx";
import { usesPerRequestQuota as mainUsesPerRequestQuota } from "../../../content/perTurn.js";
import { Button, FieldLabel } from "../../primitives/index.js";
import "./smallChannel.css";

// 各渠道去哪儿拿密钥、模型名怎么写、有什么限制——只给指路，密钥和模型名一律由玩家自己填
const CHANNEL_GUIDE = Object.freeze({
  zhipu: {
    label: "智谱 GLM",
    keyHint: "到智谱开放平台（bigmodel.cn）建 API Key",
    modelHint: "免费的有 glm-4.7-flash、glm-4-flash-250414 等，以官方定价页为准",
  },
  openrouter: {
    label: "OpenRouter 免费模型",
    keyHint: "到 openrouter.ai 建 API Key",
    modelHint: "免费模型名以 :free 结尾，也可以填 openrouter/free 让它自动挑",
    note: "免费模型按账号限次数：每分钟 20 次、每天 50 次（充值满 10 美元后每天 1000 次），一回合可能用掉两三次。",
  },
  nvidia: {
    label: "英伟达 NIM",
    keyHint: "到 build.nvidia.com 建 API Key（nvapi- 开头）",
    modelHint: "到 build.nvidia.com 的模型页复制模型 ID",
    note: "免费档只限速、不扣额度，但按英伟达条款只许用于开发、测试与学习。",
  },
  custom: {
    label: "自定义 OpenAI 兼容",
    endpointHint: "完整地址（如 https://api.example.com/v1/chat/completions）或填到 /v1 自动补全",
    keyHint: "填写该兼容接口的 API Key",
    modelHint: "填写该接口支持的小模型名",
    note: "支持任意 OpenAI 兼容协议接口；填到 /v1 会自动补 /chat/completions，其余地址原样发送。",
  },
});

// 编程套餐不逐个写指路：名称、密钥格式、使用须知都取服务商表里那一家的
const PLAN_IDS = Object.keys(SMALL_CHANNEL_PLAN_ENDPOINTS);
function guideOf(provider) {
  if (CHANNEL_GUIDE[provider]) return CHANNEL_GUIDE[provider];
  const p = isSmallChannelPlan(provider) ? PROVIDERS[provider] : null;
  if (!p) return null;
  return {
    label: p.label,
    keyHint: p.planKeyHint,
    modelHint: p.models.length ? `如 ${p.models[0]}，以套餐页面列出的为准` : "填套餐页面列出的模型名",
    note: p.planTerms,
    plan: true,
  };
}

const THINKING_LABEL = Object.freeze({ auto: "自动（最低档）", low: "低", medium: "中", high: "高" });
const THINKING_WHERE = "这里只管判官（小模型）的判断题；说书人写正文的思考在上方「说书人 · 主模型」卡里设，两边互不影响。";
const THINKING_NOTE = "小模型只做判断，思考档默认「自动」，即所选模型允许的最低一档：能关思考的就关，"
  + "不能关的（如 GLM-5.3、5.4 系列）用轻量思考，所以这类模型每次判断会多花一点时间和 token。"
  + "这里的档位按模型各记一份，换模型时取回它自己那一档。";

function smallThinkingLine(provider, model) {
  if (PROVIDERS[provider]?.thinking !== "zhipu") return "「自动」不额外要求思考；选了档位就按这一档向接口要求思考，接口不支持时可能报错。";
  const line = describeZhipuThinking(model);
  if (!line) return null;
  if (/不支持思考参数/.test(line)) return line;
  return `${line}${zhipuCanDisableThinking(model) ? "「自动」不让它思考。" : "「自动」按轻量思考发送。"}`;
}

function ThinkingChoices({ current, onPick }) {
  const buttons = SMALL_THINKING_CHOICES.map((choice) => (
    <button key={choice} type="button" className="api-generation-fields-1" data-on={current === choice}
      onClick={() => onPick(choice)}>{THINKING_LABEL[choice]}</button>
  ));
  return <div className="small-channel-thinking-tabs" role="group" aria-label="小模型思考档">{buttons}</div>;
}

// 每一个模型一份测试记录：idle 未测 / testing 测试中 / ok 通 / fail 不通。
const IDLE = Object.freeze({ state: "idle" });
const TEST_CAP = 8; // 「逐个测一遍」最多测这么多个：OpenRouter 免费额度失败也扣次数

function okText(model, ms, reply) {
  const said = String(reply || "").replace(/\s+/g, " ").trim().slice(0, 24);
  return `连接成功：${model} · 用时 ${ms}ms${said ? ` · 回话「${said}」` : ""}`;
}

// 失败时：行内一句「没通：模型 · 标题」，完整说明（为什么、怎么办）挂在 notice 上另行展示
function failRow(model, notice) {
  return { state: "fail", text: `没通：${model} · ${notice.title}`, notice };
}

// 测试中每秒跳一次「已等 N 秒」，让人看得见它还在等，而不是卡死
function useSecondsSince(startedAt) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!startedAt) return undefined;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [startedAt]);
  return startedAt ? Math.max(0, Math.floor((now - startedAt) / 1000)) : 0;
}

function RowStatus({ row, label, model }) {
  const waited = useSecondsSince(row.state === "testing" ? row.startedAt : 0);
  if (row.state === "testing") return <span className="small-channel-status" data-state="loading">正在向{label}发一句测试（{model}），已等 {waited} 秒</span>;
  if (row.state === "ok" || row.state === "fail") {
    return <span className="small-channel-status" data-state={row.state} title={row.notice?.why || undefined}>{row.text}</span>;
  }
  return <span className="small-channel-status" data-state="idle">未测</span>;
}

// 小模型渠道：双调用的听意与判定、回合记账、心账、事实摘要、盛事风声这些判断题改走这里，
// 主叙事仍用上面的主配置。没选渠道或必填项没填全，一律沿用主配置。
// 免费模型一键选用、现拉检测、逐个测试，每个模型的未测 / 测试中 / 通 / 不通都写在它自己那一行。
// 主配置是按次计额度的网页执行端渠道（型号名带 pg-、假流式、抗截断 一类前缀）：判断题沿用主配置会每回合多扣几次。

export default function SmallChannelFields({ cfg, patch, onTest, onDetect, showIntro = true }) {
  const ch = smallChannelOf(cfg);
  const guide = guideOf(ch.provider);
  const planProvider = isSmallChannelPlan(ch.provider) ? PROVIDERS[ch.provider] : null;
  // 「编程套餐」页签记住上次选的那家，没选过就取第一家
  const lastPlan = isSmallChannelPlan(cfg.smallChannel?.lastPlan) ? cfg.smallChannel.lastPlan : PLAN_IDS[0];
  // 各渠道的检测列表与测试结论存在配置里（smallChannelProbes），切渠道、刷新页面都取得回来
  const [rows, setRows] = useState(() => smallChannelProbesOf(cfg, ch.provider).tests);
  const [detected, setDetected] = useState(() => smallChannelProbesOf(cfg, ch.provider).detected);
  const probesRef = useRef(cfg.smallChannelProbes || {});
  useEffect(() => { probesRef.current = cfg.smallChannelProbes || {}; }, [cfg.smallChannelProbes]);
  const saveProbes = (provider, update) => {
    probesRef.current = withSmallChannelProbes(probesRef.current, provider, update);
    patch({ smallChannelProbes: probesRef.current });
  };
  const [detect, setDetect] = useState({ state: "idle", text: "" });
  const [batch, setBatch] = useState(false);
  const seqRef = useRef(0);
  useEffect(() => () => { seqRef.current += 1; }, []);

  const reset = () => { seqRef.current += 1; setRows({}); setBatch(false); };
  const set = (fields) => {
    // 换了 Key 或地址，这一渠道旧的通 / 不通作废
    if ("apiKey" in fields || "endpoint" in fields) { reset(); saveProbes(ch.provider, { tests: {} }); }
    patch({ smallChannel: { ...(cfg.smallChannel || {}), ...fields } });
  };
  const selectProvider = (nextProvider) => {
    reset();
    const kept = smallChannelProbesOf({ smallChannelProbes: probesRef.current }, nextProvider);
    setRows(kept.tests);
    setDetected(kept.detected);
    setDetect({ state: "idle", text: "" });
    const next = switchSmallChannelProvider(cfg.smallChannel, nextProvider);
    patch({ smallChannel: isSmallChannelPlan(nextProvider) ? { ...next, lastPlan: nextProvider } : next });
  };
  const channelNotice = (error) => noticeFor(error, {
    apiKey: ch.apiKey, providerId: ch.provider, corsProxy: ch.corsProxy || cfg.corsProxy,
  });
  const keyReady = Boolean(ch.provider && ch.endpoint && ch.apiKey);
  const ready = smallChannelReady(cfg);
  const withModel = (model) => ({ ...cfg, smallChannel: { ...(cfg.smallChannel || {}), model } });

  const testOne = async (model, seq = seqRef.current) => {
    if (!onTest || !model) return;
    const provider = ch.provider;
    const startedAt = Date.now();
    setRows((r) => ({ ...r, [model]: { state: "testing", startedAt } }));
    let next;
    try {
      const reply = await onTest(withModel(model));
      next = { state: "ok", text: okText(model, Date.now() - startedAt, reply) };
    } catch (error) {
      next = failRow(model, channelNotice(error));
    }
    if (seq !== seqRef.current) return;
    setRows((r) => ({ ...r, [model]: next }));
    saveProbes(provider, { tests: { ...smallChannelProbesOf({ smallChannelProbes: probesRef.current }, provider).tests, [model]: next } });
  };

  const presetModels = SMALL_CHANNEL_FREE_MODELS[ch.provider] || planProvider?.models || [];
  const candidates = [...new Set([...presetModels, ...(detected || [])])];
  const testAll = async () => {
    const seq = ++seqRef.current;
    setBatch(true);
    for (const model of candidates.slice(0, TEST_CAP)) {
      if (seq !== seqRef.current) return;
      await testOne(model, seq);
    }
    if (seq === seqRef.current) setBatch(false);
  };

  const runDetect = async () => {
    if (!onDetect) return;
    const seq = seqRef.current;
    setDetect({ state: "loading", text: `正在向${guide.label}要模型列表` });
    try {
      const list = freeModelsFrom(ch.provider, await onDetect(cfg));
      if (seq !== seqRef.current) return;
      setDetected(list);
      saveProbes(ch.provider, { detected: list });
      setDetect(list.length
        ? { state: "ok", text: `拉到 ${list.length} 个${ch.provider === "openrouter" ? "免费" : "可用"}模型，已列在下面，点「选用」填进模型名` }
        : { state: "fail", text: `接口通了，但没有返回可用的${ch.provider === "openrouter" ? "免费" : ""}模型` });
    } catch (error) {
      if (seq !== seqRef.current) return;
      const notice = channelNotice(error);
      setDetect({ state: "fail", text: `检测失败：${notice.title}`, notice });
    }
  };

  const currentRow = rows[ch.model] || IDLE;
  // 只有 OpenRouter 的检测结果滤成了免费款；其余渠道检测回来的是这把 Key 能看到的全部模型，含付费
  const listTitle = planProvider
    ? `套餐模型${detected ? "（预制与检测到的）" : "（预制，以套餐页面为准）"}`
    : ch.provider === "openrouter" || !detected
    ? `免费模型${detected ? "（预制与检测到的）" : "（预制）"}`
    : "可用模型（预制的免费款与检测到的全部，含付费）";
  const thinking = smallThinkingChoice(cfg);
  const thinkingLine = ready ? smallThinkingLine(ch.provider, ch.model) : null;
  return (
    <section className="small-channel" aria-label="小模型渠道">
      {showIntro && (
        <>
          <div className="small-channel-head">小模型渠道（大模型写正文，小模型做判断）</div>
          <div className="small-channel-note">
            听意、赔罪仲裁、行动识别、回合记账、心账、事实摘要、盛事风声这些判断题改走这条渠道，主叙事仍用上面的主配置。
            密钥和模型名请自己填写；没选渠道或没填全时，这些调用沿用主配置。
          </div>
        </>
      )}
      {mainUsesPerRequestQuota(cfg) && (
        <div className="small-channel-note" data-testid="small-channel-quota-note">
          主配置用的是按次计额度的渠道，判断题若也沿用主配置，每回合要多扣几次。可以在这里另选一条渠道；
          也可以选「自定义」，填同一个中转、换 flash-lite 一类的型号——它单独计次，但和主模型共用每分钟的次数上限。
        </div>
      )}
      <div className="small-channel-tabs" role="group" aria-label="小模型渠道">
        <button type="button" className="api-generation-fields-1" data-on={!ch.provider} onClick={() => selectProvider("")}>沿用主配置</button>
        {SMALL_CHANNEL_PROVIDERS.filter((id) => !isSmallChannelPlan(id)).map((id) => (
          <button key={id} type="button" className="api-generation-fields-1" data-on={ch.provider === id}
            onClick={() => selectProvider(id)}>{CHANNEL_GUIDE[id].label}</button>
        ))}
        <button type="button" className="api-generation-fields-1" data-on={Boolean(planProvider)}
          onClick={() => { if (!planProvider) selectProvider(lastPlan); }}>编程套餐</button>
      </div>
      {planProvider && (
        <>
          <FieldLabel as="label" htmlFor="small-channel-plan">哪家套餐</FieldLabel>
          <div className="small-channel-row">
            <select id="small-channel-plan" className="ui-input" value={ch.provider} onChange={(e) => selectProvider(e.target.value)}>
              {PLAN_IDS.map((id) => <option key={id} value={id}>{PROVIDERS[id].label}</option>)}
            </select>
          </div>
          <div className="small-channel-hint">判断题按次扣套餐额度，不另花钱；密钥要用套餐专属的那把，和同一家的按量 Key 不通用。</div>
          <FieldLabel as="label" htmlFor="small-channel-endpoint">API 地址</FieldLabel>
          <div className="small-channel-row">
            <input id="small-channel-endpoint" className="ui-input"
              value={cfg.smallChannel?.endpoint || ""} placeholder={`留空用默认：${SMALL_CHANNEL_PLAN_ENDPOINTS[ch.provider]}`}
              onChange={(e) => set({ endpoint: e.target.value })} />
          </div>
          {planProvider.altEndpoints.length > 0 && (
            <div className="small-channel-tabs" role="group" aria-label="套餐地区">
              <button type="button" className="api-generation-fields-1" data-on={!cfg.smallChannel?.endpoint}
                onClick={() => set({ endpoint: "" })}>默认</button>
              {planProvider.altEndpoints.map((alt) => (
                <button key={alt.url} type="button" className="api-generation-fields-1" data-on={cfg.smallChannel?.endpoint === alt.url}
                  onClick={() => set({ endpoint: alt.url })}>{alt.label}</button>
              ))}
            </div>
          )}
          <div className="small-channel-status" data-state="idle" data-testid="small-channel-endpoint-preview">
            实际请求地址：{resolveOpenAIEndpoint({ provider: ch.provider, endpoint: ch.endpoint }, planProvider)}
          </div>
        </>
      )}
      {guide && (
        <>
          {ch.provider === "custom" && (
            <>
              <FieldLabel as="label" htmlFor="small-channel-endpoint">API 地址（Endpoint）</FieldLabel>
              <div className="small-channel-row">
                <input id="small-channel-endpoint" className="ui-input"
                  value={cfg.smallChannel?.endpoint || ""} placeholder={guide.endpointHint}
                  onChange={(e) => set({ endpoint: e.target.value })} />
              </div>
            </>
          )}
          <FieldLabel as="label" htmlFor="small-channel-key">API Key</FieldLabel>
          <div className="small-channel-row">
            <input id="small-channel-key" className="ui-input" type="password" autoComplete="off"
              value={cfg.smallChannel?.apiKey || ""} placeholder={guide.keyHint}
              onChange={(e) => set({ apiKey: e.target.value })} />
          </div>
          <FieldLabel as="label" htmlFor="small-channel-model">模型名</FieldLabel>
          <div className="small-channel-row">
            <input id="small-channel-model" className="ui-input"
              value={cfg.smallChannel?.model || ""} placeholder={guide.modelHint}
              onChange={(e) => set({ model: e.target.value })} />
            <Button variant="settings" onClick={keyReady && onDetect && detect.state !== "loading" ? runDetect : undefined}
              aria-disabled={!keyReady || !onDetect || detect.state === "loading"}>
              {detect.state === "loading" ? "检测中" : "检测可用模型"}
            </Button>
          </div>
          {!keyReady && <div className="small-channel-status">先填 API Key{ch.provider === "custom" ? "和 API 地址" : ""}，才能检测和测试。</div>}
          {detect.notice
            ? <FailureNotice lead="检测失败：" notice={detect.notice} />
            : detect.text && <div className="small-channel-status" data-state={detect.state} role="status">{detect.text}</div>}

          {candidates.length > 0 && (
            <div className="small-channel-models" aria-label={listTitle.replace(/（.*$/, "")}>
              <div className="small-channel-models-head">
                <span>{listTitle}</span>
                <Button variant="settings" onClick={keyReady && onTest && !batch ? testAll : undefined}
                  aria-disabled={!keyReady || !onTest || batch}>
                  {batch ? "逐个测试中" : `逐个测一遍${candidates.length > TEST_CAP ? `（前 ${TEST_CAP} 个）` : ""}`}
                </Button>
              </div>
              <ul className="small-channel-model-list">
                {candidates.map((model) => (
                  <li key={model} className="small-channel-model" data-on={ch.model === model}>
                    <span className="small-channel-model-name">{model}</span>
                    <RowStatus row={rows[model] || IDLE} label={guide.label} model={model} />
                    <span className="small-channel-model-actions">
                      <button type="button" className="api-generation-fields-1" data-on={ch.model === model}
                        onClick={() => set({ model })}>{ch.model === model ? "已选" : "选用"}</button>
                      <button type="button" className="api-generation-fields-1" data-on={false}
                        disabled={!keyReady || !onTest || (rows[model] || IDLE).state === "testing"}
                        onClick={() => testOne(model)}>测</button>
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {guide.note && <div className="small-channel-hint">{guide.note}</div>}
          <div className="small-channel-thinking" aria-label="小模型思考档">
            <FieldLabel>思考档 · 判官（小模型）{ready ? `：${ch.model}` : ""}</FieldLabel>
            {ready ? (
              <>
                <ThinkingChoices current={thinking}
                  onPick={(picked) => patch({ smallChannel: setSmallThinkingChoice(cfg.smallChannel, picked) })} />
                {thinkingLine && <div className="small-channel-status" data-state="idle" role="status">{thinkingLine}</div>}
              </>
            ) : (
              <div className="small-channel-status">填好 API Key 和模型名后，这里可以给这个模型单独设思考档。</div>
            )}
            <div className="small-channel-hint">{THINKING_WHERE}</div>
            <div className="small-channel-hint">{THINKING_NOTE}</div>
          </div>
          <div className="small-channel-row">
            <Button variant="settings" onClick={ready && onTest && currentRow.state !== "testing" ? () => testOne(ch.model) : undefined}
              aria-disabled={!ready || !onTest || currentRow.state === "testing"}>
              测试小模型渠道
            </Button>
          </div>
          {!ready && keyReady && <div className="small-channel-status">模型名填好（或在上面点「选用」）后才生效。</div>}
          {ready && <div className="small-channel-current"><RowStatus row={currentRow} label={guide.label} model={ch.model} /></div>}
          {ready && currentRow.state === "fail" && currentRow.notice && <FailureNotice notice={currentRow.notice} />}
        </>
      )}
    </section>
  );
}
