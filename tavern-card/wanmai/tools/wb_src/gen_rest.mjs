// 从天都·曲措仓库生成其余系统：各规则文件开头的中文说明汇成规则条目；悬赏护送委托、馆子菜单、藏书、开局预设、可传授技能；
// 势力关系网与声誉档位、地图路程；以及按地点抽路上事件、放当地对手、放出口与路程、宿敌追杀、残篇合卷与伏击的条件条目。
import fs from 'fs'; import path from 'path'; import { pathToFileURL } from 'url';
const [, , Q, OUT] = process.argv; const S = path.join(Q, 'src'); const imp = p => import(pathToFileURL(path.join(S, p)).href);
const J = x => JSON.stringify(x); const clean = s => String(s || '').replace(/\s+/g, ' ').trim();
// 一、规则说明：取每个文件开头的中文注释，去掉代码字样
function header(file) { const lines = fs.readFileSync(file, 'utf8').split('\n'); const out = [];
  for (const l of lines) { const t = l.trim(); if (t.startsWith('//')) { out.push(t.replace(/^\/\/+\s?/, '')); continue; } if (t.startsWith('/*') || t.startsWith('*')) { out.push(t.replace(/^\/?\*+\/?\s?/, '')); continue; } if (!t) { if (out.length) out.push(''); continue; } break; }
  let s = out.join(' ').replace(/#\d+\s*/g, '').replace(/`[^`]*`/g, '').replace(/\([^()]*[a-zA-Z_]{3,}[^()]*\)/g, '').replace(/（[^（）]*[a-zA-Z_]{4,}[^（）]*）/g, '').replace(/\b[A-Za-z_][\w.]*\(\)?/g, '').replace(/[→=<>{}\[\]]/g, '').replace(/\s+/g, ' ').trim();
  s = s.replace(/[，、；:：]\s*(?=[，。；])/g, '').replace(/\s([，。；、])/g, '$1');
  return /[\u4e00-\u9fff]{12,}/.test(s) ? s : ''; }
const TOPIC = { nemesis: ['宿敌', ['宿敌', '追杀', '刺客', '假死', '绰号']], letters: ['书信', ['书信', '信鸽', '来信', '回信', '约会']], life: ['生计与名望', ['生计', '名望', '人情账']], economy: ['经济', ['鉴定', '拍卖', '讲价', '赌石', '保状', '施粥', '铁匠', '打造', '腐坏', '切磋']], checks: ['检定', ['检定', '谈判', '说服']], map: ['地图', ['伏击', '安全屋', '宅院', '隐秘']], livingWorld: ['活的世界', ['街头', '世道', '人物动向']], kitchen: ['厨房', ['借灶', '酿酒', '营地做饭', '斗厨', '作坊', '保鲜', '施粥']], festival: ['节庆仪典', ['仪典', '欢喜擂台', '马厩']], follower: ['跟随者', ['跟随者']], lore: ['天烹录', ['夺书', '抄本', '合卷']], tavernSim: ['经营', ['经营', '营业']], time: ['时辰', ['时辰', '日程']], companion: ['同伴', ['同伴装备', '双人羁绊', '同伴动物']] };
const rules = [];
for (const [dir, [label, keys]] of Object.entries(TOPIC)) { const d = path.join(S, 'domain/rules', dir); if (!fs.existsSync(d)) continue;
  const items = fs.readdirSync(d).filter(f => f.endsWith('.js') && !f.includes('test') && !/Copy|Helpers|Store|parse/i.test(f)).map(f => header(path.join(d, f))).filter(Boolean);
  for (let i = 0; i < items.length; i += 8) rules.push({ group: '27_系统规则', title: `规则·${label}${items.length > 8 ? '·其' + (i / 8 + 1) : ''}`, keys, body: `<规则·${label}>\n${items.slice(i, i + 8).map(x => '- ' + x).join('\n')}\n</规则·${label}>` }); }
// 规则说明改为手写（开发注释不适合直接给模型），此处不再输出
// 二、资料
const data = [];
const bq = (await imp('domain/data/quests/bountyQuests.js')).BOUNTY_QUESTS || [], eq = (await imp('domain/data/quests/escortQuests.js')).ESCORT_QUESTS || [];
data.push({ group: '28_资料', title: '悬赏榜', keys: ['悬赏', '缉拿', '海捕'], body: '<悬赏榜>\n' + bq.map(b => `- ${b.title}｜在${b.area}｜目标${b.target}｜赏银${b.reward}两`).join('\n') + '\n悬赏多贴在土司府前厅的告示板和各地衙门，拿到人或首级回去交差领赏，照任务规矩建档。\n</悬赏榜>' });
data.push({ group: '28_资料', title: '护送活计', keys: ['护送', '押送', '押镖', '走镖'], body: '<护送>\n' + eq.map(e => `- ${e.title}｜从${(e.fromLocations || []).join('或')}出发｜送到${e.targetLocation}交给${e.targetNpc}｜货：${e.cargo}｜酬银${e.reward}两`).join('\n') + '\n路上照路上事件和行商规矩走，货丢了要赔。\n</护送>' });
try { const cf = await imp('domain/data/quests/commissionFacts.js'); const arr = Object.values(cf).find(v => Array.isArray(v)) || []; if (arr.length) data.push({ group: '28_资料', title: '委托', keys: ['委托', '托付', '跑腿'], body: '<委托>\n' + arr.slice(0, 40).map(x => '- ' + clean(typeof x === 'string' ? x : (x.title || x.name || '') + (x.desc ? '｜' + x.desc : ''))).filter(s => s.length > 3).join('\n') + '\n</委托>' }); } catch (e) {}
const menus = (await imp('domain/data/buildings/menuData.js')).SERVICE_MENUS || {};
for (const [k, arr] of Object.entries(menus)) data.push({ group: '28_资料', title: `菜单·${k}`, keys: [k + '菜单', ...arr.map(x => x.name)], body: `<${k}的菜单>\n` + arr.map(x => `- ${x.name}｜${x.price}文${x.buff ? '｜吃了一时间' + x.buff + '+' + x.val : ''}｜${clean(x.desc)}`).join('\n') + `\n</${k}的菜单>` });
const lib = await imp('domain/data/buildings/libraryData.js'); const books = Object.values(lib).filter(Array.isArray).flat();
data.push({ group: '28_资料', title: '藏书', keys: ['藏书', '书肆', '藏经阁', ...books.map(b => b.name)], body: '<藏书>\n' + books.map(b => `- ${b.name}｜${b.topic}${b.price ? '｜' + b.price + '两' : '｜可借阅'}${b.skillEntry ? '｜读通可学「' + b.skillEntry.name + '」（' + b.skillEntry.type + '）' : ''}｜${clean(b.desc)}`).join('\n') + '\n</藏书>' });
const pre = (await imp('domain/data/presets/qucuo.js')).QUCUO_PRESET || {};
const ch = pre.char || {}, dao = pre.dao || {}, inv = (pre.inv || []).map(x => typeof x === 'string' ? x : x.name).filter(Boolean);
data.push({ group: '28_资料', title: '开局预设', keys: ['出身', '开局', '自报家门', '路引', '赌石邀帖'], body: `<开局预设>\n游戏原版的开局：主角是个没有姓氏可报、没有师门故旧的外乡人，揣着天都镇玉器轩温掌柜托人捎来的赌石邀帖走进曲措乡。初始气血${(ch.hp || [])[0] || ''}/${(ch.hp || [])[1] || ''}，七维${Object.entries(ch.special || {}).map(([k, v]) => k + v).join('、')}，银两${ch.money}两，信鸽${ch.pigeons}只，会一路${(pre.skills || []).map(x => x.name).join('、')}，随身带着${inv.join('、')}。开局时天象是${dao.sign || ''}，乡里的传闻有：${(dao.rumor || []).join('；')}。玩家自报家门时，可以照这个底子来，也可以另说一个出身。\n</开局预设>` });
const kb = pre['知识基底'] || [];
data.push({ group: '28_资料', title: '开局时谁知道什么', keys: ['传闻', '风声', '谁知道', '打听'], body: '<开局时的知情者>\n' + kb.filter(k => k.摘要).map(k => `- ${k.摘要}　知道的人：${(k.知晓者 || []).map(x => x.name + '（' + (x.途径 || '') + '）').join('、')}`).join('\n') + '\n打听这些事要找对人；不知道的人只会说听不懂或敷衍过去。\n</开局时的知情者>' });
const op = (pre.opening || []).filter(x => x.t === 'desc').map(x => clean(x.text)).join('\n\n');
if (op) fs.writeFileSync(path.join(OUT, 'opening_qucuo.txt'), op);
for (const f of fs.readdirSync(path.join(S, 'content/teachableSkill'))) { const m = await imp('content/teachableSkill/' + f); const d0 = m.default || m; const all = Object.values(d0).flatMap(v => (v && typeof v === 'object') ? Object.values(v) : []).filter(x => x && x.name);
  for (let i = 0; i < all.length; i += 20) data.push({ group: '28_资料', title: `可传授技艺·${/Zhongyuan/.test(f) ? '中原厨艺' : /culinary/i.test(f) ? '厨艺' : '武艺'}·其${i / 20 + 1}`, keys: all.slice(i, i + 20).map(x => x.name), body: '<可传授技艺>\n' + all.slice(i, i + 20).map(x => `- ${x.name}${x.teacher ? '｜师父' + x.teacher : ''}${x.where || x.district ? '｜在' + (x.where || x.district) : ''}${x.price ? '｜' + x.price + '两' : ''}｜${clean(x.desc || x.effect || '')}`).join('\n') + '\n</可传授技艺>' }); }
const fw = await imp('domain/data/factions/factionWeb.js'); const KIND = { ally: '交好', rival: '不和', enemy: '死仇', vassal: '依附', trade: '往来' };
data.push({ group: '28_资料', title: '势力关系网', keys: ['势力', '交好', '死仇', '关系网'], body: '<势力关系网>\n' + Object.entries(fw.FACTION_CIRCLES || {}).map(([k, v]) => `${k}：${v.filter(x => /[\u4e00-\u9fff]/.test(x)).join('、')}`).join('\n') + '\n' + (fw.FACTION_EDGES || []).filter(e => /[\u4e00-\u9fff]/.test(e.from + e.to)).map(e => `${e.from}与${e.to}${KIND[e.kind] || e.kind}`).join('；') + '。\n对一家做了好事或坏事，与它交好的会跟着高看或记恨你，与它为敌的反过来；牵连的声誉变化比本家小。\n</势力关系网>' });
const mp = (await imp('domain/data/map/qucuoMap.js')).QUCUO_MAP || {}; const DIR = { n: '北', s: '南', e: '东', w: '西', ne: '东北', nw: '西北', se: '东南', sw: '西南' };
data.push({ group: '28_资料', title: '曲措路程', keys: ['怎么走', '路程', '往北', '往南', '往东', '往西'], body: '<曲措路程>\n' + Object.entries(mp).map(([k, v]) => `${k}：${Object.entries(v.exits || {}).map(([d, t]) => DIR[d] + '通' + t).join('，')}`).join('\n') + '\n相邻据点之间步行约半日，骑马快一倍，翻山或大雪时加倍。\n</曲措路程>' });
fs.writeFileSync(path.join(OUT, 'batch_28.json'), JSON.stringify(data)); console.log('batch_28', data.length);
// 三、条件条目
const ejs = [];
const evDir = path.join(S, 'domain/data/roadEvents'); const evs = [];
for (const f of fs.readdirSync(evDir).filter(x => /^events/.test(x))) { const m = await imp('domain/data/roadEvents/' + f); for (const v of Object.values(m)) if (Array.isArray(v)) v.forEach(e => { if (e && e.name && e.seed) evs.push({ n: e.name, w: e.where || [], s: clean(e.seed), c: e.check || '', d: e.dc || '' }); }); }
ejs.push({ group: '29_条件', title: '路上事件', constant: true, body: `<%
const 世 = getvar('stat_data.世界', { defaults: {} }) || {}; const 队 = getvar('stat_data.商队.队伍', { defaults: {} }) || {};
const 在途 = Object.values(队).some(t => (t.余程 || 0) > 0) || /路|途|道|山口|垭口|渡/.test(String(世.当前地点 || ''));
const 库 = ${J(evs)};
let 抽 = [];
const 张值 = (getvar('stat_data.$flags.紧张度', { defaults: { 当前值: 35 } }) || {}).当前值 || 35;
if (在途 && Math.random() < 0.25 + 张值 / 250) { const 地 = String(世.当前位置 || '') + String(世.当前地点 || ''); const 合 = 库.filter(e => e.w.some(x => 地.includes(x) || /官道|山道/.test(x))); const 源 = 合.length ? 合 : 库; 抽 = [源[Math.floor(Math.random() * 源.length)]]; }
%>
<% if (抽.length) { const e = 抽[0]; %>路上可以出一件事（自然地写进去，也可以按情势略过）：「<%= e.n %>」——<%= e.s %><%= e.c ? '应对看' + e.c + '，难度' + e.d + '。' : '' %><% } %>` });
const poolC = {}; const rgDir = path.join(S, 'content/residentGroup');
for (const f of fs.readdirSync(rgDir).filter(x => x.endsWith('.js') && !x.includes('test'))) { const m = await imp('content/residentGroup/' + f); const walk = o => { if (Array.isArray(o)) o.forEach(walk); else if (o && typeof o === 'object') { if (o.name && o.beast) { const place = o.homeDistrict || f.replace('.js', ''); (poolC[place] = poolC[place] || []).push({ n: o.name, l: ['檐下灰雀','林间鸣鸠','溪上白鹭','草原苍鹰','雪峰金雕','九天鹏举'][Math.max(0, Math.min(5, o.levelCap || 0))] }); } else Object.values(o).forEach(walk); } }; walk(m.default || m); }
ejs.push({ group: '29_条件', title: '当地对手', constant: true, body: `<%
const 世 = getvar('stat_data.世界', { defaults: {} }) || {}; const 战 = getvar('stat_data.主角.武学.战况', { defaults: null });
const 地 = String(世.当前位置 || '') + String(世.当前地点 || ''); const 池 = ${J(poolC)};
const 野 = /草甸|山|谷|林|道|渡|雪|墟/.test(地);
let 列 = [];
if (Array.isArray(池)) 列 = 池.filter(x => x.w && 地.includes(x.w)).slice(0, 3); else for (const k of Object.keys(池)) if (地.includes(k)) 列 = 池[k].slice(0, 3);
%>
<% if (野 && 列.length) { %>这一带出没的野兽：<%= 列.map(x => x.n + '（' + x.l + '）').join('、') %>。真要交手时照人物与敌人面板的格式出敌人面板。<% } %>` });
const mapC = Object.fromEntries(Object.entries(mp).map(([k, v]) => [k, Object.entries(v.exits || {}).map(([d, t]) => DIR[d] + '是' + t).join('，')]));
ejs.push({ group: '29_条件', title: '出口与路程', constant: true, body: `<%
const 地 = String(getvar('stat_data.世界.当前地点', { defaults: '' }) || ''); const 图 = ${J(mapC)};
const 据 = Object.keys(图).find(k => 地.startsWith(k));
%>
<% if (据) { %>从<%= 据 %>出去：<%= 图[据] %>。<% } %>` });
const { SKILL_CATALOG } = await imp('domain/data/kungfu/catalog/index.js'); const cnt = {};
for (const arts of Object.values(SKILL_CATALOG)) for (const a of arts) { const note = (a.unlock && a.unlock.note) || ''; for (const m of note.matchAll(/声誉\s*≥\s*(-?\d+)（([^）]+)）/g)) { const lab = m[2].replace(/[^\u4e00-\u9fff]/g, ''); if (lab.length >= 2 && lab.length <= 6) { const k = m[1] + '|' + lab; cnt[k] = (cnt[k] || 0) + 1; } } }
const best = {}; for (const [k, c] of Object.entries(cnt)) { const [m, l] = k.split('|'); if (c >= 3 && (!best[m] || c > best[m].c)) best[m] = { l, c }; }
let tiers = Object.entries(best).map(([m, v]) => ({ l: /可学$/.test(v.l) ? '外客' : v.l, m: +m }));
tiers.sort((a, b) => a.m - b.m);
ejs.push({ group: '29_条件', title: '声誉档位', constant: true, body: `<%
const 声 = getvar('stat_data.江湖.声誉', { defaults: {} }) || {}; const 档 = ${J(tiers)};
const 名 = v => { if (v < 0) return '交恶'; let r = 档[0].l; for (const t of 档) if (v >= t.m) r = t.l; return r; };
const 列 = Object.entries(声).map(([k, v]) => k + '：' + 名(v) + '（' + v + '）');
%>
声誉在零以下是交恶，越低越敌对；零以上的档位从低到高是 <%= 档.map(t => t.l + '（' + t.m + '起）').join('、') %>；功法谱和任务门槛里写的档位按这个算。<%= 列.length ? '你眼下在各家眼里：' + 列.join('；') + '。' : '' %>` });
ejs.push({ group: '29_条件', title: '宿敌追杀', constant: true, body: `<%
const 敌 = getvar('stat_data.江湖.宿敌', { defaults: {} }) || {};
const 追 = Object.entries(敌).filter(([, x]) => x.追杀令 && !x.假死);
const 回 = Object.entries(敌).filter(([, x]) => x.假死);
const 现 = 追.length && Math.random() < 0.3 ? 追[Math.floor(Math.random() * 追.length)] : null;
%>
<% if (现) { %>宿敌<%= 现[0] %>（<%= 现[1].绰号 %>）的追杀令还在：这一轮可以让刺客或眼线在附近出现，冲着<%= 现[1].仇由 %>来；他的弱点是<%= 现[1].伤疤弱点 || '未明' %>。<% } %>
<% if (回.length && Math.random() < 0.1) { const r = 回[0]; %>传言里已经死了的<%= r[0] %>，可能在这时候露面——假死的人总会回来讨账。<% } %>` });
ejs.push({ group: '29_条件', title: '残篇合卷与夺书', constant: true, body: `<%
const 账 = getvar('stat_data.世界.天烹录', { defaults: {} }) || {}; const 名 = getvar('stat_data.主角.基础信息.姓名', { defaults: '' });
const 卷 = { 蜀卷: ['剑气分鲜篇','丹火养脉篇','泥灶归真篇'], 藏卷: ['寒泉大铜篇','止戈大宴篇','欢喜燃焰篇'], 滇卷: ['百草化蛊篇','千机炼毒篇','本味真源篇'] };
const 我 = Object.keys(账).filter(k => 账[k] === '主角' || (名 && 账[k] === 名));
const 齐 = Object.entries(卷).filter(([, ps]) => ps.every(p => 我.includes(p))).map(([k]) => k);
const 声 = (getvar('stat_data.主角.名号.厨名.声望', { defaults: 0 }) || 0) + (getvar('stat_data.主角.名号.侠名.声望', { defaults: 0 }) || 0);
%>
<% if (我.length) { %>主角手里有《三江天烹录》残篇：<%= 我.join('、') %>。<%= 齐.length ? 齐.join('、') + '三篇已齐，可以在正文里写出参悟，按绝学觉醒的方式写入这一卷的武功。' : '' %><%= 我.length === 9 ? '九篇俱全，可以领悟天烹归元的意境，按意境觉醒的方式写入。' : '' %><% if (声 > 200 && Math.random() < 0.2) { %>残篇在身、名声在外，夺书的人会找上门：可以安排一队伏击，来路按残篇原主的仇家定。<% } %><% } %>
残篇换手时，在世界的天烹录账本里把那一篇的持有者改成新主人（主角就写主角）。` });
fs.writeFileSync(path.join(OUT, 'batch_29.json'), JSON.stringify(ejs)); console.log('batch_29', ejs.length, '路上事件', evs.length, '野兽据点', Object.keys(poolC).length, '声誉档', tiers.map(t => t.l).join('、'));
