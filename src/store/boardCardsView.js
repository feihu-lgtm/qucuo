// 官府悬赏、动态悬赏、镖局差事的「事实卡」：交说书人现写事由用，也是写不出时界面上的事实行。
export function officialBountyCard(q) {
  const need = q.requiredCount || 1;
  return {
    id: q.id, kind: "bounty", name: q.title, reward: { money: q.reward },
    factLine: `击败「${q.target}」${need > 1 ? ` ${need} 个` : ""}${q.area ? ` · 出没在${q.area}一带` : ""}`,
    factLines: [`目标：「${q.target}」${need > 1 ? `，要击败 ${need} 个` : ""}`, q.area ? `出没一带：${q.area}` : "", `赏银 ${q.reward} 两，功德 +${q.karmaBonus || 0}`].filter(Boolean),
  };
}

export function dynamicBountyCard(b) {
  return {
    id: b.id, kind: "bounty", name: b.title, reward: { money: b.reward },
    factLine: b.origin || b.title,
    factLines: [b.origin || "", b.faction ? `所属：${b.faction}` : "", `赏银 ${b.reward} 两，功德 +${b.karmaBonus || 0}`].filter(Boolean),
  };
}

export function escortCard(q) {
  const from = (q.fromLocations || []).join("或");
  return {
    id: q.id, kind: "escort", name: q.title, reward: { money: q.reward },
    factLine: `${q.cargo || "货"} · 送到${q.targetLocation}交给${q.targetNpc}`,
    factLines: [`押送：${q.cargo || "货"}`, `${from ? `从${from}出发，` : ""}送到${q.targetLocation}，交给${q.targetNpc}`, `报酬 ${q.reward} 两`],
  };
}
