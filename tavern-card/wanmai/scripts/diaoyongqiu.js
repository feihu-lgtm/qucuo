// 万麦二十四年 · 调用球：照天都·曲措的调用球移植。球心是今天（谷歌额度日，太平洋时间零点换日，北京时间约下午四点）
// 已发出的调用次数，外圈金为正文回合、蓝为后台调用；生成中外圈转动，上一次中断亮红点。点开分三页：
// 调用账（分项、按型号、PG 档位额度条、最近调用）、剧情规划、总结。规划与总结各要另花一次调用，默认手动触发。
(function () {
  const W = (() => { try { return window.parent && window.parent.document ? window.parent : window; } catch (e) { return window; } })();
  const D = W.document, NS = 'wm-orb';
  ['#' + NS, '#' + NS + '-panel', '#' + NS + '-style'].forEach(s => { const n = D.querySelector(s); if (n) n.remove(); });
  const LS = { get(k) { try { return W.localStorage.getItem(k); } catch (e) { return null; } }, set(k, v) { try { W.localStorage.setItem(k, v); } catch (e) {} } };
  // ---------- PG 额度表（与 qucuo 的 pgQuota 同一口径：2026-12-16 社区实测表，按 Google 账号、按型号计） ----------
  const PG_TIERS = [{ id: '', name: '不计' }, { id: 'free', name: '免费' }, { id: 'pro', name: 'Pro' }, { id: 'ultra', name: 'Ultra' }];
  const Q = (calls, tokens) => ({ calls, tokens });
  const PG_QUOTAS = {
    'gemini-4-carbon': { free: null, pro: null, ultra: Q(150, 20e6) }, 'gemini-4-neon': { free: null, pro: Q(50, 15e6), ultra: Q(100, 20e6) },
    'gemini-4-hydrogen': { free: Q(50, 10e6), pro: Q(100, 25e6), ultra: Q(150, 35e6) }, 'gemini-3.1-pro-preview': { free: null, pro: Q(50, 13e6), ultra: Q(100, 16e6) },
    'gemini-3.8-flash': { free: Q(50, 5e6), pro: Q(100, 25e6), ultra: Q(150, 30e6) }, 'gemini-3.6-flash': { free: Q(50, 5e6), pro: Q(100, 25e6), ultra: Q(150, 30e6) },
    'gemini-3-flash-preview': { free: Q(50, 5e6), pro: Q(100, 11e6), ultra: Q(150, 15e6) }, 'gemini-3.5-flash-lite': { free: Q(100, 11e6), pro: Q(100, 25e6), ultra: Q(150, 30e6) },
    'gemini-3.1-flash-lite': { free: Q(100, 5e6), pro: Q(100, 11e6), ultra: Q(150, 15e6) },
  };
  const modelKey = m => { const s = String(m || '').trim().toLowerCase(); if (!s) return '未知型号'; const g = s.match(/gemini-[\w.\-]+/); return (g ? g[0] : s).replace(/-(?:minimal|low|medium|high)$/, ''); };
  const quotaOf = (key, tier) => { if (!tier) return undefined; const r = PG_QUOTAS[key]; if (!r) return undefined; return r[tier] ?? null; };
  const pretty = k => /^gemini-/i.test(k) ? k.replace(/^gemini-/i, 'Gemini ').split(/[-\s]/).map(w => /^[a-z]/.test(w) ? w[0].toUpperCase() + w.slice(1) : w).join(' ') : k;
  // ---------- 记账（按额度日汇总存本地，只留 7 天；逐条明细只在内存留 80 条） ----------
  const dayFmt = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Los_Angeles', year: 'numeric', month: '2-digit', day: '2-digit' });
  const dayKey = (ts = Date.now()) => dayFmt.format(new Date(ts));
  const STORE = 'wm_orb_usage_v1';
  let days = (() => { try { return JSON.parse(LS.get(STORE) || '{}').days || {}; } catch (e) { return {}; } })();
  let recent = [], inflight = null, lastFail = false, session = 0;
  const empty = () => ({ calls: 0, main: 0, background: 0, failed: 0, tokensIn: 0, tokensOut: 0, models: {} });
  function record(e) {
    const ts = Date.now(), key = dayKey(ts), m = modelKey(e.model);
    const row = { ts, label: e.label, background: !!e.background, model: m, ms: e.ms, ok: e.ok !== false, tokensIn: e.tokensIn || 0, tokensOut: e.tokensOut || 0 };
    recent = [row, ...recent].slice(0, 80); session++;
    const d = Object.assign(empty(), days[key] || {}); d.models = Object.assign({}, d.models);
    d.calls++; d[row.background ? 'background' : 'main']++; if (!row.ok) d.failed++; d.tokensIn += row.tokensIn; d.tokensOut += row.tokensOut;
    const mm = Object.assign({ calls: 0, failed: 0 }, d.models[m]); mm.calls++; if (!row.ok) mm.failed++; d.models[m] = mm;
    days = Object.fromEntries(Object.entries(Object.assign({}, days, { [key]: d })).sort(([a], [b]) => a < b ? 1 : -1).slice(0, 7));
    LS.set(STORE, JSON.stringify({ days })); lastFail = !row.ok; paint();
  }
  const today = () => Object.assign(empty(), days[dayKey()] || {});
  const week = () => { const o = {}; Object.values(days).forEach(d => Object.entries(d.models || {}).forEach(([k, v]) => { o[k] = (o[k] || 0) + (v.calls || 0); })); return o; };
  function currentModel() {
    try { const ctx = (W.SillyTavern && W.SillyTavern.getContext && W.SillyTavern.getContext()) || null; if (ctx) { if (typeof ctx.getChatCompletionModel === 'function') { const m = ctx.getChatCompletionModel(); if (m) return m; } if (ctx.chatCompletionSettings) { const s = ctx.chatCompletionSettings; const src = s.chat_completion_source; const m = s[(src || '') + '_model'] || s.google_model || s.openai_model || s.custom_model; if (m) return m; } if (ctx.mainApi) return ctx.mainApi; } } catch (e) {}
    return '主模型';
  }
  // ---------- 样式与外壳 ----------
  const css = `
#${NS},#${NS}-panel{--panel:#13120f;--item:#1b1915;--raise:#24211b;--line:#25231f;--line2:#3a362e;--t1:#ece6d6;--t2:#b9b19e;--t3:#8c8573;--note:#b9a68a;--red:#c8323a;--gold:#cfa95a;--blue:#7fa7c9;--up:#8fb57a;font-family:"Songti SC","STSong","Noto Serif SC","SimSun",serif;color:var(--t1);box-sizing:border-box}
#${NS} *,#${NS}-panel *{box-sizing:border-box}
#${NS}{position:fixed;z-index:9992;width:48px;height:48px;border-radius:50%;background:var(--panel);border:1px solid var(--line2);cursor:pointer;touch-action:none;display:flex;align-items:center;justify-content:center;padding:0}
#${NS} svg{position:absolute;inset:0}#${NS} b{position:relative;font-size:14px;font-variant-numeric:tabular-nums;color:var(--t1)}
#${NS}.busy svg{animation:${NS}-spin 1.4s linear infinite}@keyframes ${NS}-spin{to{transform:rotate(360deg)}}
@media (prefers-reduced-motion:reduce){#${NS}.busy svg{animation:none}}
#${NS} .dot{position:absolute;top:1px;right:1px;width:8px;height:8px;border-radius:50%;background:var(--red);display:none}#${NS}.fail .dot{display:block}
#${NS}-panel{position:fixed;z-index:9993;width:min(420px,94vw);max-height:min(640px,86vh);background:var(--panel);border:1px solid var(--line2);display:none;flex-direction:column}
#${NS}-panel.open{display:flex}
.${NS}-head{display:flex;align-items:flex-end;gap:14px;padding:0 12px;border-bottom:1px solid var(--line)}
.${NS}-tab{background:none;border:0;border-bottom:2px solid transparent;color:var(--t2);font:inherit;font-size:13px;letter-spacing:1px;padding:12px 0 8px;cursor:pointer;min-height:42px}
.${NS}-tab[aria-selected=true]{color:var(--t1);border-bottom-color:var(--red)}
.${NS}-x{margin-left:auto;background:none;border:0;color:var(--t3);font-size:18px;cursor:pointer;width:40px;height:40px}
.${NS}-body{padding:12px 14px;overflow:auto;font-size:13px;line-height:1.6}
.${NS}-sec{margin-bottom:14px}.${NS}-h{font-size:12px;letter-spacing:3px;color:var(--t3);margin:0 0 6px}
.${NS}-chips{display:flex;flex-wrap:wrap;gap:6px}.${NS}-chip{background:var(--item);border:1px solid #2c2924;padding:1px 8px;font-size:12px}
.${NS}-bar{height:3px;background:var(--raise);margin:3px 0}.${NS}-bar i{display:block;height:100%}
.${NS}-row{display:flex;justify-content:space-between;gap:8px}.${NS}-dim{color:var(--t3)}.${NS}-kai{font-family:"LXGW WenKai Lite","LXGW WenKai","Kaiti SC","STKaiti","KaiTi",serif;color:var(--note);white-space:pre-wrap}
.${NS}-btn{background:none;border:1px solid var(--line2);color:var(--t2);font:inherit;font-size:12px;padding:4px 12px;cursor:pointer;min-height:30px;margin:0 6px 6px 0}.${NS}-btn:hover{color:var(--t1);border-color:var(--t3)}.${NS}-btn[aria-pressed=true]{color:var(--gold);border-color:var(--gold)}
.${NS}-list{list-style:none;margin:0;padding:0;font-size:12px}.${NS}-list li{display:grid;grid-template-columns:44px 1fr auto;gap:6px;padding:3px 0;border-bottom:1px solid var(--line)}
textarea.${NS}-ta{width:100%;min-height:120px;background:var(--item);color:var(--t1);border:1px solid var(--line2);font:inherit;font-size:13px;padding:6px}
`;
  const st = D.createElement('style'); st.id = NS + '-style'; st.textContent = css; D.head.appendChild(st);
  const h = (t, a, k) => { const e = D.createElement(t); if (a) for (const x in a) { const v = a[x]; if (v == null || v === false) continue; if (x === 'text') e.textContent = v; else if (x === 'class') e.className = v; else if (x === 'style') e.setAttribute('style', v); else if (x.startsWith('on')) e.addEventListener(x.slice(2), v); else e.setAttribute(x, v); } (k || []).forEach(c => c != null && e.appendChild(typeof c === 'object' ? c : D.createTextNode(String(c)))); return e; };
  const C = n => NS + '-' + n;
  const orb = h('button', { id: NS, type: 'button', 'aria-label': '调用球：今天的调用次数' }); const num = h('b', { text: '0' }); orb.appendChild(num); orb.appendChild(h('span', { class: 'dot' }));
  const ns = 'http://www.w3.org/2000/svg'; const svg = D.createElementNS(ns, 'svg'); svg.setAttribute('viewBox', '0 0 48 48');
  const ring = (cls, color) => { const c = D.createElementNS(ns, 'circle'); c.setAttribute('cx', 24); c.setAttribute('cy', 24); c.setAttribute('r', 20); c.setAttribute('fill', 'none'); c.setAttribute('stroke', color); c.setAttribute('stroke-width', 2.4); c.setAttribute('transform', 'rotate(-90 24 24)'); svg.appendChild(c); return c; };
  ring('t', '#24211b'); const rMain = ring('m', '#cfa95a'), rBg = ring('b', '#7fa7c9'); orb.insertBefore(svg, num);
  const panel = h('div', { id: NS + '-panel', role: 'dialog', 'aria-label': '调用球' }); const head = h('div', { class: C('head') }), body = h('div', { class: C('body') });
  panel.appendChild(head); panel.appendChild(body); D.body.appendChild(orb); D.body.appendChild(panel);
  let tab = '调用账', open = false, tier = LS.get('wm_orb_tier') || '';
  // ---------- 剧情规划与总结的存档（随聊天走） ----------
  let mvuReady = false; (async () => { try { await waitGlobalInitialized('Mvu'); mvuReady = true; } catch (e) {} })();
  const VKEY = 'wm_orb';
  const load = () => { try { return Object.assign({ plan: '', planOn: true, planAuto: 0, summaries: [], sumUpTo: -1, sumOn: true, keep: 20, counter: 0 }, (getVariables({ type: 'chat' }) || {})[VKEY] || {}); } catch (e) { return { plan: '', planOn: true, planAuto: 0, summaries: [], sumUpTo: -1, sumOn: true, keep: 20, counter: 0 }; } };
  const save = s => { try { insertOrAssignVariables({ [VKEY]: s }, { type: 'chat' }); } catch (e) { console.warn('[调用球] 存档失败', e); } };
  let S = load();
  // 后台调用：记一笔、标为后台，不让正文计数重复
  let bgBusy = false;
  async function bgCall(label, system, user) {
    bgBusy = true; const t0 = Date.now(); orb.classList.add('busy');
    try { const r = await generateRaw({ user_input: user, should_stream: false, should_silence: true, ordered_prompts: [{ role: 'system', content: system }, { role: 'user', content: user }] }); record({ label, background: true, model: currentModel(), ms: Date.now() - t0, ok: true }); return typeof r === 'string' ? r : String(r); }
    catch (e) { record({ label, background: true, model: currentModel(), ms: Date.now() - t0, ok: false }); throw e; }
    finally { bgBusy = false; orb.classList.remove('busy'); }
  }
  function recentText(n) { try { const last = getLastMessageId(); const a = Math.max(0, last - n + 1); return getChatMessages(`${a}-${last}`, { role: 'all', hide_state: 'unhidden' }).map(m => `[${m.role === 'user' ? '玩家' : (m.name || '叙事')}] ${String(m.message || '').replace(/<UpdateVariable>[\s\S]*?<\/UpdateVariable>/g, '').replace(/<StatusPlaceHolderImpl\s*\/>/g, '').trim()}`).join('\n\n'); } catch (e) { return ''; } }
  function stateBrief() { if (!mvuReady) return ''; try { const s = Mvu.getMvuData({ type: 'message', message_id: 'latest' }).stat_data || {}; const w = s.世界 || {}, p = s.主角 || {}; const npc = Object.entries(s.主要NPC || {}).sort((a, b) => (b[1].好感 || 0) - (a[1].好感 || 0)).slice(0, 8).map(([n, x]) => `${n}（好感${x.好感}，${x.关系分类 || ''}）`).join('、'); const tasks = Object.entries(p.任务 || {}).filter(([, t]) => t.状态 === '进行中').map(([n]) => n).join('、'); return `时间${w.纪年 || ''}${w.时辰 || ''}，在${w.当前位置 || ''}${w.当前地点 || ''}；主角${(p.境界 || {}).品阶 || ''}第${(p.境界 || {}).等级 || ''}级；进行中的任务：${tasks || '无'}；打过交道的人：${npc || '无'}；同伴：${Object.keys(s.同伴 || {}).join('、') || '无'}；紧张度${((s.$flags || {}).紧张度 || {}).当前值 ?? ''}。`; } catch (e) { return ''; } }
  async function doPlan() {
    const sys = '你是万麦二十四年这场武侠酒馆游戏的剧情规划师。读完最近的剧情与当前状态，用简体中文写一段两三百字的规划：眼下的主要矛盾，接下来两三轮可以自然出现的事件或人物动向（写清谁、在哪、为了什么），以及一个留给玩家的选择。只写规划，不写正文，不替玩家做决定，不引入与世界书冲突的设定。';
    const user = `当前状态：${stateBrief()}\n\n最近剧情：\n${recentText(6)}`;
    const r = (await bgCall('剧情规划', sys, user)).trim(); S = load(); S.plan = r; save(S); render();
  }
  async function doSummary() {
    let last = -1; try { last = getLastMessageId(); } catch (e) {}
    const end = last - S.keep; if (end <= S.sumUpTo) { toast('需要总结的旧楼层还不够，至少要比保留楼层多出几楼'); return; }
    const start = S.sumUpTo + 1; let txt = '';
    try { txt = getChatMessages(`${start}-${end}`, { role: 'all', hide_state: 'all' }).map(m => `[${m.role === 'user' ? '玩家' : (m.name || '叙事')}] ${String(m.message || '').replace(/<UpdateVariable>[\s\S]*?<\/UpdateVariable>/g, '').trim()}`).join('\n\n'); } catch (e) {}
    const sys = '把下面这段武侠酒馆剧情压缩成一段三百字以内的简体中文纪要，按时间顺序写清谁在何时何地做了什么、结下了什么恩怨与约定、得失了什么要紧物件。只写已经发生的事。';
    const out = (await bgCall('总结旧楼层', sys, txt)).trim(); S = load();
    S.summaries = [...S.summaries, { from: start, to: end, text: out }]; S.sumUpTo = end; save(S); render();
  }
  function toast(t) { try { W.toastr ? W.toastr.info(t, '调用球') : alert(t); } catch (e) {} }

  // 变量通知：把上一轮状态变化写成一段短提示，随下一轮送给模型（不另花调用）
  function varNotice() {
    if (!mvuReady) return '';
    try {
      const last = getLastMessageId(); let cur = null, prev = null, i = last;
      for (; i >= 0 && i >= last - 8; i--) { const d = Mvu.getMvuData({ type: 'message', message_id: i }); if (d && d.stat_data && Object.keys(d.stat_data).length) { cur = d.stat_data; break; } }
      for (i = i - 1; i >= 0 && i >= last - 12; i--) { const d = Mvu.getMvuData({ type: 'message', message_id: i }); if (d && d.stat_data && Object.keys(d.stat_data).length) { prev = d.stat_data; break; } }
      if (!cur || !prev) return '';
      const g = (o, p) => p.split('.').reduce((a, k) => a == null ? undefined : a[k], o), n = v => typeof v === 'number' ? v : 0, sg = x => (x > 0 ? '+' : '') + x;
      const L = [];
      [['经验', '主角.境界.经验.当前'], ['气血', '主角.气血.当前'], ['内力', '主角.内力.当前'], ['体力', '主角.体力.当前'], ['银两', '主角.资产.银两']].forEach(([k, p]) => { const d = n(g(cur, p)) - n(g(prev, p)); if (d) L.push(k + sg(d)); });
      if (n(g(cur, '主角.境界.等级')) > n(g(prev, '主角.境界.等级'))) L.push('升到' + g(cur, '主角.境界.品阶') + '第' + g(cur, '主角.境界.等级') + '级');
      Object.entries(cur.主要NPC || {}).forEach(([k, v]) => { const b = (prev.主要NPC || {})[k]; if (!b) L.push('新结识' + k); else if (n(v.好感) !== n(b.好感)) L.push(k + '好感' + sg(n(v.好感) - n(b.好感))); });
      Object.keys(cur.同伴 || {}).forEach(k => { if (!(prev.同伴 || {})[k]) L.push(k + '入队'); });
      const bc = g(cur, '主角.资产.行囊') || {}, bp = g(prev, '主角.资产.行囊') || {};
      Object.keys(bc).forEach(k => { if (!bp[k]) L.push('得到' + k); }); Object.keys(bp).forEach(k => { if (!bc[k]) L.push('失去' + k); });
      Object.entries(g(cur, '主角.任务') || {}).forEach(([k, v]) => { const b = (g(prev, '主角.任务') || {})[k]; if (!b || b.状态 !== v.状态) L.push('任务' + k + v.状态); });
      ['特质', '绝学', '意境'].forEach(f => Object.keys(g(cur, '主角.' + f) || {}).forEach(k => { if (!(g(prev, '主角.' + f) || {})[k]) L.push(f + k + '觉醒'); }));
      return L.length ? '【上一轮的状态变化】' + L.join('；') + '。正文要与这些变化一致。' : '';
    } catch (e) { return ''; }
  }
  // 注入：规划放在最后一条玩家消息前，总结放在最前，变量通知紧挨着最后一条
  try { eventOn(tavern_events.CHAT_COMPLETION_PROMPT_READY, (ev) => { if (bgBusy || !ev || ev.dryRun || !Array.isArray(ev.chat)) return; S = load();
    if (S.sumOn && S.summaries.length) ev.chat.splice(1, 0, { role: 'system', content: '【前情纪要】\n' + S.summaries.map(x => x.text).join('\n') });
    if (S.planOn && S.plan) ev.chat.splice(Math.max(0, ev.chat.length - 1), 0, { role: 'system', content: '【剧情规划，仅供参考，不必照搬】\n' + S.plan });
    const vn = varNotice(); if (vn) ev.chat.splice(Math.max(0, ev.chat.length - 1), 0, { role: 'system', content: vn });
  }); } catch (e) { console.warn('[调用球] 未能挂上提示词注入', e); }
  // 正文回合记账
  try {
    eventOn(tavern_events.GENERATION_STARTED, (type, opts, dryRun) => { if (dryRun || bgBusy) return; if (inflight) record({ label: '正文（未完成）', model: inflight.model, ms: Date.now() - inflight.t0, ok: false }); inflight = { t0: Date.now(), type, model: currentModel() }; orb.classList.add('busy'); });
    const end = ok => () => { if (!inflight) return; record({ label: inflight.type === 'quiet' ? '静默生成' : inflight.type === 'swipe' || inflight.type === 'regenerate' ? '重写回复' : inflight.type === 'continue' ? '续写' : '正文回合', background: inflight.type === 'quiet', model: inflight.model, ms: Date.now() - inflight.t0, ok }); inflight = null; orb.classList.remove('busy');
      if (ok) { S = load(); S.counter = (S.counter || 0) + 1; if (S.planAuto && S.counter % S.planAuto === 0) doPlan().catch(() => {}); save(S); } };
    eventOn(tavern_events.GENERATION_ENDED, end(true)); eventOn(tavern_events.GENERATION_STOPPED, end(false));
    eventOn(tavern_events.CHAT_CHANGED, () => { S = load(); render(); });
  } catch (e) { console.warn('[调用球] 未能挂上生成事件', e); }
  // ---------- 渲染 ----------
  function paint() { const t = today(); num.textContent = t.calls; const c = 2 * Math.PI * 20, tot = t.calls || 0;
    rMain.setAttribute('stroke-dasharray', tot ? `${(t.main / tot) * c} ${c}` : `0 ${c}`); rBg.setAttribute('stroke-dasharray', tot ? `${(t.background / tot) * c} ${c}` : `0 ${c}`); rBg.setAttribute('stroke-dashoffset', tot ? -((t.main / tot) * c) : 0);
    orb.classList.toggle('fail', lastFail); if (open) render(); }
  function render() {
    head.replaceChildren(...['调用账', '剧情规划', '总结'].map(n => h('button', { type: 'button', class: C('tab'), role: 'tab', 'aria-selected': n === tab ? 'true' : 'false', onclick: () => { tab = n; render(); } }, [n])), h('button', { type: 'button', class: C('x'), 'aria-label': '收起', onclick: () => setOpen(false) }, ['×']));
    body.replaceChildren(); const t = today();
    if (tab === '调用账') {
      const wk = week(); const names = [...new Set([...Object.keys(t.models), ...Object.keys(wk)])].sort((a, b) => ((t.models[b] || {}).calls || 0) - ((t.models[a] || {}).calls || 0));
      body.append(h('div', { class: C('sec') }, [h('div', { class: C('h'), text: '今天　额度日·北京时间约下午四点换日' }), h('div', { class: C('chips') }, [h('span', { class: C('chip') }, ['共 ', h('b', { text: t.calls })]), h('span', { class: C('chip') }, ['正文 ', t.main]), h('span', { class: C('chip') }, ['后台 ', t.background]), h('span', { class: C('chip') }, ['中断 ', t.failed]), h('span', { class: C('chip') }, ['本次打开 ', session])])]),
        h('div', { class: C('sec') }, [h('div', { class: C('h'), text: '按型号' }), h('div', null, PG_TIERS.map(x => h('button', { type: 'button', class: C('btn'), 'aria-pressed': tier === x.id ? 'true' : 'false', onclick: () => { tier = x.id; LS.set('wm_orb_tier', tier); render(); } }, [x.name]))),
          ...(names.length ? names.map(n => { const used = (t.models[n] || {}).calls || 0, q = quotaOf(n, tier); const pct = q && q.calls ? Math.min(100, used / q.calls * 100) : 0; const col = q && q.calls ? (used >= q.calls ? 'var(--red)' : used / q.calls >= 0.8 ? 'var(--gold)' : 'var(--up)') : 'var(--t3)';
            return h('div', { style: 'margin:6px 0' }, [h('div', { class: C('row') }, [h('span', { text: pretty(n), title: n }), h('span', null, [h('b', { text: used }), q && q.calls ? ' / ' + q.calls : ' 次'])]), q === null ? h('div', { class: C('dim'), text: '这一档用不了这个型号' }) : h('div', { class: C('bar') }, [h('i', { style: `width:${pct}%;background:${col}` })]), h('div', { class: C('dim'), style: 'font-size:12px', text: `近 7 日 ${wk[n] || 0} 次` })]); }) : [h('div', { class: C('dim'), text: '还没有调用' })]),
          tier ? h('div', { class: C('dim'), style: 'font-size:12px', text: '额度按 12 月中旬 PG 社区实测表，同一 Google 账号每分钟另限 12 次；Google 随时会调。' }) : null]),
        h('div', { class: C('sec') }, [h('div', { class: C('h'), text: '最近调用' }), recent.length ? h('ol', { class: C('list') }, recent.slice(0, 40).map(r => h('li', null, [h('span', { class: C('dim'), text: new Date(r.ts).toTimeString().slice(0, 5) }), h('span', null, [r.label, r.background ? h('span', { class: C('dim'), text: ' 后台' }) : null, r.ok ? null : h('span', { style: 'color:var(--red)', text: ' 中断' })]), h('span', { class: C('dim'), text: r.ms != null ? (r.ms >= 1000 ? (r.ms / 1000).toFixed(1) + 's' : r.ms + 'ms') : '' })]))) : h('div', { class: C('dim'), text: '本次打开以来还没有调用' })]));
    } else if (tab === '剧情规划') {
      S = load();
      body.append(h('div', { class: C('sec') }, [h('div', { class: C('kai'), text: '每推演一次要另花一次调用。按次计额度时，建议手动推演，或把自动间隔设大一些。' })]),
        h('div', { class: C('sec') }, [h('button', { type: 'button', class: C('btn'), onclick: e => { e.target.disabled = true; doPlan().catch(er => toast('推演失败：' + (er && er.message || er))).finally(() => { e.target.disabled = false; }); } }, ['推演一次']),
          h('button', { type: 'button', class: C('btn'), 'aria-pressed': S.planOn ? 'true' : 'false', onclick: () => { S.planOn = !S.planOn; save(S); render(); } }, [S.planOn ? '注入下一轮：开' : '注入下一轮：关']),
          h('span', { class: C('dim') }, ['自动：']), ...[0, 5, 10, 20].map(v => h('button', { type: 'button', class: C('btn'), 'aria-pressed': S.planAuto === v ? 'true' : 'false', onclick: () => { S.planAuto = v; save(S); render(); } }, [v ? `每 ${v} 轮` : '不自动']))]),
        h('div', { class: C('sec') }, [h('div', { class: C('h'), text: '当前规划（可直接改）' }), (() => { const ta = h('textarea', { class: C('ta') }); ta.value = S.plan || ''; ta.addEventListener('change', () => { S.plan = ta.value; save(S); }); return ta; })()]));
    } else {
      S = load(); let last = -1; try { last = getLastMessageId(); } catch (e) {}
      body.append(h('div', { class: C('sec') }, [h('div', { class: C('kai'), text: `把较早的楼层压成纪要，注入每轮提示词的最前面，最近 ${S.keep} 楼保留原文。每总结一次要另花一次调用。已总结到第 ${S.sumUpTo} 楼，当前最新第 ${last} 楼。` })]),
        h('div', { class: C('sec') }, [h('button', { type: 'button', class: C('btn'), onclick: e => { e.target.disabled = true; doSummary().catch(er => toast('总结失败：' + (er && er.message || er))).finally(() => { e.target.disabled = false; }); } }, ['总结旧楼层']),
          h('button', { type: 'button', class: C('btn'), 'aria-pressed': S.sumOn ? 'true' : 'false', onclick: () => { S.sumOn = !S.sumOn; save(S); render(); } }, [S.sumOn ? '注入纪要：开' : '注入纪要：关']),
          h('span', { class: C('dim') }, ['保留原文：']), ...[10, 20, 40].map(v => h('button', { type: 'button', class: C('btn'), 'aria-pressed': S.keep === v ? 'true' : 'false', onclick: () => { S.keep = v; save(S); render(); } }, [`${v} 楼`]))]),
        h('div', { class: C('sec') }, [h('div', { class: C('h'), text: '纪要' }), ...(S.summaries.length ? S.summaries.map((x, i) => h('div', { style: 'margin-bottom:8px' }, [h('div', { class: C('dim'), text: `第 ${x.from}–${x.to} 楼` }), (() => { const ta = h('textarea', { class: C('ta'), style: 'min-height:80px' }); ta.value = x.text; ta.addEventListener('change', () => { S.summaries[i].text = ta.value; save(S); }); return ta; })()])) : [h('div', { class: C('dim'), text: '还没有纪要' })]),
          S.summaries.length ? h('button', { type: 'button', class: C('btn'), onclick: () => { if (!W.confirm || W.confirm('清空全部纪要，从头再总结？')) { S.summaries = []; S.sumUpTo = -1; save(S); render(); } } }, ['清空纪要']) : null]));
    }
  }
  function place() { const p = (() => { try { return JSON.parse(LS.get('wm_orb_pos') || 'null'); } catch (e) { return null; } })() || { side: 'right', y: 0.62 };
    const y = Math.max(8, Math.min(W.innerHeight - 56, p.y * W.innerHeight)); orb.style.top = y + 'px'; orb.style.left = p.side === 'left' ? '8px' : ''; orb.style.right = p.side === 'right' ? '8px' : '';
    panel.style.top = Math.max(8, Math.min(W.innerHeight - Math.min(640, W.innerHeight * 0.86) - 8, y - 200)) + 'px'; panel.style.left = p.side === 'left' ? '64px' : ''; panel.style.right = p.side === 'right' ? '64px' : ''; }
  function setOpen(v) { open = v; panel.classList.toggle('open', v); if (v) render(); }
  let drag = null;
  orb.addEventListener('pointerdown', e => { drag = { x: e.clientX, y: e.clientY, moved: false }; try { orb.setPointerCapture(e.pointerId); } catch (x) {} });
  orb.addEventListener('pointermove', e => { if (!drag) return; if (Math.abs(e.clientX - drag.x) + Math.abs(e.clientY - drag.y) > 6) drag.moved = true; if (drag.moved) { orb.style.top = Math.max(8, Math.min(W.innerHeight - 56, e.clientY - 24)) + 'px'; orb.style.left = (e.clientX - 24) + 'px'; orb.style.right = ''; } });
  orb.addEventListener('pointerup', e => { const d = drag; drag = null; if (d && d.moved) { const side = e.clientX < W.innerWidth / 2 ? 'left' : 'right'; LS.set('wm_orb_pos', JSON.stringify({ side, y: Math.max(0, Math.min(1, (e.clientY - 24) / W.innerHeight)) })); place(); } else setOpen(!open); });
  W.addEventListener('resize', place); D.addEventListener('keydown', e => { if (e.key === 'Escape' && open) setOpen(false); });
  place(); paint();
  try { window.addEventListener('pagehide', () => { orb.remove(); panel.remove(); st.remove(); }); } catch (e) {}
})();
