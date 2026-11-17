/* ---- Ngữ pháp: các điểm ngữ pháp của bài (công thức, giải thích, ví dụ) + bài tập ngữ pháp (dùng lại bộ máy bài tập). Nội dung do Claude tự soạn theo các điểm trong sách. ---- */
const deckGrams=()=>deckLessons.filter(l=>(l.grammar&&l.grammar.length)||(l.gex&&l.gex.length));
function grammar(){
  keyHandler=null;const ls=deckGrams(),multi=ls.length>1;
  const pt=(g,i)=>`<div class="card gp"><div class="gp-h"><span class="ex-no">${i+1}</span><b lang="zh-Hant">${esc(g.title)}</b><span class="muted small">${esc(g.vi)}</span></div>
    ${g.formula.length?`<div class="board gp-f">${g.formula.map(f=>`<div lang="zh-Hant">${esc(f)}</div>`).join('')}</div>`:''}
    ${g.notes.map(n=>`<p class="gp-n">${esc(n)}</p>`).join('')}
    ${g.tips.map(n=>`<p class="gp-t">💡 ${esc(n)}</p>`).join('')}
    <div class="board rdb gp-x">${g.ex.map((x,j)=>`<div class="rl" data-s="${esc(x[0])}"><div class="rtx"><div class="rhz" lang="zh-Hant">${esc(x[0])}</div><div class="rpy" style="display:block">${esc(x[1])}</div><div class="rvi" style="display:block">${esc(x[2])}</div></div></div>`).join('')}</div></div>`;
  $('#stage').innerHTML=`<p class="muted small" style="margin:0 4px 12px">Bấm vào câu ví dụ để nghe. Cuối mỗi bài có bài tập ngữ pháp, làm xong sẽ biết mình đã nắm chưa.</p>
    ${ls.map(l=>`${multi?`<h3 class="rl-h">Bài ${l.n} · ${esc(l.title||'')}</h3>`:''}${(l.grammar||[]).map(pt).join('')}
      ${(l.gex||[]).length?`<h3 class="rl-h">📝 Bài tập ngữ pháp${multi?` · Bài ${l.n}`:''}</h3><div class="gx" data-l="${l.n}"></div>`:''}`).join('')}`;
  $('#stage').querySelectorAll('.gp-x .rl').forEach(el=>el.onclick=()=>{if('speechSynthesis' in window){speechSynthesis.cancel();speakAll([el.dataset.s],true)}});
  $('#stage').querySelectorAll('.gx').forEach(h=>{const l=ls.find(x=>x.n==h.dataset.l);exercise((l.gex||[]).map(e=>({e,l})),h)});
}
