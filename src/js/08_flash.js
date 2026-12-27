/* ---- Thẻ ghi nhớ ---- */
// XEN KẼ (12/2026, theo ý Ken: tab Trắc nghiệm / Viết pinyin ít dùng → ẩn, trộn ngẫu nhiên vào lúc học thẻ):
// từ CHƯA học lần nào luôn là thẻ lật (chưa thấy nghĩa thì không hỏi); từ đã học: ⅓ lật · ⅓ trắc nghiệm · ⅓ gõ pinyin. Tắt bằng S.mix=false (⚙️).
const mixKind=w=>{if(S.mix===false||!inSrs(store.p[w.id]))return 'flip';const r=Math.random();return r<.34?'flip':r<.67?'quiz':'write'};
function flash(q){
  const my=gen;let cards=q||order(),i=0,flipped=false,unknown=[],busy=false,kinds=cards.map(mixKind);
  const draw=dir=>{
    if(i>=cards.length){
      celebrate();
      $('#stage').innerHTML=`<div class="card gold done">${ic('doll-cheer','done-doll')}<div class="score">${cards.length-unknown.length}/${cards.length}</div>
      <p>từ nhớ được trong lượt này</p><div class="actions">
      ${unknown.length?`<button class="btn primary big-l" id="again">🔁 Ôn lại ${unknown.length} từ chưa nhớ</button>`:''}
      ${learnBtn(cards)}<button class="btn big-l" id="restart">↺ Học lại từ đầu</button></div></div>`;
      bindLearnBtn(cards);const a=$('#again');if(a)a.onclick=()=>flash(shuffle(unknown));$('#restart').onclick=()=>flash();return}
    const w=cards[i];flipped=false;busy=false;
    if(kinds[i]==='quiz')return drawQuiz(w);if(kinds[i]==='write')return drawWrite(w);
    keyHandler=flipKeys;
    const front=S.front=='hz'?`<div class="big-hz">${esc(w.hz)}</div>${pyHtml(w)}`:`${meanBlock(w)}`;
    $('#stage').innerHTML=`
    <div class="progress"><span>Thẻ ${i+1} / ${cards.length}</span><div class="bar"><i style="width:${i*100/cards.length}%"></i></div>
      ${P(w.id).k?'<span class="pill">đã thuộc</span>':''}</div>
    <div class="flash enter ${dir||''}" id="fc">
      <div class="stamp yes">NHỚ ✓</div><div class="stamp no">CHƯA NHỚ ✗</div>
      <div class="in">
        <div class="board face front"><span class="corner">${S.front=='hz'?'Chữ Hán':'Nghĩa'}</span>${front}<div class="tap-hint">👆 Bấm để lật · kéo phải = nhớ · kéo trái = chưa</div></div>
        <div class="board face back"><span class="corner">Đáp án</span><button class="spk" data-s title="Đọc lại">🔊</button>
          <div class="big-hz sm">${esc(w.hz)}</div><div class="py">${esc(w.py)}</div><div class="divider"></div>${meanBlock(w)}</div>
      </div></div>
    <div class="fc-actions">
      <button class="btn big" id="prev" ${i?'':'disabled'}><span class="i">←</span><b>Từ trước</b><kbd>←</kbd></button>
      <button class="btn big no" id="no"><span class="i">✗</span><b>Chưa nhớ</b><kbd>1</kbd></button>
      <button class="btn big primary" id="flipb"><span class="i">⟲</span><b>Lật thẻ</b><kbd>Space</kbd></button>
      <button class="btn big yes" id="yes"><span class="i">✓</span><b>Nhớ rồi</b><kbd>2</kbd></button>
      <button class="btn big starb ${P(w.id).st?'on':''}" id="st"><span class="i">★</span><b>${P(w.id).st?'Đã đánh dấu':'Đánh dấu'}</b><kbd>S</kbd></button>
    </div>`;
    const fc=$('#fc');
    const doFlip=()=>{flipped=!flipped;fc.classList.toggle('flip',flipped);sfx('flip');
      if(flipped)setTimeout(()=>speak(w.hz),250);else if('speechSynthesis' in window)speechSynthesis.cancel()};
    // kéo / vuốt thẻ
    let sx=0,sy=0,dx=0,drag=false,down=false;
    fc.onpointerdown=e=>{if(e.target.closest('[data-s]')||busy)return;down=true;drag=false;sx=e.clientX;sy=e.clientY;dx=0;fc.setPointerCapture(e.pointerId)};
    fc.onpointermove=e=>{if(!down)return;dx=e.clientX-sx;if(!drag&&Math.abs(dx)>10&&Math.abs(dx)>Math.abs(e.clientY-sy))drag=true;
      if(drag){fc.style.transition='none';fc.style.transform=`translateX(${dx}px) rotate(${dx/18}deg)`;
        fc.querySelector('.stamp.yes').style.opacity=Math.max(0,Math.min(1,dx/110));fc.querySelector('.stamp.no').style.opacity=Math.max(0,Math.min(1,-dx/110))}};
    fc.onpointerup=e=>{if(!down)return;down=false;
      if(!drag){if(!e.target.closest('[data-s]'))doFlip();return}
      fc.style.transition='';
      if(Math.abs(dx)>110)mark(dx>0?1:0);
      else{fc.style.transform='';fc.querySelectorAll('.stamp').forEach(x=>x.style.opacity=0)}};
    fc.querySelector('[data-s]').onclick=e=>{e.stopPropagation();speak(w.hz,true)};
    $('#flipb').onclick=doFlip;
    $('#prev').onclick=()=>{if(busy)return;i--;kinds[i]='flip';draw('from-left')};
    $('#no').onclick=()=>mark(0);$('#yes').onclick=()=>mark(1);
    $('#st').onclick=()=>toggleStar();
    if('speechSynthesis' in window)speechSynthesis.cancel();
  };
  const toggleStar=()=>{const w=cards[i];if(!w)return;const p=P(w.id);p.st^=1;save();const b=$('#st');b.classList.toggle('on',!!p.st);b.querySelector('b').textContent=p.st?'Đã đánh dấu':'Đánh dấu';
    if(p.st){sfx('ok');burst(b,8)}};
  const mark=k=>{
    if(busy||!cards[i])return;busy=true;
    const w=cards[i],p=P(w.id);logAns();if(!k){p.w++;unknown.push(w)}srsPractice(w.id,!!k,'flash');save();
    const fc=$('#fc'),btn=k?$('#yes'):$('#no');
    if(k){fxGood(btn)}else{sfx('no');combo=0;mascot('bad')}
    fc.style.transition='transform .35s ease-in, opacity .35s';fc.style.transform=`translateX(${k?520:-520}px) rotate(${k?24:-24}deg)`;fc.style.opacity=0;
    fc.querySelector(k?'.stamp.yes':'.stamp.no').style.opacity=1;
    setTimeout(()=>{if(gen===my){i++;draw()}},300);
  };
  const flipKeys=e=>{
    if(e.code=='Space'){e.preventDefault();$('#flipb')&&$('#flipb').click()}
    else if(e.key=='1'){$('#no')&&mark(0)}else if(e.key=='2'){$('#yes')&&mark(1)}
    else if(busy){}else if(e.key=='ArrowLeft'&&i>0){i--;kinds[i]='flip';draw('from-left')}else if(e.key=='ArrowRight'&&i<cards.length-1){i++;draw()}
    else if(e.key.toLowerCase()=='s'&&$('#st'))toggleStar();
  };
  keyHandler=flipKeys;
  // ---- thẻ xen kẽ: trả lời xong ghi như chế độ Trắc nghiệm / Viết (srsPractice kind quiz|quizv|write) ----
  const prog=(w,tag)=>`<div class="progress"><span>Thẻ ${i+1} / ${cards.length}</span><div class="bar"><i style="width:${i*100/cards.length}%"></i></div><span class="pill mix">${tag}</span></div>`;
  const next=()=>{if(gen!==my)return;i++;draw()};
  const result=(w,ok,kind,typed)=>{const p=P(w.id);logAns();if(!ok){p.w++;unknown.push(w)}srsPractice(w.id,ok,kind,typed);save()};
  const drawQuiz=w=>{
    const askHz=S.front=='hz',pool=deck.length>=4?deck:ALL,okOpt=x=>x.id!==w.id&&x.vi!==w.vi&&x.hz!==w.hz;
    let others=shuffle(pool.filter(okOpt)).slice(0,3);
    if(others.length<3)others=others.concat(shuffle(ALL.filter(x=>okOpt(x)&&!others.includes(x))).slice(0,3-others.length));
    const opts=shuffle([w,...others]);let locked=false;
    $('#stage').innerHTML=`${prog(w,'✦ Trắc nghiệm')}
    <div class="board q"><button class="spk" data-s>🔊</button>
      ${askHz?`<div class="big-hz" style="font-size:64px">${esc(w.hz)}</div>${pyHtml(w)}`:`${meanBlock(w)}`}</div>
    <div class="choices">${opts.map((o,k)=>`<button class="choice ${askHz?'':'hzc'}" data-k="${k}"><span class="k">${k+1}</span><span>${askHz?meanOpt(o):esc(o.hz)}${!askHz&&S.showPy?`<div class="small muted" style="font-family:var(--ui)">${esc(o.py)}</div>`:''}</span></button>`).join('')}</div>
    <div id="fb"></div>`;
    $('[data-s]').onclick=()=>speak(w.hz,true);
    const pick=k=>{
      if(locked){next();return}locked=true;
      const ok=opts[k].id===w.id,btns=document.querySelectorAll('.choice');
      btns.forEach((b,j)=>{if(opts[j].id===w.id)b.classList.add('ok')});
      if(ok)fxGood(btns[k]);else{btns[k].classList.add('bad');fxBad(btns[k])}
      result(w,ok,askHz?'quiz':'quizv');
      $('#fb').innerHTML=`<div class="feedback ${ok?'ok':'bad'}">${ok?'Chính xác!':'Sai rồi.'} <b style="font-family:var(--hz)">${esc(w.hz)}</b> ${esc(w.py)} = ${meanInline(w)} <span class="small">— bấm <kbd>Enter</kbd> để tiếp</span></div>`;
      speak(w.hz);
      if(ok)setTimeout(()=>{if(gen===my&&cards[i]===w)next()},1100);
    };
    document.querySelectorAll('.choice').forEach(b=>b.onclick=()=>pick(+b.dataset.k));
    keyHandler=e=>{if(/^[1-4]$/.test(e.key)&&!locked&&opts[+e.key-1])pick(+e.key-1);else if(e.key=='Enter'&&locked){e.preventDefault();next()}};
  };
  const drawWrite=w=>{
    let st=0,t0=0;
    $('#stage').innerHTML=`${prog(w,'✎ Gõ pinyin')}
    <div class="board q write"><button class="spk" data-s>🔊</button>
      <div class="big-hz" style="font-size:72px">${esc(w.hz)}</div>
      <p class="muted small">Gõ pinyin của chữ này — không cần dấu thanh, VD: <i>xuesheng</i> hoặc <i>xue2sheng1</i></p>
      <input id="ans" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="Gõ pinyin rồi bấm Enter" style="font-family:var(--ui)">
      <div id="fb"></div>
      <div class="fc-actions"><button class="btn big" id="hint"><span class="i">💡</span><b>Gợi ý nghĩa</b></button><button class="btn big no" id="skip"><span class="i">?</span><b>Không biết</b></button><button class="btn big primary" id="chk"><span class="i">✓</span><b>Kiểm tra</b><kbd>Enter</kbd></button></div>
    </div>`;
    const inp=$('#ans');inp.focus();$('[data-s]').onclick=()=>speak(w.hz,true);
    $('#hint').onclick=()=>{$('#fb').innerHTML=`<div class="feedback" style="background:#fff;color:var(--hot)">Nghĩa: <b>${meanInline(w)}</b></div>`;inp.focus()};
    const check=give=>{
      if(st){if(Date.now()-t0<400)return;next();return}
      const v=normPy(inp.value);if(!give&&!v){inp.focus();return}
      st=1;t0=Date.now();const ok=!give&&pyVariants(w.py).has(v);
      if(ok)fxGood(inp);else fxBad(inp);result(w,ok,'write',give?'':inp.value);
      $('#fb').innerHTML=`<div class="feedback ${ok?'ok':'bad'}">${ok?plain('Đúng rồi! 🎀'):'Chưa đúng, đáp án:'}
        <div style="margin-top:6px"><b style="font-family:var(--hz);font-size:30px">${esc(w.hz)}</b> &nbsp;<b style="font-size:26px">${esc(w.py)}</b> — ${meanInline(w)}</div></div>`;
      $('#chk').innerHTML='<span class="i">→</span><b>Từ tiếp theo</b><kbd>Enter</kbd>';$('#hint').style.display='none';$('#skip').style.display='none';speak(w.hz);
    };
    $('#chk').onclick=()=>check(false);$('#skip').onclick=()=>check(true);
    keyHandler=e=>{if(e.key=='Enter'){e.preventDefault();if(e.repeat||e.isComposing)return;check(false)}};
  };
  draw();
}

