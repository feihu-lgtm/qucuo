import React from "react";
import { DEFAULT_CALL_TOKEN_LIMITS, CALL_TOKEN_LIMIT_MAX } from "../../entry/apiKit.js";
import { affectionLabel, AFFECTION_TIERS, affectionTier } from "../../../domain/rules/narrator/narrator.js";

const STAGES = [
  ["flirting", "第一幕 · 暧昧", "好感度渐变，正常私聊"],
  ["cheat", "第二幕 · 告白后", "承认意识，可给渐进提示"],
  ["crashed", "第三幕 · 宕机", "私聊被本地拦截，不再调用模型"],
];

const clampInt = (raw, lo, hi, fallback) => Math.max(lo, Math.min(hi, parseInt(raw) || fallback));

// 旁白 tab：好感度与阶段、私聊篇幅与输出上限、旁白专属世界书收拢在一处。
// 左栏她「怎样待你」（好感、阶段），右栏她「能说多长」（五档篇幅、输出上限），世界书通栏在下。
export default function NarratorTab({ cfg, patch, narrator, setNarrator }) {
  const affection = narrator?.affection ?? 0;
  const current = affectionTier(affection).key;
  const stage = narrator?.stage;
  const whisperLimit = cfg.callTokenLimits?.narratorWhisper ?? DEFAULT_CALL_TOKEN_LIMITS.narratorWhisper;
  const setAffection = (v) => setNarrator?.(n => ({ ...n, affection: v }));

  return (
    <div className="set-page">
      <p className="set-lead">
        旁白是唯一被设计成打破信息隔离的角色——好感度只决定她"怎么讲"，不决定她"知道什么"。
        这里的改动即时生效，并随存档一起保存。
      </p>

      <div className="set-cols">
        <div className="set-col">
          <section className="set-sec">
            <div className="set-sec-head">
              <h3 className="set-sec-title">好感度</h3>
              <span className="set-sec-aside"><b>{affection}</b>/100　{affectionLabel(affection)}</span>
            </div>
            <div className="set-row">
              <input className="set-row-grow" type="range" min="0" max="100" step="1" aria-label="好感度"
                value={affection} onChange={e => setAffection(parseInt(e.target.value) || 0)} />
              <input type="number" min="0" max="100" className="ui-input set-num" aria-label="好感度数值"
                value={affection} onChange={e => setAffection(clampInt(e.target.value, 0, 100, 0))} />
            </div>
            <div className="set-seg" data-fill role="group" aria-label="好感五档">
              {AFFECTION_TIERS.map(({ min, label, key }) => (
                <button key={key} type="button" className="set-seg-btn" aria-pressed={current === key} onClick={() => setAffection(min)}>
                  {label}
                </button>
              ))}
            </div>
            <p className="set-note">
              这五档同时决定叙事文风与私聊语气。不足 45 时她本就"简短回应几句""语气冷淡、公事公办"——
              私聊回复短不一定是毛病，也可能只是她还没被养熟。
            </p>
          </section>

          <section className="set-sec">
            <div className="set-sec-head">
              <h3 className="set-sec-title">剧情阶段</h3>
              <span className="set-sec-aside">调试用的强制切换</span>
            </div>
            <div className="set-seg" data-fill role="group" aria-label="剧情阶段">
              {STAGES.map(([id, label, hint]) => {
                const on = stage === id || (id === "flirting" && (stage === "normal" || !stage));
                return (
                  <button key={id} type="button" className="set-seg-btn" aria-pressed={on} title={hint}
                    onClick={() => setNarrator?.(n => ({
                      ...n, stage: id,
                      confessed: id === "cheat" ? true : id === "flirting" ? false : n.confessed,
                    }))}>
                    {label}
                  </button>
                );
              })}
            </div>
            <p className="set-note">
              正常玩法里阶段由剧情推进：好感满 100 → 点粉色感叹号告白 → 私聊累积 8 次宕机。
              宕机在游戏内不可逆，从这里能掰回来。
            </p>
            {(stage === "cheat" || narrator?.confessed) && (
              <div className="set-row">
                <span className="set-row-label set-row-grow">记忆碎片（累积到 8 触发宕机）</span>
                <input type="number" min="0" max="8" className="ui-input set-num" aria-label="记忆碎片"
                  value={narrator?.memoryFragments ?? 0}
                  onChange={e => { const v = clampInt(e.target.value, 0, 8, 0); setNarrator?.(n => ({ ...n, memoryFragments: v })); }} />
              </div>
            )}
          </section>
        </div>

        <div className="set-col">
          <section className="set-sec">
            <div className="set-sec-head">
              <h3 className="set-sec-title">私聊篇幅</h3>
              <span className="set-sec-aside">随好感五档解锁</span>
            </div>
            <ul className="set-list">
              {AFFECTION_TIERS.map((t, i) => {
                const val = cfg.narratorWhisperWords?.[t.key] ?? t.words;
                const range = t.key === "awake" ? "≥90" : `${t.min}–${AFFECTION_TIERS[i + 1].min}`;
                return (
                  <li key={t.key} className="set-list-row" data-current={current === t.key ? "" : undefined}>
                    <span className="set-list-main">
                      <span className="set-list-name">{t.label}</span>
                      <span className="set-list-meta">好感 {range}{current === t.key ? "　眼下在这一档" : ""}</span>
                    </span>
                    <input type="number" min="20" step="50" className="ui-input set-num" aria-label={`${t.label}篇幅`}
                      value={val}
                      onChange={e => {
                        const v = Math.max(20, parseInt(e.target.value) || t.words);
                        patch({ narratorWhisperWords: { ...(cfg.narratorWhisperWords || {}), [t.key]: v } });
                      }} />
                    <span className="set-row-unit">字</span>
                  </li>
                );
              })}
            </ul>
            <p className="set-note">
              冷淡期她本就没什么话，篇幅跟着好感一起解锁，与文风同一条曲线。允许上下三成浮动；
              冷漠期的打断式回绝与宕机后的空壳应答不受此值影响，仍是一句话。
            </p>
          </section>

          <section className="set-sec">
            <div className="set-sec-head">
              <h3 className="set-sec-title">私聊输出上限</h3>
              <span className="set-sec-aside">与 API 配置里那一项是同一个值</span>
            </div>
            <div className="set-row">
              <input type="number" min="1" max={CALL_TOKEN_LIMIT_MAX} step="100" className="ui-input set-num" data-wide aria-label="私聊输出上限"
                value={whisperLimit}
                onChange={e => {
                  const v = clampInt(e.target.value, 1, CALL_TOKEN_LIMIT_MAX, DEFAULT_CALL_TOKEN_LIMITS.narratorWhisper);
                  patch({ callTokenLimits: { ...(cfg.callTokenLimits || DEFAULT_CALL_TOKEN_LIMITS), narratorWhisper: v } });
                }} />
              <span className="set-row-unit">token</span>
            </div>
            <p className="set-note">
              这是 token 不是字数。带思考的模型思考与正文共用这个额度，给小了会出现"话说一半停在逗号上"。
            </p>
          </section>
        </div>
      </div>

      <section className="set-sec">
        <div className="set-sec-head">
          <h3 className="set-sec-title">旁白专属世界书</h3>
          <span className="set-sec-aside">只进私聊，不进主叙事　当前 <b>{(cfg.narratorLorebook || "").length}</b> 字</span>
        </div>
        <textarea className="ui-input" rows={7} aria-label="旁白专属世界书"
          value={cfg.narratorLorebook ?? ""}
          onChange={e => patch({ narratorLorebook: e.target.value })}
          placeholder={"写在这里的内容只会注入私聊通道，主叙事看不到。\n适合放：她的来历、她对玩家的私下看法、想让她一直记住的梗，\n以及任何你希望她在私聊里知道、但不该影响正常剧情叙事的设定。\n留空则完全不注入这一段。"} />
        <p className="set-note">这段拼在私聊的系统提示里，会占用上下文，别写太长。</p>
      </section>
    </div>
  );
}
