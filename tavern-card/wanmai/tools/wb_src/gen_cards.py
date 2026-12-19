import json
def res(lv,q,g):
    hp=60+(lv-1)*(8+q['体魄']//2); mp=10+(lv-1)*(3+g.get('内功',10)//20); sp=20+(lv-1)*(4+q['根骨']//3); return hp,mp,sp
TIER=['檐下灰雀','林间鸣鸠','溪上白鹭','草原苍鹰','雪峰金雕','九天鹏举']
def tier(lv): return TIER[min(5,(lv-1)//5)]
SEVEN=['根骨','悟性','体魄','魅力','智谋','身法','气运']
def card(c):
    q=dict(zip(SEVEN,c['七维'])); hp,mp,sp=res(c['等级'],q,c['十七功'])
    g='　'.join(f'{k}{v}' for k,v in c['十七功'].items())
    gf='\n'.join(f'    - {n}（{s}）' for n,s in c['功法'])
    mv='\n'.join(f'    - {n}｜{r}｜内力{m}｜{e}' for n,r,m,e in c['招式'])
    eq='\n'.join(f'    {k}: {v}' for k,v in c['装备'])
    fn='\n'.join(f'    - {x}' for x in c['功能'])
    voice='\n'.join(f'    - 「{x}」' for x in c['语气'])
    extra=('\n  '+c['另记']) if c.get('另记') else ''
    name=c['名']
    body=f"""<% if (!getvar('stat_data.同伴.{name}', {{ defaults: null }})) {{ %>
<{name}>
  基本信息:
    姓名: {name}
    性别: {c['性别']}
    年龄: {c['年龄']}
    身份: {c['身份']}
    所属势力: {c['势力']}
    境界: {tier(c['等级'])}　第{c['等级']}级
    常在: {c['常在']}
  武学数据:
    气血: {hp}/{hp}　内力: {mp}/{mp}　体力: {sp}/{sp}
    七维: {'　'.join(f'{k}{v}' for k,v in q.items())}
    十七功: {g}
    功法:
{gf}
    临阵招式:
{mv}
    装备:
{eq}
  性格调色盘:
    底色: {c['底色']}
    主色调: {c['主色调']}
  背景: {c['背景']}
  外貌: {c['外貌']}
  语气:
{voice}
  初见态度: {c['态度']}
  功能:
{fn}{extra}
  入队: 剧情里明确入队时，按本卡在同伴下建档，境界、资源、七维、十七功、功法、招式、装备照填，好感沿用主要NPC 里的值。
</{name}>
<% }} else {{ %>
{name}已入队，此人的现状以同伴变量为准；性格与语气照旧：{c['主色调']}
<% }} %>"""
    return {"group":"08_人物","title":name,"keys":c['keys'],"body":body}
