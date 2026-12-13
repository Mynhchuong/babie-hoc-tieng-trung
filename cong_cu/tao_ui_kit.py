#!/usr/bin/env python3
"""Xuất BỘ UI KIT giao diện hồng "Barbie" của app ra thư mục ui_kit_babie/ — chép sang tool mới để làm đúng y giao diện.
Chạy:  python3 cong_cu/tao_ui_kit.py      (chạy lại mỗi khi đổi CSS / icon của app để kit không bị lệch)
Lấy NGUYÊN BẢN từ src/: biến màu + thành phần (src/css), font nhúng (00_fonts.css), sprite icon + búp bê (src/icons.svg).
Quy tắc thiết kế viết tay ở ui_kit_babie/QUY_TAC_THIET_KE.md (file này không ghi đè)."""
import os, re, shutil

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC, OUT = os.path.join(ROOT, 'src'), os.path.join(ROOT, 'ui_kit_babie')
os.makedirs(OUT, exist_ok=True)
rd = lambda p: open(os.path.join(SRC, p), encoding='utf-8').read()

# 1) font + icon: chép nguyên
shutil.copy(os.path.join(SRC, 'css', '00_fonts.css'), os.path.join(OUT, 'fonts.css'))
icons = rd('icons.svg')
open(os.path.join(OUT, 'icons.svg'), 'w', encoding='utf-8').write(icons)

# 2) CSS thành phần (giao diện hồng — KHÔNG gồm 11_work.css là giao diện làm việc xám xanh)
PARTS = [('01_base.css', 'Biến màu, font, nền hồng chấm bi, khung trang'),
         ('02_components.css', 'Thanh đầu trang, nút jelly, tab, thẻ, thẻ viền vàng'),
         ('03_home.css', 'Vòng mục tiêu, lịch, thẻ bài, thanh tiến độ, bìa sách'),
         ('04_study.css', 'Chọn 2 lựa chọn (seg), thẻ lật, đáp án trắc nghiệm, phản hồi đúng/sai, pill'),
         ('05_deco.css', 'Icon trang trí bay lơ lửng'),
         ('06_board.css', 'Bảng navy #041E42 (tập trung, không trang trí bên trong), nút lớn'),
         ('07_fx.css', 'Hiệu ứng: hạt tim, pháo giấy, rung, búp bê, hộp thoại, thông báo')]
css = ['/* ===== BABIE UI KIT — giao diện hồng "Barbie" (tự xuất từ app "Halken nhắc Babie học tiếng Trung" bằng cong_cu/tao_ui_kit.py) =====',
       '   Dùng: <link rel="stylesheet" href="fonts.css"><link rel="stylesheet" href="babie-ui.css"> + chèn icons.svg vào đầu <body>.',
       '   Một số lớp là của app gốc (lesson, ring, cal, flash…) — giữ lại để tham khảo / dùng lại; xem demo.html. */']
for f, note in PARTS:
    css.append(f'\n/* ================= {f} — {note} ================= */\n' + rd(os.path.join('css', f)).strip())
open(os.path.join(OUT, 'babie-ui.css'), 'w', encoding='utf-8').write('\n'.join(css) + '\n')

# 3) JS tiện ích (bản rút gọn, không phụ thuộc app): ic(), toast(), modal(), sfx(), burst(), confetti(), shake()
JS = r'''/* ===== BABIE UI KIT — tiện ích JS (không cần thư viện). Rút gọn từ app gốc (src/js/03_core.js, 05_fx.js). =====
   BabieUI.sound = false để tắt tiếng; BabieUI.calm = true để tắt hạt tim / pháo giấy (Babie từng chê nhiều hiệu ứng quá "game"). */
const BabieUI = { sound: true, calm: false };
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
// icon trong sprite icons.svg: ic('crown'), ic('doll-wave','', 'width:80px;height:100px')
const ic = (n, c = '', st = '') => `<svg class="ic ${c}" style="${st}" aria-hidden="true"><use href="#i-${n}"/></svg>`;
// thông báo nhỏ ở đáy màn hình (cần <div class="toast" id="toast"></div> trong body)
function toast(m) { const t = document.getElementById('toast'); t.textContent = m; t.classList.add('show'); clearTimeout(t._t); t._t = setTimeout(() => t.classList.remove('show'), 1800) }
// hộp thoại: modal('<h3>Tiêu đề</h3><p>…</p>') → bấm "Đóng", bấm nền hoặc Esc để đóng
function modal(html, onClose) {
  const m = document.createElement('div'); m.className = 'modal';
  m.innerHTML = `<div class="card">${html}<div class="actions"><button class="btn primary" data-x>Đóng</button></div></div>`;
  const close = () => { m.remove(); document.removeEventListener('keydown', k); onClose && onClose() }, k = e => { if (e.key === 'Escape') close() };
  m.onclick = e => { if (e.target === m || e.target.closest('[data-x]')) close() }; document.addEventListener('keydown', k);
  document.body.appendChild(m); return m;
}
// âm thanh nhỏ: sfx('ok' | 'no' | 'flip' | 'win' | 'pop')
let actx = null;
function tone(f, t0, d, type = 'sine', vol = .12) { const a = actx, o = a.createOscillator(), g = a.createGain(); o.type = type; o.frequency.setValueAtTime(f, a.currentTime + t0);
  g.gain.setValueAtTime(0, a.currentTime + t0); g.gain.linearRampToValueAtTime(vol, a.currentTime + t0 + .01); g.gain.exponentialRampToValueAtTime(.0001, a.currentTime + t0 + d);
  o.connect(g).connect(a.destination); o.start(a.currentTime + t0); o.stop(a.currentTime + t0 + d + .02) }
function sfx(k) {
  if (!BabieUI.sound) return; try { actx = actx || new (window.AudioContext || window.webkitAudioContext)(); if (actx.state === 'suspended') actx.resume();
    if (k === 'ok') { tone(880, 0, .12); tone(1318, .09, .22) } else if (k === 'no') { tone(260, 0, .18, 'triangle', .14); tone(196, .12, .25, 'triangle', .12) }
    else if (k === 'flip') tone(620, 0, .06, 'sine', .06); else if (k === 'win') [523, 659, 784, 1046, 1318].forEach((f, i) => tone(f, i * .11, .3, 'sine', .1));
    else if (k === 'pop') tone(1200, 0, .05, 'sine', .05) } catch (e) { }
}
// hạt tim bung ra quanh 1 phần tử (dùng tiết chế)
function burst(el, n = 14) { if (BabieUI.calm) return; const r = el.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
  const chars = ['♥', '✦', '♥', '★', '♡'], cols = ['#ff5aa9', '#ffd34d', '#e0218a', '#ff8cc6', '#fff'];
  for (let k = 0; k < n; k++) { const sp = document.createElement('span'); sp.className = 'fxp'; sp.textContent = chars[k % chars.length]; const ang = Math.random() * Math.PI * 2, dist = 60 + Math.random() * 90;
    sp.style.cssText = `left:${cx}px;top:${cy}px;color:${cols[k % cols.length]};font-size:${14 + Math.random() * 16}px;--dx:${Math.cos(ang) * dist}px;--dy:${Math.sin(ang) * dist - 40}px;--rot:${Math.random() * 360 - 180}deg`;
    document.body.appendChild(sp); setTimeout(() => sp.remove(), 1000) } }
// pháo giấy cả màn hình (chỉ cho dịp lớn: xong mục tiêu, xong bài)
function confetti() { if (BabieUI.calm) return; const cols = ['#ff5aa9', '#ffd34d', '#9fe7f5', '#e0218a', '#ff8cc6', '#fff'];
  for (let k = 0; k < 70; k++) { const c = document.createElement('span'); c.className = 'conf'; c.textContent = k % 3 ? '' : '♥';
    c.style.cssText = `left:${Math.random() * 100}vw;background:${k % 3 ? cols[k % cols.length] : 'transparent'};color:${cols[k % cols.length]};animation-duration:${2 + Math.random() * 2}s;animation-delay:${Math.random() * .6}s;--sx:${Math.random() * 200 - 100}px`;
    document.body.appendChild(c); setTimeout(() => c.remove(), 4800) } }
function shake(el) { if (!el) return; el.classList.remove('shake'); void el.offsetWidth; el.classList.add('shake') }
'''
open(os.path.join(OUT, 'babie-ui.js'), 'w', encoding='utf-8').write(JS)

# 4) demo.html: trang mẫu đủ mọi thành phần (sprite chèn thẳng vào trang → mở bằng file:// vẫn hiện icon)
names = re.findall(r'<symbol id="i-([^"]+)"', icons)
deco = re.search(r'<div class="deco".*?</div>', rd('template.html'), re.S).group(0)
dolls = [n for n in names if n.startswith('doll')]
others = [n for n in names if not n.startswith('doll')]
VARS = re.search(r':root\{(.*?)\}', rd('css/01_base.css'), re.S).group(1)
colors = re.findall(r'--([a-z0-9-]+):(#[0-9a-fA-F]{3,6})', VARS)
demo = f'''<!DOCTYPE html>
<html lang="vi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Babie UI Kit</title>
<link rel="stylesheet" href="fonts.css"><link rel="stylesheet" href="babie-ui.css">
<style>
 .kit h2{{font-family:var(--fun);color:var(--hot);margin:26px 0 10px}} .kit section{{padding:18px 20px;margin-bottom:22px}}
 .sw{{display:inline-flex;flex-direction:column;align-items:center;gap:4px;margin:6px;font-size:12px;font-weight:700}} .sw i{{width:54px;height:54px;border-radius:16px;box-shadow:0 3px 0 rgba(0,0,0,.12)}}
 .icg{{display:grid;grid-template-columns:repeat(auto-fill,minmax(96px,1fr));gap:10px}} .icg div{{text-align:center;font-size:12px;color:var(--muted);font-weight:700}} .icg svg{{width:56px;height:56px;display:block;margin:0 auto 4px}}
 code{{background:#fff3f9;border:1px solid #ffd0e6;border-radius:6px;padding:1px 6px;font-size:12px;color:var(--deep)}}
</style></head>
<body>
{icons}
{deco}
<div class="wrap kit">
 <header class="top">{'<svg class="ic brand-ic" aria-hidden="true"><use href="#i-crown"/></svg>'}<div class="brand">Babie UI Kit ♥</div><div class="spacer"></div>
  <button class="btn">📈 Nút thường</button><button class="btn primary">Nút chính</button><button class="btn round" title="nút tròn">⚙️</button></header>

 <section class="card"><h2>Màu</h2>{''.join(f'<span class="sw"><i style="background:{v}"></i>--{k}<br><code>{v}</code></span>' for k, v in colors)}
  <p class="muted small">Nền trang: gradient hồng <code>#ff8cc6 → #ffb7da → #ffd8ea → #ffc0df</code> + chấm bi trắng (xem <code>body</code> trong babie-ui.css). Bảng học: navy <code>#041E42</code>.</p></section>

 <section class="card"><h2>Nút jelly</h2><div class="row">
  <button class="btn">.btn</button><button class="btn primary">.btn.primary</button><button class="btn yes">.btn.yes</button><button class="btn no">.btn.no</button>
  <button class="btn ghost">.btn.ghost</button><button class="btn" disabled>disabled</button><button class="btn primary big-l">.btn.big-l</button></div>
  <div class="fc-actions" style="margin-top:16px"><button class="btn big no"><span class="i">✗</span><b>Chưa nhớ</b><kbd>1</kbd></button><button class="btn big primary"><span class="i">⟲</span><b>Lật thẻ</b><kbd>Space</kbd></button><button class="btn big yes"><span class="i">✓</span><b>Nhớ rồi</b><kbd>2</kbd></button></div>
  <h2>Tab · chọn 2 · pill · phím</h2><div class="tabs"><button class="tab on">.tab.on</button><button class="tab">.tab</button><button class="tab">Luyện nghe</button></div>
  <p class="row" style="margin-top:12px"><span class="seg"><button class="on">Chữ Hán</button><button>Tiếng Việt</button></span><span class="pill">đã thuộc</span><span class="pill r">sai 2</span><kbd>Enter</kbd></p></section>

 <section><h2>Thẻ</h2><div class="row" style="align-items:stretch;gap:18px">
  <div class="card" style="padding:18px 20px;flex:1;min-width:220px"><b>.card</b><p class="muted">Thẻ trắng viền hồng, bóng hồng đậm phía dưới.</p></div>
  <div class="card gold today" style="padding:18px 20px;flex:1;min-width:220px"><h3 style="margin:0">.card.gold</h3><p>Thẻ hồng sọc kính, viền vàng — cho khối nổi bật (chào, tổng kết).</p></div></div></section>

 <section><h2>Bảng học navy (KHÔNG trang trí bên trong)</h2>
  <div class="board q" style="padding:34px 20px;text-align:center"><div class="big-hz">學生</div><div class="py">xuéshēng</div><div class="divider"></div><div class="vi en">student</div><div class="vi vi2">học sinh</div></div>
  <div class="choices"><button class="choice"><span class="k">1</span><span>học sinh</span></button><button class="choice ok"><span class="k">2</span><span>.choice.ok</span></button><button class="choice bad"><span class="k">3</span><span>.choice.bad</span></button><button class="choice"><span class="k">4</span><span>giáo viên</span></button></div>
  <div class="feedback ok">.feedback.ok — Chính xác!</div><div class="feedback bad">.feedback.bad — Sai rồi.</div></section>

 <section class="card"><h2>Búp bê (nhân vật tự vẽ — KHÔNG phải Barbie thật)</h2><div class="icg">{''.join(f'<div><svg style="width:90px;height:120px;display:block;margin:0 auto"><use href="#i-{n}"/></svg>{n}</div>' for n in dolls)}</div>
  <h2>Icon ({len(others)})</h2><div class="icg">{''.join(f'<div><svg><use href="#i-{n}"/></svg>{n}</div>' for n in others)}</div>
  <p class="muted small">Dùng: <code>ic('crown')</code> (babie-ui.js) hoặc <code>&lt;svg class="ic"&gt;&lt;use href="#i-crown"/&gt;&lt;/svg&gt;</code>. Sprite phải nằm trong trang (chèn icons.svg vào đầu body).</p></section>

 <section class="card"><h2>Hộp thoại · thông báo · hiệu ứng</h2><div class="row">
  <button class="btn" onclick="modal('<h3>Hộp thoại</h3><p>Nội dung… Esc hoặc bấm nền để đóng.</p>')">modal()</button>
  <button class="btn" onclick="toast('Đã lưu ♥')">toast()</button><button class="btn yes" onclick="sfx('ok');burst(this)">sfx + burst</button>
  <button class="btn" onclick="sfx('win');confetti()">confetti (dịp lớn)</button><button class="btn no" onclick="sfx('no');shake(this)">shake</button></div></section>
</div>
<div class="toast" id="toast"></div>
<script src="babie-ui.js"></script>
</body></html>
'''
open(os.path.join(OUT, 'demo.html'), 'w', encoding='utf-8').write(demo)
sz = {f: os.path.getsize(os.path.join(OUT, f)) // 1024 for f in os.listdir(OUT)}
print('Đã xuất ui_kit_babie/:', ', '.join(f'{k} ({v}KB)' for k, v in sorted(sz.items())))
