#!/bin/sh
# Bước build của Xcode: chép app HTML + file nghe (dist/update, do `python3 build.py` tạo) vào gói app → BabieHoc.app/www
# và ghi địa chỉ tự cập nhật (update_url trong config.local.json) ra www/cap_nhat.json.
set -e
SRC="${SRCROOT}/../dist/update"
DST="${TARGET_BUILD_DIR}/${UNLOCALIZED_RESOURCES_FOLDER_PATH}/www"
if [ ! -f "$SRC/On_Tieng_Trung.html" ] || [ ! -f "$SRC/manifest.json" ]; then
  echo "error: Chưa có dist/update — chạy 'python3 build.py' ở thư mục gốc trước rồi build lại."
  exit 1
fi
mkdir -p "$DST"
rsync -a --delete --exclude '_headers' --exclude 'cap_nhat.json' "$SRC/" "$DST/"
python3 - "$SRCROOT/.." "$DST/cap_nhat.json" <<'PY'
import json, os, sys
root, out = sys.argv[1], sys.argv[2]
cfg = {}
for f in ('config.json', 'config.local.json'):
    p = os.path.join(root, f)
    if os.path.exists(p):
        cfg.update(json.load(open(p, encoding='utf-8')))
json.dump({'url': cfg.get('update_url', '').strip().rstrip('/')}, open(out, 'w'))
PY
echo "Đã chép app vào $DST ($(du -sh "$DST" | cut -f1))"
