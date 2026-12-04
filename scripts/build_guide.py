# -*- coding: utf-8 -*-
"""生成《DSH 插件开发 · 协作指导书》Word 文档。"""
import os
import sys
from docx import Document
from docx.shared import Pt, Cm, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH, WD_TAB_ALIGNMENT, WD_TAB_LEADER
from docx.enum.table import WD_TABLE_ALIGNMENT
from docx.oxml.ns import qn
from docx.oxml import OxmlElement

FONT = '微软雅黑'
INK = '1F2937'
MUTED = '5B6472'
ACCENT = '1B4D8F'
BOX_FILL = 'F4F6FA'
BOX_LINE = 'D8DEE8'
HEAD_FILL = 'E8EEF7'

# 目录页码：首次生成后用占位符，渲染确认页码后替换
PAGES = {
    '一、这份手册怎么用': '3',
    '二、项目地图：我们在造什么': '4',
    '三、每次开工前的三个动作': '5',
    '四、提示词模板（可直接复制）': '6',
    '五、反馈的万能四要素': '9',
    '六、常见问题速查': '10',
    '七、不要做的八件事': '11',
    '八、时间与费用怎么管': '12',
    '九、一页速查卡': '13',
    '十、术语小词典': '14',
}


def set_run(run, size=10.5, bold=False, color=INK, font=FONT, italic=False):
    run.font.size = Pt(size)
    run.font.bold = bold
    run.font.italic = italic
    run.font.color.rgb = RGBColor.from_string(color)
    run.font.name = font
    rPr = run._element.get_or_add_rPr()
    rFonts = rPr.find(qn('w:rFonts'))
    if rFonts is None:
        rFonts = OxmlElement('w:rFonts')
        rPr.append(rFonts)
    for attr in ('w:eastAsia', 'w:ascii', 'w:hAnsi'):
        rFonts.set(qn(attr), font)


def shade(el, fill):
    tcPr = el.get_or_add_tcPr() if hasattr(el, 'get_or_add_tcPr') else el
    shd = OxmlElement('w:shd')
    shd.set(qn('w:val'), 'clear')
    shd.set(qn('w:fill'), fill)
    tcPr.append(shd)


def para_border(p, color=BOX_LINE, size=6, sides=('bottom',)):
    pPr = p._p.get_or_add_pPr()
    pBdr = OxmlElement('w:pBdr')
    for side in sides:
        el = OxmlElement('w:' + side)
        el.set(qn('w:val'), 'single')
        el.set(qn('w:sz'), str(size))
        el.set(qn('w:space'), '4')
        el.set(qn('w:color'), color)
        pBdr.append(el)
    pPr.append(pBdr)


def table_borders(table, color=BOX_LINE, size=4):
    tbl = table._tbl
    tblPr = tbl.tblPr
    borders = OxmlElement('w:tblBorders')
    for side in ('top', 'left', 'bottom', 'right', 'insideH', 'insideV'):
        el = OxmlElement('w:' + side)
        el.set(qn('w:val'), 'single')
        el.set(qn('w:sz'), str(size))
        el.set(qn('w:space'), '0')
        el.set(qn('w:color'), color)
        borders.append(el)
    tblPr.append(borders)


def cell_text(cell, text, size=9.5, bold=False, color=INK):
    cell.text = ''
    p = cell.paragraphs[0]
    p.paragraph_format.space_after = Pt(2)
    p.paragraph_format.space_before = Pt(2)
    p.paragraph_format.line_spacing = 1.25
    set_run(p.add_run(text), size=size, bold=bold, color=color)


def add_table(doc, headers, rows, widths, header_fill=HEAD_FILL, first_col_bold=True):
    table = doc.add_table(rows=1, cols=len(headers))
    table.alignment = WD_TABLE_ALIGNMENT.CENTER
    table.autofit = False
    table_borders(table)
    for i, w in enumerate(widths):
        table.columns[i].width = Cm(w)
    hdr = table.rows[0]
    for i, h in enumerate(headers):
        cell_text(hdr.cells[i], h, size=9.5, bold=True, color=ACCENT)
        shade(hdr.cells[i]._tc, header_fill)
    for row in rows:
        r = table.add_row()
        for i, v in enumerate(row):
            cell_text(r.cells[i], v, size=9.5, bold=(first_col_bold and i == 0))
        for i, w in enumerate(widths):
            r.cells[i].width = Cm(w)
    doc.add_paragraph().paragraph_format.space_after = Pt(2)
    return table


def h1(doc, text, page_break=True):
    if page_break:
        doc.add_page_break()
    p = doc.add_paragraph()
    p.paragraph_format.space_before = Pt(2)
    p.paragraph_format.space_after = Pt(10)
    p.paragraph_format.keep_with_next = True
    set_run(p.add_run(text), size=16, bold=True, color=ACCENT)
    para_border(p, color='B9C6DA', size=8)
    return p


def h2(doc, text):
    p = doc.add_paragraph()
    p.paragraph_format.space_before = Pt(12)
    p.paragraph_format.space_after = Pt(4)
    p.paragraph_format.keep_with_next = True
    set_run(p.add_run(text), size=12, bold=True, color=INK)
    return p


def body(doc, text, size=10.5, color=INK, after=6, indent=0):
    p = doc.add_paragraph()
    p.paragraph_format.space_after = Pt(after)
    p.paragraph_format.line_spacing = 1.45
    if indent:
        p.paragraph_format.left_indent = Cm(indent)
    set_run(p.add_run(text), size=size, color=color)
    return p


def note(doc, text, color=MUTED, keep=False):
    p = doc.add_paragraph()
    p.paragraph_format.space_after = Pt(8)
    p.paragraph_format.line_spacing = 1.35
    p.paragraph_format.left_indent = Cm(0.2)
    if keep:
        p.paragraph_format.keep_with_next = True
    set_run(p.add_run(text), size=9.5, color=color, italic=False)
    return p


def bullets(doc, items, size=10.5):
    for it in items:
        p = doc.add_paragraph()
        p.paragraph_format.space_after = Pt(3)
        p.paragraph_format.line_spacing = 1.4
        p.paragraph_format.left_indent = Cm(0.6)
        p.paragraph_format.first_line_indent = Cm(-0.42)
        set_run(p.add_run('· '), size=size, bold=True, color=ACCENT)
        if isinstance(it, tuple):
            set_run(p.add_run(it[0]), size=size, bold=True)
            set_run(p.add_run(it[1]), size=size)
        else:
            set_run(p.add_run(it), size=size)


def box(doc, lines, size=10, fill=BOX_FILL):
    """可整体复制的提示词框。"""
    table = doc.add_table(rows=1, cols=1)
    table.alignment = WD_TABLE_ALIGNMENT.CENTER
    table.autofit = False
    table.columns[0].width = Cm(15.6)
    table_borders(table, color=BOX_LINE, size=4)
    cell = table.rows[0].cells[0]
    cell.width = Cm(15.6)
    shade(cell._tc, fill)
    cell.text = ''
    first = True
    for line in lines:
        p = cell.paragraphs[0] if first else cell.add_paragraph()
        first = False
        p.paragraph_format.space_after = Pt(2)
        p.paragraph_format.space_before = Pt(2)
        p.paragraph_format.line_spacing = 1.35
        set_run(p.add_run(line), size=size, color=INK)
    doc.add_paragraph().paragraph_format.space_after = Pt(2)
    return table


def template_block(doc, title, when, lines, why):
    h2(doc, title)
    note(doc, '什么时候用：' + when, color=MUTED, keep=True)
    p = doc.add_paragraph()
    p.paragraph_format.space_after = Pt(2)
    p.paragraph_format.keep_with_next = True
    set_run(p.add_run('复制下面这段，把【】里的内容换成你的：'), size=9.5, color=MUTED)
    box(doc, lines)
    p = doc.add_paragraph()
    p.paragraph_format.space_after = Pt(10)
    p.paragraph_format.line_spacing = 1.35
    set_run(p.add_run('为什么这样写：'), size=9.5, bold=True, color=ACCENT)
    set_run(p.add_run(why), size=9.5, color=MUTED)


def add_footer_page_number(section):
    footer = section.footer
    p = footer.paragraphs[0]
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    run = p.add_run()
    set_run(run, size=9, color=MUTED)
    fld_begin = OxmlElement('w:fldChar')
    fld_begin.set(qn('w:fldCharType'), 'begin')
    instr = OxmlElement('w:instrText')
    instr.set(qn('xml:space'), 'preserve')
    instr.text = ' PAGE '
    fld_end = OxmlElement('w:fldChar')
    fld_end.set(qn('w:fldCharType'), 'end')
    run._r.append(fld_begin)
    run._r.append(instr)
    run._r.append(fld_end)


def build(out_path):
    doc = Document()
    doc.core_properties.title = 'DSH 插件开发 · 协作指导书'
    doc.core_properties.author = 'feiwenyu07'

    sec = doc.sections[0]
    sec.page_width = Cm(21)
    sec.page_height = Cm(29.7)
    sec.left_margin = Cm(2.2)
    sec.right_margin = Cm(2.2)
    sec.top_margin = Cm(2.2)
    sec.bottom_margin = Cm(2.0)

    normal = doc.styles['Normal']
    normal.font.name = FONT
    normal.font.size = Pt(10.5)
    normal.element.rPr.rFonts.set(qn('w:eastAsia'), FONT)
    normal.paragraph_format.line_spacing = 1.4
    normal.paragraph_format.space_after = Pt(6)

    add_footer_page_number(sec)

    # ---------------- 封面 ----------------
    for _ in range(4):
        doc.add_paragraph()
    p = doc.add_paragraph()
    p.paragraph_format.space_after = Pt(4)
    set_run(p.add_run('DSH 插件开发'), size=30, bold=True, color=ACCENT)
    p = doc.add_paragraph()
    p.paragraph_format.space_after = Pt(14)
    set_run(p.add_run('协作指导书'), size=30, bold=True, color=ACCENT)
    p = doc.add_paragraph()
    p.paragraph_format.space_after = Pt(30)
    set_run(p.add_run('一个不写代码的人，如何把插件项目推到能用'), size=12, color=MUTED)
    para_border(p, color='B9C6DA', size=6)

    q = doc.add_table(rows=1, cols=1)
    q.autofit = False
    q.columns[0].width = Cm(15.6)
    table_borders(q, color='C9D5E6', size=4)
    qc = q.rows[0].cells[0]
    qc.width = Cm(15.6)
    shade(qc._tc, HEAD_FILL)
    qc.text = ''
    qp = qc.paragraphs[0]
    qp.paragraph_format.space_before = Pt(10)
    qp.paragraph_format.space_after = Pt(10)
    set_run(qp.add_run('你负责说人话，我负责写成代码。'), size=12, bold=True, color=ACCENT,
            italic=False)

    for _ in range(6):
        doc.add_paragraph()
    for line in ('版本：v1.0', '日期：2026 年 12 月', '适用：DeepSeek Harness 桌面端 · 本机插件开发'):
        p = doc.add_paragraph()
        p.paragraph_format.space_after = Pt(2)
        set_run(p.add_run(line), size=9.5, color=MUTED)

    # ---------------- 目录 ----------------
    doc.add_page_break()
    p = doc.add_paragraph()
    p.paragraph_format.space_after = Pt(14)
    set_run(p.add_run('目  录'), size=20, bold=True, color=ACCENT)

    for name, page in PAGES.items():
        p = doc.add_paragraph()
        p.paragraph_format.space_after = Pt(9)
        p.paragraph_format.line_spacing = 1.2
        p.paragraph_format.tab_stops.add_tab_stop(
            Cm(16.4), WD_TAB_ALIGNMENT.RIGHT, WD_TAB_LEADER.DOTS)
        set_run(p.add_run(name), size=11, color=INK)
        set_run(p.add_run('\t' + str(page)), size=11, color=INK)

    body(doc, '说明：页码对应纸质打印页；在屏幕上阅读时用侧边导航跳转更快。',
         size=9, color=MUTED, after=0)

    # ---------------- 一 ----------------
    h1(doc, '一、这份手册怎么用')
    body(doc, '这份手册只解决一件事：让你在不写代码的前提下，把一个插件项目推到能用。')
    body(doc, '你不需要理解 React，不需要认识 Node，不需要会配置环境。你真正要做的是三件事：'
              '说清楚想要什么、看图说哪里不对、决定做不做。')
    body(doc, '每一节都可以单独翻着用。日常最常翻的是第四节（提示词模板）、第五节（怎么反馈）、'
              '第六节（出问题先看这里）。这三节建议先读。')

    h2(doc, '我们各自负责什么')
    add_table(doc,
              ['角色', '负责', '不负责'],
              [['你', '提需求、验收效果、反馈现象、拍板优先级', '写代码、配环境、读报错'],
               ['我', '架构、写代码、装插件、查文档、自测', '替你看屏幕、替你决定取舍'],
               ['一起', '每轮开始定一个目标，每轮结束看一眼结果', '把三件事塞进同一轮']],
              widths=[2.0, 8.0, 5.6])
    note(doc, '一句话：我是工程师，你是产品经理兼测试员兼唯一的验收人。')

    h2(doc, '三种读法，按你现在的处境挑')
    bullets(doc, [
        ('第一次用：', '读第二、五、九节，二十分钟就能上手。'),
        ('每天开工：', '只看第三节，外加模板 1。'),
        ('出了问题：', '直接翻第六节；找不到对应条目，就用模板 2 报给我。'),
    ])

    # ---------------- 二 ----------------
    h1(doc, '二、项目地图：我们在造什么')
    body(doc, '最终形态：右侧栏一块面板，把一次对话画成一张可缩放的网。每个点是一次问答，'
              '线表示谁接在谁后面。点一个点能跳回那段对话，从一个点能长出新的分支。')
    body(doc, '为了不一次做太大，拆成三段。每段结束都有一个你能亲眼验收的东西。')

    add_table(doc,
              ['阶段', '你会看到什么', '大约几轮', '需要你做什么'],
              [['P0 骨架', '面板出现在右栏，画出当前会话的节点和连线，位置自动排布', '3–5',
                '装好后看一眼：图有没有出来'],
               ['P1 好用', '能缩放拖拽、悬停高亮、点节点跳转、节点显示摘要', '4–6',
                '真的用几次，说哪里不顺手'],
               ['P2 分支', '从任意节点开一个分支会话，新分支自动连回父节点', '4–6',
                '拍板：现在做还是以后做']],
              widths=[2.2, 7.6, 2.0, 4.2])
    note(doc, '风险提示：P2 依赖 DSH 的分支接口，要先验证能不能用。如果接口不够，'
              '会退一步改成「新开一个会话 + 手动记录父子关系」，效果接近，多做一两轮。')

    # ---------------- 三 ----------------
    h1(doc, '三、每次开工前的三个动作')
    h2(doc, '动作一：选对会话')
    bullets(doc, [
        ('插件主线会话：', '长期保留，专门用来装插件、做决定、看进度。不要在里面聊无关话题。'),
        ('功能会话：', '每做一个新功能开一个新会话。上下文干净，回答更准，也更省钱。'),
        ('日常会话：', '聊别的事另开，别混进插件主线。'),
    ])

    h2(doc, '动作二：看一眼权限')
    body(doc, '这一轮需不需要我跑命令，决定你选哪种权限：')
    add_table(doc,
              ['权限状态', '我会怎样', '适合什么时候'],
              [['工作区写入（默认）', '每条命令都弹窗问你一次', '不放心的时候；只想让我改文件'],
               ['完全权限（按会话）', '不弹窗，我连续干活', '大改、装插件、连续调试']],
              widths=[4.2, 6.4, 5.0])
    note(doc, '权限是按会话设的，不是全局的。给这个会话开了，新开的日常会话还是默认安全模式。')

    h2(doc, '动作三：用一句话说清这一轮的目标')
    body(doc, '只写一件事，再加一句「做完的样子」。反例：「把插件弄好一点」；'
              '正例：「这一轮只做节点点击跳转，做完的样子是我点第三个节点，聊天区自动滚到那次问答」。')

    # ---------------- 四 ----------------
    h1(doc, '四、提示词模板（可直接复制）')
    body(doc, '这七个模板覆盖了九成的日常沟通。用的时候只改【】里的内容，其余照抄。')

    template_block(doc, '模板 1 · 开工 / 继续',
                   '每一轮的第一句话，尤其是接着上次做的时候。',
                   ['这一轮只做：【一句话目标】',
                    '做完的样子：【我能亲眼看到的验收标准】',
                    '参考：【截图 / 上一版 / 聊天记录，没有就写“无”】',
                    '',
                    '先告诉我你打算怎么改，我确认后你再动手。'],
                   '最后一句能省掉一半返工。你先看方案再批准，比让我闷头改十遍便宜得多。')

    template_block(doc, '模板 2 · 报故障（最常用，请背下来）',
                   '任何「它不工作」的时候。这是全书最重要的一段。',
                   ['【我做了什么】我刚开了一个新会话，点开右侧面板。',
                    '【我看到什么】面板一片空白，聊天区正常。',
                    '【我期望什么】应该出现几个节点。',
                    '【规律】每次刷新都这样 / 只有第一次这样 / 偶尔。',
                    '【截图】见附件。'],
                   '四句话分别对应：复现步骤、现象、期望、概率。信息够我直接定位，不用来回问三轮。')

    template_block(doc, '模板 3 · 界面不好看',
                   '功能能用，但视觉上不满意。',
                   ['不好看的地方：【节点太小 / 字看不清 / 线太乱】',
                    '我要的感觉：【像 Obsidian 那样深色底、节点大一点、线细一点】',
                    '不用动的部分：【颜色不用改，只调大小和间距】'],
                   '「不好看」我无法执行；「哪里、往哪个方向、什么不用动」我才能一次改到位。')

    template_block(doc, '模板 4 · 加需求 / 改需求',
                   '中途想到新点子的时候。',
                   ['先别改代码。我想加一个功能：【一句话】',
                    '我为什么要它：【什么场景下会用到】',
                    '这会不会推翻现在的东西？先评估，再给方案。'],
                   '先说「先别改」，我就只做评估。否则我可能直接动工，把做好的部分改坏。')

    template_block(doc, '模板 5 · 我要求你解释',
                   '看不懂我在说什么的时候，别硬着头皮点头。',
                   ['用非程序员能懂的话解释：【这块是干什么的 / 为什么要这么改】',
                    '不要贴代码，最多用一个生活里的比喻。'],
                   '你理解了才能验收。你点头但其实没看懂，返工的钱还是你出。')

    template_block(doc, '模板 6 · 卡住了 / 想换方案',
                   '同一个问题改了三遍还没好。',
                   ['这一轮先停。我们已经试了三次都没对。',
                    '说说可能的原因，给我两个方案和各自的代价（几轮、什么风险）。'],
                   '连改三次通常说明方向错了，继续改只会越改越乱。停下来换视角最省钱。')

    template_block(doc, '模板 7 · 收工 / 存档',
                   '每次结束的时候，哪怕只做了一小步。',
                   ['今天到这。把这次的改动写进 进度.md：做了什么、还差什么、下次从哪开始。'],
                   '下周（或明天）开工时，我读这份进度就能接上，不用你复述一遍历史。')

    # ---------------- 五 ----------------
    h1(doc, '五、反馈的万能四要素')
    body(doc, '任何一次反馈，凑齐这四样，我基本能一次修对：')
    bullets(doc, [
        ('① 我做了什么：', '点了哪里、按了什么、开没开新会话。'),
        ('② 我看到什么：', '屏幕上的实际现象，越具体越好。'),
        ('③ 我期望什么：', '你认为正确的结果应该是什么。'),
        ('④ 什么时候：', '每次都这样，还是只有第一次；外加一张截图。'),
    ])
    body(doc, '再加一条经验：能用「我点了哪里」描述的，就不要用「它不工作」描述。')

    h2(doc, '对照着改：这样说我会更快')
    add_table(doc,
              ['不要这样说', '改成这样说'],
              [['它崩了', '我点了右栏第三个节点，面板变白，聊天区正常，刷新后还是白'],
               ['不好看', '节点太小、字看不清；节点大一点、线细一点，颜色不用动'],
               ['还是不行', '还是不行——这次是打开就白，不是点节点才白'],
               ['你改了吗', '上一轮说改字号，我看到还是 12 号，是不是没装上？']],
              widths=[4.6, 11.0])

    h2(doc, '截图怎么给最有用')
    bullets(doc, [
        ('截全屏，别只截面板。', '我要看到右栏和聊天区的相对位置，才知道是哪一块坏了。'),
        ('报错行别裁掉。', '哪怕是一行看不懂的英文，整行留着；裁掉的那半行往往就是关键。'),
        ('一张图说一件事。', '三个问题就发三张，别在一张图上画三个红圈。'),
    ])

    # ---------------- 六 ----------------
    h1(doc, '六、常见问题速查')
    body(doc, '按「现象 → 你先做这一步 → 然后告诉我什么」查。找不到的，用模板 2 报给我。')
    add_table(doc,
              ['现象', '你先做这一步', '然后告诉我'],
              [['装完没看见面板', '看右栏最上面的「+」，新建一页，找「对话图谱」', '列表里有没有这一项'],
               ['面板一片空白', '刷新页面（Ctrl+R）再看', '刷新后还白不白'],
               ['点了节点没反应', '再点一次，留意是单击还是双击', '哪个节点、点完有没有闪一下'],
               ['重启 DSH 后插件没了', '设置 → 插件，看那一行是不是被关掉了', '那一行的开关状态截图'],
               ['图越来越乱、节点重叠', '不用操作', '说「挤在一起」或「线全交叉」即可'],
               ['一直转圈、半天不动', '等 10 秒；不行就刷新', '是不是会话特别长的时候才这样'],
               ['我说了但没改', '看上一轮我是不是只给了方案', '说「直接改，别问」'],
               ['越改越坏，想回昨天', '告诉我「回到上一版」', '要回到哪一天/哪一轮'],
               ['担心花钱超支', '让我报一下这几轮的用量', '你的心理预算上限'],
               ['影响正常聊天了', '设置 → 插件，关掉开关', '关掉后有没有恢复正常']],
              widths=[4.4, 7.4, 3.8])

    note(doc, '补充两条常被问到的：插件只读取会话日志、不改写你的对话，装插件不会弄丢历史会话；'
              '「关掉插件」随时可以做，不需要卸载。')

    # ---------------- 七 ----------------
    h1(doc, '七、不要做的八件事')
    bullets(doc, [
        ('别在一条消息里塞三个需求。', '我会挑一个做，另外两个忘了，然后你觉得我不靠谱。'),
        ('别说「顺便把颜色也改了吧」。', '顺手改是返工的主要来源。做完一个，验收，再做下一个。'),
        ('别自己改工作区里的代码文件。', '我会以为那是我写的，接着往下改，最后没人知道谁改坏了什么。'),
        ('别在插件主线会话里聊别的事。', '上下文被无关内容撑大，回答变慢变差，还更贵。'),
        ('别只说「不好看」就结束。', '我看不见屏幕，只能靠你的描述。'),
        ('别在我说「要装插件」的时候切走页面。', '安装结果要你确认一眼才算成功。'),
        ('别删 .acl-recovery 和 .git。', '那是权限备份和版本回退，出事了全靠它们。'),
        ('别为了省钱不给截图、不给报错。', '省下几分钱，多花三轮。'),
    ])
    note(doc, '八条里最值钱的是前三条：一次只做一件、别顺手改、别只说不好看。'
              '光这三条就能挡掉大半返工。')

    # ---------------- 八 ----------------
    h1(doc, '八、时间与费用怎么管')
    body(doc, '按目前的估算：做到 P1（能用的图）花费在 10–20 元这个量级，'
              '做到 P2（分支）大约 30–60 元。真正花的是你的时间，不是钱。')
    add_table(doc,
              ['情况', '用什么模型', '为什么'],
              [['日常推进、写界面、改样式', 'deepseek-flash', '够用，价格是 pro 的四分之一左右'],
               ['同一个 bug 修了三次还没好', '那一个会话切 deepseek-v4-pro', '难题上多花几块钱比多返工三轮便宜'],
               ['讨论方案、我让你解释', 'deepseek-flash', '不需要最强模型']],
              widths=[5.2, 5.4, 5.0])

    h2(doc, '三条预算规则')
    bullets(doc, [
        ('单轮只做一件事。', '一轮里塞得越多，返工越多，token 越多。'),
        ('同一处改三次就停。', '用模板 6，换方案。继续硬改是最贵的。'),
        ('大活放在晚上和周末。', 'DeepSeek 在非高峰时段半价；高峰是工作日 9:00–12:00、14:00–18:00。'),
    ])
    note(doc, '想随时知道花了多少，直接问我「这一轮用了多少 token、多少钱」，我会报给你。')

    h2(doc, '什么时候该喊停')
    bullets(doc, [
        ('连续三轮没有任何你能看见的变化。', '说明方向错了，不是在接近终点。'),
        ('你开始听不懂我在说什么。', '这是偏航的信号，不是你的问题。'),
        ('单轮花掉的钱超过你心里的数。', '开口说停，比事后心疼划算。'),
    ])
    note(doc, '喊停不是失败。把剩下的钱花在「换一个方案」上，比花在「再改一遍」上值。')

    # ---------------- 九 ----------------
    h1(doc, '九、一页速查卡')
    body(doc, '把这一页打印出来贴在显示器边上，比翻前面九节快。')

    h2(doc, '四要素口诀')
    p = doc.add_paragraph()
    p.paragraph_format.space_after = Pt(10)
    p.paragraph_format.left_indent = Cm(0.2)
    set_run(p.add_run('我做了什么 → 我看到什么 → 我期望什么 → 有没有截图'),
            size=12, bold=True, color=ACCENT)

    h2(doc, '三个最常用的骨架')
    box(doc, ['【开工】这一轮只做：____。做完的样子：____。先给方案，别动手。',
              '',
              '【报故障】我做了____，看到____，期望____，每次/偶尔，截图见附件。',
              '',
              '【收工】把改动写进 进度.md：做了什么、还差什么、下次从哪开始。'])

    h2(doc, '我给你的三条承诺')
    bullets(doc, [
        ('工作区外面先说再做。', '在工作区外新建、移动、删除任何东西，我都要先问你。'),
        ('不主动整理你的磁盘。', '我不会「顺手帮你归类文件」，除非你明确让我整理。'),
        ('每轮结束报账。', '改了什么、还剩什么、花了多少，一句话说清。'),
    ])

    h2(doc, '出问题时的顺序')
    body(doc, '先翻第六节 → 没有这条 → 用模板 2 报给我 → 我修 → 你验收。不要跳过验收。')

    # ---------------- 十 ----------------
    h1(doc, '十、术语小词典')
    body(doc, '手册里出现的词，用一句话解释。看不懂的先跳过，用到了再回来查。')
    add_table(doc,
              ['词', '一句话解释'],
              [['插件', '给 DSH 加功能的小程序，装上就多一块界面或一个能力'],
               ['Profile（配置档）', 'DSH 存放「装了哪些插件」的地方，插件装在这里，对所有会话生效'],
               ['工作区', '我允许读写的那一个文件夹，也就是你为这次会话指定的目录'],
               ['会话', '你和我的一个对话窗口，有独立的上下文和历史'],
               ['轮次', '一问一答算一轮；「一轮只做一件事」就是这个轮'],
               ['沙箱', '限制我「只能写工作区」的那道围墙，默认是开着的'],
               ['完全权限', '把围墙临时关掉，让我能跑命令不被弹窗打断；按会话生效'],
               ['节点', '图上的一个点，对应一次问答'],
               ['分支（fork）', '从某一次问答处分叉出去，开一条新的对话线'],
               ['进度.md', '一个记录「做到哪了」的文本文件，下次开工我读它']],
              widths=[3.4, 12.2])

    body(doc, '—— 手册到此结束。第一次用，先记住第五节那四要素就够了。', size=9.5, color=MUTED)

    doc.save(out_path)
    return out_path


DEFAULT_OUT = os.path.join(
    os.path.dirname(os.path.abspath(__file__)), os.pardir, 'docs', 'DSH插件开发协作指导书.docx')

if __name__ == '__main__':
    out = sys.argv[1] if len(sys.argv) > 1 else DEFAULT_OUT
    print('saved:', build(os.path.abspath(out)))
