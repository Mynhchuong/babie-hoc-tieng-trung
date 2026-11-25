#!/usr/bin/env python3
"""Cắt giọng đọc thật của TỪNG TỪ từ track Từ vựng của sách (01-02 = Từ vựng I, 01-04 = Từ vựng II…) → audio/w<ID từ>.mp3
Chạy:  python3 cat_tu_audio.py "<thư mục file nghe 課本: 01-02.mp3 …>" 3        (3 = ID sách 當代中文課程 1 trong data/)
Track đọc theo nhịp: "生詞一" … rồi mỗi từ = [số thứ tự] nghỉ ngắn (~0,8s) [từ] nghỉ dài (~2,2s).
→ đoạn tiếng có khoảng nghỉ dài phía sau là TỪ (bỏ đoạn đầu = tên mục). Từ của track 02 + 04 khớp đúng thứ tự từ trong data/ của bài;
nếu tổng số đoạn ≠ số từ của bài thì BỎ QUA bài đó (không đoán bừa). Cần ffmpeg. File nghe có bản quyền → audio/ nằm trong .gitignore.
"""
import sys, os, re, glob, subprocess
src, book = sys.argv[1], sys.argv[2]
ROOT = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(ROOT, 'audio')

def segs(f):   # các đoạn có tiếng (giữa các khoảng lặng ≥0,3s dưới -35dB), gộp đoạn cách nhau <0,6s (cùng 1 từ)
    err = subprocess.run(['ffmpeg', '-hide_banner', '-i', f, '-af', 'silencedetect=noise=-35dB:d=0.3', '-f', 'null', '-'], capture_output=True, text=True).stderr
    dur = float(subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f], capture_output=True, text=True).stdout)
    st = [float(x) for x in re.findall(r'silence_start: ([\d.]+)', err)]; en = [float(x) for x in re.findall(r'silence_end: ([\d.]+)', err)]
    sp, prev = [], 0.0
    for s, e in zip(st, en + [dur]):
        if s - prev > 0.05: sp.append([prev, s])
        prev = e
    if len(en) == len(st) and dur - prev > 0.05: sp.append([prev, dur])
    out = []
    for a, b in sp:
        if out and a - out[-1][1] < 0.6: out[-1][1] = b
        else: out.append([a, b])
    return out

def words(f):
    sp = segs(f)
    return [(a, b) for i, (a, b) in enumerate(sp) if i > 0 and (sp[i + 1][0] - b if i + 1 < len(sp) else 9) >= 1.4][1:]   # [1:] bỏ "一/二" của tên mục

lessons, cur = {}, None
for f in glob.glob(os.path.join(ROOT, 'data', f'sach{book}_*.txt')):
    for line in open(f, encoding='utf-8'):
        line = line.rstrip('\n')
        if line.startswith('#'): cur = int(line[1:].split('|')[1]); lessons[cur] = 0
        elif cur and '|' in line and not line.startswith('//'): lessons[cur] += 1
n = tot = 0
for L, cnt in sorted(lessons.items()):
    ws = []
    for t in (2, 4):
        f = os.path.join(src, f'{L:02d}-{t:02d}.mp3')
        if os.path.exists(f): ws += [(f, a, b) for a, b in words(f)]
    if len(ws) != cnt:
        print(f'Bài {L}: tách được {len(ws)} đoạn nhưng bài có {cnt} từ → bỏ qua'); continue
    for i, (f, a, b) in enumerate(ws):
        o = os.path.join(OUT, f'w{book}-{L}-{i}.mp3')
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-ss', f'{max(0, a - 0.08):.2f}', '-to', f'{b + 0.18:.2f}', '-i', f,
                        '-vn', '-map_metadata', '-1', '-ac', '1', '-ar', '22050', '-b:a', '40k', '-codec:a', 'libmp3lame', o], check=True)
        n += 1; tot += os.path.getsize(o)
print(f'Xong {n} từ, {tot / 1e6:.1f} MB -> {OUT}')
