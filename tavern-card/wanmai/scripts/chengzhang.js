// 万麦二十四年 · 成长托管：经验满了自动升级，按等级定境界品阶，补气血内力体力上限与修为点；
// 拦下模型对等级、上限、修为点的越权改动；流水账只许追加。
(function () {
  const TIERS = ['檐下灰雀', '林间鸣鸠', '溪上白鹭', '草原苍鹰', '雪峰金雕', '九天鹏举'];
  const MAXLV = 30;
  const need = (n) => 200 + 60 * (n - 1) + 18 * (n - 1) ** 2 + 6 * (n - 1) ** 3;
  const tierOf = (lv) => TIERS[Math.min(5, Math.floor((Math.max(1, lv) - 1) / 5))];
  const num = (v, d = 0) => (typeof v === 'number' && isFinite(v) ? v : d);
  const isObj = (v) => v && typeof v === 'object' && !Array.isArray(v);
  let busy = false;

  // ---------- 历法：一年三百六十日，每月三十日，每十五日一个节气；模型只推进天数，日子与月份由这里算 ----------
  const MONTHS = ['正', '二', '三', '四', '五', '六', '七', '八', '九', '十', '十一', '十二'];
  const TERMS = ['立春', '雨水', '惊蛰', '春分', '清明', '谷雨', '立夏', '小满', '芒种', '夏至', '小暑', '大暑', '立秋', '处暑', '白露', '秋分', '寒露', '霜降', '立冬', '小雪', '大雪', '冬至', '小寒', '大寒'];
  const CN = '零一二三四五六七八九';
  function cnToNum(t) { t = String(t || ''); if (!t) return 0; if (/^\d+$/.test(t)) return +t; let n = 0; if (t.includes('十')) { const [a, b] = t.split('十'); n = (a ? CN.indexOf(a) : 1) * 10 + (b ? CN.indexOf(b) : 0); } else n = CN.indexOf(t); return n < 0 ? 0 : n; }
  function numToCn(n) { if (n < 10) return CN[n]; const a = Math.floor(n / 10), b = n % 10; return (a === 1 ? '' : CN[a]) + '十' + (b ? CN[b] : ''); }
  function parseEra(s) { const m = String(s || '').match(/万麦(.+?)年(.+?)月/); if (!m) return null; const mi = MONTHS.indexOf(m[2]); return { y: cnToNum(m[1]), m: mi >= 0 ? mi + 1 : cnToNum(m[2]) }; }
  function calendar(cur, prev) {
    const w = cur && cur.世界, pw = prev && prev.世界; if (!isObj(w) || !isObj(pw)) return 0;
    const era = parseEra(pw.纪年); if (!era) return 0;
    const d0 = num(pw.天数, 1), d1 = Math.max(d0, num(w.天数, d0)); w.天数 = d1; const delta = d1 - d0;
    let day = num(pw.日, 1) + delta, y = era.y, m = era.m;
    while (day > 30) { day -= 30; m += 1; if (m > 12) { m = 1; y += 1; } }
    w.日 = day; w.纪年 = `万麦${numToCn(y)}年${MONTHS[m - 1]}月`; w.节气 = TERMS[Math.floor(((m - 1) * 30 + day - 1) / 15)];
    return { delta, monthsPassed: (y - era.y) * 12 + (m - era.m), day };
  }

  // ---------- 经营：照天都·曲措的经营沙盒公式按日结算（客流泊松、上菜率看厨子、损耗看账房、声望看成交率） ----------
  const MENU = [{ n: '青稞酒', k: '酒水', p: 6, r: 0 }, { n: '糌粑饼', k: '食材', p: 4, r: 0 }, { n: '风干肉', k: '干粮', p: 8, r: 0 }, { n: '牦牛骨汤', k: '食材', p: 10, r: 0 }, { n: '醉仙酿', k: '酒水', p: 20, r: 30 }, { n: '松茸炖鸡', k: '食材', p: 26, r: 50 }, { n: '三江全席', k: '食材', p: 60, r: 80 }];
  const WAGE = { 厨子: 4, 跑堂: 3, 账房: 5, 掌柜: 6 }, SEAT_BONUS = [0, 2, 4];
  function poisson(l) { let L = Math.exp(-l), k = 0, p = 1; do { k++; p *= Math.random(); } while (p > L); return k - 1; }
  function simDay(shop) {
    const e = shop.经营; if (!isObj(e) || e.歇业) return null;
    const rep = num(shop.声望), lv = num(e.门面), seats = 4 + (SEAT_BONUS[lv] || 0), mult = Math.max(0.5, Math.min(2, num(e.定价, 1)));
    const menu = MENU.filter(d => rep >= d.r); const st = Object.assign({ 酒水: 0, 食材: 0, 干粮: 0 }, e.库存);
    const lambda = (3 + rep / 15 + num(e.跑堂) * 0.09 + lv * 2) * 0.5;
    let guests = 0, served = 0, lost = 0, revenue = 0; const cap = Math.floor(seats * 7 / 3);
    for (let t = 0; t < 7; t++) guests += poisson(lambda); guests = Math.min(guests, cap);
    const serveRate = num(e.厨子) > 0 ? 0.6 + num(e.厨子) * 0.04 : 0.45, priceFactor = 1 + num(e.掌柜) * 0.02;
    for (let g = 0; g < guests; g++) {
      const want = 1 + (Math.random() < 0.4 ? 1 : 0); let got = 0;
      for (let i = 0; i < want; i++) { const avail = menu.filter(d => st[d.k] > 0); if (!avail.length) break; const d = avail[Math.floor(Math.random() * avail.length)];
        if (Math.random() < Math.max(0, (mult - 1) * 0.6)) continue;   // 嫌贵不点
        if (Math.random() > serveRate) continue;                        // 灶上没做出来
        st[d.k] -= 1; revenue += Math.round(d.p * mult * priceFactor); got++; }
      if (got) served++; else lost++;
    }
    const wages = Object.entries(WAGE).reduce((a, [k, b]) => a + (num(e[k]) > 0 ? b + num(e[k]) : 0), 0) + (num(e.护院) > 0 ? 2 + num(e.护院) : 0);
    const lossRate = num(e.账房) > 0 ? (10 - num(e.账房)) / 100 : 0.10 + Math.random() * 0.15; const bookLoss = Math.round(revenue * Math.max(0, lossRate));
    const ratio = guests ? served / guests : 1; let rd = ratio >= 0.85 ? 2 : ratio >= 0.6 ? 1 : -2; if (lost >= 5) rd -= 1; if (num(e.护院) >= 7) rd += 1;
    e.库存 = st; shop.声望 = Math.max(0, Math.min(100, rep + rd));
    return { guests, served, lost, revenue, wages, bookLoss, net: revenue - wages - bookLoss, rd };
  }
  function business(s, info, dateText) {
    if (!info || !info.delta || !isObj(s.产业) || !isObj(s.产业.铺面)) return;
    let total = 0, inc = 0, wg = 0, ls = 0;
    for (const [name, shop] of Object.entries(s.产业.铺面)) { let net = 0;
      for (let i = 0; i < Math.min(30, info.delta); i++) { const r = simDay(shop); if (!r) break; net += r.net; inc += r.revenue; wg += r.wages; ls += r.bookLoss; shop.日利 = Math.round(r.net) / 100; shop.状态 = `上一日来客${r.guests}，成交${r.served}，走了${r.lost}`; }
      total += net; }
    if (!inc && !wg) return; const L = v => Math.round(v) / 100; total = L(total); inc = L(inc); wg = L(wg); ls = L(ls);   // 经营公式按文计，入账换成两
    const z = s.产业.总账 = isObj(s.产业.总账) ? s.产业.总账 : { 结算日: '', 进账: 0, 开支: {}, 风声: {} };
    z.结算日 = dateText; z.进账 = inc; z.开支 = Object.assign({}, z.开支, { 伙计工钱: wg, 账目损耗: ls });
    const p = s.主角; if (isObj(p) && isObj(p.资产)) { p.资产.银两 = Math.round(Math.max(0, num(p.资产.银两) + total) * 100) / 100;
      s.世界.流水账 = isObj(s.世界.流水账) ? s.世界.流水账 : {}; s.世界.流水账[dateText + '-营业'] = { 时间: dateText, 类型: total >= 0 ? '银两入账' : '银两支出', 金额: total, 物件: '', 数量: 0, 余额: p.资产.银两, 说明: '铺子营业结算' }; }
  }
  // ---------- 足迹：走到哪里自动记，新到一个据点历练加一 ----------
  function footprint(s, dateText) {
    const w = s.世界, p = s.主角; if (!isObj(w)) return; const here = String(w.当前地点 || ''); if (!here) return;
    w.足迹 = isObj(w.足迹) ? w.足迹 : {}; if (w.足迹[here]) return;
    const base = here.split('·')[0]; const known = Object.keys(w.足迹).some(k => k.split('·')[0] === base);
    w.足迹[here] = dateText; if (!known && isObj(p) && isObj(p.历练)) p.历练.踏足据点 = num(p.历练.踏足据点) + 1;
  }
  const dayName = d => d <= 10 ? '初' + CN[d] : d < 20 ? '十' + CN[d - 10] : d === 20 ? '二十' : d < 30 ? '廿' + CN[d - 20] : '三十';
  function onNewDay(s, info) {
    if (!info || !info.delta) return;
    const p = s.主角 || {}; if (isObj(p.潜能)) p.潜能.今日 = 0;
    const bag = (p.资产 || {}).行囊 || {};
    for (const k of Object.keys(bag)) { const it = bag[k]; if (it && it.类别 === '食材' && typeof it.新鲜度 === 'number') it.新鲜度 = Math.max(0, it.新鲜度 - 10 * info.delta); }
    for (const n of Object.keys(s.同伴 || {})) { const c = s.同伴[n]; if (c && c.随行 && typeof c.信任 === 'number') c.信任 = Math.min(100, c.信任 + 2 * info.delta); }
  }
  function paoma(s, info) {
    const pm = s.节庆 && s.节庆.跑马大会; if (!isObj(pm) || !info) return;
    if (info.monthsPassed > 0) { pm.本期 = num(pm.本期, 1) + info.monthsPassed; pm.报名 = {}; pm.名次 = {}; for (const k of Object.keys(pm.押注 || {})) if (pm.押注[k].结果 === '未开') pm.押注[k].结果 = '输'; }
    const d = info.day; pm.阶段 = d === 30 ? '会期' : d >= 23 ? '筹备' : (pm.阶段 === '会期' || pm.阶段 === '已过') && info.monthsPassed === 0 ? '已过' : '未到';
  }

  function grow(actor, prev) {
    if (!isObj(actor) || !isObj(actor.境界)) return;
    const j = actor.境界, pj = isObj(prev) && isObj(prev.境界) ? prev.境界 : null;
    // 托管字段：以变更前为准，模型改了也退回
    if (pj) {
      j.等级 = num(pj.等级, 1);
      for (const k of ['气血', '内力', '体力']) if (isObj(actor[k]) && isObj(prev[k])) actor[k].上限 = num(prev[k].上限, actor[k].上限);
      if (num(actor.修为点) > num(prev.修为点)) actor.修为点 = num(prev.修为点);
    }
    j.经验.升级所需 = need(j.等级);
    let ups = 0;
    while (j.等级 < MAXLV && num(j.经验.当前) >= j.经验.升级所需) {
      j.经验.当前 -= j.经验.升级所需; j.等级 += 1; j.经验.升级所需 = need(j.等级); ups += 1;
      const q = actor.七维 || {}, g = actor.十七功 || {};
      if (isObj(actor.气血)) actor.气血.上限 += 8 + Math.floor(num(q.体魄, 5) / 2);
      if (isObj(actor.内力)) actor.内力.上限 += 3 + Math.floor(num(g.内功, 10) / 20);
      if (isObj(actor.体力)) actor.体力.上限 += 4 + Math.floor(num(q.根骨, 5) / 3);
      actor.修为点 = num(actor.修为点) + 2;
    }
    if (ups) for (const k of ['气血', '内力', '体力']) if (isObj(actor[k])) actor[k].当前 = actor[k].上限;
    for (const k of ['气血', '内力', '体力']) if (isObj(actor[k])) actor[k].当前 = Math.min(num(actor[k].当前), num(actor[k].上限));
    j.品阶 = tierOf(j.等级);
    return ups;
  }

  function onUpdate(cur, before) {
    if (busy) return; busy = true;
    try {
      const s = cur && cur.stat_data, b = before && before.stat_data;
      if (!isObj(s)) return;
      const info = isObj(b) ? calendar(s, b) : 0; const dt = isObj(s.世界) ? `${s.世界.纪年 || ''}${s.世界.日 ? dayName(s.世界.日) : ''}` : '';
      if (info) { onNewDay(s, info); paoma(s, info); business(s, info, dt); }
      footprint(s, dt);
      if (isObj(b) && isObj(b.主角) && isObj(s.主角) && isObj(s.主角.历练) && isObj(b.主角.历练) && num(s.主角.历练.踏足据点) > num(b.主角.历练.踏足据点) + 1) s.主角.历练.踏足据点 = num(b.主角.历练.踏足据点) + 1;
      grow(s.主角, b && b.主角);
      if (isObj(s.同伴)) for (const n of Object.keys(s.同伴)) grow(s.同伴[n], b && isObj(b.同伴) ? b.同伴[n] : null);
      // 记下上次所在地，供环境卡判断是否换了地方
      if (isObj(b) && isObj(b.世界) && isObj(s.世界)) { s.$flags = isObj(s.$flags) ? s.$flags : {}; s.$flags.lastLocation = b.世界.当前地点 || ''; }
    } catch (e) { console.warn('[成长托管] 出错', e); } finally { busy = false; }
  }

  // 拦截越权命令：流水账只许新增；等级、经验上限、三条上限、修为点增加交给本脚本
  function segs(p) { return String(p || '').replace(/^\/|^stat_data[./]/, '').split(/[./]/).filter(Boolean); }
  function onCommands(cmds) {
    if (!Array.isArray(cmds)) return;
    for (let i = cmds.length - 1; i >= 0; i--) {
      const c = cmds[i]; if (!c || !Array.isArray(c.args) || !c.args.length) continue;
      const s = segs(c.args[0]); if (s[0] === 'stat_data') s.shift();
      const ledger = s[0] === '世界' && s[1] === '流水账';
      if (ledger && !(c.type === 'insert' && s.length === 3)) { cmds.splice(i, 1); continue; }
      const actor = s[0] === '主角' ? 1 : (s[0] === '同伴' ? 2 : 0);
      if (actor) {
        const rest = s.slice(actor);
        const managed = (rest[0] === '境界' && (rest[1] === '等级' || rest[1] === '品阶' || (rest[1] === '经验' && rest[2] === '升级所需'))) || (['气血', '内力', '体力'].includes(rest[0]) && rest[1] === '上限');
        if (managed) cmds.splice(i, 1);
      }
    }
  }

  (async () => {
    try { await waitGlobalInitialized('Mvu'); } catch (e) {}
    try { eventOn(Mvu.events.VARIABLE_UPDATE_ENDED, onUpdate); } catch (e) { console.warn('[成长托管] 未能挂上变量更新事件', e); }
    try { if (Mvu.events.COMMAND_PARSED) eventOn(Mvu.events.COMMAND_PARSED, onCommands); } catch (e) {}
  })();
})();
