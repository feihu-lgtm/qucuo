import React, { useState } from "react";
import { cookDraft } from "./cookDraft.js";

export default function RecipePicker({ recipes }) {
  const [query, setQuery] = useState("");
  const [readyOnly, setReadyOnly] = useState(true);
  const shown = recipes.filter((r) => (!readyOnly || !r.reason)
    && `${r.name}${r.materials.join("")}${r.techniqueId}`.includes(query.trim()));
  const readyCount = recipes.filter((r) => !r.reason).length;
  return (
    <section className="ckp-sec" aria-label="菜谱备料">
      <h3 className="km-sec-label">菜谱备料<span className="km-sec-sub">{readyCount} 道可做 · 点菜谱配齐料与锅</span></h3>
      <div className="ckp-recipe-filters">
        <input className="ckp-intent-input" type="search" aria-label="搜索菜谱" placeholder="搜菜名、食材或技法" value={query} onChange={(e) => setQuery(e.target.value)} />
        <label><input type="checkbox" checked={readyOnly} onChange={(e) => setReadyOnly(e.target.checked)} />只看可做</label>
      </div>
      {!shown.length && <p className="km-empty">{readyOnly ? "眼下没有合适菜谱，可取消「只看可做」查看缺料，或自由下料。" : "没有找到菜谱，试试食材名。"}</p>}
      <div className="ckp-recipes">
        {shown.map((r) => (
          <button key={r.name} type="button" className="ckp-choice" disabled={Boolean(r.reason)} onClick={() => cookDraft.getState().set({
            slots: [...r.slots], techniqueId: r.techniqueId, cookwareId: r.cookwareId, flavorId: null, tag: null, warn: "", result: "",
          })}>
            {r.name}<small>{r.reason || `${r.techniqueId} · ${r.materials.join("、")}`}</small>
          </button>
        ))}
      </div>
    </section>
  );
}
