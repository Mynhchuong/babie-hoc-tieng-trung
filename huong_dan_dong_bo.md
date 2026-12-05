# Bật đồng bộ tiến độ giữa trình duyệt / máy (Firebase) — làm 1 lần, ~2 phút

Vì sao: tiến độ học nằm trong bộ nhớ của **từng trình duyệt**. Học ở Brave rồi mở Safari (hoặc máy khác) sẽ thấy trống.
App giờ tự lưu một bản lên Firebase (đúng dự án đang dùng cho Thi đua 1–1) theo người: `sync/<phòng>/<ken|babie>`.
Mở trình duyệt nào, chọn "Mình là Halken/Babie" là tải đúng tiến độ về (gộp, không ghi đè).

## Việc cần làm: thêm quyền cho nhánh `sync`
1. Vào https://console.firebase.google.com → dự án **babie-hoc-tieng-trung** → **Realtime Database** → tab **Rules**.
2. Giữ nguyên phần `"duel"` đang có, thêm phần `"sync"` như dưới (nếu Rules đang trống thì dán nguyên khối):

```json
{
  "rules": {
    "duel": {
      "$room": { ".read": true, ".write": true }
    },
    "sync": {
      "$room": {
        "$who": {
          ".read": true,
          ".write": true,
          ".validate": "newData.hasChildren(['raw', 'at'])"
        }
      }
    }
  }
}
```
3. Bấm **Publish**.
4. Mở app → Cài đặt → 💾 Lưu tiến độ → dòng ☁️ phải báo "Đã đồng bộ lúc …".

## Ghi chú
- Bảo vệ bằng mã phòng bí mật (`duel_room`, giống Thi đua) — đừng chia sẻ link/mã phòng.
- Mỗi lần học: app gom 15 giây rồi đẩy lên; đóng tab / chuyển tab thì đẩy ngay. 2 máy mở cùng lúc vẫn gộp được (không mất lượt ôn của máy nào).
- Muốn tắt: Cài đặt → bỏ tick "Đồng bộ".
- Dữ liệu trên mạng là toàn bộ tiến độ (từ đã học, lịch ôn, nhật ký, từ tự thêm) — không có mật khẩu hay thông tin cá nhân khác.
