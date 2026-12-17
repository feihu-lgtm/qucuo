import React, { useEffect, useState } from "react";
import {
  ACTION_VIEWS, blocksForAction, KIND_META, CONSTRAINT_FIELDS,
  STATIC_TEXT_KEYS, schemaKeyFor, giftSettleLawExample, giftNarrativeLawExample,
} from "../../domain/rules/prompt/injectionBlocks.js";
import * as ENGINE from "../../domain/rules/prompt/enginePrompts.js";
import { getTraceLog } from "../../infra/actionTrace.js";
import { getPositionMeta } from "../../domain/rules/prompt/tavernMapping.js";
import {
  getPromptOverridePersistError,
  getPromptOverrides, resetPromptOverrides, setPromptOverride, subscribePromptOverrides,
} from "../../domain/rules/prompt/registry.js";
import {
  CALL_GROUP_META, EXECUTION_LABELS, ROUTE_LABELS,
  getCallControlMatrix, listAllManagedCalls,
} from "../../domain/rules/prompt/promptCatalog.js";
import { ensureAllPromptsRegistered } from "../../app/calls/registerAllPrompts.js";
import { useGameStore } from "../../store/gameStore.js";
import { Button } from "../primitives/index.js";

ensureAllPromptsRegistered();

const MODE_BTNS = [["blue", "蓝灯"], ["green", "绿灯"], ["off", "关闭"]];

// 互斥小按钮（通道、调用、视角、蓝绿灯）一律用设置页的段选按钮，选中金边金字
function SegBtn({ on, onClick, children }) {
  return <button type="button" className="set-seg-btn" aria-pressed={!!on} onClick={onClick}>{children}</button>;
}

export default function InjectionStructurePanel({ getLiveBlockText, extractionEnabled, narratorLorebook = "" }) {
  const [viewMode, setViewMode] = useState("control");
  const [groupFilter, setGroupFilter] = useState("all");
  const [selectedCallId, setSelectedCallId] = useState("main:look");
  const [actionId, setActionId] = useState("look");
  const [mode, setMode] = useState(extractionEnabled ? "dual" : "single");
  const [overrides, setOverrides] = useState(() => getPromptOverrides());
  const [persistErr, setPersistErr] = useState(() => getPromptOverridePersistError());
  const [drafts, setDrafts] = useState({});
  const [openBlock, setOpenBlock] = useState(null);
  const [live, setLive] = useState({});
  const [liveErr, setLiveErr] = useState("");
  const presetScenario = useGameStore((s) => s.preset?.scenario);

  useEffect(() => subscribePromptOverrides(() => {
    setOverrides(getPromptOverrides());
    setPersistErr(getPromptOverridePersistError());
  }), []);

  const allCalls = listAllManagedCalls();
  const visibleCalls = groupFilter === "all" ? allCalls : allCalls.filter((c) => c.group === groupFilter);
  const matrix = getCallControlMatrix(selectedCallId, { mode, overrides, narratorLorebook, presetScenario });
  const view = ACTION_VIEWS.find((v) => v.id === actionId) || ACTION_VIEWS[0];
  const actionBlocks = blocksForAction(actionId, mode);

  const syncOverrides = (next) => {
    setOverrides(next);
    setPersistErr(getPromptOverridePersistError());
  };
  const handleModeChange = (blockId, nextMode, currentActiveMode) => {
    const patchMode = currentActiveMode === nextMode ? null : nextMode;
    syncOverrides(setPromptOverride(blockId, { mode: patchMode }));
  };
  const pullLive = (targetView) => {
    if (!getLiveBlockText) { setLiveErr("要在局内打开设置才能拉——开始界面没有游戏状态。"); return; }
    try {
      const got = getLiveBlockText(targetView) || {};
      setLive(got);
      setLiveErr(Object.keys(got).length ? "" : "这一局暂时没有可拉的动态内容。");
    } catch (e) { setLiveErr(`拉取失败：${e.message || e}`); }
  };

  const staticTextOf = (b, v) => {
    const key = STATIC_TEXT_KEYS[b.id];
    if (key) return ENGINE[key];
    if (b.id === "schema") return ENGINE[schemaKeyFor(v)];
    if (b.id === "catalog") return ENGINE.CATALOG_TAIL;
    if (b.id === "gift_settle_law") return giftSettleLawExample();
    if (b.id === "gift_narrative_law") return giftNarrativeLawExample();
    return null;
  };

  const renderBlockHead = ({ open, lit, kind, name, slot, onToggle, right }) => (
    <div className="inj-block-head" onClick={onToggle}>
      <span className="inj-caret" aria-hidden="true">▶</span>
      <span className="inj-dot" data-kind={lit ? kind : undefined} aria-hidden="true" />
      <span className="inj-block-name">{name}{slot != null && <span className="inj-slot">#{slot}</span>}</span>
      {right}
    </div>
  );

  const renderControlView = () => {
    const call = matrix.call;
    const liveView = call?.baseCallId === "turn.main"
      ? ACTION_VIEWS.find((v) => v.id === call.actionId) || ACTION_VIEWS[0]
      : ACTION_VIEWS.find((v) => v.id === "whisper") || ACTION_VIEWS[0];
    return (
      <div className="inj">
        <div className="inj-bar">
          <span className="set-seg" role="group" aria-label="通道">
            {[["all", "全部通道"], ...Object.entries(CALL_GROUP_META).map(([k, m]) => [k, m.label])].map(([k, label]) => (
              <SegBtn key={k} on={groupFilter === k} onClick={() => {
                setGroupFilter(k);
                const list = k === "all" ? allCalls : allCalls.filter((c) => c.group === k);
                if (list.length && !list.some((c) => c.id === selectedCallId)) setSelectedCallId(list[0].id);
                setOpenBlock(null);
              }}>{label}</SegBtn>
            ))}
          </span>
          <span className="inj-bar-gap" />
          <span className="set-seg" role="group" aria-label="章法">
            {[["single", "单调用"], ["dual", "双调用"]].map(([m, label]) => (
              <SegBtn key={m} on={mode === m} onClick={() => setMode(m)}>{label}</SegBtn>
            ))}
          </span>
          <Button variant="settings" onClick={() => { syncOverrides(resetPromptOverrides()); setDrafts({}); }}>恢复全部默认</Button>
        </div>

        <div className="inj-calls" role="group" aria-label="调用">
          {visibleCalls.map((c) => (
            <SegBtn key={c.id} on={call?.id === c.id} onClick={() => { setSelectedCallId(c.id); setOpenBlock(null); }}>
              {c.label}<span className="inj-route">[{ROUTE_LABELS[c.route]}]</span>
            </SegBtn>
          ))}
        </div>

        {call && (
          <div className="inj-call">
            <div className="inj-call-head">
              <span className="inj-call-name">{call.label}</span>
              <span className="inj-tag" data-tone="exec">{EXECUTION_LABELS[call.execution]}</span>
              <span className="inj-tag" data-tone="route">路由 {ROUTE_LABELS[call.route]}</span>
              <span className="inj-tag">{matrix.litCount}/{matrix.totalCount} 块点亮 · 约 {matrix.tokenEstimate} tokens</span>
              {(call.group === "main" || call.group === "whisper") && (
                <button type="button" className="inj-pull" onClick={() => pullLive(liveView)}>⟳ 拉取目前真值</button>
              )}
            </div>
            <div className="inj-desc">{call.desc}</div>
            <div className="inj-review">审阅与校验规则：{call.reviewDesc}</div>
            {persistErr && <div className="inj-err">存储写入失败（{persistErr}），当前修改仅在本会话生效。</div>}
            {liveErr && <div className="inj-err">{liveErr}</div>}
          </div>
        )}

        {matrix.categories.map((cat) => {
          const items = matrix.items.filter((i) => i.category === cat.id);
          if (!items.length) return null;
          return (
            <div key={cat.id} className="inj-cat">
              <div className="inj-cat-title">{cat.label}<small>{cat.desc}</small></div>
              {items.map((item) => {
                const open = openBlock === item.id;
                const activeMode = item.overrideMode || item.defaultMode;
                const draftVal = drafts[item.id] ?? (item.effectiveText ?? "");
                return (
                  <div key={item.id} className="inj-block" data-open={open ? "" : undefined} data-unlit={item.effectiveLit ? undefined : ""}>
                    {renderBlockHead({
                      open, lit: item.effectiveLit, kind: item.kind, name: item.name, slot: item.slot,
                      onToggle: () => setOpenBlock(open ? null : item.id),
                      right: item.canToggleOff ? (
                        <span className="set-seg" data-size="sm" onClick={(e) => e.stopPropagation()}>
                          {(item.canForceBlue === false ? MODE_BTNS.filter(([m]) => m !== "blue") : MODE_BTNS).map(([m, label]) => (
                            <SegBtn key={m} on={activeMode === m} onClick={() => handleModeChange(item.id, m, item.overrideMode)}>{label}</SegBtn>
                          ))}
                        </span>
                      ) : (
                        <span className="inj-lock">{item.soleSys ? "系统必亮" : "引擎锁定"}</span>
                      ),
                    })}
                    {open && (
                      <div className="inj-block-body">
                        <div className="inj-state" data-off={item.effectiveLit ? undefined : ""}>状态：{item.reason}</div>
                        {item.summary && <div className="set-note">{item.summary}</div>}
                        {live[item.id] != null && (
                          <>
                            <div className="inj-live">⟳ 当前这一局真值</div>
                            <div className="inj-pre">{live[item.id]}</div>
                          </>
                        )}
                        {item.canEditText ? (
                          <>
                            <textarea className="ui-input inj-editor" rows={5}
                              value={draftVal}
                              placeholder={item.isSupplement ? "追加补充指令（保留当前好感档位、阶段与字数设置，不覆盖动态模板）" : undefined}
                              onChange={(e) => setDrafts((p) => ({ ...p, [item.id]: e.target.value }))} />
                            <div className="set-actions">
                              <Button variant="settings" data-tone="primary" onClick={() => {
                                syncOverrides(setPromptOverride(item.id, { text: draftVal }));
                              }}>{item.isSupplement ? "保存补充" : "保存覆盖"}</Button>
                              {item.hasTextOverride && (
                                <Button variant="settings" onClick={() => {
                                  syncOverrides(setPromptOverride(item.id, { text: null }));
                                  setDrafts((p) => { const c = { ...p }; delete c[item.id]; return c; });
                                }}>{item.isSupplement ? "清空补充" : "恢复原词"}</Button>
                              )}
                            </div>
                          </>
                        ) : item.effectiveText != null ? (
                          <>
                            {item.id === "narrator_lore" && (
                              <div className="inj-desc">正文请在『旁白』设置页编辑，此处只读预览，仅可开关。</div>
                            )}
                            <div className="inj-pre">{item.effectiveText}</div>
                          </>
                        ) : null}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          );
        })}
      </div>
    );
  };

  const renderTavernView = () => {
    const t = getTraceLog().find((x) => x.nodes.some((n) => n.pipeline?.callLabel === "主叙事"));
    if (!t) return <div className="set-empty">触发一次行动后，这里展示实际发出去的 13 位置结构。</div>;
    const pl = t.nodes.find((n) => n.pipeline?.callLabel === "主叙事").pipeline;
    const sys = Array.isArray(pl.systemPrompt) ? pl.systemPrompt : [{ role: "system", content: pl.systemPrompt || "", tavernBlock: "main", tavernLabel: "Main Prompt" }];
    const msgs = [
      ...sys.map((b, i) => ({ ...b, order: (getPositionMeta(b.tavernBlock)?.order || 0) + i * 0.01 })),
      ...(pl.userMessages || []).map((m, i) => ({ ...m, order: (getPositionMeta(m.tavernBlock)?.order || 100 + i) + i * 0.01 })),
    ].sort((a, b) => a.order - b.order);
    return (
      <div className="inj">
        {msgs.map((m, i) => (
          <div key={i} className="inj-msg">
            <div className="inj-msg-head">
              #{Math.floor(m.order)} {m.tavernLabel || m.tavernBlock || m.role} <small>（{(m.content || "").length} 字）</small>
            </div>
            <pre className="inj-pre" data-short="">{m.content || "（空）"}</pre>
          </div>
        ))}
      </div>
    );
  };

  return (
    <div className="set-page">
      <div className="inj-bar">
        <span className="inj-bar-label">查看视角</span>
        <span className="set-seg" role="group" aria-label="查看视角">
          {[["control", "统一总控台"], ["tavern", "酒馆 13 位置"], ["action", "动作分类"]].map(([m, label]) => (
            <SegBtn key={m} on={viewMode === m} onClick={() => { setViewMode(m); setOpenBlock(null); }}>{label}</SegBtn>
          ))}
        </span>
      </div>

      {viewMode === "control" && renderControlView()}
      {viewMode === "tavern" && renderTavernView()}
      {viewMode === "action" && (
        <div className="inj">
          <div className="inj-calls" role="group" aria-label="动作">
            {ACTION_VIEWS.map((v) => (
              <SegBtn key={v.id} on={actionId === v.id} onClick={() => { setActionId(v.id); setOpenBlock(null); }}>{v.label}</SegBtn>
            ))}
          </div>
          <div className="inj-desc">
            {view.note}（{actionBlocks.filter((b) => b.lit).length}/{actionBlocks.length} 块亮灯，模式 {mode === "dual" ? "双调用" : "单调用"}）
          </div>
          {actionBlocks.map((b) => {
            const meta = KIND_META[b.kind] || { label: b.kind };
            const open = openBlock === b.id;
            const text = staticTextOf(b, view);
            return (
              <div key={b.id} className="inj-block" data-open={open ? "" : undefined} data-unlit={b.lit ? undefined : ""}>
                {renderBlockHead({
                  open, lit: b.lit, kind: b.kind, name: b.lit ? b.name : `${b.name}（灭）`,
                  onToggle: () => setOpenBlock(open ? null : b.id),
                  right: <span className="inj-slot">{meta.label} #{b.depth}</span>,
                })}
                {open && (
                  <div className="inj-block-body">
                    {!b.lit && b.off && <div className="inj-state" data-off="">{b.off}</div>}
                    <div className="set-note">{b.summary}</div>
                    {b.id === "preset_wenfeng" && <div className="inj-pre">{CONSTRAINT_FIELDS.map((f) => `${f.label}（${f.type}）— ${f.desc}`).join("\n")}</div>}
                    {live[b.id] != null ? <div className="inj-pre">{live[b.id]}</div> : text != null ? <div className="inj-pre">{text}</div> : null}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
