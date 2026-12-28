// 风月条目本机导入：从天都·曲措仓库读人物数据，为每位有风月内容的人物生成一条世界书条目，
// 写进万麦二十四年卡工程的「16_风月」组，好感达到此人的亲近门槛或已入队且关系到心动以上才放出。
// 用法：node fengyue_import.mjs <qucuo仓库路径> <万麦卡工程路径>
import fs from 'fs';
import path from 'path';
import { pathToFileURL } from 'url';

const [, , QUCUO, PROJ] = process.argv;
if (!QUCUO || !PROJ) { console.error('用法：node fengyue_import.mjs <qucuo仓库路径> <万麦卡工程路径>'); process.exit(1); }
const imp = (p) => import(pathToFileURL(path.join(QUCUO, p)).href);

// 与生成人物卡时相同的露骨字眼表：别栏里被拿掉的句子，在这里按同一规则找回来
const NSFW = /乳头|乳尖|乳房|乳肉|屁穴|屁眼|后庭|玉塞|小穴|穴口|肠壁|欢爱|欢好|床笫|浪吟|颤吟|呻吟|交合|顶入|深顶|撅臀|私处|秘径|G点|高潮|采阴补阳|酥胸|玉兔|下体|阳具|肉棒|私密处|填满|顶透|快感|肉体欢愉|阴蒂|阴唇|阴道|阴户|阴茎|情动时|动情时/;
const splitClauses = (s) => String(s || '').replace(/[\u3000\s]+/g, ' ').trim().split(/(?<=[，；。！？、])|(?=以及)/);

// 1. 读人物：各据点常驻、三份冒险者、同伴档案（白栖雪、夏明珠、苏唐）
const people = new Map();
const add = (p, src) => { if (p && p.name) people.set(p.name, { ...(people.get(p.name) || {}), ...p, _src: src }); };
const rgDir = path.join(QUCUO, 'src/content/residentGroup');
for (const f of fs.readdirSync(rgDir).filter((x) => x.endsWith('.js') && !x.includes('test'))) {
  const m = await imp('src/content/residentGroup/' + f);
  for (const v of Object.values(m)) {
    const walk = (o) => { if (Array.isArray(o)) o.forEach(walk); else if (o && typeof o === 'object') { if (o.name && o.kungfu) add(o, 'src/content/residentGroup/' + f); else Object.values(o).forEach(walk); } };
    walk(v);
  }
}
for (const f of ['adventurers.js', 'adventurersIP.js', 'adventurersSnowland.js']) {
  const m = await imp('src/domain/data/adventurers/' + f);
  for (const v of Object.values(m)) if (Array.isArray(v)) v.forEach((p) => add(p, 'src/domain/data/adventurers/' + f));
}
const prof = (await imp('src/domain/data/npc/companionProfiles.js')).COMPANION_PROFILES || {};
for (const [key, p] of Object.entries(prof)) if (p && typeof p === 'object') add({ ...p, name: p.humanName || p.name || key }, 'src/domain/data/npc/companionProfiles.js#' + key);

// 2. 逐人收集没进人物卡的部分
const LAB = { likes: '喜好', hobby: '闲时', personality: '性格', brief: '外貌', fullBio: '来历', tradeStyle: '买卖' };
const BPL = { voice: '嗓音', habit: '小动作', build: '身段', face: '面容', skin: '肤色', clothing: '衣着', scent: '气味', height: '身量', hair: '头发', scars: '伤疤' };
const out = [];
for (const [name, p] of people) {
  const parts = [];
  const nsfw = typeof p.nsfw === 'string' && !p.nsfw.startsWith('(无') ? p.nsfw.trim() : '';
  if (nsfw) parts.push('风月描写：' + nsfw);
  if (p.nsfwProfile && typeof p.nsfwProfile === 'object') for (const [k, v] of Object.entries(p.nsfwProfile)) if (v) parts.push(`风月细档·${k}：${String(v).trim()}`);
  const bp = p.bodyProfile || {};
  if (bp.intimate) parts.push('体态·亲密：' + String(bp.intimate).trim());
  if (bp.sensitive) parts.push('体态·敏感：' + String(bp.sensitive).trim());
  for (const [k, lab] of Object.entries(LAB)) { const hit = splitClauses(p[k]).filter((c) => NSFW.test(c)); if (hit.length) parts.push(`${lab}（补全）：` + hit.join('')); }
  for (const [k, lab] of Object.entries(BPL)) { const hit = splitClauses(bp[k]).filter((c) => NSFW.test(c)); if (hit.length) parts.push(`体态·${lab}（补全）：` + hit.join('')); }
  const vi = (p.voicePrompt || {}).intimate; { const hit = splitClauses(vi).filter((c) => NSFW.test(c)); if (hit.length) parts.push('亲近以后的说话（补全）：' + hit.join('')); }
  const items = [...(p.carry || []), ...((p.stealables || {}).equipment || []), ...((p.stealables || {}).sundries || [])]
    .filter((x) => x && typeof x === 'object' && NSFW.test(String(x.name || '')));
  const seen = new Set();
  for (const x of items) if (!seen.has(x.name)) { seen.add(x.name); parts.push(`随身物件（补全）：${x.name}${x.quality ? '（' + x.quality + '）' : ''}${x.desc ? '，' + x.desc : ''}`); }
  if (!parts.length) continue;
  const th = (p.intimacy && typeof p.intimacy === 'object' && typeof p.intimacy.threshold === 'number') ? p.intimacy.threshold : 60;
  out.push({ name, th, src: p._src, parts });
}

// 2b. 现场写的部分：tools/fengyue_extra/<人名>.md，第一行必须是「成年确认：是」，第二行可写「亲近门槛：数字」，其后是正文
const extraDir = path.join(PROJ, 'tools/fengyue_extra'); const skipped = [];
if (fs.existsSync(extraDir)) for (const f of fs.readdirSync(extraDir).filter(x => x.endsWith('.md') && !x.startsWith('_'))) {
  const name = f.replace(/\.md$/, ''); const lines = fs.readFileSync(path.join(extraDir, f), 'utf8').split('\n');
  if (!/^成年确认[：:]\s*是/.test((lines[0] || '').trim())) { skipped.push(name + '（缺成年确认）'); continue; }
  let th = 60, start = 1; const m = (lines[1] || '').match(/^亲近门槛[：:]\s*(\d+)/); if (m) { th = +m[1]; start = 2; }
  const text = lines.slice(start).join('\n').trim(); if (!text) { skipped.push(name + '（正文为空）'); continue; }
  const old = out.find(o => o.name === name); if (old) old.parts.push('补写：' + text); else out.push({ name, th, src: 'tools/fengyue_extra/' + f, parts: ['风月描写：' + text] });
}
if (skipped.length) console.log('跳过：' + skipped.join('、'));

// 3. 写进卡工程：16_风月 组，每人一条，按亲近门槛放出
const manPath = path.join(PROJ, 'worldbook/manifest.json');
const man = JSON.parse(fs.readFileSync(manPath, 'utf8'));
man.entries = man.entries.filter((e) => !String(e.file || '').startsWith('16_风月/'));
const dir = path.join(PROJ, 'worldbook/16_风月');
fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
let id = Math.max(...man.entries.map((e) => e.entry.id)) + 1;
for (const o of out) {
  const esc = o.name.replace(/'/g, "\\'");
  const body = `<% {\nconst 主 = getvar('stat_data.主要NPC.${esc}', { defaults: null });\nconst 伴 = getvar('stat_data.同伴.${esc}', { defaults: null });\nconst 放 = (主 && (主.好感 || 0) >= ${o.th}) || (伴 && ['心动','告白','相许'].includes(伴.攻略));\n%>\n<% if (放) { %>\n<${o.name}·风月>\n${o.parts.join('\n')}\n</${o.name}·风月>\n<% } } %>\n`;   // 外层花括号隔开各条的变量，两人同时放出时才不会重名报错
  const safe = o.name.replace(/[\\/:*?"<>|]/g, '_');
  const rel = `16_风月/${String(id).padStart(3, '0')}-${safe}.md`;
  fs.writeFileSync(path.join(PROJ, 'worldbook', rel), body);
  man.entries.push({ key: `entry.${id}`, role: 'ordinary', file: rel, entry: { id, comment: `${o.name}·风月`, keys: [o.name], constant: false, enabled: true, insertion_order: 100 + id } });
  id++;
}
fs.writeFileSync(manPath, JSON.stringify(man, null, 2));
const report = out.map((o) => `${o.name}\t门槛${o.th}\t${o.parts.length}段\t${o.src}`).join('\n');
fs.writeFileSync(path.join(PROJ, 'tools/fengyue_import_report.tsv'), '人物\t亲近门槛\t段数\t来源\n' + report + '\n');
console.log(`已写入 ${out.length} 条风月条目到 16_风月 组；明细见 tools/fengyue_import_report.tsv`);
