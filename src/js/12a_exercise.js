/* ---- Bài tập (theo sách bài tập): nghe–chọn, đúng/sai, ghép câu, đọc hiểu, sắp xếp từ, nghe & đọc theo, phân biệt thanh điệu.
   KHÔNG có bài viết/chép chữ Hán. Dữ liệu: data/bai_tap/*.txt (đáp án suy ra từ lời thoại của file nghe + kiến thức, xem CLAUDE.md). ---- */
const deckExs=()=>deckLessons.flatMap(l=>(l.exercises||[]).map(e=>({e,l})));
const EX_ROMAN=['I','II','III','IV','V','VI','VII','VIII','IX','X','XI','XII'];
const exAudioId=e=>e.audio?e.audio:'';
// thanh điệu: sinh 3 đáp án nhiễu bằng cách đổi dấu thanh của 1 âm tiết trong đáp án đúng
const TONE_MAP={a:'āáǎà',e:'ēéěè',i:'īíǐì',o:'ōóǒò',u:'ūúǔù',ü:'ǖǘǚǜ'};
function toneVariants(py){
  const syl=py.split(' ').filter(Boolean),out=new Set([py]);
  const swap=(s,k)=>[...s].map(ch=>{const base=ch.normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase();const t=TONE_MAP[base==='ü'?'ü':base];
    const idx=[...(TONE_MAP[base]||'')].indexOf(ch.toLowerCase());return (t&&idx>=0)?(ch===ch.toLowerCase()?t[k]:t[k].toUpperCase()):ch}).join('');
  let guard=0;
  while(out.size<4&&guard++<60){
    const w=syl.slice(),i=Math.random()*w.length|0;
    const marked=[...w[i]].map(ch=>[...Object.values(TONE_MAP).join('')].includes(ch.toLowerCase())).some(Boolean);
    if(!marked)continue;
    w[i]=swap(w[i],Math.random()*4|0);out.add(w.join(' '));
  }
  return [...out];
}
// ghi nhận 1 câu bài tập vào nhật ký ngày (đúng/sai theo kiểu 'ex'); KHÔNG đụng tiến độ từng từ (store.p) vì câu bài tập không phải từ vựng
function trackEx(ok){const d=day(today());d.m=d.m||{};(d.m.ex=d.m.ex||[0,0])[ok?0:1]++}
function exercise(list,host){
  keyHandler=null;
  const root=host||$('#stage');
  const items=list||deckExs(),multi=deckLessons.length>1;let lastL=null;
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
    if(e.kind==='sapxep')return e.items.map((it,j)=>`<div class="ex-q so" data-k="${k}" data-j="${j}"><div class="ex-t muted">Câu ${j+1}: bấm các mảnh theo thứ tự để ghép thành câu</div>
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
      return `${head}<div class="card ex" data-ex="${idx}">${hd(e,(l.exercises||[]).indexOf(e))}${body(e,idx)}<div class="ex-sum" data-sum></div>${e.kind==='theo'?'':script(e)}</div>`}).join('')}</div>`;
  const all=root.querySelector('#exAll');
  const xp=root.querySelector('#exPy'),xv=root.querySelector('#exVi');
  if(xp)xp.onchange=e=>{S.rdPy=e.target.checked;save();all.classList.toggle('py',S.rdPy)};
  if(xv)xv.onchange=e=>{S.rdVi=e.target.checked;save();all.classList.toggle('vi',S.rdVi)};
  all.querySelectorAll('audio').forEach(a=>{
    a.addEventListener('error',e=>{if(e.target===a.lastElementChild){a.hidden=true;a.parentNode.querySelector('.noaud').hidden=false}},true);
    a.addEventListener('play',()=>{if('speechSynthesis' in window)speechSynthesis.cancel();all.querySelectorAll('audio').forEach(o=>{if(o!==a)o.pause()})})});
  const finish=(card,e)=>{
    const qs=[...card.querySelectorAll('.ex-q')];if(qs.some(q=>!q.dataset.done))return;
    const s=qs.filter(q=>q.dataset.ok==='1').length,n=qs.length,old=done[e.id];
    done[e.id]={s:old?Math.max(old.s,s):s,n,t:Date.now()};save();
    const sc=card.querySelector('[data-sc]');sc.hidden=false;sc.textContent=`đúng ${done[e.id].s}/${n}`;sc.classList.toggle('r',done[e.id].s!==n);
    card.querySelector('[data-sum]').innerHTML=`<div class="feedback ${s===n?'ok':'bad'}">${s===n?'Giỏi quá! ':''}Lần này đúng ${s}/${n}${s===n?'':' — nghe lại và thử lại nha'}.</div>`;
    if(s===n){sfx('win')}
  };
  all.querySelectorAll('.card.ex').forEach(card=>{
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
          const ok=picked.join('')===it[1].replace(/[，。？！、\s]/g,'');q.dataset.done=1;q.dataset.ok=ok?1:0;
          res.innerHTML=ok?'<b style="color:#2e8b57">Đúng rồi!</b>':`<b style="color:#c0392b">Chưa đúng.</b> Đáp án: <span lang="zh-Hant">${esc(it[1])}</span>`;
          logAns();const d=day(today());d.ex=(d.ex||0)+1;ok?sfx('ok'):sfx('no');trackEx(ok);save();finish(card,e)}})}
    else if(e.kind==='theo'){
      card.querySelectorAll('.rl[data-j]').forEach(el=>el.onclick=()=>{
        all.querySelectorAll('audio').forEach(a=>a.pause());el.classList.toggle('open');
        if('speechSynthesis' in window){speechSynthesis.cancel();if(el.classList.contains('open'))speakAll([e.items[+el.dataset.j][0]])}})}
  });
}
