# Quy tắc thiết kế giao diện hồng "Barbie" cho Babie

Dùng khi làm **tool mới cho Babie** để nhìn và cảm giác giống hệt app "Halken nhắc Babie học tiếng Trung ♥".
Mở `demo.html` để xem mọi thành phần. CSS, font và icon lấy **nguyên bản** từ app bằng `python3 cong_cu/tao_ui_kit.py`. Chạy lại lệnh đó khi app đổi giao diện.

## 0. Bộ file
| File | Là gì | Cách dùng |
|---|---|---|
| `fonts.css` | Font Baloo 2 + Pacifico nhúng base64 (~200 KB, chạy offline) | `<link rel="stylesheet" href="fonts.css">` |
| `babie-ui.css` | Biến màu + mọi thành phần (nút, thẻ, bảng, tab, hộp thoại, thông báo, hiệu ứng) | `<link rel="stylesheet" href="babie-ui.css">` |
| `icons.svg` | Sprite icon tự vẽ + 4 tư thế búp bê | Chèn **nội dung** file vào đầu `<body>` (mở bằng `file://` thì `<use href="icons.svg#…">` không chạy) |
| `babie-ui.js` | `ic()`, `toast()`, `modal()`, `sfx()`, `burst()`, `confetti()`, `shake()` | `<script src="babie-ui.js"></script>` |
| `demo.html` | Trang mẫu, có thể chép HTML từ đây | Mở bằng trình duyệt |

Khung trang tối thiểu:
```html
<!DOCTYPE html><html lang="vi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<link rel="stylesheet" href="fonts.css"><link rel="stylesheet" href="babie-ui.css"></head>
<body>
  <!-- dán nội dung icons.svg vào đây -->
  <div class="wrap">
    <header class="top"><div class="brand">Tên tool ♥</div><div class="spacer"></div><button class="btn primary">Bắt đầu</button></header>
    <div class="card" style="padding:18px 20px">…</div>
  </div>
  <div class="toast" id="toast"></div>
  <script src="babie-ui.js"></script>
</body></html>
```

## 1. Người dùng và tinh thần
- **Babie** dùng **laptop Windows**, không rành công nghệ, đọc tiếng Việt và học tiếng Trung **phồn thể (Đài Loan)**.
  - Mọi thứ phải "bấm là chạy". Thông báo lỗi bằng tiếng Việt dễ hiểu, không có thuật ngữ.
- Tinh thần: **dễ thương kiểu búp bê hồng, nhưng học nghiêm túc**. Trang trí nằm ở xung quanh; vùng học phải yên tĩnh.
- **Mỗi màn chỉ nên có 1 hành động chính** (1 nút `.btn.primary`).
  - Hai PM từng đánh giá app chỉ ra trang chủ nhiều nút ngang hàng làm bồ rối. Đừng lặp lại lỗi này.

## 2. Màu (biến CSS trong `:root`)
| Biến | Mã | Dùng cho |
|---|---|---|
| `--hot` | `#e0218a` | Màu chính: chữ nút, tiêu đề, phần nhấn mạnh |
| `--pink` | `#ff4fa3` | Hồng tươi (gradient nút chính) |
| `--deep` | `#b3166b` | Hồng đậm: bóng dưới nút chính, chữ đậm phụ |
| `--ink` | `#5a1340` | Chữ thường (tím hồng rất đậm, **không dùng đen**) |
| `--muted` | `#b24c86` | Chữ phụ, chú thích |
| `--line` | `#ffb3d6` | Viền mảnh |
| `--soft` | `#ffe6f2` | Nền nhạt (ô, pill, vùng phụ) |
| `--gold` / `--gold2` / `--brown` | `#f6c94c` / `#c9861e` / `#9a5512` | Viền vàng thẻ nổi bật (`.card.gold`), viền đáp án |
| `--green` / `--red` | `#3cc23a` / `#e4323f` | Đúng / sai (nút `.yes` / `.no`, phản hồi) |
| Bảng học | `#041E42` | Nền navy của vùng học (`.board`), chữ trắng `#fff` |

- **Nền trang:** gradient `#ff8cc6 → #ffb7da → #ffd8ea → #ffc0df`, phủ chấm bi trắng và vài vòng sáng (có sẵn ở `body`).
- **Không tự chế thêm màu.** Cần màu thứ ba (VD xanh dương "mới" như Anki: `#2f7fd0`) thì dùng tiết chế, chỉ làm chữ số hoặc nhãn.

## 3. Chữ
| Loại | Font | Lưu ý |
|---|---|---|
| Tiêu đề, nút, số to | `var(--fun)` = **Baloo 2** 800 (600 cho chữ phụ) | Có đủ dấu tiếng Việt |
| Tên app / logo | `var(--script)` = **Pacifico** | **Chỉ** dùng cho tên app, không dùng cho đoạn văn |
| Chữ thường | `var(--ui)` = Segoe UI / system-ui | |
| Chữ Hán | `var(--hz)` = Microsoft JhengHei / PingFang TC | Gắn `lang="zh-Hant"`; bài đọc dùng nét 400 cho dễ đọc |
| **Pinyin** | `var(--ui)` **không dùng Baloo 2** | Baloo 2 vẽ dấu thanh sai: `ǎ` trông như `ă` tiếng Việt, gây hiểu lầm |
| Tên tiếng Việt đặt cạnh chữ Hán | `var(--fun)` hoặc `var(--ui)`, **không dùng `var(--hz)`** | Font chữ Hán làm vỡ dấu ("Tư`cuả mình") |

Cỡ chữ: thân bài 16px; chữ Hán ở vùng học rất to (`clamp(56px,12vw,110px)`); chú thích 12–13px, không nhỏ hơn.

## 4. Hình khối và thành phần
- **Bo tròn lớn:** thẻ 26px, bảng 28px, nút và tab dạng viên thuốc (999px).
- **Bóng "đáy"** bằng `box-shadow: 0 4–6px 0 <hồng đậm>` cộng một bóng mờ. Nhấn nút thì bóng ngắn lại và nút lún xuống 3px, tạo cảm giác bấm thật.
- **Nút jelly** `.btn` có vệt bóng kính ở nửa trên (`::before`):
  - `.btn.primary`: hồng, hành động chính, 1 nút mỗi màn.
  - `.btn.yes` / `.btn.no`: xanh / đỏ, cho đúng/sai hoặc nhớ/quên.
  - `.btn.ghost`: phụ, không nền.
  - `.btn.round`: icon tròn 44×44.
  - `.btn.big`: nút học lớn gồm icon + chữ + phím tắt `<kbd>`.
- **Tab** `.tab` / `.tab.on`. Chọn 1 trong 2–3: `.seg` cộng `button.on`. Nhãn nhỏ: `.pill` (đỏ: `.pill.r`). Phím tắt: `<kbd>`.
- **Thẻ:**
  - `.card`: trắng viền hồng, cho nội dung thường.
  - `.card.gold`: hồng sọc kính viền vàng, **chỉ** cho khối nổi bật như lời chào, tổng kết hay điểm số. Mỗi màn tối đa 1 thẻ.
- **Vùng học `.board`:** nền navy, chữ trắng, **KHÔNG trang trí gì bên trong** (không icon, sticker hay hoa văn). Đây là yêu cầu của Ken để tập trung nhớ. Nút bên trong dùng kiểu viền trắng mờ `.spk`.
- **Trắc nghiệm** `.choice` (đúng: `.ok`, sai: `.bad`), số thứ tự tròn `.k`. **Phản hồi** `.feedback.ok` / `.feedback.bad`.
- **Hộp thoại** `modal(html)`: thẻ trắng viền vàng, nút "Đóng"; Esc hoặc bấm nền để đóng. Hộp dài phải cuộn được (đã có `max-height:86vh`).
- **Thông báo** `toast('…')`: viên thuốc hồng ở đáy màn hình, tự tắt sau 1,8 giây, mỗi lần 1 dòng ngắn.

## 5. Icon và nhân vật
- Chỉ dùng **sprite tự vẽ** trong `icons.svg`: crown, tiara, wand, mirror, heel, butterfly, dress, balloon, gift, bow, lipstick, glasses, flower, perfume, heart, sparkle, carriage, diamond, cupcake, icecream, rainbow, lollipop, star, teddy, envelope.
- **Búp bê** là nhân vật tự vẽ với 4 tư thế: `doll` (đứng), `doll-wave` (vẫy chào), `doll-cheer` (vui, khi làm xong), `doll-sad` (buồn, khi trả lời sai). Đổi tư thế theo tình huống, có bong bóng lời thoại ngắn.
- ❌ **TUYỆT ĐỐI KHÔNG** dùng logo, chữ "Barbie" kiểu thương hiệu, silhouette hay búp bê Barbie thật, hình stock hoặc ảnh có bản quyền. Đã thống nhất với Ken từ đầu; mọi hình phải tự vẽ.
- Icon trang trí bay lơ lửng (`.deco`) chỉ đặt ở **lề trang**, ẩn trên điện thoại (≤760px). Nhân vật không được che nút hay nội dung.

## 6. Hiệu ứng và âm thanh: TIẾT CHẾ
- **Babie từng chê bản nhiều hiệu ứng là "quá game".** Vì vậy:
  - ✅ Được dùng: hạt tim nhỏ `burst()` khi trả lời đúng; rung `shake()` khi sai; búp bê đổi tư thế; tiếng "ting" nhỏ `sfx('ok'/'no')`.
  - ✅ `confetti()` + `sfx('win')` **chỉ cho dịp lớn**: xong mục tiêu ngày, xong cả bài.
  - ❌ Không dùng: viền phát sáng, pháo hoa liên tục, điểm số bay, chữ "COMBO" to giữa màn hình, nhạc nền.
- Âm thanh **luôn có nút tắt** (`BabieUI.sound=false`). Cần chế độ yên tĩnh thì đặt `BabieUI.calm=true` để tắt hạt tim và pháo giấy.
- Hiệu ứng chuyển cảnh ngắn, khoảng 0,3 giây; không làm người dùng phải chờ.

## 7. Câu chữ
- **Tiếng Việt thân mật, ngắn:** "Học một chút nha ♥", "Giỏi quá!", "Sai rồi, cố lên nha". Có thể thêm ♥ ♡ 🎀 nhưng **tối đa 1 biểu tượng mỗi câu**.
- **Gọi tên:** app dùng "bồ" và "Babie". Tên app viết đúng **"Babie"** (không phải "Barbie"). Người làm app là "Halken".
- **Báo lỗi:** nói chuyện gì xảy ra và phải làm gì, không đưa mã lỗi. VD: "Chưa tải được (máy chưa có mạng?) — thử lại sau nha."
- **Nút ghi rõ hành động:** "Học từ mới (8)", "Lưu 5 từ"; tránh "OK", "Submit". Có số lượng thì ghi kèm.
- **Chữ Hán:** phồn thể, pinyin theo **cách đọc Đài Loan**. Pinyin **ẩn mặc định**, chỉ hiện khi lật thẻ hoặc sau khi trả lời. Chỉ đọc to khi lật thẻ.

## 8. Bố cục và điện thoại
- Khung `.wrap` rộng tối đa 1040px, căn giữa. Đầu trang `header.top` gồm tên app bên trái, tối đa 3–4 nút bên phải; trên điện thoại chỉ hiện icon.
- **≤760px:** 1 cột, búp bê nằm dưới nội dung, ẩn icon trang trí. Không được tràn ngang.
- Vùng bấm tối thiểu **44×44px** trên điện thoại.
- Màn hình nhiều nội dung thì đặt hành động chính lên đầu, phần phụ (lịch, thống kê) xuống cuối hoặc vào "Xem thêm".

## 9. Ghi chú kỹ thuật (bài học từ app gốc)
- File HTML chạy được **offline từ `file://`**: không dùng CDN; font, icon và CSS đều nhúng sẵn.
- Màn hình có hẹn giờ vẽ lại (`setTimeout`) thì phải kiểm tra màn hình còn là màn đó không, nếu không sẽ bị vẽ đè khi đổi chế độ.
- **Lưu dữ liệu:** localStorage tách riêng theo **từng trình duyệt** (học ở Brave rồi mở Safari sẽ thấy trống). Nếu tool mới có dữ liệu cần giữ, tính trước chuyện đồng bộ; xem `src/js/15a_sync.js` của app.
- **Giao diện "làm việc"** (xám xanh, phẳng) của app nằm ở `src/css/11_work.css`, **không** có trong kit này. Kit chỉ có giao diện hồng của Babie.
- **Giấy phép:** font Baloo 2 và Pacifico theo SIL Open Font License, được nhúng và dùng lại; icon và búp bê do app tự vẽ.
