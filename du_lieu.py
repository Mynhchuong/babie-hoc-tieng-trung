#!/usr/bin/env python3
"""Dữ liệu học của app: đọc/ghi file Excel data/du_lieu.xlsx (NGUỒN CHÍNH) + đọc định dạng .txt cũ (để nhập thêm dữ liệu).

  python3 du_lieu.py nhap <file.txt> [...]   nhập file .txt (từ vựng / bài đọc / bài tập / ngữ pháp, định dạng cũ — xem load_txt)
                                             vào du_lieu.xlsx: thêm mục mới, mục đã có (cùng khóa) thì thay
  python3 du_lieu.py tao-tu-txt              tạo lại du_lieu.xlsx từ toàn bộ data/**/*.txt cũ (chỉ dùng 1 lần khi chuyển đổi)

Excel: mỗi dòng 1 mục, có khóa số (Sách · Bài · STT/Mục/BT · Dòng) → sắp xếp/lọc thoải mái, build tự xếp lại theo khóa.
⚠️ Từ vựng: ID = sách-bài-(STT-1), tiến độ học gắn theo ID → KHÔNG xoá dòng / đổi STT; muốn bỏ từ thì đánh "x" ở cột Ẩn.
"""
import os, re, sys, glob, datetime

ROOT = os.path.dirname(os.path.abspath(__file__))
XLSX = os.path.join(ROOT, 'data', 'du_lieu.xlsx')

# ---------- cấu trúc trong bộ nhớ: books = {id: {'id','name','short','order','lessons':[{n,title,titleVi,words,readings?,exercises?,grammar?,gex?}]}}
def _lesson(books, b, n):
    l = next((x for x in books[b]['lessons'] if x['n'] == n), None)
    assert l, f'Không có bài {n} trong sách {b}'
    return l

def _ex_row(kind, parts, opts):   # 1 dòng câu của bài tập (định dạng .txt) -> item
    if kind == 'chon':
        assert len(parts) == 3 and str(parts[2]).isdigit(), f'Sai định dạng chon: {parts}'
        o = parts[1].split(';') if parts[1] else opts
        assert 1 <= int(parts[2]) <= len(o), f'Đáp án ngoài khoảng: {parts}'
        return [parts[0], parts[1].split(';') if parts[1] else [], int(parts[2])]
    if kind == 'theo':
        assert len(parts) == 3, f'Sai định dạng theo: {parts}'; return list(parts)
    assert len(parts) == 2, f'Sai định dạng {kind}: {parts}'; return list(parts)

# ---------- ĐỌC .txt (định dạng cũ) ----------
BOOK_DEFAULT = {1: ('時代華語 1', '時代華語1', 1), 2: ('當代中文課程 2', '當代中文2', 3), 3: ('當代中文課程 1', '當代中文1', 2)}
def load_txt(files, books=None):
    """Đọc các file .txt theo định dạng cũ. Loại file nhận theo dòng đầu tiên có nội dung:
       từ vựng  "#sách|bài|tên Hán|tên Việt" + "Hán|pinyin|nghĩa"
       bài đọc  "@sách|bài|mã nghe|loại|tên Hán|tên Việt" + "người nói|Hán|pinyin|nghĩa"
       bài tập  "@sách|bài|mã nghe hoặc -|tone/chon/sapxep/theo|tiêu đề|hướng dẫn" + dòng câu, "#opts|", "#text|", "~|Hán|Việt"
       ngữ pháp "@sách|bài|điểm Hán|tên Việt" + "=|", "~|", "!|", "Hán|pinyin|Việt"; "%sách|bài|chon/sapxep|tiêu đề|hướng dẫn" bài tập"""
    books = books if books is not None else {}
    for path in files:
        lines = [l.rstrip('\n') for l in open(path, encoding='utf8')]
        body = [l for l in lines if l.strip() and not l.startswith('//')]
        if not body: continue
        f = body[0]
        if f.startswith('#'): kind = 'vocab'
        elif f.startswith('%') or (f.startswith('@') and len(f[1:].split('|')) == 4): kind = 'grammar'
        elif f.startswith('@') and f[1:].split('|')[3] in ('tone', 'chon', 'sapxep', 'theo'): kind = 'ex'
        else: kind = 'read'
        cur = curex = None
        for line in body:
            if kind == 'vocab':
                line = line.strip()
                if line.startswith('#'):
                    b, n, t, tv = line[1:].split('|'); b = int(b)
                    nm = BOOK_DEFAULT.get(b, (f'Sách {b}', f'Sách{b}', 99 + b))
                    bk = books.setdefault(b, {'id': b, 'name': nm[0], 'short': nm[1], 'order': nm[2], 'lessons': []})
                    old = next((x for x in bk['lessons'] if x['n'] == int(n)), None)
                    if old: old.update(title=t, titleVi=tv); cur = old; cur['words'] = []
                    else: cur = {'n': int(n), 'title': t, 'titleVi': tv, 'words': []}; bk['lessons'].append(cur)
                else:
                    p = line.split('|'); assert len(p) == 3, f'Sai định dạng ({path}): {line}'; cur['words'].append(p)
            elif kind == 'read':
                line = line.strip()
                if line.startswith('@'):
                    b, n, code, k, t, tv = line[1:].split('|'); l = _lesson(books, int(b), int(n))
                    rs = l.setdefault('readings', []); rs[:] = [r for r in rs if r['id'] != code]
                    cur = {'id': code, 'kind': k, 'title': t, 'titleVi': tv, 'lines': []}; rs.append(cur)
                else:
                    p = line.split('|'); assert cur and len(p) == 4, f'Sai định dạng ({path}): {line}'; cur['lines'].append(p)
            elif kind == 'ex':
                if line.startswith('@'):
                    b, n, code, k, t, hp = line[1:].split('|'); l = _lesson(books, int(b), int(n))
                    exs = l.setdefault('exercises', [])
                    cur = {'id': f'{b}-{n}-{len(exs) + 1}', 'audio': '' if code == '-' else code, 'kind': k, 'title': t, 'help': hp, 'opts': [], 'text': [], 'script': [], 'items': []}
                    exs.append(cur)
                elif line.startswith('#opts|'): cur['opts'] = line.split('|', 1)[1].split(';')
                elif line.startswith('#text|'): cur['text'].append(line.split('|', 1)[1])
                elif line.startswith('~|'): cur['script'].append(line.split('|')[1:])
                else: cur['items'].append(_ex_row(cur['kind'], line.split('|'), cur['opts']))
            else:
                if line[0] in '@%':
                    h = line[1:].split('|'); l = _lesson(books, int(h[0]), int(h[1]))
                    if line[0] == '@':
                        cur = {'title': h[2], 'vi': h[3], 'formula': [], 'notes': [], 'tips': [], 'ex': []}; l.setdefault('grammar', []).append(cur); curex = None
                    else:
                        gx = l.setdefault('gex', [])
                        curex = {'id': f'g{h[0]}-{h[1]}-{len(gx) + 1}', 'audio': '', 'kind': h[2], 'title': h[3], 'help': h[4], 'opts': [], 'text': [], 'script': [], 'items': []}
                        gx.append(curex); cur = None
                elif cur is not None:
                    if line.startswith('=|'): cur['formula'].append(line[2:])
                    elif line.startswith('~|'): cur['notes'].append(line[2:])
                    elif line.startswith('!|'): cur['tips'].append(line[2:])
                    else: p = line.split('|'); assert len(p) == 3, f'Sai ví dụ ngữ pháp ({path}): {line}'; cur['ex'].append(p)
                elif curex is not None:
                    if line.startswith('#opts|'): curex['opts'] = line.split('|', 1)[1].split(';')
                    else: curex['items'].append(_ex_row(curex['kind'], line.split('|'), curex['opts']))
    return books

# ---------- TOCFL 華語八千詞 (data/tocfl/tocfl_202307.txt: cấp|chữ Hán|pinyin) ----------
TOC_LV = ['0a', '0b', '1', '2', '3', '4', '5']
TOC_NAME = ['準備1', '準備2', 'A1', 'A2', 'B1', 'B2', 'C']
def hz_forms(h):   # "一下(子)/一下子兒" -> {一下, 一下子, 一下子兒} (chỉ giữ chữ Hán)
    out = set()
    for x in h.split('/'):
        x = x.strip(); out.add(re.sub(r'[（(][^）)]*[）)]', '', x)); out.add(re.sub(r'[（）()]', '', x))
    return {re.sub(r'[^\u3400-\u9fff]', '', x) for x in out} - {''}
def tocfl_index():
    """-> (số từ mỗi cấp, {cách viết: (cấp, số thứ tự mục)}); cùng chữ ở 2 cấp thì lấy cấp thấp"""
    tf = os.path.join(ROOT, 'data', 'tocfl', 'tocfl_202307.txt')
    if not os.path.exists(tf): return [], {}
    n, of = [0] * len(TOC_LV), {}
    for i, line in enumerate(l for l in open(tf, encoding='utf-8') if l.strip() and not l.startswith('//')):
        lv, hz, _py = line.rstrip('\n').split('|'); k = TOC_LV.index(lv); n[k] += 1
        for f in hz_forms(hz): of.setdefault(f, (k, i))
    return n, of
def tocfl_of(hz, of):
    hit = [of[f] for f in hz_forms(hz) if f in of]
    return min(hit) if hit else None

# ---------- TỪ TRÙNG: cùng chữ Hán + cùng pinyin = cùng 1 từ → dùng chung tiến độ/thẻ ôn ----------
def _pykey(py): return re.sub(r"[\s'’·]", '', py.lower())
def _tok(s): return {t for t in re.split(r'[\s,;()/.…:\-–!?"\']+', (s or '').lower()) if len(t) > 1}
def same_meaning(a, b):   # cùng nghĩa = nghĩa Việt có ít nhất 1 từ chung (KHÔNG so nghĩa Anh: CEDICT liệt kê nhiều nghĩa nên 會 "sẽ"/"biết" đều có "can")
    return bool(_tok(a[2]) & _tok(b[2]))
def dup_alias(books):
    """-> {id từ trùng: id từ gốc}. Gốc = lần xuất hiện đầu tiên theo thứ tự sách (cột Thứ tự hiện) → bài → STT.
       Cột "Trùng với": '-' = không ghép (cùng chữ nhưng khác nghĩa); 'S-B-I' (ID) = ghép vào từ đó."""
    order = [(b, l, i, w) for b in sorted(books.values(), key=lambda x: (x.get('order', 99), x['id'])) for l in sorted(b['lessons'], key=lambda x: x['n'])
             for i, w in enumerate(l['words']) if not (len(w) > 4 and w[4])]
    first, alias = {}, {}
    for b, l, i, w in order:
        wid, ov = f"{b['id']}-{l['n']}-{i}", l.get('dup', {}).get(i, '')
        if ov == '-': continue
        if ov:
            t = re.sub(r'[.\s/]+', '-', ov.strip()); assert re.fullmatch(r'\d+-\d+-\d+', t), f'Từ {wid}: cột Trùng với phải là "-" hoặc ID dạng 1-3-5, đang là "{ov}"'
            if t != wid: alias[wid] = alias.get(t, t)
            continue
        k = (w[0].replace(' ', ''), _pykey(w[1]))
        cands = [c for c in first.get(k, []) if not c[0].startswith(f"{b['id']}-{l['n']}-") and same_meaning(c[1], w)]   # trùng trong cùng 1 bài = cố ý 2 nghĩa
        if cands: alias[wid] = cands[0][0]
        else: first.setdefault(k, []).append((wid, w))   # khác nghĩa (會 biết / sẽ) → từ riêng, cũng có thể làm gốc cho lần sau
    ids = {f"{b['id']}-{l['n']}-{i}" for b, l, i, w in order}
    bad = [f'{a}→{c}' for a, c in alias.items() if c not in ids]; assert not bad, f'Cột Trùng với trỏ tới ID không có / đã ẩn: {bad}'
    return alias

# ---------- GHI / ĐỌC Excel ----------
SHEETS = {   # tên sheet: (các cột, độ rộng)
    'Sách': (['ID', 'Tên', 'Tên ngắn', 'Thứ tự hiện'], [6, 22, 16, 12]),
    'Bài học': (['Sách', 'Bài', 'Tên chữ Hán', 'Tên tiếng Việt'], [6, 6, 26, 40]),
    'Từ vựng': (['ID', 'Sách', 'Bài', 'STT', 'Chữ Hán', 'Pinyin', 'Nghĩa Việt', 'Nghĩa Anh', 'Ẩn', 'Trùng với', 'Đã rà', 'Ghi chú', 'TOCFL', 'Giọng thật', 'Trùng (tự)', 'Cảnh báo'],
                [9, 6, 6, 6, 16, 20, 40, 34, 5, 10, 7, 20, 9, 9, 10, 40]),
    'Bài đọc': (['Sách', 'Bài', 'Mục', 'Mã nghe', 'Loại', 'Tên chữ Hán', 'Tên tiếng Việt', 'Dòng', 'Người nói', 'Chữ Hán', 'Pinyin', 'Nghĩa Việt', 'Đã rà'],
                [6, 6, 6, 12, 10, 18, 24, 6, 10, 40, 40, 50, 7]),
    'Bài tập': (['Sách', 'Bài', 'BT', 'Mã nghe', 'Loại', 'Tiêu đề', 'Hướng dẫn', 'Dòng', 'Kiểu dòng', 'Cột 1', 'Cột 2', 'Cột 3', 'Đã rà'],
                [6, 6, 5, 12, 9, 26, 40, 6, 10, 40, 40, 10, 7]),
    'Ngữ pháp': (['Sách', 'Bài', 'Điểm', 'Tên chữ Hán', 'Tên tiếng Việt', 'Dòng', 'Kiểu dòng', 'Cột 1', 'Cột 2', 'Cột 3', 'Đã rà'],
                 [6, 6, 6, 20, 30, 6, 11, 46, 36, 46, 7]),
    'BT ngữ pháp': (['Sách', 'Bài', 'BT', 'Loại', 'Tiêu đề', 'Hướng dẫn', 'Dòng', 'Kiểu dòng', 'Cột 1', 'Cột 2', 'Cột 3', 'Đã rà'],
                    [6, 6, 5, 9, 26, 40, 6, 10, 40, 40, 10, 7]),
}
HZ_COLS = {'Chữ Hán', 'Tên chữ Hán', 'Cột 1', 'Cột 2'}
OPTIONAL = {'Nghĩa Anh', 'Trùng với', 'Trùng (tự)'}   # cột thêm sau — file cũ thiếu vẫn đọc được
GUIDE = [
    ('Dữ liệu học của app "Halken nhắc Babie học tiếng Trung"', ''),
    ('Sửa xong: lưu file rồi chạy  python3 build.py  (build đọc thẳng file này). Kiểm tra lỗi + điền cột tự động:  python3 kiem_tra_du_lieu.py', ''),
    ('Mỗi dòng là 1 mục; thứ tự dòng không quan trọng (build tự xếp theo các cột số) → cứ sắp xếp / lọc thoải mái.', ''),
    ('', ''),
    ('Từ vựng', 'ID = Sách-Bài-(STT−1) — tiến độ học, ★, nghĩa đã sửa trong app gắn theo ID. KHÔNG xoá dòng, KHÔNG đổi STT. Bỏ 1 từ: ghi x ở cột Ẩn. '
                'Thêm từ mới: thêm dòng với STT tiếp theo của bài (STT trong 1 bài phải liền 1,2,3… không thiếu số). Sửa chữ Hán/pinyin/nghĩa tại chỗ thì thoải mái.'),
    ('', 'Pinyin theo cách đọc Đài Loan như sách. Nhiều cách đọc: "nǎ / něi"; phần có thể bỏ trong ngoặc: "yǒu (yì)diǎn". Đã rà: ghi x khi đã có người biết tiếng Trung đọc lại.'),
    ('', 'TOCFL / Giọng thật / Cảnh báo: do kiem_tra_du_lieu.py tự điền — đừng sửa tay.'),
    ('Sách', 'Thứ tự hiện = thứ tự cuốn sách trong app. ID sách không đổi.'),
    ('Bài đọc', 'Mỗi Mục = 1 đoạn hội thoại/bài đọc; Dòng = thứ tự câu. Các cột Mã nghe / Loại / Tên chỉ cần ở 1 dòng của mục (dòng có Dòng nhỏ nhất). '
                'Người nói = * là chú thích hành động. Mục không có câu (chỉ phát file nghe): 1 dòng, Dòng = 0, để trống Chữ Hán. File nghe: audio/<Mã nghe>.mp3'),
    ('Bài tập', 'BT = số thứ tự bài tập trong bài (điểm cao nhất của bồ gắn theo Sách-Bài-BT). Loại: tone · chon · sapxep · theo. Mã nghe: để trống nếu không có file nghe.'),
    ('', 'Kiểu dòng: câu (Cột 1–3 tuỳ Loại) · opts (Cột 1 = lựa chọn chung A;B;C) · text (Cột 1 = đoạn văn hiện trong khung) · lời thoại (Cột 1 Hán, Cột 2 Việt — hiện sau khi làm xong).'),
    ('', 'Câu theo Loại — tone: Cột 1 Hán, Cột 2 pinyin đúng · chon: Cột 1 câu hỏi, Cột 2 lựa chọn A;B;C (trống = dùng opts), Cột 3 đáp án (số, từ 1) · '
         'sapxep: Cột 1 các mảnh cách nhau dấu cách, Cột 2 câu đúng (nhiều thứ tự đúng: "câu 1;câu 2") · theo: Cột 1 Hán, Cột 2 pinyin, Cột 3 Việt.'),
    ('Ngữ pháp', 'Điểm = số thứ tự điểm ngữ pháp trong bài. Kiểu dòng: công thức · giải thích · lưu ý (Cột 1) · ví dụ (Cột 1 Hán, Cột 2 pinyin, Cột 3 Việt).'),
    ('BT ngữ pháp', 'Giống sheet Bài tập (Loại chon / sapxep), id trong app là g<Sách>-<Bài>-<BT>.'),
]

def _rows(books):
    R = {k: [] for k in SHEETS}
    for b in sorted(books.values(), key=lambda x: x['id']):
        R['Sách'].append([b['id'], b['name'], b['short'], b['order']])
        for l in sorted(b['lessons'], key=lambda x: x['n']):
            B, N = b['id'], l['n']
            R['Bài học'].append([B, N, l['title'], l['titleVi']])
            for i, w in enumerate(l['words']):
                R['Từ vựng'].append([f'{B}-{N}-{i}', B, N, i + 1, w[0], w[1], w[2], w[3] if len(w) > 3 else '', 'x' if len(w) > 4 and w[4] else '',
                                     l.get('dup', {}).get(i, ''), '', '', '', '', '', ''])
            for m, r in enumerate(l.get('readings', []), 1):
                head = [r['id'], r['kind'], r['title'], r['titleVi']]
                if not r['lines']: R['Bài đọc'].append([B, N, m, *head, 0, '', '', '', '', ''])
                for d, ln in enumerate(r['lines'], 1):
                    R['Bài đọc'].append([B, N, m, *(head if d == 1 else [''] * 4), d, *ln, ''])
            for sheet, key, ex_list in (('Bài tập', 'exercises', l.get('exercises', [])), ('BT ngữ pháp', 'gex', l.get('gex', []))):
                for bt, e in enumerate(ex_list, 1):
                    head = ([e['audio']] if sheet == 'Bài tập' else []) + [e['kind'], e['title'], e['help']]
                    rows = []
                    if e['opts']: rows.append(['opts', ';'.join(e['opts']), '', ''])
                    rows += [['text', t, '', ''] for t in e['text']]
                    for it in e['items']:
                        if e['kind'] == 'chon': rows.append(['câu', it[0], ';'.join(it[1]), it[2]])
                        else: rows.append(['câu', *it, *[''] * (3 - len(it))])
                    rows += [['lời thoại', *s, *[''] * (3 - len(s))] for s in e['script']]
                    for d, x in enumerate(rows, 1):
                        R[sheet].append([B, N, bt, *(head if d == 1 else [''] * len(head)), d, *x, ''])
            for k, g in enumerate(l.get('grammar', []), 1):
                rows = [['công thức', f, '', ''] for f in g['formula']] + [['giải thích', f, '', ''] for f in g['notes']] + \
                       [['lưu ý', f, '', ''] for f in g['tips']] + [['ví dụ', *e] for e in g['ex']]
                for d, x in enumerate(rows, 1):
                    R['Ngữ pháp'].append([B, N, k, *([g['title'], g['vi']] if d == 1 else ['', '']), d, *x, ''])
    return R

def write_xlsx(books, path=XLSX, keep=None):
    """Ghi toàn bộ books ra Excel. keep = {sheet: {khóa: {cột: giá trị}}} để giữ lại cột tay (Đã rà, Ghi chú…) khi ghi lại."""
    from openpyxl import Workbook
    from openpyxl.styles import Font, PatternFill, Alignment
    from openpyxl.worksheet.datavalidation import DataValidation
    wb = Workbook(); g = wb.active; g.title = 'Hướng dẫn'
    for a, b in GUIDE: g.append([a, b])
    g.column_dimensions['A'].width = 14; g.column_dimensions['B'].width = 150
    for c in g['A']: c.font = Font(bold=True, color='B3166B')
    for c in g['B']: c.alignment = Alignment(wrap_text=True, vertical='top')
    g['A1'].font = Font(bold=True, size=14, color='B3166B')
    R = _rows(books)
    for name, (cols, widths) in SHEETS.items():
        ws = wb.create_sheet(name); ws.append(cols)
        kk = (keep or {}).get(name, {})
        for row in R[name]:
            if kk:
                k = _key(name, dict(zip(cols, row)))
                for c, v in kk.get(k, {}).items():
                    if c in cols and v not in (None, ''): row[cols.index(c)] = v
            ws.append(row)
        for i, w in enumerate(widths, 1):
            ws.column_dimensions[ws.cell(1, i).column_letter].width = w
        for c in ws[1]:
            c.font = Font(bold=True, color='FFFFFF'); c.fill = PatternFill('solid', fgColor='E0218A'); c.alignment = Alignment(vertical='center')
        ws.freeze_panes = 'A2'; ws.auto_filter.ref = ws.dimensions
        for i, c in enumerate(cols, 1):
            if c in HZ_COLS:
                for cell in ws.iter_cols(min_col=i, max_col=i, min_row=2):
                    for x in cell: x.font = Font(name='Microsoft JhengHei', size=13)
        if name == 'Từ vựng':   # cột ID là công thức (chỉ để xem), tránh Excel tự đổi "1-3-5" thành ngày tháng
            for r in range(2, ws.max_row + 1): ws.cell(r, 1).value = f'=B{r}&"-"&C{r}&"-"&(D{r}-1)'
        if 'Loại' in cols:
            dv = DataValidation(type='list', formula1='"tone,chon,sapxep,theo"' if name == 'Bài tập' else '"chon,sapxep"', allow_blank=True)
            ws.add_data_validation(dv); dv.add(f'{ws.cell(1, cols.index("Loại") + 1).column_letter}2:{ws.cell(1, cols.index("Loại") + 1).column_letter}5000')
        if 'Kiểu dòng' in cols:
            dv = DataValidation(type='list', formula1='"công thức,giải thích,lưu ý,ví dụ"' if name == 'Ngữ pháp' else '"câu,opts,text,lời thoại"', allow_blank=True)
            ws.add_data_validation(dv); L = ws.cell(1, cols.index('Kiểu dòng') + 1).column_letter; dv.add(f'{L}2:{L}5000')
    wb.save(path)

def _s(v):   # ô Excel -> chuỗi (số nguyên không có .0; ngày tháng là lỗi do Excel tự đổi)
    if v is None: return ''
    if isinstance(v, (datetime.date, datetime.datetime)): raise ValueError(f'Excel đã tự đổi ô thành ngày tháng: {v} — gõ lại ô đó dạng chữ (thêm dấu \' ở đầu)')
    if isinstance(v, float) and v.is_integer(): v = int(v)
    return str(v).strip()
def _i(v, what):
    s = _s(v)
    assert re.fullmatch(r'\d+', s), f'{what}: cần số nguyên, đang là "{s}"'
    return int(s)
def _key(sheet, r):
    if sheet == 'Sách': return (_s(r['ID']),)
    if sheet == 'Bài học': return (_s(r['Sách']), _s(r['Bài']))
    if sheet == 'Từ vựng': return (_s(r['Sách']), _s(r['Bài']), _s(r['STT']))
    if sheet == 'Bài đọc': return (_s(r['Sách']), _s(r['Bài']), _s(r['Mục']), _s(r['Dòng']))
    if sheet in ('Bài tập', 'BT ngữ pháp'): return (_s(r['Sách']), _s(r['Bài']), _s(r['BT']), _s(r['Dòng']))
    return (_s(r['Sách']), _s(r['Bài']), _s(r['Điểm']), _s(r['Dòng']))

def read_sheets(path=XLSX):
    from openpyxl import load_workbook
    wb = load_workbook(path, data_only=False)
    out = {}
    for name, (cols, _) in SHEETS.items():
        assert name in wb.sheetnames, f'du_lieu.xlsx thiếu sheet "{name}"'
        ws = wb[name]; head = [_s(c.value) for c in ws[1]]
        miss = [c for c in cols if c not in head and c not in OPTIONAL]; assert not miss, f'Sheet "{name}" thiếu cột: {miss}'
        rows = []
        for i, row in enumerate(ws.iter_rows(min_row=2, values_only=True), 2):
            d = {h: v for h, v in zip(head, row) if h}
            if all(v in (None, '') or (isinstance(v, str) and v.startswith('=')) for v in d.values()): continue
            d['_row'] = i; rows.append(d)
        out[name] = rows
    return out

def load_xlsx(path=XLSX):
    S = read_sheets(path); books = {}
    def at(sheet, r): return f'sheet "{sheet}" dòng {r["_row"]}'
    for r in S['Sách']:
        b = _i(r['ID'], at('Sách', r)); books[b] = {'id': b, 'name': _s(r['Tên']), 'short': _s(r['Tên ngắn']) or _s(r['Tên']), 'order': _i(r['Thứ tự hiện'] or 99, at('Sách', r)), 'lessons': []}
    for r in S['Bài học']:
        b, n = _i(r['Sách'], at('Bài học', r)), _i(r['Bài'], at('Bài học', r))
        assert b in books, f'{at("Bài học", r)}: không có sách {b} ở sheet Sách'
        books[b]['lessons'].append({'n': n, 'title': _s(r['Tên chữ Hán']), 'titleVi': _s(r['Tên tiếng Việt']), 'words': []})
    for b in books.values(): b['lessons'].sort(key=lambda l: l['n'])
    def L(sheet, r):
        b, n = _i(r['Sách'], at(sheet, r)), _i(r['Bài'], at(sheet, r))
        assert b in books and any(l['n'] == n for l in books[b]['lessons']), f'{at(sheet, r)}: không có bài {n} của sách {b} ở sheet Bài học'
        return _lesson(books, b, n)
    # từ vựng: STT liền 1..n trong mỗi bài
    by = {}
    for r in S['Từ vựng']:
        stt = _i(r['STT'], at('Từ vựng', r)); l = L('Từ vựng', r)
        assert stt not in by.setdefault(id(l), {}), f'{at("Từ vựng", r)}: trùng STT {stt} trong bài'
        hz, py, vi = _s(r['Chữ Hán']), _s(r['Pinyin']), _s(r['Nghĩa Việt'])
        assert hz and py and vi, f'{at("Từ vựng", r)}: thiếu Chữ Hán / Pinyin / Nghĩa Việt'
        assert '|' not in hz + py + vi, f'{at("Từ vựng", r)}: không dùng dấu |'
        en = _s(r.get('Nghĩa Anh')); assert '|' not in en, f'{at("Từ vựng", r)}: không dùng dấu |'
        by[id(l)][stt] = ([hz, py, vi, en, 1] if _s(r['Ẩn']) else [hz, py, vi, en], l, _s(r.get('Trùng với')))
    for d in by.values():
        ks = sorted(d); l = d[ks[0]][1]
        assert ks == list(range(1, len(ks) + 1)), f'Sách {next(b["id"] for b in books.values() if l in b["lessons"])} bài {l["n"]}: STT phải liền 1..{len(ks)}, đang thiếu {sorted(set(range(1, ks[-1] + 1)) - set(ks))}'
        l['words'] = [d[k][0] for k in ks]
        l['dup'] = {k - 1: d[k][2] for k in ks if d[k][2]}   # cột "Trùng với" (tay): '-' = tách riêng, hoặc ID từ gốc
    # bài đọc
    grp = {}
    for r in S['Bài đọc']:
        l = L('Bài đọc', r); grp.setdefault((id(l), _i(r['Mục'], at('Bài đọc', r))), (l, []))[1].append(r)
    for (_, m), (l, rs) in sorted(grp.items(), key=lambda x: x[0][1]):
        rs.sort(key=lambda r: _i(r['Dòng'], at('Bài đọc', r)))
        h = next((r for r in rs if _s(r['Mã nghe'])), None); assert h, f'{at("Bài đọc", rs[0])}: mục {m} thiếu Mã nghe'
        rd = {'id': _s(h['Mã nghe']), 'kind': _s(h['Loại']), 'title': _s(h['Tên chữ Hán']), 'titleVi': _s(h['Tên tiếng Việt']),
              'lines': [[_s(r['Người nói']), _s(r['Chữ Hán']), _s(r['Pinyin']), _s(r['Nghĩa Việt'])] for r in rs if _s(r['Chữ Hán'])]}
        l.setdefault('readings', []).append((m, rd))
    # bài tập + bài tập ngữ pháp
    for sheet, key in (('Bài tập', 'exercises'), ('BT ngữ pháp', 'gex')):
        grp = {}
        for r in S[sheet]:
            l = L(sheet, r); grp.setdefault((id(l), _i(r['BT'], at(sheet, r))), (l, []))[1].append(r)
        for (_, bt), (l, rs) in sorted(grp.items(), key=lambda x: x[0][1]):
            rs.sort(key=lambda r: _i(r['Dòng'], at(sheet, r)))
            h = next((r for r in rs if _s(r['Loại'])), None); assert h, f'{at(sheet, rs[0])}: BT {bt} thiếu Loại'
            kind = _s(h['Loại']); assert kind in (('tone', 'chon', 'sapxep', 'theo') if sheet == 'Bài tập' else ('chon', 'sapxep')), f'{at(sheet, h)}: Loại lạ "{kind}"'
            b = next(x['id'] for x in books.values() if l in x['lessons'])
            e = {'id': f'{"" if sheet == "Bài tập" else "g"}{b}-{l["n"]}-{bt}', 'audio': _s(h.get('Mã nghe')) if sheet == 'Bài tập' else '', 'kind': kind,
                 'title': _s(h['Tiêu đề']), 'help': _s(h['Hướng dẫn']), 'opts': [], 'text': [], 'script': [], 'items': []}
            for r in rs:
                t, c = _s(r['Kiểu dòng']) or 'câu', [_s(r['Cột 1']), _s(r['Cột 2']), _s(r['Cột 3'])]
                try:
                    if t == 'opts': e['opts'] = c[0].split(';')
                    elif t == 'text': e['text'].append(c[0])
                    elif t == 'lời thoại': e['script'].append(c[:2] if c[1] else c[:1])
                    elif t == 'câu': e['items'].append(_ex_row(kind, c if kind in ('chon', 'theo') else c[:2], e['opts']))
                    else: raise AssertionError(f'Kiểu dòng lạ "{t}"')
                except AssertionError as x: raise AssertionError(f'{at(sheet, r)}: {x}')
            l.setdefault(key, []).append((bt, e))
    # ngữ pháp
    grp = {}
    for r in S['Ngữ pháp']:
        l = L('Ngữ pháp', r); grp.setdefault((id(l), _i(r['Điểm'], at('Ngữ pháp', r))), (l, []))[1].append(r)
    for (_, k), (l, rs) in sorted(grp.items(), key=lambda x: x[0][1]):
        rs.sort(key=lambda r: _i(r['Dòng'], at('Ngữ pháp', r)))
        h = next((r for r in rs if _s(r['Tên chữ Hán'])), rs[0])
        g = {'title': _s(h['Tên chữ Hán']), 'vi': _s(h['Tên tiếng Việt']), 'formula': [], 'notes': [], 'tips': [], 'ex': []}
        for r in rs:
            t, c = _s(r['Kiểu dòng']), [_s(r['Cột 1']), _s(r['Cột 2']), _s(r['Cột 3'])]
            dst = {'công thức': 'formula', 'giải thích': 'notes', 'lưu ý': 'tips'}.get(t)
            if dst: g[dst].append(c[0])
            elif t == 'ví dụ': g['ex'].append(c)
            else: raise AssertionError(f'{at("Ngữ pháp", r)}: Kiểu dòng lạ "{t}"')
        l.setdefault('grammar', []).append((k, g))
    for b in books.values():
        for l in b['lessons']:
            for key in ('readings', 'exercises', 'gex', 'grammar'):
                if key in l: l[key] = [x for _, x in sorted(l[key], key=lambda t: t[0])]
    return books

def keep_cols(path=XLSX):   # cột nhập tay cần giữ khi ghi lại file
    if not os.path.exists(path): return {}
    S = read_sheets(path); out = {}
    for name, rows in S.items():
        cols = [c for c in ('Đã rà', 'Ghi chú', 'Nghĩa Anh', 'Trùng với') if c in SHEETS[name][0]]
        for r in rows:
            v = {c: r.get(c) for c in cols if r.get(c) not in (None, '')}
            if v: out.setdefault(name, {})[_key(name, r)] = v
    return out

if __name__ == '__main__':
    cmd = sys.argv[1] if len(sys.argv) > 1 else ''
    if cmd == 'tao-tu-txt':
        fs = sorted(glob.glob(os.path.join(ROOT, 'data', '*.txt'))) + sorted(glob.glob(os.path.join(ROOT, 'data', 'bai_doc', '*.txt'))) + \
             sorted(glob.glob(os.path.join(ROOT, 'data', 'bai_tap', '*.txt'))) + sorted(glob.glob(os.path.join(ROOT, 'data', 'ngu_phap', '*.txt')))
        write_xlsx(load_txt(fs)); print('Đã tạo', XLSX)
    elif cmd == 'nhap' and len(sys.argv) > 2:
        kp = keep_cols(); books = load_xlsx()
        load_txt(sys.argv[2:], books); write_xlsx(books, keep=kp); print('Đã nhập vào', XLSX)
    else:
        print(__doc__)
