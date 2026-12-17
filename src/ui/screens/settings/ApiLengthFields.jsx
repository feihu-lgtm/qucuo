import React from "react";
import {
  API_TYPES, wordCountToMaxTokens, DEFAULT_INTENT_BUDGETS, DEFAULT_CALL_TOKEN_LIMITS, CALL_TOKEN_LIMIT_MAX,
} from "../../entry/apiKit.js";

const WORD_PRESETS = [["简短", 300], ["适中", 600], ["详细", 900], ["长篇", 1500]];
const INTENT_ROWS = [
  ["LOOK", "查看 / 环顾"], ["MOVE", "移动"], ["TALK_CASUAL", "日常对话 / 送礼"],
  ["EXPLORE_ACTION", "调查 / 搜索"], ["COMBAT", "战斗 / 切磋"], ["INTIMATE", "亲密互动"],
];
const INTIMATE_STYLES = [["soft", "温存舒缓"], ["detailed", "细腻直白"], ["intense", "浓烈尽兴"]];
const CALL_LIMIT_ROWS = [
  ["narratorWhisper", "私聊旁白"], ["pigeonReply", "飞鸽回信"], ["inspect", "查看物品 / 武学"],
  ["persuasion", "说服台词"], ["extraction", "意图 / 方位抽取"], ["knowledge", "事实抽取"], ["connectionTest", "连接测试"],
];

// API 配置 ·「篇幅与超时」组。左栏主叙事写多长与接口等多久，右栏各动作、各类调用的上限。
export default function ApiLengthFields({ cfg, patch }) {
  const setWords = (v) => patch({ targetWordCount: v, maxTokens: wordCountToMaxTokens(v) });
  const intimate = cfg.intimateStyle || "detailed";
  return (
    <div className="set-cols">
      <div className="set-col">
        <section className="set-sec">
          <div className="set-sec-head">
            <h3 className="set-sec-title">叙事篇幅</h3>
            <span className="set-sec-aside">目标约 <b>{cfg.targetWordCount}</b> 字</span>
          </div>
          <div className="set-seg" data-fill role="group" aria-label="叙事字数">
            {WORD_PRESETS.map(([label, val]) => (
              <button key={label} type="button" className="set-seg-btn" aria-pressed={cfg.targetWordCount === val} onClick={() => setWords(val)}>
                {label}<small>{val}</small>
              </button>
            ))}
          </div>
          <div className="set-row">
            <input className="set-row-grow" type="range" min="100" max="3000" step="50" aria-label="叙事字数"
              value={cfg.targetWordCount} onChange={e => setWords(parseInt(e.target.value))} />
            <input type="number" min="50" step="50" className="ui-input set-num" aria-label="叙事字数数值"
              value={cfg.targetWordCount} onChange={e => setWords(parseInt(e.target.value) || 900)} />
            <span className="set-row-unit">字</span>
          </div>
          <p className="set-note">
            这是游戏体验的核心，直接按汉字数设定，不是 token 数。允许上下一成半浮动，模型据此自行决定写几段、每段多长。
            接口侧的 token 上限会自动换算为 {cfg.maxTokens}，只是防止意外截断的余量，不需要手动调。
          </p>
          {cfg.apiType === API_TYPES.QWEN && (
            <>
              <div className="set-row">
                <span className="set-row-label set-row-grow">千问单次输出上限</span>
                <input type="number" min="256" max="65536" step="1024" className="ui-input set-num" data-wide aria-label="千问单次输出上限"
                  value={cfg.qwenMaxTokens ?? 32768}
                  onChange={e => patch({ qwenMaxTokens: Math.max(256, Math.min(65536, parseInt(e.target.value) || 32768)) })} />
                <span className="set-row-unit">token</span>
              </div>
              <p className="set-note">
                千问对输出上限有硬限制，传太大直接报 400。qwen-max 上限 32768，qwen-plus / coder 可到 65536；默认 32768 最稳。
                上面换算出的值再大，发给千问时也会压到这个上限之内。
              </p>
            </>
          )}
        </section>

        <section className="set-sec">
          <div className="set-sec-head"><h3 className="set-sec-title">接口与上下文</h3></div>
          <div className="set-row">
            <span className="set-row-label set-row-grow">接口超时</span>
            <input className="ui-input set-num" type="number" min="10" max="300" step="10" aria-label="接口超时"
              value={Math.round((cfg.timeoutMs ?? 60000) / 1000)}
              onChange={e => patch({ timeoutMs: Math.max(10, Math.min(300, parseInt(e.target.value) || 60)) * 1000 })} />
            <span className="set-row-unit">秒</span>
          </div>
          <p className="set-note">接口慢（如千问高峰期）常超时导致移动、操作卡住，可调长到 120～180。</p>
          <div className="set-row">
            <span className="set-row-label set-row-grow">上下文窗口（保留最近几轮对话）</span>
            <input className="ui-input set-num" type="number" min="2" step="2" aria-label="上下文窗口"
              value={cfg.contextWindow} onChange={e => patch({ contextWindow: parseInt(e.target.value) || 16 })} />
            <span className="set-row-unit">轮</span>
          </div>
        </section>
      </div>

      <div className="set-col">
        <section className="set-sec">
          <div className="set-sec-head">
            <h3 className="set-sec-title">各动作篇幅上限</h3>
            <span className="set-sec-aside">按字数</span>
          </div>
          <div className="set-pairs">
            {INTENT_ROWS.map(([key, label]) => (
              <div key={key} className="set-row">
                <span className="set-row-label set-row-grow">{label}</span>
                <input type="number" min="30" step="50" className="ui-input set-num" aria-label={`${label}篇幅上限`}
                  value={cfg.intentBudgets?.[key] ?? DEFAULT_INTENT_BUDGETS[key]}
                  onChange={e => {
                    const v = parseInt(e.target.value) || DEFAULT_INTENT_BUDGETS[key];
                    patch({ intentBudgets: { ...(cfg.intentBudgets || DEFAULT_INTENT_BUDGETS), [key]: v } });
                  }} />
                <span className="set-row-unit">字</span>
              </div>
            ))}
          </div>
          <p className="set-note">下限自动取上限的四成。识别不出动作、或移动没匹配上时，回退到左边的叙事篇幅。</p>
          <div className="set-row">
            <span className="set-row-label">亲密画风</span>
            <div className="set-seg set-row-grow" data-fill role="group" aria-label="亲密互动画风">
              {INTIMATE_STYLES.map(([key, label]) => (
                <button key={key} type="button" className="set-seg-btn" aria-pressed={intimate === key} onClick={() => patch({ intimateStyle: key })}>{label}</button>
              ))}
            </div>
          </div>
          <p className="set-note">只决定亲密戏的写法浓淡；角色自己的性情口吻不变。</p>
        </section>

        <section className="set-sec">
          <div className="set-sec-head">
            <h3 className="set-sec-title">各类调用输出上限</h3>
            <span className="set-sec-aside">按 token，最高 {CALL_TOKEN_LIMIT_MAX}</span>
          </div>
          <div className="set-pairs">
            {CALL_LIMIT_ROWS.map(([key, label]) => (
              <div key={key} className="set-row">
                <span className="set-row-label set-row-grow">{label}</span>
                <input type="number" min="1" max={CALL_TOKEN_LIMIT_MAX} step="100" className="ui-input set-num" aria-label={`${label}输出上限`}
                  value={cfg.callTokenLimits?.[key] ?? DEFAULT_CALL_TOKEN_LIMITS[key]}
                  onChange={e => {
                    const v = Math.max(1, Math.min(CALL_TOKEN_LIMIT_MAX, parseInt(e.target.value) || DEFAULT_CALL_TOKEN_LIMITS[key]));
                    patch({ callTokenLimits: { ...(cfg.callTokenLimits || DEFAULT_CALL_TOKEN_LIMITS), [key]: v } });
                  }} />
              </div>
            ))}
          </div>
          <p className="set-note">
            这些是 token 不是字数。默认已调大，免得带思考的模型思考吃穿正文、半句截断。主叙事不在此列，它的上限由左边的字数换算。
          </p>
        </section>
      </div>
    </div>
  );
}
