// 从天都·曲措仓库生成任务条目：每个任务一条，按任务名与委托人触发。
import fs from 'fs'; import path from 'path'; import { pathToFileURL } from 'url';
const [, , Q, OUT] = process.argv; const dir = path.join(Q, 'src/content/quest');
const clean = s => String(s || '').replace(/\s+/g, ' ').trim(); const cut = (s, n) => { s = clean(s); return s.length > n ? s.slice(0, n) + '……' : s; };
const NSFW = /后庭|玉塞|春药|媚药|淫|交合|乳/;
const out = []; const seen = new Set();
for (const f of fs.readdirSync(dir).filter(x => x.endsWith('.js') && !x.includes('test'))) {
  let m; try { m = await import(pathToFileURL(path.join(dir, f)).href); } catch (e) { continue; }
  const d = m.default || m; const qs = d.quest || {};
  for (const q of Object.values(qs)) { if (!q || !q.title || seen.has(q.title)) continue; seen.add(q.title);
    const gate = Object.entries(q.requiresFactionRep || {}).map(([k, v]) => `${k}声誉≥${v}`).concat(Object.entries(q.requiresFavor || {}).map(([k, v]) => `${k}好感≥${v}`)).join('、');
    const stages = (q.stages || []).map((s, i) => { const loc = s.requireLocation ? [s.requireLocation.district, s.requireLocation.inner].filter(Boolean).join('·') : '';
      const ch = (s.choices || []).map(c => clean(c.label)).filter(Boolean); const txt = `${i + 1}. ${loc ? '在' + loc + '，' : ''}${cut(s.playerHint || s.description, 70)}${ch.length ? '　可选：' + ch.join(' / ') : ''}`; return NSFW.test(txt) ? `${i + 1}. （此段从略）` : txt; });
    const body = `<任务·${q.title}>\n委托人${q.giver || '未定'}${gate ? '，门槛' + gate : ''}。\n${NSFW.test(q.description || '') ? '' : cut(q.description, 160)}\n${stages.join('\n')}\n剧情可以照这条线走，也可以因玩家的选择偏离；接下时照变量规则在主角任务里建档。\n</任务·${q.title}>`;
    out.push({ group: '21_任务', title: `任务·${q.title}`, keys: [q.title, ...(q.giver ? [q.giver + '的委托'] : [])], body }); } }
fs.writeFileSync(path.join(OUT, 'batch_21.json'), JSON.stringify(out)); console.log('batch_21.json', out.length);
