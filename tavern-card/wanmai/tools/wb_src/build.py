import json,glob,os,re
PROJ='/home/claude/wanmai'
man=json.load(open(PROJ+'/worldbook/manifest.json',encoding='utf-8'))
base=[e for e in man['entries'] if e['role']!='ordinary']
keep=[e for e in man['entries'] if str(e.get('file','')).startswith('16_风月/')]  # 本机导入的风月组，重建时原样保留
for d in glob.glob(PROJ+'/worldbook/*'):
    if os.path.isdir(d) and not d.endswith('00_变量系统') and not d.endswith('16_风月'):
        for f in glob.glob(d+'/*.md'): os.remove(f)
        os.rmdir(d)
entries=[]
for f in sorted(glob.glob('/home/claude/wb/batch_*.json')):
    entries+=json.load(open(f,encoding='utf-8'))
seen=set(); out=list(base); nid=4
for e in entries:
    t=e['title']; assert t not in seen, t; seen.add(t)
    g=e['group']; os.makedirs(f'{PROJ}/worldbook/{g}',exist_ok=True)
    safe=re.sub(r'[\\/:*?"<>|]','_',t)
    rel=f'{g}/{nid:03d}-{safe}.md'
    open(f'{PROJ}/worldbook/{rel}','w',encoding='utf-8').write(e['body'].strip()+'\n')
    ent={'id':nid,'comment':t,'keys':e.get('keys',[]),'constant':bool(e.get('constant')),'enabled':True,'insertion_order':100+nid}
    assert ent['constant'] or ent['keys'], t
    out.append({'key':f'entry.{nid}','role':'ordinary','file':rel,'entry':ent}); nid+=1
nid0=max([e['entry']['id'] for e in out])+1
for e in keep:
    if e['entry']['id']<nid0: print('警告：风月组编号与新条目冲突，请在本机重跑风月导入')
man['entries']=out+keep
json.dump(man,open(PROJ+'/worldbook/manifest.json','w',encoding='utf-8'),ensure_ascii=False,indent=2)
from collections import Counter
print('entries',len(out),'constant',sum(1 for x in out if x['entry']['constant'] and x['entry']['enabled']), Counter(e['group'] for e in entries))
