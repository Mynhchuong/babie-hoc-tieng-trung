/* ================= ĐỒNG BỘ TIẾN ĐỘ GIỮA TRÌNH DUYỆT / MÁY (Firebase Realtime Database) =================
   Vì sao: tiến độ nằm trong localStorage của TỪNG trình duyệt → học ở Brave rồi mở Safari thấy trống.
   Mỗi người 1 bản trên mạng: <duel_url>/sync/<duel_room>/<ken|babie> = {raw: chuỗi JSON của store, at, dev, ver}
   (lưu dạng chuỗi để Firebase không bỏ object rỗng / đổi mảng thành object).
   • Mở app: tải bản trên mạng → GỘP (mergeStores, không ghi đè) → có thêm gì thì tải lại trang 1 lần. CHỈ sau đó mới được đẩy lên
     (trình duyệt mới trống không bao giờ đè mất dữ liệu trên mạng).
   • Lưu: gom 15 giây rồi đẩy; trước khi đẩy đọc mốc "at" (vài byte) — máy khác vừa đẩy thì tải bản đó gộp vào rồi mới đẩy.
   • Cần Rules cho nhánh sync (xem huong_dan_dong_bo.md). var/function: save() gọi syncSoon() lúc khởi động trước khi file này nạp. */
var SYNC={ready:false,busy:false,t:null,seenAt:0,at:0,err:'',pending:false,extra:null};   // extra: phần của máy khác đã gộp lúc đẩy nhưng máy này chưa nhận (chưa về trang chủ) → các lần đẩy sau vẫn phải kèm, không thì đè mất
function syncOn(){return !!(DUEL.url&&DUEL.room&&S.who&&S.syncOn!==false)}
function syncUrl(sub){return `${DUEL.url.replace(/\/+$/,'')}/sync/${DUEL.room}/${S.who}${sub||''}.json`}
function syncDev(){try{let d=localStorage.getItem(KEY+'_dev');if(!d){d=Math.random().toString(36).slice(2,10);localStorage.setItem(KEY+'_dev',d)}return d}catch(e){return 'x'}}
const syncErrMsg=e=>/401|403|Permission/i.test(String(e))?'Firebase chưa cho phép đồng bộ (cần sửa Rules — xem huong_dan_dong_bo.md)':'Không kết nối được (mất mạng?) — sẽ thử lại';
async function syncGet(){const r=await fetch(syncUrl(),{cache:'no-store'});if(!r.ok)throw new Error('HTTP '+r.status);const o=await r.json();return o&&o.raw?o:null}

// mở app / vừa chọn "mình là ai": tải về + gộp
async function syncPull(){
  if(!syncOn()||SYNC.busy)return;SYNC.busy=true;
  try{
    const rem=await syncGet();
    if(rem){
      SYNC.seenAt=rem.at||0;const o=JSON.parse(rem.raw),r=mergeStores(store,o,true);   // gốc = máy này → add = số mục bản trên mạng bổ sung
      if(!rankOf(store))r.m.s=Object.assign({},o.s||{},{who:S.who});   // máy/trình duyệt trống: nhận luôn cài đặt trên mạng
      let again=false;try{again=sessionStorage.getItem('syncReload')===String(rem.at)}catch(e){}
      if(r.add>0&&!again){   // trên mạng có tiến độ mà máy này chưa có → nhận vào (tải lại trang để mọi phần dùng dữ liệu mới)
        try{sessionStorage.setItem('syncReload',String(rem.at));sessionStorage.setItem('syncToast',String(r.add))}catch(e){}
        replaceStoreAndReload(JSON.stringify(r.m));return;
      }
    }
    SYNC.ready=true;SYNC.err='';SYNC.busy=false;SYNC.extra=null;syncSoon(800);renderSync();
  }catch(e){SYNC.busy=false;SYNC.err=syncErrMsg(e);renderSync();setTimeout(syncPull,/401|403/.test(String(e))?10*60e3:60e3)}
}
// đẩy lên (sau khi đã gộp bản mới nhất trên mạng)
async function syncPush(){
  if(!syncOn()||!SYNC.ready||noSave||!rankOf(store))return;
  if(SYNC.busy){SYNC.pending=true;return}SYNC.busy=true;
  try{
    let raw=JSON.stringify(SYNC.extra?mergeStores(store,SYNC.extra).m:store);
    const ra=await fetch(syncUrl('/at'),{cache:'no-store'});if(!ra.ok)throw new Error('HTTP '+ra.status);const at=await ra.json();
    if(at&&at!==SYNC.seenAt&&at!==SYNC.at){   // máy khác vừa đẩy → gộp bản đó vào (máy này nhận đủ khi mở lại / về trang chủ)
      const rem=await syncGet();if(rem){const r=mergeStores(JSON.parse(raw),JSON.parse(rem.raw));raw=JSON.stringify(r.m);SYNC.seenAt=rem.at||0;if(r.add>0){SYNC.otherNew=true;SYNC.extra=r.m}}
    }
    const now=Date.now(),body=JSON.stringify({raw,at:now,dev:syncDev(),ver:APP_VER});
    const rp=await fetch(syncUrl(),{method:'PUT',body});if(!rp.ok)throw new Error('HTTP '+rp.status);
    SYNC.at=SYNC.seenAt=now;SYNC.err='';
  }catch(e){SYNC.err=syncErrMsg(e);setTimeout(()=>syncSoon(1000),60e3)}
  SYNC.busy=false;renderSync();
  if(SYNC.pending){SYNC.pending=false;syncSoon(1500)}
}
function syncSoon(ms){if(!syncOn()||!SYNC||!SYNC.ready)return;   // !SYNC: save() lúc khởi động (chuyển đổi dữ liệu 1 lần) chạy trước khi file này nạp — trước đây làm trắng cả app
  clearTimeout(SYNC.t);SYNC.t=setTimeout(syncPush,ms===undefined?15000:ms)}
function syncStart(){SYNC.ready=false;SYNC.seenAt=0;SYNC.at=0;if(syncOn())syncPull();else renderSync()}
document.addEventListener('visibilitychange',()=>{if(document.hidden&&SYNC.ready)syncSoon(0)});
// máy khác có tiến độ mới (phát hiện lúc đẩy) → về trang chủ thì nhận luôn
function syncAdoptOnHome(){if(SYNC.otherNew&&view==='home'&&!noSave){SYNC.otherNew=false;SYNC.ready=false;syncPull()}}
// dòng trạng thái (Cài đặt + chân trang chủ)
function syncLine(){
  if(!(DUEL.url&&DUEL.room))return '';
  if(!S.who)return 'Chọn "mình là ai" để bật đồng bộ giữa các trình duyệt.';
  if(S.syncOn===false)return 'Đồng bộ đang tắt.';
  if(SYNC.err)return '⚠️ '+SYNC.err;
  if(!SYNC.ready)return 'Đang tải tiến độ trên mạng…';
  return SYNC.at?`☁️ Đã đồng bộ lúc ${new Date(SYNC.at).toLocaleTimeString('vi-VN',{hour:'2-digit',minute:'2-digit'})} — mở trình duyệt / máy khác vẫn còn tiến độ.`:'☁️ Đồng bộ đang bật.';
}
function renderSync(){document.querySelectorAll('[data-sync]').forEach(e=>{e.textContent=syncLine();e.classList.toggle('bad',!!SYNC.err)})}
{const n=(()=>{try{const v=sessionStorage.getItem('syncToast');sessionStorage.removeItem('syncToast');return v}catch(e){return null}})();
  if(n)setTimeout(()=>toast(plain('Đã tải tiến độ từ trình duyệt / máy khác ♥')),900)}
