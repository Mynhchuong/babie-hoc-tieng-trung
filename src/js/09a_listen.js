/* ---- Luyện nghe: nghe (giọng máy) rồi chọn nghĩa / thanh điệu / gõ pinyin / nghe câu ----
   Chữ Hán KHÔNG hiện trước khi trả lời (trừ khi bật "Gợi ý"). Kết quả vào báo cáo qua srsPractice(kind 'ln-…'). */
const LN_KINDS=[['mean','Nghe → nghĩa'],['tone','Nghe → thanh điệu'],['type','Nghe & gõ pinyin'],['sent','Nghe câu']];
const LN_RATES=[[.6,'Chậm'],[.85,'Vừa'],[1,'Thường']];
// pinyin 1 cách đọc, bỏ phần tuỳ chọn: "yǒu (yì)diǎn" → "yǒu yìdiǎn"
const lnPy=py=>py.split('/')[0].replace(/[()（）]/g,'').replace(/\s+/g,' ').trim();
// 3 biến thể chỉ khác DẤU THANH của 1 âm tiết (nghe sai thanh thì chọn nhầm) — chạy được cả khi pinyin viết liền (xīngqí)
function toneAlts(py,n=3){
  const chars=[...py],pos=[];
  chars.forEach((ch,i)=>{const lc=ch.toLowerCase();for(const b in TONE_MAP){const k=TONE_MAP[b].indexOf(lc);if(k>=0){pos.push([i,b,k]);break}}});
  if(!pos.length)return [];
  const out=new Set(),all=[];
  pos.forEach(([i,b,k])=>{for(let t=0;t<4;t++)if(t!==k){const c=[...chars];const m=TONE_MAP[b][t];c[i]=chars[i]===chars[i].toLowerCase()?m:m.toUpperCase();all.push(c.join(''))}});
  shuffle(all).slice(0,n).forEach(x=>out.add(x));
  return [...out];
}
function lnSentences(){
  const out=[];
  deckReads().forEach(({r})=>r.lines.forEach(x=>{const [who,hz,py,vi]=x;if(who==='*'||!vi)return;const t=hz.replace(/[（(][^）)]*[）)]/g,'');if(t.length>=4&&t.length<=40)out.push({hz,py,vi})}));
  return out;
}
function listen(){
  const my=++gen,sents=lnSentences();   // ++gen: hủy các hẹn giờ của lần vẽ trước (đổi kiểu/tốc độ khi đang chờ chuyển câu)
  if(!S.lnKind||(S.lnKind==='sent'&&!sents.length))S.lnKind='mean';
  if(!S.lnRate)S.lnRate=.85;
  const kind=S.lnKind;let qs=kind==='sent'?shuffle(sents).slice(0,Math.min(20,sents.length)):order(),i=0,right=0,wrongs=[],locked=false;
  const pool=deck.length>=4?deck:ALL;
  const say=t=>speak(kind==='sent'?speakable(t):t,true,S.lnRate);
  const head=()=>`<div class="opts" style="display:flex"><span>Luyện:</span><span class="seg">${LN_KINDS.filter(k=>k[0]!=='sent'||sents.length).map(([k,t])=>`<button data-lk="${k}" class="${k==kind?'on':''}">${t}</button>`).join('')}</span>
    <span>Tốc độ:</span><span class="seg">${LN_RATES.map(([r,t])=>`<button data-lr="${r}" class="${r==S.lnRate?'on':''}">${t}</button>`).join('')}</span>
    <label><input type="checkbox" id="lnHint" ${S.lnHint?'checked':''}> Gợi ý chữ</label></div>`;
  const bindHead=()=>{
    document.querySelectorAll('[data-lk]').forEach(b=>b.onclick=()=>{S.lnKind=b.dataset.lk;save();listen()});
    document.querySelectorAll('[data-lr]').forEach(b=>b.onclick=()=>{S.lnRate=+b.dataset.lr;save();listen()});
    $('#lnHint').onchange=e=>{S.lnHint=e.target.checked;save();if(!locked)draw(true)};
  };
  const done=()=>{
    celebrate();keyHandler=null;if('speechSynthesis' in window)speechSynthesis.cancel();
    $('#stage').innerHTML=`${head()}<div class="card gold done">${ic('doll-cheer','done-doll')}<div class="score">${right}/${qs.length}</div><p>câu nghe đúng</p>
      <div class="actions">${wrongs.length?`<button class="btn primary" id="again">Nghe lại ${wrongs.length} câu sai</button>`:''}${kind==='sent'?'':learnBtn(qs)}<button class="btn" id="restart">Làm lại tất cả</button></div></div>`;
    bindHead();const a=$('#again');if(a)a.onclick=()=>{qs=shuffle(wrongs);wrongs=[];i=0;right=0;draw()};
    if(kind!=='sent')bindLearnBtn(qs);
    $('#restart').onclick=()=>listen();
  };
  const record=(w,ok,typed,kk)=>{
    logAns();
    if(w.id){srsPractice(w.id,ok,'ln-'+(kk||kind),typed)}
    else{const d=day(today());d.m=d.m||{};(d.m['ln-sent']=d.m['ln-sent']||[0,0])[ok?0:1]++}
    save();
  };
  function draw(redo){
    if(!redo&&i>=qs.length){done();return}
    locked=false;let w=qs[i],k=kind;
    // từ không có dấu thanh để đổi (toàn thanh nhẹ) thì chuyển sang chọn nghĩa
    let tOpts=null;if(k==='tone'){const base=lnPy(w.py),alts=toneAlts(base);if(alts.length<2)k='mean';else tOpts=shuffle([base,...alts.slice(0,3)])}
    const okOpt=x=>x.id!==w.id&&x.vi!==w.vi&&x.hz!==w.hz;
    let opts=null,right_=null;
    if(k==='mean'){let o=shuffle(pool.filter(okOpt)).slice(0,3);if(o.length<3)o=o.concat(shuffle(ALL.filter(x=>okOpt(x)&&!o.includes(x))).slice(0,3-o.length));opts=shuffle([w,...o]).map(x=>({t:meanTxt(x),ok:x.id===w.id}))}
    else if(k==='tone')opts=tOpts.map(t=>({t,ok:t===lnPy(w.py),py:true}));
    else if(k==='sent'){let o=shuffle(sents.filter(x=>x.vi!==w.vi)).slice(0,3);opts=shuffle([w,...o]).map(x=>({t:x.vi,ok:x.vi===w.vi}))}
    const hint=S.lnHint?`<div class="big-hz" style="font-size:${k==='sent'?30:64}px">${esc(w.hz)}</div>`:'';
    const showHz=ans=>`<div class="feedback ${ans}"><b style="font-family:var(--hz);font-size:${k==='sent'?22:26}px">${esc(w.hz)}</b> &nbsp;<b>${esc(w.py)}</b> — ${w.en!==undefined?meanInline(w):esc(w.vi)}</div>`;
    $('#stage').innerHTML=`${head()}
    <div class="progress"><span>Câu ${i+1} / ${qs.length}</span><div class="bar"><i style="width:${i*100/qs.length}%"></i></div><span>Đúng ${right}</span></div>
    <div class="board q ln"><button class="btn big primary" id="lnPlay"><span class="i">🔊</span><b>Nghe</b><kbd>Space</kbd></button>
      ${hint}<p class="muted small" id="lnQ">${k==='mean'?'Nghe rồi chọn nghĩa đúng':k==='tone'?'Nghe rồi chọn pinyin đúng dấu thanh':k==='type'?'Nghe rồi gõ pinyin (không cần dấu)':'Nghe câu rồi chọn nghĩa đúng'}</p>
      ${k==='type'?`<input id="ans" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="Gõ pinyin rồi bấm Enter" style="font-family:var(--ui)">`:''}</div>
    ${opts?`<div class="choices">${opts.map((o,j)=>`<button class="choice ${o.py?'':''}" data-k="${j}"><span class="k">${j+1}</span><span>${esc(o.t)}</span></button>`).join('')}</div>`:`<div class="fc-actions"><button class="btn big no" id="skip"><span class="i">?</span><b>Không nghe ra</b></button><button class="btn big primary" id="chk"><span class="i">✓</span><b>Kiểm tra</b><kbd>Enter</kbd></button></div>`}
    <div id="fb"></div>`;
    bindHead();
    const play=()=>say(w.hz);$('#lnPlay').onclick=()=>{play();const a=$('#ans');if(a)a.focus()};
    setTimeout(()=>{if(gen===my&&!locked)play()},250);
    const next=()=>{i++;draw()};
    if(opts){
      const pick=j=>{
        if(locked){next();return}locked=true;
        const ok=opts[j].ok,btns=document.querySelectorAll('.choice');
        btns.forEach((b,x)=>{if(opts[x].ok)b.classList.add('ok')});
        if(ok){right++;fxGood(btns[j])}else{btns[j].classList.add('bad');wrongs.push(w);fxBad(btns[j])}
        record(k==='sent'?{}:w,ok,'',k);
        $('#fb').innerHTML=showHz(ok?'ok':'bad')+`<div class="small muted" style="margin:6px 4px">${ok?'Chính xác!':'Sai rồi.'} Bấm <kbd>Enter</kbd> để tiếp · <kbd>Space</kbd> nghe lại</div>`;
        setTimeout(()=>{if(gen===my&&locked&&qs[i]===w)say(w.hz)},350);
        if(ok)setTimeout(()=>{if(gen===my&&locked&&qs[i]===w)next()},2200);
      };
      document.querySelectorAll('.choice').forEach(b=>b.onclick=()=>pick(+b.dataset.k));
      keyHandler=e=>{if(/^[1-4]$/.test(e.key)&&!locked&&opts[+e.key-1])pick(+e.key-1);else if(e.key=='Enter'&&locked&&!e.repeat)next();else if(e.code=='Space'){e.preventDefault();play()}};
    }else{
      const inp=$('#ans');inp.focus();let t0=0;
      const check=give=>{
        if(locked){if(Date.now()-t0<400)return;next();return}
        const v=normPy(inp.value);if(!give&&!v){inp.focus();return}
        locked=true;t0=Date.now();const ok=!give&&pyVariants(w.py).has(v);
        if(ok){right++;fxGood(inp)}else{wrongs.push(w);fxBad(inp)}
        record(w,ok,give?'':inp.value,k);
        $('#fb').innerHTML=showHz(ok?'ok':'bad');$('#chk').innerHTML='<span class="i">→</span><b>Câu tiếp</b><kbd>Enter</kbd>';$('#skip').style.display='none';
        setTimeout(()=>{if(gen===my&&locked&&qs[i]===w)say(w.hz)},350);
      };
      $('#chk').onclick=()=>check(false);$('#skip').onclick=()=>check(true);
      keyHandler=e=>{if(e.key=='Enter'){e.preventDefault();if(e.repeat||e.isComposing)return;check(false)}else if(e.code=='Space'&&e.target.tagName!=='INPUT'){e.preventDefault();play()}};
    }
  }
  $('#stage').innerHTML=head();bindHead();draw();
}
