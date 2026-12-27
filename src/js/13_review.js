/* ================= ÔN TẬP NGẮT QUÃNG (kiểu Anki) =================
   Mỗi từ là 1 thẻ trong store.p[id] (id = sách-bài-thứ tự → dùng chung cho mọi sách, thêm sách mới là tự có).
   Trường thêm: due (ms đến hạn) · iv (khoảng cách, ngày) · ef (độ dễ) · s ('l' đang học | 'r' đã thuộc) · ls (bước học) · rp (lần ôn) · lp (lần quên)
   Từ vào sổ ôn khi bồ trả lời ở Thẻ ghi nhớ / Trắc nghiệm / Viết (srsPractice). Ôn tập chỉ chấm lịch cho thẻ đã đến hạn.
   "ĐÃ THUỘC" (p.k) = thẻ đã qua bước học (s==='r'): trả lời đúng lúc học chỉ là bước 1, phải nhớ lại được ở Ôn tập (sau vài phút) mới tính thuộc.
   Trả lời sai lúc học KHÔNG gỡ thuộc — chỉ gọi ôn sớm; Ôn tập mới quyết định (Quên → đang học lại). */
// ---- Thông số theo Anki (bộ lập lịch v3, giá trị mặc định) ----
const DAY_MS=864e5,SRS_STEPS=[1,10],RELEARN_STEPS=[10],GRAD_IV=1,EASY_IV=4,HARD_MULT=1.2,EASY_BONUS=1.3,LAPSE_MULT=0,MAX_IV=36500,
  LEARN_AHEAD=20*60e3,ROLLOVER=4,BYID=Object.fromEntries(ALL.map(w=>[w.id,w]));
// LEARN_AHEAD: chỉ dùng CUỐI phiên ôn (Anki "learn ahead limit") — thẻ đang học hẹn ≤20 phút được đưa vào phiên để chờ/ôn sớm; KHÔNG làm thẻ "đến hạn" sớm
if(S.srsBook===undefined)S.srsBook='';
// ngày ôn tập bắt đầu lúc 4h sáng như Anki (học lúc 0h30 vẫn tính là "hôm nay")
const dayStart=k=>{const d=new Date(Date.now()-ROLLOVER*36e5);return new Date(d.getFullYear(),d.getMonth(),d.getDate()+k,ROLLOVER).getTime()};
const inSrs=c=>!!c&&c.due!==undefined;
const isDue=c=>inSrs(c)&&c.due<=Date.now();
const inBook=w=>S.srsBook===''||w.book===S.srsBook;
const srsList=all=>UNI.filter(w=>(all||inBook(w))&&inSrs(store.p[w.id]));   // all=true: bỏ qua bộ lọc sách
const srsDueList=all=>srsList(all).filter(w=>isDue(store.p[w.id]));
const srsSoonList=all=>srsList(all).filter(w=>{const c=store.p[w.id];return c.s==='l'&&c.due>Date.now()&&c.due<=Date.now()+LEARN_AHEAD});   // đang học, sắp quay lại
const loc=w=>{const b=DATA.books[w.book];return `${b.short||b.name} · Bài ${w.lesson}`};
function fmtIv(d){if(d<1)return '<1 ngày';if(d<30)return d+' ngày';if(d<365)return (d/30).toFixed(1).replace('.',',').replace(',0','')+' tháng';return (d/365).toFixed(1).replace('.',',').replace(',0','')+' năm'}
// độ lệch ngẫu nhiên của Anki để các từ học cùng ngày không dồn ôn cùng 1 ngày: ≥2,5 ngày mới lệch (±15% <7 ngày, ±10% <20, ±5% sau đó; tối thiểu ±1)
function fuzz(iv){if(iv<2.5)return iv;const f=iv<7?.15:iv<20?.1:.05,d=Math.max(1,Math.round(iv*f));return iv-d+Math.floor(Math.random()*(2*d+1))}

// Lập lịch: g = 0 Quên · 1 Khó · 2 Nhớ · 3 Dễ → trả về bản sao thẻ đã cập nhật (không ghi vào store). noFuzz: để hiện trên nút / test
function srsNext(c,g,noFuzz){
  const n=Object.assign({ef:2.5,iv:0,ls:0,rp:0,lp:0,s:'l'},c),now=Date.now();n.rp++;
  const fz=x=>Math.min(MAX_IV,noFuzz?x:fuzz(x));
  const grad=iv=>{n.s='r';n.iv=iv;n.ls=0;delete n.rl;n.due=dayStart(iv)};
  if(n.s==='l'){                                   // đang học (thẻ mới) / học lại (vừa quên: rl=1)
    const st=n.rl?RELEARN_STEPS:SRS_STEPS,ls=Math.min(n.ls||0,st.length-1);
    if(g===0){n.ls=0;n.due=now+st[0]*60e3}
    else if(g===1){n.ls=ls;n.due=now+(ls===0&&st.length>1?(st[0]+st[1])/2:st[ls])*60e3}   // Khó: bước đầu = TB 2 bước đầu, sau đó lặp bước hiện tại
    else if(g===2){if(ls+1<st.length){n.ls=ls+1;n.due=now+st[n.ls]*60e3}else grad(n.rl?Math.max(1,n.iv||1):GRAD_IV)}
    else grad(n.rl?Math.max(1,(n.iv||1)+1):EASY_IV);
  }else{                                           // đã thuộc: ôn theo khoảng cách ngày; trễ hạn thì được cộng thêm ngày trễ (như Anki)
    const iv=Math.max(1,n.iv||1),late=Math.max(0,Math.floor((dayStart(0)-(n.due||now))/DAY_MS));
    const hard=Math.max(iv+1,Math.round((iv+late/4)*HARD_MULT)),good=Math.max(hard+1,Math.round((iv+late/2)*n.ef)),easy=Math.max(good+1,Math.round((iv+late)*n.ef*EASY_BONUS));
    if(g===0){n.lp++;n.ef=Math.max(1.3,n.ef-.2);n.iv=Math.max(1,Math.round(iv*LAPSE_MULT));n.s='l';n.rl=1;n.ls=0;n.due=now+RELEARN_STEPS[0]*60e3}
    else if(g===1){n.ef=Math.max(1.3,n.ef-.15);n.iv=fz(hard);n.due=dayStart(n.iv)}
    else if(g===2){n.iv=fz(good);n.due=dayStart(n.iv)}
    else{n.ef+=.15;n.iv=fz(easy);n.due=dayStart(n.iv)}
  }
  return n;
}
function srsGrade(id,g){
  const p=P(id);Object.assign(p,srsNext(p,g));if(p.s==='r')delete p.rl;
  p.k=p.s==='r'?1:0;if(g===0)p.w=(p.w||0)+1;
  logAns();const d=day(today());d.rv=(d.rv||0)+1;(d.rg=d.rg||[0,0,0,0])[g]++;track(id,g>=1,'review');save();
}
// Trả lời ở các chế độ học (Thẻ / Trắc nghiệm / Viết / Nghe) = lần gặp đầu của thẻ mới trong Anki:
// đúng (Nhớ) → bước 2 (hẹn 10 phút); sai (Quên) → bước 1 (hẹn 1 phút). Cả hai đều "đang học" — chưa tính thuộc.
// Thẻ đã có trong sổ: không đổi lịch (Anki không chấm ngoài phiên ôn), riêng trả lời SAI thì gọi ôn sớm.
function srsPractice(id,ok,kind,typed){
  const p=P(id);track(id,ok,kind||'flash',typed);
  if(!inSrs(p)){Object.assign(p,{s:'l',iv:1,ef:2.5,ls:ok?1:0,rp:0,lp:0,fd:today(),due:Date.now()+SRS_STEPS[ok?1:0]*60e3});p.k=0;return}   // fd = ngày học lần đầu (đếm giới hạn từ mới/ngày)
  if(!ok&&p.due>Date.now())p.due=p.s==='l'?Math.min(p.due,Date.now()+SRS_STEPS[0]*60e3):Date.now();
}
// Máy đã có tiến độ từ trước: từ đã thuộc vào sổ (rải 1–5 ngày tới cho khỏi dồn), từ hay sai thì ôn ngay
if(!S.srs1){let j=0;ALL.forEach(w=>{const p=store.p[w.id];if(!p||inSrs(p))return;
  if(p.k)Object.assign(p,{s:'r',iv:3,ef:2.5,ls:0,rp:0,lp:0,due:dayStart(1+(j++%5))});
  else if(p.w>0)Object.assign(p,{s:'l',iv:1,ef:2.5,ls:0,rp:0,lp:0,due:Date.now()})});S.srs1=1;save()}

// luật thuộc mới (11/2026): p.k đi theo trạng thái sổ ôn — chạy 1 lần cho dữ liệu cũ
if(!S.k2){ALL.forEach(w=>{const p=store.p[w.id];if(p&&inSrs(p))p.k=p.s==='r'?1:0});S.k2=1;save()}

// Đã tự học ở ngoài app tới bài n của sách bi → đánh dấu "đã thuộc" + đưa dần vào sổ ôn (rải 1–5 ngày tới).
// kd = ngày giả xa xưa để KHÔNG tính vào "từ mới hôm nay" / điểm thi đua / biểu đồ tuần. Từ đã có tiến độ giữ nguyên.
function markLearnedUpTo(bi,n){
  const b=DATA.books[bi];let cnt=0,j=0;if(!b)return 0;
  b.lessons.forEach(l=>{if(l.n>n)return;(l._w||[]).forEach(w=>{const p=P(w.id);
    if(!p.k){p.k=1;cnt++}
    if(!p.kd)p.kd='2000-01-01';
    if(!inSrs(p))Object.assign(p,{s:'r',iv:3,ef:2.5,ls:0,rp:0,lp:0,due:dayStart(1+(j++%5))})})});
  save();return cnt;
}
function srsStats(){
  const l=srsList(),fc=Array(7).fill(0),t0=dayStart(0);let due=0,learn=0,young=0,mature=0;
  l.forEach(w=>{const c=store.p[w.id];if(isDue(c)){due++;fc[0]++}else{const off=Math.floor((c.due-t0)/DAY_MS);if(off>=0&&off<7)fc[off]++}
    if(c.s==='l')learn++;else if(c.iv>=21)mature++;else young++});
  return {total:l.length,due,learn,young,mature,fc};
}
// tỉ lệ nhớ đúng (Nhớ + Dễ) trong N ngày gần nhất, theo nhật ký chấm lịch
function srsRetention(days=30){let a=0,r=0;for(let i=0;i<days;i++){const d=new Date();d.setDate(d.getDate()-i);const v=(LOG[dkey(d)]||{}).rg;if(v){a+=v[0]+v[1]+v[2]+v[3];r+=v[2]+v[3]}}return a?{pct:Math.round(r*100/a),n:a}:null}
const dueBy=()=>DATA.books.map((b,i)=>({b,n:srsDueList(true).filter(w=>w.book===i).length,t:srsList(true).filter(w=>w.book===i).length}));
function srsCard(){
  const soon=srsSoonList(),st=srsStats(),nb=DATA.books.length,WD=['CN','T2','T3','T4','T5','T6','T7'],ret=srsRetention();
  const chips=nb>1?`<div class="tabs srs-chips"><button class="tab ${S.srsBook===''?'on':''}" data-sb="">Tất cả sách</button>${DATA.books.map((b,i)=>`<button class="tab ${S.srsBook===i?'on':''}" data-sb="${i}">${esc(b.short||b.name)}</button>`).join('')}</div>`:'';
  // 3 con số như màn bộ thẻ của Anki: Mới (còn được học hôm nay) · Đang học (bước 1/10 phút) · Đến hạn (thẻ ôn)
  const nw=newWords(),lrn=srsList().filter(w=>store.p[w.id].s==='l').length,rvDue=srsDueList().filter(w=>store.p[w.id].s!=='l').length,lrnDue=st.due-rvDue;
  const counts=`<div class="srs-big anki"><div class="c-new" title="Từ mới còn được học hôm nay (tối đa ${S.newPer}/ngày — đổi ở Cài đặt)"><b>${nw.length}</b><span>Mới</span></div>
    <div class="c-learn" title="Đang học: quay lại sau 1 phút / 10 phút"><b>${lrn}</b><span>Đang học</span></div><div class="c-due" title="Từ đã thuộc đến hạn ôn"><b>${rvDue}</b><span>Đến hạn</span></div></div>`;
  const btns=`<div class="row" style="gap:8px;margin-top:8px">${st.due?`<button class="btn primary big-l" id="srsGo">🔁 Ôn tập (${st.due} từ)</button>`:soon.length?`<button class="btn primary big-l" id="srsGo">⏳ Ôn tiếp ${soon.length} từ đang học</button>`:''}
    ${nw.length?`<button class="btn ${st.due?'':'primary'} big-l" id="srsNew">✨ Học từ mới (${nw.length})</button>`:''}<button class="btn" id="srsStat">📊 Từ vựng & tiến độ</button></div>`;
  if(!st.total)return `<div class="card srs">${chips}<div class="srs-row">${counts}<div class="srs-mid"><h3>🔁 Học & ôn từ vựng</h3>
    <p class="muted">${newToday()>=S.newPer?`Hôm nay đã học đủ ${S.newPer} từ mới rồi.`:'Bấm "Học từ mới" để bắt đầu: từ nào trả lời đúng sẽ quay lại sau 10 phút, nhớ lại được ở phần Ôn tập thì mới tính là <b>đã thuộc</b>.'}</p>${btns}</div></div></div>`;
  const mx=Math.max(1,...st.fc),bars=st.fc.map((v,i)=>`<div title="${v} từ"><em>${v||''}</em><i style="height:${Math.round(v*40/mx)+3}px"></i><span>${i?WD[(new Date().getDay()+i)%7]:'Nay'}</span></div>`).join('');
  const nxt=st.fc.slice(1).findIndex(v=>v>0),pc=n=>Math.round(n*100/st.total);
  const per=nb>1&&S.srsBook===''?`<p class="small srs-books">${dueBy().filter(x=>x.t).map(x=>`<span><b>${esc(x.b.short||x.b.name)}</b>: ${x.n?`<u>${x.n} đến hạn</u>`:'chưa đến hạn'}</span>`).join('')}</p>`:'';
  return `<div class="card srs">${chips}<div class="srs-row">
    ${counts}
    <div class="srs-mid"><h3>🔁 Học & ôn từ vựng</h3>
      <p class="muted">${st.due?`Đến hạn ôn hôm nay${st.learn?` · ${st.learn} từ đang học`:''}${nb>1&&S.srsBook===''?' (gộp tất cả sách)':''}.`:`${soon.length?`⏳ ${soon.length} từ đang học quay lại sau ${Math.max(1,Math.ceil((Math.min(...soon.map(w=>store.p[w.id].due))-Date.now())/6e4))} phút. `:''}Hôm nay ôn xong rồi 🎀${nxt>=0?` Lần ôn tiếp theo: ${st.fc[nxt+1]} từ ${nxt?`sau ${nxt+1} ngày`:'ngày mai'}.`:''}`}</p>
      ${per}
      <div class="srs-state" title="Đang học · Đã nhớ (<21 ngày) · Thuộc lâu (≥21 ngày)"><i class="l" style="width:${pc(st.learn)}%"></i><i class="y" style="width:${pc(st.young)}%"></i><i class="m" style="width:${pc(st.mature)}%"></i></div>
      <p class="muted small">Sổ ôn ${st.total} từ: <b class="cl">${st.learn} đang học</b> · <b class="cy">${st.young} đã nhớ</b> · <b class="cm">${st.mature} thuộc lâu</b>${ret?` · nhớ đúng 30 ngày qua <b>${ret.pct}%</b>`:''}</p>
      ${btns}</div>
    <div class="fcast" title="Số từ đến hạn trong 7 ngày tới">${bars}</div></div></div>`;
}
// Thống kê ôn tập: tab "Ôn tập" của Báo cáo
function rpSrs(){
  const st=srsStats(),ret7=srsRetention(7),ret30=srsRetention(30),W=['CN','T2','T3','T4','T5','T6','T7'];
  const days=[];for(let i=13;i>=0;i--){const d=new Date();d.setDate(d.getDate()-i);const v=LOG[dkey(d)]||{};days.push({w:W[d.getDay()],n:v.rv||0})}
  const mx=Math.max(1,...days.map(x=>x.n));
  return `<div class="srs-stats"><div><b>${st.total}</b>từ trong sổ</div><div><b>${st.due}</b>đến hạn</div><div><b>${st.mature}</b>thuộc lâu</div>
    <div><b>${ret30?ret30.pct+'%':'–'}</b>nhớ đúng 30 ngày</div><div><b>${ret7?ret7.pct+'%':'–'}</b>nhớ đúng 7 ngày</div><div><b>${streak()}</b>ngày liên tiếp</div></div>
  <p class="muted small" style="margin:14px 0 4px">Số từ đã ôn mỗi ngày (14 ngày gần nhất)</p>
  <div class="fcast wide">${days.map(x=>`<div><em>${x.n||''}</em><i style="height:${Math.round(x.n*50/mx)+3}px"></i><span>${x.w}</span></div>`).join('')}</div>
  <p class="muted small" style="margin:14px 0 4px">Theo từng sách</p>
  ${dueBy().map(x=>{const mt=UNI.filter(w=>w.book===DATA.books.indexOf(x.b)&&inSrs(store.p[w.id])&&store.p[w.id].s==='r'&&store.p[w.id].iv>=21).length,tot=UNI.filter(w=>w.book===DATA.books.indexOf(x.b)).length;
    return `<div class="logrow"><span><b>${esc(x.b.name)}</b></span><span>${x.t}/${tot} từ trong sổ · ${mt} thuộc lâu · <b>${x.n}</b> đến hạn</span></div>`}).join('')}
  <p class="muted small" style="margin:14px 0 4px">Từ hay quên / hay sai: xem tab "Điểm mạnh · yếu".</p>`;
}
const showSrsStats=()=>showReport(5);
function bindSrs(){
  const go=$('#srsGo');if(go)go.onclick=()=>reviewStart();const ss=$('#srsStat');if(ss)ss.onclick=()=>vocabTable();
  const sn=$('#srsNew');if(sn)sn.onclick=()=>{const ws=newWords(),l=planLesson();if(!ws.length)return;if(l)S.last={b:l._bi,n:l.n,name:`Bài ${l.n}`};openDeck(ws,'✨ Từ mới hôm nay',l?[l]:[])};
  document.querySelectorAll('[data-sb]').forEach(b=>b.onclick=()=>{S.srsBook=b.dataset.sb===''?'':+b.dataset.sb;save();home()});
}

// Phiên ôn như Anki: TẤT CẢ thẻ đến hạn (không giới hạn) — thẻ đang học trước, rồi thẻ ôn (hạn cũ trước, cùng ngày thì trộn);
// thẻ đang học hẹn ≤20 phút nữa vào ngăn chờ (pend) → quay lại ĐÚNG giờ hẹn; chỉ còn thẻ chờ thì hiện đồng hồ đếm ngược + "Ôn sớm".
// từ mới hôm nay (như Anki: giới hạn S.newPer từ MỚI/ngày, đếm theo ngày học lần đầu fd); scope = danh sách từ để chọn (mặc định: theo thứ tự bài của planLesson)
const newToday=()=>UNI.filter(w=>(store.p[w.id]||{}).fd===today()).length;
const newLeft=()=>Math.max(0,S.newPer-newToday());
function newWords(scope,n){const src=scope||(()=>{const l=planLesson();if(!l)return [];const b=DATA.books[l._bi];return b.lessons.filter(x=>x.n>=l.n).flatMap(x=>x._w||[])})();
  const lim=n===undefined?newLeft():n,seen=new Set(),out=[];if(lim<=0)return out;   // kiểm giới hạn TRƯỚC khi lấy (đủ số từ mới/ngày thì không ra từ nào)
  for(const w of src){const c=store.p[w.id];if(inSrs(c)||ALIAS[w.id]||seen.has(w.id))continue;seen.add(w.id);out.push(w);if(out.length>=lim)break}return out}
function reviewStart(ids){   // ids: chỉ ôn trong bộ từ này (màn 📊)
  const only=ids?new Set(ids):null,inB=w=>!only||only.has(w.id);
  const list=shuffle(srsDueList(!!only).filter(inB)),isL=w=>store.p[w.id].s==='l',dk=w=>Math.floor((store.p[w.id].due-dayStart(0))/DAY_MS);
  const q=[...list.filter(isL).sort((a,b)=>store.p[a.id].due-store.p[b.id].due),...list.filter(w=>!isL(w)).sort((a,b)=>dk(a)-dk(b))].map(w=>w.id);
  q.pend=srsSoonList(!!only).filter(inB).map(w=>({id:w.id,due:store.p[w.id].due}));
  q.scope=only?'trong bộ đã lọc':S.srsBook!==''&&DATA.books[S.srsBook]?esc(DATA.books[S.srsBook].short||DATA.books[S.srsBook].name):'';
  if(!q.length&&!q.pend.length){toast('Chưa có từ nào cần ôn ♡');return}
  const d=day(today());d.l=d.l||[];if(!d.l.includes('🔁 Ôn tập'))d.l.push('🔁 Ôn tập');
  view='study';gen++;deck=[];deckLessons=[];deckName='🔁 Ôn tập';mode='review';combo=0;
  review(q);
}
const RV_MODES=[['flip','Lật thẻ'],['quiz','Trắc nghiệm'],['write','Gõ pinyin'],['mix','Xen kẽ']];
function review(queue){
  const my=++gen,stat=queue.stat=queue.stat||[0,0,0,0];let done=queue.done||0,busy=false;   // đếm lưu trên queue → đổi cách ôn giữa phiên không mất số đã ôn
  queue.pend=queue.pend||[];   // pend: thẻ đang học chờ đến giờ hẹn (đúng số phút ghi trên nút), không chen lại sau vài thẻ
  $('#app').innerHTML=`
  <div class="studyhead">
    <button class="btn" id="bBack">← Trang chủ</button>
    ${ic('tiara','',"width:42px;height:42px")}<h2>🔁 Ôn tập</h2><span class="muted small" style="font-weight:600">${queue.length+queue.pend.length} từ · ${queue.scope||'gộp mọi sách'}</span>
    <span class="timer" id="tmr">⏱ Hôm nay: ${fmt((LOG[today()]||{s:0}).s)}</span>
  </div>
  ${planBar()}
  <div class="opts" id="opts"><span>Cách ôn:</span>
    <span class="seg">${RV_MODES.map(([k,t])=>`<button data-rm="${k}" class="${(S.rvMode||'flip')==k?'on':''}">${t}</button>`).join('')}</span>
    <span>Mặt trước:</span><span class="seg"><button data-f="hz" class="${S.front=='hz'?'on':''}">Chữ Hán</button><button data-f="vi" class="${S.front=='vi'?'on':''}">Tiếng Việt</button></span>
    <label><input type="checkbox" id="oPy" ${S.showPy?'checked':''}> Hiện pinyin</label>
  </div>
  <div id="stage"></div>${mascotHTML()}`;bindMascot();bindPlan();
  $('#bBack').onclick=()=>{if('speechSynthesis' in window)speechSynthesis.cancel();home()};
  document.querySelectorAll('[data-rm]').forEach(t=>t.onclick=()=>{S.rvMode=t.dataset.rm;save();review(queue)});
  document.querySelectorAll('[data-f]').forEach(t=>t.onclick=()=>{S.front=t.dataset.f;save();review(queue)});
  $('#oPy').onchange=e=>{S.showPy=e.target.checked;save();review(queue)};
  const finish=()=>{
    celebrate();keyHandler=null;const more=srsDueList().length,st=srsStats(),nxt=st.fc.slice(1).findIndex(v=>v>0),ret=srsRetention(1);
    $('#stage').innerHTML=`<div class="card gold done">${ic('doll-cheer','done-doll')}<div class="score">${done}</div><p>${plain('lượt ôn xong 🎀')}</p>
      <p>Quên ${stat[0]} · Khó ${stat[1]} · Nhớ ${stat[2]} · Dễ ${stat[3]}${ret?` · nhớ đúng hôm nay ${ret.pct}%`:''}</p>
      ${more?'':`<p>Hôm nay ôn xong hết rồi!${nxt>=0?` Lần ôn tiếp theo: ${st.fc[nxt+1]} từ ${nxt?`sau ${nxt+1} ngày`:'ngày mai'}.`:''}</p>`}
      <div class="actions">${more?`<button class="btn primary big-l" id="more">▶ Ôn tiếp (${more} từ vừa đến hạn)</button>`:''}<button class="btn big-l" id="home2">← Trang chủ</button></div></div>`;
    const m=$('#more');if(m)m.onclick=()=>reviewStart();$('#home2').onclick=home;
  };
  // chấm lịch + hiệu ứng; thẻ chưa thuộc thì gặp lại sau vài thẻ
  const commit=(g,btn)=>{
    const id=queue.shift();srsGrade(id,g);stat[g]++;done=queue.done=done+1;
    if(g>=2)fxGood(btn);else{sfx('no');combo=0;mascot('bad')}
    if(store.p[id].s==='l')queue.pend.push({id,due:store.p[id].due});
    return store.p[id];
  };
  const when=c=>c.s==='l'?`${Math.max(1,Math.round((c.due-Date.now())/6e4))} phút nữa`:fmtIv(c.iv);
  const head=(w,pp)=>`<div class="progress"><span>Đã ôn ${done}</span><div class="bar"><i style="width:${done*100/(done+queue.length+queue.pend.length)}%"></i></div><span>Còn ${queue.length+queue.pend.length}</span>
    <span class="pill ${pp.s==='l'?'r':''}">${pp.s==='l'?'đang học':'cách '+fmtIv(pp.iv||1)}</span><span class="muted small">${esc(loc(w))}</span></div>`;
  const modeFor=(w,pp)=>{const m=S.rvMode||'flip';if(m!=='mix')return m;
    return pp.s==='l'?'quiz':pp.iv>=21?(Math.random()<.5?'write':'flip'):(Math.random()<.5?'quiz':'flip')};
  // chỉ còn thẻ đang học chưa tới giờ → đồng hồ đếm ngược, tới giờ tự quay lại; "Ôn sớm" = learn ahead của Anki
  const wait=()=>{
    keyHandler=null;const nx=queue.pend.reduce((a,b)=>a.due<=b.due?a:b);
    $('#stage').innerHTML=`<div class="card wait-card"><div class="wait-t" id="wT"></div>
      <p>Còn <b>${queue.pend.length}</b> từ đang học — mỗi từ quay lại đúng giờ hẹn (1 phút / 10 phút) để nhớ chắc hơn.</p>
      <p class="muted small">Đã ôn ${done} lượt. Có thể để trang mở và làm việc khác, tới giờ app tự hiện lại.</p>
      <div class="actions"><button class="btn primary big-l" id="ahead">⏩ Ôn sớm luôn</button><button class="btn big-l" id="home2">← Trang chủ</button></div></div>`;
    const tick=()=>{if(gen!==my){clearInterval(tm);return}const s=Math.max(0,Math.ceil((nx.due-Date.now())/1000));
      const t=$('#wT');if(t)t.textContent=`Từ tiếp theo sau ${Math.floor(s/60)}:${String(s%60).padStart(2,'0')}`;if(s<=0){clearInterval(tm);draw()}};
    const tm=setInterval(tick,1000);tick();
    $('#ahead').onclick=()=>{clearInterval(tm);queue.pend=queue.pend.filter(x=>x!==nx);queue.unshift(nx.id);draw()};
    $('#home2').onclick=()=>{clearInterval(tm);home()};
    keyHandler=e=>{if(e.code==='Space'||e.key==='Enter'){e.preventDefault();$('#ahead').click()}};
  };
  const draw=()=>{
    const nw=Date.now(),rdy=queue.pend.filter(x=>x.due<=nw);if(rdy.length){queue.pend=queue.pend.filter(x=>x.due>nw);queue.unshift(...rdy.map(x=>x.id))}
    if(!queue.length){if(queue.pend.length)wait();else finish();return}
    const w=BYID[queue[0]],pp=store.p[w.id];busy=false;
    ({flip:drawFlip,quiz:drawQuiz,write:drawWrite})[modeFor(w,pp)](w,pp);
  };
  const drawFlip=(w,pp)=>{
    let flipped=false;
    const front=S.front=='hz'?`<div class="big-hz">${esc(w.hz)}</div>${pyHtml(w)}`:`${meanBlock(w)}`;
    $('#stage').innerHTML=`${head(w,pp)}
    <div class="flash enter" id="fc"><div class="in">
      <div class="board face front"><span class="corner">${S.front=='hz'?'Chữ Hán':'Nghĩa'}</span>${front}<div class="tap-hint">👆 Nghĩ câu trả lời rồi bấm để xem đáp án</div></div>
      <div class="board face back"><span class="corner">Đáp án</span><button class="spk" data-s title="Đọc lại">🔊</button>
        <div class="big-hz sm">${esc(w.hz)}</div><div class="py">${esc(w.py)}</div><div class="divider"></div>${meanBlock(w)}</div>
    </div></div>
    <div class="fc-actions" id="acts"><button class="btn big primary" id="show"><span class="i">⟲</span><b>Hiện đáp án</b><kbd>Space</kbd></button></div>`;
    const fc=$('#fc');
    const grade=g=>{
      if(busy||!flipped)return;busy=true;commit(g,$('#g'+g));
      fc.style.transition='transform .35s ease-in, opacity .35s';fc.style.transform=`translateX(${g>=2?520:-520}px) rotate(${g>=2?24:-24}deg)`;fc.style.opacity=0;
      setTimeout(()=>{if(gen===my)draw()},300);
    };
    const doFlip=()=>{if(flipped)return;flipped=true;fc.classList.add('flip');sfx('flip');setTimeout(()=>speak(w.hz),250);
      const lab=g=>{const n=srsNext(pp,g,true);return n.s==='l'?Math.max(1,Math.round((n.due-Date.now())/60e3))+' phút':fmtIv(n.iv)};
      $('#acts').innerHTML=[['Quên','no','✗'],['Khó','','…'],['Nhớ','yes','✓'],['Dễ','primary','★']].map(([t,c,i],g)=>
        `<button class="btn big ${c}" id="g${g}"><span class="i">${i}</span><b>${t}</b><small>${lab(g)}</small><kbd>${g+1}</kbd></button>`).join('');
      [0,1,2,3].forEach(g=>$('#g'+g).onclick=()=>grade(g))};
    fc.onclick=e=>{if(e.target.closest('[data-s]'))return;doFlip()};
    fc.querySelector('[data-s]').onclick=e=>{e.stopPropagation();speak(w.hz,true)};
    $('#show').onclick=doFlip;
    if('speechSynthesis' in window)speechSynthesis.cancel();
    keyHandler=e=>{
      if(e.code=='Space'||e.key=='Enter'){e.preventDefault();doFlip()}
      else if(flipped&&/^[1-4]$/.test(e.key))grade(+e.key-1);
    };
  };
  const drawQuiz=(w,pp)=>{
    const askHz=S.front=='hz',okOpt=x=>x.id!==w.id&&x.vi!==w.vi&&x.hz!==w.hz;
    let others=shuffle(ALL.filter(x=>okOpt(x)&&x.book===w.book)).slice(0,3);
    if(others.length<3)others=others.concat(shuffle(ALL.filter(x=>okOpt(x)&&!others.includes(x))).slice(0,3-others.length));
    const opts=shuffle([w,...others]);let locked=false,adv=false;
    const go=()=>{if(adv)return;adv=true;if(gen===my)draw()};
    $('#stage').innerHTML=`${head(w,pp)}
    <div class="board q"><button class="spk" data-s>🔊</button>
      ${askHz?`<div class="big-hz" style="font-size:64px">${esc(w.hz)}</div>${pyHtml(w)}`:`${meanBlock(w)}`}</div>
    <div class="choices">${opts.map((o,k)=>`<button class="choice ${askHz?'':'hzc'}" data-k="${k}"><span class="k">${k+1}</span><span>${askHz?meanOpt(o):esc(o.hz)}${!askHz&&S.showPy?`<div class="small muted" style="font-family:var(--ui)">${esc(o.py)}</div>`:''}</span></button>`).join('')}</div>
    <div id="fb"></div>`;
    $('[data-s]').onclick=()=>speak(w.hz,true);
    const pick=k=>{
      if(locked){go();return}locked=true;busy=true;
      const ok=opts[k].id===w.id,btns=document.querySelectorAll('.choice');
      btns.forEach((b,j)=>{if(opts[j].id===w.id)b.classList.add('ok')});if(!ok)btns[k].classList.add('bad');
      const np=commit(ok?2:0,btns[k]);if(!ok)shake(btns[k]);
      $('#fb').innerHTML=`<div class="feedback ${ok?'ok':'bad'}">${ok?'Nhớ rồi!':'Quên mất rồi.'} <b style="font-family:var(--hz)">${esc(w.hz)}</b> ${esc(w.py)} = ${meanInline(w)} <span class="small">— gặp lại: ${when(np)}${ok?'':' · bấm <kbd>Enter</kbd> để tiếp'}</span></div>`;
      if(!askHz||!ok)speak(w.hz);
      if(ok)setTimeout(go,1000);
    };
    document.querySelectorAll('.choice').forEach(b=>b.onclick=()=>pick(+b.dataset.k));
    keyHandler=e=>{if(/^[1-4]$/.test(e.key)&&!locked)pick(+e.key-1);else if(e.key=='Enter'&&locked)go()};
  };
  const drawWrite=(w,pp)=>{
    let st=0,adv=false,t0=0;const go=()=>{if(adv)return;adv=true;if(gen===my)draw()};
    $('#stage').innerHTML=`${head(w,pp)}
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
      if(st){if(Date.now()-t0<400)return;go();return}
      const v=normPy(inp.value);if(!give&&!v){inp.focus();return}
      st=1;t0=Date.now();busy=true;const ok=!give&&pyVariants(w.py).has(v),np=commit(ok?2:0,inp);if(!ok)shake(inp);
      $('#fb').innerHTML=`<div class="feedback ${ok?'ok':'bad'}">${ok?plain('Đúng rồi! 🎀'):'Chưa đúng, đáp án:'}
        <div style="margin-top:6px"><b style="font-family:var(--hz);font-size:30px">${esc(w.hz)}</b> &nbsp;<b style="font-size:26px">${esc(w.py)}</b> — ${meanInline(w)}</div><div class="small">gặp lại: ${when(np)}</div></div>`;
      $('#chk').innerHTML='<span class="i">→</span><b>Từ tiếp theo</b><kbd>Enter</kbd>';$('#hint').style.display='none';$('#skip').style.display='none';speak(w.hz);
    };
    $('#chk').onclick=()=>check(false);$('#skip').onclick=()=>check(true);
    keyHandler=e=>{if(e.key=='Enter'){e.preventDefault();if(e.repeat||e.isComposing)return;check(false)}};
  };
  draw();
}
