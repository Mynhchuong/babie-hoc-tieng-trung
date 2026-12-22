#!/usr/bin/env python3
"""Điền cột "Nghĩa Anh" (ô đang TRỐNG) của data/du_lieu.xlsx từ từ điển mở CC-CEDICT (CC BY-SA 4.0, mdbg.net).
Chạy:  python3 cong_cu/nghia_anh_cedict.py [--lam-lai]   (đóng Excel trước; tự tải từ điển vào ~/.cache lần đầu)
  Ô nào lấy từ CEDICT được ghi "Anh: CEDICT" ở cột Ghi chú — sửa nghĩa theo sách thì xoá chữ đó đi để lần sau không bị ghi đè.
Nghĩa lấy từ điển là nghĩa chung, có thể khác nghĩa sách dùng → ưu tiên sửa theo sách khi rà (cột Đã rà)."""
import os, re, sys, gzip, unicodedata, urllib.request
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
import du_lieu as D
URL = 'https://www.mdbg.net/chinese/export/cedict/cedict_1_0_ts_utf-8_mdbg.txt.gz'
CACHE = os.path.expanduser('~/.cache/cedict_ts.u8.gz')

def load():
    if not os.path.exists(CACHE):
        os.makedirs(os.path.dirname(CACHE), exist_ok=True); print('Đang tải CC-CEDICT…'); urllib.request.urlretrieve(URL, CACHE)
    d = {}
    for line in gzip.open(CACHE, 'rt', encoding='utf-8'):
        m = re.match(r'(\S+) \S+ \[([^\]]+)\] /(.+)/$', line)
        if m: d.setdefault(m.group(1), []).append((m.group(2).lower(), m.group(3).split('/')))
    return d

TONE = {c: (b, t) for b, cs in {'a': 'āáǎà', 'e': 'ēéěè', 'i': 'īíǐì', 'o': 'ōóǒò', 'u': 'ūúǔù', 'ü': 'ǖǘǚǜ'}.items() for t, c in enumerate(cs, 1)}
def py_num(py):   # "xuéshēng" -> ("xueshengs", tones) để so: chữ không dấu + chuỗi thanh
    letters, tones = '', ''
    for c in py.lower():
        if c in TONE: letters += TONE[c][0]; tones += str(TONE[c][1])
        elif c.isalpha() or c == 'ü': letters += c
    return letters.replace('ü', 'v').replace('u:', 'v'), tones
def ced_num(p):   # "xue2 sheng5" -> ("xuesheng", "2") (thanh nhẹ 5 bỏ)
    letters = re.sub(r'[\d\s·,]', '', p).replace('u:', 'v'); tones = ''.join(t for t in re.findall(r'\d', p) if t != '5')
    return letters, tones

BAD = re.compile(r'^(variant of|old variant|archaic variant|erhua variant|see also|see (?=[^\x00-\x7f])|surname |CL:|Japanese variant|abbr\. for|used in|\(old\)|\(archaic\)|\(dialect\))', re.I)
RUDE = re.compile(r'slang|vulgar|lewd|porn|prostitut|homosexual|obscene|derog|offensive', re.I)   # app cho người học → bỏ nghĩa tục/lóng của từ điển
def gloss(senses, n=3):
    out = []
    for s in senses:
        s = re.sub(r'\|[^\[\s,;)]+', '', s)   # bỏ chữ giản thể "繁|简[...]" (KHÔNG ăn lố dấu ")" và pinyin)
        s = re.sub(r'\s*\[[^\]]*\]', '', s)   # bỏ chú pinyin
        s = re.sub(r'\s*\(?CL:[^)]*\)?', '', s).strip()   # bỏ lượng từ (CL:...)
        if not s or BAD.match(s) or RUDE.search(s): continue
        if len(s) > 45: s = re.sub(r'\s+', ' ', re.sub(r'\([^)]*\)', '', s)).strip(' ;,')   # nghĩa dài: bỏ phần giải thích trong ngoặc
        if len(s) > 45: s = s.split(';')[0].strip()
        if not s or len(s) > 60: continue
        for part in (x.strip() for x in s.split(';') if not RUDE.search(x)):   # gom từng nghĩa nhỏ tới ~50 ký tự cho gọn như bảng từ của sách
            if part and part not in out and (not out or len('; '.join(out + [part])) <= 50): out.append(part)
        if len('; '.join(out)) >= 40: break
    return '; '.join(out)

def find(d, hz, py):
    forms = sorted(D.hz_forms(hz), key=len, reverse=True)
    pl, pt = py_num(re.split(r'/', re.sub(r'[（(][^）)]*[）)]', '', py))[0])
    best = None
    for f in forms:
        for cp, senses in d.get(f, []):
            cl, ct = ced_num(cp); g = gloss(senses)
            if not g: continue
            score = (cl == pl) * 2 + (ct == pt)
            if cl == pl and (best is None or score > best[0]): best = (score, g)
        if best: return best[1]
    for f in forms:   # pinyin khác hẳn (VD tên riêng) → lấy mục đầu tiên có nghĩa
        for cp, senses in d.get(f, []):
            g = gloss(senses)
            if g: return g
    return ''

if __name__ == '__main__':
    d = load(); redo = '--lam-lai' in sys.argv   # --lam-lai: lấy lại các ô đã điền từ CEDICT (ô sửa tay không đụng)
    from openpyxl import load_workbook
    wb = load_workbook(D.XLSX); ws = wb['Từ vựng']; h = [c.value for c in ws[1]]
    C = {k: h.index(k) + 1 for k in ('Sách', 'Chữ Hán', 'Pinyin', 'Nghĩa Anh', 'Ghi chú')}
    n = miss = 0; misses = []
    for r in range(2, ws.max_row + 1):
        hz, py = str(ws.cell(r, C['Chữ Hán']).value or ''), str(ws.cell(r, C['Pinyin']).value or '')
        if redo and 'Anh: CEDICT' in str(ws.cell(r, C['Ghi chú']).value or ''): ws.cell(r, C['Nghĩa Anh']).value = None
        if not hz or ws.cell(r, C['Nghĩa Anh']).value: continue
        g = find(d, hz, py)
        if g:
            ws.cell(r, C['Nghĩa Anh']).value = g; n += 1
            note = str(ws.cell(r, C['Ghi chú']).value or '')
            if 'Anh: CEDICT' not in note: ws.cell(r, C['Ghi chú']).value = (note + ' · ' if note else '') + 'Anh: CEDICT'
        else: miss += 1; misses.append(hz)
    try: wb.save(D.XLSX)
    except PermissionError: sys.exit('❌ Đóng file du_lieu.xlsx trong Excel rồi chạy lại.')
    print(f'Điền {n} nghĩa Anh từ CC-CEDICT · không tìm thấy {miss}: {" ".join(misses[:60])}')
