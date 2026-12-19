import json,re,collections,sys
D=json.load(open('/tmp/people_flat.json',encoding='utf-8')); A=json.load(open('/tmp/arch.json',encoding='utf-8'))
perkS=open('/home/claude/qucuo/src/domain/data/character/perks.js',encoding='utf-8').read()
PERK={m[0]:(m[1],m[2]) for m in re.findall(r'id: "(cp_[a-z_]+)"[^}]*?name: "([^"]+)"[^}]*?effects: \{([^}]*)\}',perkS)}
TIER=['檐下灰雀','林间鸣鸠','溪上白鹭','草原苍鹰','雪峰金雕','九天鹏举']
def lv_of(cap): return max(1,min(30,cap*5+3))
def res(lv,t):  # 用默认七维 5+档位 估算，与成长脚本同一公式
    q=5+t; hp=60+(lv-1)*(8+q//2); mp=10+(lv-1)*(3+(10+12*t)//20); sp=20+(lv-1)*(4+q//3); return hp,mp,sp
def pct(x): return f'{round(x*10,1):g}'.rstrip('0').rstrip('.') if False else f'{x:.2f}'.rstrip('0').rstrip('.')
def eff(arch,cap):
    if not arch or arch not in A: return None,''
    t=A[arch]['tiers'][max(0,min(5,cap))]; c=t.get('energyCost',0)*3; p=[]
    m=t.get('baseDamageMultiplier')
    if arch=='防守反击':
        if t.get('onCounterSuccessDamageRatio'): p.append(f"挡住来招后借力还手，还以对方来力的{int(t['onCounterSuccessDamageRatio']*10)}成" if t['onCounterSuccessDamageRatio']<1 else '挡住来招后原力奉还')
        if t.get('onCounterSuccessEnergyGain'): p.append(f"挡住还能回{t['onCounterSuccessEnergyGain']*3}点内力")
        if t.get('onCounterFailEnergyPenalty'): p.append(f"挡空了要折{t['onCounterFailEnergyPenalty']*3}点内力")
        if t.get('counterStacksGrowth'): p.append('越挡越稳，反打一次比一次狠')
        if t.get('onCounterSuccessPreemptive'): p.append('挡住后抢到下一招先手')
        if t.get('onCounterFailDefenseNullified'): p.append('挡空则门户大开')
    elif arch in('硬攻','趁虚'):
        if m: p.append(f'力道是寻常一招的{pct(m)}倍')
        if t.get('lowEnemyEnergyBonus'): b=t['lowEnemyEnergyBonus']; p.append(f"对手内力见底（不足{b['threshold']*3}点）时伤势再翻{b['multiplier']}倍")
        if t.get('doubleVsStatus'): p.append('对手正在使擒拿、点穴一类的招时，伤他加倍')
        if t.get('ignoreDefense'): p.append('无视护体')
        if t.get('afterCounterBonus'): p.append(f"格挡得手后紧跟这一招，再重{int(t['afterCounterBonus']*10)}成")
        if t.get('afterStatusBonus'): p.append(f"对手刚中招时追击，再重{int(t['afterStatusBonus']*10)}成")
        if t.get('detonateMark'): p.append('能引爆对手体内积下的内伤')
        if t.get('forceFirst'): p.append('必定先手')
        if t.get('nullifyStatusOnHit'): p.append('打中即破掉对手正在运的招')
    elif arch=='致乱':
        p.append(f"{int(t.get('confuseChance',0)*10)}成把握乱其心神")
        if t.get('energyDiffDamage'): p.append('按双方内力之差伤人')
        if t.get('freezeEnergyRecovery'): p.append('令其一时回不了气')
        if t.get('applyMark'): p.append(f"每中一次积{t['applyMark']['stacks']}道内伤")
        if t.get('doubleReflectDamage'): p.append('受的反震加倍')
    elif arch=='封穴':
        e=t.get('enemyCostPenalty',{}); p.append(f"封住穴道，对手{e.get('turns',0)}个回合里每招多耗{e.get('value',0)*3}点内力")
        if t.get('freezeEnergyRecovery'): p.append('其间回不了气')
        if t.get('applyStatus'): p.append(f"{int(t['applyStatus']['chance']*10)}成点中{t['applyStatus']['name']}")
        if t.get('applyMark'): p.append('穴道淤积成内伤')
    elif arch=='蓄势':
        p.append(f"凝神蓄力，下一招重{int(t.get('nextAttackBonus',0)*10)}成")
        if t.get('dispelSelf'): p.append('顺势逼出自身毒伤与被封的穴道')
    elif arch=='施毒':
        s=t.get('applyStatus',{}); p.append(f"{int(s.get('chance',0)*10)}成让对手中{s.get('name','毒')}")
        if t.get('applyMark'): p.append('毒入经脉积成内伤')
    elif arch=='回气':
        p.append(f"回{t.get('energyRestore',0)*3}点内力")
    elif arch=='疗伤':
        p.append(f"回{int(t.get('hpRestore',0)*100)}%气血") if t.get('hpRestore') else None
        if t.get('energyRestore'): p.append(f"回{t['energyRestore']*3}点内力")
    return c,'，'.join(x for x in p if x)
DEF={'攻击':'硬攻','防御':'防守反击','状态':'致乱','回气':'回气','疗伤':'疗伤'}
def slot_of(name,desc,i):
    s=name+desc
    if re.search(r'喘息|调息|纳息|养息|歇|回复|回气|吐纳|运气|打坐',s): return '回气'
    if re.search(r'疗|敷药|包扎|止血|医',s): return '疗伤'
    if re.search(r'护身|格挡|挡下|挡住|招架|卸|守|避开|闪身|躲',s): return '防御'
    if re.search(r'点穴|封穴|封住|迷|惑|乱|摄|逼问|缠住|锁|定住|心慌|致盲|吓',s): return '状态'
    return '攻击'
def moves_for(name,p,cap,core=None):
    out=[]; cm=(core or {}).get('moves'); alias={'白栖雪':'雪豹','夏明珠':'珍珠'}
    sig=D['sig'].get(name) or (cm if isinstance(cm,dict) else None) or D['sig'].get(alias.get(name,''))
    if isinstance(sig,dict):
        for slot in ['攻击','防御','状态','回气','疗伤']:
            m=sig.get(slot)
            if not isinstance(m,dict): continue
            arch=m.get('archetype') or ('疗伤' if slot=='疗伤' else DEF.get(slot)); c,e=eff(arch,cap)
            ro='疗伤' if arch=='疗伤' else slot
            out.append((m.get('name',''),ro,c or 0,(m.get('desc','').rstrip('。')+('。'+e if e else '')).replace('。。','。')))
    else:
        for i,m in enumerate(((p or {}).get('kungfu') or {}).get('moves',[]) or []):
            slot=m.get('slot') or slot_of(m.get('name',''),m.get('desc',''),i); c,e=eff(DEF[slot],cap)
            out.append((m.get('name',''),slot,c or 0,(m.get('desc','').rstrip('。')+('。'+e if e else ''))))
    return out
NSFW=re.compile(r'乳头|乳尖|乳房|乳肉|屁穴|屁眼|后庭|玉塞|小穴|穴口|肠壁|欢爱|欢好|床笫|浪吟|颤吟|呻吟|交合|顶入|深顶|撅臀|私处|秘径|G点|高潮|采阴补阳|酥胸|玉兔|下体|阳具|肉棒|私密处|填满|顶透|快感|肉体欢愉|阴蒂|阴唇|阴道|阴户|阴茎|情动时|动情时')
def clean(s):
    s=re.sub(r'[\u3000\s]+',' ',str(s or '')).strip()
    s=re.sub(r'(?<=[\u4e00-\u9fff，。、；：「」“”（）])\s+(?=[\u4e00-\u9fff，。、；：「」“”（）])','',s)
    s=re.sub(r'[^。：；\n]{0,24}（[^）]*总纲[^）]*）：','',s)
    parts=re.split(r'(?<=[。！？])',s)
    parts=[x for x in parts if not re.search(r'设计原则|设定必须|刻意保留|刻意模糊|脸谱化|对照组|总纲|设计定位|玩家|仪表盘|共情|(应该.*(呈现|写成|始终))',x)]
    s=''.join(parts).strip()
    cl=re.split(r'(?<=[，；。！？、])|(?=以及)',s)
    cl=[c for c in cl if not NSFW.search(c)]
    s=''.join(cl).strip().rstrip('，；')
    return s

EK={'shopPriceMul':'买东西的价钱','rareRefreshRateBonus':'铺子里冒出稀罕货的几率','giftFavorBonus':'送礼换来的好感','branchTrafficMul':'分号客流','proxyLevelCapBonus':'代打的同伴境界上限','detectBanquetPoison':'识破宴席下毒','revealDinerWish':'看穿食客心愿','reserveFollowerWaigongMul':'后备同伴的外功','preMealDurationBonus':'战前餐的余劲','dualCookChannel':'另开一口灶同时出菜','sweetWineQualityBonus':'甜酒米酒的品质','branchConversionMul':'分号成交','favorGiftReturnMul':'对方回礼的厚薄','cookScoreFloorBonus':'菜品的最低评价','preMealHpRestoreBonus':'战前餐回的气血','resist_气乱':'抵御气乱','resist_淬毒':'抵御淬毒','factionRepGainMul':'势力声誉的增长','bountyRewardMul':'悬赏报酬','outlawAmbushWeightMul':'遭暗流伏击的几率','chivalryRepGainMul':'侠名的增长','hardAttackMul':'硬碰硬招式的力道','travelTimeMul':'赶路耗时','horseRaceStaminaMul':'跑马时的体力消耗','gatherRareRateBonus':'采山猎兽得珍品的几率','wildAmbushWarn':'预感野外埋伏','chargedNextAttackBonus':'蓄势后下一招的力道','snowGatherDouble':'雪线采集翻倍','beastPeacefulCalm':'野兽见了不扑人','rumorIntelSuccessBonus':'打听消息的成算','charmCheckBonus':'魅力相关的成算','exploitVsConfusedMul':'打心神已乱的对手','resist_麻穴':'抵御麻穴','healRestoreMul':'疗伤回复','poisonDishPenaltyMul':'误食毒菜的害处','poisonDamageMul':'毒伤','escortRewardMul':'护镖报酬','eventDisruptWeightMul':'突发搅局的几率','branchRiskResolveBonus':'分号化解风险的成算','counterAttackMul':'格挡反击的力道','ingredientFreshDaysBonus':'食材保鲜的日子','copyrightDefaultZero':'菜谱不付抽成','branchDailyProfitMul':'分号日利','healRestoreMul2':'疗伤','stealAndLockSuccessBonus':'偷窃开锁的成算','stealExposePenaltyMul':'失手暴露的后果','stealRareDropWeightBonus':'偷到稀罕物的几率','dualMarketAccess':'两处黑市都进得去'}
def perk_text(raw):
    out=[]
    for k,v in re.findall(r'(\w+):\s*(-?[\d.]+)',raw):
        name=EK.get(k,k); v=float(v)
        if k in('detectBanquetPoison','revealDinerWish','dualCookChannel','wildAmbushWarn','snowGatherDouble','beastPeacefulCalm','copyrightDefaultZero','dualMarketAccess'): out.append(name)
        elif abs(v)<1: out.append(f"{name}{'提高' if v>0 else '降低'}{int(abs(v)*100)}%")
        else: out.append(f"{name}{'加' if v>0 else '减'}{int(abs(v))}")
    return '，'.join(out)
KEYN={'苏唐','元朵朵','苏酥','猫儿姑娘','白栖雪','余味','呼延雪','梅朵','燕绾烟','龙汐月','夏明珠','何雨谢','才旦','兰姐','罗琦'}
def card(name,p,src,core=None,extra=None):
    p=p or {}; cap=int(p.get('levelCap',(core or {}).get('levelCap',2)) or 0); t=max(0,min(5,cap)); lv=lv_of(t); hp,mp,sp=res(lv,t)
    mv=moves_for(name,p,t,core)
    title=clean(p.get('title') or (core or {}).get('title') or p.get('brief','')[:30]) or {'夏明珠':'灵马化形的姑娘','白栖雪':'雪线灵兽化形的女子'}.get(name,'')
    place=clean(p.get('_place') or p.get('homeDistrict') or (core or {}).get('homeDistrict','')) or {'夏明珠':'鱼定村·村口（兽形）','白栖雪':'鱼定村·村口青石（兽形）'}.get(name,'')
    room=clean(p.get('innerRoom',''))
    lines=[f'<{name}>','  基本信息:',f'    姓名: {name}',f"    性别: {p.get('gender') or (core or {}).get('gender','未明')}",f'    身份: {title}',f"    所属势力: {clean(p.get('faction') or (core or {}).get('faction') or '无')}",f'    境界: {TIER[t]}　第{lv}级',f"    常在: {place}{('·'+room) if room else ''}"]
    if p.get('archetypeLabel'): lines.append(f"    性情: {p['archetypeLabel']}")
    lines+=['  武学数据:',f'    气血: {hp}/{hp}　内力: {mp}/{mp}　体力: {sp}/{sp}']
    sd=(core or {}).get('sevenDims') or p.get('sevenDims')
    if isinstance(sd,dict) and sd: lines.append('    七维: '+'　'.join(f'{k}{v}' for k,v in sd.items()))
    sch=((p.get('kungfu') or {}).get('school'))
    if sch: lines.append(f'    门路: {sch}')
    if mv:
        lines.append('    临阵招式:')
        lines+= [f'    - {n}｜{r}｜内力{c}｜{e}' for n,r,c,e in mv]
    CAT={'weapon':'兵刃','armor':'护体','accessory':'饰品','misc':'杂物','medicine':'药品','food':'食品','cookware':'锅具','book':'秘籍'}
    def fmt(x): return (f"{clean(x.get('name'))}（{x.get('quality','白')}·{CAT.get(x.get('category'),'杂物')}）" if clean(x.get('name')) else '') if isinstance(x,dict) else clean(x)
    if p.get('carry'): lines.append('  随身: '+('、'.join(y for y in (fmt(x) for x in p['carry']) if y) if isinstance(p['carry'],list) else clean(p['carry'])))
    st=p.get('stealables') or {}
    eqs=[f"{clean(x.get('name'))}（{x.get('quality','白')}）" for x in (st.get('equipment') or []) if isinstance(x,dict) and not NSFW.search(str(x.get('name',''))) and clean(x.get('name'))]
    carried={clean(x.get('name')) for x in (p.get('carry') or []) if isinstance(x,dict)}
    eqs=[e for e in eqs if e.split('（')[0] not in carried]
    if eqs: lines.append('  身上的好东西: '+'、'.join(eqs))
    bp=p.get('bodyProfile') or {}
    BPK=[('height','身量'),('build','身段'),('face','面容'),('skin','肤色'),('hair','头发'),('clothing','衣着'),('scars','伤疤'),('scent','气味'),('voice','嗓音'),('habit','小动作')]
    looks=[clean(bp[k]) for k,lab in BPK if bp.get(k)]
    looks=[x for x in looks if x]
    if looks: lines.append('  外貌: '+'；'.join(looks))
    elif extra and extra.get('外貌'): lines.append(f"  外貌: {extra['外貌']}")
    elif p.get('brief'): lines.append(f"  外貌: {clean(p['brief'])}")
    if p.get('beastBrief'): lines.append(f"  兽形: {clean(p['beastBrief'])}")
    if p.get('firstJoinCue'): lines.append(f"  {'化形契机' if p.get('beastBrief') else '入队契机'}: {clean(p['firstJoinCue'])}")
    if p.get('personality'): lines.append(f"  性格: {clean(p['personality'])}")
    bio=clean(p.get('fullBio') or p.get('lifeHistory') or (core or {}).get('lifeHistory',''))
    if bio: lines.append(f'  来历: {bio}')
    for k,lab in [('likes','喜好'),('hobby','闲时'),('tradeStyle','买卖')]:
        if p.get(k): lines.append(f'  {lab}: {clean(p[k])}')
    vp=p.get('voicePrompt') or {}
    if vp:
        lines.append('  说话:')
        for k,lab in [('cadence','腔调'),('stranger','对生人'),('familiar','熟络以后'),('intimate','亲近以后')]:
            if vp.get(k): lines.append(f'    {lab}: {clean(vp[k])}')
    if extra and extra.get('语气'): lines.append('  语气: '+'　'.join(f'「{x}」' for x in extra['语气']))
    it=p.get('intimacy') or (core or {}).get('intimacy') or {}
    if isinstance(it,dict):
        if it.get('forbidden'): lines.append('  亲近: 不可发展亲密关系')
        elif it.get('threshold') is not None: lines.append(f"  亲近: 好感到{it['threshold']}以上才肯亲近")
    tr=(core or {}).get('trust')
    if isinstance(tr,dict) and tr.get('initial') is not None: lines.append(f"  信任: 初见{tr['initial']}，到{tr.get('questThreshold','')}才肯托付支线" if tr.get('questThreshold') else f"  信任: 初见{tr['initial']}")
    elif isinstance(tr,(int,float)): lines.append(f"  信任: 初见{tr}")
    if p.get('preferLabel'): lines.append(f"  偏爱的礼物: {p['preferLabel']}")
    sund=[clean(x.get('name'))+('，'+clean(x.get('desc')) if x.get('desc') else '') for x in (st.get('sundries') or []) if isinstance(x,dict) and not NSFW.search(str(x.get('name',''))) and clean(x.get('name'))]
    if sund: lines.append('  可偷可换的零碎: '+'；'.join(sund))
    fo=p.get('follower') or (core or {}).get('follower')
    if isinstance(fo,dict) and fo.get('name'): lines.append(f"  跟随者: {fo.get('name')}（{fo.get('type','')}{('，'+fo['title']) if fo.get('title') else ''}）{('，'+clean(fo['desc'])) if fo.get('desc') else ''}")
    sh=p.get('shop')
    if isinstance(sh,dict) and sh.get('name'): lines.append(f"  铺子: {sh['name']}，卖{'、'.join((g if isinstance(g,str) else str(g.get('name',''))) for g in sh.get('goods',[])[:12])}")
    flags=[]
    if p.get('beast'): flags.append('是野兽，打倒或驯服，不能交谈')
    if p.get('cannotSpeak'): flags.append('不会说话，叫声与动作一律写成叙述')
    if p.get('affectionable') and p.get('beast'): flags.append('可以和它培养亲近')
    if p.get('unlearnable'): flags.append('它的招式学不来')
    if p.get('respawn'): flags.append('被打倒后过些日子会再出现')
    if p.get('guaranteedLoot'): flags.append('打倒后必得'+'、'.join(fmt(x) for x in p['guaranteedLoot']))
    if p.get('goneFlags'): flags.append('某些剧情走完后会离开此地')
    if (p.get('culinary') or {}).get('weirdoDarkLover'): flags.append('口味古怪，偏爱黑暗料理')
    if flags: lines.append('  另记: '+'；'.join(flags))
    if core and core.get('perkIds'):
        lines.append('  随从特质:')
        for tag,lab in [('base','入队即有'),('branchA','完成她的支线甲路'),('branchB','完成她的支线乙路')]:
            pid=core['perkIds'].get(tag)
            if pid in PERK: lines.append(f'    - {PERK[pid][0]}（{lab}）: {perk_text(PERK[pid][1])}')
    if extra and extra.get('功能'): lines.append('  功能: '+'；'.join(extra['功能']))
    can = bool(core) or bool(p.get('companionCandidate')) or name in KEYN
    if can: lines.append('  入队: 剧情里明确入队时，按本卡在同伴下建档，境界、资源、招式照填，'+('七维照卡上写的' if isinstance(sd,dict) and sd else '七维取五加境界档位')+'，好感沿用主要NPC 里的值。')
    lines.append(f'</{name}>')
    body="<% if (!getvar('stat_data.同伴."+name+"', { defaults: null })) { %>\n"+'\n'.join(lines)+"\n<% } else { %>\n"+name+"已入队，现状以同伴变量为准，性格与来历照旧。\n<% } %>" if can else '\n'.join(lines)
    return body
