#!/usr/bin/env python3
"""ui2/*.html 是前端源文件，酒馆里跑的是 regex/*.json 里的 replaceString。改完源文件跑一遍本脚本写回；加 --check 只核对。"""
import json, os, re, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PAIRS = [('ui2/status.html', 'regex/zhipi.json', True), ('ui2/panel.html', 'regex/panels.json', True), ('ui2/guide.html', 'regex/guide.json', False)]


def wrap(html, frontend):
    # 前端页面交给酒馆助手渲染，要放进 html 代码块；开场引导是直接进正文的 HTML，压成一行，免得被 Markdown 拆开
    if frontend:
        assert '```' not in html, '页面里不能出现三个反引号，会提前结束代码块'
        return '```html\n' + html.strip() + '\n\n```'
    return '\n' + re.sub(r'\n\s*', '', re.sub(r'<!--.*?-->', '', html, flags=re.S).strip()) + '\n'


bad = 0
for src, dst, frontend in PAIRS:
    want = wrap(open(os.path.join(ROOT, src), encoding='utf-8').read(), frontend)
    path = os.path.join(ROOT, dst)
    data = json.load(open(path, encoding='utf-8'))
    same = data['replaceString'].encode() == want.encode()
    if not same and '--check' not in sys.argv:
        data['replaceString'] = want
        open(path, 'w', encoding='utf-8').write(json.dumps(data, ensure_ascii=False, indent=1))
    bad += not same
    print(('一致' if same else '不一致' if '--check' in sys.argv else '已写回'), src, '->', dst, len(want.encode()), '字节')
sys.exit(1 if bad and '--check' in sys.argv else 0)
