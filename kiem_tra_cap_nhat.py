#!/usr/bin/env python3
"""Kiểm tra bản cập nhật đã đẩy lên mạng (giống cách máy bồ làm): tải manifest, tải TỪNG file, so SHA256, kiểm tra CORS.
Chạy sau publish_firebase.sh:  python3 kiem_tra_cap_nhat.py"""
import json, hashlib, urllib.request, re, sys
cfg = json.load(open('config.local.json', encoding='utf8')); base = cfg['update_url'].rstrip('/')
def get(path, hdr=None):
    r = urllib.request.Request(base + '/' + path, headers=hdr or {})
    with urllib.request.urlopen(r, timeout=60) as x: return x.read(), dict((k.lower(), v) for k, v in x.headers.items())
try:
    raw, h = get('manifest.json?t=1')
except Exception as e:
    sys.exit(f'KHÔNG tải được manifest: {e}\n(chưa deploy? sai update_url? Firebase Hosting chưa bật?)')
man = json.loads(raw.lstrip(b'\xef\xbb\xbf').decode('utf8')); bad = 0
print('Phiên bản trên mạng:', man['ver'], '|', len(man['files']), 'file')
for f in man['files']:
    assert re.fullmatch(r'(On_Tieng_Trung\.html|audio/[A-Za-z0-9_\-.]+)', f['p']) and '..' not in f['p']
    data, hh = get(f['p'])
    ok = hashlib.sha256(data).hexdigest().upper() == f['h'].upper()
    bad += not ok
    if not ok or f['p'] == 'On_Tieng_Trung.html': print(('  OK  ' if ok else '  LỖI ') + f['p'], len(data) // 1024, 'KB')
_, hc = get('manifest.json', {'Origin': 'null'})
print('CORS (trang mở từ file hỏi được phiên bản):', hc.get('access-control-allow-origin'))
print('Tất cả file khớp mã SHA256 ♥' if not bad else f'{bad} file LỖI')
