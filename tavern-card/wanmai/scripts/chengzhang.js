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
