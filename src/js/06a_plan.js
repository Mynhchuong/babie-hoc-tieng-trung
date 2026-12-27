/* ================= HỌC HÔM NAY: 1 nút, đi lần lượt từng bước =================
   Ôn từ đến hạn → học S.newPer từ mới của bài đang học → luyện nghe các từ đó → ôn lại từ mới (quay lại đúng bước 1 phút / 10 phút như Anki, có màn chờ đếm ngược).
   Kế hoạch lưu ở S.plan = {d:ngày, i:bước hiện tại, steps:[…], ids:[id từ mới], l:{b,n}, done} → tắt app mở lại vẫn học tiếp được.
   PLAN_ON = đang chạy trong kế hoạch (không lưu): về trang chủ thì tắt, để mở bài khác không bị dính thanh kế hoạch. */
if(!S.newPer)S.newPer=8;
var PLAN_ON=false;
const PLAN_STEP={rv:'Ôn từ đến hạn',nw:'Từ mới',ln:'Luyện nghe',rv2:'Ôn lại từ mới'};
const planCur=()=>S.plan&&S.plan.d===today()?S.plan:null;
const lessonOf=x=>x&&DATA.books[x.b]&&DATA.books[x.b].lessons.find(l=>l.n==x.n);
// bài đang học: bài vừa học (S.last) nếu còn từ chưa học; không thì bài đầu tiên còn từ mới (ưu tiên sách đang chọn)
function planLesson(){
  const fresh=l=>(l._w||[]).some(w=>!ALIAS[w.id]&&!inSrs(store.p[w.id]));   // từ trùng không bao giờ là từ mới (newWords bỏ qua) → bài chỉ còn từ trùng thì coi như xong
  const ll=S.last&&lessonOf(S.last);if(ll&&fresh(ll))return ll;
  for(const b of [DATA.books[S.book],...DATA.books.filter((_,i)=>i!==S.book)])for(const l of b.lessons)if(fresh(l))return l;
  return null;
}
function planMake(){
  const l=planLesson(),ids=newWords().map(w=>w.id),steps=[];   // newWords: tối đa S.newPer từ MỚI/ngày (trừ số đã học hôm nay), bỏ từ trùng đã học
  if(srsDueList().length)steps.push('rv');
  if(ids.length)steps.push('nw','ln','rv2');
  return {d:today(),i:0,steps,ids,l:l?{b:l._bi,n:l.n}:null};
}
const planDesc=p=>p.steps.map(k=>k==='rv'?`Ôn ${srsDueList().length} từ đến hạn`:k==='nw'?`${p.ids.length} từ mới (Bài ${p.l.n})`:PLAN_STEP[k]);
function planStart(){const p=planCur();if(!p||p.done)S.plan=planMake();save();if(!S.plan.steps.length){toast(plain('Hôm nay không còn gì để học thêm — giỏi quá ♥'));return}planRun()}
function planRun(){
  const p=planCur();if(!p)return home();
  const k=p.steps[p.i],l=lessonOf(p.l),ws=p.ids.map(id=>BYID[id]).filter(Boolean);PLAN_ON=true;
  if(k==='rv'||k==='rv2'){if(srsDueList().length||(k==='rv2'&&srsSoonList().length))reviewStart();else{toast('Không còn từ nào cần ôn — sang bước tiếp');planNext()}return}   // rv2: từ mới vừa học quay lại đúng 1/10 phút (màn chờ đếm ngược)
  const b=l&&DATA.books[l._bi],name=b?`${b.short||b.name} · Bài ${l.n}`:'';
  if(k==='nw'){if(l)S.last={b:l._bi,n:l.n,name:`Bài ${l.n}`};openDeck(ws,`✨ Từ mới · ${name}`,l?[l]:[]);return}
  if(k==='ln'){const known=shuffle(UNI.filter(w=>P(w.id).k&&!p.ids.includes(w.id))).slice(0,8);
    openDeck([...ws,...known],'🎧 Luyện nghe hôm nay',l?[l]:[]);mode='listen';study();return}
}
function planNext(){
  const p=planCur();if(!p)return home();p.i++;save();
  if(p.i>=p.steps.length){p.done=1;day(today()).pl=1;save();PLAN_ON=false;home();toast(plain('Xong "Học hôm nay" rồi, giỏi quá 🎀'));return}
  planRun();
}
// thanh các bước ở đầu màn học (chỉ khi đang chạy kế hoạch)
function planBar(){
  const p=planCur();if(!PLAN_ON||!p||p.done)return '';
  return `<div class="plan-bar"><b>▶ Học hôm nay</b><ol>${p.steps.map((k,j)=>`<li class="${j<p.i?'ok':j===p.i?'on':''}">${j<p.i?'✓ ':''}${PLAN_STEP[k]}</li>`).join('')}</ol>
    <button class="btn primary" id="planNext">${p.i>=p.steps.length-1?'Hoàn thành ✓':'Bước tiếp →'}</button></div>`;
}
function bindPlan(){const b=$('#planNext');if(b)b.onclick=()=>{if('speechSynthesis' in window)speechSynthesis.cancel();planNext()}}
// ô kế hoạch ở trang chủ
function planBox(){
  const p=planCur();
  if(p&&p.done)return `<div class="plan-box ok"><div><b>✓ Đã xong "Học hôm nay"</b><span>Muốn học thêm thì bấm nút bên cạnh hoặc chọn bài ở dưới.</span></div><button class="btn" id="bPlan">Học thêm</button></div>`;
  const q=p||planMake();
  if(!q.steps.length&&!newLeft()&&newWords(undefined,1).length)   // chỉ là đủ giới hạn từ mới/ngày, sách vẫn còn từ → đừng báo "hết từ"
    return `<div class="plan-box ok"><div><b>Hôm nay đã học đủ ${S.newPer} từ mới 🎉</b><span>Từ đang học sẽ tự quay lại ở phần Ôn tập. Muốn học thêm thì bấm nút bên cạnh.</span></div><button class="btn" id="bMore">✨ Học thêm ${S.newPer} từ</button></div>`;
  if(!q.steps.length)return `<div class="plan-box ok"><div><b>Không còn từ mới và không có từ cần ôn 🎉</b><span>Có thể luyện nghe, bài đọc hoặc bài tập ở các bài bên dưới.</span></div></div>`;
  return `<div class="plan-box"><div><b>${p&&p.i?`Đang học dở: bước ${p.i+1}/${p.steps.length}`:'Kế hoạch hôm nay'}</b><span>${planDesc(q).map((t,j)=>`<i class="${p&&j<p.i?'ok':''}">${p&&j<p.i?'✓ ':''}${esc(t)}</i>`).join('<em>→</em>')}</span></div>
    <button class="btn primary big-l" id="bPlan">▶ ${p&&p.i?'Học tiếp':'Học hôm nay'}</button></div>`;
}
