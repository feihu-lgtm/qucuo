// MAIL-2 书信性情卡（设计稿 §10.2）：按营生、品阶、性情生成写信口吻——识字程度、纸张、落款习惯、情绪基调；
// 交给写信的说书人当书信体写法（penStyleLine）；AI 写不出时来信只记事实行（inbound.js），不拿它拼成句。纯函数零 AI。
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

// 书信体写法提示：交给写信的说书人（sideCalls），信文仍由他现写；这里只给识字、纸张、落款、口气四样事实。
export function penStyleLine(profile) {
  if (!profile) return "";
  const signoff = profile.signoff === "画押" ? "末尾按手印画押" : profile.signoff === "亲笔" ? "落款写亲笔" : "落款具名";
  return `书信体：识字${profile.literacy}，用${profile.paper}写，${signoff}，口气偏${profile.mood}。`;
}
