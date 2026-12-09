// 说服对话界面
// 一场"用话把人说动"的交锋。AI 只输出 NPC 的短对话（≤30字），不叙事不扮演旁白。
// 视觉：水墨对谈——上方对手与心结、可见的突破口进度；中间对话流；下方输入+捷径。
// 判定走 persuasion.js 的隐藏结构化字段，UI 只呈现结果。

import React, { useState, useRef, useEffect } from "react";
import { createWebAi, runPersuadeTurn } from "../../app/calls/screenCalls.js";
import { hintsUnlockedByGuard } from "../../domain/rules/quests/persuasion.js";
import ModalShell from "../primitives/ModalShell.jsx";
import { THEME_VARS } from "../../utils/theme.js";

const webAi = createWebAi();

export default function PersuasionScreen({ persuade, apiCfg, ownedFlags = [], playerMoney = 0, playerIdentities = [], playerSpecial = {}, savedProgress = null, onProgress, onFinish }) {
  const p = persuade;
  // 魅力影响初始戒心：魅力高，NPC 天生更愿意听你说话，起手戒心低些。
  // 基准100，魅力每高于5一点降4、每低于5一点升4（魅力10→80，魅力0→120封顶100）。
  const charm = playerSpecial?.魅力 ?? 5;
  const initialGuard = Math.max(40, Math.min(100, 100 - (charm - 5) * 4));
  // 进度从外部持久化快照恢复（savedProgress）：再点同一场说服时接着上次，不从头。
  const [turns, setTurns] = useState(() => savedProgress?.turns
    ? savedProgress.turns
    : (p.opening ? [{ who: "npc", text: p.opening }] : []));
  const [hitKeys, setHitKeys] = useState(() => savedProgress?.hitKeys || []);
  const [guard, setGuard] = useState(() => savedProgress?.guard ?? initialGuard);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(null); // null | "yield" | "bribe" | "identity" | "leave"
  const scrollRef = useRef(null);
  const inputRef = useRef(null);
  const settledRef = useRef(false);
  const timerRef = useRef(null);

  // 开发模式下 Strict Mode 会把挂载效果重放一遍：挂载时复位，卸载时才封口（Devin Review）
  useEffect(() => {
    settledRef.current = false;
    return () => {
      settledRef.current = true;
      if (timerRef.current) { clearTimeout(timerRef.current); timerRef.current = null; }
    };
  }, []);
  useEffect(() => { scrollRef.current?.scrollTo(0, scrollRef.current.scrollHeight); }, [turns, busy]);
  useEffect(() => { inputRef.current?.focus(); }, [done]);
  // 每当进度变化，写回外部持久化（供存档 + 再次打开时续接）。
  useEffect(() => {
    onProgress?.({ guard, hitKeys, turns, done });
  }, [guard, hitKeys, turns, done]);

  const t = THEME_VARS;
  const accent = t.accent || "var(--ink-brass-lit)";
  const bg = t.bg || "var(--persuade-bg)";
  const panel = t.bgPanel || "var(--persuade-panel)";
  const text = t.text || "var(--text)";
  const textDim = t.textDim || "var(--text-dim)";
  const border = t.border || "var(--persuade-edge)";

  const canBribe = p.bribe != null;
  const canIdentity = p.identity && playerIdentities.includes(p.identity);
  const progress = hitKeys.length;
  const need = p.resistance;
  // 已解锁的线索条数由戒心值决定；取 keys 的前 N 条 hint 展示给玩家。
  const unlockedCount = hintsUnlockedByGuard(guard, p.keys.length);
  const unlockedHints = p.keys.slice(0, unlockedCount).map(k => k.hint);

  function scheduleFinish(payload) {
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      timerRef.current = null;
      onFinish?.(payload);
    }, 1400);
  }

  async function send() {
    const say = input.trim();
    if (!say || busy || done || settledRef.current) return;
    setInput("");
    const afterPlayer = [...turns, { who: "player", text: say }];
    setTurns(afterPlayer);
    setBusy(true);
    const history = turns.map(x => ({ role: x.who === "npc" ? "assistant" : "user", content: x.text }));
    const res = await runPersuadeTurn(p, say, hitKeys, ownedFlags, history, apiCfg, guard, playerSpecial?.智谋 ?? 5, webAi);
    if (settledRef.current) return;
    setHitKeys(res.newHitKeys);
    setGuard(res.newGuard);
    const afterNpc = [...afterPlayer, { who: "npc", text: res.line, struck: !!res.hit }];
    setTurns(afterNpc);
    setBusy(false);
    if (res.yield) {
      settledRef.current = true;
      setDone("yield");
      scheduleFinish({ outcome: "success", via: "talk", turns: afterNpc });
    }
  }

  function doBribe() {
    if (!canBribe || playerMoney < p.bribe || done || settledRef.current) return;
    settledRef.current = true;
    const nextTurns = [...turns, { who: "player", text: `（掏出 ${p.bribe} 两银子推过去）` }, { who: "npc", text: "……话不必多说，事我替你办了。" }];
    setTurns(nextTurns);
    setDone("bribe");
    scheduleFinish({ outcome: "success", via: "bribe", cost: p.bribe, turns: nextTurns });
  }
  function doIdentity() {
    if (!canIdentity || done || settledRef.current) return;
    settledRef.current = true;
    const nextTurns = [...turns, { who: "player", text: `（亮出${p.identity}的身份）` }, { who: "npc", text: "原来是您，失敬。这事好说。" }];
    setTurns(nextTurns);
    setDone("identity");
    scheduleFinish({ outcome: "success", via: "identity", turns: nextTurns });
  }
  function leave() {
    if (done || settledRef.current) return;
    settledRef.current = true;
    if (timerRef.current) { clearTimeout(timerRef.current); timerRef.current = null; }
    setDone("leave");
    onFinish?.({ outcome: "leave", via: "leave", turns });
  }

  // 游说要走「拂袖而去」或谈成才收场：不开放点遮罩与 Esc 关闭。遮罩色随主题，留在 rootStyle。
  return (
    <ModalShell layer="float" mobile="none" chrome={false} showClose={false} closeOnBackdrop={false} closeOnEsc={false}
      ariaLabel={`说服 · ${p.who}`}
      rootStyle={{ background: `color-mix(in srgb, ${bg} 95%, transparent)`, padding: 16 }}
      panelStyle={{
        width: "100%", maxWidth: 560, height: "82vh", maxHeight: 720,
        background: panel, border: `1px solid ${border}`,
        display: "flex", flexDirection: "column", overflow: "hidden",
        boxShadow: "0 12px 48px rgba(0,0,0,0.6)",
      }}>
      {/* 顶栏：对手 + 表象（不泄露心结，心结要玩家自己猜） */}
      <div style={{ padding: "14px 18px 12px", borderBottom: `1px solid ${border}`, background: `linear-gradient(180deg, color-mix(in srgb, ${accent} 8%, transparent), transparent)` }}>
        <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between" }}>
          <span style={{ fontSize: "var(--fs-lg)", color: text, letterSpacing: 1 }}>说服 · {p.who}</span>
          <span style={{ fontSize: "var(--fs-xs)", color: textDim }}>言语交锋</span>
        </div>
        {p.observe && (
          <div style={{ marginTop: 6, fontSize: "var(--fs-sm)", color: textDim, lineHeight: 1.5, fontStyle: "italic" }}>
            {p.observe}
          </div>
        )}
        {/* 火候提示：用戒心值给模糊的"对方松动到几分"的感觉，不预告突破口数量 */}
        <div style={{ marginTop: 10, display: "flex", alignItems: "center", gap: 6 }}>
          <span style={{ fontSize: "var(--fs-xs)", color: textDim, marginRight: 2 }}>火候</span>
          <span style={{ fontSize: "var(--fs-sm)", color: progress >= need ? accent : guard < 40 ? "color-mix(in srgb, var(--ink-brass-lit) 80%, transparent)" : textDim,
          transition: "color 0.4s ease", }}>
            {progress >= need ? "话已说透，就等他一句"
              : guard < 15 ? "他几乎守不住了，再推一把"
              : guard < 45 ? "他神色几动，口风软了些"
              : guard < 75 ? "似乎起了点头绪，他不那么冷了"
              : "油盐不进，还没说到点上"}
          </span>
        </div>
        {/* 已解锁线索（戒心每降30解锁一条，按keys顺序）：这是玩家花力气破冰换来的方向指引 */}
        {unlockedHints.length > 0 && (
          <div style={{ marginTop: 8, padding: "7px 10px", background: `color-mix(in srgb, ${accent} 7%, transparent)`, border: `1px solid color-mix(in srgb, ${accent} 20%, transparent)`, borderRadius: 0 }}>
            <div style={{ fontSize: "var(--fs-2xs)", color: accent, marginBottom: 3, letterSpacing: 1 }}>你看出的心结</div>
            {unlockedHints.map((h, i) => (
              <div key={i} style={{ fontSize: "var(--fs-sm)", color: text, lineHeight: 1.6 }}>· {h}</div>
            ))}
          </div>
        )}
      </div>

      {/* 对话流：只显示短对话 */}
      <div ref={scrollRef} style={{ flex: 1, overflowY: "auto", padding: "16px 18px", display: "flex", flexDirection: "column", gap: 12 }}>
        {turns.map((x, i) => (
          <div key={i} style={{ display: "flex", justifyContent: x.who === "npc" ? "flex-start" : "flex-end" }}>
            <div style={{
              maxWidth: "78%", padding: "8px 13px", borderRadius: 0, fontSize: "var(--fs-base)", lineHeight: 1.5,
              background: x.who === "npc" ? bg : accent,
              color: x.who === "npc" ? text : bg,
              border: x.who === "npc" ? `1px solid ${x.struck ? accent : border}` : "none",
              boxShadow: x.struck ? `0 0 0 1px color-mix(in srgb, ${accent} 40%, transparent)` : "none",
            }}>
              {x.who === "npc" && <div style={{ fontSize: "var(--fs-2xs)", color: textDim, marginBottom: 2 }}>{p.who}{x.struck ? " · 语气一动" : ""}</div>}
              {x.text}
            </div>
          </div>
        ))}
        {busy && (
          <div style={{ alignSelf: "flex-start", color: textDim, fontSize: "var(--fs-md)", padding: "4px 6px" }}>
            {p.who}沉吟……
          </div>
        )}
        {done === "yield" && <div style={{ alignSelf: "center", color: accent, fontSize: "var(--fs-md)", marginTop: 4 }}>✓ 你把话说到了点子上，对方松口了。</div>}
      </div>

      {/* 输入 + 捷径 */}
      <div style={{ borderTop: `1px solid ${border}`, padding: "10px 14px" }}>
        {!done && (
          <>
            <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
              <input
                ref={inputRef}
                value={input}
                onChange={e => setInput(e.target.value)}
                onKeyDown={e => { if (e.key === "Enter" && !e.nativeEvent.isComposing) send(); }}
                placeholder={`对${p.who}说些什么…（说中要害才管用）`}
                disabled={busy}
                style={{
                  flex: 1, background: bg, border: `1px solid ${border}`, borderRadius: 0,
                  padding: "9px 12px", color: text, fontSize: "var(--fs-md)", outline: "none", fontFamily: "inherit",
                }}
              />
              <button onClick={send} disabled={busy || !input.trim()} style={{
                background: input.trim() && !busy ? accent : border, color: bg, border: "none",
                borderRadius: 0, padding: "9px 16px", fontSize: "var(--fs-md)", cursor: input.trim() && !busy ? "pointer" : "default",
                fontFamily: "inherit",
              }}>说</button>
            </div>
            {/* 捷径：贿赂 / 亮身份 / 作罢 */}
            <div style={{ display: "flex", gap: 8, marginTop: 8, flexWrap: "wrap" }}>
              {canBribe && (
                <button onClick={doBribe} disabled={playerMoney < p.bribe} title={playerMoney < p.bribe ? "银子不够" : ""}
                  style={{ ...chip(border, textDim), opacity: playerMoney < p.bribe ? 0.4 : 1 }}>
                  💰 塞银子（{p.bribe}两）
                </button>
              )}
              {canIdentity && <button onClick={doIdentity} style={chip(accent, accent)}>🎓 亮出{p.identity}身份</button>}
              <button onClick={leave} style={chip(border, textDim)}>拂袖而去</button>
            </div>
          </>
        )}
        {done && done !== "yield" && (
          <div style={{ textAlign: "center", color: textDim, fontSize: "var(--fs-sm)", padding: "6px 0" }}>
            {done === "leave" ? "这事没谈成，改日再来。" : "事情办妥了。"}
          </div>
        )}
      </div>
    </ModalShell>
  );
}

function chip(bc, color) {
  return {
    background: "transparent", border: `1px solid ${bc}`, color, borderRadius: 0,
    padding: "5px 11px", fontSize: "var(--fs-sm)", cursor: "pointer", fontFamily: "inherit",
  };
}
