// 54 侠客档案卡（v0.24.22）：形貌步选中侠客立绘时，把冒险者池里这位侠客的字段整份读出来。
// 数据一律来自 getHero54Profile，不在 UI 里另拼；随身装备与开局功法在选武学步再展开。
import React from "react";
import { CLASSIC_SKILL_BY_ID } from "../../domain/data/kungfu/classicKungfu.js";
import { itemTier } from "../../domain/data/items/tierNames.js";

const ROWS = [
  ["称号", "title"], ["路数", "archetypeLabel"], ["门派", "faction"], ["籍贯", "homeDistrict"],
  ["性情", "personality"], ["所好", "likes"], ["闲好", "hobby"], ["行商", "tradeStyle"],
];

export default function Hero54ProfileCard({ profile }) {
  if (!profile) return null;
  const kungfu = (profile.starterKungfuIds || []).map((id) => CLASSIC_SKILL_BY_ID[id]?.name).filter(Boolean);
  const equipment = (profile.equipment || []).map((item) => `${item.name}（${itemTier(item).name}）`);
  return (
    <div className="hero54-profile" data-adv={profile.advId || undefined}>
      {profile.brief && <div className="hero54-profile-brief">{profile.brief}</div>}
      {ROWS.map(([label, key]) => (profile[key] ? (
        <div key={key} className="character-create-body-line">
          <span>{label}</span>
          <span>{profile[key]}</span>
        </div>
      ) : null))}
      {equipment.length > 0 && (
        <div className="character-create-body-line">
          <span>随身</span>
          <span>{equipment.join("、")}</span>
        </div>
      )}
      {kungfu.length > 0 && (
        <div className="character-create-body-line">
          <span>开局武学</span>
          <span>{kungfu.join("、")}</span>
        </div>
      )}
      {profile.lifeHistory && (
        <details className="hero54-profile-bio">
          <summary>生平</summary>
          <p>{profile.lifeHistory}</p>
        </details>
      )}
    </div>
  );
}
