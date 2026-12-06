// COOK-3 灶艺面板：味型挑选、练功树进度、锅具谱集锅进度与识火眼力预估。零内联样式。
import { FLAVORS } from "../../../store/cookView.js";

export function FlavorPicker({ known, flavorId, materials, onPick }) {
  const chips = FLAVORS.filter((f) => known.includes(f.id)).map((f) => {
    const ready = f.requires.every((r) => materials.includes(r));
    return (
      <button key={f.id} type="button" className="ck-flavor" aria-pressed={flavorId === f.id} data-ready={ready || undefined}
        title={`${f.desc}（要放：${f.requires.join("、")}）`} onClick={() => onPick(flavorId === f.id ? null : f.id)}>
        {f.name}
      </button>
    );
  });
  return (
    <div className="ck-art">
      <div className="ck-art-label">味型 · 已会 {known.length}/{FLAVORS.length}（核心调料下齐才算调出此味）</div>
      <div className="ck-flavors">{chips}</div>
    </div>
  );
}

export function CookArtSummary({ view }) {
  const techHints = view.next.tech.filter((t) => t.left > 0).slice(0, 3).map((t) => `再用「${t.from}」${t.left} 次可学「${t.id}」`);
  const flavorHints = view.next.flavor.filter((f) => f.left > 0).slice(0, 2).map((f) => `再调「${f.from}」${f.left} 次可悟「${f.name}」`);
  const reached = view.milestones.filter((m) => m.reached).map((m) => m.label);
  return (
    <div className="ck-art ck-art-summary">
      <div className="ck-art-label">
        灶谱 · 锅 {view.collected}/{view.totals.cookware} · 技法 {view.knownTechs.length}/{view.totals.techniques} · 味型 {view.knownFlavors.length}/{view.totals.flavors}
        {reached.length ? ` · ${reached.join("、")}` : ""}
      </div>
      {view.preview && <div className="ck-art-preview">识火眼力：这锅约莫 {view.preview.total} 分 · {view.preview.tier}</div>}
      {[...techHints, ...flavorHints].map((h) => <div key={h} className="ck-art-hint">{h}</div>)}
    </div>
  );
}
