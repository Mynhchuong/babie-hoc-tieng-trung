/* ---- Bài tập (theo sách bài tập): nghe–chọn, đúng/sai, ghép câu, đọc hiểu, sắp xếp từ, nghe & đọc theo, phân biệt thanh điệu.
   KHÔNG có bài viết/chép chữ Hán. Dữ liệu: sheet "Bài tập" của data/du_lieu.xlsx (đáp án suy ra từ lời thoại của file nghe + kiến thức, xem CLAUDE.md). ---- */
const deckExs=()=>deckLessons.flatMap(l=>[...(l.exercises||[]),...autoSx(l)].map(e=>({e,l})));
// Ghép câu TỰ SINH từ bài đọc: câu 1 dòng (4–18 chữ) có nghĩa Việt → cắt mảnh theo từ vựng của app (khớp từ dài nhất), chữ lẻ liền nhau gộp 1 mảnh.
// Không cần soạn thêm dữ liệu; id 'sx<sách>-<bài>' để lưu điểm cao nhất như bài tập thường.
let SX_DICT=null;const SX_CACHE={};
const cjk=s=>s.replace(/[^\u3400-\u9fff]/g,'');
function sxSplit(t){
  if(!SX_DICT){SX_DICT=new Set();ALL.forEach(w=>w.hz.split('/').forEach(h=>{const c=cjk(h.replace(/[（(][^）)]*[）)]/g,''));if(c&&c.length<=5)SX_DICT.add(c)}))}
  const out=[];let i=0;   // khớp từ dài nhất (5→1 chữ); chữ không có trong từ điển đứng riêng 1 mảnh
  while(i<t.length){let L=1;for(let k=Math.min(5,t.length-i);k>1;k--)if(SX_DICT.has(t.substr(i,k))){L=k;break}out.push(t.substr(i,L));i+=L}
  return out;
}
function autoSx(l){
  const key=l._bi+':'+l.n;if(SX_CACHE[key])return SX_CACHE[key];
  const b=DATA.books[l._bi],seen=new Set(),its=[];
  (l.readings||[]).forEach(r=>r.lines.forEach(([who,hz,,vi])=>{
    if(who==='*'||!vi||/[A-Za-z0-9０-９]/.test(hz))return;const t=hz.replace(/[（(][^）)]*[）)]/g,'').trim(),c=cjk(t);
    if(/[。？！?!；].+/.test(t.replace(/[。？！?!」』”]+$/,''))||c.length<4||c.length>18||seen.has(c))return;   // chỉ câu đơn
    const ps=sxSplit(c);if(ps.length<3||ps.length>9)return;seen.add(c);its.push([ps.join(' '),t,vi])}));
  const pickN=Math.min(8,its.length),sel=Array.from({length:pickN},(_,i)=>its[Math.floor(i*its.length/pickN)]);
  return SX_CACHE[key]=sel.length>=2?[{id:`sx${b.id}-${l.n}`,kind:'sapxep',title:'Ghép câu từ bài đọc',help:'Đọc nghĩa tiếng Việt rồi bấm các mảnh chữ Hán theo đúng thứ tự để ghép thành câu trong bài đọc.',audio:'',text:[],script:[],items:sel}]:[];
}
const EX_ROMAN=['I','II','III','IV','V','VI','VII','VIII','IX','X','XI','XII'];
const exAudioId=e=>e.audio?e.audio:'';
const TONE_MAP={a:'āáǎà',e:'ēéěè',i:'īíǐì',o:'ōóǒò',u:'ūúǔù',ü:'ǖǘǚǜ'};
// thanh điệu: 3 đáp án nhiễu, mỗi cái đổi dấu thanh của MỘT nguyên âm (toneAlts ở 09a_listen.js — chạy cả pinyin viết liền, có ü)
function toneVariants(py){return [py,...toneAlts(py,3).filter(x=>x!==py)]}
// ghi nhận 1 câu bài tập vào nhật ký ngày (đúng/sai theo kiểu 'ex'); KHÔNG đụng tiến độ từng từ (store.p) vì câu bài tập không phải từ vựng
function trackEx(ok){const d=day(today());d.m=d.m||{};(d.m.ex=d.m.ex||[0,0])[ok?0:1]++}
function exercise(list,host){
  keyHandler=null;
  const root=host||$('#stage');
  const items=list||deckExs(),multi=!list&&deckLessons.length>1;let lastL=null;
  const done=store.ex||(store.ex={});
  const hd=(e,idx)=>`<div class="ex-h"><span class="ex-no">${idx+1}</span><b>${esc(e.title)}</b><span class="pill ${done[e.id]&&done[e.id].s===done[e.id].n?'':'r'}" data-sc="${e.id}" ${done[e.id]?'':'hidden'}>${done[e.id]?`đúng ${done[e.id].s}/${done[e.id].n}`:''}</span></div>
    ${e.help?`<p class="muted small ex-help">${esc(e.help)}</p>`:''}
    ${e.audio?`<div class="aud"><audio controls preload="metadata">${AUDIO_EXT.map(x=>`<source src="audio/${esc(e.audio)}.${x}">`).join('')}</audio><div class="noaud" hidden>Chưa có file nghe <i>${esc(codeOf(e.audio))}</i> (đang tải về hoặc chưa cập nhật)</div></div>`:''}
    ${e.text.length?`<div class="board ex-text">${e.text.map(t=>`<p>${esc(t)}</p>`).join('')}</div>`:''}`;
  const script=e=>e.script.length?`<details class="ex-script"><summary>📜 Xem lời thoại của bài nghe</summary><div class="board rdb">${e.script.map(x=>`<div class="rl note"><div class="rhz" lang="zh-Hant">${esc(x[0])}</div>${x[1]?`<div class="rvi" style="display:block">${esc(x[1])}</div>`:''}</div>`).join('')}</div></details>`:'';
  const body=(e,k)=>{
    if(e.kind==='chon')return e.items.map((it,j)=>{const opts=it[1].length?it[1]:e.opts,m=opts.some(o=>o.length>6)?'long':'';
      return `<div class="ex-q" data-k="${k}" data-j="${j}">${it[0]?`<div class="ex-t" lang="zh-Hant">${j+1}. ${esc(it[0])}</div>`:`<div class="ex-t muted">Câu ${j+1}</div>`}
        <div class="ex-o ${m}">${opts.map((o,i)=>`<button class="ex-b" data-o="${i+1}" lang="zh-Hant">${esc(o)}</button>`).join('')}</div></div>`}).join('');
    if(e.kind==='tone')return e.items.map((it,j)=>`<div class="ex-q" data-k="${k}" data-j="${j}"><div class="ex-t"><span lang="zh-Hant" class="ex-hz">${esc(it[0])}</span></div>
        <div class="ex-o">${shuffle(toneVariants(it[1])).map(v=>`<button class="ex-b" data-v="${esc(v)}">${esc(v)}</button>`).join('')}</div></div>`).join('');
    if(e.kind==='sapxep')return e.items.map((it,j)=>`<div class="ex-q so" data-k="${k}" data-j="${j}"><div class="ex-t ${it[2]?'':'muted'}">Câu ${j+1}: ${it[2]?`<b>${esc(it[2])}</b>`:'bấm các mảnh theo thứ tự để ghép thành câu'}</div>
        <div class="so-ans" data-ans></div><div class="so-pool">${shuffle(it[0].split(' ').filter(Boolean)).map((t,i)=>`<button class="ex-b so-t" data-t="${esc(t)}" lang="zh-Hant">${esc(t)}</button>`).join('')}</div>
        <div class="row" style="gap:8px"><button class="btn" data-chk>Kiểm tra</button><button class="btn ghost" data-clr>Làm lại</button><span class="so-res" data-res></span></div></div>`).join('');
    if(e.kind==='theo')return `<div class="board rdb">${e.items.map((it,j)=>`<div class="rl" data-k="${k}" data-j="${j}"><div class="rtx"><div class="rhz" lang="zh-Hant">${j+1}. ${esc(it[0])}</div><div class="rpy">${esc(it[1])}</div><div class="rvi">${esc(it[2])}</div></div></div>`).join('')}</div>
      <p class="muted small" style="margin:6px 4px 0">Bấm vào từng câu để nghe giọng máy và xem pinyin + nghĩa; bật file nghe ở trên để nghe giọng thật rồi đọc theo.</p>`;
    return '';
  };
  root.innerHTML=`${list?'':`<div class="opts rdopts"><span class="muted small">Bài tập nghe – đọc (không có phần viết). Chọn xong hiện đúng/sai ngay.</span>
    <label><input type="checkbox" id="exPy" ${S.rdPy?'checked':''}> Pinyin</label><label><input type="checkbox" id="exVi" ${S.rdVi?'checked':''}> Tiếng Việt</label></div>`}
    <div id="exAll" class="${S.rdPy?'py ':''}${S.rdVi?'vi':''}">${items.map(({e,l},idx)=>{
      const head=multi&&l!==lastL?`<h3 class="rl-h">Bài ${l.n} · ${esc(l.title||'')}</h3>`:'';lastL=l;
      return `${head}<div class="card ex" data-ex="${idx}">${hd(e,list?idx:items.filter(x=>x.l===l).findIndex(x=>x.e===e))}${body(e,idx)}<div class="ex-sum" data-sum></div>${e.kind==='theo'?'':script(e)}</div>`}).join('')}</div>`;
  const all=root.querySelector('#exAll');
  const xp=root.querySelector('#exPy'),xv=root.querySelector('#exVi');
  if(xp)xp.onchange=e=>{S.rdPy=e.target.checked;save();all.classList.toggle('py',S.rdPy)};
  if(xv)xv.onchange=e=>{S.rdVi=e.target.checked;save();all.classList.toggle('vi',S.rdVi)};
  const bindAudio=el=>el.querySelectorAll('audio').forEach(a=>{
    a.addEventListener('error',e=>{if(e.target===a.lastElementChild){a.hidden=true;a.parentNode.querySelector('.noaud').hidden=false}},true);
    a.addEventListener('play',()=>{if('speechSynthesis' in window)speechSynthesis.cancel();all.querySelectorAll('audio').forEach(o=>{if(o!==a)o.pause()})})});
  bindAudio(all);
  const finish=(card,e)=>{
    const qs=[...card.querySelectorAll('.ex-q')];if(qs.some(q=>!q.dataset.done))return;
    const s=qs.filter(q=>q.dataset.ok==='1').length,n=qs.length,old=done[e.id];
    done[e.id]={s:old?Math.max(old.s,s):s,n,t:Date.now()};save();
    const sc=card.querySelector('[data-sc]');sc.hidden=false;sc.textContent=`đúng ${done[e.id].s}/${n}`;sc.classList.toggle('r',done[e.id].s!==n);
    card.querySelector('[data-sum]').innerHTML=`<div class="feedback ${s===n?'ok':'bad'}">${s===n?'Giỏi quá! ':''}Lần này đúng ${s}/${n}${s===n?'':' — nghe lại và thử lại nha'}. <button class="btn" data-redo>↺ Làm lại bài này</button></div>`;
    card.querySelector('[data-redo]').onclick=()=>redo(card);
    if(s===n){sfx('win')}
  };
  // làm lại 1 bài: vẽ lại riêng thẻ đó (điểm cao nhất vẫn giữ)
  const redo=card=>{const idx=+card.dataset.ex,{e}=items[idx],t=document.createElement('div');
    t.innerHTML=`<div class="card ex" data-ex="${idx}">${hd(e,+card.querySelector('.ex-no').textContent-1)}${body(e,idx)}<div class="ex-sum" data-sum></div>${e.kind==='theo'?'':script(e)}</div>`;
    const nc=t.firstElementChild;card.replaceWith(nc);bindCard(nc);bindAudio(nc);nc.scrollIntoView({block:'nearest'})};
  const bindCard=card=>{
    const idx=+card.dataset.ex,{e}=items[idx];
    if(e.kind==='chon'||e.kind==='tone'){
      card.querySelectorAll('.ex-q').forEach(q=>{const it=e.items[+q.dataset.j];
        q.querySelectorAll('.ex-b').forEach(b=>b.onclick=()=>{
          if(q.dataset.done)return;q.dataset.done=1;
          const ok=e.kind==='chon'?(+b.dataset.o===it[2]):(b.dataset.v===it[1]);q.dataset.ok=ok?1:0;
          q.querySelectorAll('.ex-b').forEach(x=>{const good=e.kind==='chon'?(+x.dataset.o===it[2]):(x.dataset.v===it[1]);if(good)x.classList.add('ok')});
          if(!ok)b.classList.add('bad');
          logAns();const d=day(today());d.ex=(d.ex||0)+1;ok?(sfx('ok')):(sfx('no'));trackEx(ok);save();
          finish(card,e)})})}
    else if(e.kind==='sapxep'){
      card.querySelectorAll('.ex-q').forEach(q=>{const it=e.items[+q.dataset.j],ans=q.querySelector('[data-ans]'),res=q.querySelector('[data-res]');let picked=[];
        const put=()=>{ans.innerHTML=picked.map((t,i)=>`<button class="ex-b so-t on" data-i="${i}" lang="zh-Hant">${esc(t)}</button>`).join('')||'<span class="muted small">…</span>';
          ans.querySelectorAll('[data-i]').forEach(b=>b.onclick=()=>{if(q.dataset.done)return;const t=picked.splice(+b.dataset.i,1)[0];
            const p=[...q.querySelectorAll('.so-pool .so-t')].find(x=>x.dataset.t===t&&x.disabled);if(p)p.disabled=false;put()})};
        put();
        q.querySelectorAll('.so-pool .so-t').forEach(b=>b.onclick=()=>{if(q.dataset.done)return;picked.push(b.dataset.t);b.disabled=true;put()});
        q.querySelector('[data-clr]').onclick=()=>{if(q.dataset.done)return;picked=[];q.querySelectorAll('.so-pool .so-t').forEach(b=>b.disabled=false);res.textContent='';put()};
        q.querySelector('[data-chk]').onclick=()=>{if(q.dataset.done||!picked.length)return;
          const alts=it[1].split(';'),ok=alts.some(a=>picked.join('')===a.replace(/[，。？！、,.?!\s「」『』：:；;]/g,''));q.dataset.done=1;q.dataset.ok=ok?1:0;   // nhiều thứ tự đúng: "câu 1;câu 2"
          res.innerHTML=ok?'<b style="color:#2e8b57">Đúng rồi!</b>':`<b style="color:#c0392b">Chưa đúng.</b> Đáp án: <span lang="zh-Hant">${esc(alts[0])}</span>`;
          logAns();const d=day(today());d.ex=(d.ex||0)+1;ok?sfx('ok'):sfx('no');trackEx(ok);save();finish(card,e)}})}
    else if(e.kind==='theo'){
      card.querySelectorAll('.rl[data-j]').forEach(el=>el.onclick=()=>{
        all.querySelectorAll('audio').forEach(a=>a.pause());el.classList.toggle('open');
        if('speechSynthesis' in window){speechSynthesis.cancel();if(el.classList.contains('open'))speakAll([e.items[+el.dataset.j][0]])}})}
  };
  all.querySelectorAll('.card.ex').forEach(bindCard);
}
