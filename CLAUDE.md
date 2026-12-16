# CLAUDE.md — Halken nhắc Babie học tiếng Trung

Bàn giao từ phiên Claude trên claude.ai (03–04/11/2026). Đọc file này là đủ bối cảnh, không cần rà lại toàn bộ code.

## Người dùng & cách làm việc
- **Ken (Halken)** — dev .NET/Python, dùng **macOS + VS Code**. Nói **tiếng Việt**, thích câu trả lời ngắn, thực tế, có so sánh lựa chọn.
- App làm cho **người yêu của Ken ("Babie")** — dùng **Windows**, **không rành công nghệ** → mọi thứ phía Windows phải "bấm đúp là chạy", thông báo lỗi bằng tiếng Việt dễ hiểu.
- Bồ đang học tiếng Trung phồn thể (Đài Loan) để đi du học Đài Loan.
- Commit: viết message tiếng Việt, push thẳng `main` (repo cá nhân).

## App là gì
Trang HTML **một file, chạy offline** để ôn từ vựng tiếng Trung → nghĩa tiếng Việt theo từng bài, kiểu Quizlet, giao diện "Barbie" hồng.
- 4 chế độ: **Thẻ ghi nhớ** (lật/vuốt), **Trắc nghiệm** (4 đáp án), **Viết pinyin** (nhìn chữ Hán gõ pinyin, không cần dấu), **Danh sách** (tìm kiếm, **sửa nghĩa tiếng Việt**, copy/tải cho Quizlet).
- Nhật ký học (phút/ngày, giờ bắt đầu–kết thúc, số câu, bài đã học), lịch tháng, chuỗi ngày, mục tiêu phút/ngày.
- Tự lưu tiến độ ra file `tien_do_hoc.json` (File System Access API) + localStorage.
- Báo cáo tiến độ cho Ken qua Google Apps Script → Google Sheet + email mỗi tối.
- Bộ cài Windows 1 file, nhắc học 18:00 bằng thông báo Windows.

## Cấu trúc
```
data/du_lieu.xlsx                   ⭐ NGUỒN DỮ LIỆU CHÍNH (12/2026): sheet Sách · Bài học · Từ vựng · Bài đọc · Bài tập · Ngữ pháp · BT ngữ pháp · Rà soát + "Hướng dẫn". build.py đọc thẳng file này (du_lieu.load_xlsx)
du_lieu.py                          Đọc/ghi Excel + đọc định dạng .txt cũ; `python3 du_lieu.py nhap <file.txt>` = nhập dữ liệu mới soạn dạng .txt vào Excel
kiem_tra_du_lieu.py                 Rà dữ liệu → điền cột TOCFL / Giọng thật / Cảnh báo (tô vàng) của sheet Từ vựng + sheet Rà soát (đóng Excel trước khi chạy)
  (các file data/*.txt, data/bai_doc|bai_tap|ngu_phap/*.txt cũ đã gộp vào Excel và bị xoá 04/12/2026 — còn trong lịch sử git)
  Nội dung: 時代華語 1 (sách ID 1, 15 bài, 726 từ, 44 bài đọc) · 當代中文課程 1 (ID 3, 569 từ, bài đọc + bài tập 作業本 + ngữ pháp) · 當代中文課程 2 (ID 2, 657 từ, chưa có bài đọc). Nghĩa Việt phần lớn do Claude dịch → cột "Đã rà".
ui_kit_babie/                       Bộ UI kit giao diện hồng cho TOOL KHÁC của Babie: QUY_TAC_THIET_KE.md (viết tay) + babie-ui.css/fonts.css/icons.svg/babie-ui.js/demo.html (tự xuất từ src bằng `python3 cong_cu/tao_ui_kit.py` — chạy lại khi đổi CSS/icon)
cat_tu_audio.py                     Cắt giọng thật TỪNG TỪ từ track Từ vựng (02/04) → audio/w<ID từ>.mp3 (xem mục Học hôm nay…)
data/tocfl/tocfl_202307.txt         Danh sách TOCFL 華語八千詞 2023 (cấp|chữ Hán|pinyin) — build gắn cấp cho từ
audio/                              File nghe <mã nghe>.mp3 — build chép vào dist/audio + bộ cài + dist/update; thiếu thì dùng giọng máy. ⚠️ NẰM TRONG .gitignore (bản quyền sách, repo public) — không commit/push. Tạo bằng `python3 nen_audio.py "<thư mục nguồn>" d1` (ffmpeg, mono 48kbps, ~27MB cho 60 file)
nen_audio.py                        Nén file nghe sách: chỉ lấy track 01–04 mỗi bài (01 Đối thoại 1 · 02 Từ vựng 1 · 03 Đối thoại 2 · 04 Từ vựng 2); track 05+ là luyện phát âm, bỏ
src/template.html                   Khung HTML (placeholder /*__CSS__*/, <!--__ICONS__-->, /*__JS__*/)
src/css/NN_*.css                    CSS chia theo phần (00_fonts = font base64, 01_base ... 07_fx)
src/js/NN_*.js                      JS chia theo phần (00_store … 16_main); script thường, biến toàn cục
src/icons.svg                       Sprite icon + búp bê (<symbol id="i-...">)
build.py                            Gộp data → HTML, đóng gói bộ cài → dist/
config.json                         {"report_url": "<Apps Script web app URL>"}
windows/installer_head.bat          Đầu bộ cài; build.py nối zip base64 sau dòng ::PAYLOAD::
windows/he_thong/                   Script chạy trên máy bồ (xem mục Windows)
google_apps_script/Code.gs          Nhận báo cáo + gửi email (đã deploy, xem mục Báo cáo)
test_tu_dong.js                     Test Playwright ~200 mục (npm test)
.vscode/                            tasks: Build (Cmd+Shift+B), Xem thử, Chạy test, Mở dist
```
Không có trong repo: 2 PDF sách gốc (`時代華語_1課程.pdf` – bản scan, `當代中文課程2_-_課本.pdf` – có text layer nhưng OCR nhiễu). Hỏi Ken nếu cần.

## Build & test
```bash
python3 build.py                 # → dist/On_Tieng_Trung.html + dist/Babie_hoc_tieng_Trung.zip
open dist/On_Tieng_Trung.html    # xem thử
npm install && npx playwright install chromium   # lần đầu
npm test                         # tất cả phải pass (test tự giả lập script.google.com, Firebase)
```
Gửi `dist/Babie_hoc_tieng_Trung.zip` cho bồ → bồ mở zip, bấm đúp `BAM_DUP_VAO_DAY_DE_CAI.bat` = cài/cập nhật đè (giữ tiến độ + giờ nhắc).

## Dữ liệu (data/du_lieu.xlsx)
- Mỗi dòng 1 mục, khóa số (Sách · Bài · STT / Mục / BT / Điểm · Dòng) → thứ tự dòng không quan trọng, build tự xếp. Lỗi (STT thiếu số, Loại lạ, Excel tự đổi ô thành ngày…) → build dừng và báo "sheet X dòng Y".
- ⚠️ **ID từ = `sách-bài-(STT−1)`** (VD `1-3-5` = STT 6). Tiến độ, ★, nghĩa đã sửa gắn theo ID → **không xoá dòng / không đổi STT**; bỏ từ = ghi `x` ở cột **Ẩn** (build gửi `w[3]=1`, `03_core.js` bỏ qua nhưng giữ chỗ). Thêm từ = STT tiếp theo của bài (STT phải liền 1..n). Cột ID trong Excel là công thức, chỉ để xem.
- Id bài tập = `sách-bài-BT` (điểm cao nhất `store.ex` gắn theo đó) → không đổi số BT của bài tập cũ.
- Pinyin theo **cách đọc Đài Loan** như sách (VD 星期 xīngqí, 垃圾 lèsè). Nhiều cách đọc: `nǎ / něi`; phần tuỳ chọn trong ngoặc: `yǒu (yì)diǎn (r)` — chế độ Viết chấp nhận mọi biến thể. Âm tiết bắt đầu a/e/o phải có `'` (kě'ài) — kiem_tra_du_lieu.py bắt lỗi này.
- Trùng chữ Hán trong cùng bài là cố ý (2 nghĩa): Sách 1 Bài 4 `多`, Bài 7 `到`; Sách 2 Bài 11 `又`; Sách 3 `要`, `在`, `以後`, `工作`. Trắc nghiệm đã loại đáp án nhiễu trùng chữ/trùng nghĩa.
- Sửa dữ liệu: mở Excel → sửa → lưu → `python3 kiem_tra_du_lieu.py` (tuỳ chọn) → `python3 build.py`. Soạn dữ liệu mới số lượng lớn (VD bài đọc sách 2): viết theo định dạng .txt cũ (docstring `load_txt` trong du_lieu.py) rồi `python3 du_lieu.py nhap file.txt` (giữ cột Đã rà/Ghi chú).
- Sách 1 Bài 15 chỉ có 2 phần hội thoại (PDF hết ở đó), 31 từ.

## Mã nguồn app — bản đồ code (src/css, src/js)
build.py nối file theo **thứ tự tên** (`00_`, `01_`...) rồi nhúng vào template → vẫn ra 1 HTML offline. Thêm phần mới = tạo file có số thứ tự phù hợp; JS dùng chung biến toàn cục nên file đứng sau dùng được hàm/biến của file đứng trước (và hàm được gọi lúc chạy thì thứ tự không quan trọng). `/*__DATA__*/` ở 00_store.js, `/*__REPORT__*/` ở 02_report.js.
Biến toàn cục (script thường, không module): `DATA` (thay `/*__DATA__*/null`), `REPORT_URL` (thay `/*__REPORT__*/''`), `store` (localStorage key `onTiengTrung_v1`: `{p:{id:{k,w,st}}, s:settings, log:{'YYYY-MM-DD':{s,a,f,t,l}}, e:{id:nghĩa đã sửa}, updated}`), `S`=store.s, `LOG`, `EDIT`, `ALL` (mảng từ phẳng), `view`, `mode`, `deck`, `gen`, `keyHandler`.
- `P(id)` lấy/tạo tiến độ 1 từ. `save()` → localStorage + `fileSaveSoon()`.
- **Tự lưu file**: `initFile/pickNewFile/pickOldFile/resumeFile/writeFile` (ghi tuần tự, handle lưu IndexedDB `onTiengTrung/kv/fh`). Banner ở trang chủ khi chưa bật / cần cấp quyền lại.
- **Báo cáo**: `reportPayload()` gửi 14 ngày gần nhất; `sendReport()` POST `no-cors` text/plain khi về trang chủ, khi ẩn tab, mỗi 5 phút lúc học. Header hiện "📤 Báo cáo cho Halken" khi có URL.
- **Nhật ký**: interval 1s cộng giây khi `view==='study'`, tab hiện và có thao tác trong 90s. `streak()` tính ngày ≥60s.
- **Hiệu ứng**: `sfx()` WebAudio (tắt được: `S.sound`), `burst()`, `confetti()`, `shake()`, `comboUp()` (≥3 đúng liên tiếp), `mascot(mood)` búp bê đổi biểu cảm, `fxGood/fxBad/celebrate`.
- `home()` → dashboard (vòng mục tiêu, ô "Học hôm nay", búp bê vẫy tay), thẻ Ôn tập, lưới bài, chọn nhiều bài, ★ Đánh dấu, 💔 Từ yếu (`weakWords()` ở 14_stats.js — danh sách từ yếu DUY NHẤT, dùng cả ở Báo cáo); cuối trang: Thi đua + lịch.
- `study()` → tabs + tùy chọn (⚙️: mặt trước Hán/Việt, hiện pinyin, trộn, âm thanh) + `#stage` + búp bê. Gọi `flash/quiz/write/list`.
- **Quy tắc timer**: mọi `setTimeout` vẽ lại màn hình phải kiểm tra `gen===my` (gen tăng mỗi lần `home()`/`study()`), nếu không đổi chế độ sẽ bị vẽ đè.
- Phím tắt qua `keyHandler` (global keydown bỏ qua INPUT trừ Enter; bỏ qua ô sửa nghĩa).
- Thẻ ghi nhớ: mặt trước **im lặng**, chỉ đọc (speechSynthesis zh-TW) **khi lật** ra mặt sau — yêu cầu của Ken.
- Pinyin **ẩn mặc định** (chỉ hiện khi lật / sau khi trả lời).

## Thiết kế (theo yêu cầu Ken)
- Theme Barbie game: nền hồng chấm bi, nút "jelly" bóng (`.btn`, `.btn.primary`, `.yes` xanh, `.no` đỏ, `.btn.big` = nút lớn có icon+chữ+phím tắt), khung viền vàng sọc kính `.card.gold`.
- **Bảng từ vựng (`.board`) nền navy `#041E42`, chữ trắng `#fff`, KHÔNG trang trí bên trong** — để tập trung nhớ.
- Font nhúng: Baloo 2 (600/800, có tiếng Việt) cho tiêu đề/nút; Pacifico cho chữ tên app; chữ Hán dùng Microsoft JhengHei (có sẵn Windows).
- Icon: sprite SVG tự vẽ `<symbol id="i-...">` (crown, tiara, wand, mirror, heel, butterfly, dress, balloon, gift, bow, lipstick, glasses, flower, perfume, heart, sparkle, carriage, diamond, cupcake, icecream, rainbow, lollipop, star, teddy, envelope) + búp bê `doll`, `doll-wave`, `doll-cheer`, `doll-sad`. Dùng `ic(name, class, style)`. Filter `#stk` tạo viền sticker.
- ❌ **Không dùng logo/silhouette/búp bê Barbie thật hay hình stock có bản quyền** — đã giải thích với Ken; búp bê là nhân vật tự vẽ. Giữ nguyên nguyên tắc này.
- Tên app: **"Halken nhắc Babie học tiếng Trung ♥"** (chữ "Babie" đúng như Ken gõ).
- Responsive: ≤760px búp bê nằm dưới nội dung, icon trang trí ẩn.

## Windows (máy bồ) — `windows/he_thong/`
- `installer_head.bat` → giải nén payload vào %TEMP% → `cai_dat_tu_dong.ps1`:
  - Cài vào **`%LOCALAPPDATA%\BabieHocTiengTrung`** (fallback `C:\BabieHocTiengTrung` nếu đường dẫn có ký tự ngoài ASCII).
  - Shortcut Desktop + Start Menu "Babie học tiếng Trung", Start Menu "Đổi giờ nhắc học".
  - Đăng ký AppUserModelId `OnTiengTrung.NhacHoc` (HKCU) cho thông báo, Task Scheduler `OnTiengTrung_NhacHoc` 18:00 (giữ giờ cũ khi cài đè), `-StartWhenAvailable`.
- **Nhắc trong ngày (viết lại 11/2026 theo ý bồ)**: lịch nằm ở `nhac_gio.json` (cùng thư mục, KHÔNG đóng gói để cài đè giữ giờ đã chỉnh; mặc định trong `nhac_chung.ps1`): T2–T6 **10:30** chào sáng (tới công ty) · **12:00** trưa · **13:40** chiều vào làm · **18:00** chuẩn bị về — toast **im lặng, không nút**; mỗi ngày **22:00** nhắc học tiếng Trung (có tiếng + nút "Học ngay ♥" mở HTML). `nhac_hoc.vbs` → `nhac_hoc.ps1` chọn mốc theo giờ hiện tại (`Select-NhacHienTai`: cửa sổ 45 phút cho lời chào, 120 phút cho nhắc học → máy bật trễ không chào "buổi sáng" lúc chiều); `-Thu <id>` để thử. 1 Task Scheduler `OnTiengTrung_NhacHoc` nhiều trigger (`Register-NhacTask`). **Đã bỏ "Nhắc lại sau"/10 phút** (nguyên nhân bồ bị nhắc dồn: toast `scenario=reminder` có snooze mặc định 10 phút + bảng dự phòng lặp 600 giây). `cai_dat.ps1` = cửa sổ 5 hàng (bật/giờ/lời nhắn/Thử). Fallback bảng WinForms chỉ cho mục nhắc học (không có snooze). ⚠️ **Chưa chạy thử trên PowerShell/Windows thật** (máy dev không có pwsh) — chỉ kiểm tra tĩnh (ngoặc, BOM, CRLF). Đổi script Windows = phải gửi zip; nhớ **deploy trước khi gửi zip** (nếu không bộ cập nhật sẽ kéo HTML cũ trên mạng đè lên).
- `cai_dat.ps1` (qua `mo_cai_dat.vbs`, `Doi_gio_nhac_hoc.bat`): cửa sổ hồng đổi giờ/2 lần nhắc/kiểu nhắc/thử/tắt.
- **Bài học xương máu:**
  - `WScript.Shell.CreateShortcut` **không chịu Unicode** (ọ, ế → `?`) → tạo shortcut tên ASCII tạm rồi `Move-Item` sang tên có dấu. Desktop bồ nằm trong OneDrive ("Máy tính"), Documents là "Tài liệu".
  - `.ps1` phải **UTF-8 có BOM + CRLF**; `.bat/.vbs` **ASCII + CRLF** (đã khóa bằng `.gitattributes`). Không dùng ký tự có dấu trong .bat/.vbs.
  - Chuỗi trả về 1 phần tử từ hàm PowerShell bị "unroll" → bọc `@(...)`.
  - Chữ `&` trên nút WinForms phải viết `&&`.
  - Tình trạng thử thật trên máy bồ: bản đầu lỗi "Unable to save shortcut" (Unicode) → đã sửa; bản sau **cài chạy được nhưng không thấy biểu tượng ngoài Desktop** → đã thêm: kiểm tra file shortcut tồn tại (báo lỗi nếu không), tạo ở cả Desktop OneDrive lẫn `%USERPROFILE%\Desktop`, làm mới icon (SHChangeNotify + `ie4uinit -show`). **Chưa có phản hồi bản sửa này**, toast 18:00 cũng **chưa xác nhận** — hỏi Ken trước khi đụng phần này.

## Báo cáo email (Google Apps Script)
- Ken đã tạo project Apps Script, chạy `caiDat`, deploy Web app (Execute as Me, Anyone). URL nằm trong `config.json`.
- Sửa `Code.gs` xong phải: Triển khai → Quản lý triển khai → ✏️ → Phiên bản mới (giữ nguyên URL).
- Sheet "Babie học tiếng Trung - Nhật ký" (tab Nhật ký, Tổng quan); email ~21h hằng ngày (`GIO_GUI_EMAIL`), có cả email "chưa học". **Ken đã yêu cầu TẮT email (11/2026)**: `Code.gs` có `GUI_EMAIL=false` + hàm `tatEmail()`; Ken phải dán Code.gs mới vào Apps Script rồi chạy `tatEmail` (hoặc xóa trigger `guiBaoCao` ở mục Triggers). Sheet vẫn được ghi.

## Bài đọc, ôn tập ngắt quãng, giọng đọc (thêm 11/2026)
- **Bài đọc** (`src/js/12_reading.js`, tab "Bài đọc" ở mỗi bài): dữ liệu `data/bai_doc/`, build gắn vào `lesson.readings`. Tiếng Việt do Claude dịch từ bản Anh trong sách → nên có người đọc lại. Chữ Hán `lang="zh-Hant"`, font nét 400.
- **Phiên ôn tập**: thẻ đang học vào ngăn chờ `queue.pend`, quay lại đúng giờ hẹn (xem mục Anki bên dưới). Enter ở chế độ Viết (học và ôn): bỏ qua phím giữ/đang gõ bộ gõ và Enter thứ 2 cách Enter 1 chưa tới 0,4 giây (tránh nhảy mất đáp án). Giao diện làm việc: từ 12/2026 **mặc định CÓ tiếng** (Ken học ở nhà, mở loa) — ô tick "Im lặng (chỗ làm)" (`S.workMute`, thay `S.workSpeak` cũ) trong Cài đặt và bảng ⚙️ lúc học.
- **Ôn tập ngắt quãng theo Anki** (`src/js/13_review.js`, viết lại 05/12/2026 theo Anki v3 mặc định): thẻ = `store.p[id]` thêm `due,iv,ef,s('l'|'r'),ls,rl,rp,lp` (id = sách-bài-thứ tự, **gộp tất cả sách khi ôn**; chip lọc sách chỉ hiện khi >1 sách). Bước học `SRS_STEPS=[1,10]` phút, học lại `RELEARN_STEPS=[10]`; Khó ở bước đầu = TB 2 bước (5,5 phút); tốt nghiệp 1 ngày, Dễ thẻ mới 4 ngày. Thẻ ôn: Khó `(iv+trễ/4)×1.2`, Nhớ `(iv+trễ/2)×ef`, Dễ `(iv+trễ)×ef×1.3` (Dễ>Nhớ>Khó≥iv+1), ef −0.15/+0.15, Quên ef −0.2 → học lại 10 phút → khoảng cách `iv×LAPSE_MULT(0)` = 1 ngày; lệch ngẫu nhiên `fuzz()` ±15/10/5% khi ≥2,5 ngày (nút hiện số chưa lệch: `srsNext(c,g,true)`); ngày mới lúc **4h sáng** (`dayStart`, `ROLLOVER`). `isDue` = `due<=now` (KHÔNG cho đến hạn sớm). Từ vào sổ khi trả lời ở chế độ học (`srsPractice` = lần gặp đầu của thẻ mới: đúng → bước 2/10 phút, sai → bước 1/1 phút; thẻ đã có trong sổ không đổi lịch, chỉ sai thì gọi ôn sớm). **Phiên ôn không giới hạn số từ** (bỏ `S.srsMax`): thẻ đang học đến hạn trước rồi thẻ ôn (hạn cũ trước); thẻ đang học hẹn ≤20 phút (`LEARN_AHEAD`, `srsSoonList`) vào `queue.pend` → quay lại đúng giờ; chỉ còn thẻ chờ → màn chờ đếm ngược (`wait()`, tự tiếp tục) + "Ôn sớm luôn" (Space). Trang chủ: nút "⏳ Ôn tiếp N từ đang học" khi chưa có thẻ đến hạn. 4 cách ôn: lật thẻ / trắc nghiệm / gõ pinyin / xen kẽ. Tiến độ cũ được nhập vào sổ một lần (`S.srs1`). Nhật ký ngày thêm `rv`, `rg` → tỉ lệ nhớ.
- **Combo**: tiết chế (chữ nhỏ từ x3); chuỗi đúng ≥5 thì búp bê nhảy (`dance()`), ≥8 nhanh hơn. Bồ đã bảo bản nhiều hiệu ứng quá "game" → đừng thêm viền sáng/pháo hoa/điểm bay.
- **Lưu tiến độ chống mất** (`src/js/00_store.js`, `01_backup.js`, `01_autosave.js`): ⚠️ khôi phục dữ liệu PHẢI qua `replaceStoreAndReload(raw)` (đặt `noSave`), vì `beforeunload`/`pagehide` tự `save()`/`writeFile()` sẽ ghi đè dữ liệu cũ lên (lỗi cũ làm khôi phục không có tác dụng). Nối dữ liệu bằng `mergeStores` (bản mới làm gốc, bổ sung phần thiếu — không ghi đè). IndexedDB `kv` giữ `bk:latest`, `bk:d:<ngày>` (14 ngày), `bk:pre:<phiên bản>` (3 bản, cất nguyên dữ liệu cũ khi `APP_VER` đổi — build.py ghi dấu giờ). Máy trống mà có bản sao → `autoRecover()`. Cài đặt có danh sách bản sao + nút Khôi phục. "Để sau" của banner tự lưu file chỉ hoãn 3 ngày.
- **Báo cáo học tập** (`src/js/14_stats.js`, nút 📈 Báo cáo): tab đánh số cố định `showReport(n)`: 1 Hôm nay · 2 Điểm mạnh·yếu · 3 Thành quả · 4 TOCFL · 5 Ôn tập (`rpSrs`, trước là hộp "Thống kê ôn tập") · 6 Nhật ký (`rpLog`, trước là nút 📒 riêng; `showLog`/`showSrsStats` giờ chỉ mở tab). Dữ liệu theo dõi qua `track()`: `p.c` (đúng), `p.w` (sai), `p.kd` (ngày đầu thuộc), `LOG[ngày].m/tm/wr`, `store.ec` (nhầm pinyin theo luật `PY_RULES`). Thêm kiểu ôn mới thì gọi `srsPractice(id,ok,kind)` để vào báo cáo.
- **Tự cập nhật app (phương án A, thêm 11/2026)**: `build.py` tạo `dist/update/` (`manifest.json` = phiên bản + SHA256 từng file, `On_Tieng_Trung.html`, `audio/*`, `_headers` CORS) — đẩy nguyên thư mục này lên nơi đặt `update_url` trong `config.json` (để trống = tắt). Máy bồ: Task Scheduler `OnTiengTrung_CapNhat` (mỗi 2 giờ, chạy bù khi bật máy) → `chay_cap_nhat.vbs` → `cap_nhat.ps1`: tải manifest, chỉ tải file khác hash, kiểm SHA256, thay file (trang app sau cùng, giữ `.bak`), chỉ nhận đường dẫn `On_Tieng_Trung.html` / `audio/<tên an toàn>`; **không đụng tiến độ, giờ nhắc, biểu tượng, script `he_thong`** (đổi script Windows vẫn phải gửi zip). Menu Start có "Cập nhật app ngay" (`mo_cap_nhat.vbs` → `-Hien`). Trong app: Cài đặt → "🔄 Cập nhật app" (phiên bản + nút kiểm tra, `checkUpdate()`), mở bản mới lần đầu thì báo `thay_doi.txt` (dòng đầu). Đẩy lên GitHub Pages: `./publish_gh_pages.sh` (Ken tự chạy — công bố app ra mạng). ⚠️ **`cap_nhat.ps1` chưa được chạy thử trên PowerShell/Windows thật** (máy dev không có PowerShell) → thử trên máy bồ bằng bản thử trước.
- **Giọng đọc**: ưu tiên giọng nam zh-TW (`MALE_VOICES`), chọn tay trong Cài đặt (`S.voice`). `S.shuffle` mặc định bật (migration `S.shuf2`).

## Thi đua 1–1 (Halken ↔ Babie, thêm 11/2026)
- `src/js/15_duel.js` (+ `10_duel.css`): mỗi người chạy bản riêng, **chỉ gửi số tổng hợp hôm nay** (phút, từ mới thuộc `p.kd`, lượt ôn đúng `rg[2]+rg[3]`, điểm = phút + 2×từ mới + ôn đúng, chuỗi, "đang học gì", 7 ngày điểm) lên Firebase Realtime Database `…/duel/<duel_room>/<ken|babie>.json` bằng REST `PUT`; nhận số đối phương bằng `fetch` + `EventSource` (không thư viện). Thẻ "Thi đua 1–1" ở trang chủ + công tắc/Thử kết nối trong Cài đặt (`S.duelOn`, `S.who`). Hỏi "mình là ai" lần đầu.
- **Tắt hoàn toàn** nếu `config.json` thiếu `duel_url`/`duel_room` (build nhúng vào `DUEL`). Hướng dẫn tạo Firebase + Rules: `huong_dan_thi_dua.md` (Ken làm ~10 phút). ⚠️ `duel_room` là chuỗi bí mật, repo đang PUBLIC → đừng commit giá trị thật trước khi chuyển Private.
- Biến toàn cục của file này dùng `var`/`function` (không `let`/`const`) vì `save()` gọi `duelPushSoon()` lúc khởi động trước khi file được nạp (TDZ). **Chưa thử với Firebase thật** — test dùng Firebase giả (route Playwright). Không gửi `keepalive` (PUT cross-origin có preflight).

## Tự cập nhật qua Firebase Hosting (thêm 11/2026)
- Nơi đặt: Firebase Hosting (dự án `babie-hoc-tieng-trung`, gói Spark) dưới **đường dẫn bí mật** `update_path` (trong `config.local.json`, gitignored; `update_url` = `https://babie-hoc-tieng-trung.web.app/<update_path>`). `firebase.json` (CORS + no-cache + noindex), `.firebaserc`, `publish_firebase.sh` (build → chép `dist/update` vào `dist/hosting/<update_path>/` → `firebase deploy`), `kiem_tra_cap_nhat.py` (tải lại từng file từ mạng, so SHA256, kiểm CORS). Hướng dẫn: `huong_dan_tu_cap_nhat.md`.
- `cap_nhat.ps1` (sửa 13/12/2026): mỗi file thử lại tới 4 lần; file tạm đặt tên theo SHA256 trong `.cap_nhat_tmp` và GIỮ giữa các lần chạy (chỉ tải tiếp phần thiếu); file hỏng thì bỏ qua, vẫn thay các file đã tải đúng, báo "cập nhật một phần", 2 giờ sau tự tải tiếp; chỉ khi đủ hết mới ghi `manifest_local.json` + xoá file nghe cũ. Lý do: `kiem_tra_cap_nhat.py` 2 lần bị máy chủ ngắt giữa chừng (lần thứ 3 tải đủ 710 file/68MB, 0 lỗi) — bản cũ "được ăn cả ngã về không" có thể không bao giờ cập nhật xong. ⚠️ Script he_thong không tự cập nhật → bồ cần cài lại bằng zip mới để có bản sửa này.
- Đã thử đồng bộ với Firebase THẬT (phòng thử `test-claude-…`, đã xoá sau): Brave → Safari trống → Edge trống, gộp đủ, 0 lỗi. Cũng xác nhận ai có mã phòng là DELETE được (Rules chưa chặn xoá).
- Bồ phải cài tay **một lần** bản có `update_url` (bản 7/11 của bồ chưa có bộ cập nhật); từ đó `cap_nhat.ps1` tự làm. **Script cập nhật chưa chạy thử trên Windows thật** → lần đầu nhờ bồ bấm Start → "Cập nhật app ngay", xem `he_thong\cap_nhat.log` nếu lỗi.
- Không có đăng nhập: bảo vệ bằng đường dẫn bí mật (HTML chứa `duel_room`, file nghe có bản quyền) → không chia sẻ `update_url`, không commit.

## Giao diện làm việc + bìa sách (thêm 11/2026)
- **Giao diện làm việc** (`S.theme='work'`, `html[data-theme=work]`, `src/css/11_work.css` đứng CUỐI để ghi đè màu hồng viết cứng): xám xanh, nút phẳng, ẩn búp bê/icon trang trí/combo; âm thanh như giao diện hồng trừ khi bật `S.workMute` (khi đó `sfx()` im, `speak()` chỉ đọc khi `manual=true` — các nút 🔊); `burst/confetti/comboUp/mascotHTML` luôn no-op, `toast()` bỏ ♥♡🎀 (`plain()`), tiêu đề tab "Ôn tiếng Trung" + favicon trung tính. Đổi bằng nút "◐ Giao diện…" ở đầu trang chủ, trong Cài đặt, hoặc mở link `?theme=work` (hoặc `?theme=pink`; được lưu lại). **Ken dùng ở chỗ làm — Babie dùng giao diện hồng, đừng đổi mặc định.** Thêm UI mới có màu viết cứng → nhớ thêm dòng ghi đè trong 11_work.css; thêm tiếng/giọng đọc tự động mới → phải kiểm `isWork()`.
- **Bìa sách**: chọn sách bằng thẻ bìa (`.books .bk`, `coverHTML(b)`), kèm tiến độ từng sách; bìa nhỏ trong đầu trang học. Ảnh bìa thật: `python3 tao_bia.py` → `bia/bia_<ID sách>.jpg` (**gitignored**, bản quyền) → build nhúng base64 vào `DATA.books[].cover`; không có ảnh thì tự vẽ (màu `COVER_COL`). `l._bi` = chỉ số sách của bài.

## Bài tập sách bài tập 作業本 (thêm 11/2026)
- **Phạm vi theo yêu cầu Ken: chỉ nghe – nói – đọc, KHÔNG có phần viết** (bỏ chép chính tả chữ Hán, điền câu tự do, viết đoạn văn, A-không-A viết). Tab "Bài tập" (`src/js/12a_exercise.js`, mọi bài có `lesson.exercises`). Dữ liệu `data/bai_tap/sach3_bai_tap.txt` (định dạng ở build.py mục 1c): `tone` (nghe → chọn pinyin đúng thanh; 3 đáp án nhiễu sinh tự động `toneVariants`), `chon` (chọn đáp án: nghe–chọn, đúng/sai, ghép câu, đọc hiểu, điền từ có bảng từ, chọn cách phát âm a/b), `sapxep` (bấm mảnh ghép câu), `theo` (nghe & đọc theo — bài chép chính tả gốc có pinyin in sẵn nên dùng làm bài đọc theo). **Đã làm đủ bài 1–15** (140 bài tập: 80 + 60). Bài 10–15 làm thêm 11/2026 bằng cách đọc lớp chữ của PDF 作業本 (nhiễu nhưng đọc được) + chép file nghe bằng ASR macOS; không có file nghe cho phần chép chính tả bài 11–15 nên mục "theo" của các bài đó dùng câu pinyin in sẵn (mã nghe `-` → giọng máy). Bỏ các câu a/b phát âm mà chữ in trong bản scan không đọc được.
- ⚠️ **Sách bài tập KHÔNG có đáp án.** Đáp án phần nghe do Claude **suy ra từ lời thoại của file nghe**: chép bằng bộ nhận dạng giọng nói của macOS 26 (`cong_cu/chep_audio.sh` + `chep_audio.swift`, chạy trên máy, đối chiếu chính xác với đối thoại bài 1 sách giáo khoa) rồi đối chiếu câu hỏi trong ảnh PDF. Các câu nghe không chắc đã ghi chú trong phần hướng dẫn của bài (VD 03-4 câu 5, 06-5) hoặc bỏ (06-2/07-2/08-2/09-2 vài câu, bài nghe có số 04-3). Hình ảnh trong sách bài tập không đưa vào (bản quyền/phụ thuộc hình): bài chọn tranh được đổi thành chọn chữ. → **nên nhờ người biết tiếng Trung rà lại đáp án**.
- Mã nghe `d1b-<bài>-<track>` = file `作業本/<bài>-<track>.mp3`, nén bằng `python3 nen_audio.py "<thư mục 作業本>" d1b --bt` (80 file, ~40MB). **File nghe d1b KHÔNG đóng vào bộ cài** (build.py: `AUDIO` lọc `d1b-`) — chỉ có trong `dist/update/` + web (máy bồ tải qua bộ cập nhật; cài bản mới phải kèm update_url + deploy trước). `store.ex[<id bài tập>]={s,n,t}` lưu điểm cao nhất; `LOG[ngày].m.ex` đếm đúng/sai; `trackEx()` (KHÔNG dùng `track()` cho câu bài tập vì nó ghi vào `store.p` theo id từ vựng).
- Chưa làm: bài tập sách 當代中文 2 và sách 時代華語 1 (Ken chưa đưa sách bài tập/file nghe).

## Luyện nghe (thêm 11/2026, theo yêu cầu Ken: "kỹ năng nghe còn yếu")
- Tab "Luyện nghe" (`src/js/09a_listen.js`, `mode='listen'`) ở mọi bài/bộ chọn + nút "🎧 Luyện nghe (N từ)" ở trang chủ (chỉ từ đã thuộc). 4 kiểu: **Nghe → nghĩa**, **Nghe → thanh điệu** (4 pinyin chỉ khác dấu thanh 1 âm tiết, `toneAlts`, chạy được cả pinyin viết liền), **Nghe & gõ pinyin**, **Nghe câu** (lấy từ dòng bài đọc, chọn nghĩa Việt). Tốc độ Chậm/Vừa/Thường (`S.lnRate`, `speak(t,manual,rate)`), "Gợi ý chữ" (`S.lnHint`). Chữ Hán ẩn đến khi trả lời. Giọng = giọng máy (`speak(...,true)` nên vẫn đọc ở giao diện làm việc — Ken chủ động bấm).
- Kết quả: từ → `srsPractice(id,ok,'ln-mean'|'ln-tone'|'ln-type')` (vào sổ ôn + từ sai thành "hay sai"); câu → `LOG[ngày].m['ln-sent']`. `KIND_NAME`/`MODE_NAME` ở 14_stats.js có tên tiếng Việt nên báo cáo Điểm mạnh/yếu tự so sánh kỹ năng nghe với các kiểu khác. Chưa có file nghe thật cho từng từ/câu (chỉ cho cả bài ở tab Bài đọc & Bài tập) → dùng giọng máy; giọng thật nghe sát hơn, nên khuyên Ken nghe thêm file bài đọc/Bài tập.

## Ngữ pháp (thêm 11/2026)
- Tab "Ngữ pháp" (`src/js/12b_grammar.js`, `lesson.grammar` + `lesson.gex`): mỗi điểm = công thức (`=`), giải thích (`~`), lưu ý (`!`), ví dụ Hán|pinyin|Việt; cuối bài có 2 bài tập (chọn + sắp xếp, id `g<sách>-<bài>-<n>`) chạy bằng chính bộ máy bài tập (`exercise(list,host)`). Dữ liệu `data/ngu_phap/sach3_ngu_phap.txt` (định dạng ở build.py mục 1d): `@` điểm ngữ pháp, `%` bài tập. **Đã làm đủ bài 1–15 sách 當代中文 1 (72 điểm, 30 bài tập)**; sách khác chưa.
- Các điểm lấy theo danh sách "Grammar" của sách (đọc tiêu đề từ PDF 課本, trang sau Vocabulary II), nhưng **phần giải thích tiếng Việt, ví dụ và bài tập do Claude tự soạn lại** (không chép văn bản gốc) → cần người biết tiếng Trung rà. Bài 10–15 lấy theo bảng "Learning Objectives / Grammar" đầu sách (trang XX–XXII).

## Sách 3 — 當代中文課程 1 (thêm 11/2026)
- **ID sách**: 時代華語1 = 1, 當代中文2 = 2, 當代中文1 = 3 (ID không đổi vì tiến độ gắn theo ID). Thứ tự hiện trong app do `BOOK_ORDER=[1,3,2]` ở build.py → chỉ số sách trong `DATA.books` (`S.book`, `w.book`, khóa chọn bài `bi:n`) ≠ ID sách.
- Bài đọc `data/bai_doc/sach3_bai_doc.txt`: mỗi bài 4 mục khớp 4 track — `d1-LL-01` Đối thoại 1, `d1-LL-02` đọc Từ vựng 1 (không có dòng thoại, chỉ phát audio), `d1-LL-03` Đối thoại 2, `d1-LL-04` đọc Từ vựng 2. App hiển thị mã bỏ tiền tố (`01-01`) cho khớp mã in trong sách (`codeOf`). Tiền tố `d1-` để khỏi trùng với mã của cuốn 當代中文2 (cũng đánh `01-01…`, chưa có file nghe → tiền tố `d2-`).
- PDF nguồn nằm ở `~/Documents/Phồn thể/` (課本 + 作業本 + file nghe 課本 141 file). Vocab 15 bài: Vocab I bắt đầu ở các trang PDF 30,52,73,94,114,132,161,189,211,231,253,275,299,329,353; Vocab II 33,55,75,96,117,135,164,191,214,234,256,278,303,332,357. Đối thoại có chữ Hán + pinyin ngay trên trang (từ bài 6 có thêm khung "Text in Pinyin" riêng); đối thoại có thể bắt đầu từ trang trước trang tiêu đề bài.
- Gói cài giờ ~19MB (.bat ~25MB) vì có file nghe. **Chưa thử bộ cài lớn này trên Windows thật** (PowerShell đọc cả file bằng ReadAllLines rồi giải nén base64). Nếu máy bồ lỗi → tách file nghe ra khỏi bộ cài, dùng kênh tự cập nhật.

## Học hôm nay · luật "đã thuộc" · giọng thật · ghép câu · TOCFL (thêm 24/11/2026, sau đợt rà soát bằng 4 agent)
- **"▶ Học hôm nay"** (`src/js/06a_plan.js`, ô `planBox()` cạnh thẻ chào ở trang chủ): ôn từ đến hạn → `S.newPer` (mặc định 8) từ mới của bài đang học (`planLesson()`: S.last nếu còn từ chưa vào sổ, không thì bài đầu tiên còn từ mới) → luyện nghe các từ đó (+8 từ đã thuộc) → ôn lại từ mới. Lưu ở `S.plan` (theo ngày); `PLAN_ON` (không lưu) quyết định có hiện `planBar()` ở đầu màn học/ôn — `home()` tắt nó. Xong thì `LOG[ngày].pl=1`.
- **Luật "đã thuộc" mới**: `p.k` = thẻ đã qua bước học của sổ ôn (`s==='r'`). Đúng ở chế độ học (thẻ/trắc nghiệm/viết/nghe) chỉ đưa từ vào sổ ở bước học (`s:'l', ls:1`, hẹn 10 phút); phải nhớ lại ở Ôn tập (`srsGrade`) mới thành thuộc. Sai lúc học KHÔNG gỡ thuộc (chỉ gọi ôn sớm). Migration 1 lần `S.k2`. Nút thẻ ghi nhớ đổi thành "Chưa nhớ / Nhớ rồi". ⇒ "từ mới thuộc" của thi đua thường được tính vào hôm sau.
- **Giọng thật từng từ**: `python3 cat_tu_audio.py "<thư mục 課本>" 3` cắt track 02/04 (nhịp "số → nghỉ ngắn → từ → nghỉ dài"; bài nào số đoạn ≠ số từ thì bỏ qua) → `audio/w3-<bài>-<i>.mp3` (569 từ, 3,3MB, đã kiểm bằng ASR 90 mẫu). Tên phẳng vì `cap_nhat.ps1` chỉ nhận `audio/<tên>`. Build ghi `DATA.wa`; `speak()` tra `WA_HZ[chữ Hán]` → phát file (từ trùng chữ ở sách khác cũng dùng), lỗi/thiếu file → `speakTTS()`. File này được đóng vào bộ cài (nhỏ).
- **Ghép câu tự sinh** (`autoSx(l)` trong 12a_exercise.js): câu 1 dòng 4–18 chữ trong bài đọc (không có chữ Latin/số) → cắt mảnh theo từ vựng của app (khớp dài nhất, chữ lạ đứng riêng), 3–9 mảnh, tối đa 8 câu/bài, hiện nghĩa Việt làm đề; id `sx<sách>-<bài>`. Tab "Bài tập" giờ có ở mọi bài có bài đọc. Bài sắp xếp nhận nhiều thứ tự đúng: cột đáp án `câu 1;câu 2`.
- **TOCFL** (tab "🎓 TOCFL" trong Báo cáo, `tocStats()` ở 14_stats.js): build gắn `DATA.toc = {n:[số từ 7 cấp], w:{id:[cấp, mục]}}` từ `data/tocfl/` (1642/1952 từ khớp). Hiện thuộc/tổng theo cấp 準備·A1·A2·B1·B2·C + nút ôn theo cấp. Nguồn: github.com/ivankra/tocfl (repo không ghi giấy phép; dữ liệu gốc là danh sách công khai của SC-TOP).
- **Trang chủ/Cài đặt mới**: đầu trang chỉ còn Báo cáo/Nhật ký/Cài đặt (điện thoại chỉ icon); nút đổi giao diện chỉ còn trong Cài đặt → "Nâng cao" (`<details class="set-adv">`, tự mở ở giao diện làm việc; test phải mở nó trước khi bấm). Thi đua + lịch xuống cuối trang (`.dash2`). Bỏ thẻ bài nghiêng 3D + số đếm tăng dần. Esc đóng hộp thoại.
- **Gộp dữ liệu** (`mergeStores`): từng từ lấy bản nhiều lịch sử hơn (`cardWt`, ô trống do `P()` tạo không bao giờ thắng), từng ngày gộp theo trường (`mergeMax`), gộp cả `ex/ec/bd`. `replaceStoreAndReload` đặt `ver=APP_VER` (khỏi báo nhầm "đã cập nhật").

## Từ trùng · nghĩa Anh · ＋ Thêm từ (thêm 05/12/2026)
- **Từ trùng cùng nghĩa dùng chung tiến độ** (theo ý Ken: "lặp cùng nghĩa thì chỉ ôn, khác nghĩa thì học"): `du_lieu.dup_alias()` — cùng chữ Hán + cùng pinyin + nghĩa Việt có ≥1 từ chung → từ sau trỏ về từ gốc (lần đầu theo thứ tự sách → bài). KHÔNG so nghĩa Anh (CEDICT liệt kê nhiều nghĩa → 會 "biết"/"sẽ" bị ghép nhầm). Trùng trong cùng 1 bài = cố ý, không ghép. Excel: cột **Trùng với** (tay: `-` = tách, hoặc ID gốc) + **Trùng (tự)** (kiem_tra_du_lieu.py điền "= ID" / "khác nghĩa với …"). Hiện 499 từ ghép.
  App: `DATA.alias` → `SIB` nhóm id; `P(id)`/`linkP` cho cả nhóm trỏ CHUNG 1 object trong `store.p` (lúc tải nối lại, lấy bản `cardWt` lớn nhất). **Đếm / ôn tập / từ yếu dùng `UNI`** (ALL bỏ id trùng); bộ thẻ của bài (`l._w`) vẫn đủ từ. Thêm chỗ đếm mới → dùng UNI, lặp `store.p` thì dedupe bằng `new Set(Object.values(store.p))`.
- **Nghĩa Anh** (cột Nghĩa Anh; từ = `[hz, py, vi, en, ẩn?]` → JS `w.en`, ẩn là `w[4]`): ~1220 từ từ CC-CEDICT (`cong_cu/nghia_anh_cedict.py [--lam-lai]`, Ghi chú "Anh: CEDICT"), ~730 từ Claude viết theo nghĩa sách (từ 1 chữ, tên riêng, cụm từ; Ghi chú "Anh: Claude"). Lớp chữ PDF sách quá nhiễu để lấy nghĩa Anh tự động. Hiển thị: `S.lang` 'both' (mặc định, Anh trước Việt sau) / 'vi' / 'en' — ⚙️ lúc học; hàm `meanBlock/meanInline/meanOpt/meanTxt` (03_core.js). Danh sách có cột Tiếng Anh + tìm theo tiếng Anh.
- **＋ Thêm từ** (`src/js/06b_addword.js`, nút ở trang chủ): gõ chữ Hán → tự điền pinyin + nghĩa Anh từ từ điển gợi ý nhúng `data/tu_dien/goi_y.tsv` (TOCFL 8000 từ pinyin Đài Loan + chữ lẻ + nghĩa CC-CEDICT, 374KB, tạo bằng `cong_cu/tao_goi_y.py`, giấy phép CC BY-SA) + nghĩa Việt nếu từ đã có trong app; nút "Tra Google Dịch" (mở trang). API dịch của Google bị 429 → không dùng; giọng Google `translate_tts` dùng cho từ tự thêm khi có mạng (`gTTS`, lỗi → giọng máy). Lưu `store.cw=[{id:'c…',hz,py,vi,en,b,n}]` → `cwLoad` nạp vào ALL/UNI/bài; `mergeStores` gộp `cw`. ⚠️ `BYID` (const ở 13_review) đang TDZ lúc 06b chạy → chỉ đụng trong try/catch. Từ thêm nằm trên máy người học, chưa có đường đưa về Excel.
- Thử chạy agent đọc PDF ngầm (04/12) → cả 3 bị treo, không ra file nào → dữ liệu sách 1, 2 làm tay từng phần nhỏ.

## Đồng bộ trình duyệt · 📊 Từ vựng & tiến độ · Học mới / Ôn tập kiểu Anki (thêm 05/12/2026)
- **Lỗi gốc**: tiến độ nằm trong localStorage từng trình duyệt → học ở Brave mở Safari thấy trống (Ken và bồ đều bị). **Đồng bộ** (`src/js/15a_sync.js`): Firebase RTDB (cùng `duel_url`/`duel_room`) `sync/<room>/<ken|babie>` = `{raw: JSON store, at, dev, ver}`. Mở app/chọn người → `syncPull` tải về, `mergeStores(store, remote, true)` (MÁY NÀY làm gốc, add = phần mạng bổ sung; máy trống thì nhận cài đặt trên mạng) → có thêm thì tải lại trang 1 lần (`sessionStorage syncReload`). Chỉ khi `SYNC.ready` mới đẩy (`syncPush`, gom 15s, ẩn tab thì đẩy ngay); trước khi đẩy đọc `…/at` — máy khác vừa đẩy thì gộp vào bản đẩy. ⚠️ **Ken phải thêm Rules nhánh `sync`** (`huong_dan_dong_bo.md`) — chưa thêm thì app báo "Firebase chưa cho phép đồng bộ", vẫn chạy bình thường. `var`/`function` vì `save()` gọi `syncSoon` lúc khởi động. "Bạn là ai?" giờ dùng chung cho đồng bộ + thi đua. Từ đã xoá (cw) có thể "sống lại" khi gộp (gộp = hợp).
- **Test không bao giờ gọi Firebase thật**: mọi context Playwright route `firebasedatabase.app` vào Firebase giả `FAKE_DB` (nhánh `/sync/` trả 401 trừ khi `FAKE_SYNC.on`); bản test `_test.html` tắt DUEL, test đồng bộ dùng `_test_sync.html` trỏ `fake-fb.firebasedatabase.app`.
- **Trang chủ kiểu Anki** (thẻ "🔁 Học & ôn từ vựng"): 3 số **Mới** (xanh dương = `newWords()`: từ chưa vào sổ theo thứ tự bài từ `planLesson()`, bỏ từ trùng, tối đa `newLeft()` = `S.newPer` − số từ có `fd`=hôm nay) · **Đang học** (đỏ) · **Đến hạn** (xanh lá, thẻ ôn). Nút "🔁 Ôn tập" và "✨ Học từ mới" riêng. `srsPractice` ghi `p.fd` (ngày học lần đầu). "Học hôm nay" dùng cùng `newWords()`.
- **📊 Từ vựng & tiến độ** (`src/js/14a_table.js`, `vocabTable()`, nút 📊 đầu trang + trong thẻ ôn; `view='table'`): lọc sách/bài/cấp TOCFL/trạng thái (Mới·Đang học·Đã nhớ·Thuộc lâu·Đến hạn·Từ yếu·★·Từ tự thêm)/tìm chữ (`S.tf`), không chọn bài thì dùng UNI; bảng mỗi từ 1 dòng (trạng thái `wStatus`, lần ôn, quên, % đúng, ôn tới), bấm tiêu đề cột để sắp (`S.tfSort`), 200 dòng/lần. Nút: Học bộ này (`openDeck`), Học từ mới trong bộ (đủ giới hạn ngày thì học thêm 1 lượt như Custom study), Ôn đến hạn trong bộ (`reviewStart(ids)`), ⬇ Tải Excel (`tfExcel`, CSV UTF-8 BOM). Thống kê ôn tập vẫn ở Báo cáo → tab Ôn tập (`showSrsStats`).

## 📝 Bộ từ riêng — từ vựng ngoài sách (thêm 13/12/2026)
- `src/js/06ab_decks.js` (chạy TRƯỚC 06b_addword): "cuốn sách ảo" `MYB` (id `'my'`, "Từ của mình") được `push` vào cuối `DATA.books` lúc tải (`MY_BI` = chỉ số) → mọi chế độ học/ôn/📊/Học từ mới/đồng bộ dùng lại nguyên. Mỗi bộ = 1 "bài": `store.decks=[{id:'d…',name,t}]`, số bài `n` tính lại lúc tải theo `t` (`myLessons()`); từ của bộ = `store.cw` có `b:'my', dk:<id bộ>` (gắn theo `dk`, KHÔNG theo n → 2 máy cùng tạo bộ khi đồng bộ không lẫn). `mergeStores` gộp `decks` (hợp theo id).
- Trang chủ khi chọn "Từ của mình": thẻ bộ có nút ✏️ (`deckManage`: đổi tên, dán danh sách, ＋ Thêm 1 từ → `showAddWord('my:<n>')`, xoá từ, xoá bộ), thẻ "＋ Tạo bộ từ mới" (`deckNew`, hỏi tên bằng `prompt`), bộ trống bấm vào thì mở phần thêm từ. Tên bộ là tiếng Việt → `.lesson.my .tt` / `.cover.my` dùng font Việt (font chữ Hán làm vỡ dấu).
- **Dán danh sách** (`parseList`): mỗi dòng 1 từ; tách theo Tab → `|` → "漢字 nghĩa"; nhận "漢字 (pinyin)" (bản tải Quizlet của app); trường nào là pinyin đoán bằng dấu thanh/số thanh hoặc khớp pinyin gợi ý; nghĩa có dấu tiếng Việt → Việt, còn lại → Anh; thiếu pinyin/nghĩa Anh thì `suggest()` điền; dòng thiếu pinyin hoặc thiếu cả nghĩa → bỏ qua (báo trong xem trước). Trùng chữ đã có trong bộ thì không thêm lại.
- **Từ tự thêm / từ trong bộ riêng mà ĐÃ CÓ trong sách** (theo ý Ken: "trùng thì lấy từ trong sách, khỏi học lại"): `bookMatch(hz,py,vi)` (06b_addword.js) — cùng chữ Hán (+ cùng pinyin nếu có gõ, so bằng `pyVariants`; nhiều từ sách cùng chữ thì ưu tiên nghĩa Việt trùng chữ) → `cwWord` lấy pinyin/nghĩa của sách + `ref`, `cwLink` cho id từ tự thêm vào nhóm `ALIAS/SIB` của từ sách (chung object tiến độ, KHÔNG vào UNI → không đếm/ôn 2 lần, `newWords` bỏ qua). Xem trước khi dán danh sách báo "📚 đã có ở … → dùng chung tiến độ". Xoá từ nối khỏi bộ chỉ gỡ khỏi nhóm, tiến độ của từ sách giữ nguyên. Tính lại mỗi lần tải (không lưu ref).
- Test đếm sách giờ là 3 sách + "Từ của mình" (bìa 4, chip lọc 5).

## Vào lại bài đã học dở (sửa lỗi 16/12/2026)
- Lỗi Ken báo: học 11 từ của 1 bài, thoát ra vào lại thì thẻ ghi nhớ bắt học lại cả bài từ thẻ 1 (tiến độ vẫn lưu, chỉ không dùng); thẻ bài còn ghi "thuộc 0%" (luật mới: phải nhớ lại ở Ôn tập mới thuộc) → tưởng mất tiến độ.
- Sửa (`07_study.js`): `openDeck(words,name,lessons,ask)` — `ask=true` CHỈ khi người học tự bấm thẻ bài / "Ôn các bài đã chọn"; khi đó nếu bài đã có từ trong sổ ôn thì `pickScreen()` hỏi: ▶ Học tiếp N từ chưa học (Enter) · 🔁 Ôn lại các từ đã học · ↺ Học lại cả bài. `deckPick` ('new'/'studied'/'all') giữ suốt lúc ở trong bài (đổi Thẻ/Trắc nghiệm/Viết/Nghe không hỏi lại); `order()` lấy `deckView()`. App tự mở bộ thẻ (Học hôm nay, Luyện nghe từ đã thuộc, 📊, TOCFL…) → `deckPick='all'`, không hỏi.
- Thẻ bài ở trang chủ: "đã học N/M · thuộc X%" + thanh 2 màu (xanh đậm = thuộc, xanh nhạt `.bar>i.lrn` = đã học chờ ôn).

## Việc còn mở
1. **Repo đang PUBLIC** mà có `config.json` chứa URL Apps Script → Ken chưa trả lời có chuyển Private không. Hỏi lại / nhắc.
2. **Sách 2 đã có từ vựng** (xem `data/sach2_…`). Còn thiếu: bài đọc (`data/bai_doc/`) và file nghe của sách 2 nếu bồ cần. Cách đã dùng để đọc PDF: pdftoppm 100dpi, cắt cột (số · Hán · pinyin · nghĩa Anh, bỏ cột chú âm) rồi đọc ảnh; mục "People in the Dialogue" nằm TRÊN bảng Vocabulary ở một số bài (4, 6, 10, 13) — dễ sót.
3. Trang trí trong `.board` phải giữ tối giản (yêu cầu Ken).
