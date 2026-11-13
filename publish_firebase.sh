#!/bin/sh
# Đẩy bản cập nhật (dist/update) lên Firebase Hosting, dưới đường dẫn BÍ MẬT (update_path trong config.local.json).
# Máy bồ tự nhận bản mới trong tối đa 2 giờ (hoặc menu Start -> "Cập nhật app ngay"). CHỈ ANH (Halken) chạy tay — lệnh này công bố app lên mạng.
# Lần đầu: chạy  npx firebase-tools@latest login  (đăng nhập bằng tài khoản Google tạo dự án Firebase).
set -e
cd "$(dirname "$0")"
python3 build.py
python3 - <<'PY'
import json, os, shutil
p = json.load(open('config.local.json', encoding='utf8')).get('update_path')
assert p, 'config.local.json thiếu update_path'
dst = os.path.join('dist', 'hosting')
shutil.rmtree(dst, ignore_errors=True)
shutil.copytree(os.path.join('dist', 'update'), os.path.join(dst, p), ignore=shutil.ignore_patterns('_headers', '.nojekyll'))
# gói cài 1 file (zip) để gửi bồ bằng đường link: <update_url>/Babie_hoc_tieng_Trung.zip (không nằm trong manifest nên bộ cập nhật bỏ qua)
shutil.copy(os.path.join('dist', 'Babie_hoc_tieng_Trung.zip'), os.path.join(dst, p, 'Babie_hoc_tieng_Trung.zip'))
print('Chuẩn bị xong dist/hosting/<đường dẫn bí mật>/ (%d file)' % sum(len(f) for _, _, f in os.walk(dst)))
PY
npx --yes firebase-tools@latest deploy --only hosting --project babie-hoc-tieng-trung
echo "Xong. Kiểm tra: python3 kiem_tra_cap_nhat.py"
