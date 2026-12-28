// 开场引导离线测试：显示成卡片，且进提示词的只剩叙事正文。用法：node guide.mjs    依赖 playwright showdown dompurify
import {chromium} from 'playwright';import fs from 'fs';import showdown from 'showdown';import assert from 'assert';import path from 'path';import {fileURLToPath} from 'url';
const R=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..')+'/';const J=f=>JSON.parse(fs.readFileSync(R+f));const re=s=>{const m=s.findRegex.match(/^\/([\s\S]*)\/([a-z]*)$/);return new RegExp(m[1],m[2])};const rep=(s,t)=>t.replace(re(s),(...a)=>s.replaceString.replaceAll(/\$(\d+)|\$<([^>]+)>/g,(_,n)=>a[+n]||''));
const G=J('regex/guide.json'),H=J('regex/guide-hide.json'),V=J('kits/mvu-regex/hide-history.json'),D=J('kits/mvu-hide/hide-display.json');
const conv=new showdown.Converter({emoji:true,literalMidWordUnderscores:true,parseImgDimensions:true,tables:true,underline:true,simpleLineBreaks:true,strikethrough:true,disableForced4SpacesIndentedSublists:true});
const b=await chromium.launch({executablePath:process.env.CHROME||undefined});
for(const f of fs.readdirSync(R+'greetings')){const raw=fs.readFileSync(R+'greetings/'+f,'utf8');
 const sent=rep(V,rep(H,raw)).trim();assert(!/开场引导|本线\||试试\|/.test(sent)&&/[。」]$/.test(sent),f+' 引导漏进了提示词');assert(re(G).test(raw),f+' 引导没匹配上');
 for(const w of [1440,390]){const p=await b.newPage({viewport:{width:w,height:900},deviceScaleFactor:2});await p.setContent(`<body style="margin:0;background:#171717;color:#dcdcd2;font:15px/1.7 'Noto Serif CJK SC';padding:14px"><div id=m style="max-width:760px"></div>`);await p.addScriptTag({path:fileURLToPath(new URL('./purify.min.js',import.meta.resolve('dompurify')))});
  let t=rep(D,rep(G,raw)).replace(/<([^>]+)>/g,(_,c)=>'<'+c.replace(/"/g,'\ufffe')+'>').replace(/(".*?")|(「.*?」)/g,m=>`<q>${m}</q>`).replace(/\ufffe/g,'"');
  await p.evaluate(h=>{document.querySelector('#m').innerHTML=DOMPurify.sanitize(h,{ADD_TAGS:['custom-style']})},conv.makeHtml(t));
  const o=await p.evaluate(()=>({d:document.querySelectorAll('#m details').length,over:document.documentElement.scrollWidth>innerWidth,left:/试试\||本线\|/.test(document.body.innerText),h:[...document.querySelectorAll('summary')].map(e=>e.offsetHeight),pre:document.querySelectorAll('#m pre').length}));
  assert(o.d===3&&!o.over&&!o.left&&!o.pre&&o.h.every(x=>x>=40),f+JSON.stringify(o));await p.close()}
 console.log('✓',f,'显示成卡片，不进提示词')}
await b.close();
