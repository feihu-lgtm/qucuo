// MAIL-2 书信性情卡（设计稿 §10.2）：按营生、品阶、性情生成写信口吻——识字程度、纸张、落款习惯、情绪基调；
// 没配 AI 或 AI 失败时用它拼一句短信兜底，事实（谁 / 何时 / 何地 / 何物）由系统给、一字不差。纯函数零 AI。
const text = (npc) => `${npc?.personality || ""}${npc?.archetypeLabel || ""}${npc?.brief || ""}${npc?.occupation || ""}`;

export function penProfileOf(npc, attrs = {}) {
  const t = text(npc);
  const unlettered = /乞|丐|樵|猎|马帮|伙计|渔|屠|挑夫|牧/.test(t) && !/书|塾|先生|学|僧|道/.test(t);
  const scholarly = /书|塾|先生|学士|文|僧|道长|喇嘛/.test(t);
  const aff = Number(attrs?.好感度) || 0;
  return {
    literacy: unlettered ? "粗通" : scholarly ? "工整" : "寻常",
    paper: unlettered ? "粗纸" : scholarly ? "素笺" : "信笺",
    signoff: unlettered ? "画押" : aff >= 60 ? "亲笔" : "具名",
    mood: attrs?.生气状态 ? "冷" : aff >= 60 ? "暖" : "平",
  };
}

// 兜底短信：事实摘要原样嵌入，口吻随性情卡；unlettered 的人用大白话、短句。
export function penFallbackLine(profile, facts, npcName) {
  const fact = String(facts?.summary || "").trim();
  if (!fact) return "";
  const open = profile.literacy === "粗通" ? "托人写几句：" : profile.mood === "暖" ? "见字如面。" : profile.mood === "冷" ? "长话短说。" : "";
  const close = profile.signoff === "画押" ? `——${npcName}（按了个手印）` : profile.signoff === "亲笔" ? `——${npcName}亲笔` : `——${npcName}`;
  return `${open}${fact}${close}`;
}
