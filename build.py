#!/usr/bin/env python3
"""Build bộ cài 'Halken nhắc Babie học tiếng Trung'.
Chạy:  python3 build.py
Kết quả: dist/Babie_hoc_tieng_Trung.zip  (gửi file này cho bồ, bồ bấm đúp file bên trong là cập nhật)
"""
import json, os, glob, shutil, base64, textwrap, zipfile, io, re, time, hashlib

ROOT = os.path.dirname(os.path.abspath(__file__))
DIST = os.path.join(ROOT, 'dist')

# ---- 1. Dữ liệu học: data/du_lieu.xlsx (NGUỒN CHÍNH — từ vựng, bài đọc, bài tập, ngữ pháp; xem sheet "Hướng dẫn" và du_lieu.py) ----
from du_lieu import load_xlsx, dup_alias
try:
    books = load_xlsx()
    alias = dup_alias(books)   # từ trùng cùng nghĩa → dùng chung tiến độ (xem du_lieu.dup_alias)
except AssertionError as e:
    raise SystemExit(f'❌ Lỗi trong data/du_lieu.xlsx: {e}')
n_read = sum(len(l.get('readings', [])) for b in books.values() for l in b['lessons'])
n_ex = sum(len(l.get('exercises', [])) for b in books.values() for l in b['lessons'])
n_gr = sum(len(l.get('grammar', [])) for b in books.values() for l in b['lessons'])
# Ảnh bìa thật (nếu có): bia/bia_<ID sách>.jpg -> nhúng base64 vào trang; không có thì app tự vẽ bìa. Tạo bằng: python3 tao_bia.py
for k, bk in books.items():
    p = os.path.join(ROOT, 'bia', f'bia_{k}.jpg')
    if os.path.exists(p):
        bk['cover'] = 'data:image/jpeg;base64,' + base64.b64encode(open(p, 'rb').read()).decode()
for b in books.values():
    for l in b['lessons']: l.pop('dup', None)
data = {'books': [books[k] for k in sorted(books, key=lambda k: (books[k].pop('order'), k))], 'alias': alias}   # thứ tự hiện: cột "Thứ tự hiện" ở sheet Sách
total = sum(len(l['words']) for b in data['books'] for l in b['lessons'])
# giọng thật từng từ (cat_tu_audio.py → audio/w<ID từ>.mp3): app phát file này trước, thiếu mới dùng giọng máy
data['wa'] = sorted(os.path.basename(f)[1:-4] for f in glob.glob(os.path.join(ROOT, 'audio', 'w*-*-*.mp3')))
print(f'Giọng thật từng từ: {len(data["wa"])} từ')

# ---- TOCFL: gắn cấp cho từng từ theo danh sách 華語八千詞 (data/tocfl/tocfl_202307.txt) ----
# data['toc'] = {'n': [số từ mỗi cấp], 'w': {id từ: [cấp, số thứ tự mục TOCFL]}} · cấp 0..6 = 準備1, 準備2, A1, A2, B1, B2, C
from du_lieu import tocfl_index, tocfl_of
toc_n, toc_of = tocfl_index()
if toc_n:
    tw = {}
    for b in data['books']:
        for l in b['lessons']:
            for j, w in enumerate(l['words']):
                hit = tocfl_of(w[0], toc_of)
                if hit: tw[f"{b['id']}-{l['n']}-{j}"] = list(hit)
    data['toc'] = {'n': toc_n, 'w': tw}
    print(f'TOCFL: {len(tw)}/{total} từ của app có trong danh sách 8000 từ')
print(f'{len(data["books"])} cuốn, {total} từ, {n_read} bài đọc, {n_ex} bài tập, {n_gr} điểm ngữ pháp')

# ---- 2. Tạo trang HTML ----
# src/template.html chỉ là khung; CSS/JS/icon nằm file riêng, build nhúng lại thành 1 file chạy offline.
# Thứ tự file = thứ tự tên (00_, 01_, ...) vì JS dùng biến toàn cục và CSS phụ thuộc thứ tự.
def read_all(sub, ext):
    files = sorted(glob.glob(os.path.join(ROOT, 'src', sub, '*.' + ext)))
    return ''.join(open(f, encoding='utf8').read() for f in files)

html = open(os.path.join(ROOT, 'src', 'template.html'), encoding='utf8').read()
html = html.replace('/*__CSS__*/\n', read_all('css', 'css'))
html = html.replace('<!--__ICONS__-->\n', open(os.path.join(ROOT, 'src', 'icons.svg'), encoding='utf8').read())
html = html.replace('/*__JS__*/\n', read_all('js', 'js'))
html = html.replace('/*__DATA__*/null', json.dumps(data, ensure_ascii=False))
cfg_path = os.path.join(ROOT, 'config.json')
cfg = json.load(open(cfg_path, encoding='utf8')) if os.path.exists(cfg_path) else {}
# config.local.json (nằm trong .gitignore) ghi đè config.json: để giá trị bí mật (duel_room…) chỉ nằm trên máy, không lên repo công khai
_loc = os.path.join(ROOT, 'config.local.json')
if os.path.exists(_loc):
    cfg.update({k: v for k, v in json.load(open(_loc, encoding='utf8')).items() if v not in ('', None)})
VER = time.strftime('%Y%m%d-%H%M%S')
html = html.replace("/*__VER__*/'dev'", json.dumps(VER))
# Địa chỉ nơi đặt bản cập nhật (config.json "update_url"); để trống = chưa bật tự cập nhật
update_url = cfg.get('update_url', '').strip().rstrip('/')
html = html.replace("/*__UPDATE__*/''", json.dumps(update_url))
# Ghi chú "có gì mới" của bản này (file thay_doi.txt ở gốc repo, dòng đầu tiên) — hiện 1 dòng sau khi app tự cập nhật
notes = ''
if os.path.exists(os.path.join(ROOT, 'thay_doi.txt')):
    notes = next((l.strip() for l in open(os.path.join(ROOT, 'thay_doi.txt'), encoding='utf8') if l.strip() and not l.startswith('#')), '')[:160]
goiy_f = os.path.join(ROOT, 'data', 'tu_dien', 'goi_y.tsv')   # từ điển gợi ý cho "＋ Thêm từ" (cong_cu/tao_goi_y.py)
html = html.replace("/*__GOIY__*/''", json.dumps(open(goiy_f, encoding='utf-8').read() if os.path.exists(goiy_f) else '', ensure_ascii=False))
html = html.replace("/*__NOTES__*/''", json.dumps(notes, ensure_ascii=False))
report_url = cfg.get('report_url', '').strip()
html = html.replace("/*__REPORT__*/''", json.dumps(report_url))
# Thi đua 1–1 (Firebase Realtime Database): config.json duel_url + duel_room; để trống = tắt tính năng
duel = {'url': cfg.get('duel_url', '').strip(), 'room': cfg.get('duel_room', '').strip()}
html = html.replace("/*__DUEL__*/{url:'',room:''}", json.dumps(duel))
print('Tự cập nhật:', 'BẬT -> ' + update_url if update_url else 'TẮT (chưa điền update_url trong config.json)')
print('Thi đua 1–1:', 'BẬT' if duel['url'] and duel['room'] else 'TẮT (chưa điền duel_url / duel_room trong config.json)')
print('Báo cáo email:', 'BẬT -> ' + report_url[:60] + '...' if report_url else 'TẮT (chưa điền report_url trong config.json)')

# ---- 3. Gói payload ----
# File nghe của bài đọc: audio/01-1-1.mp3 ... (mp3/m4a/wav/ogg) -> chép vào bộ cài và dist/audio
AUDIO = sorted(f for f in glob.glob(os.path.join(ROOT, 'audio', '*')) if f.lower().endswith(('.mp3', '.m4a', '.wav', '.ogg')))
AUDIO_ALL = AUDIO
AUDIO = [f for f in AUDIO if not os.path.basename(f).startswith('d1b-')]   # file nghe sách bài tập (d1b-…): chỉ qua kênh cập nhật/web, không đóng vào bộ cài
print(f'File nghe: {len(AUDIO_ALL)} (đóng vào bộ cài: {len(AUDIO)}; còn lại tải qua bộ cập nhật)')
buf = io.BytesIO()
with zipfile.ZipFile(buf, 'w', zipfile.ZIP_DEFLATED) as z:
    z.writestr('On_Tieng_Trung/On_Tieng_Trung.html', html)
    z.write(os.path.join(ROOT, 'windows', 'Doi_gio_nhac_hoc.bat'), 'On_Tieng_Trung/Doi_gio_nhac_hoc.bat')
    for f in glob.glob(os.path.join(ROOT, 'windows', 'he_thong', '*')):
        if os.path.basename(f) != 'che_do.txt':
            z.write(f, 'On_Tieng_Trung/he_thong/' + os.path.basename(f))
    z.writestr('On_Tieng_Trung/he_thong/cap_nhat.json', json.dumps({'url': update_url}))
    for f in AUDIO:
        z.write(f, 'On_Tieng_Trung/audio/' + os.path.basename(f))
    for b in data['books']:
        for l in b['lessons']:
            txt = '\n'.join(f'{h} ({p})\t{v}' for h, p, v, *_ in l['words'] if not (len(_) > 1 and _[1]))
            z.writestr(f"On_Tieng_Trung/Quizlet_Sach{b['id']}/Bai_{l['n']:02d}.txt", '﻿' + txt)

# ---- 4. Bộ cài 1 file (.bat tự giải nén) ----
head = open(os.path.join(ROOT, 'windows', 'installer_head.bat'), encoding='ascii').read()
b64 = base64.b64encode(buf.getvalue()).decode()
bat = head.replace('\r\n', '\n').replace('\n', '\r\n') + '\r\n'.join(textwrap.wrap(b64, 1000)) + '\r\n'

os.makedirs(DIST, exist_ok=True)
with open(os.path.join(DIST, 'On_Tieng_Trung.html'), 'w', encoding='utf8') as f:
    f.write(html)
shutil.rmtree(os.path.join(DIST, 'audio'), ignore_errors=True)
if AUDIO_ALL:
    os.makedirs(os.path.join(DIST, 'audio'))
    for f in AUDIO_ALL:
        shutil.copy(f, os.path.join(DIST, 'audio'))
# Gói cập nhật: đẩy NGUYÊN thư mục dist/update lên nơi đặt update_url (GitHub Pages / Cloudflare Pages…)
UPD = os.path.join(DIST, 'update')
shutil.rmtree(UPD, ignore_errors=True)
os.makedirs(os.path.join(UPD, 'audio'))
def _sha(path):
    h = hashlib.sha256()
    with open(path, 'rb') as fh:
        for chunk in iter(lambda: fh.read(1 << 20), b''):
            h.update(chunk)
    return h.hexdigest().upper()
with open(os.path.join(UPD, 'On_Tieng_Trung.html'), 'w', encoding='utf8') as f:
    f.write(html)
man_files = [{'p': 'On_Tieng_Trung.html', 'h': _sha(os.path.join(UPD, 'On_Tieng_Trung.html')), 's': os.path.getsize(os.path.join(UPD, 'On_Tieng_Trung.html'))}]
for f in AUDIO_ALL:
    shutil.copy(f, os.path.join(UPD, 'audio'))
    q = os.path.join(UPD, 'audio', os.path.basename(f))
    man_files.append({'p': 'audio/' + os.path.basename(f), 'h': _sha(q), 's': os.path.getsize(q)})
with open(os.path.join(UPD, 'manifest.json'), 'w', encoding='utf8') as f:   # không BOM
    json.dump({'ver': VER, 'files': man_files}, f, ensure_ascii=False, indent=1)
with open(os.path.join(UPD, '_headers'), 'w', encoding='ascii') as f:       # cho phép app (mở từ file) hỏi phiên bản mới
    f.write('/*\n  Access-Control-Allow-Origin: *\n  Cache-Control: no-cache\n')
open(os.path.join(UPD, '.nojekyll'), 'w').close()
print(f'Gói cập nhật: dist/update ({len(man_files)} file, bản {VER})')
with zipfile.ZipFile(os.path.join(DIST, 'Babie_hoc_tieng_Trung.zip'), 'w', zipfile.ZIP_DEFLATED) as z:
    z.writestr('BAM_DUP_VAO_DAY_DE_CAI.bat', bat)
print('Xong ->', os.path.join(DIST, 'Babie_hoc_tieng_Trung.zip'))
print('Xem thử trên Mac: open dist/On_Tieng_Trung.html')
