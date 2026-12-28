// 世界书离线检查：按「酒馆激活 → 拼成一条消息 → 提示词模板整条编译」的顺序真跑一遍。
// 用法：node worldbook.mjs [--list]    依赖 ejs；--list 逐条列出常驻
import ejs from 'ejs';import fs from 'fs';import path from 'path';import { fileURLToPath } from 'url';import assert from 'assert';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const LIMIT = 32000;const book = JSON.parse(read('worldbook/manifest.json')).entries.map(e => ({ ...e.entry, role: e.role, file: e.file, text: read('worldbook/' + e.file) }));
const len = s => [...s].length;const get = (o, p) => p.split('.').reduce((a, k) => a == null ? undefined : a[k], o);
const OPT = { async: true, outputFunctionName: 'print', _with: true, localsName: 'locals', client: true };
const run = async (src, c) => src.includes('<%') ? ejs.compile(src, OPT)(c, x => x, () => ({ template: '' }), e => { throw e; }) : src;
const ctx = state => { const c = { miss: [], getvar: (k, o = {}) => get({ stat_data: state }, k) ?? o.defaults, getwi: async t => { const e = book.find(d => d.comment === t || d.comment.match(t));if (!e) { c.miss.push(String(t));return ''; } return run(e.text, c); } };return c; };
const depth = e => e.extensions?.position === 4;
const prompt = async (state, said = '') => { const on = book.filter(e => e.enabled && (e.constant || e.keys.some(k => said.includes(k)))).sort((a, b) => a.insertion_order - b.insertion_order);const c = ctx(state);const out = await run(on.filter(e => !depth(e)).map(e => e.text).join('\n'), c);assert.deepEqual(c.miss, [], '取不到的条目');return { on, out, n: len(out) + on.filter(depth).reduce((a, e) => a + len(e.text), 0) }; };
const cases = JSON.parse(read('state-cases.json')).cases.filter(c => c.valid);const always = book.filter(e => e.constant && e.enabled);
let pass = 0, fail = 0;const t = async (n, f) => { try { const r = await f();pass++;console.log('✓', n, r || ''); } catch (e) { fail++;console.log('✗', n, '→', e.message.split('\n')[0]); } };
await t('编号与标题都不重复', () => { assert.equal(new Set(book.map(e => e.id)).size, book.length);assert.equal(new Set(book.map(e => e.comment)).size, book.length);return `${book.length} 条，启用 ${book.filter(e => e.enabled).length}`; });
await t('世界书目录与清单一一对应', () => { const d = path.join(ROOT, 'worldbook');const have = fs.readdirSync(d).filter(x => fs.statSync(path.join(d, x)).isDirectory()).flatMap(x => fs.readdirSync(path.join(d, x)).map(f => x + '/' + f)).sort();assert.deepEqual(have, book.map(e => e.file).sort()); });
await t(`启用常驻源码不超过 ${LIMIT} 字`, () => { const n = always.reduce((a, e) => a + len(e.text), 0);assert(n <= LIMIT, n);return `${always.length} 条，${n} 字`; });
await t('每条模板单独能编译', () => { const l = book.filter(e => e.text.includes('<%'));l.forEach(e => { try { ejs.compile(e.text, OPT); } catch (x) { throw new Error(e.file + ' ' + x.message); } });return l.length + ' 条'; });
await t('全书所有模板拼在一起也能编译（变量不重名）', () => { ejs.compile(book.map(e => e.text).join('\n'), OPT); });
await t('常驻与关键词条目都不会把模板源码漏给模型', async () => { for (const c of cases) { const r = await prompt(c.state, '我去做菜，问问练武场怎么学武，再看看商队和铺子');assert(!/<%|getvar\(|const /.test(r.out)); } });
await t('数据条目都停用、无关键词，内容是合法 JSON', () => { const l = book.filter(e => e.comment.startsWith('数据·'));assert(l.length);l.forEach(e => { assert(!e.enabled && !e.constant && !e.keys.length, e.comment);JSON.parse(e.text); });return l.length + ' 条'; });
await t('到了哪里就只放哪里的风土', async () => { for (const [w, d, k] of [['南直隶·苏州', '阊门', '南直隶'], ['吕宋', '马尼拉', '欧罗巴'], ['乌思藏', '拉萨', '高原'], ['四川·曲措乡', '鱼定村·村口', '四川']]) { const s = structuredClone(cases[0].state);Object.assign(s.世界, { 当前位置: w, 当前地点: d });const { out } = await prompt(s);const hit = [...out.matchAll(/玩家眼下就在(.+?)，/g)].map(m => m[1]);assert.deepEqual(hit, [k]);assert(out.includes(book.find(e => e.comment === '大区·' + k).text.trim().slice(0, 40))); } });
await t('当下场景的条件条目真的出了内容', async () => { const { out } = await prompt(cases[0].state);for (const k of ['在鱼定村的人：', '【暗流】', '从鱼定村出去：', '今天是']) assert(out.includes(k), k); });
for (const c of cases) await t('实际注入字数 ' + c.id, async () => { const r = await prompt(c.state);return `${r.n} 字（未计状态变量）`; });
if (process.argv.includes('--list')) for (const e of always) console.log(e.id, len(e.text), e.file);
console.log(`${pass} 通过，${fail} 失败`);process.exitCode = fail ? 1 : 0;
