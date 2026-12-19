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

  // ---------- 暗流钟：各方想要的东西各有一只倒数的钟，随日子走；玩家插手每轮最多拨一格；满格成真。紧张度由钟算，模型改不了 ----------
  const CLOCKS = {"黑指姆盗篇": {"满格": 6, "每格天数": 8, "权重": 10, "重要性": "高", "地点": "蜀南唐堡", "势力": "唐门", "风声": ["鬼灯市有人悄悄打听唐门的毒膳方子", "唐堡外堡一个杂役忽然出手阔绰", "有人在千机竹林外转了好几夜", "鬼灯市传出唐门暗阁机括图的残页", "蜀南的赌坊里有人押唐门今冬出事", "唐堡封堡，唐老太放话三江之内寸草不留"], "谁": "唐门废炉众黑指姆", "想要": "偷出《千机炼毒篇》，把毒膳方子卖进黑市"}, "赖壳宝摸庙": {"满格": 5, "每格天数": 7, "权重": 8, "重要性": "普通", "地点": "广汉", "势力": "丐帮三星分舵", "风声": ["广汉几家馆子抱怨丐帮的人吃白食不给钱", "有人看见赖壳宝和一个手指发黑的人喝酒", "鸭子河滩夜里常有生人", "分舵里一个小叫花这几天躲着严九斤", "广汉破庙的三口连灶熄了火"], "谁": "丐帮逐出的赖壳宝", "想要": "摸进广汉破庙偷《泥灶归真篇》，拿去换黑指姆的毒方"}, "盐井孝敬": {"满格": 6, "每格天数": 8, "权重": 12, "重要性": "高", "地点": "锦官城", "势力": "矿使", "风声": ["自贡来的盐商说矿使的人在点井", "井口吵起来了，烈火堂的赤膊汉子把税使的人轰了出去", "锦官城盐价见涨，醉仙楼的菜偷偷少放了盐", "两口盐井被贴了封条", "自贡打起来了，死了人", "盐价翻倍，苏唐的豆花摊连盐都买不起"], "谁": "宫里派来的矿使", "想要": "逼自贡和丹霞的盐井交孝敬"}, "余味寻仇": {"满格": 5, "每格天数": 9, "权重": 3, "重要性": "低", "地点": "锦官城", "势力": "", "风声": ["醉仙楼有人悬赏打听一个不放盐的厨子", "寻味猎人在打听一个戴眼镜的姑娘", "余味最近总往城外河边走", "有人看见余味在鸭子河滩发呆", "余味要和林若饕斗厨，满城都在押注"], "谁": "余味", "想要": "找到林若饕，报那一汤之仇"}, "止戈宴三刀": {"满格": 6, "每格天数": 16, "权重": 12, "重要性": "高", "地点": "后山平台", "势力": "鱼定土司府", "风声": ["熊山口又多收了一成，马帮在锅庄里骂娘", "有黑风寨的人在后山平台转悠", "萨迦世家的人拿着一卷旧铁券进了土司府", "跑马大客栈住满了生面孔", "土司府的厨房出了事，一袋青稞被倒进了沟里", "跑马场见了血"], "谁": "熊山口税卡、黑风寨、萨迦世家", "想要": "在开春跑马会之前，把桑杰朵杰的止戈宴搅黄"}, "柳青鸢设税点": {"满格": 8, "每格天数": 10, "权重": 8, "重要性": "普通", "地点": "鱼定村", "势力": "锦官城", "风声": ["有人看见柳青鸢的人在鱼定村转悠", "几户佃户夜里被请去喝茶", "土司府的账房这几天睡不着", "锦官城那边有折子递上去了", "村口来了几个穿官服的人", "土司府的巡捕和差官在村口顶上了", "一个作证的佃户被打断了腿", "鱼定村挂起了官府的税牌"], "谁": "锦官城都事柳青鸢", "想要": "在曲措乡设官府的税点，削土司的权"}, "萨迦铁券": {"满格": 8, "每格天数": 12, "权重": 6, "重要性": "普通", "地点": "丹霞城", "势力": "萨迦世家", "风声": ["丹霞城那边说找到了一卷老铁券", "熊曲北岸多了一块新界碑", "界碑被人拔了，扔进了河里", "萨迦的弟子守在界碑边不走", "熊曲边两拨人马对上了", "宣政院来了文书", "北岸的牧户被两边收租", "熊曲北岸换了主人"], "谁": "丹霞城萨迦世家", "想要": "凭前朝铁券把地界画到熊曲北岸"}, "血刀门出关": {"满格": 8, "每格天数": 10, "权重": 10, "重要性": "高", "地点": "大草甸", "势力": "天龙教", "风声": ["西风隘口外升起了好几股烟", "有牧户说看见了只有编号没有名字的人", "一户牧民被割走了一成羊", "大草甸西头多了一个哨卡", "雪山派有弟子带伤回山", "土司府闭门不出", "鱼定村来了几个陌生刀客", "大草甸的牧户开始往东逃"], "谁": "天龙教血刀门", "想要": "出西风隘口，往大草甸收血税"}, "雪山封山": {"满格": 6, "每格天数": 12, "权重": 4, "重要性": "低", "地点": "雪山派", "势力": "雪山派", "风声": ["雪山派封山了，连送柴的都被挡了回来", "有人夜里看见雪崖顶上有灯", "雪山派的弟子在山下问东西", "有雪山弟子在打箭炉打听西域商队", "衣冠冢前的供品里多了一坛西域的葡萄酒", "雪山派开了山门"], "谁": "雪山派", "想要": "守住一个不能让外人知道的秘密"}, "番椒进城": {"满格": 5, "每格天数": 10, "权重": 0, "重要性": "普通", "地点": "锦官城", "势力": "", "风声": ["月港来信说有一种红得发黑的辣果子", "川江上有船运着没人见过的货", "重庆的馆子在抢一批辣货", "锦官城货栈到了一批番椒", "醉仙楼的新菜辣哭了半条街"], "谁": "闽粤海商", "想要": "把第一批番椒卖进锦官城"}, "西域来客": {"满格": 10, "每格天数": 12, "权重": 0, "重要性": "低", "地点": "打箭炉", "势力": "", "风声": ["打箭炉的锅庄说有支西域商队要来", "河西来的人带着葡萄干和一肚子故事", "川西来了驼队", "长青春茶馆来了一个高鼻深目的老客商", "有人在打听雪山派怎么走", "茶馆里有人说西域有个背牛角弓的老头", "雪山派收到了一封西域来的信", "何雨谢下山了", "打箭炉有人见过一张旧牛角弓", "说书的阿吉改讲霞岚了"], "谁": "一个从西域回来的老客商", "想要": "把一句话带到雪山之巅"}, "独眼狼王": {"满格": 5, "每格天数": 6, "权重": 4, "重要性": "普通", "地点": "大草甸", "势力": "", "风声": ["大草甸深处有独眼狼王出没", "几户牧民的羊被咬死了", "有人在草甸边捡到半截牦牛角", "管家的儿子进了草甸三天没回来", "鱼定村夜里听见狼嚎"], "谁": "大草甸深处的独眼狼王", "想要": "熬过这个冬天"}, "巡逻队失踪": {"满格": 4, "每格天数": 4, "权重": 4, "重要性": "普通", "地点": "鱼定村", "势力": "", "风声": ["上游巡逻队三日未归", "熊曲上游捡到了一只带血的靴子", "去找的人也没回来", "熊曲里漂下来一具尸首"], "谁": "熊曲上游的什么人", "想要": "瞒住上游出的事"}};
  function anliu(s, b, info, dateText) {
    const w = s.世界, bw = b && b.世界; if (!isObj(w)) return;
    w.暗流 = isObj(w.暗流) ? w.暗流 : {}; const prev = isObj(bw && bw.暗流) ? bw.暗流 : {};
    const news = (w.见闻 = isObj(w.见闻) ? w.见闻 : { 概况: '', 动态新闻: {} }).动态新闻 = isObj(w.见闻.动态新闻) ? w.见闻.动态新闻 : {};
    for (const [k, def] of Object.entries(CLOCKS)) {
      const c = isObj(w.暗流[k]) ? w.暗流[k] : (w.暗流[k] = { 谁: def.谁, 想要: def.想要, 格: 0, 满格: def.满格, 每格天数: def.每格天数, 上次走: num(w.天数, 1), 状态: '走着' });
      const p = prev[k];
      c.谁 = def.谁; c.想要 = def.想要; c.满格 = def.满格; c.每格天数 = def.每格天数;              // 设定字段不许改
      if (isObj(p)) { const d = num(c.格) - num(p.格); if (Math.abs(d) > 1) c.格 = num(p.格) + Math.sign(d); c.上次走 = num(p.上次走, c.上次走); if (c.状态 === '成了' && p.状态 !== '成了' && num(c.格) < def.满格) c.状态 = p.状态; }
      const before = isObj(p) ? num(p.格) : num(c.格);
      if (c.状态 === '走着' && info && info.delta) { const t = Math.floor((num(w.天数) - num(c.上次走)) / def.每格天数); if (t > 0) { c.格 = num(c.格) + t; c.上次走 = num(c.上次走) + t * def.每格天数; } }
      c.格 = Math.max(0, Math.min(def.满格, num(c.格))); if (c.格 >= def.满格 && c.状态 === '走着') c.状态 = '成了';
      for (let g = before + 1; g <= c.格; g++) { const txt = def.风声[g - 1]; if (!txt) continue;
        news[`${k}·${g}`] = { 内容: txt, 日期: dateText, 重要性: g >= def.满格 ? (def.重要性 === '低' ? '普通' : '极高') : def.重要性, 来源: '风声', 已过期: false, 相关地点: def.地点, 相关势力: def.势力 }; }
    }
    const keys = Object.keys(news); if (keys.length > 40) for (const k of keys.slice(0, keys.length - 40)) delete news[k];
    // 紧张度：基线三十，各钟按走了几成加权，成了的按满权重算，砸了的回落一点
    let v = 30; for (const [k, def] of Object.entries(CLOCKS)) { const c = w.暗流[k]; if (!isObj(c)) continue; if (c.状态 === '成了') v += def.权重; else if (c.状态 === '砸了') v -= 2; else v += def.权重 * num(c.格) / def.满格; }
    v = Math.round(Math.max(0, Math.min(100, v)));
    s.$flags = isObj(s.$flags) ? s.$flags : {}; s.$flags.紧张度 = { 当前值: v, 等级: v < 40 ? '暗流期' : v < 60 ? '动荡期' : v < 80 ? '危机期' : '决战期' };
  }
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
      anliu(s, b, info, dt);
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
