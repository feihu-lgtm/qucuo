// 官府悬赏、动态悬赏、镖局差事的「事实卡」：交说书人现写事由用，也是写不出时界面上的事实行。
export function officialBountyCard(q) {
  const need = q.requiredCount || 1;
  return {
    id: q.id, kind: "bounty", name: q.title, reward: { money: q.reward },
    factLine: `击败「${q.target}」${need > 1 ? ` ${need} 个` : ""}${q.area ? ` · 出没在${q.area}一带` : ""}`,
    factLines: [`目标：「${q.target}」${need > 1 ? `，要击败 ${need} 个` : ""}`, q.area ? `出没一带：${q.area}` : "", `赏银 ${q.reward} 两，功德 +${q.karmaBonus || 0}`].filter(Boolean),
  };
}

// 动态悬赏的目击处会随马匪挪窝而变、悬赏编号却不变：现写文字按「编号 + 目击处」认，
// 人挪了就重写一回，旧目击处的事由不再挂着（Devin Review #989）。进度与领赏照旧认 questId。
const shortHash = (str) => {
  let h = 5381;
  for (const ch of String(str || "")) h = ((h * 33) ^ ch.codePointAt(0)) >>> 0;
  return h.toString(36);
};
export const dynamicBountyTextId = (b) => `${b.id}~${shortHash(b.origin || "")}`;

export function dynamicBountyCard(b) {
  return {
    id: dynamicBountyTextId(b), questId: b.id, kind: "bounty", name: b.title, reward: { money: b.reward },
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
