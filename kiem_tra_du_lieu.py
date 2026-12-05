#!/usr/bin/env python3
"""Rà dữ liệu trong data/du_lieu.xlsx rồi điền các cột tự động của sheet "Từ vựng" (TOCFL · Giọng thật · Cảnh báo)
và sheet "Rà soát" (tổng hợp). Chạy:  python3 kiem_tra_du_lieu.py      (đóng file Excel trước khi chạy)
Cảnh báo chỉ là gợi ý để người biết tiếng Trung xem lại, không chặn build."""
import os, re, sys, unicodedata
from collections import defaultdict
import du_lieu as D

# --- tách pinyin thành âm tiết (để so số âm tiết với số chữ Hán) ---
INI = ['', 'b', 'p', 'm', 'f', 'd', 't', 'n', 'l', 'g', 'k', 'h', 'j', 'q', 'x', 'zh', 'ch', 'sh', 'r', 'z', 'c', 's', 'y', 'w']
FIN = ['a', 'o', 'e', 'i', 'u', 'v', 'ai', 'ei', 'ui', 'ao', 'ou', 'iu', 'ie', 've', 'er', 'an', 'en', 'in', 'un', 'vn', 'ang', 'eng', 'ing', 'ong',
       'ia', 'iao', 'ian', 'iang', 'iong', 'ua', 'uo', 'uai', 'uan', 'uang', 'ue', 'van', 'io', 'm', 'n', 'ng']
SYL = {i + f for i in INI for f in FIN}
TW_OK = set('台游晒托污着')   # chữ Đài Loan vẫn dùng (OpenCC hay coi là giản thể)
TONED = set('āáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ')

def _plain(s):   # bỏ dấu thanh, ü -> v
    s = s.lower().replace('ü', 'v').replace('u:', 'v')
    return ''.join(c for c in unicodedata.normalize('NFD', s) if unicodedata.category(c) != 'Mn').replace('ü', 'v')

def segs(chunk):
    """mọi cách tách 1 cụm pinyin viết liền thành âm tiết (mỗi âm tiết tối đa 1 dấu thanh; cho phép đuôi r) -> list các list âm tiết"""
    tone = [c in TONED for c in chunk]; p = _plain(chunk)
    if len(p) != len(chunk) or not re.fullmatch(r'[a-z]+', p): return None
    if p == 'r': return [[]]   # "(r)" đứng riêng = đuôi nhi hoá, không thêm âm tiết
    memo = {}
    def go(i):
        if i == len(p): return [[]]
        if i in memo: return memo[i]
        res = []
        for j in range(min(len(p), i + 7), i, -1):   # âm tiết dài trước → cách tách tự nhiên không bị cắt mất
            if sum(tone[i:j]) > 1: continue
            s = p[i:j]
            if s in SYL or (s.endswith('r') and s[:-1] in SYL):
                res += [[s] + rest for rest in go(j)]
        memo[i] = res[:50]; return memo[i]
    return go(0)

def py_segs(py):   # mọi cách tách cả chuỗi pinyin; None nếu có cụm không đọc được
    tot = [[]]
    for ch in re.split(r"[\s'’\-,，、。.!?！？]+", py.strip()):
        if not ch: continue
        sg = segs(ch)
        if not sg: return None
        tot = [a + [None] + b for a in tot for b in sg][:200]   # None = ranh giới cụm (dấu cách / dấu ')
    return tot

def variants(s):   # "yǒu (yì)diǎn" -> có / không phần trong ngoặc; "nǎ / něi" -> từng cách
    out = set()
    for x in s.split('/'):
        out.add(re.sub(r'[（(][^）)]*[）)]', '', x).strip()); out.add(re.sub(r'[（）()]', '', x).strip())
    return {x for x in out if x}

def check_word(hz, py):
    """-> danh sách cảnh báo về pinyin của 1 từ"""
    if re.search(r'[A-Za-z0-9]', hz): return []
    want = set()
    for h in variants(hz):
        c = re.sub(r'[^\u3400-\u9fff]', '', h); want |= {len(c), len(c) - c.count('兒')}
    have, ok = set(), []
    for v in variants(py):
        sg = py_segs(v)
        if sg is None: return [f'pinyin có âm tiết không đọc được: "{v}"']
        for x in sg:
            n = sum(1 for t in x if t); have.add(n)
            if n in want: ok.append(x)
    if not ok: return [f'số âm tiết pinyin ({"/".join(map(str, sorted(have)))}) khác số chữ Hán ({"/".join(map(str, sorted(want)))})']
    # thiếu dấu ': mọi cách tách đúng số chữ đều có âm tiết bắt đầu bằng a/e/o nằm ngay sau âm tiết khác (không có dấu cách/')
    def glued(x): return any(x[i] and x[i - 1] and x[i][0] in 'aeo' for i in range(1, len(x)))
    if all(glued(x) for x in ok): return ["thiếu dấu ' giữa 2 âm tiết (VD kěài → kě'ài)"]
    return []

def main():
    from openpyxl import load_workbook
    from openpyxl.styles import Font, PatternFill
    try:
        import opencc; s2tw = opencc.OpenCC('s2tw')
    except Exception:
        s2tw = None; print('(Chưa có thư viện opencc → bỏ qua kiểm tra chữ giản thể: pip3 install opencc-python-reimplemented)')
    books = D.load_xlsx()   # kiểm tra cấu trúc trước (STT liền, đủ cột…)
    toc_n, toc_of = D.tocfl_index()
    toc_chars = set(''.join(toc_of))
    audio = {os.path.basename(f)[1:-4] for f in os.listdir(os.path.join(D.ROOT, 'audio')) if f.startswith('w') and f.endswith('.mp3')} if os.path.isdir(os.path.join(D.ROOT, 'audio')) else set()
    words = [(b['id'], l['n'], i, w) for b in books.values() for l in b['lessons'] for i, w in enumerate(l['words'])]
    hz_audio = {w[0] for b, n, i, w in words if f'{b}-{n}-{i}' in audio}
    py_of = defaultdict(set)
    for b, n, i, w in words: py_of[w[0]].add(w[1].lower())
    alias = D.dup_alias(books); same_key = defaultdict(list)   # từ trùng: cột "Trùng (tự)"
    for b, n, i, w in words: same_key[(w[0].replace(' ', ''), D._pykey(w[1]))].append(f'{b}-{n}-{i}')
    dup_info = {}
    for ids in same_key.values():
        if len(ids) < 2: continue
        for x in ids:
            if x in alias: dup_info[x] = '= ' + alias[x]
            else:
                others = [y for y in ids if y != x and alias.get(y) != x and y not in alias]
                if others: dup_info[x] = 'khác nghĩa với ' + ', '.join(others[:3])
    warn = {}
    for b, n, i, w in words:
        ws, hz, py = [], w[0], w[1]
        ws += check_word(hz, py)
        if s2tw:
            bad = [c for c in hz if '㐀' <= c <= '鿿' and s2tw.convert(c) != c and c not in toc_chars and c not in TW_OK]   # chữ có trong TOCFL phồn thể / chữ Đài Loan vẫn dùng
            if bad: ws.append('có thể là chữ giản thể: ' + ' '.join(f'{c}→{s2tw.convert(c)}' for c in bad))
        same = lambda a, b: bool({x.replace(' ', '') for x in variants(a)} & {x.replace(' ', '') for x in variants(b)})
        other = [o for o in py_of[hz] if not same(o, py.lower())]
        if other: ws.append('chữ này có pinyin khác ở chỗ khác: ' + ' · '.join(sorted(other)))
        warn[(b, n, i + 1)] = ws
    # sắp xếp câu: các mảnh phải ghép được thành câu đúng
    ex_warn = []
    for b in books.values():
        for l in b['lessons']:
            for e in l.get('exercises', []) + l.get('gex', []):
                if e['kind'] != 'sapxep': continue
                for it in e['items']:
                    clean = lambda s: re.sub(r'[，。？！、,.?!\s「」『』：:；;]', '', s)
                    if not any(sorted(clean(it[0].replace(' ', ''))) == sorted(clean(a)) for a in it[1].split(';')):
                        ex_warn.append(f'{e["id"]}: mảnh "{it[0]}" không ghép được thành "{it[1]}"')
    # ghi vào Excel
    wb = load_workbook(D.XLSX); ws = wb['Từ vựng']; head = [c.value for c in ws[1]]
    ci = {h: head.index(h) + 1 for h in ('Sách', 'Bài', 'STT', 'Chữ Hán', 'TOCFL', 'Giọng thật', 'Cảnh báo', 'Đã rà', 'Trùng (tự)')}
    yellow = PatternFill('solid', fgColor='FFF2B3'); none = PatternFill(fill_type=None)
    n_warn = n_rev = 0
    for r in range(2, ws.max_row + 1):
        try: k = (int(ws.cell(r, ci['Sách']).value), int(ws.cell(r, ci['Bài']).value), int(ws.cell(r, ci['STT']).value))
        except (TypeError, ValueError): continue
        hz = str(ws.cell(r, ci['Chữ Hán']).value or '')
        t = D.tocfl_of(hz, toc_of)
        ws.cell(r, ci['TOCFL']).value = D.TOC_NAME[t[0]] if t else ''
        wid = f'{k[0]}-{k[1]}-{k[2] - 1}'
        ws.cell(r, ci['Giọng thật']).value = 'có' if wid in audio else ('cùng chữ' if hz in hz_audio else '')
        ws.cell(r, ci['Trùng (tự)']).value = dup_info.get(wid, '')
        msg = ' · '.join(warn.get(k, [])); c = ws.cell(r, ci['Cảnh báo']); c.value = msg; c.fill = yellow if msg else none
        n_warn += bool(msg); n_rev += bool(str(ws.cell(r, ci['Đã rà']).value or '').strip())
    # sheet tổng hợp
    if 'Rà soát' in wb.sheetnames: del wb['Rà soát']
    rs = wb.create_sheet('Rà soát', 1)
    rs.append(['Sách', 'Từ', 'Đã rà', 'Có cảnh báo', 'Có giọng thật', 'Có cấp TOCFL', 'Bài đọc', 'Bài tập', 'Điểm ngữ pháp'])
    for b in sorted(books.values(), key=lambda x: x['id']):
        ks = [(b['id'], l['n'], i + 1) for l in b['lessons'] for i in range(len(l['words']))]
        ws_ = [w for l in b['lessons'] for w in l['words']]
        rs.append([b['name'], len(ks), sum(1 for r in range(2, ws.max_row + 1) if ws.cell(r, ci['Sách']).value == b['id'] and str(ws.cell(r, ci['Đã rà']).value or '').strip()),
                   sum(1 for k in ks if warn.get(k)), sum(1 for w in ws_ if w[0] in hz_audio), sum(1 for w in ws_ if D.tocfl_of(w[0], toc_of)),
                   sum(len(l.get('readings', [])) for l in b['lessons']), sum(len(l.get('exercises', [])) for l in b['lessons']), sum(len(l.get('grammar', [])) for l in b['lessons'])])
    for c in rs[1]: c.font = Font(bold=True, color='FFFFFF'); c.fill = PatternFill('solid', fgColor='E0218A')
    if ex_warn:
        rs.append([]); rs.append(['Bài sắp xếp có vấn đề:'])
        for x in ex_warn: rs.append([x])
    for i, w in enumerate([20, 8, 8, 12, 13, 13, 9, 9, 13], 1): rs.column_dimensions[rs.cell(1, i).column_letter].width = w
    try: wb.save(D.XLSX)
    except PermissionError: sys.exit('❌ Không ghi được du_lieu.xlsx — đóng file trong Excel rồi chạy lại.')
    print(f'Từ trùng dùng chung tiến độ: {len(alias)} (cột "Trùng (tự)": "= ID gốc" / "khác nghĩa với …").')
    print(f'{len(words)} từ: {n_warn} từ có cảnh báo (tô vàng ở cột Cảnh báo), {n_rev} từ đã rà. Bài sắp xếp có vấn đề: {len(ex_warn)}. Xem sheet "Rà soát".')

if __name__ == '__main__':
    main()
