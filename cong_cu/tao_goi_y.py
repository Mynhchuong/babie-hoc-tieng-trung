#!/usr/bin/env python3
"""Tạo từ điển gợi ý cho chức năng "＋ Thêm từ" trong app → data/tu_dien/goi_y.tsv (build nhúng vào trang).
Chạy:  python3 cong_cu/tao_goi_y.py      (cần ~/.cache/cedict_ts.u8.gz — tự tải bởi cong_cu/nghia_anh_cedict.py)
Mỗi dòng: chữ Hán \t pinyin (cách đọc Đài Loan của TOCFL nếu có) \t nghĩa Anh ngắn. Gồm: 8000 từ TOCFL + từng chữ lẻ xuất hiện trong đó
(để ghép pinyin cho từ lạ). Nghĩa Anh lấy từ CC-CEDICT (CC BY-SA 4.0) — file này vì thế cũng theo CC BY-SA 4.0."""
import os, re, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import du_lieu as D
import nghia_anh_cedict as N

def num2mark(p):   # "xue2 sheng1" -> "xuésheng" (đánh dấu theo luật a/e > ou > nguyên âm cuối)
    M = {'a': 'āáǎà', 'e': 'ēéěè', 'i': 'īíǐì', 'o': 'ōóǒò', 'u': 'ūúǔù', 'v': 'ǖǘǚǜ'}
    out = []
    for s in p.lower().replace('u:', 'v').split():
        m = re.match(r'([a-z]+)([1-5])?$', s)
        if not m: return ''
        syl, t = m.group(1), int(m.group(2) or 5)
        if t < 5:
            i = syl.find('a') if 'a' in syl else syl.find('e') if 'e' in syl else syl.find('o') + 1 if 'ou' in syl else max(syl.rfind(c) for c in 'iouv')
            if i >= 0: syl = syl[:i] + M[syl[i]][t - 1] + syl[i + 1:]
        out.append(syl.replace('v', 'ü'))
    return ''.join(out)

if __name__ == '__main__':
    ced = N.load()
    rows, seen = [], set()
    tf = os.path.join(D.ROOT, 'data', 'tocfl', 'tocfl_202307.txt')
    chars = set()
    for line in open(tf, encoding='utf-8'):
        if line.startswith('//') or not line.strip(): continue
        _lv, hz, py = line.rstrip('\n').split('|')
        for f in sorted(D.hz_forms(hz), key=len, reverse=True):
            if f in seen: continue
            seen.add(f); chars |= set(f)
            rows.append((f, py.split('/')[0].strip(), N.find(ced, f, py)))
    for c in sorted(chars - seen):   # chữ lẻ chưa có: lấy cách đọc đầu tiên trong CEDICT
        e = ced.get(c)
        if e: rows.append((c, num2mark(e[0][0]), N.gloss(e[0][1]))); seen.add(c)
    out = os.path.join(D.ROOT, 'data', 'tu_dien', 'goi_y.tsv')
    with open(out, 'w', encoding='utf-8') as f:
        f.write('# Từ điển gợi ý cho "＋ Thêm từ": TOCFL 華語八千詞 (pinyin Đài Loan) + nghĩa Anh CC-CEDICT (CC BY-SA 4.0, mdbg.net). Tạo bằng cong_cu/tao_goi_y.py\n')
        for r in rows: f.write('\t'.join(x.replace('\t', ' ') for x in r) + '\n')
    print(f'{len(rows)} mục -> {out} ({os.path.getsize(out) // 1024} KB)')
