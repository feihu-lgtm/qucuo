// 市井恶行前端三路抉择条：零内联样式、零 domain/rules 直连（严守 UI 棘轮）。
// 展示眼前恶行标签，提供 A 见义勇为 / B 袖手旁观 / C 助纣为虐（二打一）三个按钮。
import React from "react";
import { Button } from "../primitives/index.js";
import { CRIME_CHOICES } from "../../store/crimeView.js";

export default function StreetCrimeCard({ crime, onChoose }) {
  if (!crime) return null;
  const pick = (choice) => () => onChoose?.(crime, choice);
  return (
    <div className="street-crime-card" role="region" aria-label="市井恶行抉择">
      <div className="street-crime-card__head">
        <span className="street-crime-card__tag">⚠ {crime.label || "市井恶行"}</span>
        <span className="street-crime-card__meta">{crime.perp} ⇄ {crime.victim}</span>
      </div>
      <div className="street-crime-card__actions">
        <Button variant="chrome" onClick={pick(CRIME_CHOICES.INTERVENE)}>
          A · 见义勇为（打{crime.perp}）
        </Button>
        <Button variant="chrome" onClick={pick(CRIME_CHOICES.IGNORE)}>
          B · 袖手旁观
        </Button>
        {!crime.minorVictim && (
          <Button variant="chrome" onClick={pick(CRIME_CHOICES.ABET)}>
            C · 助纣为虐（二打一）
          </Button>
        )}
      </div>
    </div>
  );
}
