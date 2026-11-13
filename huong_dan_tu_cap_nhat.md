# Bật tự cập nhật (bồ không phải cài tay nữa)

**Cách hoạt động:** anh sửa app → `./publish_firebase.sh` → trong tối đa 2 giờ máy bồ tự tải bản mới (chỉ tải file nào thay đổi),
thay đúng file app, **giữ nguyên tiến độ + giờ nhắc**. Bồ cũng có thể bấm Start → **Cập nhật app ngay**.

## Cần làm 1 lần
1. **Bật Hosting:** Firebase console → Build/Hosting → **Get started** (bấm Next… Finish, không cần làm theo hướng dẫn CLI của họ).
2. **Đăng nhập CLI** (Mac của anh, cần Node có sẵn): `npx firebase-tools@latest login` → mở trình duyệt, đăng nhập đúng tài khoản Google tạo dự án.
3. **Đẩy lên:** `./publish_firebase.sh` (build + chuẩn bị + deploy). Cấu hình đã có sẵn trong `config.local.json`
   (`update_url` + đường dẫn bí mật `update_path`; file này không lên git).
4. **Kiểm tra:** `python3 kiem_tra_cap_nhat.py` → phải thấy "Tất cả file khớp mã SHA256".
5. **Gửi bồ bản cài này MỘT LẦN CUỐI** (zip trong `dist/`, lúc build đã có `update_url`). Bản cũ bồ đang dùng (7/11)
   **chưa có bộ cập nhật** nên không tự nâng cấp được; sau lần cài tay này trở đi thì tự động.

## Mỗi lần có bản mới
Sửa code/dữ liệu → (tùy chọn) sửa dòng đầu `thay_doi.txt` → `./publish_firebase.sh`. Xong.

## Lưu ý
- File nằm dưới đường dẫn bí mật (không ai liệt kê được, không bị Google lập chỉ mục) nhưng **không có đăng nhập** →
  ai biết đường dẫn thì tải được (file chứa chuỗi phòng thi đua + file nghe sách). Đừng chia sẻ `update_url`.
- Hạn mức miễn phí Hosting: 10 GB lưu, 360 MB/ngày (bồ chỉ tải file nghe một lần). Vượt thì dịch vụ dừng, không tự tính tiền.
- **Script cập nhật trên Windows chưa được thử thật.** Lần đầu: sau khi bồ cài, nhờ bồ bấm Start → **Cập nhật app ngay**;
  hiện "Đang là bản mới nhất" hoặc "Đã cập nhật" = chạy tốt. Lỗi thì xem file `%LOCALAPPDATA%\BabieHocTiengTrung\he_thong\cap_nhat.log`.
- Đổi chính script Windows (`windows/he_thong/*.ps1|vbs`) vẫn phải gửi zip.
