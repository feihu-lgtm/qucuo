# 用法：python3 build.py [卡工程目录] [batch_*.json 所在目录]；不给参数就用本文件所在的工程
import json,glob,os,re,sys
HERE=os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0,HERE); sys.dont_write_bytecode=True
from slim import slim
PROJ=os.path.abspath(sys.argv[1]) if len(sys.argv)>1 else os.path.dirname(os.path.dirname(HERE))
SRC=os.path.abspath(sys.argv[2]) if len(sys.argv)>2 else HERE
man=json.load(open(PROJ+'/worldbook/manifest.json',encoding='utf-8'))
base=[e for e in man['entries'] if e['role']!='ordinary']
keep=[e for e in man['entries'] if str(e.get('file','')).startswith('16_风月/')]  # 本机导入的风月组，重建时原样保留
entries=[]
for f in sorted(glob.glob(SRC+'/batch_*.json')):
    entries+=json.load(open(f,encoding='utf-8'))
entries=slim(entries)
# 先把条目都算好再动旧文件，中途出错不会把世界书删空
for d in glob.glob(PROJ+'/worldbook/*'):
    if os.path.isdir(d) and not d.endswith('00_变量系统') and not d.endswith('16_风月'):
        for f in glob.glob(d+'/*.md'): os.remove(f)
        os.rmdir(d)
seen=set(); out=list(base); nid=4
for e in entries:
    if e.get('retired'): nid+=1; continue   # 退役条目占着编号，后面的条目编号才不会变
    t=e['title']; assert t not in seen, t; seen.add(t)
    g=e['group']; os.makedirs(f'{PROJ}/worldbook/{g}',exist_ok=True)
    safe=re.sub(r'[\\/:*?"<>|]','_',t)
    rel=f'{g}/{nid:03d}-{safe}.md'
    open(f'{PROJ}/worldbook/{rel}','w',encoding='utf-8').write(e['body'].strip()+'\n')
    ent={'id':nid,'comment':t,'keys':e.get('keys',[]),'constant':bool(e.get('constant')),'enabled':bool(e.get('enabled',True)),'insertion_order':100+nid}
    assert ent['constant'] or ent['keys'] or not ent['enabled'], t
    out.append({'key':f'entry.{nid}','role':'ordinary','file':rel,'entry':ent}); nid+=1
nid0=max([e['entry']['id'] for e in out])+1
for e in keep:
    if e['entry']['id']<nid0: print('警告：风月组编号与新条目冲突，请在本机重跑风月导入')
man['entries']=out+keep
json.dump(man,open(PROJ+'/worldbook/manifest.json','w',encoding='utf-8'),ensure_ascii=False,indent=2)
from collections import Counter
print('entries',len(out),'constant',sum(1 for x in out if x['entry']['constant'] and x['entry']['enabled']), Counter(e['group'] for e in entries if not e.get('retired')))
