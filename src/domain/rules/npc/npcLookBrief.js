// 查看 NPC：系统卡片（来历、装束）立刻给出，外貌描写后台补写。
import { buildNpcContext, deriveAppearance, npcGear } from "./npcContext.js";
import { CATALOG_INDEX } from "../../data/items/catalog.js";

// 8.34 装束带品类给说书人：兵器、衣甲、饰物各怎么上身不同，免得把短刃写成面纱。
const GEAR_KIND = { weapon: "兵器", armor: "衣甲", accessory: "饰物" };
export function labeledGear(npc, names) {
  return (names || []).map((name) => {
    const item = (npc?.carriedItems || []).find((i) => i?.name === name);
    const kind = GEAR_KIND[item?.category || CATALOG_INDEX[name]?.category];
    return kind ? `${name}（${kind}）` : name;
  });
}

export { buildNpcContext, deriveAppearance, npcGear };

export function npcLookCard(npc, opts = {}) {
  if (!npc?.name) return [];
  const { gear, exposure } = deriveAppearance(npc, opts);
  // 同伴的携物池不对外（见 companionNpcEntry），收的礼走只读的 keptItems 展示。
  const kept = [...new Set((npc.keptItems || []).map((i) => (typeof i === "string" ? i : i?.name)).filter(Boolean))];
  return [
    { t: "desc", text: `  ${npc.name}${npc.brief ? ` ${npc.brief}` : ""}` },
    gear.length ? { t: "sys", text: `  装束 ${gear.join("、")}` } : null,
    kept.length ? { t: "sys", text: `  收着 ${kept.join("、")}` } : null,
    exposure ? { t: "sys", text: `  ⚠ ${exposure}——浑身上下再找不出一件完整的行头。` } : null,
  ].filter(Boolean);
}

export function buildNpcLookPrompt(npc, {
  place = "", trade = null, state = {},
  // 三层「熟人感」上下文，由调用方从 getState 收集：共同记忆（旧账+记忆库）、
  // 近期对话摘要、书信往来。哪层没记录就不写哪层——别让模型对着空白编交情。
  history = [], convoLines = [], letters = [],
} = {}) {
  const sys = `你是曲措乡的说书人。玩家正在端详一个人，名字、来历、装束已由系统列出。
写一段两到四句的描写（不超过一百二十字），只写此人的容貌装束、气色伤势、当下神态举止。
给了「过往/交谈/书信」的，此人不是初见——描写里要带出几分熟稔，别写得像头回照面。
铁律：装束只写给定的，不添新物品；装束括号里注明了品类，兵器写握在手里、挂在腰间或背在身后，衣甲写穿在身上，饰物写佩戴，不要把兵器写成穿戴或面纱；此人不开口说话、不出手、不推进任何事件；不写其他人；不替玩家做决定、不向玩家提问；
白话古文的说书人口吻，不用冒号破折号；若偶有自语或旁声亦须用直角引号「」直接包住原话，禁无引号逗号转述。只输出正文，不要任何前后缀。`;
  const ctx = buildNpcContext(npc, state, { trade, history, convoLines, letters });
  const section = (title, lines) => lines.length
    ? `${title}：\n${lines.map((l) => `· ${l}`).join("\n")}` : "";
  const user = [
    place ? `地点：${place}` : "",
    `人物：${ctx.name}`,
    ctx.brief ? `来历：${ctx.brief}` : "",
    ctx.persona ? `人设：${ctx.persona}` : "",
    ctx.favorability != null ? `好感度：${ctx.favorability}/100` : "",
    ctx.gear.length ? `装束：${labeledGear(npc, ctx.gear).join("、")}` : "",
    ctx.exposure ? `衣着状态：${ctx.exposure}（被扒得几乎不剩行头，叙事要照实反映）` : "",
    Array.isArray(ctx.hp) && ctx.hp[1] > 0 && ctx.hp[0] < ctx.hp[1] ? `气血：${ctx.hp[0]}/${ctx.hp[1]}` : "",
    section("你和他的过往", ctx.history.slice(-4)),
    section("最近的交谈", ctx.convoLines.slice(-3)),
    section("书信往来", ctx.letters.slice(-2)),
  ].filter(Boolean).join("\n");
  return { sys, user };
}
