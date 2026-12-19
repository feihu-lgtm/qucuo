// 万麦二十四年 · 展卷：唯一入口的展卷签与九面大屏。只读当楼变量，不写存档，不发消息。
(function () {
  const W = (function () { try { return window.parent && window.parent.document ? window.parent : window; } catch (e) { return window; } })();
  const D = W.document;
  const NS = 'wm-zj';
  const TABS = ['侠客', '行囊', '武学', '任务', '情缘', '灶台', '产业', '商队', '江湖'];
  const Q = { 白: '#d8d2c4', 绿: '#8fb57a', 蓝: '#7fa7c9', 紫: '#a98bd0', 橙: '#d9925a', 红: '#e0605a' };
  const STAGES = ['入门', '小成', '大成', '圆满', '登峰造极'];
  const LADDER_GAL = ['陌生', '相识', '熟络', '心动', '告白', '相许'];
  const LADDER_CHEF = ['学徒', '帮厨', '掌勺', '主厨', '宗师'];
  const TIERS = ['死敌', '交恶', '平常', '友善', '敬重', '生死之交'];
  const isObj = (v) => v && typeof v === 'object' && !Array.isArray(v);
  const ks = (o) => (isObj(o) ? Object.keys(o) : []);
  const num = (v) => (typeof v === 'number' && isFinite(v) ? v : null);
  const show = (v, fb) => (v === null || v === undefined || v === '' ? (fb ?? '未明') : String(v));

  // ---------- 清理旧实例（脚本重载时保持幂等） ----------
  ['#' + NS + '-tile', '#' + NS + '-panel', '#' + NS + '-style'].forEach((s) => { const n = D.querySelector(s); if (n) n.remove(); });

  const CSS = `
#${NS}-tile,#${NS}-panel{--bg:#0c0b09;--panel:#13120f;--item:#1b1915;--raise:#24211b;--line:#25231f;--line2:#3a362e;--t1:#ece6d6;--t2:#b9b19e;--t3:#8c8573;--note:#b9a68a;--red:#c8323a;--down:#e5675c;--gold:#cfa95a;--up:#8fb57a;--info:#7fa3b0;--lotus:#c99bb2;font-family:"Songti SC","STSong","Noto Serif SC","Source Han Serif SC","SimSun",serif;color:var(--t1);box-sizing:border-box}
#${NS}-tile *,#${NS}-panel *{box-sizing:border-box}
#${NS}-tile{position:fixed;z-index:9990;width:52px;height:52px;background:var(--panel);border:1px solid var(--line2);border-radius:2px;color:var(--t2);display:flex;align-items:center;justify-content:center;cursor:pointer;touch-action:none;padding:0}
#${NS}-tile:hover,#${NS}-tile:focus-visible{color:var(--t1);border-color:var(--t3);outline:none}
#${NS}-tile .dot{position:absolute;top:-4px;right:-4px;width:8px;height:8px;background:var(--red);display:none}
#${NS}-tile.unread .dot{display:block}
#${NS}-panel{position:fixed;z-index:9991;inset:0;display:none;align-items:center;justify-content:center;background:rgba(12,11,9,.72)}
#${NS}-panel.open{display:flex}
.${NS}-box{width:min(1120px,96vw);height:min(760px,92vh);background:var(--panel);border:1px solid var(--line2);display:flex;flex-direction:column}
.${NS}-head{flex:none;display:flex;align-items:flex-end;gap:14px;padding:0 20px;min-height:52px;border-bottom:1px solid var(--line);overflow-x:auto}
.${NS}-lab{font-size:12px;letter-spacing:4px;color:var(--t3)}
.${NS}-tab{flex:none;background:none;border:0;border-bottom:2px solid transparent;padding:16px 0 12px;font:inherit;font-size:14px;letter-spacing:2px;color:var(--t2);cursor:pointer;min-height:44px}
.${NS}-tab[aria-selected="true"]{color:var(--t1);border-bottom-color:var(--red)}
.${NS}-tsep{flex:none;width:1px;height:12px;background:var(--line2);margin-bottom:16px}
.${NS}-close{flex:none;margin-left:auto;background:none;border:0;color:var(--t3);width:44px;height:44px;cursor:pointer;display:flex;align-items:center;justify-content:center}
.${NS}-meta{flex:none;font-size:12px;color:var(--t3);padding-bottom:16px;white-space:nowrap}
.${NS}-body{flex:1;min-height:0;overflow:auto;padding:20px 24px}
.${NS}-grid{display:grid;gap:26px;align-items:start}
.${NS}-sec{display:flex;flex-direction:column;gap:10px;min-width:0}
.${NS}-h{font-size:12px;letter-spacing:4px;color:var(--t3);margin:0}
.${NS}-kai{font-family:"LXGW WenKai Lite","LXGW WenKai","Kaiti SC","STKaiti","KaiTi","BiauKai",serif;color:var(--note);font-size:13px;line-height:1.75}
.${NS}-sub{color:var(--t2)}.${NS}-dim{color:var(--t3)}.${NS}-gold{color:var(--gold)}.${NS}-up{color:var(--up)}.${NS}-down{color:var(--down)}
.${NS}-bar{height:3px;background:var(--raise);position:relative;min-width:40px}
.${NS}-bar>i{position:absolute;left:0;top:0;bottom:0}
.${NS}-row3{display:grid;grid-template-columns:44px 1fr 72px;gap:10px;align-items:center;font-size:13px}
.${NS}-num{font-variant-numeric:tabular-nums;text-align:right}
.${NS}-t{width:100%;border-collapse:separate;border-spacing:0;font-size:13px}
.${NS}-t th{font-weight:400;text-align:left;color:var(--t3);font-size:12px;letter-spacing:2px;padding:0 10px 8px 0;border-bottom:1px solid var(--line2)}
.${NS}-t td{padding:8px 10px 8px 0;border-bottom:1px solid var(--line);vertical-align:top;overflow-wrap:anywhere}
.${NS}-t tbody tr:last-child td{border-bottom:0}
.${NS}-chip{display:inline-flex;gap:6px;align-items:center;background:var(--item);border:1px solid #2c2924;border-radius:2px;padding:2px 8px;font-size:12px}
.${NS}-seven{display:grid;grid-template-columns:repeat(7,1fr);gap:4px}
.${NS}-seven>div{display:flex;flex-direction:column;align-items:center;gap:2px;padding:7px 0;border:1px solid var(--line)}
.${NS}-perks{display:grid;grid-template-columns:1fr 1fr;gap:8px}
.${NS}-perk{border:1px solid var(--line2);padding:8px 10px;min-height:56px;display:flex;flex-direction:column;gap:2px}
.${NS}-perk.empty{border-style:dashed;border-color:#2c2924;color:var(--t3);align-items:center;justify-content:center;font-size:12px}
.${NS}-ladder{position:relative;height:34px}
.${NS}-ladder::before{content:"";position:absolute;left:6px;right:6px;top:6px;height:1px;background:var(--line2)}
.${NS}-ladder>div{position:absolute;inset:0;display:flex;justify-content:space-between}
.${NS}-ladder span{display:flex;flex-direction:column;align-items:center;gap:6px;font-size:12px;color:var(--t3)}
.${NS}-ladder b{width:11px;height:11px;border:1px solid var(--line2);background:var(--panel);display:block}
.${NS}-ladder .past{color:var(--t2)}.${NS}-ladder .past b{background:var(--t3);border-color:var(--t3)}
.${NS}-ladder .now{color:var(--t1)}.${NS}-ladder .now b{background:var(--red);border-color:var(--red)}
.${NS}-people{display:grid;grid-template-columns:240px 1fr;gap:24px;min-height:100%}
.${NS}-plist{border-right:1px solid var(--line);display:flex;flex-direction:column}
.${NS}-pbtn{background:none;border:0;border-bottom:1px solid var(--line);text-align:left;padding:9px 12px;min-height:44px;font:inherit;color:var(--t1);cursor:pointer;display:flex;flex-direction:column;gap:2px}
.${NS}-pbtn[aria-pressed="true"]{background:var(--item)}
.${NS}-portrait{width:200px;height:266px;flex:none;background:var(--item);border:1px solid #2c2924;display:flex;align-items:center;justify-content:center;font-size:56px;color:var(--t3);overflow:hidden}
.${NS}-portrait img{width:100%;height:100%;object-fit:cover;display:block}
.${NS}-empty{color:var(--t3);font-size:13px}
.${NS}-cols3{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:22px 30px}
.${NS}-item{display:flex;justify-content:space-between;gap:8px;font-size:14px;padding:6px 0;border-bottom:1px solid var(--line)}
@media (max-width:760px){.${NS}-box{width:100vw;height:100vh;height:100dvh;border:0}.${NS}-grid,.${NS}-people,.${NS}-cols3{grid-template-columns:1fr!important}.${NS}-plist{border-right:0;border-bottom:1px solid var(--line)}.${NS}-body{padding:16px}.${NS}-seven{grid-template-columns:repeat(4,1fr)}}
@media (prefers-reduced-motion:no-preference){#${NS}-panel.open .${NS}-box{animation:${NS}-up .28s cubic-bezier(.2,.7,.2,1)}@keyframes ${NS}-up{from{transform:translateY(10px);opacity:.2}to{transform:none;opacity:1}}}
`;
  const style = D.createElement('style'); style.id = NS + '-style'; style.textContent = CSS; D.head.appendChild(style);

  // ---------- 小工具 ----------
  function h(tag, attrs, kids) {
    const e = D.createElement(tag);
    if (attrs) for (const k of Object.keys(attrs)) {
      const v = attrs[k]; if (v === null || v === undefined || v === false) continue;
      if (k === 'class') e.className = v; else if (k === 'style') e.setAttribute('style', v); else if (k === 'text') e.textContent = String(v); else if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else e.setAttribute(k, v === true ? '' : String(v));
    }
    (kids || []).forEach((c) => { if (c === null || c === undefined || c === false) return; e.appendChild(typeof c === 'string' || typeof c === 'number' ? D.createTextNode(String(c)) : c); });
    return e;
  }
  const C = (n) => NS + '-' + n;
  const sec = (title, kids, extra) => h('section', { class: C('sec'), 'aria-label': title, style: extra || null }, [h('h3', { class: C('h'), text: title }), ...kids]);
  const kai = (t) => h('p', { class: C('kai'), style: 'margin:0', text: t });
  const empty = (t) => h('div', { class: C('empty'), text: t });
  function bar(v, max, color) { const n = num(v); const pct = n === null || !max ? 0 : Math.max(0, Math.min(100, (n / max) * 100)); return h('div', { class: C('bar') }, [h('i', { style: `width:${pct}%;background:${color}` })]); }
  function row3(label, v, max, color, txt) { return h('div', { class: C('row3') }, [h('span', { class: C('dim'), text: label }), bar(v, max, color), h('span', { class: C('num'), text: txt ?? (num(v) === null ? '未明' : `${v}${max ? ' / ' + max : ''}`) })]); }
  function ladder(list, cur) { const idx = list.indexOf(cur); return h('div', { class: C('ladder'), role: 'img', 'aria-label': `当前${show(cur)}` }, [h('div', null, list.map((n, i) => h('span', { class: i < idx ? 'past' : i === idx ? 'now' : '' }, [h('b'), n])))]); }
  function tier(name, q) { return h('span', { style: `color:${Q[q] || 'inherit'}`, text: name }); }
  function table(cols, rows, widths) {
    return h('table', { class: C('t') }, [
      h('thead', null, [h('tr', null, cols.map((c, i) => h('th', { scope: 'col', style: widths ? `width:${widths[i]}%` : null, text: c })))]),
      h('tbody', null, rows.map((r) => h('tr', null, r.map((cell) => h('td', null, [cell])))))
    ]);
  }
  const txt = (t, cls) => h('span', { class: cls ? C(cls) : null, text: show(t, '') });

  // ---------- 读当楼变量 ----------
  function statAt(id) {
    try { const d = (typeof Mvu !== 'undefined' && Mvu.getMvuData) ? Mvu.getMvuData({ type: 'message', message_id: id }) : null; if (d && isObj(d.stat_data) && ks(d.stat_data).length) return d.stat_data; } catch (e) {}
    try { const v = getVariables({ type: 'message', message_id: id }); if (v && isObj(v.stat_data) && ks(v.stat_data).length) return v.stat_data; } catch (e) {}
    return null;
  }
  function latest() {
    let last = -1; try { last = getLastMessageId(); } catch (e) {}
    for (let i = last; i >= 0 && i >= last - 8; i--) { const s = statAt(i); if (s) return { id: i, s }; }
    return { id: last, s: null };
  }

  // ---------- 九面 ----------
  const FACES = {
    侠客(s) {
      const p = s.主角 || {}; const bi = p.基础信息 || {}; const nm = p.名号 || {}; const seven = p.七维 || {};
      const gear = ks(s.装备).map((k) => { const g = s.装备[k] || {}; const eff = [g.攻 != null ? '攻 ' + g.攻 : '', g.防 != null ? '防 ' + g.防 : '', g.效用 || '', g.耐久 != null ? '耐久 ' + g.耐久 : ''].filter(Boolean).join('　'); return [txt(g.部位, 'dim'), tier(k, g.品阶), txt(eff, 'sub'), txt([g.来历, g.钟爱 ? '钟爱' : '', g.铭文 ? '铭文 ' + g.铭文 : ''].filter(Boolean).join('　'), 'sub')]; });
      const perkKeys = ks((s.特质 || {}).已佩); const cap = num((s.特质 || {}).上限) ?? 8;
      const perks = perkKeys.map((k) => { const x = s.特质.已佩[k] || {}; return h('div', { class: C('perk') }, [h('span', { class: C('gold'), style: 'font-size:14px', text: k }), h('span', { class: C('dim'), style: 'font-size:11px', text: show(x.分支, '') }), h('span', { class: C('sub'), style: 'font-size:12px', text: show(x.效用, '') })]); });
      for (let i = perkKeys.length; i < cap; i++) perks.push(h('div', { class: C('perk') + ' empty', text: '空' }));
      const companions = ks(s.人物).filter((k) => s.人物[k] && s.人物[k].随行).map((k) => h('div', null, [txt(k, 'gold'), txt('　' + show(s.人物[k].关系, ''), 'sub')]));
      const st = ks((p.身上 || {}).状态).map((k) => k + '（' + p.身上.状态[k] + '）').join('、');
      return h('div', { class: C('grid'), style: 'grid-template-columns:320px 1fr 280px' }, [
        sec('人物', [
          h('div', { style: 'display:flex;align-items:baseline;gap:10px;flex-wrap:wrap' }, [h('span', { class: C('gold'), style: 'font-size:22px;letter-spacing:3px', text: bi.姓名 && bi.姓名 !== '未明确' ? bi.姓名 : '外乡人' }), txt([bi.性别, bi.年龄 != null ? bi.年龄 + '岁' : '', bi.出身].filter((x) => x && x !== '未明确').join('　'), 'sub')]),
          h('div', { style: 'display:flex;gap:6px;flex-wrap:wrap' }, ['侠名', '厨名', '商名'].map((t) => h('span', { class: C('chip') }, [txt(t, 'dim'), show((nm[t] || {}).称号, '') + ' ' + show((nm[t] || {}).声望, '')]))),
          row3('气血', (p.气血 || {}).当前, (p.气血 || {}).上限, 'var(--down)'),
          row3('内功', p.内功, 100, 'var(--info)'), row3('外功', p.外功, 100, 'var(--gold)'),
          h('div', { style: 'display:flex;justify-content:space-between;font-size:13px;gap:8px;flex-wrap:wrap' }, [h('span', null, [txt('经验 ', 'dim'), show(p.经验, '0')]), h('span', null, [txt('潜能今日 ', 'dim'), `${show((p.潜能 || {}).今日, 0)} / 15`]), h('span', null, [txt('银两 ', 'dim'), h('span', { class: C('gold'), text: show(p.银两, 0) + ' 两' })]), h('span', null, [txt('信鸽 ', 'dim'), show(p.信鸽, 0)])]),
          h('h3', { class: C('h'), style: 'margin-top:6px', text: '七维' }),
          h('div', { class: C('seven') }, ['根骨', '悟性', '体魄', '魅力', '智谋', '身法', '气运'].map((k) => h('div', null, [txt(k, 'dim'), h('span', { style: 'font-size:19px', class: C('num'), text: show(seven[k], '—') })]))),
          h('h3', { class: C('h'), style: 'margin-top:6px', text: '身上' }),
          kai(`伤势　${show((p.身上 || {}).伤势, '无')}${st ? '。' + st : '。气乱、麻穴、淬毒、昏厥都没有。'}`)
        ]),
        sec('披挂', [gear.length ? table(['部位', '物件', '效用', '来历'], gear, [14, 22, 32, 32]) : empty('身上没有披挂任何物件'), h('h3', { class: C('h'), style: 'margin-top:8px', text: '随行' }), companions.length ? h('div', { style: 'display:flex;flex-direction:column;gap:6px;font-size:14px' }, companions) : empty('无人随行')]),
        sec(`特质　${perkKeys.length} / ${cap}`, [h('div', { class: C('perks') }, perks)])
      ]);
    },
    行囊(s) {
      const b = s.行囊 || {}; const p = s.主角 || {};
      const cats = ['武器装备', '药品', '食品', '食材', '任务道具', '杂物'];
      return h('div', { class: C('sec') }, [
        h('div', { style: 'display:flex;gap:24px;flex-wrap:wrap;font-size:14px' }, [h('span', null, [txt('银两　', 'dim'), h('span', { class: C('gold'), text: show(p.银两, 0) + ' 两' })]), h('span', null, [txt('信鸽　', 'dim'), show(p.信鸽, 0) + ' 只']), h('span', { class: C('kai') }, ['物件名按品阶上色　白　', tier('绿', '绿'), '　', tier('蓝', '蓝'), '　', tier('紫', '紫'), '　', tier('橙', '橙'), '　', tier('红', '红')])]),
        h('div', { class: C('cols3') }, cats.map((cat) => {
          const items = ks(b[cat]).map((k) => { const x = b[cat][k] || {}; const extra = cat === '食材' ? `鲜 ${show(x.新鲜度, '?')}%` : show(x.备注, ''); return h('div', { class: C('item') }, [tier(k, x.品阶), h('span', { style: 'display:flex;gap:8px;align-items:center' }, [extra ? h('span', { class: C('chip'), style: 'font-size:11px;padding:1px 6px', text: extra }) : null, txt('× ' + show(x.数量, 0), 'sub')])]); });
          return sec(cat, items.length ? items : [empty('空')]);
        }))
      ]);
    },
    武学(s) {
      const w = s.武学 || {}; const g = w.十七功 || {};
      const six = ['内功', '眼功', '耳功', '硬功', '软功', '轻功']; const eleven = ['拳掌', '指爪', '腿法', '剑法', '刀法', '长柄', '短柄', '暗器', '琴功', '毒术', '医书'];
      const art = (k) => h('div', { class: C('row3'), style: 'grid-template-columns:40px 1fr 32px' }, [txt(k, 'sub'), bar(g[k], 100, num(g[k]) ? 'var(--t2)' : 'var(--raise)'), h('span', { class: C('num'), text: show(g[k], '—') })]);
      const gf = ks(w.功法).map((k) => { const x = w.功法[k] || {}; return [txt(k, 'gold'), txt(x.门类, 'sub'), stageCell(x.阶段), txt(x.得自, 'sub')]; });
      const mv = ks(w.临阵招式).map((k) => { const x = w.临阵招式[k] || {}; return [txt(k), txt(x.路数, 'sub'), txt(x.出自, 'sub'), x.上阵 ? txt('上阵', 'up') : txt('未上阵', 'dim')]; });
      const seen = ks(w.见过的招).map((k) => k + '（' + w.见过的招[k] + '）').join('、');
      const fight = w.战况 || {};
      return h('div', { class: C('grid'), style: 'grid-template-columns:280px 1fr' }, [
        sec('十七功　六维', [...six.map(art), h('h3', { class: C('h'), style: 'margin-top:10px', text: '十七功　十一路' }), ...eleven.map(art)]),
        sec('功法', [gf.length ? table(['功法', '门类', '阶段', '得自'], gf, [24, 14, 22, 40]) : empty('尚未习得功法'),
          h('h3', { class: C('h'), style: 'margin-top:8px', text: '临阵招式' }), mv.length ? table(['招式', '路数', '出自', '上阵'], mv, [26, 16, 36, 22]) : empty('没有招式'),
          h('div', { style: 'display:grid;grid-template-columns:1fr 1fr;gap:20px;font-size:14px;line-height:1.75' }, [h('div', null, [h('div', { class: C('h'), text: '师承' }), txt(w.师承, 'sub')]), h('div', null, [h('div', { class: C('h'), text: '战况' }), txt(fight.交手中 ? `正与${show(fight.对手, '人')}交手，${show(fight.性质, '')}` : '未在交手', fight.交手中 ? 'down' : 'sub')])]),
          seen ? kai('见过的招　' + seen) : null])
      ]);
    },
    任务(s) {
      const rows = ks(s.任务).map((k) => { const x = s.任务[k] || {}; const cls = x.状态 === '已了' ? 'up' : x.状态 === '已错过' ? 'down' : x.状态 === '已放下' ? 'dim' : null; return [txt(k, 'gold'), txt(x.委托人, 'sub'), txt(x.地点, 'sub'), txt(x.内容), txt(x.报酬, 'sub'), txt(x.状态, cls)]; });
      const count = (st) => ks(s.任务).filter((k) => (s.任务[k] || {}).状态 === st).length;
      return sec(`任务　进行中 ${count('进行中')}　已放下 ${count('已放下')}　已了 ${count('已了')}　已错过 ${count('已错过')}`, [rows.length ? table(['任务', '委托人', '地点', '内容', '报酬', '状态'], rows, [12, 11, 15, 34, 17, 11]) : empty('眼下没有任务'), kai('每一幕都可以接，也可以放下；放下的任务，人还在原地等你。')]);
    },
    情缘(s, ui) {
      const ppl = s.人物 || {}; const names = ks(ppl);
      if (!names.length) return empty('还没有和任何人打过交道');
      const groups = [['在场', names.filter((n) => ppl[n] && ppl[n].在场)], ['不在场', names.filter((n) => !(ppl[n] && ppl[n].在场))]];
      if (!ui.person || !ppl[ui.person]) ui.person = groups[0][1][0] || names[0];
      const x = ppl[ui.person] || {};
      const list = h('nav', { class: C('plist'), 'aria-label': '人物名单' }, groups.flatMap(([g, arr]) => arr.length ? [h('div', { class: C('h'), style: 'padding:14px 12px 6px', text: g }), ...arr.map((n) => h('button', { type: 'button', class: C('pbtn'), 'aria-pressed': n === ui.person ? 'true' : 'false', onclick: () => { ui.person = n; renderBody(); } }, [h('span', { style: 'display:flex;justify-content:space-between;gap:8px' }, [txt(n, 'gold'), txt(`${show(ppl[n].攻略, '')} ${show(ppl[n].好感, '')}`, 'sub')]), txt(show(ppl[n].所在地, ''), 'dim')]))] : []));
      const img = ART + 'art/npc/' + encodeURIComponent(ui.person) + '.webp';
      const portrait = h('div', { class: C('portrait'), 'aria-hidden': 'true' }, [img ? h('img', { src: img, alt: '', onerror: (e) => { e.target.replaceWith(D.createTextNode(ui.person.slice(0, 1))); } }) : ui.person.slice(0, 1)]);
      const ledger = ks(x.心账).map((k) => { const e = x.心账[k] || {}; const col = { 恩: 'var(--up)', 怨: 'var(--down)', 欠: 'var(--gold)', 诺: 'var(--info)', 见: 'var(--t3)' }[e.类] || 'var(--t3)'; return h('div', { style: 'display:flex;gap:12px' }, [h('span', { style: `flex:none;color:${col}`, text: show(e.类, '') }), h('span', { text: `${show(e.时地, '')}　${show(e.内容, '')}${e.已了 ? '（已了）' : ''}` })]); });
      return h('div', { class: C('people') }, [list, h('div', { class: C('sec'), style: 'gap:16px' }, [
        h('div', { style: 'display:flex;gap:24px;flex-wrap:wrap' }, [portrait, h('div', { class: C('sec'), style: 'flex:1;gap:14px;min-width:220px' }, [
          h('div', { style: 'display:flex;align-items:baseline;gap:12px;flex-wrap:wrap' }, [h('span', { class: C('gold'), style: 'font-size:26px;letter-spacing:4px', text: ui.person }), txt(x.称呼 ? `称你「${x.称呼}」` : '', 'sub')]),
          h('div', { class: C('sub'), style: 'font-size:14px;line-height:1.75', text: `${show(x.关系, '')}　此刻${x.在场 ? '在你身边' : '在' + show(x.所在地, '别处')}${x.随行 ? '，随你同行' : ''}` }),
          h('h3', { class: C('h'), text: '攻略' }), ladder(LADDER_GAL, x.攻略),
          row3('好感', x.好感, 100, 'var(--up)'), row3('信任', x.信任, 100, 'var(--t2)'), row3('亲密', x.亲密, 100, 'var(--lotus)')
        ])]),
        sec('心账', [ledger.length ? h('div', { class: C('kai'), style: 'display:flex;flex-direction:column;gap:4px' }, ledger) : empty('还没有记下什么')])
      ])]);
    },
    灶台(s) {
      const k = s.厨艺 || {}; const z = k.驻灶 || {};
      const pots = ks(k.锅具).map((n) => h('div', null, [txt(n, 'gold'), txt(`　${show(k.锅具[n].来历, '')}${k.锅具[n].借来 ? '　借来的' : ''}`, 'sub')]));
      const dishes = ks(k.菜库).map((n) => h('div', null, [txt(`${n} × ${show(k.菜库[n].份数, 0)}`), kai(show(k.菜库[n].评价, ''))]));
      const food = ks((s.行囊 || {}).食材).map((n) => { const f = s.行囊.食材[n] || {}; const fr = num(f.新鲜度); const col = fr === null ? 'var(--t3)' : fr >= 80 ? 'var(--up)' : fr >= 55 ? 'var(--gold)' : 'var(--down)'; return [tier(n, f.品阶), txt(show(f.数量, 0)), h('div', { style: 'display:flex;gap:8px;align-items:center' }, [h('div', { style: 'flex:1' }, [bar(fr, 100, col)]), h('span', { class: C('num'), style: `width:38px;color:${col}`, text: fr === null ? '?' : fr + '%' })])]; });
      const guests = ks(z.在座).map((n) => h('div', null, [h('div', { style: 'display:flex;justify-content:space-between' }, [txt(n, 'gold'), txt(z.在座[n].身份, 'dim')]), kai('心愿　' + show(z.在座[n].心愿, ''))]));
      return h('div', { class: C('sec'), style: 'gap:18px' }, [
        h('div', { class: C('sec') }, [h('h3', { class: C('h'), text: '厨阶　' + show(k.厨阶, '') }), ladder(LADDER_CHEF, k.厨阶)]),
        h('div', { class: C('grid'), style: 'grid-template-columns:220px 1fr 280px' }, [
          sec('锅具', [pots.length ? h('div', { style: 'display:flex;flex-direction:column;gap:6px;font-size:14px' }, pots) : empty('手头没有锅'), h('h3', { class: C('h'), style: 'margin-top:10px', text: '菜库' }), dishes.length ? h('div', { style: 'display:flex;flex-direction:column;gap:6px;font-size:14px' }, dishes) : empty('没有做好的菜')]),
          sec('食材袋', [food.length ? table(['食材', '份', '新鲜度'], food, [40, 12, 48]) : empty('袋里没有食材')]),
          sec(z.地点 ? `驻灶　${z.地点}` : '驻灶', z.地点 ? [txt(z.开灶 ? `${z.开灶}开灶` : '', 'sub'), ...(guests.length ? guests : [empty('还没有客人落座')])] : [empty('眼下没有在哪里开灶')], 'border-left:1px solid var(--line);padding-left:22px')
        ])
      ]);
    },
    产业(s) {
      const y = s.产业 || {}; const zz = y.总账 || {};
      const rows = ks(y.铺面).map((n) => { const x = y.铺面[n] || {}; const r = num(x.日利); return [txt(n, 'gold'), txt(x.所在, 'sub'), txt(x.行当, 'sub'), txt(`${show(x.掌柜, '')}${x.伙计 ? '，' + x.伙计 : ''}`, 'sub'), h('span', { class: C('num'), text: show(x.声望, '') }), h('span', { class: C('num') + ' ' + C(r === null ? 'dim' : r >= 0 ? 'up' : 'down'), text: r === null ? '未明' : (r > 0 ? '+' : '') + r }), txt(x.状态, 'sub')]; });
      const spend = zz.开支 || {}; const income = num(zz.进账) || 0; const totalOut = ks(spend).reduce((a, k) => a + (num(spend[k]) || 0), 0); const maxv = Math.max(income, ...ks(spend).map((k) => num(spend[k]) || 0), 1);
      const lines = [row3('进账', income, maxv, 'var(--up)', income.toFixed(1)), ...ks(spend).map((k) => row3(k, spend[k], maxv, /税|孝敬|抽厘|厘/.test(k) ? 'var(--down)' : 'var(--t2)', (num(spend[k]) || 0).toFixed(1)))];
      lines.forEach((l) => { l.style.gridTemplateColumns = '120px 1fr 60px'; });
      const net = income - totalOut;
      const news = ks(zz.风声).map((k) => kai(`${k}　${zz.风声[k]}`));
      return h('div', { class: C('sec'), style: 'gap:20px' }, [
        sec('铺面', [rows.length ? table(['铺名', '所在', '行当', '掌柜与伙计', '声望', '日利（两）', '状态'], rows, [16, 10, 8, 22, 8, 12, 24]) : empty('名下还没有铺面')]),
        h('div', { class: C('grid'), style: 'grid-template-columns:1fr 1fr' }, [
          sec(zz.结算日 ? `总账　${zz.结算日}结算` : '总账', zz.结算日 ? [...lines, h('div', { class: C('row3'), style: 'grid-template-columns:120px 1fr 60px;border-top:1px solid var(--line2);padding-top:8px;font-size:14px' }, [txt('净得'), h('span'), h('span', { class: C('num') + ' ' + C(net >= 0 ? 'up' : 'down'), text: net.toFixed(1) })])] : [empty('还没有结过账')]),
          sec('风声', news.length ? news : [empty('没听到什么消息')])
        ])
      ]);
    },
    商队(s) {
      const sq = s.商队 || {}; const teams = ks(sq.队伍); const market = sq.行情 || {};
      if (!teams.length) return h('div', { class: C('sec') }, [empty('名下还没有商队'), marketTable(market, {})]);
      return h('div', { class: C('sec'), style: 'gap:26px' }, teams.map((n) => {
        const t = sq.队伍[n] || {}; const route = String(t.路线 || '').split(/[—\-→>]+/).map((x) => x.trim()).filter(Boolean);
        return h('div', { class: C('sec'), style: 'gap:16px' }, [
          h('div', { class: C('grid'), style: 'grid-template-columns:1fr 300px' }, [
            sec(n, [routeMap(route, t.位置, t.下一站), kai(`在${show(t.位置)}，下一站${show(t.下一站)}，还要走 ${show(t.余程, '?')} 日。`)]),
            sec('人马', [row3('牲口', (t.牲口 || {}).数, (t.牲口 || {}).上限, 'var(--t2)'), row3('脚力', t.脚力, 100, 'var(--up)', show(t.脚力, '?') + ' / 100'), row3('护卫', t.护卫, Math.max(10, num(t.护卫) || 0), 'var(--t2)', show(t.护卫, 0) + ' 人')])
          ]),
          marketTable(market, t.货舱 || {})
        ]);
      }));
    },
    江湖(s) {
      const j = s.江湖 || {};
      const rep = ks(j.声誉).map((k) => { const v = num(j.声誉[k]) || 0; const w = Math.abs(v) / 2; const t = TIERS[Math.min(5, Math.max(0, Math.floor((v + 100) / 34)))]; return h('div', { style: 'display:grid;grid-template-columns:110px 1fr 90px;gap:12px;align-items:center;font-size:13px' }, [txt(k), h('div', { class: C('bar') }, [h('i', { style: `left:${v >= 0 ? 50 : 50 - w}%;width:${w}%;background:${v >= 0 ? 'var(--up)' : 'var(--down)'}` }), h('i', { style: 'left:50%;width:1px;top:-3px;bottom:-3px;background:var(--line2)' })]), txt(`${t} ${v > 0 ? '+' : ''}${v}`, 'sub')]); });
      const debts = (dir) => ks(j.人情).filter((k) => (j.人情[k] || {}).方向 === dir).map((k) => { const x = j.人情[k]; return h('div', null, [txt(x.对象, 'gold'), txt(`　${show(x.缘由, '')}${x.已还 ? '（已还）' : ''}`, 'sub')]); });
      const promises = ks(j.约定).map((k) => { const x = j.约定[k] || {}; return h('div', null, [txt(x.对象, 'gold'), txt(`　${show(x.内容, '')}　${show(x.时地, '')}`, 'sub')]); });
      const rumors = ks(j.传闻).map((k) => { const x = j.传闻[k] || {}; return kai(`${k}　${show(x.内容, '')}　听${show(x.来源, '人')}说，${show(x.真假, '未明')}。`); });
      const events = ks(j.事件).map((k) => { const x = j.事件[k] || {}; return h('div', { style: 'font-size:14px;line-height:1.7' }, [txt(k, 'gold'), txt(`　${show(x.经过, '')}　知情者 ${show(x.知情者, '无')}`, 'sub')]); });
      const box = (arr, fb) => (arr.length ? h('div', { style: 'display:flex;flex-direction:column;gap:6px;font-size:14px;line-height:1.7' }, arr) : empty(fb));
      return h('div', { class: C('grid'), style: 'grid-template-columns:1fr 1fr' }, [
        h('div', { class: C('sec'), style: 'gap:18px' }, [sec('势力声誉', rep.length ? rep : [empty('还没有哪家势力注意到你')]), sec('约定', [box(promises, '没有约定')]), sec('大事', [box(events, '没有记下的大事')])]),
        h('div', { class: C('sec'), style: 'gap:18px' }, [sec('人情账', [h('div', { style: 'display:grid;grid-template-columns:1fr 1fr;gap:16px' }, [h('div', null, [h('div', { class: C('dim'), style: 'font-size:12px;margin-bottom:4px', text: '别人欠我' }), box(debts('他欠我'), '无')]), h('div', null, [h('div', { class: C('dim'), style: 'font-size:12px;margin-bottom:4px', text: '我欠别人' }), box(debts('我欠他'), '无')])])]), sec('传闻', rumors.length ? rumors : [empty('没听到什么传闻')])])
      ]);
    }
  };
  function stageCell(st) {
    const n = STAGES.indexOf(st) + 1; const ns = 'http://www.w3.org/2000/svg';
    const svg = D.createElementNS(ns, 'svg'); svg.setAttribute('width', '18'); svg.setAttribute('height', '18'); svg.setAttribute('viewBox', '0 0 24 24'); svg.setAttribute('aria-hidden', 'true');
    for (let i = 0; i < 5; i++) { const r = D.createElementNS(ns, 'rect'); r.setAttribute('x', 4 + i * 3.5); r.setAttribute('y', 17 - i * 2.5); r.setAttribute('width', 2); r.setAttribute('height', 3 + i * 2.5); r.setAttribute('rx', 0.5); r.setAttribute('fill', i < n ? 'currentColor' : 'none'); r.setAttribute('stroke', 'currentColor'); r.setAttribute('stroke-width', '1.2'); svg.appendChild(r); }
    return h('span', { style: 'display:inline-flex;align-items:center;gap:6px' }, [svg, show(st, '')]);
  }
  function routeMap(stops, here, next) {
    const ns = 'http://www.w3.org/2000/svg'; const wv = 640, hv = 150;
    const svg = D.createElementNS(ns, 'svg'); svg.setAttribute('viewBox', `0 0 ${wv} ${hv}`); svg.setAttribute('width', '100%'); svg.setAttribute('role', 'img'); svg.setAttribute('aria-label', `路线：${stops.join('、')}；当前在${show(here)}`);
    if (!stops.length) return h('div', { class: C('empty'), text: '路线未明' });
    const xs = stops.map((_, i) => (stops.length === 1 ? wv / 2 : 40 + (i * (wv - 80)) / (stops.length - 1)));
    const ys = stops.map((_, i) => 80 + (i % 2 ? -22 : 14));
    const hi = stops.indexOf(here);
    for (let i = 0; i < stops.length - 1; i++) { const l = D.createElementNS(ns, 'line'); l.setAttribute('x1', xs[i]); l.setAttribute('y1', ys[i]); l.setAttribute('x2', xs[i + 1]); l.setAttribute('y2', ys[i + 1]); l.setAttribute('stroke', hi >= 0 && i >= hi ? '#ece6d6' : '#3a362e'); l.setAttribute('stroke-width', hi >= 0 && i >= hi ? '1.5' : '1'); svg.appendChild(l); }
    stops.forEach((n, i) => {
      const cur = i === hi; const r = D.createElementNS(ns, 'rect'); const sz = cur ? 12 : 8;
      r.setAttribute('x', xs[i] - sz / 2); r.setAttribute('y', ys[i] - sz / 2); r.setAttribute('width', sz); r.setAttribute('height', sz); r.setAttribute('fill', cur ? '#c8323a' : '#13120f'); r.setAttribute('stroke', cur ? '#c8323a' : '#b9b19e'); svg.appendChild(r);
      const t = D.createElementNS(ns, 'text'); t.setAttribute('x', xs[i]); t.setAttribute('y', ys[i] - 14); t.setAttribute('text-anchor', 'middle'); t.setAttribute('font-size', cur ? '14' : '12'); t.setAttribute('fill', cur ? '#ece6d6' : '#b9b19e'); t.textContent = n; svg.appendChild(t);
    });
    return svg;
  }
  function marketTable(market, cargo) {
    const towns = ks(market); const goods = ks(cargo);
    if (!goods.length) return sec('行情', towns.length ? [kai('亲眼见过行情的地方　' + towns.join('、'))] : [empty('还没亲眼见过各地的行情')]);
    const rows = goods.map((g) => { const c = cargo[g] || {}; const base = num(c.进价); return [txt(g, 'gold'), h('span', { class: C('num'), text: `${show(c.数量, 0)} ${show(c.单位, '')}` }), h('span', { class: C('num'), text: show(c.进价, '?') }), ...towns.slice(0, 4).map((t) => { const p = ((market[t] || {})[g] || {}).价; const pv = num(p); if (pv === null || !base) return txt('未知', 'dim'); const pct = Math.round((pv / base) * 100); return h('span', { class: C('num') + ' ' + C(pct >= 100 ? 'up' : 'down'), text: pct + '%' }); })]; });
    const cols = ['货', '数量', '进价（两）', ...towns.slice(0, 4).map((t) => t + '行情')];
    return sec('货舱　行情以进价为准，只列亲眼见过的地方', [table(cols, rows)]);
  }
  // 立绘：从作者公开仓库按固定版本加载，失败时显示字像
  const ART = 'https://cdn.jsdelivr.net/gh/feihu-lgtm/qucuo@5b33565/public/';

  // ---------- 外壳 ----------
  const ui = { open: false, tab: '侠客', person: null, lastSeen: -1, returnFocus: null };
  const icon = () => { const ns = 'http://www.w3.org/2000/svg'; const s = D.createElementNS(ns, 'svg'); s.setAttribute('width', '22'); s.setAttribute('height', '22'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('fill', 'none'); s.setAttribute('stroke', 'currentColor'); s.setAttribute('stroke-width', '1.5'); s.setAttribute('stroke-linecap', 'round'); s.setAttribute('stroke-linejoin', 'round'); s.setAttribute('aria-hidden', 'true'); ['M3 16l5-7 4 5 3-3.5L21 16', 'M3 20c2-1.2 4 1.2 6 0s4 1.2 6 0 4 1.2 6 0'].forEach((d) => { const p = D.createElementNS(ns, 'path'); p.setAttribute('d', d); s.appendChild(p); }); return s; };
  const tile = h('button', { id: NS + '-tile', type: 'button', 'aria-label': '展卷：打开大屏', title: '展卷' }, [icon(), h('span', { class: 'dot', 'aria-hidden': 'true' })]);
  const tablist = h('div', { role: 'tablist', 'aria-label': '大屏九面', style: 'display:flex;align-items:flex-end;gap:14px' });
  const meta = h('span', { class: C('meta') });
  const body = h('div', { class: C('body'), role: 'tabpanel' });
  const closeBtn = h('button', { type: 'button', class: C('close'), 'aria-label': '关闭', onclick: () => setOpen(false) });
  closeBtn.appendChild((() => { const ns = 'http://www.w3.org/2000/svg'; const s = D.createElementNS(ns, 'svg'); s.setAttribute('width', '18'); s.setAttribute('height', '18'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('fill', 'none'); s.setAttribute('stroke', 'currentColor'); s.setAttribute('stroke-width', '1.5'); s.setAttribute('stroke-linecap', 'round'); s.setAttribute('aria-hidden', 'true'); const p = D.createElementNS(ns, 'path'); p.setAttribute('d', 'M6 6l12 12M18 6L6 18'); s.appendChild(p); return s; })());
  const box = h('div', { class: C('box'), role: 'dialog', 'aria-modal': 'true', 'aria-label': '展卷' }, [h('div', { class: C('head') }, [h('span', { class: C('lab'), style: 'padding-bottom:16px', text: '展卷' }), tablist, meta, closeBtn]), body]);
  const panel = h('div', { id: NS + '-panel', onclick: (e) => { if (e.target === panel) setOpen(false); } }, [box]);
  D.body.appendChild(tile); D.body.appendChild(panel);

  TABS.forEach((t, i) => { tablist.appendChild(h('button', { type: 'button', role: 'tab', class: C('tab'), 'data-tab': t, 'aria-selected': 'false', onclick: () => { ui.tab = t; renderBody(); } }, [t])); if (i < TABS.length - 1) tablist.appendChild(h('span', { class: C('tsep'), 'aria-hidden': 'true' })); });

  function renderBody() {
    const { id, s } = latest();
    tablist.querySelectorAll('[role=tab]').forEach((b) => b.setAttribute('aria-selected', b.getAttribute('data-tab') === ui.tab ? 'true' : 'false'));
    const w = (s && s.世界) || {};
    meta.textContent = s ? `第${id}楼　${show(w.纪年, '')}　${show(w.时辰, '')}` : '';
    const scroll = body.scrollTop; body.replaceChildren();
    if (!s) { body.appendChild(empty('最新一楼的状态还没有建立')); return; }
    try { body.appendChild(FACES[ui.tab](s, ui)); } catch (e) { body.appendChild(empty(`这一面读取出错，其余各面不受影响（${e && e.message ? e.message : e}）`)); }
    body.scrollTop = scroll;
    if (ui.open) ui.lastSeen = id;
    tile.classList.toggle('unread', !ui.open && id > ui.lastSeen && ui.lastSeen >= 0);
  }
  function onKey(e) { if (e.key === 'Escape') setOpen(false); }
  function setOpen(v) {
    ui.open = v; panel.classList.toggle('open', v);
    if (v) { ui.returnFocus = D.activeElement; renderBody(); const sel = tablist.querySelector('[aria-selected=true]'); (sel || closeBtn).focus(); D.addEventListener('keydown', onKey); }
    else { D.removeEventListener('keydown', onKey); renderBody(); try { (ui.returnFocus && ui.returnFocus.focus ? ui.returnFocus : tile).focus(); } catch (e) {} }
  }

  // 拖动展卷签，位置存在本机
  const POS = NS + '-pos';
  function place(x, y) { const vw = W.innerWidth, vh = W.innerHeight; x = Math.max(4, Math.min(vw - 56, x)); y = Math.max(4, Math.min(vh - 56, y)); tile.style.left = x + 'px'; tile.style.top = y + 'px'; return { x, y }; }
  try { const p = JSON.parse(W.localStorage.getItem(POS) || 'null'); if (p) place(p.x, p.y); else place(W.innerWidth - 72, Math.round(W.innerHeight * 0.32)); } catch (e) { place(W.innerWidth - 72, Math.round(W.innerHeight * 0.32)); }
  let drag = null;
  tile.addEventListener('pointerdown', (e) => { drag = { sx: e.clientX, sy: e.clientY, ox: tile.offsetLeft, oy: tile.offsetTop, moved: false }; try { tile.setPointerCapture(e.pointerId); } catch (x) {} });
  tile.addEventListener('pointermove', (e) => { if (!drag) return; const dx = e.clientX - drag.sx, dy = e.clientY - drag.sy; if (Math.abs(dx) + Math.abs(dy) > 6) drag.moved = true; if (drag.moved) place(drag.ox + dx, drag.oy + dy); });
  tile.addEventListener('pointerup', (e) => { const d = drag; drag = null; try { tile.releasePointerCapture(e.pointerId); } catch (x) {} if (d && d.moved) { try { W.localStorage.setItem(POS, JSON.stringify({ x: tile.offsetLeft, y: tile.offsetTop })); } catch (x) {} } else { setOpen(!ui.open); } });
  W.addEventListener('resize', () => place(tile.offsetLeft, tile.offsetTop));

  // 刷新：变量更新、切换聊天、删改与切换回复后重读
  let timer = null; const schedule = () => { clearTimeout(timer); timer = setTimeout(() => { try { renderBody(); } catch (e) {} }, 120); };
  (async () => {
    try { if (typeof waitGlobalInitialized === 'function') await waitGlobalInitialized('Mvu'); } catch (e) {}
    try { if (typeof eventOn === 'function') { if (typeof Mvu !== 'undefined') { eventOn(Mvu.events.VARIABLE_UPDATE_ENDED, schedule); eventOn(Mvu.events.VARIABLE_INITIALIZED, schedule); } if (typeof tavern_events !== 'undefined') ['CHAT_CHANGED', 'MESSAGE_DELETED', 'MESSAGE_SWIPED', 'MESSAGE_EDITED', 'MESSAGE_RECEIVED'].forEach((k) => { if (tavern_events[k]) eventOn(tavern_events[k], () => { if (k === 'CHAT_CHANGED') { ui.lastSeen = -1; ui.person = null; } schedule(); }); }); } } catch (e) {}
    try { ui.lastSeen = latest().id; } catch (e) {}
    schedule();
  })();
  // 脚本卸载时清理宿主页面里的节点
  try { window.addEventListener('pagehide', () => { tile.remove(); panel.remove(); style.remove(); D.removeEventListener('keydown', onKey); }); } catch (e) {}
})();
