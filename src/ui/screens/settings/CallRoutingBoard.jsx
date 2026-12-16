import React, { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { CALL_GROUPS, CALL_TYPES, callRouteOf, callTypeOf, setCallRoute } from "../../../content/callTypes.js";
import { smallChannelOf, smallChannelReady } from "../../../content/smallChannel.js";
import { getApiModel } from "../../../content/apiModel.js";
import { getAiUsageSnapshot, subscribeAiUsage, todayUsage } from "../../../infra/aiUsage.js";
import { getAiGenRecords, subscribeAiGen } from "../../../infra/turnMonitor.js";
import "./routeBoard.css";

// 调用分派：每类调用走主模型还是小模型、可指定型号；展开一行看一段这类调用最近一次的原文（取自本机生成记录，
// 导入的存档也在里面）。整块默认收起，收起时只露一行摘要。
const EXAMPLE_CHARS = 600;

function useLatestExamples(open) {
  const [examples, setExamples] = useState({});
  useEffect(() => {
    if (!open) return undefined;
    let alive = true;
    const load = () => {
      getAiGenRecords().then((rows) => {
        if (!alive) return;
        // 每类留最近一次成功的原文；只有失败记录的类留最近一次失败与失败次数（记录按时间先后排，后来的覆盖前面的）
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
  }, [open]);
  return examples;
}

function RouteRow({ type, route, count, example, mainModel, smallModel, smallReady, onChange }) {
  const [open, setOpen] = useState(false);
  const channelModel = route.channel === "small" ? (smallReady ? smallModel : mainModel) : mainModel;
  return (
    <li className="route-row" data-open={open ? "" : undefined} data-changed={route.changed ? "" : undefined}>
      <div className="route-row-main">
        <button type="button" className="route-row-name" aria-expanded={open} onClick={() => setOpen((v) => !v)}>
          <span className="route-caret" aria-hidden="true">▸</span>{type.name}
        </button>
        <span className="route-row-count">{count ? `今日 ${count}` : ""}</span>
        <div className="route-switch" role="group" aria-label={`${type.name}用哪个模型`}>
          {[["main", "主"], ["small", "小"]].map(([id, label]) => (
            <button key={id} type="button" data-ch={id} aria-pressed={route.channel === id} onClick={() => onChange({ channel: id })}>{label}</button>
          ))}
        </div>
      </div>
      {open && (
        <div className="route-row-body">
          <div className="route-desc">{type.desc}</div>
          <label className="route-model">
            <span>型号</span>
            <input className="ui-input" value={route.model} placeholder={`沿用 ${channelModel || "渠道默认"}`}
              onChange={(e) => onChange({ model: e.target.value })} />
          </label>
          {route.channel === "small" && !smallReady && <div className="route-hint">小模型渠道还没配好，这类调用暂由主模型兼任。</div>}
          {example?.ok ? (
            <details className="route-example">
              <summary>实例 · {example.ok.clock || ""}{example.ok.place ? ` · ${example.ok.place}` : ""}</summary>
              <p>{String(example.ok.output).slice(0, EXAMPLE_CHARS)}{String(example.ok.output).length > EXAMPLE_CHARS ? "……" : ""}</p>
            </details>
          ) : example?.failed ? (
            <details className="route-example" data-failed="">
              <summary>有 {example.failCount} 次记录，都失败了 · {example.failed.clock || ""}</summary>
              <p>{String(example.failed.error || "（没有留下报错原文）").slice(0, EXAMPLE_CHARS)}</p>
            </details>
          ) : (
            <div className="route-hint">还没有这类调用的记录。</div>
          )}
        </div>
      )}
    </li>
  );
}

export default function CallRoutingBoard({ cfg, patch }) {
  const [open, setOpen] = useState(false);
  const usage = useSyncExternalStore(subscribeAiUsage, getAiUsageSnapshot, getAiUsageSnapshot);
  const examples = useLatestExamples(open);
  const today = todayUsage(usage);
  const smallReady = smallChannelReady(cfg);
  const mainModel = getApiModel(cfg) || "";
  const smallModel = smallChannelOf(cfg).model || "";
  const routes = useMemo(() => Object.fromEntries(CALL_TYPES.map((t) => [t.id, callRouteOf(t.id, cfg)])), [cfg]);
  const smallCount = CALL_TYPES.filter((t) => routes[t.id].channel === "small").length;
  const changed = CALL_TYPES.some((t) => routes[t.id].changed);
  const change = (typeId, p) => patch({ callRouting: setCallRoute(cfg.callRouting, typeId, { ...routes[typeId], ...p }) });

  return (
    <section className="api-card route-board" data-open={open ? "" : undefined}>
      <button type="button" className="route-board-head" aria-expanded={open} onClick={() => setOpen((v) => !v)}>
        <span className="route-caret" aria-hidden="true">▸</span>
        <span className="route-board-title">调用分派</span>
        <span className="route-board-sum">{CALL_TYPES.length} 类 · 主模型 {CALL_TYPES.length - smallCount} · 小模型 {smallCount}{changed ? " · 已改动" : ""}</span>
      </button>
      {open && (
        <div className="route-board-body">
          <p className="route-board-lead">正文默认用主模型，判断与后台默认用小模型。展开一行可指定型号、看一段实例。</p>
          {!smallReady && <p className="route-hint">还没配小模型渠道：标「小」的调用目前都由主模型兼任。</p>}
          {CALL_GROUPS.map((g) => (
            <div key={g.id} className="route-group">
              <div className="route-group-name">{g.name}</div>
              <ul className="route-list">
                {CALL_TYPES.filter((t) => t.group === g.id).map((t) => (
                  <RouteRow key={t.id} type={t} route={routes[t.id]} count={today.types?.[t.id] || 0} example={examples[t.id]}
                    mainModel={mainModel} smallModel={smallModel} smallReady={smallReady} onChange={(p) => change(t.id, p)} />
                ))}
              </ul>
            </div>
          ))}
          {changed && (
            <button type="button" className="route-reset" onClick={() => patch({ callRouting: {} })}>全部恢复出厂分派</button>
          )}
        </div>
      )}
    </section>
  );
}
