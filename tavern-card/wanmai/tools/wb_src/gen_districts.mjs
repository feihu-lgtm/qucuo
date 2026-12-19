// 从天都·曲措仓库生成各据点的街巷房舍条目：按据点分段，每段十来处房舍，按房舍名触发。
import fs from 'fs'; import path from 'path'; import { pathToFileURL } from 'url';
const [, , Q, OUT] = process.argv; const dir = path.join(Q, 'src/content/district');
const clean = s => String(s || '').replace(/[\u3000\s]+/g, ' ').trim();
const GENERIC = new Set(['灶房', '起居室', '菜园子', '后院', '前厅', '大堂', '厨房', '院子', '门口', '客房', '柴房', '马厩', '仓库', '库房', '卧房', '里屋', '后厨', '厢房', '正堂', '天井', '书房', '偏厅', '阁楼', '地窖', '酒窖']);
const out = [];
for (const f of fs.readdirSync(dir).filter(x => x.endsWith('.js') && !x.includes('test'))) {
  let m; try { m = await import(pathToFileURL(path.join(dir, f)).href); } catch (e) { continue; }
  const d = (m.default || m).district || {};
  for (const [place, info] of Object.entries(d)) {
    const rooms = Object.entries(info.rooms || {}).filter(([, r]) => r && r.desc);
    for (let i = 0; i < rooms.length; i += 10) {
      const part = rooms.slice(i, i + 10);
      const keys = part.map(([n]) => n).filter(n => !GENERIC.has(n) && n.length >= 2);
      out.push({ group: '24_据点街巷', title: `${place}街巷·其${i / 10 + 1}`, keys: keys.length ? keys : [place + '街巷'],
        body: `<${place}街巷>\n${part.map(([n, r]) => `${n}｜${clean(r.desc).slice(0, 260)}${r.exits ? '　通往' + Object.values(r.exits).join('、') : ''}`).join('\n')}\n</${place}街巷>` });
    }
  }
}
fs.writeFileSync(path.join(OUT, 'batch_24.json'), JSON.stringify(out)); console.log('batch_24.json', out.length, Math.round(out.reduce((a, b) => a + b.body.length, 0) / out.length));
