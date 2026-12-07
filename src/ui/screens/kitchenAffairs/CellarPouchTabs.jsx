// COOK-7/8 灶事簿 · 溪边酒窖与食材袋两页（纯展示，喂 store/kitchenAffairsView 一帧即可渲染、可单测）。
// 夜色精修：细线选项、SVG 熟成细条（零内联 style）、新鲜度三档语义色标（新鲜 / 临期 / 发馊）。
import React, { useState } from "react";
import {
  CELLAR_BASES, CELLAR_QUS, DISTILLER_ITEM, NEIGONG_INSTANT_RICEWINE, OVERDUE_DEGRADE_DAYS, OVERDUE_SPOIL_DAYS, cellarView,
} from "../../../store/kitchenAffairsView.js";

function Bar({ value, tone }) {
  const pct = Math.max(0, Math.min(100, Math.round((Number(value) || 0) * 100)));
  return (
    <svg className="ka-bar" data-tone={tone} viewBox="0 0 100 3" preserveAspectRatio="none" aria-hidden="true">
      <rect className="ka-bar-track" width="100" height="3" />
      <rect className="ka-bar-fill" width={pct} height="3" />
    </svg>
  );
}

function Act({ label, block, onClick, primary = false }) {
  return (
    <span className="ka-act">
      <button type="button" className="ka-btn" data-variant={primary ? "primary" : undefined} disabled={Boolean(block)} onClick={onClick}>{label}</button>
      {block && <small className="ka-dim">{block}</small>}
    </span>
  );
}

function Opts({ label, options, value, onPick }) {
  return (
    <div className="ka-row">
      <span className="ka-label">{label}</span>
      <span className="ka-opts">
        {options.map(o => <button type="button" key={o} className="ka-op" aria-pressed={o === value} data-on={o === value} onClick={() => onPick(o)}>{o}</button>)}
      </span>
    </div>
  );
}

const TANK_STATUS = { brewing: "熟成中", ready: "到期可起", degraded: "逾期降质", spoiled: "已酸败" };

function CellarTab({ state, onCellar }) {
  const [pick, setPick] = useState({ base: CELLAR_BASES[0], qu: CELLAR_QUS[0], distilled: false });
  const v = cellarView(state, pick);
  const p = v.preview;
  return (
    <div className="ka-tab">
      <section className="ka-sec" aria-label="下坛">
        <h3 className="ka-sec-label">下坛 · 选基底、酒曲与蒸馏<span>{v.here ? "溪边小屋灶房 · 酒窖在后头" : "须站在溪边小屋灶房"}</span></h3>
        <Opts label="基底" options={CELLAR_BASES} value={pick.base} onPick={(base) => setPick((s) => ({ ...s, base }))} />
        <Opts label="酒曲" options={CELLAR_QUS} value={pick.qu} onPick={(qu) => setPick((s) => ({ ...s, qu }))} />
        <Opts label="蒸馏" options={["本酿", "蒸馏"]} value={pick.distilled ? "蒸馏" : "本酿"} onPick={(o) => setPick((s) => ({ ...s, distilled: o === "蒸馏" }))} />
        {p ? (
          <div className="ka-preview">
            <div className="ka-row-h"><span className="ka-gold">{p.result}</span><span className="ka-dim">{p.family} · 本需 {p.ageDays} 日</span></div>
            <div className="ka-sub">内功 {v.neigong}：{p.instant ? `米酒立等可取（内功≥${NEIGONG_INSTANT_RICEWINE}）` : `催酿后约 ${p.ripenDays} 日可起`}</div>
            <div className="ka-sub">背包：{p.base} ×{p.haveBase} · {p.qu} ×{p.haveQu}{p.distilled ? ` · ${DISTILLER_ITEM}${v.distiller ? "在身" : "未持"}` : ""}</div>
            <Act label="封坛下窖" block={p.block} onClick={() => onCellar?.("down", { recipeId: p.id })} primary />
          </div>
        ) : <p className="ka-dim">这一路没有对应酿法（蒸馏系只认大曲、藏曲与麦曲的六路）。</p>}
      </section>
      <section className="ka-sec" aria-label="十八配方">
        <h3 className="ka-sec-label">十八配方 · 本酿十二、蒸馏六<span>亮的是背包料已齐</span></h3>
        <div className="ka-recipes">
          {v.recipes.map(r => (
            <button type="button" key={r.id} className="ka-recipe" data-ready={r.ready} aria-pressed={p?.id === r.id}
              onClick={() => setPick({ base: r.base, qu: r.qu, distilled: r.distilled })}>
              {r.result}<small>{r.base.replace("鱼定村", "")}·{r.qu}{r.distilled ? "·蒸" : ""} · {r.ripenDays} 日</small>
            </button>
          ))}
        </div>
      </section>
      <section className="ka-sec" aria-label="窖中坛子">
        <h3 className="ka-sec-label">窖中坛子 · 熟成进度<span>第 {v.day} 日</span></h3>
        <p className="ka-note">{v.suTang.tends
          ? `苏唐看坛：到期自动起酒，不会错期酸败（酿酒 ${v.suTang.brewing}）`
          : `无人看坛：逾期 ${OVERDUE_DEGRADE_DAYS} 日降一档，${OVERDUE_SPOIL_DAYS} 日酸败成酸败酒`}</p>
        {v.tanks.length === 0 && <p className="ka-dim">窖里还空着。</p>}
        {v.tanks.map(t => (
          <div key={t.id} className="ka-tank" data-status={t.status}>
            <div className="ka-row-h"><span>{t.result}</span><span className="ka-status">{TANK_STATUS[t.status]}{t.overdue ? ` · 逾期 ${t.overdue} 日` : t.daysLeft ? ` · 余 ${t.daysLeft} 日` : ""}</span></div>
            <Bar value={t.progress} tone={t.status} />
            <Act label="开坛取酒" block={t.block} onClick={() => onCellar?.("up", { tankId: t.id })} />
          </div>
        ))}
      </section>
    </div>
  );
}

function PouchTab({ pouch, yuwei, onCompost, onDarkCook }) {
  return (
    <div className="ka-tab">
      <section className="ka-sec" aria-label="食材袋新鲜度">
        <h3 className="ka-sec-label">食材袋 · 新鲜度<span>{pouch.used} / {pouch.capacity}</span></h3>
        <div className="ka-legend">
          <span data-tone="fresh">新鲜 {pouch.counts.fresh}</span><span data-tone="near">临期 {pouch.counts.near}</span><span data-tone="spoiled">发馊 {pouch.counts.spoiled}</span>
        </div>
        <div className="ka-line">
          <Act label="一键沤肥" block={pouch.compost.block} onClick={() => onCompost?.(null)} />
          <span className="ka-dim">堆肥账 {pouch.compost.batches} 茬：菜畦收成异变几率翻倍</span>
        </div>
        {pouch.items.length === 0 && <p className="ka-dim">袋里空着。</p>}
        {pouch.items.map(it => (
          <div key={it.key} className="ka-item" data-tone={it.tone}>
            <span className="ka-tag" data-tone={it.tone}>{it.label}</span>
            <span className="ka-name">{it.name}</span>
            <span className="ka-dim">{it.zone}{it.daysLeft !== null && it.tone !== "spoiled" ? ` · 余 ${it.daysLeft} 日` : ""}</span>
            {it.tone === "spoiled" && (
              <span className="ka-item-acts">
                <button type="button" className="ka-link" disabled={Boolean(pouch.compost.block)} onClick={() => onCompost?.(it.index)}>沤肥</button>
                <button type="button" className="ka-link" disabled={Boolean(pouch.dark.block)} title={pouch.dark.block || ""} onClick={() => onDarkCook?.(it.index)}>炼黑暗料理</button>
              </span>
            )}
          </div>
        ))}
        {pouch.counts.spoiled > 0 && pouch.dark.block && <p className="ka-dim">{pouch.dark.block}</p>}
      </section>
      <section className="ka-sec" aria-label="余味大阵仗定星">
        <h3 className="ka-sec-label">余味大阵仗 · 定星<span>{yuwei.tierLabel}</span></h3>
        <div className="ka-lines">
          {yuwei.lines.map(l => (
            <div key={l.key} className="ka-line-score"><span>{l.key}</span><b className={l.score === null ? "ka-dim" : "ka-gold"}>{l.score === null ? "缺" : l.score}</b></div>
          ))}
        </div>
        <p className="ka-note">{yuwei.verdict
          ? `今日一席四线齐：均分 ${yuwei.verdict.avg}，够「${yuwei.verdict.label}」${yuwei.verdict.bonus ? `（米酒配甜，小吃线 +${yuwei.verdict.bonus}）` : ""}`
          : "四线（主菜、汤、小吃、酒水）今日亲手凑齐，才判得了星；只升不降。"}{yuwei.wineName ? ` 席上酒：${yuwei.wineName}。` : ""}</p>
        {yuwei.pinned.map(pin => <div key={`${pin.day}-${pin.tier}`} className="ka-sub">第 {pin.day} 日簪第 {pin.tier} 星 · 均分 {Math.round(pin.avg)}</div>)}
      </section>
    </div>
  );
}

export { CellarTab, PouchTab };
