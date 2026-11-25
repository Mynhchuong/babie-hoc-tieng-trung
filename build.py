#!/usr/bin/env python3
"""Build bộ cài 'Halken nhắc Babie học tiếng Trung'.
Chạy:  python3 build.py
Kết quả: dist/Babie_hoc_tieng_Trung.zip  (gửi file này cho bồ, bồ bấm đúp file bên trong là cập nhật)
"""
import json, os, glob, shutil, base64, textwrap, zipfile, io, re, time, hashlib

ROOT = os.path.dirname(os.path.abspath(__file__))
DIST = os.path.join(ROOT, 'dist')

# ---- 1. Đọc từ vựng: mỗi file trong data/ là 1 cuốn sách ----
# Dòng "#<sách>|<bài>|<tên bài chữ Hán>|<tên bài tiếng Việt>"  rồi các dòng "chữ Hán|pinyin|nghĩa"
BOOK_NAMES = {1: ('時代華語 1', '時代華語1'), 2: ('當代中文課程 2', '當代中文2'), 3: ('當代中文課程 1', '當代中文1')}
# Thứ tự hiện trong app (ID sách giữ nguyên vì tiến độ gắn theo ID): 時代華語1 → 當代中文1 → 當代中文2
BOOK_ORDER = [1, 3, 2]
books = {}
for path in sorted(glob.glob(os.path.join(ROOT, 'data', '*.txt'))):
    cur = None
    for line in open(path, encoding='utf8'):
        line = line.strip()
        if not line or line.startswith('//'):
            continue
        if line.startswith('#'):
            b, n, t, tv = line[1:].split('|')
            b = int(b)
            name, short = BOOK_NAMES.get(b, (f'Sách {b}', f'Sách{b}'))
            bk = books.setdefault(b, {'id': b, 'name': name, 'short': short, 'lessons': []})
            cur = {'n': int(n), 'title': t, 'titleVi': tv, 'words': []}
            bk['lessons'].append(cur)
        else:
            parts = line.split('|')
            assert len(parts) == 3, f'Sai định dạng ({path}): {line}'
            cur['words'].append(parts)
# ---- 1b. Bài đọc: data/bai_doc/*.txt ----
# Dòng "@<sách>|<bài>|<mã nghe>|<loại>|<tên chữ Hán>|<tên tiếng Việt>" rồi các dòng "người nói|chữ Hán|pinyin|nghĩa"
# (người nói = '*' là chú thích hành động, để trống là bài đọc không có người nói). File nghe: audio/<mã nghe>.mp3
n_read = 0
for path in sorted(glob.glob(os.path.join(ROOT, 'data', 'bai_doc', '*.txt'))):
    cur = None
    for line in open(path, encoding='utf8'):
        line = line.strip()
        if not line or line.startswith('//'):
            continue
        if line.startswith('@'):
            b, n, code, kind, t, tv = line[1:].split('|')
            lesson = next((l for l in books[int(b)]['lessons'] if l['n'] == int(n)), None)
            assert lesson, f'Bài đọc {code}: không có bài {n} trong sách {b}'
            cur = {'id': code, 'kind': kind, 'title': t, 'titleVi': tv, 'lines': []}
            lesson.setdefault('readings', []).append(cur)
            n_read += 1
        else:
            parts = line.split('|')
            assert cur and len(parts) == 4, f'Sai định dạng ({path}): {line}'
            cur['lines'].append(parts)
# Ảnh bìa thật (nếu có): bia/bia_<ID sách>.jpg -> nhúng base64 vào trang; không có thì app tự vẽ bìa. Tạo bằng: python3 tao_bia.py
for k, bk in books.items():
    p = os.path.join(ROOT, 'bia', f'bia_{k}.jpg')
    if os.path.exists(p):
        bk['cover'] = 'data:image/jpeg;base64,' + base64.b64encode(open(p, 'rb').read()).decode()
# ---- 1c. Bài tập (sách bài tập): data/bai_tap/*.txt ----
# "@<sách>|<bài>|<mã nghe hoặc ->|<loại: tone|chon|sapxep|theo>|<tiêu đề Việt>|<hướng dẫn Việt>" rồi các dòng của bài tập:
#   tone:   chữ Hán|pinyin đúng                     chon: câu hỏi|lựa chọn1;lựa chọn2;..|đáp án (số, từ 1)   (lựa chọn trống = dùng dòng #opts)
#   sapxep: các mảnh (cách nhau bởi dấu cách, đã xáo)|câu đúng (nhiều thứ tự đúng: "câu 1;câu 2")      theo: chữ Hán|pinyin|nghĩa Việt (nghe và đọc theo)
#   "#opts|A;B;C" lựa chọn chung · "#text|nội dung" đoạn văn/khung đọc · "~|chữ Hán|nghĩa Việt" lời thoại của bài nghe (hiện sau khi làm xong)
n_ex = 0
for path in sorted(glob.glob(os.path.join(ROOT, 'data', 'bai_tap', '*.txt'))):
    cur = None
    for line in open(path, encoding='utf8'):
        line = line.rstrip('\n')
        if not line.strip() or line.startswith('//'):
            continue
        if line.startswith('@'):
            b, n, code, kind, t, hp = line[1:].split('|')
            assert kind in ('tone', 'chon', 'sapxep', 'theo'), f'Loại bài tập lạ: {kind}'
            lesson = next((l for l in books[int(b)]['lessons'] if l['n'] == int(n)), None)
            assert lesson, f'Bài tập: không có bài {n} trong sách {b}'
            cur = {'id': f'{b}-{n}-{len(lesson.get("exercises", [])) + 1}', 'audio': '' if code == '-' else code, 'kind': kind, 'title': t, 'help': hp,
                   'opts': [], 'text': [], 'script': [], 'items': []}
            lesson.setdefault('exercises', []).append(cur)
            n_ex += 1
        elif line.startswith('#opts|'):
            cur['opts'] = line.split('|', 1)[1].split(';')
        elif line.startswith('#text|'):
            cur['text'].append(line.split('|', 1)[1])
        elif line.startswith('~|'):
            cur['script'].append(line.split('|')[1:])
        else:
            parts = line.split('|')
            if cur['kind'] == 'chon':
                assert len(parts) == 3 and parts[2].isdigit(), f'Sai định dạng chon ({path}): {line}'
                opts = parts[1].split(';') if parts[1] else cur['opts']
                assert 1 <= int(parts[2]) <= len(opts), f'Đáp án ngoài khoảng ({path}): {line}'
                cur['items'].append([parts[0], parts[1].split(';') if parts[1] else [], int(parts[2])])
            elif cur['kind'] == 'theo':
                assert len(parts) == 3, f'Sai định dạng theo ({path}): {line}'
                cur['items'].append(parts)
            else:
                assert len(parts) == 2, f'Sai định dạng ({path}): {line}'
                cur['items'].append(parts)
# ---- 1d. Ngữ pháp: data/ngu_phap/*.txt ----
# "@<sách>|<bài>|<điểm ngữ pháp (Hán)>|<tên Việt>" rồi: "=|công thức" · "~|giải thích" · "!|lưu ý" · "chữ Hán|pinyin|nghĩa Việt" (ví dụ)
# "%<sách>|<bài>|<loại: chon|sapxep>|<tiêu đề>|<hướng dẫn>" = bài tập ngữ pháp (cùng định dạng bài tập ở mục 1c)
n_gr = 0
for path in sorted(glob.glob(os.path.join(ROOT, 'data', 'ngu_phap', '*.txt'))):
    cur = None; curex = None
    for line in open(path, encoding='utf8'):
        line = line.rstrip('\n')
        if not line.strip() or line.startswith('//'):
            continue
        if line[0] in '@%':
            head = line[1:].split('|')
            lesson = next((l for l in books[int(head[0])]['lessons'] if l['n'] == int(head[1])), None)
            assert lesson, f'Ngữ pháp: không có bài {head[1]} trong sách {head[0]}'
            if line[0] == '@':
                cur = {'title': head[2], 'vi': head[3], 'formula': [], 'notes': [], 'tips': [], 'ex': []}
                lesson.setdefault('grammar', []).append(cur); curex = None; n_gr += 1
            else:
                assert head[2] in ('chon', 'sapxep'), f'Loại bài tập ngữ pháp lạ: {head[2]}'
                curex = {'id': f'g{head[0]}-{head[1]}-{len(lesson.get("gex", [])) + 1}', 'audio': '', 'kind': head[2], 'title': head[3], 'help': head[4],
                         'opts': [], 'text': [], 'script': [], 'items': []}
                lesson.setdefault('gex', []).append(curex); cur = None
        elif cur is not None:
            if line.startswith('=|'): cur['formula'].append(line[2:])
            elif line.startswith('~|'): cur['notes'].append(line[2:])
            elif line.startswith('!|'): cur['tips'].append(line[2:])
            else:
                p = line.split('|'); assert len(p) == 3, f'Sai định dạng ví dụ ngữ pháp ({path}): {line}'; cur['ex'].append(p)
        elif curex is not None:
            if line.startswith('#opts|'): curex['opts'] = line.split('|', 1)[1].split(';')
            else:
                p = line.split('|')
                if curex['kind'] == 'chon':
                    assert len(p) == 3 and p[2].isdigit(), f'Sai định dạng chon ({path}): {line}'
                    o = p[1].split(';') if p[1] else curex['opts']
                    assert 1 <= int(p[2]) <= len(o), f'Đáp án ngoài khoảng ({path}): {line}'
                    curex['items'].append([p[0], p[1].split(';') if p[1] else [], int(p[2])])
                else:
                    assert len(p) == 2, f'Sai định dạng sapxep ({path}): {line}'; curex['items'].append(p)
data = {'books': [books[k] for k in sorted(books, key=lambda k: BOOK_ORDER.index(k) if k in BOOK_ORDER else 99 + k)]}
total = sum(len(l['words']) for b in data['books'] for l in b['lessons'])
# giọng thật từng từ (cat_tu_audio.py → audio/w<ID từ>.mp3): app phát file này trước, thiếu mới dùng giọng máy
data['wa'] = sorted(os.path.basename(f)[1:-4] for f in glob.glob(os.path.join(ROOT, 'audio', 'w*-*-*.mp3')))
print(f'Giọng thật từng từ: {len(data["wa"])} từ')

# ---- TOCFL: gắn cấp cho từng từ theo danh sách 華語八千詞 (data/tocfl/tocfl_202307.txt) ----
# data['toc'] = {'n': [số từ mỗi cấp], 'w': {id từ: [cấp, số thứ tự mục TOCFL]}} · cấp 0..6 = 準備1, 準備2, A1, A2, B1, B2, C
TOC_LV = ['0a', '0b', '1', '2', '3', '4', '5']
def _forms(h):   # "一下(子)/一下子兒" -> {一下, 一下子, 一下子兒}
    out = set()
    for x in h.split('/'):
        x = x.strip()
        out.add(re.sub(r'[（(][^）)]*[）)]', '', x)); out.add(re.sub(r'[（）()]', '', x))
    return {re.sub(r'[^\u3400-\u9fff]', '', x) for x in out} - {''}
toc_n, toc_of = [0] * len(TOC_LV), {}
tf = os.path.join(ROOT, 'data', 'tocfl', 'tocfl_202307.txt')
if os.path.exists(tf):
    for i, line in enumerate(l for l in open(tf, encoding='utf-8') if l.strip() and not l.startswith('//')):
        lv, hz, _py = line.rstrip('\n').split('|')
        k = TOC_LV.index(lv); toc_n[k] += 1
        for f in _forms(hz): toc_of.setdefault(f, (k, i))   # cùng chữ ở 2 cấp → lấy cấp thấp (xuất hiện trước)
    tw = {}
    for b in data['books']:
        for l in b['lessons']:
            for j, w in enumerate(l['words']):
                hit = [toc_of[f] for f in _forms(w[0]) if f in toc_of]
                if hit: tw[f"{b['id']}-{l['n']}-{j}"] = list(min(hit))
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
            txt = '\n'.join(f'{h} ({p})\t{v}' for h, p, v in l['words'])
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
