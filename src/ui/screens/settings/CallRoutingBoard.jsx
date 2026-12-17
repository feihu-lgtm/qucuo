import React, { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { CALL_GROUPS, CALL_TYPES, callRouteOf, callTypeOf, setCallRoute } from "../../../content/callTypes.js";
import { keyringOf } from "../../../content/keyring.js";
import { deferredInPerTurn, perTurnOnly } from "../../../content/perTurn.js";
import { getAiGenRecords, getAiUsageSnapshot, PROVIDERS, subscribeAiGen, subscribeAiUsage, todayUsage } from "../../entry/apiKit.js";
import "./routeBoard.css";

// 第三步 · 调用分派：每类调用先选钥匙、再从这把钥匙的型号库里挑型号（库里没有可手填），可设兜底（主选抛错时换它请一次）。
// 每行可展开看这类调用最近一次的原文（本机生成记录，含导入的存档）；只有失败记录的显示失败次数与报错。
const EXAMPLE_CHARS = 600;

function useLatestExamples() {
  const [examples, setExamples] = useState({});
  useEffect(() => {
    let alive = true;
    const load = () => {
      getAiGenRecords().then((rows) => {
        if (!alive) return;
        const latest = {};
        for (const r of rows) {
          const type = r && callTypeOf(r.route, r.label);
          if (!type) continue;
          const slot = latest[type.id] || (latest[type.id] = { ok: null, failed: null, failCount: 0 });
          if (r.ok && String(r.output || "").trim()) slot.ok = r;
          else if (!r.ok) { slot.failed = r; slot.failCount += 1; }
        }
        setExamples(latest);
      }).catch(() => {});
    };
    load();
    const off = subscribeAiGen(load);
    return () => { alive = false; off(); };
  }, []);
  return examples;
}

// 这把钥匙能挑的型号：当前默认型号、检测拉回的库、测通过的，再加这家服务商（含编程套餐）预制的型号名
function modelsOf(cfg, key) {
  if (!key) return [];
  const providerId = key.id === "main" ? cfg.provider : key.id === "small" ? cfg.smallChannel?.provider : key.provider;
  return [...new Set([key.model, ...(key.tested || []), ...(key.models || []), ...(PROVIDERS[providerId]?.models || [])].filter(Boolean))];
}

function KeySelect({ id, value, keys, onChange, allowNone = false, label }) {
  return (
    <select id={id} className="ui-input route-select" aria-label={label} value={value || ""} onChange={(e) => onChange(e.target.value)}>
      {allowNone && <option value="">不设兜底</option>}
      {keys.map((k) => <option key={k.id} value={k.id}>{k.name}{k.ready ? "" : "（未配好）"}</option>)}
    </select>
  );
}

// 型号：下拉直接从这把钥匙的型号库里挑（测通的标出来）；库里没有的选「手填型号」再打字。
const CUSTOM = "__custom__";
function ModelInput({ id, value, models, tested = [], keyModel, onChange, label }) {
  const inList = !value || models.includes(value);
  const [typing, setTyping] = useState(!inList);
  const okSet = new Set(tested);
  return (
    <>
      <select id={id} className="ui-input route-select" aria-label={label} value={typing ? CUSTOM : (value || "")}
        onChange={(e) => {
          const v = e.target.value;
          if (v === CUSTOM) { setTyping(true); return; }
          setTyping(false);
          onChange(v);
        }}>
        <option value="">沿用钥匙默认{keyModel ? `（${keyModel}）` : ""}</option>
        {models.map((m) => <option key={m} value={m}>{m}{okSet.has(m) ? "　· 测通" : ""}</option>)}
        <option value={CUSTOM}>手填型号…</option>
      </select>
      {typing && (
        <input className="ui-input route-select route-model-custom" aria-label={`${label}（手填）`} value={value || ""}
          placeholder="填服务商要求的型号名" onChange={(e) => onChange(e.target.value)} />
      )}
    </>
  );
}

function RouteRow({ cfg, type, route, keys, count, example, onChange }) {
  const [open, setOpen] = useState(false);
  const paused = perTurnOnly(cfg) && (type.calls || []).some((id) => deferredInPerTurn(id, type.id)) && type.id !== "letters";
  const key = keys.find((k) => k.id === route.key) || keys[0];
  const fbKey = route.fallback ? keys.find((k) => k.id === route.fallback.key) : null;
  const sub = paused ? "一回车一次下停用（不按回车不调用）"
    : route.key === "small" && !key?.ready ? "小钥匙没配好，暂由主钥匙兼任" : type.desc;
  return (
    <li className="route-row" data-open={open ? "" : undefined} data-changed={route.changed ? "" : undefined}>
      <div className="route-cell route-cell-name">
        <button type="button" className="route-row-name" aria-expanded={open} onClick={() => setOpen((v) => !v)}>
          <span className="route-caret" aria-hidden="true">▸</span>
          <span className="route-row-title">{type.name}</span>
        </button>
        <span className="route-row-sub">{sub}</span>
      </div>
      <div className="route-cell" data-label="钥匙">
        <KeySelect id={`route-key-${type.id}`} label={`${type.name}用哪把钥匙`} value={route.key} keys={keys} onChange={(v) => onChange({ key: v, model: "" })} />
      </div>
      <div className="route-cell" data-label="型号">
        <ModelInput key={`m-${route.key}`} id={`route-model-${type.id}`} label={`${type.name}的型号`} value={route.model} models={modelsOf(cfg, key)}
          tested={key?.tested} keyModel={key?.model} onChange={(v) => onChange({ model: v })} />
      </div>
      <div className="route-cell route-cell-fb" data-label="兜底">
        <KeySelect id={`route-fb-${type.id}`} label={`${type.name}的兜底钥匙`} value={route.fallback?.key || ""} keys={keys.filter((k) => k.id !== route.key || route.model)}
          allowNone onChange={(v) => onChange({ fallback: v ? { key: v, model: "" } : null })} />
        {route.fallback && (
          <ModelInput key={`f-${route.fallback.key}`} id={`route-fbm-${type.id}`} label={`${type.name}兜底的型号`} value={route.fallback.model} models={modelsOf(cfg, fbKey)}
            tested={fbKey?.tested} keyModel={fbKey?.model} onChange={(v) => onChange({ fallback: { ...route.fallback, model: v } })} />
        )}
      </div>
      <div className="route-cell route-cell-count" data-label="今日">{count}</div>
      <div className="route-reveal" data-open={open ? "" : undefined}>
        <div className="route-reveal-inner" inert={!open}>
          {example?.ok ? (
            <div className="route-example">
              <span className="route-example-meta">实例 · {example.ok.clock || ""}{example.ok.place ? ` · ${example.ok.place}` : ""}</span>
              <p>{String(example.ok.output).slice(0, EXAMPLE_CHARS)}{String(example.ok.output).length > EXAMPLE_CHARS ? "……" : ""}</p>
            </div>
          ) : example?.failed ? (
            <div className="route-example" data-failed="">
              <span className="route-example-meta">有 {example.failCount} 次记录，都失败了 · {example.failed.clock || ""}</span>
              <p>{String(example.failed.error || "（没有留下报错原文）").slice(0, EXAMPLE_CHARS)}</p>
            </div>
          ) : (
            <div className="route-hint">还没有这类调用的记录。</div>
          )}
        </div>
      </div>
    </li>
  );
}

export default function CallRoutingBoard({ cfg, patch }) {
  const usage = useSyncExternalStore(subscribeAiUsage, getAiUsageSnapshot, getAiUsageSnapshot);
  const examples = useLatestExamples();
  const today = todayUsage(usage);
  const keys = keyringOf(cfg);
  const routes = useMemo(() => Object.fromEntries(CALL_TYPES.map((t) => [t.id, callRouteOf(t.id, cfg)])), [cfg]);
  const change = (typeId, p) => patch({ callRouting: setCallRoute(cfg.callRouting, typeId, p) });
  const allMain = () => patch({ callRouting: Object.fromEntries(CALL_TYPES.map((t) => [t.id, { key: "main" }])) });
  const changed = CALL_TYPES.some((t) => routes[t.id].changed);

  return (
    <div className="route-board">
      <div className="route-board-top">
        <p className="route-board-lead">每类调用先选钥匙，再选型号。主选限额、报错或超时时改用兜底，只换一次；已经吐出字的不换。{perTurnOnly(cfg) ? "眼下是「一回车一次」：地图预跑、端详、备料、日总结、人物主动来信、润色短句都停用。" : ""}</p>
        <div className="route-presets" role="group" aria-label="一键分派">
          <button type="button" className="route-preset" aria-pressed={!changed} onClick={() => patch({ callRouting: {} })}>出厂分派</button>
          <button type="button" className="route-preset" onClick={allMain}>全用主钥匙</button>
        </div>
      </div>
      <div className="route-head" aria-hidden="true">
        <span>类别</span><span>钥匙</span><span>型号</span><span>兜底</span><span>今日</span>
      </div>
      {CALL_GROUPS.map((g) => (
        <section key={g.id} className="route-group" aria-label={g.name}>
          <h3 className="route-group-name">{g.name}</h3>
          <ul className="route-list">
            {CALL_TYPES.filter((t) => t.group === g.id).map((t) => (
              <RouteRow key={t.id} cfg={cfg} type={t} route={routes[t.id]} keys={keys} count={today.types?.[t.id] || 0}
                example={examples[t.id]} onChange={(p) => change(t.id, p)} />
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
