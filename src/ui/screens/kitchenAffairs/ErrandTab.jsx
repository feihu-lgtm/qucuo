// COOK-7/8 · QZ-7.3 灶事簿 · 请厨差事与围炉夜话（纯展示，喂 errandView 一帧即可渲染、可单测）。
// 接单 → 筹备三道 → 上席交付（支持统一菜库拣菜走上菜去处、亲手现做或苏唐全包代劳）→ 复命领赏；
// 零内联样式、零 emoji，不直连 domain/rules，全部文案与判门取自 errandView。
import React, { useMemo, useState } from "react";
import { ERRAND_DISHES, ZAOWANG_REP_MULT } from "../../../store/kitchenAffairsView.js";
import { tierNameOf, tierOfQuality } from "../../../domain/data/items/tierNames.js";

function Act({ label, block, onClick, primary = false }) {
  return (
    <span className="ka-act">
      <button type="button" className="ka-btn" data-variant={primary ? "primary" : undefined} disabled={Boolean(block)} onClick={onClick}>{label}</button>
      {block && <small className="ka-dim">{block}</small>}
    </span>
  );
}

const STEPS = [["take", "接单"], ["prepare", "筹备三道"], ["deliver", "上席交付"], ["report", "复命领赏"]];
// 步骤态：接单一律已过；当前步之前已过，当前步高亮，其后未到。
const phaseOf = (key, at) => {
  const i = STEPS.findIndex((s) => s[0] === key);
  return key === "take" || i < at ? "done" : i === at ? "current" : "upcoming";
};
const placeOf = (c) => `${c.district}${c.inner ? `·${c.inner}` : ""}`;

function DishStoreDeliver({ c, onFood, onErrandServe }) {
  const [selectedSeqs, setSelectedSeqs] = useState([]);
  const [selectedWine, setSelectedWine] = useState("");
  const [feedback, setFeedback] = useState(null);

  const dishes = useMemo(() => (Array.isArray(c.dishStore) ? c.dishStore : []), [c.dishStore]);
  const wines = useMemo(() => (Array.isArray(c.wines) ? c.wines : []), [c.wines]);
  const maxFood = c.destination?.maxFood || ERRAND_DISHES;
  const wineRule = c.destination?.wineRule || (c.strict ? "none" : "required");

  const activeSeqs = useMemo(() => {
    const counts = new Map();
    const out = [];
    for (const seq of selectedSeqs) {
      const d = dishes.find((x) => x.seq === seq);
      if (!d) continue;
      const used = (counts.get(seq) || 0) + 1;
      if (used > (d.portions || 1)) continue;
      counts.set(seq, used);
      out.push(seq);
      if (out.length >= maxFood) break;
    }
    return out;
  }, [selectedSeqs, dishes, maxFood]);

  const effectiveWine = wineRule === "none" ? "" : (wines.some((w) => w.name === selectedWine) ? selectedWine : "");

  const usedCountOf = (seq) => activeSeqs.filter((s) => s === seq).length;

  const toggleDish = (d) => {
    setSelectedSeqs((prev) => {
      const curUsed = prev.filter((s) => s === d.seq).length;
      if (curUsed > 0 && ((d.portions || 1) <= 1 || curUsed >= (d.portions || 1) || prev.length >= maxFood)) {
        const idx = prev.lastIndexOf(d.seq);
        return idx >= 0 ? [...prev.slice(0, idx), ...prev.slice(idx + 1)] : prev;
      }
      if (prev.length >= maxFood) return prev;
      return [...prev, d.seq];
    });
  };

  const blockReason = c.deliverStoreBlock
    || (activeSeqs.length < maxFood ? `再从菜库拣 ${maxFood - activeSeqs.length} 道菜即可上席` : null)
    || (wineRule === "required" && !effectiveWine ? "请先拣一壶席酒再端菜" : null);

  const submitStoreDeliver = () => {
    if (blockReason) return;
    const picks = activeSeqs.map((seq, idx) => ({
      seq,
      ...(idx === 0 && effectiveWine ? { wine: effectiveWine } : {}),
    }));
    const res = onErrandServe
      ? onErrandServe(picks)
      : onFood?.("errandDeliver", { delegate: false, picks });
    if (res?.logs?.length) {
      const hasErr = res.logs.some((l) => l.t === "err");
      setFeedback({ tone: hasErr ? "err" : "ok", lines: res.logs.map((l) => l.text.trim()) });
      if (!hasErr) {
        setSelectedSeqs([]);
        setSelectedWine("");
      }
    }
  };

  if (!dishes.length) return null;

  return (
    <div className="ka-preview" aria-label="菜库备餐交差">
      <div className="ka-row-h">
        <span>{c.destination?.label || "请厨差事上席"} · 菜库拣菜</span>
        <span className="ka-dim">已选 {activeSeqs.length} / {maxFood} · {wineRule === "none" ? "素席免酒" : "必配一壶酒"}</span>
      </div>
      <div className="ka-dishes">
        {dishes.map((d) => {
          const used = usedCountOf(d.seq);
          const on = used > 0;
          const maxed = activeSeqs.length >= maxFood && !on;
          return (
            <button
              type="button"
              key={d.seq}
              className="ka-recipe"
              data-ready="true"
              aria-pressed={on}
              disabled={maxed}
              onClick={() => toggleDish(d)}
            >
              {d.name || "无名菜"}{used > 1 ? ` ×${used}` : ""}
              <small>底分 {Math.round(d.base || 0)} · {d.portions || 1} 份{d.techniqueId ? ` · ${d.techniqueId}` : ""}</small>
            </button>
          );
        })}
      </div>
      {wineRule === "required" && (
        <div className="ka-line">
          <label className="ka-sub">
            席上配酒：
            <select
              className="ka-select"
              aria-label="差事配酒"
              value={effectiveWine}
              onChange={(e) => setSelectedWine(e.target.value)}
            >
              <option value="">请选一壶酒</option>
              {wines.map((w) => (
                <option key={`${w.index}-${w.name}`} value={w.name}>
                  {w.name}（{tierNameOf("ingredient", tierOfQuality(w.quality))}）
                </option>
              ))}
            </select>
          </label>
        </div>
      )}
      <div className="ka-line">
        <Act label="端菜交差" block={blockReason} onClick={submitStoreDeliver} primary />
        {activeSeqs.length > 0 && (
          <button type="button" className="ka-link" onClick={() => setSelectedSeqs([])}>清空已选</button>
        )}
      </div>
      {feedback && (
        <div className="ka-feedback" data-tone={feedback.tone} role="status">
          {feedback.lines.map((line, i) => <div key={i}>{line}</div>)}
        </div>
      )}
    </div>
  );
}

function CurrentErrand({ c, suTangProxy, onFood, onErrandServe }) {
  const at = STEPS.findIndex(([k]) => k === c.step);
  return (
    <section className="ka-sec" aria-label="手上的差事">
      <h3 className="ka-sec-label">手上的差事 · {c.kind}<span>{c.npcName}{c.strict ? " · 全席忌荤酒" : ""}</span></h3>
      <div className="ka-steps">{STEPS.map(step => <span key={step[0]} className="ka-step" data-phase={phaseOf(step[0], at)}>{step[1]}</span>)}</div>
      {c.orderCopy && <p className="ka-note">{c.orderCopy.orderLine}</p>}
      <div className="ka-sub">在{placeOf(c)}亲手做的菜：{c.made.length} / {c.need}{c.made.length ? `（${c.made.map((d) => `${d.name} ${d.score}`).join("、")}）` : ""}</div>
      {c.step === "prepare" && <p className="ka-note">到{placeOf(c)}的灶上亲手做满 {ERRAND_DISHES} 道菜（或入统一菜库备好），三菜之外{c.strict ? "不上酒" : "还要一壶酒"}。</p>}
      {c.step !== "report" && (
        <>
          <DishStoreDeliver c={c} onFood={onFood} onErrandServe={onErrandServe} />
          <div className="ka-line">
            <Act label="自己上席" block={c.deliverSelf} onClick={() => onFood?.("errandDeliver", { delegate: false })} primary={!c.dishStore?.length} />
            <Act label="苏唐全包代劳" block={suTangProxy ? c.deliverSuTang : "苏唐全包未解锁或不在灶边"} onClick={() => onFood?.("errandDeliver", { delegate: true })} />
          </div>
        </>
      )}
      {c.delivered && (
        <div className="ka-sub">
          已上席：均分 {Math.round(c.delivered.avg)}{c.delivered.offendedNames?.length ? `，${c.delivered.offendedNames.join("、")}犯了忌口` : ""}
          {c.deliverCopy ? ` · ${c.deliverCopy.summary}` : ""}
        </div>
      )}
      {c.rewardCopy && <p className="ka-note">{c.rewardCopy.verdict}</p>}
      {c.step === "report" && <Act label="回去复命" block={c.report} onClick={() => onFood?.("errandReport", {})} primary />}
    </section>
  );
}

function ErrandTab({ view, onFood, onErrandServe }) {
  return (
    <div className="ka-tab">
      {view.current
        ? <CurrentErrand c={view.current} suTangProxy={view.suTangProxy} onFood={onFood} onErrandServe={onErrandServe} />
        : (
          <section className="ka-sec" aria-label="请厨差事板">
            <h3 className="ka-sec-label">请厨差事板 · 每位发布者每周一单<span>{view.board.length} 单</span></h3>
            {view.board.length === 0 && <p className="ka-dim">这一周的差事都接过了。</p>}
            {view.board.map(e => (
              <div key={e.id} className="ka-errand">
                <div className="ka-row-h"><span>{e.kind} · {e.npcName}</span><span className="ka-dim">{e.pointer ? "红白喜事指引" : `酬 ${e.pay} 两`}{e.strict ? " · 全席忌荤酒" : ""}</span></div>
                <div className="ka-sub">{e.pointer ? `${e.host || "主家"}在${e.district}办盛事——去席上掌勺走宴事三巡` : `${e.district}${e.inner ? `·${e.inner}` : ""}`}</div>
                {e.orderCopy && <div className="ka-dim">{e.orderCopy.orderLine}</div>}
                {!e.pointer && <Act label="当面接单" block={e.block} onClick={() => onFood?.("errandTake", { errandId: e.id })} />}
              </div>
            ))}
          </section>
        )}
      <section className="ka-sec" aria-label="帮手">
        <h3 className="ka-sec-label">帮手</h3>
        <div className="ka-sub">{view.zaowang ? `灶王称号在身：复命声誉 ×${ZAOWANG_REP_MULT}` : "集齐十八口锅得灶王称号，复命声誉再加两成"}</div>
        <div className="ka-sub">{view.suTangProxy ? "苏唐全包已解锁：料够时可由她代做三道上席" : "苏唐好感到 40、人在灶边，才接得了全包"}</div>
        <div className="ka-sub">点将明日 {view.draft.length} / {view.draftCap}{view.draft.length ? `：${view.draft.join("、")}` : ""}{view.kitchenActive ? "（在天地栏「食客」面点将）" : "（开灶驻灶后在天地栏「食客」面点将）"}</div>
      </section>
      <section className="ka-sec" aria-label="围炉夜话">
        <h3 className="ka-sec-label">围炉夜话 · 打烊后邀熟人<span>已听 {view.fireside.toldCount} 条</span></h3>
        <p className="ka-note">今日在此灶亲手出的菜合口味、壶里有蓝品以上的好酒，熟人话匣子才打得开：锅具下落与黑市秘货。</p>
        <Act label="围炉" block={view.fireside.block} onClick={() => onFood?.("fireside", {})} primary />
        {view.fireside.last.map(c => (
          <div key={c.id} className="ka-clue">{c.type === "锅具下落" ? `锅具「${c.name}」（${tierNameOf("misc", tierOfQuality(c.quality))}）：${c.place}，${c.how}` : `黑市秘货「${c.name}」：${c.place}，要价 ${c.price} 两`}</div>
        ))}
      </section>
    </div>
  );
}

export { ErrandTab };
