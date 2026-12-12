// A2 武学映射表初填脚本：按 SKILL_TYPE 与名称关键词初填，输出 src/domain/data/kungfu/martialMappingTable.js。
// 初填后人工改表里的条目即可；重跑脚本只追加表里还没有的武学，不覆盖人工改过的行。
// 用法：node scripts/kungfu/buildMartialMapping.mjs
import { writeFileSync, existsSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const outPath = resolve(root, "src/domain/data/kungfu/martialMappingTable.js");
const { SKILL_CATALOG } = await import(resolve(root, "src/domain/data/kungfu/catalog/index.js"));
const { STARTER_SKILLS } = await import(resolve(root, "src/domain/data/kungfu/starterKungfu.js"));
const { CLASSIC_STARTER_SKILLS } = await import(resolve(root, "src/domain/data/kungfu/classicKungfu.js"));
const { TOME_ART_MOVES } = await import(resolve(root, "src/domain/rules/lore/tomeArts.js"));
const { TOME_UNITY_MOVE: UNITY_ART_MOVE } = await import(resolve(root, "src/domain/rules/lore/tomeUnity.js"));
const existing = existsSync(outPath) ? (await import(outPath)).MARTIAL_MAPPING_TABLE : {};

const { NAME_RULES: RULES } = await import(resolve(root, "src/domain/data/kungfu/martialMapping.js"));
const QI = /息|吐纳|调|周天|纳气|养气|心经|咒|诀|功$|坐|禅|普照|佛光/;
const HARD = /桩|金身|铁布|硬|摔|跌/;
const EAR = /^听/;

function guess(skill) {
  const name = String(skill.name || "");
  if (skill.type === "内功") return { arts: ["内功"] };
  if (skill.type === "轻功") return { arts: ["轻功"] };
  const arts = [];
  for (const [re, key] of RULES) if (re.test(name) && !arts.includes(key)) arts.push(key);
  if (arts.length) return { arts: arts.slice(0, 2) };
  if (EAR.test(name)) return { arts: ["耳功"] };
  if (HARD.test(name)) return { arts: ["硬功"] };
  if (skill.moveType === "状态" || QI.test(name)) return { arts: ["内功"] };
  if (/步|风|云|雁|燕|鹤|穿|游/.test(name)) return { arts: ["轻功"] };
  return null; // 未登记：运行时按类型兜底，测试打印清单
}

const pool = [
  ...Object.values(SKILL_CATALOG).flat(),
  ...STARTER_SKILLS, ...CLASSIC_STARTER_SKILLS,
  ...Object.values(TOME_ART_MOVES || {}).flat(),
  ...(UNITY_ART_MOVE ? [UNITY_ART_MOVE] : []),
];
const table = { ...existing };
let added = 0;
for (const s of pool) {
  if (!s?.id || table[s.id]) continue;
  const g = guess(s);
  if (!g) continue;
  table[s.id] = { name: s.name, ...g };
  added += 1;
}
const lines = Object.entries(table)
  .sort(([a], [b]) => a.localeCompare(b))
  .map(([id, e]) => `  ${JSON.stringify(id)}: Object.freeze({ name: ${JSON.stringify(e.name)}, arts: Object.freeze(${JSON.stringify(e.arts)})${e.mode ? `, mode: ${JSON.stringify(e.mode)}` : ""} }),`);
writeFileSync(outPath, `// A2 武学一级映射表（设计稿第二章）：武学 id → 取艺路数（十八功键，至多两路）；招式继承所属武学。
// 由 scripts/kungfu/buildMartialMapping.mjs 按类型与名称关键词初填，人工可直接改行；重跑脚本不覆盖已有行。
// 厨艺功法 ART-01~60 不在此表，直接读条目自带 links；未登记武学运行时按类型兜底（外功→拳法、内功→内功、轻功→轻功）。
export const MARTIAL_MAPPING_TABLE = Object.freeze({
${lines.join("\n")}
});
`);
console.log(`共 ${pool.length} 门，表内 ${Object.keys(table).length} 行，本次新增 ${added} 行`);
const miss = pool.filter((s) => s?.id && !table[s.id]).map((s) => `${s.id}:${s.name}`);
if (miss.length) console.log("未登记：", miss.join(" "));
