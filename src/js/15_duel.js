/* ================= THI ĐUA 1–1 (Halken ↔ Babie) qua Firebase Realtime Database =================
   Mỗi người chạy bản riêng, tiến độ riêng. Chỉ SỐ LIỆU TỔNG HỢP của hôm nay được gửi lên /duel/<phòng>/<ken|babie>
   (phút, từ mới thuộc, lượt ôn đúng, điểm, chuỗi ngày, đang học gì) — KHÔNG gửi nội dung học hay tiến độ chi tiết.
   Nhận số của đối phương bằng REST + EventSource (không cần thư viện, app vẫn là 1 file offline).
   Tắt hoàn toàn nếu config.json chưa có duel_url / duel_room. Hướng dẫn tạo Firebase: huong_dan_thi_dua.md */
const DUEL_NAMES={ken:'Halken',babie:'Babie'};
function duelOn(){return !!(DUEL.url&&DUEL.room&&S.duelOn!==false&&S.who)}   // function (không phải const): save() gọi sớm lúc khởi động
const duelPath=who=>`${DUEL.url.replace(/\/+$/,'')}/duel/${DUEL.room}/${who}.json`;
const rivalOf=()=>S.who==='ken'?'babie':'ken';
var duelRival=null,duelStatus='off',duelES=null,duelPushT=null,duelLastPush=0,duelLead=null;   // var (không phải let): save() có thể chạy lúc khởi động trước khi file này được nạp

// điểm 1 ngày = phút học + 2 × từ mới thuộc + lượt ôn đúng (Nhớ/Dễ)
function duelDay(k){
  const d=LOG[k]||{};let w=0;for(const c of new Set(Object.values(store.p)))if(c.kd===k&&c.k)w++;   // Set: từ trùng dùng chung 1 object → đếm 1 lần
  const m=Math.floor((d.s||0)/60),r=d.rg?(d.rg[2]||0)+(d.rg[3]||0):0;
  return {m,w,r,pts:m+2*w+r};
}
const duelDayKey=i=>{const o=new Date();o.setDate(o.getDate()-i);return dkey(o)};
const duelWeek=()=>{const o={};for(let i=0;i<7;i++){const k=duelDayKey(i);o[k]=duelDay(k).pts}return o};
const duelSum=days=>{if(!days)return 0;const ok=new Set(Array.from({length:7},(_,i)=>duelDayKey(i)));return Object.keys(days).filter(k=>ok.has(k)).reduce((a,k)=>a+(+days[k]||0),0)};
function duelDoing(){if(view!=='study')return '';const n=mode==='review'?'':({flash:'Thẻ ghi nhớ',quiz:'Trắc nghiệm',write:'Viết pinyin',listen:'Luyện nghe',list:'Danh sách',read:'Bài đọc',ex:'Bài tập',gr:'Ngữ pháp'}[mode]||'');return String(deckName||'').slice(0,40)+(n?' · '+n:'')}
function duelPayload(){
  const t=today(),x=duelDay(t),mm=(LOG[t]||{}).m||{};let ok=0,all=0;for(const k in mm){ok+=mm[k][0];all+=mm[k][0]+mm[k][1]}
  return {v:1,n:DUEL_NAMES[S.who],d:t,m:x.m,w:x.w,r:x.r,p:x.pts,k:streak(),a:all?Math.round(ok*100/all):null,
    at:{'.sv':'timestamp'},on:(view==='study'&&!document.hidden)?1:0,t:duelDoing(),days:duelWeek()};
}
async function duelPush(){
  if(!duelOn())return true;duelLastPush=Date.now();
  try{const r=await fetch(duelPath(S.who),{method:'PUT',body:JSON.stringify(duelPayload())});if(!r.ok)throw new Error('HTTP '+r.status);
    if(duelStatus==='offline'){duelStatus='on';renderDuel()}return true}
  catch(e){duelStatus='offline';renderDuel();return false}
}
function duelPushSoon(){if(!duelOn())return;clearTimeout(duelPushT);duelPushT=setTimeout(duelPush,Math.max(800,3000-(Date.now()-duelLastPush)))}
setInterval(()=>{if(duelOn()&&view==='study'&&!document.hidden)duelPush()},30000);
document.addEventListener('visibilitychange',()=>{if(duelOn())duelPushSoon()});

function duelApply(path,data){
  if(path==='/'||path===''){duelRival=data;return}
  duelRival=duelRival||{};const ks=path.split('/').filter(Boolean);let o=duelRival;
  for(let i=0;i<ks.length-1;i++)o=o[ks[i]]=o[ks[i]]||{};
  const last=ks[ks.length-1];if(data===null)delete o[last];else o[last]=data;
}
function duelConnect(){
  if(!duelOn()||duelES)return;duelStatus='connecting';
  fetch(duelPath(rivalOf())).then(r=>{if(!r.ok)throw 0;return r.json()}).then(o=>{duelRival=o;duelStatus='on';renderDuel()}).catch(()=>{duelStatus='offline';renderDuel()});
  try{
    const es=new EventSource(duelPath(rivalOf()));duelES=es;
    ['put','patch'].forEach(ev=>es.addEventListener(ev,e=>{
      try{const m=JSON.parse(e.data),prev=duelRival&&duelRival.p;
        if(ev==='put')duelApply(m.path,m.data);else for(const k in m.data)duelApply((m.path==='/'?'':m.path)+'/'+k,m.data[k]);
        duelStatus='on';
        // đối phương vừa vượt lên dẫn đầu hôm nay → nhắc 1 dòng
        if(prev!=null&&duelLead==='me'&&duelRival&&duelRival.d===today()&&(+duelRival.p||0)>duelDay(today()).pts&&(+duelRival.p||0)!==+prev)toast(`${DUEL_NAMES[rivalOf()]} vừa vượt lên dẫn đầu hôm nay!`);
        renderDuel();
      }catch(x){}}));
    es.onerror=()=>{duelStatus='offline';renderDuel()};   // EventSource tự nối lại
  }catch(e){duelStatus='offline'}
}
function duelStop(){if(duelES){duelES.close();duelES=null}duelStatus='off';duelRival=null;duelLead=null}
function duelStart(){if(!duelOn())return;duelConnect();duelPushSoon()}
window.addEventListener('pagehide',()=>{if(duelES)duelES.close()});

const duelAgo=t=>{const s=Math.max(0,(Date.now()-t)/1000);return s<90?'vừa xong':s<3600?Math.round(s/60)+' phút trước':s<86400?Math.round(s/3600)+' giờ trước':Math.round(s/86400)+' ngày trước'};
const DUEL_WD=['CN','T2','T3','T4','T5','T6','T7'];
function duelInner(){
  const t=today(),me=duelDay(t),rk=rivalOf(),rn=DUEL_NAMES[rk],mn=DUEL_NAMES[S.who],rv=duelRival&&duelRival.d===t?duelRival:null;
  // chuỗi ngày của đối phương chỉ còn giá trị nếu lần gửi cuối là hôm nay/hôm qua
  const num=v=>Math.max(0,Math.round(+v||0)),R={m:num(rv&&rv.m),w:num(rv&&rv.w),r:num(rv&&rv.r),p:num(rv&&rv.p),k:duelRival&&(duelRival.d===t||duelRival.d===duelDayKey(1))?num(duelRival.k):0};   // số từ Firebase: ép về số (chống chèn HTML)
  const total=me.pts+R.p,mp=total?Math.round(me.pts*100/total):50,lead=me.pts>R.p?'me':me.pts<R.p?'rv':'eq';duelLead=lead;
  const myWk=duelWeek(),rvWk={};for(const k in (duelRival&&duelRival.days)||{})rvWk[k]=num(duelRival.days[k]);const mw=duelSum(myWk),rw=duelSum(rvWk),wl=mw>rw?mn:mw<rw?rn:null;
  const at=+(duelRival&&duelRival.at)||0,live=duelRival&&duelRival.on&&at&&Date.now()-at<120000;
  const rdo=live?`<span class="live"></span>đang học${duelRival.t?': '+esc(String(duelRival.t)):''}`:at?`học lần cuối ${duelAgo(at)}`:`chưa có số liệu của ${rn}`;
  const st={on:'',connecting:'đang kết nối…',offline:'không kết nối được (mất mạng?)',off:''}[duelStatus]||'';
  const pill=!duelRival||duelStatus==='offline'?'':lead==='eq'?`<span class="duel-lead">Đang hòa</span>`:`<span class="duel-lead p-${lead==='me'?S.who:rk}">${esc(lead==='me'?mn:rn)} dẫn +${Math.abs(me.pts-R.p)}${isWork()?'':' 👑'}</span>`;
  const stat=(v,l)=>`<div><b>${v}</b><span>${l}</span></div>`;
  const col=(who,n,x,k,win,doing)=>`<div class="duel-col p-${who} ${win?'win':''}">
    <div class="duel-top"><div class="duel-av">${esc(n[0])}</div><div class="duel-who"><b>${esc(n)}</b><div class="duel-doing">${doing}</div></div>
      <div class="duel-score"><div class="duel-pts">${x.p}</div><small>điểm</small></div></div>
    <div class="duel-stats">${stat(x.m,'phút học')}${stat(x.w,'từ mới thuộc')}${stat(x.r,'lượt ôn đúng')}${stat((isWork()?'':'🔥')+k,'ngày liên tiếp')}</div></div>`;
  // biểu đồ 7 ngày: mỗi ngày 2 cột (mình / đối phương)
  const keys=Array.from({length:7},(_,i)=>duelDayKey(6-i)),mx=Math.max(1,...keys.map(k=>Math.max(+myWk[k]||0,+rvWk[k]||0)));
  const h=v=>v?Math.max(4,Math.round(v*100/mx)):0;
  const week=keys.map((k,i)=>{const a=+myWk[k]||0,b=+rvWk[k]||0,d=new Date(k+'T00:00');
    return `<div class="dw-d" title="${k}: ${mn} ${a} – ${b} ${rn}"><div class="dw-b"><i class="p-${S.who}" style="height:${h(a)}%"></i><i class="p-${rk}" style="height:${h(b)}%"></i></div><span>${i===6?'Nay':DUEL_WD[d.getDay()]}</span></div>`}).join('');
  return `<div class="duel-h"><b>${isWork()?'':'⚔ '}Thi đua 1–1 · hôm nay</b>${pill}<span class="duel-st ${duelStatus}">${st}</span></div>
    <div class="duel-grid">${col(S.who,mn,{m:me.m,w:me.w,r:me.r,p:me.pts},streak(),lead==='me',view==='study'?'đang học':'bạn')}<div class="duel-vs"><span>VS</span></div>${col(rk,rn,R,R.k,lead==='rv',rdo)}</div>
    <div class="duel-bar" title="${mn} ${me.pts} – ${R.p} ${rn}"><i class="p-${S.who}" style="width:${mp}%"></i><i class="p-${rk}"></i></div>
    <div class="duel-foot"><div class="duel-week">${week}</div>
      <div class="duel-wk"><div class="muted small">7 ngày qua</div><div class="duel-wks"><b class="c-${S.who}">${mn} ${mw}</b> – <b class="c-${rk}">${rw} ${rn}</b></div><div class="muted small">${wl?`${esc(wl)} đang dẫn${isWork()?'':' 👑'}`:'đang hòa'}</div>
        <div class="duel-lg"><i class="p-${S.who}"></i>${mn} <i class="p-${rk}"></i>${rn}</div></div></div>
    <div class="muted small duel-note">Điểm = phút học + 2 × từ mới thuộc + lượt ôn đúng. Chỉ gửi số tổng hợp, không gửi nội dung học.</div>`;
}
function duelCard(){
  if(!DUEL.url||!DUEL.room)return '';
  if(!S.who)return `<div class="card duel" id="duel"><div class="duel-h"><b>Thi đua 1–1</b></div><p class="muted">Chọn bạn là ai để bắt đầu thi đua với ${isWork()?'':'người yêu '}nhé.</p><button class="btn primary" id="duelWho">Chọn…</button></div>`;
  if(S.duelOn===false)return `<div class="card duel off" id="duel"><div class="duel-h"><b>Thi đua 1–1</b> <span class="muted small">đang tắt</span></div><button class="btn" id="duelTurn">Bật lại</button></div>`;
  return `<div class="card duel" id="duel">${duelInner()}</div>`;
}
function renderDuel(){const el=$('#duel');if(el&&view==='home'&&duelOn()&&S.duelOn!==false)el.innerHTML=duelInner()}
function bindDuel(){
  const w=$('#duelWho');if(w)w.onclick=duelAskWho;
  const t=$('#duelTurn');if(t)t.onclick=()=>{S.duelOn=true;save();duelStart();home()};
}
function duelAskWho(){
  const m=modal(`<h3>Bạn là ai?</h3><p class="muted small">Để đồng bộ tiến độ của bạn giữa các trình duyệt / máy và cho phần Thi đua 1–1.</p><div class="actions" style="justify-content:flex-start"><button class="btn primary" data-who="ken">Mình là Halken</button><button class="btn primary" data-who="babie">Mình là Babie</button></div>`);
  m.querySelectorAll('[data-who]').forEach(b=>b.onclick=e=>{e.stopPropagation();S.who=b.dataset.who;save();m.remove();duelStop();home();duelStart();syncStart()});
}
// thử kết nối (nút trong Cài đặt): ghi số của mình rồi đọc lại → báo rõ lỗi bằng tiếng Việt
async function duelTest(){
  if(!DUEL.url||!DUEL.room)return 'Chưa điền duel_url / duel_room trong config.json.';
  if(!S.who)return 'Chưa chọn bạn là ai.';
  try{const r=await fetch(duelPath(S.who),{method:'PUT',body:JSON.stringify(duelPayload())});
    if(r.status===401||r.status===403)return 'Firebase từ chối (lỗi quyền). Kiểm tra lại phần "Rules" trong hướng dẫn.';
    if(!r.ok)return 'Firebase báo lỗi '+r.status+'. Kiểm tra địa chỉ duel_url.';
    const g=await fetch(duelPath(S.who));if(!g.ok)return 'Ghi được nhưng không đọc lại được (lỗi '+g.status+').';
    return 'Kết nối tốt ♥';}
  catch(e){return 'Không kết nối được tới Firebase (mất mạng hoặc sai địa chỉ duel_url).'}
}
