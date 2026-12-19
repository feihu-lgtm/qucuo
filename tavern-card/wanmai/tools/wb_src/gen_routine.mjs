// 从天都·曲措的常驻人物生成「此刻在场的人」：按所在据点和时辰，放出谁在哪间屋子、在做什么。
import fs from 'fs'; import path from 'path'; import { pathToFileURL } from 'url';
const [, , Q, OUT] = process.argv; const S = path.join(Q, 'src'); const imp = p => import(pathToFileURL(path.join(S, p)).href);
const clean = s => String(s || '').replace(/\s+/g, ' ').trim();
const by = {};
const rg = path.join(S, 'content/residentGroup');
for (const f of fs.readdirSync(rg).filter(x => x.endsWith('.js') && !x.includes('test'))) { const m = await imp('content/residentGroup/' + f);
  const walk = (o, place) => { if (Array.isArray(o)) { o.forEach(x => walk(x, place)); return; } if (!o || typeof o !== 'object') return;
    if (o.name && o.kungfu) { if (o.beast || o.cannotSpeak) return; const p = o.homeDistrict || place; const night = /夜|酒|暗市|赌|花池|风月|歌|鬼灯|渡鸦|画舫|舫|戏/.test((o.title || '') + (o.innerRoom || '') + (o.tradeStyle || ''));
      (by[p] = by[p] || []).push([o.name.split('·').pop(), clean(o.innerRoom || ''), clean((o.title || '').slice(0, 18)), clean((o.hobby || '').slice(0, 26)), night ? 1 : 0]); return; }
    for (const [k, v] of Object.entries(o)) walk(v, typeof v === 'object' && !Array.isArray(v) && /[\u4e00-\u9fff]/.test(k) && !o.name ? k : place); };
  walk(m.default || m, f.replace('.js', '')); }
const body = `<%
const 世 = getvar('stat_data.世界', { defaults: {} }) || {}; const 主 = getvar('stat_data.主要NPC', { defaults: {} }) || {}; const 伴 = getvar('stat_data.同伴', { defaults: {} }) || {};
const 地 = String(世.当前地点 || ''); const 据 = 地.split('·')[0]; const 屋 = 地.split('·').slice(1).join('·');
const 表 = ${JSON.stringify(by)};
const 时表 = {子:0,丑:2,寅:4,卯:6,辰:8,巳:10,午:12,未:14,申:16,酉:18,戌:20,亥:22}; const 点 = 时表[String(世.时辰 || '辰')[0]] ?? 8;
const 段 = 点 >= 6 && 点 < 18 ? '昼' : 点 >= 18 && 点 < 22 ? '闲' : '夜';
const 人 = (表[据] || []).filter(([n]) => !伴[n] && !(主[n] && 主[n].当前位置 && !String(主[n].当前位置).includes(据)));
const 在 = 人.filter(x => 段 === '夜' ? x[4] : true).map(([n, r, t, h, ng]) => ({ n, r, 做: 段 === '昼' ? (t || '忙自己的营生') : 段 === '闲' ? (h || '歇着') : (t || '守着夜') }));
在.sort((a, b) => (屋 && b.r && 屋.includes(b.r) ? 1 : 0) - (屋 && a.r && 屋.includes(a.r) ? 1 : 0));
%>
<% if (在.length) { %>此刻（<%= 世.时辰 %>）在<%= 据 %>的人：<%= 在.slice(0, 8).map(x => x.n + (x.r ? '在' + x.r : '') + '，' + x.做).join('；') %>。白天各守营生，傍晚做闲事，夜里多已歇下，只有做夜里营生的还醒着。正文只写此刻真的在场的人。<% } %>`;
fs.writeFileSync(path.join(OUT, 'batch_30.json'), JSON.stringify([{ group: '29_条件', title: '此刻在场的人', constant: true, body }])); console.log('据点', Object.keys(by).length, '人', Object.values(by).reduce((a, b) => a + b.length, 0));
