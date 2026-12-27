/* ================= STUDY ================= */
const deckReads=()=>deckLessons.flatMap(l=>(l.readings||[]).map(r=>({r,l})));
// deckPick: bộ con của deck khi vào bài đã học dở — 'new' chưa học · 'studied' đã học (ôn lại) · 'all' cả bài · null = chưa chọn (hỏi)
var deckPick=null,deckSub=null;   // deckSub: danh sách CHỐT lúc chọn (học xong từ mới thì chúng thành 'đã học' — không chốt thì "Học lại từ đầu" ra 0/0)
const studied_=w=>inSrs(store.p[w.id]);
const deckView=()=>deckPick!=='all'&&deckSub&&deckSub.length?deckSub:deck;
// ask: chỉ hỏi Học tiếp / Ôn lại / Học lại khi người học tự bấm vào bài (thẻ bài / chọn nhiều bài); app tự mở bộ thẻ thì học cả bộ
function openDeck(words,name,lessons,ask){deck=words.slice();deckLessons=lessons||[];deckName=name;combo=0;deckPick=ask?null:'all';deckSub=null;{const d=day(today());d.l=d.l||[];if(!d.l.includes(name))d.l.push(name);}mode='flash';search='';study()}
function study(){
  if(view!=='study')window.scrollTo(0,0);   // vào bài từ trang chủ đã cuộn xuống → về đầu trang
  view='study';gen++;if(typeof duelPushSoon==='function')duelPushSoon();
  const modes=[['flash','Thẻ ghi nhớ','heart'],['quiz','Trắc nghiệm','star',1],['write','Viết pinyin','lipstick',1],['listen','Luyện nghe','bow'],['list','Danh sách','envelope']];combo=0;
  if(deckReads().length)modes.push(['read','Bài đọc','glasses']);
  if(deckGrams().length)modes.push(['gr','Ngữ pháp','wand']);
  if(deckExs().length)modes.push(['ex','Bài tập','flower']);
  if(!modes.some(m=>m[0]==mode))mode='flash';
  $('#app').innerHTML=`
  <div class="studyhead">
    <button class="btn" id="bBack">← Trang chủ</button>
    ${deckLessons.length===1&&DATA.books[deckLessons[0]._bi]?`<span class="bk-mini">${coverHTML(DATA.books[deckLessons[0]._bi])}</span>`:ic('tiara','',"width:42px;height:42px")}<h2>${esc(deckName)}</h2><span class="muted small" style="font-weight:600">${deck.length} từ</span>
    <span class="timer" id="tmr">⏱ Hôm nay: ${fmt((LOG[today()]||{s:0}).s)}</span>
    <button class="btn round" id="bOpt" title="Tùy chọn">⚙️</button>
  </div>
  ${planBar()}
  <div class="tabs modes">${modes.filter(m=>!m[3]||m[0]===mode).map(m=>`<button class="tab ${m[0]==mode?'on':''}" data-m="${m[0]}">${ic(m[2],'tab-ic')}${m[1]}</button>`).join('')}</div>
  <div class="opts" id="opts" style="display:${S.optOpen?'flex':'none'}">
    <span>Mặt trước:</span>
    <span class="seg"><button data-f="hz" class="${S.front=='hz'?'on':''}">Chữ Hán</button><button data-f="vi" class="${S.front=='vi'?'on':''}">Nghĩa</button></span>
    <span>Nghĩa:</span><span class="seg">${[['both','Anh + Việt'],['vi','Việt'],['en','Anh']].map(([k,t])=>`<button data-lg="${k}" class="${LANG()===k?'on':''}">${t}</button>`).join('')}</span>
    <label><input type="checkbox" id="oPy" ${S.showPy?'checked':''}> Hiện pinyin</label>
    <label><input type="checkbox" id="oSh" ${S.shuffle?'checked':''}> Trộn thứ tự</label>
    <label title="Từ đã học thỉnh thoảng hiện dạng trắc nghiệm / gõ pinyin thay cho thẻ lật"><input type="checkbox" id="oMix" ${S.mix!==false?'checked':''}> Xen trắc nghiệm / gõ pinyin</label>
    <label><input type="checkbox" id="oSnd" ${S.sound?'checked':''}> Âm thanh hiệu ứng</label>
    ${isWork()?`<label><input type="checkbox" id="oSpk" ${S.workMute?'checked':''}> Im lặng (chỗ làm)</label>`:''}
  </div>
  <div id="stage"></div>${mascotHTML()}`;bindMascot();bindPlan();
  {const tb=$('.tabs.modes'),on=tb&&tb.querySelector('.tab.on');if(on&&tb.scrollWidth>tb.clientWidth)tb.scrollLeft=on.offsetLeft-tb.offsetLeft-12}   // điện thoại: tab đang chọn luôn nhìn thấy
  $('#bBack').onclick=()=>{if('speechSynthesis' in window)speechSynthesis.cancel();home()};
  $('#bOpt').onclick=()=>{S.optOpen=!S.optOpen;save();$('#opts').style.display=S.optOpen?'flex':'none'};
  document.querySelectorAll('[data-m]').forEach(t=>t.onclick=()=>{mode=t.dataset.m;study()});
  document.querySelectorAll('[data-f]').forEach(t=>t.onclick=()=>{S.front=t.dataset.f;save();study()});
  document.querySelectorAll('[data-lg]').forEach(t=>t.onclick=()=>{S.lang=t.dataset.lg;save();study()});
  $('#oPy').onchange=e=>{S.showPy=e.target.checked;save();study()};
  $('#oSh').onchange=e=>{S.shuffle=e.target.checked;save();study()};
  $('#oMix').onchange=e=>{S.mix=e.target.checked;save();if(mode==='flash')study()};
  $('#oSnd').onchange=e=>{S.sound=e.target.checked;save()};
  const oSpk=$('#oSpk');if(oSpk)oSpk.onchange=e=>{S.workMute=e.target.checked;save();if(!e.target.checked)speak('你好')};
  if(!deck.length){$('#stage').innerHTML='<div class="card gold done muted">Chưa có từ nào ở đây.</div>';return}
  const run=()=>({flash,quiz,write,listen,list,read:reading,ex:()=>exercise(),gr:grammar})[mode]();
  if(['flash','quiz','write','listen'].includes(mode)&&deckPick===null){
    if(deck.some(studied_)){pickScreen(run);return}   // vào lại bài đã học dở → hỏi học tiếp / ôn lại / học lại
    deckPick='all';   // bài mới tinh: học cả bài, đổi chế độ giữa chừng không hỏi nữa
  }
  run();
}
// học xong 1 lượt: nút ôn ngay các từ VỪA HỌC đang hẹn quay lại (1 / 10 phút) — mở phiên Ôn tập chỉ với các từ đó (tới giờ thì hỏi, chưa tới thì đếm ngược)
const learningOf=ws=>[...new Set(ws)].filter(w=>{const c=store.p[w.id];return inSrs(c)&&c.s==='l'});
function learnBtn(ws){const l=learningOf(ws);if(!l.length)return '';
  const m=Math.max(0,Math.ceil((Math.min(...l.map(w=>store.p[w.id].due))-Date.now())/6e4));
  return `<button class="btn big-l" id="lrnRv" title="Ôn đúng giờ hẹn như Anki: từ đúng quay lại sau 10 phút, từ sai sau 1 phút">⏳ Ôn ${l.length} từ vừa học${m?` (từ đầu tiên sau ${m} phút)`:''}</button>`}
function bindLearnBtn(ws){const b=$('#lrnRv');if(b)b.onclick=()=>{if('speechSynthesis' in window)speechSynthesis.cancel();reviewStart(learningOf(ws).map(w=>w.id))}}
const order=()=>{const d=deckView();return S.shuffle?shuffle(d):d.slice()};
// màn hỏi khi vào bài đã học dở (theo ý Ken: lấy tiến độ đã lưu, hỏi học lại hay không — trước đây vào lại là bắt học cả bài từ thẻ 1)
function pickScreen(run){
  const nNew=deck.filter(w=>!studied_(w)).length,nSt=deck.length-nNew,nK=deck.filter(w=>(store.p[w.id]||{}).k).length,nDue=deck.filter(w=>isDue(store.p[w.id])).length;
  const go=k=>{deckPick=k;deckSub=k==='new'?deck.filter(w=>!studied_(w)):k==='studied'?deck.filter(studied_):null;run()};
  $('#stage').innerHTML=`<div class="card pick">
    <h3>Bài này bạn đã học ${nSt}/${deck.length} từ</h3>
    <p class="muted">Đã thuộc <b>${nK}</b> · đang học <b>${nSt-nK}</b> · chưa học <b>${nNew}</b>${nDue?` · <b>${nDue}</b> từ đến hạn ôn`:''}</p>
    <div class="pick-b">
      ${nNew?`<button class="btn primary big-l" data-pk="new">▶ Học tiếp ${nNew} từ chưa học</button>`:''}
      <button class="btn ${nNew?'':'primary'} big-l" data-pk="studied">🔁 Ôn lại ${nSt} từ đã học</button>
      <button class="btn big-l" data-pk="all">↺ Học lại cả bài (${deck.length})</button></div>
    ${nDue?`<p class="muted small">Muốn ôn đúng lịch (kiểu Anki) thì về trang chủ bấm "🔁 Ôn tập".</p>`:''}</div>`;
  document.querySelectorAll('[data-pk]').forEach(b=>b.onclick=()=>go(b.dataset.pk));
  keyHandler=e=>{if(e.key==='Enter'){e.preventDefault();go(nNew?'new':'studied')}};
}
const pyHtml=w=>S.showPy?`<div class="py">${esc(w.py)}</div>`:'';

