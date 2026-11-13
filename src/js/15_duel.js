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
  const d=LOG[k]||{};let w=0;for(const id in store.p){const c=store.p[id];if(c.kd===k&&c.k)w++}
  const m=Math.floor((d.s||0)/60),r=d.rg?(d.rg[2]||0)+(d.rg[3]||0):0;
  return {m,w,r,pts:m+2*w+r};
}
const duelDayKey=i=>{const o=new Date();o.setDate(o.getDate()-i);return dkey(o)};
const duelWeek=()=>{const o={};for(let i=0;i<7;i++){const k=duelDayKey(i);o[k]=duelDay(k).pts}return o};
const duelSum=days=>{if(!days)return 0;const ok=new Set(Array.from({length:7},(_,i)=>duelDayKey(i)));return Object.keys(days).filter(k=>ok.has(k)).reduce((a,k)=>a+(+days[k]||0),0)};
function duelDoing(){if(view!=='study')return '';const n=mode==='review'?'':({flash:'Thẻ ghi nhớ',quiz:'Trắc nghiệm',write:'Viết pinyin',list:'Danh sách',read:'Bài đọc'}[mode]||'');return String(deckName||'').slice(0,40)+(n?' · '+n:'')}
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
        if(prev!=null&&duelLead==='me'&&duelRival&&duelRival.d===today()&&(duelRival.p||0)>duelDay(today()).pts&&(duelRival.p||0)!==prev)toast(`${duelRival.n||DUEL_NAMES[rivalOf()]} vừa vượt lên dẫn đầu hôm nay!`);
        renderDuel();
      }catch(x){}}));
    es.onerror=()=>{duelStatus='offline';renderDuel()};   // EventSource tự nối lại
  }catch(e){duelStatus='offline'}
}
function duelStop(){if(duelES){duelES.close();duelES=null}duelStatus='off'}
function duelStart(){if(!duelOn())return;duelConnect();duelPushSoon()}
window.addEventListener('pagehide',()=>{if(duelES)duelES.close()});

const duelAgo=t=>{const s=Math.max(0,(Date.now()-t)/1000);return s<90?'vừa xong':s<3600?Math.round(s/60)+' phút trước':s<86400?Math.round(s/3600)+' giờ trước':Math.round(s/86400)+' ngày trước'};
function duelInner(){
  const t=today(),me=duelDay(t),rn=DUEL_NAMES[rivalOf()],mn=DUEL_NAMES[S.who],rv=duelRival&&duelRival.d===t?duelRival:null;
  const R={m:rv?rv.m||0:0,w:rv?rv.w||0:0,r:rv?rv.r||0:0,p:rv?rv.p||0:0,k:duelRival?duelRival.k||0:0};
  const total=me.pts+R.p,mp=total?Math.round(me.pts*100/total):50,lead=me.pts>R.p?'me':me.pts<R.p?'rv':'eq';duelLead=lead;
  const mw=duelSum(duelWeek()),rw=duelSum(duelRival&&duelRival.days),wl=mw>rw?mn:mw<rw?rn:null;
  const live=duelRival&&duelRival.on&&duelRival.at&&Date.now()-duelRival.at<120000;
  const rdo=live?`<span class="live"></span>đang học${duelRival.t?': '+esc(duelRival.t):''}`:duelRival&&duelRival.at?`học lần cuối ${duelAgo(duelRival.at)}`:`chưa có số liệu của ${rn}`;
  const st={on:'',connecting:'đang kết nối…',offline:'không kết nối được (mất mạng?)',off:''}[duelStatus]||'';
  const col=(n,m,w,r,p,k,win,doing)=>`<div class="duel-col ${win?'win':''}"><div class="duel-av">${esc(n[0])}</div><b>${esc(n)}</b>
    <div class="duel-pts">${p}</div><small>điểm hôm nay</small>
    <ul><li>${m} phút học</li><li>${w} từ mới thuộc</li><li>${r} lượt ôn đúng</li><li>${isWork()?'':'🔥 '}${k} ngày liên tiếp</li></ul><div class="duel-doing">${doing}</div></div>`;
  return `<div class="duel-h"><b>${isWork()?'':'⚔ '}Thi đua 1–1 · hôm nay</b><span class="duel-st ${duelStatus}">${st}</span></div>
    <div class="duel-grid">${col(mn,me.m,me.w,me.r,me.pts,streak(),lead==='me',view==='study'?'đang học':'&nbsp;')}<div class="duel-vs">VS</div>${col(rn,R.m,R.w,R.r,R.p,R.k,lead==='rv',rdo)}</div>
    <div class="duel-bar" title="${mn} ${me.pts} – ${R.p} ${rn}"><i style="width:${mp}%"></i></div>
    <div class="duel-wk">7 ngày qua: <b>${mn} ${mw}</b> – <b>${rw} ${rn}</b>${wl?` · ${esc(wl)} đang dẫn${isWork()?'':' 👑'}`:' · đang hòa'}</div>
    <div class="muted small">Điểm = phút học + 2 × từ mới thuộc + lượt ôn đúng. Chỉ gửi số tổng hợp, không gửi nội dung học.</div>`;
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
  const m=modal(`<h3>Thi đua 1–1</h3><p>Bạn là ai?</p><div class="actions" style="justify-content:flex-start"><button class="btn primary" data-who="ken">Mình là Halken</button><button class="btn primary" data-who="babie">Mình là Babie</button></div>`);
  m.querySelectorAll('[data-who]').forEach(b=>b.onclick=e=>{e.stopPropagation();S.who=b.dataset.who;save();m.remove();duelStop();home();duelStart()});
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
