/* ===== BABIE UI KIT — tiện ích JS (không cần thư viện). Rút gọn từ app gốc (src/js/03_core.js, 05_fx.js). =====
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
