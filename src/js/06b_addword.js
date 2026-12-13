/* ================= ＋ THÊM TỪ (từ giáo viên dạy thêm trên lớp) =================
   Gõ chữ Hán → tự điền pinyin + nghĩa Anh (từ điển gợi ý nhúng sẵn: TOCFL + CC-CEDICT, không cần mạng), nghĩa Việt nếu từ đã có trong app.
   Lưu trong store.cw = [{id:'c<giờ>', hz, py, vi, en, b:<ID sách>, n:<bài>}] → có trong file tự lưu / sao lưu; học & ôn như từ thường.
   Đọc: có mạng thì giọng Google Dịch (translate_tts), không thì giọng máy. */
const GOIY_RAW=/*__GOIY__*/'';
let GOIY=null;
function goiy(){   // chữ Hán -> [pinyin, nghĩa Anh]
  if(GOIY)return GOIY;GOIY={};
  GOIY_RAW.split('\n').forEach(l=>{if(!l||l[0]==='#')return;const [h,p,e]=l.split('\t');if(!GOIY[h])GOIY[h]=[p,e||'']});
  ALL.forEach(w=>{const h=w.hz.split('/')[0].replace(/[（(][^）)]*[）)]/g,'');if(!GOIY[h]||!w.custom)GOIY[h]=[w.py,w.en||(GOIY[h]||[])[1]||'']});
  return GOIY;
}
// gợi ý cho 1 từ: khớp nguyên từ; không có thì ghép pinyin từng đoạn dài nhất
function suggest(hz){
  const D=goiy(),t=hz.replace(/\s/g,'');if(!t)return null;
  const known=ALL.find(w=>w.hz===t||w.hz.split('/').includes(t));
  if(D[t])return {py:D[t][0],en:D[t][1],vi:known?known.vi:'',known};
  const py=[];let i=0;
  while(i<t.length){let L=0;for(let k=Math.min(4,t.length-i);k>0;k--)if(D[t.substr(i,k)]){L=k;break}
    if(!L){py.push('?');i++;continue}py.push(D[t.substr(i,L)][0]);i+=L}
  return {py:py.join(' '),en:'',vi:'',known:null,guess:true};
}
// nạp từ thêm vào ALL / UNI / bài học lúc khởi động và khi vừa thêm
// TỪ ĐÃ CÓ TRONG SÁCH (theo ý Ken: "trùng thì lấy từ trong sách, khỏi học lại"): cùng chữ Hán (+ cùng pinyin nếu có gõ) → dùng chung 1 thẻ tiến độ
// với từ trong sách (giống từ trùng giữa các bài: ALIAS/SIB), hiện pinyin + nghĩa của sách; không tính là từ mới, không đếm / ôn 2 lần.
// Nhiều từ trong sách cùng chữ (會 biết / sẽ) → ưu tiên từ có nghĩa Việt trùng chữ với nghĩa đã gõ.
const _tk=s=>new Set(String(s||'').toLowerCase().split(/[\s,;()/.…:\-–!?"']+/).filter(t=>t.length>1));
function bookMatch(hz,py,vi){
  const h=String(hz||'').replace(/\s/g,'');if(!h)return null;
  let c=UNI.filter(w=>!w.custom&&(w.hz===h||w.hz.split('/').includes(h)));
  if(py){const k=normPy(py);c=c.filter(w=>pyVariants(w.py).has(k))}
  if(!c.length)return null;
  const t=_tk(vi);return c.find(w=>[..._tk(w.vi)].some(x=>t.has(x)))||c[0];
}
function cwWord(c){
  const bi=DATA.books.findIndex(b=>b.id===c.b),l=c.dk?deckOf(c.dk):bi>=0&&DATA.books[bi].lessons.find(x=>x.n===c.n);   // từ của bộ riêng: gắn theo mã bộ dk
  const r=bookMatch(c.hz,c.py,c.vi);
  return r?{id:c.id,hz:r.hz,py:r.py,vi:EDIT[c.id]||r.vi,orig:r.vi,en:r.en||c.en||'',book:bi>=0?bi:0,lesson:l?l.n:0,custom:1,ref:r.id,_l:l||null}
          :{id:c.id,hz:c.hz,py:c.py,vi:EDIT[c.id]||c.vi,orig:c.vi,en:c.en||'',book:bi>=0?bi:0,lesson:l?l.n:0,custom:1,_l:l||null};
}
// nối tiến độ từ tự thêm vào từ trong sách (nhóm SIB dùng chung object store.p)
function cwLink(id,ref){
  const c0=ALIAS[ref]||ref;ALIAS[id]=c0;
  const g=SIB[c0]||(SIB[c0]=[c0]);if(!g.includes(id))g.push(id);g.forEach(x=>{SIB[x]=g});
  const os=g.map(x=>store.p[x]).filter(Boolean);if(os.length){const best=os.reduce((a,b)=>cardWt(b)>cardWt(a)?b:a);linkP(c0,best)}
}
function cwLoad(c){const w=cwWord(c);ALL.push(w);if(w.ref)cwLink(w.id,w.ref);else UNI.push(w);if(w._l)(w._l._w=w._l._w||[]).push(w);try{BYID[w.id]=w}catch(e){}return w}   // lúc khởi động BYID (13_review) chưa có → nó tự lấy từ ALL
(store.cw=store.cw||[]).forEach(cwLoad);
const customWords=()=>ALL.filter(w=>w.custom);
function cwDelete(id){
  store.cw=store.cw.filter(c=>c.id!==id);delete store.p[id];   // từ nối với sách: chỉ gỡ khỏi bộ, tiến độ của từ trong sách vẫn giữ
  if(ALIAS[id]){const g=SIB[ALIAS[id]];if(g){const i=g.indexOf(id);if(i>=0)g.splice(i,1)}delete SIB[id];delete ALIAS[id]}
  const w=ALL.find(x=>x.id===id);if(!w)return;
  [ALL,UNI,w._l?w._l._w:null].forEach(a=>{if(a){const i=a.indexOf(w);if(i>=0)a.splice(i,1)}});
  try{delete BYID[id]}catch(e){}save();
}
const gTTS=t=>`https://translate.google.com/translate_tts?ie=UTF-8&client=tw-ob&tl=zh-TW&q=${encodeURIComponent(t)}`;

function showAddWord(pre){   // pre = "<ID sách>:<bài>" chọn sẵn (VD "my:2" = bộ từ riêng thứ 2)
  if(typeof pre!=='string')pre='';
  const lsn=S.last&&DATA.books[S.last.b]?{b:DATA.books[S.last.b].id,n:S.last.n}:{b:DATA.books[S.book].id,n:1},cur=pre||`${lsn.b}:${lsn.n}`;
  const opt=DATA.books.map(b=>b.lessons.map(l=>`<option value="${b.id}:${l.n}" ${`${b.id}:${l.n}`===cur?'selected':''}>${b.my?'📝 '+esc(l.title):esc(b.short||b.name)+' · Bài '+l.n}</option>`).join('')).join('');
  const m=modal(`<h3>${ic('wand','',"width:34px;height:34px;vertical-align:-8px")} Thêm từ mới</h3>
    <p class="muted small">Từ giáo viên dạy thêm trên lớp: gõ chữ Hán, app tự điền pinyin + nghĩa Anh; kiểm tra lại rồi bấm Lưu. Từ mới vào bài đã chọn, học và ôn như từ trong sách.</p>
    <div class="aw">
      <label>Chữ Hán<input id="awHz" lang="zh-Hant" autocomplete="off" placeholder="VD: 學期"></label>
      <div id="awInfo" class="muted small"></div>
      <label>Pinyin<input id="awPy" autocomplete="off" placeholder="tự điền"></label>
      <label>Nghĩa Anh<input id="awEn" autocomplete="off" placeholder="tự điền (nếu có trong từ điển)"></label>
      <label>Nghĩa Việt<input id="awVi" autocomplete="off" placeholder="gõ nghĩa tiếng Việt"></label>
      <label>Thuộc bài<select id="awL">${opt}</select></label>
    </div>
    <div class="row" style="gap:8px;margin-top:10px"><button class="btn" id="awSpk">🔊 Nghe</button><a class="btn" id="awGg" target="_blank" rel="noopener">🌐 Tra Google Dịch</a>
      <span class="spacer"></span><button class="btn primary" id="awSave">💾 Lưu từ</button></div>
    ${customWords().length?`<h4>Từ đã thêm (${customWords().length})</h4><div id="awList">${customWords().slice().reverse().map(w=>`<div class="logrow"><span><b class="hzs">${esc(w.hz)}</b> ${esc(w.py)} <span class="muted small">${meanInline(w)} · Bài ${w.lesson}</span></span><button class="btn" data-awdel="${w.id}" title="Xoá từ này">🗑</button></div>`).join('')}</div>`:''}`);
  const hz=$('#awHz'),py=$('#awPy'),en=$('#awEn'),vi=$('#awVi'),info=$('#awInfo'),gg=$('#awGg');let auto={};
  const fill=()=>{const t=hz.value.trim();gg.href=`https://translate.google.com/?sl=zh-TW&tl=vi&text=${encodeURIComponent(t)}`;
    const s=t&&suggest(t);
    // chỉ ghi đè ô người dùng chưa sửa tay
    [[py,'py'],[en,'en'],[vi,'vi']].forEach(([el,k])=>{if(!el.value||el.value===auto[k])el.value=s?s[k]||'':''});auto=s||{};
    info.innerHTML=!s?'':s.known?`📚 Từ này đã có trong sách: <b>${esc(DATA.books[s.known.book].short||'')} · Bài ${s.known.lesson}</b> (${esc(s.known.vi)}) — lưu vào đây sẽ <b>dùng chung tiến độ</b>, không phải học lại.`
      :s.guess?(s.py.includes('?')?'Có chữ chưa có trong từ điển gợi ý (dấu ?) — gõ pinyin tay nhé.':'Pinyin ghép từng chữ — kiểm tra lại thanh điệu nhé.'):'';
  };
  hz.oninput=fill;hz.focus();
  $('#awSpk').onclick=()=>{const t=hz.value.trim();if(!t)return;if(navigator.onLine){const a=new Audio(gTTS(t));a.play().catch(()=>speakTTS(t))}else speakTTS(t)};
  $('#awSave').onclick=()=>{
    const t=hz.value.trim(),p=py.value.trim(),v=vi.value.trim(),e=en.value.trim(),[bs,ns]=$('#awL').value.split(':'),b=bs===MY_ID?MY_ID:+bs,n=+ns,dk=b===MY_ID?(MYB.lessons.find(x=>x.n===n)||{}).dk:undefined;
    if(!t||!/[㐀-鿿]/.test(t)){toast('Gõ chữ Hán trước nha');hz.focus();return}
    if(!p||p.includes('?')){toast('Thiếu pinyin');py.focus();return}
    if(!v&&!e){toast('Gõ nghĩa (Việt hoặc Anh) nha');vi.focus();return}
    const c=dk?{id:'c'+Date.now().toString(36),hz:t,py:p,vi:v||e,en:e,b,dk}:{id:'c'+Date.now().toString(36),hz:t,py:p,vi:v||e,en:e,b,n};store.cw.push(c);cwLoad(c);save();
    toast(plain(`Đã thêm ${t} ♥`));m.remove();showAddWord($('#awL')?'':`${b}:${n}`);
  };
  m.querySelectorAll('[data-awdel]').forEach(x=>x.onclick=()=>{const w=ALL.find(y=>y.id===x.dataset.awdel);if(w&&confirm(`Xoá từ ${w.hz}? (tiến độ học của từ này cũng mất)`)){cwDelete(w.id);m.remove();showAddWord()}});
}
