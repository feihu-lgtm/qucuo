// 备餐下拉面板（起灶统一 W2-2 · QZ-3.2 + QZ-3.4）：
//   ① 营业上席（及通用上菜去处）：菜库选菜 + 可选酒水，按去处校验 maxFood / wineRule，
//      调用 serveRules 结算并展示 ⟦心愿⟧ 对味与踢馆认栽反馈；
//   ② 余味 3+1 开席与银簪定星（对接 yuweiPin.js，取代灶事簿内的旧定星展示块）。
// 零内联样式、零 emoji，颜色全取 tokens；UI 只经 store/kitchen/serveView.js 读数、经 handlers 落账。
import React, { useMemo, useState } from "react";
import {
  previewServePicks, servePanelView, stoveServeDestinationOf, validateServeSelection, yuweiGrandPreview,
} from "../../../store/kitchen/serveView.js";
import { registerStoveMenuItem, registerStovePanel } from "./stoveRegistry.js";
import { useKitchenState } from "./useKitchenMode.js";
import { kitchenSelection, useKitchenSelection } from "./kitchenSelection.js";
import "./servePanel.css";
import TierName from "../../components/TierName.jsx";
import { dishTierOf, tierNameOf, tierOfQuality } from "../../../domain/data/items/tierNames.js";

const WINE_RULE_LABELS = {
  none: "不可配酒",
  optional: "可选配酒",
  required: "必配酒水",
};

function ServeTab({ state, view, destination, handlers, onDone }) {
  const globalGuest = useKitchenSelection((s) => s.guest);
  const [selectedSeqs, setSelectedSeqs] = useState(() => {
    const seq = kitchenSelection.getState().serveSeq;
    return seq == null ? [] : [seq];
  });
  const [selectedWine, setSelectedWine] = useState("");
  const [feedback, setFeedback] = useState(null);

  const activeGuest = view.guests.some((g) => g.name === globalGuest)
    ? globalGuest
    : (view.guests[0]?.name || "");
  const guestInfo = view.guests.find((g) => g.name === activeGuest) || null;

  const { maxFood, wineRule, label } = view.destination;
  const activeSeqs = useMemo(
    () => selectedSeqs.filter((seq) => view.dishes.some((d) => d.seq === seq)).slice(0, maxFood),
    [selectedSeqs, view.dishes, maxFood],
  );
  const effectiveWine = wineRule === "none" || !view.wines.some((w) => w.name === selectedWine) ? "" : selectedWine;

  const picks = useMemo(() => activeSeqs.map((seq, idx) => ({
    seq,
    guest: activeGuest,
    ...(idx === 0 && effectiveWine ? { wine: effectiveWine } : {}),
  })), [activeSeqs, activeGuest, effectiveWine]);

  const checkDestination = useMemo(() => (
    destination || { ...view.destination, settle: () => ({ changes: {}, logs: [] }) }
  ), [destination, view.destination]);

  const validation = useMemo(
    () => validateServeSelection(checkDestination, picks, state),
    [checkDestination, picks, state],
  );
  const previews = useMemo(
    () => (activeGuest ? previewServePicks(state, picks) : []),
    [state, picks, activeGuest],
  );

  const toggleDish = (seq) => {
    setSelectedSeqs((prev) => {
      const current = prev.filter((s) => view.dishes.some((d) => d.seq === s)).slice(0, maxFood);
      if (current.includes(seq)) return current.filter((s) => s !== seq);
      if (current.length >= maxFood) return maxFood === 1 ? [seq] : current;
      return [...current, seq];
    });
  };

  const submitServe = () => {
    if (!validation.ok) return;
    if (typeof handlers?.handleServeDishes !== "function") {
      setFeedback({ tone: "err", lines: ["这口灶暂时接不上备餐，请收起面板再试。"] });
      return;
    }
    const res = handlers?.handleServeDishes?.(picks, destination);
    if (res?.logs?.length) {
      const hasErr = res.logs.some((l) => l.t === "err");
      setFeedback({ tone: hasErr ? "err" : "ok", lines: res.logs.map((l) => l.text.trim()) });
      if (!hasErr) {
        setSelectedSeqs([]);
        setSelectedWine("");
        kitchenSelection.getState().set({ serveSeq: null });
      }
    } else if (res?.refuse || res?.refused || res?.ok === false) {
      setFeedback({ tone: "err", lines: [res.refuse || res.refused || "这道菜暂时端不上席，请重选。"] });
    } else if (res && onDone) {
      onDone();
    }
  };

  const submitConcede = (chef) => {
    const res = handlers?.handleDuelConcede?.(chef);
    if (res?.logs?.length) {
      const hasErr = res.logs.some((l) => l.t === "err");
      setFeedback({ tone: hasErr ? "err" : "ok", lines: res.logs.map((l) => l.text.trim()) });
    }
  };

  return (
    <div className="sp-wrap">
      <div className="sp-meta">
        <span className="sp-badge" data-tone="accent">{label}</span>
        <span className="sp-badge">至多 {maxFood} 道菜</span>
        <span className="sp-badge" data-tone={wineRule === "required" ? "warn" : undefined}>
          {WINE_RULE_LABELS[wineRule] || "可选配酒"}
        </span>
      </div>

      {view.destination.key === "stoveOpen" && (
        <section className="km-sec" aria-label="选座上客">
          <h3 className="km-sec-label">
            在座食客
            <span className="km-sec-sub">{view.guests.length} 位</span>
          </h3>
          {view.guests.length === 0 && <p className="km-empty">眼下没有客人在座。</p>}
          <div className="sp-guests">
            {view.guests.map((g) => (
              <button
                type="button"
                key={g.name}
                className="sp-guest-btn"
                aria-pressed={g.name === activeGuest}
                onClick={() => kitchenSelection.getState().set({ guest: g.name })}
              >
                {g.name}
                <span className="km-dim"> · {g.favor === null ? "初见" : `好感 ${g.favor}`}</span>
              </button>
            ))}
          </div>
          {guestInfo?.wish && (
            <div className="km-wish" data-testid="serve-guest-wish">
              ⟦心愿: {guestInfo.wish}⟧
            </div>
          )}
        </section>
      )}

      <section className="km-sec" aria-label="菜库选菜">
        <h3 className="km-sec-label">
          菜库选菜
          <span className="km-sec-sub">已选 {activeSeqs.length} / {maxFood}</span>
        </h3>
        {activeSeqs.length >= maxFood && <p className="km-note">{maxFood === 1 ? "点另一道菜即可换菜。" : "已选满，先取消一道再换菜。"}</p>}
        {view.dishes.length === 0 && <p className="km-empty">菜库空着，先去主厨面板炒几道菜。</p>}
        <div className="km-grid">
          {view.dishes.map((d) => {
            const on = activeSeqs.includes(d.seq);
            const capped = !on && maxFood > 1 && activeSeqs.length >= maxFood;
            return (
              <button
                type="button"
                key={d.seq}
                className="km-cell"
                data-on={on}
                aria-pressed={on}
                disabled={capped}
                onClick={() => toggleDish(d.seq)}
              >
                {d.name || "无名菜"}
                <small>
                  {d.line} · {d.portions} 份 · 底分 {Math.round(d.base)}
                  {d.techniqueId ? ` · ${d.techniqueId}` : ""}
                </small>
              </button>
            );
          })}
        </div>
      </section>

      {wineRule !== "none" && (
        <section className="km-sec" aria-label="可选酒水">
          <h3 className="km-sec-label">
            配酒
            <span className="km-sec-sub">{WINE_RULE_LABELS[wineRule]}</span>
          </h3>
          {view.wines.length === 0 ? (
            <p className="km-empty">背包里没有酒水。</p>
          ) : (
            <label className="km-field">
              席上酒水
              <select
                className="km-select"
                aria-label="席上酒水"
                value={effectiveWine}
                onChange={(e) => setSelectedWine(e.target.value)}
              >
                <option value="">{wineRule === "required" ? "请选一壶酒" : "不配酒"}</option>
                {view.wines.map((w) => (
                  <option key={`${w.index}-${w.name}`} value={w.name}>
                    {w.name}（{tierNameOf("ingredient", tierOfQuality(w.quality))}{w.isRiceWine ? " · 米酒" : ""}）
                  </option>
                ))}
              </select>
            </label>
          )}
        </section>
      )}

      {previews.length > 0 && (
        <section className="km-sec" aria-label="上菜预演">
          <h3 className="km-sec-label">评分预演</h3>
          {previews.map((p) => (
            <div key={`${p.seq}-${p.guest}`} className="km-row">
              <div className="km-row-h">
                <span>{p.dish} → {p.guest}</span>
                <span className="km-gold">实评 {p.score}（<TierName tier={dishTierOf(p.band)?.tier ?? 0} mark={dishTierOf(p.band)?.tier === 5 ? "✶" : null}>{dishTierOf(p.band)?.name || p.band}</TierName>）</span>
              </div>
              <div className="km-sub">
                收银 {p.pay} 两 · 好感 +{p.favor}
                {p.wishHit ? ` · 心愿对味 +${p.wishBonus}` : ""}
                {p.wine ? ` · 配${p.wine} +${p.wineBonus}` : ""}
              </div>
            </div>
          ))}
        </section>
      )}

      <div className="sp-action-dock">
        <button
          type="button"
          className="km-btn"
          data-variant="primary"
          disabled={!validation.ok}
          onClick={submitServe}
        >
          端菜上席
        </button>
        {!validation.ok && validation.reason && <p className="km-note">{validation.reason}</p>}
      </div>

      {feedback && (
        <div className="sp-feedback" data-tone={feedback.tone} role="status">
          {feedback.lines.map((line, i) => <div key={i}>{line}</div>)}
        </div>
      )}

      {(view.concedeCandidates.length > 0 || view.concededChefs.length > 0) && (
        <section className="km-sec" aria-label="踢馆认栽">
          <h3 className="km-sec-label">
            踢馆认栽
            <span className="km-sec-sub">待收 {view.concedeCandidates.length} 位</span>
          </h3>
          {view.concedeCandidates.map((c) => (
            <div key={c.chef.key} className="sp-concede-row">
              <div>
                <div className="km-name">{c.chef.name}</div>
                <div className="km-sub">
                  赔 {c.pay} 两{c.drop ? ` · 看家料「${c.drop}」` : ""} · 常客好感 +{c.favor}
                </div>
              </div>
              <button
                type="button"
                className="km-btn"
                onClick={() => submitConcede(c.chef)}
              >
                收下认栽
              </button>
            </div>
          ))}
          {view.concededChefs.map((c) => (
            <div key={c.key} className="km-row km-row-h">
              <span>{c.name}</span>
              <span className="km-good">已认栽 · 常客</span>
            </div>
          ))}
        </section>
      )}

      {view.roundLog.length > 0 && (
        <section className="km-sec" aria-label="本轮上菜记录">
          <h3 className="km-sec-label">本轮上菜记录</h3>
          {view.roundLog.slice(-5).reverse().map((r, i) => (
            <div key={`${r.seq}-${r.guest}-${i}`} className="km-row km-row-h">
              <span>「{r.dish}」→ {r.guest}{r.wishBonus ? `（心愿 +${r.wishBonus}）` : ""}</span>
              <span className="km-dim">{r.score} 分 · <TierName tier={dishTierOf(r.band)?.tier ?? 0}>{dishTierOf(r.band)?.name || r.band}</TierName> · +{r.pay} 两</span>
            </div>
          ))}
        </section>
      )}
    </div>
  );
}

function YuweiTab({ view, handlers }) {
  const [dishSeqs, setDishSeqs] = useState([]);
  const [wineIdx, setWineIdx] = useState("");
  const [feedback, setFeedback] = useState(null);

  const pickedDishes = useMemo(
    () => dishSeqs.map((seq) => view.dishes.find((d) => d.seq === seq)).filter(Boolean).slice(0, 3),
    [dishSeqs, view.dishes],
  );
  const pickedWine = useMemo(() => {
    if (wineIdx === "") return null;
    const idx = Number(wineIdx);
    return view.wines.find((w) => w.index === idx) || null;
  }, [wineIdx, view.wines]);

  const preview = useMemo(
    () => yuweiGrandPreview(pickedDishes, pickedWine?.item || null),
    [pickedDishes, pickedWine],
  );

  const toggleDish = (seq) => {
    setDishSeqs((prev) => {
      const current = prev.filter((s) => view.dishes.some((d) => d.seq === s)).slice(0, 3);
      if (current.includes(seq)) return current.filter((s) => s !== seq);
      if (current.length >= 3) return current;
      return [...current, seq];
    });
  };

  const blockReason = !view.atStove
    ? "人不在灶前"
    : !preview.complete
      ? `缺${preview.missing.join("、")}，四线凑齐才判星`
      : !preview.verdict
        ? "四线均分未到 75 分线，暂不够簪星"
        : null;

  const submitGrand = () => {
    if (blockReason) return;
    const res = handlers?.handleYuweiGrandServe?.({
      dishSeqs: pickedDishes.map((d) => d.seq),
      wineIndex: pickedWine.index,
    });
    if (res?.logs?.length) {
      const hasErr = res.logs.some((l) => l.t === "err");
      setFeedback({ tone: hasErr ? "err" : "ok", lines: res.logs.map((l) => l.text.trim()) });
      if (!hasErr) {
        setDishSeqs([]);
        setWineIdx("");
      }
    }
  };

  return (
    <div className="sp-wrap">
      <section className="km-sec" aria-label="余味鱼尾银簪">
        <h3 className="km-sec-label">
          鱼尾银簪 · 定星账
          <span className="km-gold">{view.yuwei.tierLabel}</span>
        </h3>
        <div className="sp-lines">
          {preview.lines.map((l) => (
            <div key={l.key} className="sp-line-cell">
              <span>{l.key}</span>
              <b className={l.score === null ? "km-dim" : "km-gold"}>{l.score === null ? "缺" : Math.round(l.score)}</b>
            </div>
          ))}
        </div>
        <p className="km-note">
          {preview.verdict
            ? `3+1 四线齐：均分 ${preview.verdict.avg}，够「${preview.verdict.label}」${preview.verdict.bonus ? `（米酒配甜，小吃线 +${preview.verdict.bonus}）` : ""}`
            : "3+1 开席须凑齐主菜、汤、小吃与酒水四线（各占 25%），均分 75/85/95 分别簪一至三支鱼尾银簪；只升不降。"}
        </p>
      </section>

      <section className="km-sec" aria-label="余味开席选菜">
        <h3 className="km-sec-label">
          择三菜（主菜 / 汤 / 小吃）
          <span className="km-sec-sub">已选 {pickedDishes.length} / 3</span>
        </h3>
        {view.dishes.length === 0 && <p className="km-empty">菜库空着，先做主菜、汤与小吃各一道。</p>}
        <div className="km-grid">
          {view.dishes.map((d) => {
            const on = pickedDishes.some((p) => p.seq === d.seq);
            const capped = !on && pickedDishes.length >= 3;
            return (
              <button
                type="button"
                key={d.seq}
                className="km-cell"
                data-on={on}
                aria-pressed={on}
                disabled={capped}
                onClick={() => toggleDish(d.seq)}
              >
                {d.name || "无名菜"}
                <small>
                  {d.line}{d.sweet ? " · 甜" : ""} · 底分 {Math.round(d.base)} · {d.portions} 份
                </small>
              </button>
            );
          })}
        </div>
      </section>

      <section className="km-sec" aria-label="余味开席配酒">
        <h3 className="km-sec-label">配一壶酒</h3>
        {view.wines.length === 0 ? (
          <p className="km-empty">背包里没有酒水。</p>
        ) : (
          <label className="km-field">
            席上酒水
            <select
              className="km-select"
              aria-label="余味开席酒水"
              value={wineIdx}
              onChange={(e) => setWineIdx(e.target.value)}
            >
              <option value="">请选一壶酒</option>
              {view.wines.map((w) => (
                <option key={`${w.index}-${w.name}`} value={String(w.index)}>
                  {w.name}（{tierNameOf("ingredient", tierOfQuality(w.quality))} · 酒分 {w.score}{w.isRiceWine ? " · 米酒系" : ""}）
                </option>
              ))}
            </select>
          </label>
        )}
      </section>

      <div className="sp-action-dock">
        <button
          type="button"
          className="km-btn"
          data-variant="primary"
          disabled={Boolean(blockReason)}
          onClick={submitGrand}
        >
          开席请余味定星
        </button>
        {blockReason && <p className="km-note">{blockReason}</p>}
      </div>

      {feedback && (
        <div className="sp-feedback" data-tone={feedback.tone} role="status">
          {feedback.lines.map((line, i) => <div key={i}>{line}</div>)}
        </div>
      )}

      {view.yuwei.pinned.length > 0 && (
        <section className="km-sec" aria-label="历次簪星">
          <h3 className="km-sec-label">历次簪星</h3>
          {view.yuwei.pinned.map((pin, i) => (
            <div key={`${pin.day}-${pin.tier}-${i}`} className="km-sub">
              第 {pin.day} 日簪第 {pin.tier} 星 · 均分 {Math.round(pin.avg)}
            </div>
          ))}
        </section>
      )}
    </div>
  );
}

export function ServePanel({ ctx, onDone, destination: given }) {
  const state = useKitchenState();
  // 没指定去处时按灶前场合取默认：野炊是篝火分食，其余是营业上席
  const destination = useMemo(() => given || stoveServeDestinationOf(state), [given, state]);
  const view = useMemo(() => servePanelView(state, destination), [state, destination]);
  const [tab, setTab] = useState("serve");

  return (
    <div className="sp-wrap" data-testid="serve-panel">
      <div className="sp-tabs" role="tablist" aria-label="备餐分栏">
        <button
          type="button"
          role="tab"
          className="sp-tab"
          aria-selected={tab === "serve"}
          onClick={() => setTab("serve")}
        >
          {view.destination.label}
        </button>
        <button
          type="button"
          role="tab"
          className="sp-tab"
          aria-selected={tab === "yuwei"}
          onClick={() => setTab("yuwei")}
        >
          余味 3+1 开席
        </button>
      </div>
      {tab === "serve" ? (
        <ServeTab
          state={state}
          view={view}
          destination={destination}
          handlers={ctx?.handlers}
          onDone={onDone}
        />
      ) : (
        <YuweiTab view={view} handlers={ctx?.handlers} />
      )}
    </div>
  );
}

export const SERVE_MENU_ITEM = Object.freeze({
  key: "serve",
  label: "备餐",
  order: 20,
  hotkey: "S",
  panel: "serve",
  enabledOf: (ctx) => (ctx?.view?.guests?.length ? true : "眼下没有客人在座"),
});

export function registerServePanel() {
  registerStovePanel("serve", ServePanel);
  registerStoveMenuItem(SERVE_MENU_ITEM);
}
