// 七维悬停卡：开局分配页与右栏七维格共用，开合与定位交给 HoverCard。
import React from "react";
import HoverCard from "./HoverCard.jsx";
import { SPECIAL_HINTS, buffNote } from "../format/specialHints.js";
import "./specialHint.css";

// note（十八功开启后）：后天四维的构成行与距下一档的差值行
export default function SpecialHint({ stat, base, effective, note: martialNote = null, as = "span", className, children }) {
  const hint = SPECIAL_HINTS[stat];
  if (!hint) return <HoverCard as={as} className={className}>{children}</HoverCard>;
  const note = buffNote(base, effective);
  // 列表项先在 return 之前算好：scripts/propsCheck.mjs 按正则找箭头参数，写在 JSX 里会认不出。
  const effectItems = hint.effects.map((effectLine) => <li key={effectLine}>{effectLine}</li>);
  const card = (
    <>
      <div className="special-hint-head">
        <span className="special-hint-name">{stat}</span>
        <span className="special-hint-title">{hint.title}</span>
      </div>
      <p className="special-hint-gist">{hint.gist}</p>
      <ul className="special-hint-effects">{effectItems}</ul>
      {martialNote && <div className="special-hint-buff">{martialNote.composition}；{martialNote.gap}</div>}
      {note && <div className="special-hint-buff">{note}</div>}
    </>
  );
  return (
    <HoverCard as={as} className={className ? `${className} special-hint-trigger` : "special-hint-trigger"}
      cardClassName="special-hint-card" card={card}>
      {children}
    </HoverCard>
  );
}
