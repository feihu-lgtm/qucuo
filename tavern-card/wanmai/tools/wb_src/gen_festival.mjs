// 从天都·曲措仓库生成：节令与会期（条件条目）、跑马大会全套、同伴细则、十二位核心同伴的支线与开启检测。
import fs from 'fs'; import path from 'path'; import { pathToFileURL } from 'url';
const [, , Q, OUT] = process.argv; const imp = p => import(pathToFileURL(path.join(Q, 'src/domain', p)).href);
const fd = await imp('data/festival/festivalData.js'), ps = await imp('rules/festival/paomaSchedule.js'), pl = await imp('rules/festival/paomaLeague.js'), pb = await imp('rules/festival/paomaBook.js'), hs = await imp('rules/festival/horseStable.js'), pa = await imp('rules/festival/paomaAnnual.js');
const fc = await imp('rules/letters/festivalCalendar.js'), cq = await imp('data/quests/coreCompanionQuests.js'), sl = await imp('rules/companion/companionSlots.js');
const perkS = fs.readFileSync(path.join(Q, 'src/domain/data/character/perks.js'), 'utf8');
const PERK = Object.fromEntries([...perkS.matchAll(/id: "(cp_[a-z_]+)"[^}]*?name: "([^"]+)"/g)].map(m => [m[1], m[2]]));
const J = x => JSON.stringify(x);
const out = [];
// 一、节令与会期
const fest = fc.FESTIVALS.map(f => ({ n: f.name, l: f.label, d: f.dayOfYear, f: f.minFavor }));
const C = Object.entries(fd.FESTIVAL_CONTESTS).map(([k, c]) => ({ t: c.title, w: c.window }));
const MID = Object.values(fd.MIDNIGHT_EVENTS).map(e => ({ t: e.title, i: e.intro }));
out.push({ group: '26_节庆与同伴', title: '节令与会期', constant: true, body: `<%
const 世 = getvar('stat_data.世界', { defaults: {} }) || {};
const 月表 = ['正','二','三','四','五','六','七','八','九','十','十一','十二'];
const 月 = 月表.indexOf((String(世.纪年||'').match(/年(.+?)月/)||[])[1]) + 1;
const 日 = 世.日 || 1; const 年内 = (月 - 1) * 30 + 日 - 1;
const 数 = '零一二三四五六七八九十'; const 日名 = 日 <= 10 ? '初' + 数[日] : 日 < 20 ? '十' + 数[日 - 10] : 日 === 20 ? '二十' : 日 < 30 ? '廿' + 数[日 - 20] : '三十';
const 节 = ${J(fest)};
const 近 = 节.filter(x => { const d = (x.d - 年内 + 360) % 360; return d <= 7; }).map(x => { const d = (x.d - 年内 + 360) % 360; return d === 0 ? '今天是' + x.n + '（' + x.l + '）' : x.n + '（' + x.l + '）还有' + d + '天'; });
const 跑 = getvar('stat_data.节庆.跑马大会', { defaults: {} }) || {};
const 赛 = ${J(C)};
const 夜 = ${J(MID)};
const 时 = String(世.时辰 || '');
const 时表 = {子:0,丑:2,寅:4,卯:6,辰:8,巳:10,午:12,未:14,申:16,酉:18,戌:20,亥:22};
const 点 = 时表[时[0]] ?? 8;
%>
今天是<%= 世.纪年 %><%= 日名 %>，<%= 世.节气 %>，第<%= 世.天数 %>天。<%= 近.length ? 近.join('；') + '。节日前后，好感够的人会备节礼、托信鸽来问候。' : '' %>
<% if (跑.阶段 === '筹备') { %>后山平台的跑马大会还有<%= 30 - 日 %>天开会（第<%= 跑.本期 %>期，每月三十是正日）。各路人马陆续上山：马帮赶马、武馆练擂、商贩抢摊位，说书人陈七在套圈坪先开了场，喇嘛庙的洛桑支起义诊棚。报名、买马、练马、打听对手都在这几天。<% } %>
<% if (跑.阶段 === '会期') { %>今天是跑马大会正日（第<%= 跑.本期 %>期），桑杰朵杰午后登上高台观礼帐。此刻<%= 时 %>，正在进行或将要开始的赛项：<%= 赛.filter(c => 点 >= c.w[0] - 2 && 点 <= c.w[1]).map(c => c.t + '（' + c.w[0] + '时到' + c.w[1] + '时）').join('、') || '今日赛项都已结束' %>。赛规、卫冕者与盘口见「跑马大会」。<% if (点 >= 22 || 点 < 2) { const e = 夜[Math.floor(Math.random() * 夜.length)]; %>子夜将至，可能出一桩事：<%= e.t %>——<%= e.i %><% } %><% } %>
天数只在正文里真的过了一夜或几日时，用 delta 给 /世界/天数 加上过去的天数；几号、月份和节气由后台自动换算，不要自己改。` });
// 二、跑马大会
const contests = Object.values(fd.FESTIVAL_CONTESTS).map(c => `- ${c.title}｜${c.window[0]}时到${c.window[1]}时｜${c.statLine ? '看' + Object.entries(c.statLine).map(([a, b]) => a + b).join('、') : '看武功'}${c.champion && c.champion.name ? '｜卫冕：' + c.champion.name + '（' + c.champion.score + '分）' : ''}｜彩金${c.purse}两${c.bettors ? '｜盘口：' + c.bettors.map(b => `${b.name}${b.odds}倍`).join('、') : ''}｜${c.desc}`).join('\n');
const fields = Object.entries(fd.PAOMA_LEAGUE_FIELDS).map(([k, arr]) => `${(fd.FESTIVAL_CONTESTS[k] || {}).title || k}：${arr.map(a => a.name + '（' + a.power + '）').join('、')}`).join('\n');
out.push({ group: '26_节庆与同伴', title: '跑马大会', keys: ['跑马大会', '跑马会', '跑马', '赛马', '押注', '盘口', '马厩', '总魁', '金鞍', '拾彩', '斗厨台', '对歌', '斗酒', '摔跤'], body: `<跑马大会>
跑马大会在后山平台的跑马场举行，每月三十是正日，前七天是筹备期，一年十二期，各期按名次累计联赛积分（前几名依次得${pl.LEAGUE_POINTS.join('、')}分），年底积分最高者称总魁，得${pa.ANNUAL_SADDLE}和${pa.ANNUAL_RENOWN}点名望，到鱼定土司府领赏。
八个赛项：
${contests}
各赛项的常客与实力（数越大越强）：
${fields}
判定：按赛项所看的七维加权，再加临场发挥；马上的赛项还要看赛马的速度、耐力、心情与伤病。比武点到为止，不是生死局。斗厨台由${fd.PAOMA_COOK_JUDGES.map(j => j.name).join('、')}评分，各有口味偏好。另有${fd.PAOMA_BONUS_TRAINERS.map(t => t.combatNpc.name).join('、')}的加赛切磋，胜者得${fd.PAOMA_BONUS_TRAINERS.map(t => t.rewardItemName).join('、')}。
马厩：自己最多养${hs.STABLE_CAP}匹马，养在${hs.STABLE_ROOMS.join('或')}。买马约${hs.BUY_BASE_PRICE}两起，来路有${Object.values(hs.HORSE_SOURCES).map(s => s.label + '（' + s.breed + (s.npcName ? '，找' + s.npcName : '') + '）').join('、')}。马的脾性有${hs.HORSE_TEMPERS.join('、')}。喂料：${Object.entries(hs.HORSE_FEEDS).map(([k, v]) => k + Object.entries(v).map(([a, b]) => a + (b > 0 ? '+' : '') + b).join('')).join('，')}。马受惊比赛减分，伤病要养；借马以${hs.LOAN_DAYS}天为限。马上拾彩必须骑自家马厩里的马。
押注：庄家抽一成，赔率不低于${pb.MIN_ODDS}。给别家的马下药被抓到，好感减${-pb.DOPE_CAUGHT_FAVOR}、名声减${-pb.DOPE_CAUGHT_RENOWN}；散布谣言被抓到各减十。开奖按正文里实际的比赛结果算，赢了按赔率拿回本金与彩头，记进流水账。
会期客栈：${Object.entries(ps.PAOMA_INN_ARRIVALS).slice(0, 4).map(([k, v]) => (k === '0' ? '正日' : '前' + k + '天') + '，' + v.guests).join('；')}。
陪逛：${fd.FESTIVAL_COMPANIONS.map(c => c.name + '（' + c.note + '）').join('；')}。好感到${fd.FESTIVAL_COMPANION_FAVOR}才肯同逛。
子夜事件（正日夜里可能出一桩）：${Object.values(fd.MIDNIGHT_EVENTS).map(e => e.title + '，' + e.intro + '可选：' + e.choices.map(c => c.label).join('、')).join('\n')}
镇上的风声：${ps.PAOMA_TOWN_RUMORS.join('；')}
报名、赛马、积分、押注、名次照变量规则记进节庆的跑马大会；阶段与期数由后台按日期切换。
</跑马大会>` });
// 三、同伴细则
out.push({ group: '26_节庆与同伴', title: '同伴细则', keys: ['同伴', '入队', '信任', '随行', '化形', '支线'], body: `同伴的信任与好感是两回事：好感是喜不喜欢你，信任是敢不敢把性命和秘密交给你。随行的同伴每过一天信任自动涨两点（后台结算）；同生共死、守约、替她出头这类事另由正文加信任，欺瞒和背弃会大掉。信任到她支线的门槛（多为六十），并且好感够，她的支线就会在剧情里自然开启，支线两条结局分别解锁她的甲路、乙路随从特质。
游戏里有五个特别的同伴位：${sl.COMPANION_SLOTS.map(s => s.label + (s.humanName && s.humanName !== s.label ? '（化形后是' + s.humanName + '）' : '')).join('、')}。灵兽化形要羁绊够深、剧情里真正发生，${sl.ADULT_HUMAN_FORM}。
入队与离队照变量规则：入队时把人从主要NPC 移到同伴，带上信任与支线进度；离队时移回。` });
// 四、核心同伴支线
for (const q of [...cq.CORE_COMPANION_QUESTS, ...(cq.EXTENDED_COMPANION_QUESTS || [])]) {
  const oc = q.outcomes || {};
  out.push({ group: '26_节庆与同伴', title: `支线·${q.companionName}·${q.title}`, keys: [q.title], body: `<支线·${q.title}>
${q.companionName}的${q.stage > 1 ? '续篇' : '支线'}。开启门槛：${q.requiresFavor ? '好感' + q.requiresFavor + '以上、' : ''}信任${q.requiresTrust || 60}以上${q.requiresAnyItemOrFlag && q.requiresAnyItemOrFlag.length ? '，并且得到过' + q.requiresAnyItemOrFlag.filter(x => /[\u4e00-\u9fff]/.test(x)).join('或') + '这类线索' : ''}。
分${(q.acts || []).length}幕：${(q.acts || []).join('、')}。
结局二选一：${Object.entries(oc).map(([k, o]) => `${k === 'A' ? '甲路' : '乙路'}「${o.label}」，解锁随从特质${PERK[o.perkId] ? '「' + PERK[o.perkId] + '」' : ''}`).join('；')}${q.sharedPerkId && PERK[q.sharedPerkId] ? '；无论哪条，走完都得「' + PERK[q.sharedPerkId] + '」' : ''}。
正文照这几幕推进，每幕在同伴变量的支线里记进度，结局记为甲或乙，再把对应的随从特质写进她的特质。
</支线·${q.title}>` });
}
const gate = cq.CORE_COMPANION_QUESTS.map(q => ({ n: q.companionName, t: q.title, f: q.requiresFavor || 50, r: q.requiresTrust || 60, a: (q.acts || [])[0] || '' }));
out.push({ group: '26_节庆与同伴', title: '支线开启检测', constant: true, body: `<%
const 主 = getvar('stat_data.主要NPC', { defaults: {} }) || {}; const 伴 = getvar('stat_data.同伴', { defaults: {} }) || {};
const 表 = ${J(gate)};
const 可 = 表.filter(x => { const p = 伴[x.n] || 主[x.n]; if (!p) return false; const 进 = (p.支线 || {})[x.t]; return !进 && (p.好感 || 0) >= x.f && (p.信任 || 0) >= x.r; });
%>
<% if (可.length) { const x = 可[0]; %>
<%= x.n %>的支线「<%= x.t %>」已经可以开启：好感与信任都到了。合适的时候让她主动开口或让事情找上门，第一幕是「<%= x.a %>」。开启时在她的支线里记下这一条，进度写第一幕。每轮最多引出一条支线。
<% } %>` });
fs.writeFileSync(path.join(OUT, 'batch_26.json'), JSON.stringify(out)); console.log('batch_26.json', out.length);
