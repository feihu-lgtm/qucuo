import React, { useState } from "react";
import {
  SMALL_CHANNEL_PROVIDERS, smallChannelOf, smallChannelReady, switchSmallChannelProvider,
} from "../../../content/smallChannel.js";
import { Button, FieldLabel } from "../../primitives/index.js";
import "./smallChannel.css";

// 各渠道去哪儿拿密钥、模型名怎么写、有什么限制——只给指路，密钥和模型名一律由玩家自己填
const CHANNEL_GUIDE = Object.freeze({
  zhipu: {
    label: "智谱 GLM",
    keyHint: "到智谱开放平台（bigmodel.cn）建 API Key",
    modelHint: "免费的有 glm-4.7-flash、glm-4-flash-250414 等，以官方定价页为准",
    note: "国内平台带内容审核，正文太露骨时判定会被拦，拦下就跳过这一轮，不影响游戏。",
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

const EMPTY_TEST = Object.freeze({ state: "", text: "" });

// 小模型渠道：双调用的听意与判定、回合记账、心账、事实摘要、盛事风声这些判断题改走这里，
// 主叙事仍用上面的主配置。没选渠道或必填项没填全，一律沿用主配置。
export default function SmallChannelFields({ cfg, patch, onTest }) {
  const ch = smallChannelOf(cfg);
  const guide = CHANNEL_GUIDE[ch.provider];
  const [test, setTest] = useState(EMPTY_TEST);
  const set = (fields) => {
    setTest(EMPTY_TEST);
    patch({ smallChannel: { ...(cfg.smallChannel || {}), ...fields } });
  };
  const selectProvider = (nextProvider) => {
    setTest(EMPTY_TEST);
    patch({ smallChannel: switchSmallChannelProvider(cfg.smallChannel, nextProvider) });
  };
  const ready = smallChannelReady(cfg);
  const runTest = async () => {
    setTest({ state: "loading", text: "测试中……" });
    try {
      const reply = await onTest(cfg);
      setTest({ state: "ok", text: `连接成功：${String(reply || "").slice(0, 40)}` });
    } catch (error) {
      setTest({ state: "fail", text: `连接失败：${error?.message || error}` });
    }
  };
  return (
    <section className="small-channel" aria-label="小模型渠道">
      <div className="small-channel-head">小模型渠道（大模型写正文，小模型做判断）</div>
      <div className="small-channel-note">
        听意、赔罪仲裁、行动识别、回合记账、心账、事实摘要、盛事风声这些判断题改走这条渠道，主叙事仍用上面的主配置。
        密钥和模型名请自己填写；没选渠道或没填全时，这些调用沿用主配置。
      </div>
      <div className="small-channel-tabs" role="group" aria-label="小模型渠道">
        <button type="button" className="api-generation-fields-1" data-on={!ch.provider} onClick={() => selectProvider("")}>沿用主配置</button>
        {SMALL_CHANNEL_PROVIDERS.map((id) => (
          <button key={id} type="button" className="api-generation-fields-1" data-on={ch.provider === id}
            onClick={() => selectProvider(id)}>{CHANNEL_GUIDE[id].label}</button>
        ))}
      </div>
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
          </div>
          <FieldLabel as="label" htmlFor="small-channel-proxy">CORS 代理（可选，空则沿用主配置的代理）</FieldLabel>
          <div className="small-channel-row">
            <input id="small-channel-proxy" className="ui-input"
              value={cfg.smallChannel?.corsProxy || ""} placeholder="形如 https://your-proxy.com/?url="
              onChange={(e) => set({ corsProxy: e.target.value })} />
          </div>
          <div className="small-channel-hint">{guide.note}</div>
          <div className="small-channel-row">
            <Button variant="settings" onClick={ready && onTest && test.state !== "loading" ? runTest : undefined}
              aria-disabled={!ready || !onTest || test.state === "loading"}>
              测试小模型渠道
            </Button>
          </div>
          {!ready && (
            <div className="small-channel-status">
              {ch.provider === "custom" ? "API 地址、API Key 和模型名都填好后才生效。" : "API Key 和模型名都填好后才生效。"}
            </div>
          )}
          {test.text && <div className="small-channel-status" data-state={test.state}>{test.text}</div>}
          {ready && !cfg.extractionEnabled && (
            <div className="small-channel-row">
              <Button variant="settings" onClick={() => patch({ extractionEnabled: true })}>顺手开启双调用</Button>
            </div>
          )}
        </>
      )}
    </section>
  );
}
