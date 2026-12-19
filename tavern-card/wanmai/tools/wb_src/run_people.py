import sys,json,re,collections; sys.path.insert(0,'/home/claude/wb')
import gen_people as g
import importlib.util
spec=importlib.util.spec_from_file_location('ck','/home/claude/wb/cards_key.py'); ck=importlib.util.module_from_spec(spec); spec.loader.exec_module(ck)
EXTRA={c['名']:c for c in ck.C}
res=g.D['res']; core=g.D['core']; adv=g.D['adv']; prof=g.D['profiles'] if isinstance(g.D['profiles'],dict) else {}
def short(n): return n.split('·')[-1]
allnames=list(res)+[n for n in core if n not in res]+[n for n in adv if n not in res and n not in core]
cnt=collections.Counter(short(n) for n in allnames)
out=[]; seen=set()
def keys_for(n):
    ks=[n]; s=short(n)
    if s!=n and cnt[s]==1 and len(s)>=2: ks.append(s)
    if n=='珍珠': ks=['珍珠','小白马']
    return ks
# 化形灵兽：白栖雪 夏明珠 资料并入
pm={}
for k,v in prof.items():
    if isinstance(v,dict): pm[v.get('humanName') or v.get('name') or k]=v
for n in allnames:
    if n in seen: continue
    p=res.get(n) or adv.get(n); c=core.get(n)
    if n in pm: p={**(p or {}), **{k:v for k,v in pm[n].items() if v not in (None,'',[],{})}}
    grp='08_人物' if (n in res or n in core) else '15_江湖客'
    out.append({'group':grp,'title':n,'keys':keys_for(n),'body':g.card(n,p,'',c,EXTRA.get(n))}); seen.add(n)
for n in ['白栖雪','夏明珠','猫儿姑娘']:
    if n not in seen:
        p=res.get(n) or adv.get(n) or ({'gender':'女','personality':pm[n].get('personality'),'lifeHistory':pm[n].get('lifeHistory'),'levelCap':2} if n in pm else {})
        out.append({'group':'08_人物','title':n,'keys':keys_for(n)+([] if n!='白栖雪' else []),'body':g.card(n,p,'',core.get(n),EXTRA.get(n))}); seen.add(n)
for n in g.KEYN:
    if n not in seen:
        old=ck.card(EXTRA[n]); old['group']='08_人物'; out.append(old); seen.add(n)
json.dump(out,open('/home/claude/wb/batch_08.json','w',encoding='utf-8'),ensure_ascii=False,indent=0)
print(len(out), collections.Counter(o['group'] for o in out), 'key covered', [k for k in g.KEYN if k not in seen])
