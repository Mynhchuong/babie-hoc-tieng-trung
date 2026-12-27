/* ================= 📝 BỘ TỪ RIÊNG (từ vựng ngoài sách: lớp học thêm, du học, phim…) =================
   Một "cuốn sách ảo" MYB (id 'my') nằm cuối DATA.books; mỗi bộ từ = 1 "bài" → dùng lại toàn bộ chế độ học / ôn / 📊 / đồng bộ.
   store.decks = [{id:'d<giờ>', name, t}] ; từ của bộ = store.cw có b:'my', dk:<id bộ> (06b_addword nạp vào ALL / UNI / bài).
   Số "bài" n của bộ tính lúc tải theo thứ tự tạo (t) → 2 máy cùng tạo bộ khi đồng bộ cũng không lẫn từ (từ gắn theo dk, không theo n).
   File này phải chạy TRƯỚC 06b_addword (nạp store.cw). */
const MY_ID='my';
store.decks=store.decks||[];
COVER_COL[MY_ID]=['#f39ac0','#d4568f'];
const MYB={id:MY_ID,name:'Từ của mình',short:'Của mình',my:1,lessons:[]};
DATA.books.push(MYB);
const MY_BI=DATA.books.length-1;
function myLessons(){   // dựng lại các "bài" từ store.decks (giữ object cũ để không mất _w)
  const old=new Map(MYB.lessons.map(l=>[l.dk,l]));
  MYB.lessons=store.decks.slice().sort((a,b)=>(a.t||0)-(b.t||0)).map((d,i)=>{const l=old.get(d.id)||{dk:d.id,words:[],_w:[],_bi:MY_BI};l.n=i+1;l.title=d.name;l.titleVi='📝 Bộ từ riêng';return l});
}
myLessons();
const deckOf=dk=>MYB.lessons.find(l=>l.dk===dk);
function deckCreate(name){const d={id:'d'+Date.now().toString(36),name:(name||'').trim()||'Bộ từ mới',t:Date.now()};store.decks.push(d);myLessons();save();return deckOf(d.id)}
function deckDelete(dk){
  (store.cw||[]).filter(c=>c.dk===dk).forEach(c=>cwDelete(c.id));
  store.decks=store.decks.filter(d=>d.id!==dk);[...sel].forEach(k=>{if(k.startsWith(MY_BI+':'))sel.delete(k)});   // số bài của các bộ đánh lại → bỏ chọn bộ riêng
  MYB.lessons=MYB.lessons.filter(l=>l.dk!==dk);myLessons();save();
}

// ---- dán cả danh sách: mỗi dòng 1 từ. Nhận: "漢字<Tab>pinyin<Tab>nghĩa", "漢字 | nghĩa", "漢字 (pinyin)<Tab>nghĩa" (Quizlet / bản tải của app), "漢字 nghĩa"…
const PY_MARK=/[āǎēěīǐōǒūǔǖǘǚǜ]|[a-z][1-5](\s|$)/i, VI_MARK=/[ăâđêôơưạảãẹẻẽịỉĩọỏõụủũựứừửữớờởỡộốồổỗệếềểễậấầẩẫặắằẳẵỳỷỹỵ]/i;
const looksPy=(s,hz)=>/^[a-zA-Z'’ āáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜü1-5()·\/-]+$/.test(s)&&(PY_MARK.test(s)||(hz&&normPy(s)===normPy((suggest(hz)||{}).py||'#')));
function parseList(txt){
  return txt.split(/\r?\n/).map(l=>l.trim()).filter(l=>l&&/[㐀-鿿]/.test(l)).map(line=>{
    let f=line.includes('\t')?line.split('\t'):line.includes('|')?line.split('|'):null;
    if(!f){const m=line.match(/^([㐀-鿿／/]+(?:\s*[（(][^）)]*[）)])?)\s*[-–—=:：,，]?\s*(.*)$/);f=m?[m[1],m[2]]:[line]}
    f=f.map(x=>x.trim()).filter(Boolean);
    let hz=f.shift()||'',py='',mean=[];
    const inP=hz.match(/^(.*?)\s*[（(]([^）)]+)[）)]\s*$/);if(inP&&looksPy(inP[2],inP[1])){hz=inP[1];py=inP[2]}
    hz=hz.replace(/\s+/g,'');
    f.forEach(x=>{if(!py&&looksPy(x,hz))py=x;else mean.push(x)});
    const s=suggest(hz)||{};let vi='',en='';
    mean.forEach(x=>{if(VI_MARK.test(x)||!/^[\x20-\x7e’–—]+$/.test(x))vi=vi?vi+'; '+x:x;else en=en?en+'; '+x:x});
    if(!py)py=s.py||'';if(!en)en=s.en||'';if(!vi&&s.vi)vi=s.vi;
    const bk=bookMatch(hz,py,vi);   // đã có trong sách → dùng chung tiến độ, lấy pinyin + nghĩa của sách
    if(bk)return {hz:bk.hz,py:bk.py,vi:bk.vi,en:bk.en||en,book:bk,bad:''};
    return {hz,py,vi,en,bad:!hz||!py||py.includes('?')?'thiếu pinyin':!vi&&!en?'thiếu nghĩa':''};
  });
}

// ---- quản lý 1 bộ: đổi tên, thêm 1 từ, dán danh sách, xoá từ, xoá bộ
function deckManage(dk){
  const l=deckOf(dk);if(!l)return;
  const ws=()=>(l._w||[]).filter(w=>w.custom);
  const m=modal(`<h3>📝 ${esc(l.title)}</h3>
    <div class="field">Tên bộ: <input id="dkName" value="${esc(l.title)}" style="min-width:220px"> <button class="btn" id="dkRen">Đổi tên</button></div>
    <h4>Dán cả danh sách</h4>
    <p class="muted small">Mỗi dòng 1 từ — chép từ Quizlet, Excel, Google Sheet, Zalo… đều được. VD: <code>學期	xuéqí	học kỳ</code> · <code>學期 | học kỳ</code> · <code>學期 học kỳ</code>. Thiếu pinyin / nghĩa Anh thì app tự điền.</p>
    <textarea id="dkPaste" rows="6" lang="zh-Hant" placeholder="學期	học kỳ&#10;獎學金	học bổng&#10;宿舍 (sùshè)	ký túc xá"></textarea>
    <div class="row" style="gap:8px;margin-top:8px"><button class="btn" id="dkPrev">👀 Xem trước</button><button class="btn" id="dkOne">＋ Thêm 1 từ</button></div>
    <div id="dkOut"></div>
    <h4>Các từ trong bộ (${ws().length})</h4>
    <div id="dkList">${ws().length?ws().map(w=>`<div class="logrow"><span><b class="hzs">${esc(w.hz)}</b> ${esc(w.py)} <span class="muted small">${meanInline(w)}</span></span><button class="btn" data-dkdel="${w.id}" title="Xoá từ">🗑</button></div>`).join(''):'<p class="muted small">Chưa có từ nào — dán danh sách ở trên hoặc bấm "＋ Thêm 1 từ".</p>'}</div>
    <div class="row" style="margin-top:14px"><span class="spacer"></span><button class="btn no" id="dkDel">🗑 Xoá cả bộ</button></div>`);
  $('#dkRen').onclick=()=>{const d=store.decks.find(x=>x.id===dk);d.name=$('#dkName').value.trim()||d.name;myLessons();save();toast('Đã đổi tên bộ');m.remove();deckManage(dk)};
  $('#dkOne').onclick=()=>{m.remove();showAddWord(`${MY_ID}:${l.n}`)};
  let rows=[];
  $('#dkPrev').onclick=()=>{rows=parseList($('#dkPaste').value);const ok=rows.filter(r=>!r.bad);
    $('#dkOut').innerHTML=rows.length?`<div class="dk-prev">${rows.map(r=>`<div class="logrow ${r.bad?'bad':''}"><span><b class="hzs">${esc(r.hz)}</b> ${esc(r.py)} <span class="muted small">${esc(r.en)}${r.en&&r.vi?' · ':''}${esc(r.vi)}</span></span><span class="small">${r.bad?'⚠️ '+r.bad:r.book?`📚 đã có ở ${esc(DATA.books[r.book.book].short||'')} · Bài ${r.book.lesson} → dùng chung tiến độ`:'✓ từ mới'}</span></div>`).join('')}</div>
      ${rows.some(r=>r.book)?`<p class="muted small">📚 ${rows.filter(r=>r.book).length} từ đã có trong sách: học ở đâu cũng tính chung, đã thuộc ở sách thì ở đây cũng thuộc — khỏi học lại.</p>`:''}
      <div class="row" style="gap:8px;margin-top:8px"><button class="btn primary" id="dkSave" ${ok.length?'':'disabled'}>💾 Lưu ${ok.length} từ vào bộ</button>${rows.length>ok.length?`<span class="muted small">${rows.length-ok.length} dòng thiếu pinyin/nghĩa sẽ bỏ qua — sửa trong ô dán rồi xem trước lại.</span>`:''}</div>`
      :'<p class="muted small">Không thấy dòng nào có chữ Hán.</p>';
    const sv=$('#dkSave');if(sv)sv.onclick=()=>{let n=0;const have=new Set(ws().map(w=>w.hz));
      ok.forEach((r,i)=>{if(have.has(r.hz))return;have.add(r.hz);const c={id:'c'+Date.now().toString(36)+i,hz:r.hz,py:r.py,vi:r.vi||r.en,en:r.en,b:MY_ID,dk};store.cw.push(c);cwLoad(c);n++});
      save();toast(plain(`Đã thêm ${n} từ vào bộ ♥`));m.remove();deckManage(dk)}};
  m.querySelectorAll('[data-dkdel]').forEach(x=>x.onclick=()=>{cwDelete(x.dataset.dkdel);m.remove();deckManage(dk)});
  $('#dkDel').onclick=()=>{if(confirm(`Xoá bộ "${l.title}" và ${ws().length} từ trong đó? (tiến độ học các từ này cũng mất)`)){deckDelete(dk);m.remove();home()}};
}
function deckNew(){
  const name=prompt('Tên bộ từ mới (VD: Từ lớp cô Lâm, Du học, Phim…):','');if(name===null)return;
  const l=deckCreate(name);S.book=MY_BI;save();home();deckManage(l.dk);
}
