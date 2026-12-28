"""常驻瘦身：build.py 在汇总各批条目之后、写盘之前调用，生成程序与 batch_*.json 都保持原样。

做四件事，编号一律不变：
1. 带 const/let 的 EJS 条目套一层块作用域。提示词模板扩展是把整条消息拼好再一起编译的，
   两条条目各写一句 const 世 就会报 already been declared，整条消息的模板全部失效，源码原样发给模型。
2. 大块数据挪进「数据·」条目（停用、无关键词，永远不会自己进提示词），用到时才 getwi 取一份。
3. 二十三条「所在地·」并成一条总控，正文直接取同名「大区·」条目；退役的二十二个编号空着不补。
4. 只在特定场合才用得上的通则转关键词触发。
"""
import json, re

DATA = '数据·'


def cut_const(body, name):
    """取出 `const 名 = <JSON>;` 里的 JSON，返回 (数据, 整句原文)。"""
    head = f'const {name} = '
    i = body.index(head)
    data, end = json.JSONDecoder().raw_decode(body, i + len(head))
    assert body[end] == ';', name
    return data, body[i:end + 1]


def swap(body, old, new):
    assert body.count(old) == 1, (body.count(old), old[:60])
    return body.replace(old, new)


def load(var, title, empty):
    # 取数失败只让这一条不出声，不能抛错，否则同一条消息里的其他模板会一起失效
    return f"let {var} = {empty}; try {{ {var} = JSON.parse(await getwi(/^{title}$/)) || {empty}; }} catch (e) {{}}"


# 转关键词触发。避开「掌柜」「伙计」「火候」「拜师」这类江湖文里随处可见的宽词
GREEN = {
    '欧亚诸国速览': ['番邦', '外国', '海外', '西洋', '南洋', '西域', '日本', '朝鲜', '倭寇', '女真', '莫卧儿', '奥斯曼', '波斯', '佛郎机', '马尼拉', '月港', '耶稣会', '传教士'],
    '编年': ['编年', '前朝', '太祖', '成祖', '洪笼', '永馅', '正酵', '嘉碱', '铁券', '桑杰大侠', '呼延大侠', '老土司', '霞岚', '赤月魔教', '宁夏兵变', '土木堡', '旧地契'],
    '厨艺通则': ['做菜', '下厨', '掌勺', '开灶', '驻灶', '收灶', '借灶', '起锅', '颠锅', '灶台', '灶房', '菜谱', '厨艺', '学厨', '帮厨', '厨阶'],
    '厨中十一艺与拜师灶': ['拜师灶', '十一艺', '厨艺', '学厨', '帮厨', '厨阶', '出师', '老孙饭馆', '大娘家灶房', '青衣楼', '天都行脚楼', '醉仙楼'],
    '产业通则': ['铺面', '铺子', '盘店', '盘下', '入股', '合伙', '开店', '开铺', '产业', '营业', '歇业', '打烊结账', '盐引', '茶引', '盐井', '茶园', '马场', '孝敬', '抽厘'],
    '商路通则': ['商队', '马帮', '驮队', '骡队', '走商', '行商', '跑商', '贩货', '进货', '卖货', '货舱', '茶马道', '商路', '走镖', '马引', '买路钱'],
    '练武场一览': ['练武场', '学武', '学功夫', '习武', '求学', '拜入', '拜师学艺', '师门', '门派', '武学'],
    '武学习得': ['练武场', '学武', '学功夫', '习武', '求学', '拜入', '拜师学艺', '功法', '秘籍', '偷学', '参悟', '练功', '修炼', '突破', '修为点', '心法'],
}

REGION = '''<% {
const 所在 = String(getvar('stat_data.世界.当前位置', { defaults: '' }) || '') + String(getvar('stat_data.世界.当前地点', { defaults: '' }) || '');
const 区 = __区__;
for (const 名 of Object.keys(区).filter(k => 区[k].split(' ').some(x => 所在.includes(x))).slice(0, 2)) { %>玩家眼下就在<%= 名 %>，下面是这里的风土与城市。
<%- await getwi(new RegExp('^大区·' + 名 + '$')) %>
<% } } %>'''


def slim(entries):
    by = {e['title']: e for e in entries}
    extra = []

    def data(title, value):
        extra.append({'group': '29_条件', 'title': DATA + title, 'keys': [], 'constant': False, 'enabled': False,
                      'body': json.dumps(value, ensure_ascii=False, separators=(',', ':'))})
        return DATA + title

    # ---- 所在地 ----
    areas = {}
    for e in entries:
        if not e['title'].startswith('所在地·'):
            continue
        name = e['title'][4:]
        keys, _ = cut_const(e['body'], '键')
        full = by['大区·' + name]
        assert full['body'].strip() in e['body'] and full['keys'] == keys, name   # 正文与关键词都和大区条目一字不差，才敢合并
        areas[name] = ' '.join(keys)
        e['retired'] = True
    first = next(e for e in entries if e['title'].startswith('所在地·'))
    first.update(title='所在地·各大区', body=REGION.replace('__区__', json.dumps(areas, ensure_ascii=False, separators=(',', ':'))))
    first.pop('retired')

    # ---- 三大块数据 ----
    e = by['路上事件']
    pool, stmt = cut_const(e['body'], '库')
    b = swap(e['body'], stmt + '\n', '')
    b = swap(b, '{ const 地 = ', '{ ' + load('库', data('路上事件', pool), '[]') + ' const 地 = ')
    e['body'] = swap(b, '抽 = [源[Math.floor(Math.random() * 源.length)]];', 'if (源.length) 抽 = [源[Math.floor(Math.random() * 源.length)]];')

    e = by['此刻在场的人']
    table, stmt = cut_const(e['body'], '表')
    e['body'] = swap(e['body'], stmt, load('表', data('常驻作息', table), '{}'))

    e = by['暗流']
    clocks, stmt = cut_const(e['body'], '设')
    e['body'] = swap(e['body'], stmt, load('设', data('暗流设定', clocks), '{}'))

    # ---- 转关键词 ----
    for t, keys in GREEN.items():
        by[t].update(constant=False, keys=keys)
    by['铺子营业']['keys'] = [k for k in by['铺子营业']['keys'] if k not in ('掌柜', '伙计')]   # 川西人人叫掌柜，几乎每轮都会误触

    # ---- 与变量结构对不上的旧说法 ----
    e = by['武学体系']
    e['body'] = swap(e['body'], '阶段分入门、小成、大成、圆满、登峰造极', '阶段分依样比划、招熟势顺、劲透梢节、意到力随、随手成招、无招可寻')
    e = by['交手']   # 变量里没有「战况」这一栏，照写会被校验退回
    e['body'] = swap(e['body'], '交手开始时把战况记为交手中，结束后复原，并在正文末尾输出交手结算。', '交手结束时在正文末尾输出交手结算。')
    e = by['当地对手']
    e['body'] = swap(e['body'], " const 战 = getvar('stat_data.主角.武学.战况', { defaults: null });", '')
    e = by['出口与路程']
    e['body'] = swap(e['body'], '<% if (据) { %>', '<% if (据 && 图[据]) { %>')
    e = by['节令与会期']   # 日期为空的节日会被算成正月初一；跑马会前夕另有筹备一段在写
    b = swap(e['body'], '{"n":"藏历新年","l":"藏历正月初一","d":null,"f":40}', '{"n":"藏历新年","l":"藏历正月初一","d":0,"f":40}')
    e['body'] = swap(b, '{"n":"跑马会前夕","l":"跑马大会前一日","d":null,"f":40},', '')

    # ---- 和「变量更新规则」逐字重复的话，只在规则里留一份 ----
    e['body'] = swap(e['body'], '\n天数只在正文里真的过了一夜或几日时，用 delta 给 /世界/天数 加上过去的天数；几号、月份和节气由后台自动换算，不要自己改。', '')
    e = by['暗流']
    i = e['body'].index('玩家的行动直接碰到哪一只钟时')
    e['body'] = e['body'][:i] + '玩家直接碰到哪一只钟，按变量更新规则里的暗流一节拨格。'

    # ---- 结算格式：没有铺子、没有商队时，不必每轮带着那两张表 ----
    e = by['结算格式']
    b = swap(e['body'], '下面四种结算，', '下面几种结算，')
    b = swap(b, '\n铺子结一个营业日：', "\n<% if (Object.keys(getvar('stat_data.产业.铺面', { defaults: {} }) || {}).length) { %>铺子结一个营业日：")
    b = swap(b, '</营业结算>\n', '</营业结算>\n<% } %>')
    b = swap(b, '\n商队到站或成交：', "\n<% if (Object.keys(getvar('stat_data.商队.队伍', { defaults: {} }) || {}).length) { %>商队到站或成交：")
    e['body'] = b.rstrip() + '\n<% } %>'

    # ---- 块作用域 ----
    for e in entries + extra:
        if not e.get('retired') and e is not first and re.search(r'^\s*(const|let|var)\s', e['body'], re.M) and '<%' in e['body']:
            b = e['body'].strip()
            assert b.startswith('<%\n'), e['title']
            e['body'] = '<% {\n' + b[3:] + '\n<% } %>'
    return entries + extra
