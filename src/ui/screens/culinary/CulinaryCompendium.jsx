// COOK-8B《百味锅谱》《风物食志》四页签图鉴界面：锅具谱、风物录（含 ★ 奇珍纪念册）、百味谱、食客与分号志（含地方风物共鸣）。
// 数据只走 store 视图 culinaryCompendiumView（不直连 domain/rules）；颜色走夜色精修令牌，零内联样式。
// 页签与各页筛选状态分开保存：切页再切回来，筛选原样；重复点击已激活页签不重置任何状态。
import { useMemo, useState } from "react";
import { gameStore, useGameStore } from "../../../store/gameStore.js";
import { culinaryCompendiumView } from "../../../store/culinaryCompendiumView.js";
import ItemIcon from "../../components/ItemIcon.jsx";
import { tierNameOf, tierOfQuality } from "../../../domain/data/items/tierNames.js";

export const COMPENDIUM_PAGES = Object.freeze([
  { key: "cookware", label: "锅具谱" },
  { key: "terroir", label: "风物录" },
  { key: "flavor", label: "百味谱" },
  { key: "network", label: "食客与分号志" },
]);
const OWN_FILTERS = Object.freeze([{ key: "all", label: "全部" }, { key: "have", label: "已得" }, { key: "miss", label: "未得" }]);
export const NO_ORIGIN = "未注明产地";

export const INITIAL_COMPENDIUM_UI = Object.freeze({ page: "cookware", own: { cookware: "all", terroir: "all" }, origin: "all" });

// 纯状态迁移（便于测试）：重复点同一页签、同一筛选返回原对象，不触发重置
export function compendiumUiReducer(ui, action) {
  if (action.type === "page") return ui.page === action.page ? ui : { ...ui, page: action.page };
  if (action.type === "own") return ui.own[action.page] === action.value ? ui : { ...ui, own: { ...ui.own, [action.page]: action.value } };
  if (action.type === "origin") return ui.origin === action.value ? ui : { ...ui, origin: action.value };
  return ui;
}

export function filterByOwn(entries, mode, field) {
  if (mode === "have") return entries.filter((e) => e[field]);
  if (mode === "miss") return entries.filter((e) => !e[field]);
  return entries;
}

// 风物录按产地归组（同名唯一、同地不同品种各自成条，不误并）；无产地的归「未注明产地」排最后
export function groupByOrigin(entries) {
  const map = new Map();
  for (const e of entries) {
    const k = e.origin || NO_ORIGIN;
    if (!map.has(k)) map.set(k, []);
    map.get(k).push(e);
  }
  return [...map.entries()]
    .sort(([a], [b]) => (a === NO_ORIGIN) - (b === NO_ORIGIN) || a.localeCompare(b, "zh"))
    .map(([origin, items]) => ({ origin, items }));
}

const matchKw = (kw) => (e) => !kw || String(e.name || "").includes(kw);
const stars = (n) => "★".repeat(Math.max(1, Math.min(5, Number(n) || 1)));

function Chips({ options, value, onPick, label }) {
  return (
    <div className="codex-filter-row">
      {label && <span className="codex-filter-label">{label}</span>}
      {options.map((o) => (
        <button key={o.key} type="button" className="codex-chip" data-on={value === o.key} onClick={() => onPick(o.key)}>{o.label}</button>
      ))}
    </div>
  );
}

function CookwareTags({ traits, camp }) {
  const tags = [...traits, ...(camp ? ["可野炊"] : [])];
  if (!tags.length) return null;
  const spans = tags.map((tag) => <span key={tag} className="cook-cmp-tag">{tag}</span>);
  return <div className="cook-cmp-tags">{spans}</div>;
}

function CookwarePage({ data, own, kw, setOwn }) {
  const list = filterByOwn(data.entries, own, "owned").filter(matchKw(kw));
  return (
    <>
      <div className="codex-filter-bar"><Chips options={OWN_FILTERS} value={own} onPick={setOwn} label="状态" /></div>
      <div className="codex-scroll-list">
        <div className="codex-list-summary">锅具谱 · 已得 {data.owned}/{data.total}</div>
        {list.map((c) => (
          <div key={c.name} className="cook-cmp-card" data-owned={c.owned}>
            <div className="cook-cmp-card-head">
              <ItemIcon item={{ name: c.name, quality: c.quality }} size="md" fallbackIcon="行囊" dim={!c.owned} className="cook-cmp-art" />
              <span className="cook-cmp-name" data-quality={c.quality}>{c.name}</span>
              <span className="cook-cmp-meta">{tierNameOf("ingredient", tierOfQuality(c.quality))}{c.origin ? ` · ${c.origin}` : ""}</span>
              <span className="cook-cmp-state">{c.owned ? "已得" : "未得"}</span>
            </div>
            <CookwareTags traits={c.traits} camp={c.camp} />
            {c.bonus && <div className="cook-cmp-line">加成：{c.bonus}</div>}
            {c.sources.length > 0 && <div className="cook-cmp-line cook-cmp-dim">线索：{c.sources.join("；")}</div>}
            {c.desc && <div className="cook-cmp-desc">{c.desc}</div>}
          </div>
        ))}
        {list.length === 0 && <div className="codex-empty">此类暂无锅具</div>}
      </div>
    </>
  );
}

function TerroirPage({ data, own, origin, kw, setOwn, setOrigin }) {
  const origins = [{ key: "all", label: "全部" }, ...groupByOrigin(data.entries).map((g) => ({ key: g.origin, label: g.origin }))];
  const safeOrigin = origins.some((o) => o.key === origin) ? origin : "all";
  const list = filterByOwn(data.entries, own, "seen").filter(matchKw(kw))
    .filter((e) => safeOrigin === "all" || (e.origin || NO_ORIGIN) === safeOrigin);
  const groups = groupByOrigin(list);
  return (
    <>
      <div className="codex-filter-bar">
        <Chips options={OWN_FILTERS} value={own} onPick={setOwn} label="状态" />
        <Chips options={origins} value={safeOrigin} onPick={setOrigin} label="产地" />
      </div>
      <div className="codex-scroll-list">
        <div className="codex-list-summary">风物录 · 已见 {data.seen}/{data.total} · ★ 奇珍 {data.treasures.length}</div>
        {groups.map((g) => (
          <div key={g.origin} className="cook-cmp-group">
            <div className="cook-cmp-group-title">{g.origin}</div>
            <div className="cook-cmp-grid">
              {g.items.map((e) => (
                <div key={e.name} className="cook-cmp-cell" data-owned={e.seen}>
                  <ItemIcon item={{ name: e.name, quality: e.quality }} size="md" fallbackIcon="行囊" dim={!e.seen} className="cook-cmp-art" />
                  <div className="cook-cmp-cell-text">
                    <span className="cook-cmp-name" data-quality={e.quality}>{e.name}</span>
                    <span className="cook-cmp-meta">{e.zone}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        ))}
        {groups.length === 0 && <div className="codex-empty">此类暂无风物</div>}
        <div className="cook-cmp-group">
          <div className="cook-cmp-group-title">★ 奇珍纪念册</div>
          {data.treasures.map((t) => (
            <div key={t.treasureId || t.name} className="cook-cmp-line">
              <span className="cook-cmp-star">{stars(t.stars)}</span> {t.name}
              {t.origin ? `，${t.origin}` : ""}{t.day != null ? `，第 ${t.day} 日所得` : ""}
            </div>
          ))}
          {data.treasures.length === 0 && <div className="codex-empty">还没有得过带星的奇珍</div>}
        </div>
      </div>
    </>
  );
}

function FlavorPage({ data }) {
  const techName = Object.fromEntries(data.techniques.map((t) => [t.id, t.name]));
  const flavorName = Object.fromEntries(data.flavors.map((f) => [f.id, f.name]));
  const Grid = ({ items }) => (
    <div className="cook-cmp-grid">
      {items.map((t) => (
        <div key={t.id} className="cook-cmp-cell" data-owned={t.unlocked}>
          <span className="cook-cmp-name">{t.name}</span>
          <span className="cook-cmp-meta">{t.unlocked ? `使过 ${t.uses} 次` : "未解锁"}</span>
        </div>
      ))}
    </div>
  );
  return (
    <div className="codex-scroll-list">
      <div className="codex-list-summary">
        百味谱 · 技法 {data.counts.techniques}/{data.counts.techniqueTotal} · 味型 {data.counts.flavors}/{data.counts.flavorTotal} · 私房菜 {data.counts.privateRecipes}
      </div>
      <div className="cook-cmp-group"><div className="cook-cmp-group-title">技法</div><Grid items={data.techniques} /></div>
      <div className="cook-cmp-group"><div className="cook-cmp-group-title">味型</div><Grid items={data.flavors} /></div>
      <div className="cook-cmp-group">
        <div className="cook-cmp-group-title">私房菜</div>
        {data.privateRecipes.map((r) => (
          <div key={r.name} className="cook-cmp-line">
            {r.name}：{techName[r.techniqueId] || r.techniqueId}{r.flavorId ? `，${flavorName[r.flavorId] || r.flavorId}` : ""}{r.score ? `，最好一回 ${r.score} 分` : ""}
          </div>
        ))}
        {data.privateRecipes.length === 0 && <div className="codex-empty">还没有立过私房菜</div>}
      </div>
    </div>
  );
}

function NetworkPage({ data, resonance, bonus }) {
  return (
    <div className="codex-scroll-list">
      <div className="codex-list-summary">
        常客 {data.regulars.length} · 分号 {data.shops.length} · 徒弟 {data.apprentices.length} · 风物共鸣 {resonance.filter((r) => r.resonant).length}/{resonance.length}
      </div>
      <div className="cook-cmp-group">
        <div className="cook-cmp-group-title">食客</div>
        {data.regulars.map((r) => (
          <div key={r.key} className="cook-cmp-line">{r.name}{r.score != null ? `，斗厨 ${r.score} 分收服` : "，斗厨收服"}{r.day != null ? `，第 ${r.day} 日` : ""}</div>
        ))}
        {data.regulars.length === 0 && <div className="codex-empty">还没有收服过来往的厨侠</div>}
      </div>
      <div className="cook-cmp-group">
        <div className="cook-cmp-group-title">分号志</div>
        {data.shops.map((s) => (
          <div key={s.key} className="cook-cmp-card">
            <div className="cook-cmp-card-head">
              <span className="cook-cmp-name">{s.district}{s.room ? `·${s.room}` : ""}</span>
              <span className="cook-cmp-meta">{s.managerId ? `掌柜 ${s.managerId}` : "尚无掌柜"}</span>
              <span className="cook-cmp-state">账房 {s.till} 两</span>
            </div>
            {s.dishes.length > 0 && <div className="cook-cmp-line">主打：{s.dishes.join("、")}</div>}
          </div>
        ))}
        {data.shops.length === 0 && <div className="codex-empty">还没有开分号</div>}
        {data.apprentices.map((a) => (
          <div key={a.npcId} className="cook-cmp-line">徒弟 {a.npcId}：厨艺 {a.厨艺}，掌柜 {a.掌柜}，胆气 {a.胆气}{a.graduated ? "，已出师" : ""}</div>
        ))}
      </div>
      <div className="cook-cmp-group">
        <div className="cook-cmp-group-title">地方风物共鸣</div>
        <div className="cook-cmp-line cook-cmp-dim">收齐一地的特产锅与代表食材即激活：该地食材配合度 +{bonus.synergy}，当地人初见好感 +{bonus.firstMeet}。</div>
        {resonance.map((r) => (
          <div key={r.district} className="cook-cmp-card" data-owned={r.resonant}>
            <div className="cook-cmp-card-head">
              <span className="cook-cmp-name">{r.district}</span>
              <span className="cook-cmp-state">{r.resonant ? "已共鸣" : r.complete ? "已收齐" : "未齐"}</span>
            </div>
            <div className="cook-cmp-line">需：{[r.cookware, ...r.ingredients].join("、")}</div>
            {!r.complete && r.missing.length > 0 && <div className="cook-cmp-line cook-cmp-dim">还缺：{r.missing.join("、")}</div>}
          </div>
        ))}
      </div>
    </div>
  );
}

export default function CulinaryCompendium({ keyword = "", view: injected = null, initialUi = INITIAL_COMPENDIUM_UI }) {
  const varTree = useGameStore((s) => s.varTree);
  const inv = useGameStore((s) => s.inv);
  const flags = useGameStore((s) => s.flags);
  const view = useMemo(() => injected || culinaryCompendiumView(gameStore.getState()), [injected, varTree, inv, flags]);
  const [ui, setUi] = useState(initialUi);
  const act = (action) => setUi((prev) => compendiumUiReducer(prev, action));
  const kw = String(keyword || "").trim();
  return (
    <div className="codex-list-body cook-cmp" data-part="culinary-compendium">
      <div className="codex-filter-bar">
        <div className="codex-filter-row" role="tablist" aria-label="百味锅谱分页">
          {COMPENDIUM_PAGES.map((p) => (
            <button key={p.key} type="button" role="tab" className="codex-chip" data-on={ui.page === p.key} aria-selected={ui.page === p.key} onClick={() => act({ type: "page", page: p.key })}>{p.label}</button>
          ))}
        </div>
      </div>
      {ui.page === "cookware" && <CookwarePage data={view.cookware} own={ui.own.cookware} kw={kw} setOwn={(v) => act({ type: "own", page: "cookware", value: v })} />}
      {ui.page === "terroir" && (
        <TerroirPage data={view.ingredients} own={ui.own.terroir} origin={ui.origin} kw={kw}
          setOwn={(v) => act({ type: "own", page: "terroir", value: v })} setOrigin={(v) => act({ type: "origin", value: v })} />
      )}
      {ui.page === "flavor" && <FlavorPage data={view.flavors} />}
      {ui.page === "network" && <NetworkPage data={view.network} resonance={view.resonance} bonus={view.resonanceBonus} />}
    </div>
  );
}
