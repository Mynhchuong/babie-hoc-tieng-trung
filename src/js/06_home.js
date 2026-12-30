/* ================= HOME ================= */
function home(){
  if(view==='study')setTimeout(()=>sendReport(true),300);
  if(view==='study')window.scrollTo(0,0);
  view='home';gen++;PLAN_ON=false;save();if(typeof syncAdoptOnHome==='function')setTimeout(syncAdoptOnHome,0);
  if(!DATA.books[S.book])S.book=0;const b=DATA.books[S.book];
  const stars=UNI.filter(w=>P(w.id).st).length, hard=weakWords().length, knownN=UNI.filter(w=>P(w.id).k).length;
  const td=LOG[today()]||{s:0,a:0},pct=Math.min(100,Math.round(td.s*100/(S.goal*60)));
  const st=streak(),days=studied(),total=Object.values(LOG).reduce((x,d)=>x+d.s,0),known=UNI.filter(w=>P(w.id).k).length;
  const hr=new Date().getHours(),hi=hr<11?'Chào buổi sáng':hr<14?'Chào buổi trưa':hr<18?'Chào buổi chiều':'Chào buổi tối';
  const msg=td.s<60?'Hôm nay mình chưa học nè, học một chút nha ♡':pct<100?`Còn ${Math.max(1,Math.ceil((S.goal*60-td.s)/60))} phút nữa là đủ mục tiêu rồi!`:'Hôm nay giỏi quá, đủ mục tiêu rồi 🎀';
  $('#app').innerHTML=`
  <header class="top">
    ${ic('crown','brand-ic')}<div class="brand">${isWork()?'Ôn tiếng Trung':`Halken nhắc Babie học tiếng Trung ${ic('heart','',"width:.8em;height:.8em;vertical-align:-.05em")}`}</div>
    <div class="spacer"></div>
    <span class="timer" id="fstat"></span>
    <button class="btn" id="bTab" title="Từ vựng & tiến độ (lọc, xem từng từ, tải Excel)">📊<span class="hl"> Từ vựng</span></button>
    <button class="btn" id="bRep" title="Báo cáo học tập">📈<span class="hl"> Báo cáo</span></button>
    <button class="btn" id="bSet" title="Cài đặt">⚙️<span class="hl"> Cài đặt</span></button>
  </header>
  ${fileBanner()}
  <div class="dash">
    <div class="card gold today">${ic('wand','corner-ic',"top:-26px;right:18px;width:64px;height:64px;--r:14deg")}${isWork()?'':`<div class="home-doll" id="homeDoll"><div class="bubble">${pick(MSG.hi)}</div>${ic('doll-wave')}</div>`}
      <div class="ring" style="--p:${pct}"><div><b>${Math.floor(td.s/60)}</b><span>/ ${S.goal} phút</span></div></div>
      <div style="flex:1">
        <h3>${hi}${plain(' ♡')}</h3><p>${plain(msg)}</p>
        <div class="stats">
          <div><b>🔥 ${st}</b>ngày liên tiếp</div>
          <div><b>${days.length}</b>ngày đã học</div>
          <div><b>${known}</b>từ đã thuộc</div>
          <div><b>${Math.round(total/60)}</b>phút tổng</div>
        </div>
      </div>
    </div>
    ${planBox()}
  </div>
  ${srsCard()}
  <div class="row">
    <div class="books">${DATA.books.map((x,i)=>{const t=ALL.filter(w=>w.book===i),k=t.filter(w=>P(w.id).k).length;
      return `<button class="bk ${i==S.book?'on':''}" data-b="${i}" title="${esc(x.name)}">${coverHTML(x)}<span class="bk-n">${esc(x.name)}</span><span class="bk-p"><i style="width:${t.length?Math.round(k*100/t.length):0}%"></i></span><span class="bk-s">${k}/${t.length} từ thuộc</span></button>`}).join('')}</div>
    <div class="spacer"></div>
    <button class="btn" id="bAdd" title="Thêm từ giáo viên dạy thêm">＋ Thêm từ</button>
    ${stars?`<button class="btn" id="bStar">★ Đánh dấu (${stars})</button>`:''}
    ${hard?`<button class="btn" id="bHard">💔 Từ yếu (${hard})</button>`:''}
    ${knownN>=4?`<button class="btn" id="bListen" title="Nghe rồi chọn nghĩa / thanh điệu / gõ pinyin, chỉ với từ đã thuộc">🎧 Luyện nghe (${knownN} từ)</button>`:''}
  </div>
  <p class="lead">Bấm vào bài để học · bấm nút tròn góc phải để chọn nhiều bài ôn chung</p>
  <div class="grid">${b.lessons.map(l=>{
    const ws=l._w||[],dueN=ws.filter(w=>isDue(store.p[w.id])).length,k=ws.filter(w=>P(w.id).k).length,p=ws.length?Math.round(k*100/ws.length):0,key=S.book+':'+l.n;
    const st=ws.filter(w=>inSrs(store.p[w.id])).length;   // đã học (vào sổ ôn) ≥ đã thuộc
    // thanh 3 màu: xanh đậm = thuộc & chưa đến hạn · cam = đến hạn ôn (ôn xong co lại) · xanh nhạt = đang học chờ quay lại
    const kOk=ws.filter(w=>{const c=store.p[w.id];return c&&c.k&&!isDue(c)}).length,pw=n=>ws.length?(n*100/ws.length).toFixed(2):0;
    return `<div class="card lesson ${sel.has(key)?'sel':''}${b.my?' my':''}" data-l="${l.n}">${ic(LESSON_IC[(l.n-1)%LESSON_IC.length],'lesson-ic')}
      <div class="chk" data-c="${key}">${sel.has(key)?'✓':''}</div>${b.my?`<button class="dk-ed" data-dk="${l.dk}" title="Sửa bộ: thêm / dán từ, đổi tên, xoá">✏️</button>`:''}
      <div class="num">${b.my?'📝 Bộ từ':'Bài '+l.n}${p==100?' 🎀':''}</div>
      <div class="tt">${esc(l.title||'')}</div>
      <div class="tv">${esc(l.titleVi||'')}</div>
      <div class="meta"><span>${st?`đã học ${st}/${ws.length}`:`${ws.length} từ`}</span><span>thuộc ${p}%</span>${dueN?`<span class="duebadge" title="Từ đến hạn ôn lại">🔁 ${dueN}</span>`:''}</div>
      ${(l.exercises||[]).length?`<div class="exbadge">📝 ${(l.exercises||[]).length} bài tập nghe–đọc</div>`:''}
      <div class="bar bar3" title="Xanh đậm: đã thuộc (${kOk}) · cam: đến hạn ôn (${dueN}) · xanh nhạt: đang học (${st-kOk-dueN})"><span><i style="width:${pw(kOk)}%"></i><i class="due" style="width:${pw(dueN)}%"></i><i class="lrn" style="width:${pw(Math.max(0,st-kOk-dueN))}%"></i></span></div></div>`}).join('')}${b.my?`<div class="card lesson dk-new" id="dkNew"><div class="num">＋</div><div class="tt">Tạo bộ từ mới</div><div class="tv">Từ lớp học thêm, du học, phim… — dán cả danh sách được</div></div>`:''}</div>
  ${sel.size?`<div class="card selbar">${ic('heart','',"width:30px;height:30px")}<b>Đã chọn ${sel.size} bài</b><span class="muted small">(${selWords().length} từ)</span><div class="spacer"></div>
    <button class="btn ghost" id="bClr">Bỏ chọn</button><button class="btn primary" id="bGo">Ôn các bài đã chọn →</button></div>`:''}
  <div class="dash2">${duelCard()}${calendar()}</div>
  <p class="muted small sync-line" data-sync>${syncLine()}</p>
  `;
  document.querySelectorAll('[data-b]').forEach(t=>t.onclick=()=>{S.book=+t.dataset.b;save();home()});
  document.querySelectorAll('.lesson').forEach(el=>el.onclick=e=>{
    if(el.id==='dkNew'){deckNew();return}
    const de=e.target.closest('.dk-ed');if(de){deckManage(de.dataset.dk);return}
    const c=e.target.closest('.chk');
    if(c){const k=c.dataset.c;sel.has(k)?sel.delete(k):sel.add(k);home();return}
    const l=b.lessons.find(x=>x.n==el.dataset.l);
    if(b.my&&!(l._w||[]).length){deckManage(l.dk);return}   // bộ trống → mở phần thêm từ
    S.last={b:S.book,n:l.n,name:b.my?l.title:`Bài ${l.n}`};save();
    openDeck(l._w,b.my?`📝 ${l.title}`:`${b.short||b.name} · Bài ${l.n} ${l.title||''}`,[l],true);
  });
  const bp=$('#bPlan');if(bp)bp.onclick=planStart;
  const bm=$('#bMore');if(bm)bm.onclick=()=>{const ws=newWords(undefined,S.newPer),l=planLesson();if(!ws.length)return;if(l)S.last={b:l._bi,n:l.n,name:`Bài ${l.n}`};openDeck(ws,'✨ Học thêm từ mới',l?[l]:[])};$('#bTab').onclick=()=>vocabTable();$('#bAdd').onclick=showAddWord;
  const g=$('#bGo');if(g)g.onclick=()=>openDeck(selWords(),`Ôn ${sel.size} bài`,selLessons(),true);
  const c=$('#bClr');if(c)c.onclick=()=>{sel.clear();home()};
  const bs=$('#bStar');if(bs)bs.onclick=()=>openDeck(UNI.filter(w=>P(w.id).st),'★ Từ đánh dấu');
  const bl=$('#bListen');if(bl)bl.onclick=()=>{openDeck(UNI.filter(w=>P(w.id).k),'🎧 Luyện nghe từ đã thuộc');mode='listen';study()};
  const bh=$('#bHard');if(bh)bh.onclick=()=>openDeck(weakWords().map(r=>r.x),'💔 Từ yếu');
  $('#cP').onclick=()=>{calM.setMonth(calM.getMonth()-1);home()};
  $('#cN').onclick=()=>{calM.setMonth(calM.getMonth()+1);home()};
  $('#bRep').onclick=()=>showReport();checkBadges();$('#bSet').onclick=showSettings;bindBanner();bindSrs();bindDuel();duelConnect();renderDuel();showFileStatus();
  const hd=$('#homeDoll');if(hd)hd.onclick=()=>{sfx('pop');burst(hd,12);const b=hd.querySelector('.bubble');b.textContent=pick(MSG.hi.concat(MSG.good));hd.classList.remove('bounce');void hd.offsetWidth;hd.classList.add('bounce')};
  const rg=$('.ring');if(rg){const p=rg.style.getPropertyValue('--p');rg.style.setProperty('--p',0);requestAnimationFrame(()=>requestAnimationFrame(()=>rg.style.setProperty('--p',p)))}
}
function modal(html){
  const m=document.createElement('div');m.className='modal';m.innerHTML=`<div class="card">${html}<div class="actions"><button class="btn primary" data-x>Đóng</button></div></div>`;
  const close=()=>{m.remove();document.removeEventListener('keydown',esc_);home()},esc_=e=>{if(e.key==='Escape'&&m.isConnected)close()};
  m.onclick=e=>{if(e.target===m||e.target.closest('[data-x]'))close()};document.addEventListener('keydown',esc_);
  document.body.appendChild(m);return m;
}
// Nhật ký: tab cuối của Báo cáo
function rpLog(){
  const ks=Object.keys(LOG).filter(k=>LOG[k].s>0).sort().reverse(),W=['CN','T2','T3','T4','T5','T6','T7'];
  return `${ks.length?ks.map(k=>{const d=LOG[k],[y,m,dd]=k.split('-');const wd=W[new Date(+y,m-1,+dd).getDay()];
    return `<div class="logrow"><span>${wd}, ${dd}/${m}/${y} <span class="muted small">${d.f?d.f+' – '+d.t:''}</span></span><span><b>${fmt(d.s)}</b> <span class="muted small">· ${d.a} câu</span></span></div>`}).join('')
  :plain('<p class="muted">Chưa có buổi học nào. Bắt đầu học là nhật ký tự ghi lại nha ♡</p>')}
  <div class="actions" style="justify-content:flex-start"><button class="btn" id="csv">⬇ Tải nhật ký (Excel/CSV)</button></div>`;
}
function logCsv(){
  const ks=Object.keys(LOG).filter(k=>LOG[k].s>0).sort();
  const rows=['Ngày,Bắt đầu,Kết thúc,Số phút,Số câu đã làm',...ks.map(k=>{const d=LOG[k],[y,m,dd]=k.split('-');return `${dd}/${m}/${y},${d.f||''},${d.t||''},${(d.s/60).toFixed(1)},${d.a}`})];
  dl('Nhat_ky_hoc_tieng_Trung.csv','\ufeff'+rows.join('\r\n'));
}
const showLog=()=>showReport(6);
function dl(name,text,type='text/plain'){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([text],{type}));a.download=name;document.body.appendChild(a);a.click();a.remove()}
function showSettings(){
  const m=modal(`<h3>${ic('bow','',"width:36px;height:36px;vertical-align:-9px")} Cài đặt</h3>
  <h3 class="set-h">📖 Học tập</h3>
  <div class="field">Mục tiêu mỗi ngày: <input type="number" id="goal" min="1" max="240" value="${S.goal}"> phút</div>
  <div class="field" style="margin-top:10px">✨ "Học hôm nay": mỗi ngày học <input type="number" id="newPer" min="1" max="30" value="${S.newPer}"> từ mới</div>
  <div class="field" style="margin-top:12px">🔊 Giọng đọc: <select id="vSel"></select> <button class="btn" id="vTry">▶ Nghe thử</button></div>
  <div class="muted small">Mặc định tự chọn giọng nam tiếng Đài Loan nếu máy có (Windows: Zhiwei · Edge: YunJhe · Mac: Eddy, Reed…).</div>
  <div class="field" style="margin-top:10px">📚 Đã học sẵn: sách <select id="preBk">${DATA.books.map((x,i)=>x.my?'':`<option value="${i}">${esc(x.name)}</option>`).join('')}</select> tới bài <select id="preLs"></select> <button class="btn" id="preGo">Đánh dấu</button></div>
  <div class="muted small">Dùng khi đã tự học ngoài app: từ trong các bài đó được đánh dấu "đã thuộc" và đưa dần vào lịch ôn. Không tính vào điểm thi đua.</div>
  <h3 class="set-h">⏰ Nhắc học trên máy tính</h3>
  <div class="note">Máy tự chào trong ngày (T2–T6: <b>10:30</b> sáng, <b>12:00</b> trưa, <b>13:40</b> chiều, <b>18:00</b> lúc về — im lặng, chỉ hiện chữ) và <b>22:00</b> nhắc học tiếng Trung (nút <b>"Học ngay"</b> mở trang này 🎀). Mỗi mốc chỉ hiện <b>1 lần</b>, không nhắc đi nhắc lại.<br>
  Muốn <b>đổi giờ / lời nhắn</b> hoặc <b>tắt nhắc</b>: bấm nút <b>Start</b> (cửa sổ Windows) → gõ <b>đổi giờ</b> → mở <b>"Đổi giờ nhắc học"</b>.<br>
  <span class="muted small">Nếu không thấy thông báo: kiểm tra Windows đã bật Thông báo và không ở chế độ Không làm phiền.</span></div>
  <h3 class="set-h">💾 Lưu tiến độ</h3>
  ${DUEL.url&&DUEL.room?`<div class="field">☁️ <b>Đồng bộ giữa trình duyệt / máy</b> (Brave, Safari, Edge…): <label><input type="checkbox" id="syncChk" ${S.syncOn!==false?'checked':''}> Bật</label> <button class="btn" id="syncNow">Đồng bộ ngay</button></div>
  <p class="muted small" data-sync>${syncLine()}</p>`:''}
  ${FS_OK?`<div class="note">${fileState==='on'?`✅ Đang tự lưu vào file <b>${esc(fh.name)}</b> mỗi khi học.`:fileState==='need'?`Đã có file <b>${esc(fh.name)}</b>, cần bấm cho phép lại.`:'Chưa bật.'}<br>
    File <b>tien_do_hoc.json</b> nằm trong <b>Tài liệu (Documents)</b>. Khi anh gửi bản mới, cài đè lên là tiến độ vẫn còn.</div>
    <div class="row" style="margin-top:10px">${fileState==='need'?'<button class="btn primary" id="sRes">Cho phép lưu</button>':''}<button class="btn ${fileState==='none'?'primary':''}" id="sNew">${fileState==='none'?'Bật tự lưu (tạo file)':'Đổi file lưu'}</button><button class="btn" id="sOld">📂 Mở file tiến độ cũ</button></div>`
  :'<p class="muted small">Trình duyệt này không hỗ trợ tự lưu ra file — dùng Chrome hoặc Edge nha. Vẫn có thể sao lưu tay bên dưới.</p>'}
  <h4>🛟 Sao lưu tự động</h4>
  <div class="note">App tự giữ bản sao tiến độ mỗi ngày (14 ngày gần nhất) và <b>trước mỗi lần cập nhật app</b>. Lỡ mất tiến độ thì bấm <b>Khôi phục</b> ở bản mong muốn.</div>
  <div id="bkList" class="muted small" style="margin-top:8px">Đang đọc…</div>
  <h4>📦 Sao lưu tay</h4>
  <div class="row"><button class="btn" id="bk">⬇ Tải bản sao lưu</button><label class="btn">⬆ Khôi phục<input type="file" id="rs" accept=".json" hidden></label></div>
  <details class="set-adv" ${isWork()?'open':''}><summary>⚙️ Nâng cao (giao diện, thi đua, cập nhật)</summary>
  <div class="field" style="margin-top:12px">🎨 Giao diện: <span class="seg"><button data-th="pink" class="${isWork()?'':'on'}">Hồng</button><button data-th="work" class="${isWork()?'on':''}">Làm việc (trung tính, im lặng)</button></span></div>
  <div class="field"><label><input type="checkbox" id="workMute" ${S.workMute?'checked':''}> Giao diện làm việc: <b>im lặng</b> (dùng ở chỗ làm — không tự đọc, không tiếng hiệu ứng; vẫn bấm 🔊 để nghe)</label></div>
  <div class="muted small">Giao diện làm việc: màu xám xanh, không búp bê, không tiếng hiệu ứng; mặc định không tự đọc to (chỉ đọc khi bấm 🔊), bật ô trên nếu dùng tai nghe. Mẹo: mở trang bằng đường link có đuôi <b>?theme=work</b> để vào thẳng giao diện này.</div>
  ${DUEL.url&&DUEL.room?`<div class="field" style="margin-top:12px">⚔ Thi đua 1–1: <label><input type="checkbox" id="duelChk" ${S.duelOn!==false?'checked':''}> Bật</label> · Mình là: <span class="seg"><button data-who="ken" class="${S.who==='ken'?'on':''}">Halken</button><button data-who="babie" class="${S.who==='babie'?'on':''}">Babie</button></span> <button class="btn" id="duelTest">Thử kết nối</button> <span id="duelRes" class="muted small"></span></div>
  <div class="muted small">Chỉ gửi số tổng hợp của hôm nay (phút, từ mới thuộc, điểm), không gửi nội dung học. Tắt bất cứ lúc nào.</div>`:''}
  <h4>🔄 Cập nhật app</h4>
  <div class="note">Phiên bản đang dùng: <b>${esc(fmtVer(APP_VER))}</b>.<br>${UPDATE_URL?'Máy tự cập nhật khi có bản mới (cần có mạng) — tiến độ học vẫn giữ nguyên. Muốn cập nhật ngay: menu Start → <b>Cập nhật app ngay</b>.':'Bản cài này chưa bật tự cập nhật.'}
    ${UPDATE_URL?'<div class="row" style="margin-top:8px"><button class="btn" id="upChk">🔍 Kiểm tra bản mới</button><span id="upRes" class="muted small"></span></div>':''}</div>
  </details>`);
  const sn=$('#sNew');if(sn)sn.onclick=()=>{m.remove();pickNewFile().then(home)};
  const so=$('#sOld');if(so)so.onclick=()=>pickOldFile();
  const sr=$('#sRes');if(sr)sr.onclick=()=>{m.remove();resumeFile().then(home)};
  bkList().then(l=>{const el=$('#bkList');if(!el)return;const KN={day:'Bản sao hằng ngày',pre:'Trước khi cập nhật app',latest:'Mới nhất'};
    el.innerHTML=l.length?l.slice(0,10).map(x=>`<div class="logrow"><span>${KN[x.kind]||'Bản sao'} · ${new Date(x.t).toLocaleString('vi-VN',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'})}<br><span class="muted small">${x.words} từ đã thuộc · ${x.days} ngày học · ${x.min} phút</span></span><button class="btn" data-bk="${esc(x.key)}">Khôi phục</button></div>`).join(''):'Chưa có bản sao nào (sẽ tự tạo khi bồ học).';
    el.querySelectorAll('[data-bk]').forEach(b=>b.onclick=async()=>{if(confirm('Khôi phục tiến độ về bản này? (Tiến độ hiện tại vẫn được cất lại để quay về nếu cần)')){toast('Đang khôi phục…');await bkRestore(b.dataset.bk)}})});
  const uc=$('#upChk');if(uc)uc.onclick=async()=>{const o=$('#upRes');o.textContent='Đang hỏi…';const r=await checkUpdate();
    o.textContent=r.err?'Không kiểm tra được (máy có mạng chưa?)':r.newer?`Có bản mới (${fmtVer(r.ver)}) — máy sẽ tự cập nhật trong vài giờ, hoặc bấm "Cập nhật app ngay" ở menu Start rồi mở lại app.`:'Đang là bản mới nhất rồi ♥'};
  const dc=$('#duelChk');if(dc)dc.onchange=()=>{S.duelOn=dc.checked;save();if(dc.checked)duelStart();else duelStop()};
  m.querySelectorAll('[data-who]').forEach(b=>b.onclick=()=>{S.who=b.dataset.who;save();duelStop();m.querySelectorAll('[data-who]').forEach(x=>x.classList.toggle('on',x===b));duelStart();syncStart()});
  const syC=$('#syncChk');if(syC)syC.onchange=()=>{S.syncOn=syC.checked;save();syncStart()};const syN=$('#syncNow');if(syN)syN.onclick=()=>{if(SYNC.ready)syncSoon(0);else syncStart();toast('Đang đồng bộ…')};
  const dt=$('#duelTest');if(dt)dt.onclick=async()=>{$('#duelRes').textContent='Đang thử…';$('#duelRes').textContent=await duelTest()};
  const ws=$('#workMute');if(ws)ws.onchange=()=>{S.workMute=ws.checked;save();toast(ws.checked?'Giao diện làm việc: im lặng':'Giao diện làm việc: có âm thanh')};
  m.querySelectorAll('[data-th]').forEach(b=>b.onclick=()=>{setTheme(b.dataset.th);m.remove();home()});
  const vs=$('#vSel'),fillV=()=>{const l=zhVoices();vs.innerHTML=`<option value="">Tự động (ưu tiên giọng nam)</option>`+l.map(v=>`<option value="${esc(v.name)}" ${S.voice===v.name?'selected':''}>${esc(v.name)} · ${esc(v.lang)}</option>`).join('')};
  fillV();if(!zhVoices().length)vs.insertAdjacentHTML('afterend',' <span class="muted small">(máy chưa có giọng tiếng Trung)</span>');
  vs.onchange=()=>{S.voice=vs.value;save();pickVoice();speak('你好，我是你的中文老師。',true)};
  $('#vTry').onclick=()=>speak('你好，我是你的中文老師。',true);
  const pb=$('#preBk'),pl=$('#preLs'),fillPre=()=>{const b=DATA.books[+pb.value];pl.innerHTML=b.lessons.map(l=>`<option value="${l.n}">Bài ${l.n}</option>`).join('')};
  pb.onchange=fillPre;fillPre();
  $('#preGo').onclick=()=>{const bi=+pb.value,n=+pl.value,b=DATA.books[bi];
    const todo=b.lessons.filter(l=>l.n<=n).reduce((a,l)=>a+(l._w||[]).filter(w=>!P(w.id).k).length,0);
    if(!todo){toast('Các từ đó đã được đánh dấu thuộc rồi');return}
    if(confirm(`Đánh dấu ${todo} từ (bài 1–${n} của ${b.name}) là ĐÃ THUỘC và đưa vào lịch ôn?\n(Từ đã có tiến độ vẫn giữ nguyên.)`)){const c=markLearnedUpTo(bi,n);toast(`Đã đánh dấu ${c} từ là đã thuộc ♥`);m.remove();home()}};
  $('#newPer').onchange=e=>{S.newPer=Math.max(1,Math.min(30,+e.target.value||8));save();toast('Mỗi ngày học '+S.newPer+' từ mới')};
  $('#goal').onchange=e=>{S.goal=Math.max(1,Math.min(240,+e.target.value||15));save();toast('Đã lưu mục tiêu '+S.goal+' phút')};
  $('#bk').onclick=()=>dl(`Sao_luu_tieng_Trung_${today()}.json`,JSON.stringify(store),'application/json');
  $('#rs').onchange=e=>{const f=e.target.files[0];if(!f)return;f.text().then(t=>{try{const o=JSON.parse(t);if(!o.p||!o.s)throw 0;
    const r=mergeStores(store,o);toast('Đã khôi phục, đang tải lại…');setTimeout(()=>replaceStoreAndReload(JSON.stringify(r.m)),800)}catch(x){toast('File không đúng định dạng')}})};
}
function selLessons(){const out=[];sel.forEach(k=>{const [bi,n]=k.split(':'),l=DATA.books[bi]&&DATA.books[bi].lessons.find(x=>x.n==n);if(l)out.push(l);else sel.delete(k)});return out}
function selWords(){return selLessons().flatMap(l=>l._w||[])}

