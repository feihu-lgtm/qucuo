import React from "react";

// 浮字层：掉血写「−数」，回血写「＋数」
export default function HitFloats({ floats }) {
  if (!floats?.length) return null;
  return (
    <span className="dfx-floats" aria-hidden="true">
      {floats.map((f) => (
        <span key={f.id} className={`dfx-float ${f.delta < 0 ? "is-dmg" : "is-heal"}${f.big ? " is-big" : ""}`}>
          {f.delta < 0 ? `−${-f.delta}` : `＋${f.delta}`}
        </span>
      ))}
    </span>
  );
}
