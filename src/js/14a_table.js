/* ================= 📊 TỪ VỰNG & TIẾN ĐỘ — bảng như Excel: lọc theo database, xem tiến độ từng từ, học/ôn đúng bộ đã lọc, tải Excel =================
   Lọc: sách · bài · cấp TOCFL · trạng thái · tìm chữ (S.tf lưu lại). Không chọn bài cụ thể thì mỗi từ hiện 1 lần (UNI, bỏ từ trùng). */
const ST_NAME={new:'Mới',learn:'Đang học',relearn:'Học lại',young:'Đã nhớ',mature:'Thuộc lâu'};
function wStatus(w){const c=store.p[w.id];if(!inSrs(c))return 'new';if(c.s==='l')return c.rl?'relearn':'learn';return c.iv>=21?'mature':'young'}
const tocLv=w=>{const x=DATA.toc&&DATA.toc.w[w.id];return x?TOC_NAME_S[x[0]]:''};
const TOC_NAME_S=['準備1','準備2','A1','A2','B1','B2','C'];
const fmtDue=c=>{if(!inSrs(c))return '';const d=c.due-Date.now();if(d<=0)return 'đến hạn';if(d<36e5)return Math.ceil(d/6e4)+' phút';
  const dt=new Date(c.due);return `${dt.getDate()}/${dt.getMonth()+1}`};
function tfRows(){
  const f=S.tf=S.tf||{b:'',l:'',t:'',st:'',q:''},weak=new Set(weakWords().map(r=>r.x.id)),q=(f.q||'').trim().toLowerCase(),qp=normPy(f.q||'');
  const base=f.l!==''&&f.b!==''?ALL:UNI;
  return base.filter(w=>{
    if(f.b!==''&&w.book!==+f.b)return false;if(f.l!==''&&w.lesson!==+f.l)return false;
    if(f.t!==''){const x=DATA.toc&&DATA.toc.w[w.id];if(f.t==='none'?x:!x||String(x[0])!==f.t&&!(f.t==='0'&&x[0]<=1))return false}
    const c=store.p[w.id]||{},s=wStatus(w);
    if(f.st==='due'&&!isDue(c))return false;if(f.st==='weak'&&!weak.has(w.id))return false;if(f.st==='star'&&!c.st)return false;if(f.st==='custom'&&!w.custom)return false;
    if(['new','learn','young','mature'].includes(f.st)&&!(s===f.st||(f.st==='learn'&&s==='relearn')))return false;
    if(q&&!(w.hz.includes(q)||normVi(w.vi).includes(normVi(q))||(w.en||'').toLowerCase().includes(q)||(qp&&normPy(w.py).includes(qp))))return false;
    return true});
}
const TF_COLS=[['hz','Chữ Hán'],['py','Pinyin'],['mean','Nghĩa'],['toc','TOCFL'],['les','Bài'],['st','Trạng thái'],['rp','Lần ôn'],['lp','Quên'],['acc','Đúng'],['due','Ôn tới']];
function tfSortKey(w,k){const c=store.p[w.id]||{},att=(c.c||0)+(c.w||0);
  return {hz:w.hz,py:normPy(w.py),mean:meanTxt(w),toc:(DATA.toc&&DATA.toc.w[w.id]||[9])[0],les:w.book*1000+w.lesson,st:['new','learn','relearn','young','mature'].indexOf(wStatus(w)),
    rp:c.rp||0,lp:c.lp||0,acc:att?(c.c||0)/att:-1,due:inSrs(c)?c.due:Infinity}[k]}
let tfShow=200;
function vocabTable(){
  view='table';gen++;PLAN_ON=false;if('speechSynthesis' in window)speechSynthesis.cancel();window.scrollTo(0,0);
  const f=S.tf=S.tf||{b:'',l:'',t:'',st:'',q:''},sort=S.tfSort||['les',1];
  let rows=tfRows();rows.sort((a,b)=>{const x=tfSortKey(a,sort[0]),y=tfSortKey(b,sort[0]);return (x<y?-1:x>y?1:0)*sort[1]});
  const bk=f.b!==''?DATA.books[+f.b]:null,soonS=new Set(srsSoonList(true)),due=rows.filter(w=>isDue(store.p[w.id])||soonS.has(w)).length,nw=newWords(rows,Infinity).length;
  const cnt=k=>rows.filter(w=>wStatus(w)===k||(k==='learn'&&wStatus(w)==='relearn')).length;
  const opt=(v,t,cur)=>`<option value="${v}" ${String(cur)===String(v)?'selected':''}>${t}</option>`;
  $('#app').innerHTML=`
  <div class="studyhead"><button class="btn" id="bBack">← Trang chủ</button><h2>📊 Từ vựng & tiến độ</h2><span class="muted small" style="font-weight:600">${rows.length} từ</span></div>
  <div class="card tf-bar">
    <select id="tfB">${opt('','Tất cả sách',f.b)}${DATA.books.map((b,i)=>opt(i,esc(b.short||b.name),f.b)).join('')}</select>
    <select id="tfL" ${bk?'':'disabled'}>${opt('','Tất cả bài',f.l)}${bk?bk.lessons.map(l=>opt(l.n,'Bài '+l.n+' '+esc(l.title||''),f.l)).join(''):''}</select>
    <select id="tfT">${opt('','Mọi cấp TOCFL',f.t)}${opt('0','準備 (trước A1)',f.t)}${[2,3,4,5,6].map(i=>opt(i,TOC_NAME_S[i],f.t)).join('')}${opt('none','Ngoài TOCFL',f.t)}</select>
    <select id="tfS">${[['','Mọi trạng thái'],['new','Mới (chưa học)'],['learn','Đang học'],['young','Đã nhớ'],['mature','Thuộc lâu'],['due','Đến hạn ôn'],['weak','💔 Từ yếu'],['star','★ Đánh dấu'],['custom','📝 Từ tự thêm']].map(([v,t])=>opt(v,t,f.st)).join('')}</select>
    <input id="tfQ" class="search" placeholder="Tìm chữ Hán / pinyin / Việt / Anh" value="${esc(f.q||'')}">
    <button class="btn ghost" id="tfClr">Bỏ lọc</button>
  </div>
  <div class="tf-sum"><span><b class="c-new">${cnt('new')}</b> mới</span><span><b class="c-learn">${cnt('learn')}</b> đang học</span><span><b class="c-young">${cnt('young')}</b> đã nhớ</span><span><b class="c-due">${cnt('mature')}</b> thuộc lâu</span>
    <span class="spacer"></span>
    <button class="btn primary" id="tfLearn" ${rows.length?'':'disabled'}>▶ Học bộ này (${rows.length})</button>
    <button class="btn" id="tfNew" ${nw?'':'disabled'} title="${newLeft()?`Hôm nay còn ${newLeft()} từ mới`:'Hôm nay đã đủ từ mới — bấm để học thêm 1 lượt (như Custom study của Anki)'}">✨ Học từ mới (${Math.min(nw,newLeft()||S.newPer)})</button>
    <button class="btn" id="tfRev" ${due?'':'disabled'}>🔁 Ôn đến hạn (${due})</button>
    <button class="btn" id="tfXls">⬇ Tải Excel</button></div>
  <div class="card tf-wrap"><table class="tf">
    <tr><th></th>${TF_COLS.map(([k,t])=>`<th data-sk="${k}" class="${sort[0]===k?'on':''}">${t}${sort[0]===k?(sort[1]>0?' ▲':' ▼'):''}</th>`).join('')}<th></th></tr>
    ${rows.slice(0,tfShow).map(w=>{const c=store.p[w.id]||{},s=wStatus(w),att=(c.c||0)+(c.w||0);
      return `<tr><td><button class="star ${c.st?'on':''}" data-st="${w.id}">★</button></td><td class="hz">${esc(w.hz)}</td><td class="pyc">${esc(w.py)}</td>
        <td class="mn">${meanInline(w)}</td><td>${tocLv(w)}</td><td class="muted small les">${f.b!==''?'Bài '+w.lesson:esc(DATA.books[w.book].short||'')+' · '+w.lesson}${w.custom?' 📝':''}${ALIAS[w.id]?' <span title="Từ trùng — dùng chung tiến độ với '+ALIAS[w.id]+'">↺</span>':''}</td>
        <td><span class="stp ${s}">${ST_NAME[s]}</span></td><td>${c.rp||''}</td><td>${c.lp||''}</td><td>${att?Math.round((c.c||0)*100/att)+'%':''}</td><td class="${isDue(c)?'due':''}">${fmtDue(c)}</td>
        <td><button class="star" style="color:var(--muted)" data-sp="${esc(w.hz)}">🔊</button></td></tr>`}).join('')}
  </table>${rows.length>tfShow?`<div class="actions"><button class="btn" id="tfMore">Hiện thêm (${rows.length-tfShow} từ nữa)</button></div>`:''}${rows.length?'':'<p class="muted" style="padding:12px">Không có từ nào khớp bộ lọc.</p>'}</div>
  <p class="hint">Bấm tiêu đề cột để sắp xếp. "Học bộ này" mở thẻ ghi nhớ / trắc nghiệm / viết / nghe với đúng các từ đang lọc; "Ôn đến hạn" chỉ ôn những từ đến hạn trong bộ lọc. ↺ = từ trùng (dùng chung tiến độ với lần xuất hiện đầu).</p>`;
  const upd=(k,v)=>{f[k]=v;if(k==='b')f.l='';tfShow=200;save();vocabTable()};
  $('#bBack').onclick=home;
  $('#tfB').onchange=e=>upd('b',e.target.value);$('#tfL').onchange=e=>upd('l',e.target.value);$('#tfT').onchange=e=>upd('t',e.target.value);$('#tfS').onchange=e=>upd('st',e.target.value);
  let qt=null;$('#tfQ').oninput=e=>{clearTimeout(qt);qt=setTimeout(()=>{const pos=e.target.selectionStart;f.q=e.target.value;vocabTable();const n=$('#tfQ');n.focus();n.setSelectionRange(pos,pos)},350)};
  $('#tfClr').onclick=()=>{S.tf={b:'',l:'',t:'',st:'',q:''};save();vocabTable()};
  document.querySelectorAll('[data-sk]').forEach(th=>th.onclick=()=>{const k=th.dataset.sk;S.tfSort=[k,sort[0]===k?-sort[1]:1];save();vocabTable()});
  document.querySelectorAll('[data-st]').forEach(b=>b.onclick=()=>{const p=P(b.dataset.st);p.st^=1;save();b.classList.toggle('on',!!p.st)});
  document.querySelectorAll('[data-sp]').forEach(b=>b.onclick=()=>speak(b.dataset.sp,true));
  const mo=$('#tfMore');if(mo)mo.onclick=()=>{tfShow+=400;vocabTable()};
  const name=()=>['📊',bk?bk.short||bk.name:'',f.l!==''?'Bài '+f.l:'',f.t!==''?(f.t==='none'?'ngoài TOCFL':f.t==='0'?'準備':TOC_NAME_S[+f.t]):'',f.st?$('#tfS').selectedOptions[0].text:'',f.q?`"${f.q}"`:''].filter(Boolean).join(' · ');
  const lessons=()=>bk&&f.l!==''?[bk.lessons.find(l=>l.n===+f.l)]:[];
  $('#tfLearn').onclick=()=>{if(rows.length)openDeck(rows,name(),lessons())};
  $('#tfNew').onclick=()=>{const ws=newWords(rows,newLeft()||S.newPer);if(ws.length)openDeck(ws,'✨ Từ mới · '+name(),lessons())};   // đủ giới hạn ngày rồi mà vẫn bấm = học thêm 1 lượt
  $('#tfRev').onclick=()=>reviewStart(rows.map(w=>w.id));
  $('#tfXls').onclick=()=>tfExcel(rows,name());
}
// Tải Excel (.csv UTF-8 có BOM — Excel / Numbers / Google Sheets mở thẳng được)
function tfExcel(rows,title){
  const q=v=>{v=v==null?'':String(v);return /[",\n;]/.test(v)?'"'+v.replace(/"/g,'""')+'"':v};
  const head=['ID','Sách','Bài','Chữ Hán','Pinyin','Nghĩa Việt','Nghĩa Anh','TOCFL','Trạng thái','Lần ôn','Quên','Đúng','Sai','Độ dễ','Khoảng cách (ngày)','Ôn tới','Đánh dấu','Từ tự thêm'];
  const lines=rows.map(w=>{const c=store.p[w.id]||{},b=DATA.books[w.book];
    return [w.id,b.short||b.name,w.lesson,w.hz,w.py,w.vi,w.en||'',tocLv(w),ST_NAME[wStatus(w)],c.rp||0,c.lp||0,c.c||0,c.w||0,inSrs(c)?(c.ef||2.5).toFixed(2):'',inSrs(c)?c.iv||'':'',
      inSrs(c)?new Date(c.due).toLocaleString('vi-VN'):'',c.st?'★':'',w.custom?'x':''].map(q).join(',')});
  dl(`Tien_do_${S.who||'hoc'}_${today()}.csv`,'﻿'+[head.join(','),...lines].join('\r\n'),'text/csv');
  toast(`Đã tải ${rows.length} từ (${title||'tất cả'}) — mở bằng Excel`);
}
