// 核心律法补一道：功能层、应用层、界面层不许再出现「成句字符串常量池」——
// 茶馆 RUMORS 那样一串写好的传闻、台词，随机抽一句直接给玩家看。正文一律由说书人按事实现写。
// 判定：同一个大写常量数组里至少 4 条字符串，每条至少 14 个汉字且带句读。提示词目录与下列豁免除外。
import { describe, expect, it } from "vitest";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

const ROOTS = ["src/features", "src/app", "src/ui"];
// 豁免：每条写明为什么不算正文（见 docs/工单_预制正文清查.md 第四节）
const EXEMPT = {
  "src/ui/screens/cards/ImportSelfTutorial.jsx:STEPS": "导入角色卡的操作说明，界面帮助文字",
  "src/features/buildings/brothel.js:HUANHUA_RUMOR_FALLBACK": "只填进浣花舫提示词槽位（venueService 提示词拼装，绝不进正文）",
  // 待改，不是合规：同伴闲话 AI 失败时从这两个池抽成句顶替（另有兽声、机关、通用三池）。改法见工单第三节第 4 条；
  // 改完删掉这两行豁免，守卫即对它们生效。
  "src/features/npc/companionChatter.js:HUMAN_FORM_FALLBACK": "待改：同伴闲话离线兜底（工单第三节第 4 条）",
  "src/features/npc/companionChatter.js:ACTIVITY_FALLBACK": "待改：同伴闲话离线兜底（工单第三节第 4 条）",
};

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p, out);
    else if (/\.(js|jsx)$/.test(name) && !/\.test\./.test(name)) out.push(p);
  }
  return out;
}

const isSentence = (t) => (t.match(/[\u4e00-\u9fff]/g) || []).length >= 14 && /[。！？，]/.test(t);
const sentencesIn = (body) => [...body.matchAll(/"([^"\n]{14,})"|`([^`\n]{14,})`/g)].map((x) => x[1] || x[2]).filter(isSentence);

export function findSentencePools(source) {
  const hits = [];
  // 对象里分档挂的成句池（来信寒暄兜底 FALLBACK = { warm: [...], cold: [...] } 那种）
  for (const m of source.matchAll(/const\s+([A-Z][A-Z0-9_]+)\s*=\s*(?:Object\.freeze\()?\{([\s\S]*?)\n\}\)?;/g)) {
    const inArrays = [...m[2].matchAll(/\[([\s\S]*?)\]/g)].flatMap((x) => sentencesIn(x[1]));
    if (inArrays.length >= 4) hits.push(m[1]);
  }
  for (const m of source.matchAll(/const\s+([A-Z][A-Z0-9_]+)\s*=\s*(?:Object\.freeze\()?\[([\s\S]*?)\]\)?;/g)) {
    const sentences = [...m[2].matchAll(/"([^"\n]{14,})"|`([^`\n]{14,})`/g)]
      .map((x) => x[1] || x[2])
      .filter((t) => (t.match(/[\u4e00-\u9fff]/g) || []).length >= 14 && /[。！？，]/.test(t));
    if (sentences.length >= 4) hits.push(m[1]);
  }
  return hits;
}

describe("不许预制成句常量池", () => {
  it("features / app / ui 里没有新的成句传闻池、台词池", () => {
    const found = ROOTS.flatMap((root) => walk(root)).flatMap((file) => {
      const src = readFileSync(file, "utf8");
      if (src.includes("definePrompt")) return [];
      return findSentencePools(src).map((name) => `${file}:${name}`);
    }).filter((key) => !EXEMPT[key]);
    expect(found).toEqual([]);
  });

  it("扫描式本身抓得到茶馆那种写法，也抓得到对象里分档挂的成句池", () => {
    const tiered = `const FALLBACK = {\n  warm: [\n    "别来无恙？这几日总想起你，托这只鸽子捎句话，得空来寻我。",\n    "前几日说到的事有了眉目，你来了我细讲，近来可还顺遂？",\n  ],\n  cold: [\n    "许久未有音讯，各忙各的也好，这封信只当留个记号罢了。",\n    "笔落成字，气还没消，你自己心里有数，不必再来信了。",\n  ],\n};`;
    expect(findSentencePools(tiered)).toEqual(["FALLBACK"]);
    const sample = `const RUMORS = [\n  "听说锦官城最近来了个神秘的外乡剑客，据说跟雪山派有渊源。",\n  "最近大草甸那边有狼群出没，猎户们都绕路走了好几天。",\n  "玉泉寨有个老牧民说贡措海底下藏着前朝的宝藏，也只是传说。",\n  "喇嘛庙最近不太平，听说藏经阁少了几卷重要的经书呢。",\n];`;
    expect(findSentencePools(sample)).toEqual(["RUMORS"]);
    expect(findSentencePools(`const NAMES = ["甲", "乙", "丙", "丁"];`)).toEqual([]);
  });
});
