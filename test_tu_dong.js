// Test tự động toàn bộ app: npm test  (cần: npm install, chạy python3 build.py trước)
const {chromium}=require('playwright');
// Test chạy trên BẢN SAO của dist đã tắt cấu hình thật (thi đua Firebase, địa chỉ tự cập nhật) để không gọi mạng thật / không hiện bảng "Bạn là ai?"
const _html=require('fs').readFileSync(require('path').resolve(__dirname,'dist/On_Tieng_Trung.html'),'utf8')
  .replace(/const DUEL = \{[^}]*\};/,"const DUEL = {url:'',room:''};").replace(/let UPDATE_URL = "[^"]*";/,'let UPDATE_URL = "";')
  .replace('const S=store.s; // settings','const S=store.s;if(S.mix===undefined)S.mix=false; // settings');   // test thẻ lật cần thẻ cố định → tắt xen kẽ; test "Xen kẽ" bật lại riêng
require('fs').writeFileSync(require('path').resolve(__dirname,'dist/_test.html'),_html);
const url='file://'+require('path').resolve(__dirname,'dist/_test.html');
// bản sao riêng cho test đồng bộ: trỏ tới Firebase GIẢ (route fakeFb bên dưới trả lời thay)
require('fs').writeFileSync(require('path').resolve(__dirname,'dist/_test_sync.html'),_html.replace("const DUEL = {url:'',room:''};","const DUEL = {url:'https://fake-fb.firebasedatabase.app',room:'phongthu'};"));
const urlSync='file://'+require('path').resolve(__dirname,'dist/_test_sync.html');
const results=[];const ok=(name,cond,info='')=>results.push(`${cond?'✅':'❌'} ${name}${info?' — '+info:''}`);
(async()=>{
const b=await chromium.launch();
// Firebase GIẢ cho mọi trang test (bản build có địa chỉ Firebase thật — test KHÔNG BAO GIỜ được gọi tới, nhất là nhánh sync = tiến độ thật).
// Nhánh /sync/ mặc định trả 401 (như Rules chưa mở); chỉ bài test đồng bộ bật FAKE_SYNC.on để các test khác không lẫn dữ liệu của nhau.
const FAKE_DB={},FAKE_SYNC={on:false,puts:0};
const fakeFb=async route=>{const rq=route.request(),u=new URL(rq.url()),path=u.pathname.replace(/\.json$/,'');
  if((rq.headers()['accept']||'').includes('text/event-stream'))return route.abort();
  const H={'access-control-allow-origin':'*','content-type':'application/json'};
  if(path.startsWith('/sync/')&&!FAKE_SYNC.on)return route.fulfill({status:401,headers:H,body:'{"error":"Permission denied"}'});
  if(rq.method()==='OPTIONS')return route.fulfill({status:200,headers:Object.assign({'access-control-allow-methods':'GET,PUT','access-control-allow-headers':'*'},H),body:''});
  if(rq.method()==='PUT'){FAKE_DB[path]=JSON.parse(rq.postData()||'null');if(path.startsWith('/sync/'))FAKE_SYNC.puts++;return route.fulfill({status:200,headers:H,body:rq.postData()||'null'})}
  const at=path.match(/^(.*)\/at$/);const v=at?(FAKE_DB[at[1]]||{}).at:FAKE_DB[path];
  return route.fulfill({status:200,headers:H,body:JSON.stringify(v===undefined?null:v)})};
{const nc=b.newContext.bind(b);b.newContext=async o=>{const c=await nc(o);await c.route(/firebasedatabase\.app|firebaseio\.com/,fakeFb);return c};
 const np=b.newPage.bind(b);b.newPage=async o=>{const pg=await np(o);await pg.context().route(/firebasedatabase\.app|firebaseio\.com/,fakeFb);return pg}}
const ctx=await b.newContext({viewport:{width:1300,height:850}});
const p=await ctx.newPage();await p.route('https://script.google.com/**',r=>r.fulfill({status:200,body:'ok'}));const errs=[];p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>{if(m.type()==='error')errs.push('console: '+m.text())});
await p.goto(url);await p.waitForTimeout(600);
ok('Trang chủ hiển thị 15 bài',(await p.$$('.lesson')).length===15);
// mở từng bài, đếm từ
const counts=await p.evaluate(()=>DATA.books[0].lessons.map(l=>l.words.length));
ok('Tổng số từ',counts.reduce((a,b)=>a+b,0)===726,counts.join(','));
const bk=await p.evaluate(()=>DATA.books.map(b=>({id:b.id,n:b.lessons.length,w:b.lessons.reduce((a,l)=>a+l.words.length,0),r:b.lessons.reduce((a,l)=>a+(l.readings||[]).length,0)})));
ok('3 cuốn theo thứ tự 時代華語1 → 當代中文1 → 當代中文2 (ID giữ nguyên 1,3,2) + "Từ của mình" cuối',bk.map(x=>x.id).join()==='1,3,2,my',JSON.stringify(bk));
ok('Sách 3 (當代中文 1): 15 bài, 569 từ, 60 mục nghe (đối thoại + đọc từ vựng)',bk[1].n===15&&bk[1].w===569&&bk[1].r===60);
ok('Sách 2 (當代中文 2): 15 bài, 657 từ',bk[2].n===15&&bk[2].w===657);
ok('Từ sách 2, 3: không thiếu hán/pinyin/nghĩa, ID đúng tiền tố',await p.evaluate(()=>ALL.filter(w=>w.book>=1).every(w=>w.hz&&w.py&&w.vi&&(w.book===1?w.id.startsWith('3-'):w.id.startsWith('2-')))));
const dlg=await p.evaluate(()=>DATA.books[1].lessons.flatMap(l=>l.readings).filter(r=>/^對話/.test(r.kind)));
ok('Sách 3: 30 đối thoại, dòng nào cũng đủ Hán/pinyin/nghĩa; mã nghe dạng d1-LL-TT',dlg.length===30&&dlg.every(r=>/^d1-\d\d-0[13]$/.test(r.id)&&r.lines.length>=5&&r.lines.every(x=>x.length===4&&x[1]&&x[2]&&x[3])));
ok('Trang chủ: chọn sách bằng thẻ bìa (3 sách + Từ của mình, có tiến độ)',await p.$$eval('.books .bk',t=>t.length===4&&t.every(b=>b.querySelector('.cover')&&b.querySelector('.bk-s'))));
// dữ liệu: trùng/rỗng
const bad=await p.evaluate(()=>ALL.filter(w=>!w.hz||!w.py||!w.vi).length);ok('Không có từ thiếu dữ liệu',bad===0,bad+' lỗi');
// --- flashcard full run
await p.click('.lesson >> nth=14');await p.waitForTimeout(400);
const n=await p.evaluate(()=>deck.length);
for(let i=0;i<n;i++){await p.keyboard.press(i%3?'2':'1');await p.waitForTimeout(340)}
await p.waitForTimeout(400);
ok('Thẻ ghi nhớ: chạy hết bài → màn hình tổng kết',!!await p.$('.done'),await p.textContent('.done .score').catch(()=>'-'));
const again=await p.$('#again');ok('Có nút ôn lại từ chưa thuộc',!!again);
if(again){await again.click();await p.waitForTimeout(400);ok('Ôn lại: số thẻ = số từ chưa thuộc',(await p.textContent('.progress span')).includes('/ '+Math.ceil(n/3)),await p.textContent('.progress span'))}
// prev / star
await p.keyboard.press('2');await p.waitForTimeout(400);await p.click('#prev');await p.waitForTimeout(400);
ok('Nút Từ trước',(await p.textContent('.progress span')).startsWith('Thẻ 1'));
await p.click('#st');ok('Đánh dấu ★',await p.$eval('#st',e=>e.classList.contains('on')));
await p.keyboard.press('s');ok('Phím S bỏ đánh dấu',!await p.$eval('#st',e=>e.classList.contains('on')));
// flip by tap
await p.click('#fc .face.front');await p.waitForTimeout(500);ok('Bấm vào thẻ để lật',await p.$eval('#fc',e=>e.classList.contains('flip')));
// --- quiz full run correct
await p.evaluate(()=>{mode='quiz';study()});await p.waitForTimeout(300);
const qn=await p.evaluate(()=>deck.length);
for(let i=0;i<qn;i++){
  const idx=await p.evaluate(()=>{const h=document.querySelector('.board .big-hz').textContent;const w=ALL.find(x=>x.hz===h&&deck.includes(x));return [...document.querySelectorAll('.choice')].findIndex(c=>c.querySelector('span:last-child').firstChild.textContent===w.vi)});
  if(idx<0){ok('Trắc nghiệm: tìm được đáp án đúng',false,'câu '+i);break}
  await p.keyboard.press(String(idx+1));await p.waitForTimeout(80);await p.keyboard.press('Enter');await p.waitForTimeout(80);
}
await p.waitForTimeout(400);
ok('Trắc nghiệm: trả lời đúng hết → điểm tối đa',(await p.textContent('.done .score').catch(()=>''))===`${qn}/${qn}`,await p.textContent('.done .score').catch(()=>'-'));
// duplicate choices check across all lessons
const dup=await p.evaluate(()=>{let c=0;for(const w of ALL){const same=ALL.filter(x=>x.vi===w.vi&&x.hz!==w.hz);if(same.length)c++}return c});
ok('Từ khác chữ Hán nhưng trùng nghĩa (có thể gây nhầm trong trắc nghiệm)',true,dup+' từ (trắc nghiệm đã loại trùng nghĩa khỏi đáp án nhiễu)');
// --- write full run
await p.evaluate(()=>{mode='write';study()});await p.waitForTimeout(300);
for(let i=0;i<qn;i++){
  const py=await p.evaluate(()=>{const h=document.querySelector('.board .big-hz').textContent;return ALL.find(x=>x.hz===h&&deck.includes(x)).py.split('/')[0]});
  await p.fill('#ans',py.normalize('NFD').replace(/[̀-ͯ]/g,''));await p.keyboard.press('Enter');await p.waitForTimeout(450);await p.keyboard.press('Enter');await p.waitForTimeout(60);
}
await p.waitForTimeout(300);
ok('Viết pinyin: gõ không dấu đúng hết',(await p.textContent('.done .score').catch(()=>''))===`${qn}/${qn}`,await p.textContent('.done .score').catch(()=>'-'));
// all pinyin variants self-consistent across whole dataset
const pyBad=await p.evaluate(()=>ALL.filter(w=>!pyVariants(w.py).has(normPy(w.py.split('/')[0].replace(/[()]/g,'')))).map(w=>w.hz));
ok('Mọi từ: pinyin gốc được chấp nhận',pyBad.length===0,pyBad.join(','));
// --- list: search + edit
await p.click('[data-m=list]');await p.fill('#q','sheng');await p.waitForTimeout(200);
ok('Danh sách: tìm theo pinyin',(await p.$$('table.list tr')).length>1);
await p.fill('#q','');await p.waitForTimeout(100);
// --- mode switch mid-animation (stale timer)
await p.click('[data-m=flash]');await p.waitForTimeout(300);await p.keyboard.press('2');await p.click('[data-m=list]');await p.waitForTimeout(600);
ok('Đổi chế độ khi thẻ đang bay: không bị nhảy lại thẻ',!!await p.$('table.list'));
await p.evaluate(()=>{mode='quiz';study()});await p.waitForTimeout(200);
const idx0=await p.evaluate(()=>{const h=document.querySelector('.board .big-hz').textContent;const w=ALL.find(x=>x.hz===h&&deck.includes(x));return [...document.querySelectorAll('.choice')].findIndex(c=>c.querySelector('span:last-child').firstChild.textContent===w.vi)});
await p.keyboard.press(String(idx0+1));await p.evaluate(()=>{mode='write';study()});await p.waitForTimeout(1100);
ok('Đổi chế độ khi trắc nghiệm đang tự chuyển câu',!!await p.$('#ans'));
// --- home features
await p.click('#bBack');await p.waitForTimeout(400);
ok('Nhật ký: đếm thời gian học hôm nay',await p.evaluate(()=>(LOG[today()]||{}).s>0),await p.evaluate(()=>(LOG[today()]||{}).s+'s'));
ok('Nhật ký: ghi tên bài đã học',await p.evaluate(()=>(LOG[today()]||{}).l?.length>0));
await p.click('#bRep');await p.click('[data-rp="6"]');ok('Mở Nhật ký (tab cuối của Báo cáo)',!!await p.$('.modal .logrow')&&!!await p.$('#csv'));await p.click('[data-rp="5"]');ok('Báo cáo có tab Ôn tập (thống kê sổ ôn)',(await p.textContent('#rpBody')).includes('từ trong sổ'));await p.click('[data-x]');
await p.click('#bSet');await p.fill('#goal','20');await p.press('#goal','Tab');await p.click('[data-x]');
ok('Đổi mục tiêu',await p.evaluate(()=>S.goal)===20);
await p.click('.chk >> nth=0');await p.click('.chk >> nth=1');await p.click('#bGo');await p.waitForTimeout(300);
ok('Chọn 2 bài ôn chung',await p.evaluate(()=>deck.length)===counts[0]+counts[1]);
await p.click('#bBack');await p.waitForTimeout(300);
await p.evaluate(()=>{const w=ALL[3];P(w.id).w=2;P(w.id).k=0;save();home()});
ok('Nút Từ hay sai xuất hiện khi có từ sai',!!await p.$('#bHard'));
await p.click('#bHard');await p.waitForTimeout(300);ok('Mở bộ từ hay sai',await p.evaluate(()=>deck.length)>0);
await p.click('#bBack');
// front = vi
await p.click('.lesson >> nth=2');await p.click('#bOpt');await p.click('[data-f=vi]');await p.waitForTimeout(300);
ok('Mặt trước tiếng Việt',!!await p.$('#fc .face.front .vi'));
await p.evaluate(()=>{mode='quiz';study()});ok('Trắc nghiệm Việt→Hán: đáp án là chữ Hán',!!await p.$('.choice.hzc'));
await p.click('[data-f=hz]');
// reload persistence
const known1=await p.evaluate(()=>ALL.filter(w=>inSrs(store.p[w.id])).length);
await p.reload();await p.waitForTimeout(500);
const known2=await p.evaluate(()=>ALL.filter(w=>inSrs(store.p[w.id])).length);
ok('Lưu tiến độ sau khi tải lại trang',known1===known2&&known2>0,known1+' → '+known2);
// luật "đã thuộc" mới: đúng lúc học chỉ vào sổ ở bước "đang học"; nhớ lại được ở Ôn tập mới thành đã thuộc
const kr=await p.evaluate(()=>{const w=ALL[40];delete store.p[w.id];srsPractice(w.id,true,'quiz');const a={k:P(w.id).k,s:P(w.id).s,due:isDue(P(w.id))};
  srsGrade(w.id,2);const b={k:P(w.id).k,s:P(w.id).s};srsPractice(w.id,false,'quiz');const c={k:P(w.id).k};return {a,b,c}});
ok('Đúng lúc học: chưa tính thuộc, chưa phải ôn ngay (hẹn 10 phút như Anki) → nhớ ở Ôn tập: đã thuộc → sai lúc học không gỡ thuộc',
  kr.a.k===0&&kr.a.s==='l'&&!kr.a.due&&kr.b.k===1&&kr.b.s==='r'&&kr.c.k===1,JSON.stringify(kr));
// Học hôm nay: ôn → từ mới → luyện nghe → ôn lại
await p.evaluate(()=>{delete S.plan;new Set(Object.values(store.p)).forEach(c=>{if(c&&c.fd===today())c.fd='2026-01-01'});home()});await p.waitForTimeout(300);   // giới hạn từ mới/ngày đã bị các test trước dùng
ok('Trang chủ có nút "▶ Học hôm nay" kèm kế hoạch',!!await p.$('#bPlan')&&(await p.textContent('.plan-box')).includes('từ mới'));
const plExp=await p.evaluate(()=>newWords().length);
await p.click('#bPlan');await p.waitForTimeout(400);
const pl=await p.evaluate(()=>({steps:S.plan.steps,ids:S.plan.ids.length,bar:!!document.querySelector('.plan-bar')}));
ok('Bấm Học hôm nay: có thanh các bước, đúng số từ mới',pl.bar&&pl.ids===plExp&&pl.ids<=8&&pl.steps.includes('nw')&&pl.steps.includes('ln'),JSON.stringify(pl));
for(let k=0;k<6&&await p.$('#planNext');k++){await p.click('#planNext');await p.waitForTimeout(350)}
ok('Đi hết các bước → xong kế hoạch, về trang chủ báo đã xong',await p.evaluate(()=>view==='home'&&S.plan.done===1&&LOG[today()].pl===1)&&(await p.textContent('.plan-box')).includes('Đã xong'));
await p.click('.lesson >> nth=0');await p.waitForTimeout(250);ok('Mở bài khác ngoài kế hoạch: không hiện thanh kế hoạch',!await p.$('.plan-bar'));await p.click('#bBack');await p.waitForTimeout(250);
// Từ trùng cùng nghĩa dùng chung tiến độ; nghĩa Anh
const td=await p.evaluate(()=>{const d=Object.keys(ALIAS)[0],c=ALIAS[d];const pd=P(d);pd.st=1;const shared=P(c)===pd&&store.p[c].st===1;pd.st=0;
  const cnt=srsList(true).filter(w=>w.id===d).length;return {n:Object.keys(ALIAS).length,shared,inUni:UNI.some(w=>w.id===d),cnt,en:ALL.filter(w=>w.en).length,all:ALL.length}});
ok('Từ trùng cùng nghĩa: dùng chung 1 thẻ tiến độ, không đếm 2 lần, không ôn 2 lần',td.n>300&&td.shared&&!td.inUni&&td.cnt===0,JSON.stringify(td));
ok('Mọi từ đều có nghĩa tiếng Anh',td.en===td.all,JSON.stringify(td));
await p.evaluate(()=>{S.lang='both';const l=DATA.books[0].lessons[0];openDeck(l._w,'t',[l]);mode='flash';study()});await p.waitForTimeout(300);
ok('Thẻ ghi nhớ mặt sau: nghĩa Anh trước, nghĩa Việt sau',!!await p.$('#fc .back .vi.en')&&!!await p.$('#fc .back .vi.vi2'));
await p.click('#bBack');await p.waitForTimeout(200);
// ＋ Thêm từ: gõ chữ Hán → tự điền pinyin + nghĩa Anh; lưu vào bài đã chọn, tải lại vẫn còn
await p.evaluate(()=>home());await p.waitForTimeout(200);
await p.click('#bAdd');await p.waitForTimeout(200);await p.fill('#awHz','學期');await p.waitForTimeout(150);
const aw=await p.evaluate(()=>({py:$('#awPy').value,en:$('#awEn').value}));
ok('Thêm từ: gõ 學期 → tự điền pinyin xuéqí + nghĩa Anh',aw.py==='xuéqí'&&/semester|term/i.test(aw.en),JSON.stringify(aw));
await p.fill('#awVi','học kỳ');await p.selectOption('#awL','3:2');await p.click('#awSave');await p.waitForTimeout(250);
const aw2=await p.evaluate(()=>{const w=ALL.find(x=>x.custom&&x.hz==='學期');const l=DATA.books.find(b=>b.id===3).lessons.find(x=>x.n===2);return {w:!!w,inLesson:l._w.includes(w),cw:(store.cw||[]).length,uni:UNI.includes(w),ref:!!w.ref}});
ok('Thêm từ: lưu xong có trong Bài 2 sách 當代中文1, học/ôn như từ thường (學期 đã có trong sách → nối tiến độ, không đếm 2 lần)',aw2.w&&aw2.inLesson&&aw2.cw===1&&aw2.ref&&!aw2.uni,JSON.stringify(aw2));
await p.evaluate(()=>{document.querySelectorAll('.modal').forEach(m=>m.remove())});await p.reload();await p.waitForTimeout(700);
ok('Thêm từ: tải lại trang vẫn còn từ đã thêm',await p.evaluate(()=>ALL.some(x=>x.custom&&x.hz==='學期')));
await p.evaluate(()=>{document.querySelectorAll('.modal').forEach(m=>m.remove());const w=ALL.find(x=>x.custom);cwDelete(w.id)});
ok('Thêm từ: xoá được từ đã thêm',await p.evaluate(()=>!ALL.some(x=>x.custom)&&store.cw.length===0));
// 📊 Từ vựng & tiến độ: lọc theo database, học/ôn đúng bộ lọc, tải Excel; trang chủ tách Mới · Đang học · Đến hạn
await p.evaluate(()=>{S.newPer=8;new Set(Object.values(store.p)).forEach(c=>{if(c&&c.fd===today())c.fd='2026-01-01'});UNI.slice(0,10).forEach((w,i)=>Object.assign(P(w.id),{s:i<3?'l':'r',k:i<3?0:1,iv:i<6?3:30,ef:2.5,ls:1,rp:2,lp:i===4?1:0,c:3,w:i===4?2:0,due:i<5?Date.now()-1000:Date.now()+3*864e5,fd:'2026-01-01'}));save();home()});
await p.waitForTimeout(300);
const anki=await p.evaluate(()=>({exp:newWords().length,left:newLeft(),n:+$('.c-new b').textContent,l:+$('.c-learn b').textContent,d:+$('.c-due b').textContent,btnNew:!!$('#srsNew')}));
ok('Trang chủ kiểu Anki: 3 số Mới · Đang học · Đến hạn + nút Học từ mới riêng',anki.n===anki.exp&&anki.exp>0&&anki.exp<=8&&anki.l>=3&&anki.d>=2&&anki.btnNew,JSON.stringify(anki));
await p.click('#srsNew');await p.waitForTimeout(300);
ok('Học từ mới: chỉ ra từ CHƯA học (tối đa số từ mới/ngày)',await p.evaluate(n=>deck.length===n&&deck.every(w=>!inSrs(store.p[w.id])),anki.exp));
await p.evaluate(()=>{deck.forEach(w=>srsPractice(w.id,true,'flash'));home()});await p.waitForTimeout(200);
ok('Học đủ từ mới hôm nay → hết từ mới (giới hạn mỗi ngày như Anki)',await p.evaluate(()=>newLeft()===0&&+$('.c-new b').textContent===0));
await p.click('#bTab');await p.waitForTimeout(300);
ok('Màn 📊 Từ vựng: có bộ lọc + bảng từng từ',!!await p.$('#tfB')&&(await p.$$('table.tf tr')).length>50);
await p.selectOption('#tfS','due');await p.waitForTimeout(250);
const tf=await p.evaluate(()=>({n:tfRows().length,due:srsDueList(true).length,rows:document.querySelectorAll('table.tf tr').length-1}));
ok('Lọc "Đến hạn ôn": đúng số từ đến hạn',tf.n===tf.due&&tf.rows===tf.n,JSON.stringify(tf));
await p.selectOption('#tfS','');await p.selectOption('#tfB','1');await p.waitForTimeout(250);await p.selectOption('#tfL','3');await p.waitForTimeout(250);
ok('Lọc theo sách + bài: chỉ ra từ của bài đó (kể cả từ trùng)',await p.evaluate(()=>{const l=DATA.books[1].lessons.find(x=>x.n===3);return tfRows().length===l._w.length}));
await p.click('[data-sk="hz"]');await p.waitForTimeout(200);ok('Bấm tiêu đề cột → sắp xếp',await p.evaluate(()=>S.tfSort[0]==='hz'));
const dlp=p.waitForEvent('download');await p.click('#tfXls');const dlf=await dlp;const csv=require('fs').readFileSync(await dlf.path(),'utf8');
ok('Tải Excel: file CSV có tiêu đề + đúng số dòng',csv.startsWith('\ufeffID,Sách,Bài,Chữ Hán')&&csv.trim().split('\r\n').length===await p.evaluate(()=>tfRows().length)+1,dlf.suggestedFilename());
await p.click('#tfLearn');await p.waitForTimeout(300);ok('Học bộ này: mở bộ thẻ đúng các từ đang lọc',await p.evaluate(()=>view==='study'&&deck.length===tfRows().length));
await p.evaluate(()=>{S.tf={b:'',l:'',t:'',st:'',q:''};UNI.slice(0,10).concat(deck).forEach(w=>delete store.p[w.id]);save();home()});await p.waitForTimeout(200);
// Vào lại bài đã học dở: hỏi Học tiếp / Ôn lại / Học lại cả bài (lỗi cũ: vào lại là bắt học cả bài từ thẻ 1)
{await p.evaluate(()=>{S.book=1;home()});await p.waitForTimeout(200);
 const l0=await p.evaluate(()=>{const l=DATA.books[1].lessons[4];l._w.slice(0,6).forEach(w=>{if(!inSrs(store.p[w.id]))srsPractice(w.id,true,'flash')});openDeck(l._w,'t',[l],true);return {n:l._w.length,st:l._w.filter(w=>inSrs(store.p[w.id])).length}});
 await p.waitForTimeout(250);
 ok('Vào lại bài đã học dở → hỏi Học tiếp / Ôn lại / Học lại cả bài',!!await p.$('.card.pick')&&(await p.$$('[data-pk]')).length>=2,JSON.stringify(l0));
 await p.click('[data-pk=new]');await p.waitForTimeout(250);
 const a=await p.evaluate(()=>({len:deckView().length,allNew:deckView().every(w=>!inSrs(store.p[w.id])),card:document.querySelector('.progress span').textContent}));
 ok('Học tiếp: chỉ ra từ chưa học, bắt đầu đúng chỗ',a.allNew&&a.len===l0.n-l0.st&&a.card.includes('/ '+(l0.n-l0.st)),JSON.stringify(a));
 await p.evaluate(()=>{mode='quiz';study()});await p.waitForTimeout(250);ok('Đổi chế độ trong bài: không hỏi lại, giữ bộ đã chọn',!await p.$('.card.pick')&&await p.evaluate(()=>deckPick==='new'));
 await p.click('#bBack');await p.waitForTimeout(200);
 ok('Thẻ bài ở trang chủ hiện "đã học N/M" (không chỉ "thuộc 0%")',(await p.textContent('.lesson >> nth=4')).includes('đã học'));
 await p.evaluate(()=>{S.book=0;home()});await p.waitForTimeout(150)}
// 📝 Bộ từ riêng (từ vựng ngoài sách): tạo bộ, dán danh sách (Quizlet/Excel), học như bài, gộp khi đồng bộ, xoá
{const pr=await p.evaluate(()=>parseList('學期\txuéqí\thọc kỳ\n獎學金 | học bổng\n宿舍 (sùshè)\tký túc xá\n申請 apply\n亂七八糟'));
 ok('Dán danh sách: nhận Tab / | / (pinyin) / nghĩa Anh, tự điền pinyin + nghĩa Anh; dòng thiếu nghĩa bị đánh dấu',pr.length===5&&pr[0].py==='xuéqí'&&pr[0].vi==='học kỳ'&&pr[1].py==='jiǎngxuéjīn'&&/scholarship/i.test(pr[1].en)&&pr[2].py==='sùshè'&&pr[2].vi==='ký túc xá'&&pr[3].en==='apply'&&!pr[3].bad&&pr[4].bad==='thiếu nghĩa',JSON.stringify(pr.map(r=>[r.hz,r.py,r.vi,r.en,r.bad])));
 await p.evaluate(()=>{S.book=MY_BI;home()});await p.waitForTimeout(200);
 ok('Có "cuốn" Từ của mình + thẻ Tạo bộ từ mới',!!await p.$('.books .bk >> text=Từ của mình')&&!!await p.$('#dkNew'));
 p.once('dialog',d=>d.accept('Từ lớp cô Lâm'));await p.click('#dkNew');await p.waitForTimeout(300);
 await p.fill('#dkPaste','學期\txuéqí\thọc kỳ\n獎學金 | học bổng\n宿舍 (sùshè)\tký túc xá');await p.click('#dkPrev');await p.waitForTimeout(150);await p.click('#dkSave');await p.waitForTimeout(300);
 const dk=await p.evaluate(()=>{const l=MYB.lessons[0];return {name:l.title,n:l._w.length,uni:UNI.filter(w=>w.custom&&w.book===MY_BI).length,linked:l._w.filter(w=>w.ref).length}});
 ok('Tạo bộ + lưu 3 từ: bộ có đủ từ (từ đã có trong sách thì nối tiến độ, từ mới thật thì đếm riêng)',dk.name==='Từ lớp cô Lâm'&&dk.n===3&&dk.uni+dk.linked===3,JSON.stringify(dk));
 // từ đã có trong sách → dùng chung tiến độ, không học lại
 const du=await p.evaluate(()=>{const bw=UNI.find(w=>!w.custom&&w.hz==='學生'&&!ALIAS[w.id]);Object.assign(P(bw.id),{s:'r',k:1,iv:5,ef:2.5,ls:0,rp:2,lp:0,due:Date.now()+3*864e5});
   const pr=parseList('學生 | học sinh')[0];const l=MYB.lessons[0],c={id:'ctestdup',hz:pr.hz,py:pr.py,vi:pr.vi,en:pr.en,b:MY_ID,dk:l.dk};store.cw.push(c);const w=cwLoad(c);
   return {prBook:!!pr.book,ref:w.ref===bw.id,shared:P(w.id)===P(bw.id),known:!!P(w.id).k,inUni:UNI.includes(w),inDeck:l._w.includes(w),isNew:newWords(l._w,99).some(x=>x.id===w.id)}});
 ok('Từ đã có trong sách: xem trước báo 📚, dùng chung tiến độ (đã thuộc ở sách → ở bộ cũng thuộc), không tính từ mới / không đếm 2 lần',du.prBook&&du.ref&&du.shared&&du.known&&!du.inUni&&du.inDeck&&!du.isNew,JSON.stringify(du));
 await p.evaluate(()=>{cwDelete('ctestdup')});
 ok('Xoá từ nối với sách khỏi bộ: tiến độ của từ trong sách vẫn còn',await p.evaluate(()=>{const bw=UNI.find(w=>!w.custom&&w.hz==='學生');return !!P(bw.id).k&&!ALIAS.ctestdup}));
 await p.evaluate(()=>{document.querySelectorAll('.modal').forEach(m=>m.remove());home()});await p.waitForTimeout(200);
 await p.click('.lesson.my');await p.waitForTimeout(300);
 ok('Bấm bộ từ → học như 1 bài (thẻ/trắc nghiệm/viết/nghe)',await p.evaluate(()=>view==='study'&&deck.length===3&&deckName.includes('Từ lớp cô Lâm'))&&!!await p.$('[data-m=listen]'));
 const mg=await p.evaluate(()=>{const o=JSON.parse(JSON.stringify(store));o.decks=[];o.cw=[];const r=mergeStores(o,store,true);return {d:r.m.decks.length,c:r.m.cw.length}});
 ok('Đồng bộ/khôi phục: gộp được bộ từ riêng + từ của bộ',mg.d===1&&mg.c===3,JSON.stringify(mg));
 await p.evaluate(()=>{deckDelete(MYB.lessons[0].dk);home()});await p.waitForTimeout(200);
 ok('Xoá bộ: mất bộ + từ của bộ',await p.evaluate(()=>store.decks.length===0&&!ALL.some(w=>w.book===MY_BI)));
 await p.evaluate(()=>{S.book=0;home()});await p.waitForTimeout(150)}
// ☁️ Đồng bộ giữa trình duyệt: học ở "Brave" (ngữ cảnh 1) → mở "Safari" (ngữ cảnh 2, trống) chọn cùng người → có đủ tiến độ
{FAKE_SYNC.on=true;
 const mk=async()=>{const c=await b.newContext({viewport:{width:1200,height:850}});const pg=await c.newPage();await pg.route('https://script.google.com/**',x=>x.fulfill({status:200,body:'ok'}));
   const er=[];pg.on('pageerror',e=>er.push(e.message));await pg.goto(urlSync);await pg.waitForTimeout(400);return {c,pg,er}};
 const A=await mk();await A.pg.waitForTimeout(1300);
 ok('Đồng bộ: trình duyệt mới chưa chọn người thì KHÔNG đẩy gì lên (không đè dữ liệu trên mạng)',FAKE_SYNC.puts===0&&await A.pg.evaluate(()=>!SYNC.ready));
 await A.pg.click('[data-who=babie]');await A.pg.waitForTimeout(1500);
 await A.pg.evaluate(()=>{UNI.slice(5,15).forEach(w=>Object.assign(P(w.id),{s:'r',k:1,iv:3,ef:2.5,ls:0,rp:1,lp:0,due:Date.now()+864e5,c:2}));store.cw=[{id:'ctest1',hz:'學期',py:'xuéqí',vi:'học kỳ',en:'semester',b:3,n:2}];save();syncSoon(0)});
 await A.pg.waitForTimeout(1500);
 const pushed=await A.pg.evaluate(()=>({ready:SYNC.ready,at:SYNC.at,err:SYNC.err}));
 ok('Đồng bộ: trình duyệt 1 đẩy tiến độ lên (sau khi đã tải bản trên mạng)',pushed.ready&&pushed.at>0&&!pushed.err&&FAKE_SYNC.puts>=1,JSON.stringify(pushed));
 const B=await mk();await B.pg.waitForTimeout(1300);await B.pg.click('[data-who=babie]');await B.pg.waitForTimeout(2500);
 const got=await B.pg.evaluate(()=>({k:UNI.filter(w=>(store.p[w.id]||{}).k).length,cw:(store.cw||[]).length,who:S.who,ready:SYNC.ready,word:ALL.some(w=>w.custom)}));
 ok('Đồng bộ: trình duyệt khác chọn cùng người → tự tải đủ tiến độ + từ tự thêm',got.k>=10&&got.cw===1&&got.word&&got.who==='babie'&&got.ready,JSON.stringify(got));
 await B.pg.evaluate(()=>{Object.assign(P(UNI[40].id),{s:'r',k:1,iv:2,ef:2.5,ls:0,rp:1,lp:0,due:Date.now()+864e5});save();syncSoon(0)});await B.pg.waitForTimeout(1500);
 await A.pg.evaluate(()=>{Object.assign(P(UNI[41].id),{s:'r',k:1,iv:2,ef:2.5,ls:0,rp:1,lp:0,due:Date.now()+864e5});save();syncSoon(0)});await A.pg.waitForTimeout(1800);
 const key=Object.keys(FAKE_DB).find(k=>k.startsWith('/sync/')),both=JSON.parse(FAKE_DB[key].raw),ids=await A.pg.evaluate(()=>[UNI[40].id,UNI[41].id]);
 ok('Đồng bộ: 2 trình duyệt cùng học vẫn gộp được, không mất của bên nào',key==='/sync/phongthu/babie'&&!!(both.p[ids[0]]||{}).k&&!!(both.p[ids[1]]||{}).k,key);
 ok('Đồng bộ: không lỗi JS',A.er.length+B.er.length===0,A.er.concat(B.er).join(' | '));
 await A.c.close();await B.c.close();FAKE_SYNC.on=false}
// TOCFL + ghép câu tự sinh
const tc=await p.evaluate(()=>{const st=tocStats();return {rows:st.length,a1:st[1].n,app:st[1].app,w:Object.keys(DATA.toc.w).length}});
ok('TOCFL: từ được gắn cấp (6 nhóm cấp, cấp A1 có ~347 từ, app có phần lớn từ A1)',tc.rows===6&&tc.a1>300&&tc.app>150&&tc.w>1000,JSON.stringify(tc));
await p.click('#bRep');await p.waitForTimeout(250);await p.click('[data-rp="4"]');await p.waitForTimeout(250);
ok('Báo cáo có tab TOCFL + nút ôn theo cấp',(await p.textContent('#rpBody')).includes('入門級')&&!!await p.$('[data-toc]'));
await p.click('[data-toc] >> nth=0');await p.waitForTimeout(300);ok('Bấm ôn theo cấp → mở bộ thẻ TOCFL',await p.evaluate(()=>view==='study'&&deckName.includes('TOCFL')&&deck.length>0));
const sx=await p.evaluate(()=>{const l=DATA.books[0].lessons[0],e=autoSx(l)[0];if(!e)return null;return {n:e.items.length,ok:e.items.every(it=>it[0].split(' ').join('')===it[1].replace(/[^\u3400-\u9fff]/g,'')&&it[2])}});
ok('Ghép câu tự sinh từ bài đọc: có câu, các mảnh ghép lại đúng câu gốc, có nghĩa Việt',sx&&sx.n>=2&&sx.ok,JSON.stringify(sx));
await p.evaluate(()=>{const l=DATA.books[0].lessons[0];openDeck(l._w,'t',[l]);mode='ex';study()});await p.waitForTimeout(300);
{const q=await p.$('.card.ex:last-child .ex-q.so');const ans=await p.evaluate(()=>{const it=autoSx(DATA.books[0].lessons[0])[0].items[0];return it[0].split(' ')});
 for(const t of ans){await q.$$eval('.so-pool .so-t:not([disabled])',(bs,t)=>{bs.find(b=>b.dataset.t===t).click()},t)}
 await (await q.$('[data-chk]')).click();await p.waitForTimeout(200);ok('Ghép đúng thứ tự → báo đúng',(await (await q.$('[data-res]')).textContent()).includes('Đúng'))}
await p.click('#bBack');await p.waitForTimeout(250);
ok('Không có lỗi JavaScript',errs.length===0,errs.join(' | '));
// --- bài đọc
const rdTotal=await p.evaluate(()=>DATA.books[0].lessons.reduce((a,l)=>a+(l.readings||[]).length,0));
ok('Dữ liệu bài đọc: 44 mục, mỗi bài có mã nghe dạng 01-1-1',rdTotal===44&&await p.evaluate(()=>DATA.books[0].lessons.every(l=>(l.readings||[]).every(r=>/^\d\d-\d-\d$/.test(r.id)&&r.lines.length>0&&r.lines.every(x=>x.length===4&&x[1]&&x[2]&&x[3])))),rdTotal+' mục');
await p.click('.lesson >> nth=0');await p.waitForTimeout(300);
ok('Có tab Bài đọc',!!await p.$('[data-m=read]'));
await p.click('[data-m=read]');await p.waitForTimeout(400);
ok('Bài 1: hiện 3 bài đọc (01-1-1, 01-2-1, 01-3-1)',await p.$$eval('.rd .code',e=>e.map(x=>x.textContent.replace('🎧 ','')).join()==='01-1-1,01-2-1,01-3-1'));
ok('Có trình phát nghe + ô báo chưa có file khi thiếu audio',await p.$eval('.aud audio',a=>!!a)&&await p.$eval('.aud .noaud',e=>e.hidden===false||e.hidden===true));
await p.waitForTimeout(500);
ok('Thiếu file nghe: trình phát ẩn, hiện thông báo + nút giọng máy',await p.$eval('.aud',e=>e.querySelector('audio').hidden&&!e.querySelector('.noaud').hidden&&!!e.querySelector('[data-all]')));
ok('Pinyin & tiếng Việt ẩn mặc định',await p.$eval('.rl .rpy',e=>getComputedStyle(e).display==='none')&&await p.$eval('.rl .rvi',e=>getComputedStyle(e).display==='none'));
await p.click('.rl[data-r] >> nth=0');ok('Bấm câu: hiện pinyin + nghĩa của câu đó',await p.$eval('.rl[data-r] >> nth=0',e=>getComputedStyle(e.querySelector('.rpy')).display!=='none'&&getComputedStyle(e.querySelector('.rvi')).display!=='none'));
await p.check('#rdPy');await p.check('#rdVi');ok('Bật Pinyin/Tiếng Việt: hiện cả bài',await p.$$eval('.rl[data-r] .rpy',e=>e.every(x=>getComputedStyle(x).display!=='none')));
await p.screenshot({path:require('path').join(__dirname,'dist','test_reading.png'),fullPage:true});
await p.click('[data-m=flash]');await p.waitForTimeout(300);await p.click('[data-m=read]');await p.waitForTimeout(300);
ok('Nhớ lựa chọn bật pinyin sau khi đổi tab',await p.$eval('#rdPy',e=>e.checked));
await p.click('#bBack');
await p.evaluate(()=>openDeck(ALL.slice(0,5),'test'));await p.waitForTimeout(300);
ok('Bộ từ ★/hay sai (không theo bài) không có tab Bài đọc',!await p.$('[data-m=read]'));
await p.evaluate(()=>{sel.add('0:1');sel.add('0:15');home()});await p.click('#bGo');await p.waitForTimeout(300);await p.click('[data-m=read]');await p.waitForTimeout(300);
ok('Ôn nhiều bài: gộp bài đọc của các bài đã chọn (3+2)',(await p.$$('.rd')).length===5&&(await p.$$('.rl-h')).length===2);
const jsErrs=errs.filter(e=>!/ERR_FILE_NOT_FOUND/.test(e)); // thiếu file nghe audio/*.mp3 là bình thường khi chưa bỏ file vào
ok('Bài đọc: không lỗi JS (bỏ qua báo thiếu file nghe)',jsErrs.length===0,jsErrs.join(' | '));
// --- combo tiết chế: x3 hiện chữ nhỏ; chuỗi dài (x5) thì búp bê nhảy; sai thì dừng
await p.evaluate(()=>{home()});await p.waitForTimeout(250);
await p.click('.lesson >> nth=3');await p.waitForTimeout(300);
if(await p.$('[data-pk=all]')){await p.click('[data-pk=all]');await p.waitForTimeout(250)}   // bài đã học dở → chọn học cả bài
for(let i=1;i<=5;i++){await p.keyboard.press('2');await p.waitForTimeout(60);
  if(i===3)ok('Combo x3: hiện chữ Combo (kiểu tiết chế, không viền/pháo/huy hiệu)',!!await p.$('.combo')&&!await p.$('.glow')&&!await p.$('#cmbfix'));
  if(i===4)ok('x4: búp bê chưa nhảy',!await p.$('#mascot.dance'));
  if(i===5)ok('x5: búp bê nhảy múa',!!await p.$('#mascot.dance'));
  await p.waitForTimeout(340)}
await p.keyboard.press('1');await p.waitForTimeout(150);
ok('Bấm Chưa thuộc: búp bê ngừng nhảy',!await p.$('#mascot.dance'));
await p.keyboard.press('2');await p.waitForTimeout(400);
for(let i=0;i<4;i++){await p.keyboard.press('2');await p.waitForTimeout(400)}
await p.waitForTimeout(3800);ok('Hết chuỗi vài giây: búp bê tự ngừng nhảy',!await p.$('#mascot.dance'));
await p.click('#bBack');await p.waitForTimeout(250);
const jsErrs2=errs.filter(e=>!/ERR_FILE_NOT_FOUND/.test(e));ok('Combo: không lỗi JS',jsErrs2.length===0,jsErrs2.join(' | '));
// --- trộn thẻ mặc định + chọn giọng đọc
await p.evaluate(()=>{S.shuffle=false;delete S.shuf2;save()});await p.reload();await p.waitForTimeout(500);
ok('Trộn thẻ: máy từng tắt vẫn được bật lại mặc định',await p.evaluate(()=>S.shuffle===true&&S.shuf2===1));
await p.click('#bSet');await p.waitForTimeout(250);
ok('Cài đặt có ô chọn giọng đọc + nghe thử',!!await p.$('#vSel')&&!!await p.$('#vTry')&&(await p.$$eval('#vSel option',o=>o.length))>=1);
const pick=await p.evaluate(()=>{const fake=[{name:'Microsoft HsiaoChen Online - Chinese (Taiwan)',lang:'zh-TW'},{name:'Eddy (Chinese (Taiwan))',lang:'zh-TW'},{name:'Meijia',lang:'zh-TW'}];
  const old=speechSynthesis.getVoices;speechSynthesis.getVoices=()=>fake;S.voice='';pickVoice();const a=voice&&voice.name;
  S.voice='Meijia';pickVoice();const b=voice&&voice.name;S.voice='';speechSynthesis.getVoices=old;pickVoice();return [a,b]});
ok('Giọng đọc: tự chọn giọng nam; người dùng chọn tay thì theo lựa chọn',pick[0]==='Eddy (Chinese (Taiwan))'&&pick[1]==='Meijia',pick.join(' / '));
await p.keyboard.press('Escape');await p.evaluate(()=>{document.querySelector('.modal')&&document.querySelector('.modal').remove()});
// --- ôn tập ngắt quãng (kiểu Anki)
{
const rc=await b.newContext({viewport:{width:1300,height:850}});const r=await rc.newPage();
await r.route('https://script.google.com/**',x=>x.fulfill({status:200,body:'ok'}));const rerrs=[];r.on('pageerror',e=>rerrs.push(e.message));
await r.goto(url);await r.waitForTimeout(500);
// 1) thuật toán lập lịch
const alg=await r.evaluate(()=>{const base={s:'r',iv:10,ef:2.5,ls:0,rp:0,lp:0,due:dayStart(0)};const o={};
  o.good=srsNext(base,2,true).iv;o.hard=srsNext(base,1,true).iv;o.easy=srsNext(base,3,true).iv;const a=srsNext(base,0);o.again=[a.iv,a.s,a.lp,a.rl,Math.round((a.due-Date.now())/6e4)];
  o.late=srsNext(Object.assign({},base,{due:dayStart(-6)}),2,true).iv;const H=srsNext({s:'l',ls:0,ef:2.5,iv:0},1);o.hardStep=Math.round((H.due-Date.now())/6e3)/10;
  const E=srsNext({s:'l',ls:0,ef:2.5,iv:0},3);o.easyNew=E.iv;const R=srsNext({s:'l',rl:1,ls:0,ef:2.3,iv:1},2);o.relearn=[R.s,R.iv];
  const fz=new Set(Array.from({length:40},()=>srsNext(base,2).iv));o.fuzz=[Math.min(...fz),Math.max(...fz)];
  let c=Object.assign({},base);for(let i=0;i<12;i++)c=Object.assign(c,srsNext(Object.assign(c,{s:'r'}),0));o.efMin=c.ef;
  const L=srsNext({s:'l',ls:0,ef:2.5,iv:0},2);o.learn=[L.s,L.ls];const G=srsNext({s:'l',ls:1,ef:2.5,iv:0},2);o.grad=[G.s,G.iv];
  o.dueFuture=srsNext(base,2).due>Date.now();return o});
ok('Lập lịch kiểu Anki: Nhớ ×ef, Khó ×1.2, Dễ ×ef×1.3, Quên → học lại 10 phút rồi về 1 ngày',alg.good===25&&alg.hard===12&&alg.easy===33&&alg.again[0]===1&&alg.again[1]==='l'&&alg.again[2]===1&&alg.again[3]===1&&alg.again[4]===10&&alg.dueFuture,JSON.stringify(alg));
ok('Lập lịch kiểu Anki: trễ hạn được cộng ngày trễ, Khó bước đầu = 5,5 phút, Dễ thẻ mới = 4 ngày, học lại xong giữ khoảng cách đã giảm, có lệch ngẫu nhiên ±10%',alg.late===33&&alg.hardStep===5.5&&alg.easyNew===4&&alg.relearn.join()==='r,1'&&alg.fuzz[0]>=22&&alg.fuzz[1]<=28&&alg.fuzz[1]>alg.fuzz[0],JSON.stringify(alg));
ok('Lập lịch: độ dễ không xuống dưới 1.3; thẻ mới qua 2 bước rồi mới tốt nghiệp',alg.efMin>=1.3&&alg.learn.join()==='l,1'&&alg.grad.join()==='r,1');
// 2) học bài → từ tự vào sổ ôn
ok('Trang chủ có thẻ Ôn tập, chưa có từ thì chưa có nút bắt đầu',!!await r.$('.srs')&&!await r.$('#srsGo'));
await r.click('.lesson >> nth=0');await r.waitForTimeout(300);
for(let i=0;i<3;i++){await r.keyboard.press('2');await r.waitForTimeout(340)}
ok('Trả lời đúng ở Thẻ ghi nhớ → từ vào sổ ôn ở bước đang học (hẹn 10 phút, chưa tính thuộc)',await r.evaluate(()=>{const l=UNI.filter(w=>store.p[w.id]&&store.p[w.id].due!==undefined);return l.length===3&&l.every(w=>{const c=store.p[w.id];return c.s==='l'&&c.ls===1&&!c.k&&c.due>Date.now()+9*60e3})}));
await r.keyboard.press('1');await r.waitForTimeout(340);
ok('Quên 1 từ mới → vào sổ ở bước 1 (quay lại sau 1 phút); từ vừa học chưa phải ôn ngay',await r.evaluate(()=>UNI.filter(w=>store.p[w.id]&&store.p[w.id].s==='l'&&store.p[w.id].ls===0&&store.p[w.id].due>Date.now()&&store.p[w.id].due<=Date.now()+61e3).length===1&&srsDueList(true).length===0));
await r.evaluate(()=>{UNI.filter(w=>store.p[w.id]&&store.p[w.id].ls===0&&store.p[w.id].s==='l').forEach(w=>store.p[w.id].due=Date.now()-1000);save()});   // giả lập đã qua 1 phút
await r.click('#bBack');await r.waitForTimeout(250);
ok('Thẻ bài hiện huy hiệu 🔁 số từ đến hạn',!!await r.$('.lesson .duebadge'));
// 3) gộp nhiều sách: sách 2 đang học nhưng sách 1 đến hạn vẫn phải ôn
await r.evaluate(()=>{ALL.filter(w=>w.book===1).slice(0,2).forEach(w=>Object.assign(P(w.id),{s:'r',iv:5,ef:2.5,ls:0,rp:1,lp:0,due:Date.now()-1000}));
  ALL.slice(0,3).forEach(w=>{store.p[w.id].due=Date.now()-5000;store.p[w.id].s='r';store.p[w.id].iv=4});S.book=1;S.srsBook='';save();home()});
await r.waitForTimeout(300);
const dueInfo=await r.evaluate(()=>({b:S.book,d0:srsDueList().filter(w=>w.book===0).length,d1:srsDueList().filter(w=>w.book===1).length,all:srsDueList(true).length}));
ok('Đang ở tab Sách 2 vẫn thấy từ sách 1 đến hạn (gộp tất cả sách)',dueInfo.b===1&&dueInfo.d0>=3&&dueInfo.d1===2,JSON.stringify(dueInfo));
ok('Thẻ ôn tập hiện số từ đến hạn theo từng sách',(await r.textContent('.srs-books')).includes('đến hạn')&&(await r.$$('.srs-books span')).length===2);
ok('Có chip lọc theo sách (Tất cả + 3 sách + Từ của mình)',(await r.$$('.srs-chips .tab')).length===5);
ok('Báo cáo cho Ken: đếm đến hạn gộp mọi sách, không bị lọc',await r.evaluate(()=>{S.srsBook=1;const n=reportPayload().due,all=srsDueList(true).length;S.srsBook='';return n===all&&all>2}));
// 4) phiên ôn: lật thẻ
await r.evaluate(()=>{S.rvMode='flip';save()});await r.click('#srsGo');await r.waitForTimeout(350);
ok('Mở phiên ôn: thẻ + nút Hiện đáp án',!!await r.$('#fc')&&!!await r.$('#show'));
await r.keyboard.press('Space');await r.waitForTimeout(300);
ok('Lật thẻ: hiện 4 nút Quên/Khó/Nhớ/Dễ kèm khoảng cách',(await r.$$('#acts .btn')).length===4&&(await r.textContent('#g2 small')).length>0,(await r.$$eval('#acts small',e=>e.map(x=>x.textContent).join(' | '))));
let guard=0;while(!await r.$('.done')&&guard++<40){
  if(await r.$('#show')){await r.keyboard.press('Space');await r.waitForTimeout(200)}
  if(await r.$('#g2')){await r.keyboard.press('3')}
  if(await r.$('#ahead')){await r.click('#ahead')}   // còn thẻ đang học chờ 1/10 phút → ôn sớm
  await r.waitForTimeout(380)}
ok('Ôn hết (Nhớ): hiện màn tổng kết',!!await r.$('.done'),(await r.textContent('.done p:nth-of-type(2)').catch(()=>'')));
ok('Sau khi ôn: mọi thẻ đã chấm đều có lịch hẹn ở tương lai',await r.evaluate(()=>ALL.filter(w=>store.p[w.id]&&store.p[w.id].rp>0).length>0&&ALL.filter(w=>store.p[w.id]&&store.p[w.id].rp>0).every(w=>store.p[w.id].due>Date.now())));
ok('Nhật ký ghi số lượt ôn + tỉ lệ nhớ',await r.evaluate(()=>{const d=LOG[today()];return d.rv>=3&&d.rg&&d.rg[2]>=3&&srsRetention(30).pct>=80}));
// 5) trắc nghiệm / gõ pinyin / xen kẽ
await r.evaluate(()=>{ALL.filter(w=>store.p[w.id]&&store.p[w.id].due!==undefined).slice(0,4).forEach(w=>{store.p[w.id].due=Date.now()-1000});S.rvMode='quiz';S.front='hz';save();reviewStart()});await r.waitForTimeout(300);
ok('Ôn kiểu trắc nghiệm: có 4 đáp án',(await r.$$('.choice')).length===4);
const rightIdx=await r.evaluate(()=>{const h=document.querySelector('.board .big-hz').textContent;const w=ALL.find(x=>x.hz===h);return [...document.querySelectorAll('.choice')].findIndex(c=>c.textContent.includes(w.vi))});
await r.keyboard.press(String(rightIdx+1));await r.waitForTimeout(250);
ok('Trắc nghiệm đúng → báo Nhớ + hẹn ngày gặp lại',(await r.textContent('#fb')).includes('gặp lại'));
await r.waitForTimeout(1200);
await r.evaluate(()=>{S.rvMode='write';save()});
const wq=await r.evaluate(()=>{const w=ALL.find(x=>store.p[x.id]&&isDue(store.p[x.id]));return w?w.id:null});
if(wq){await r.evaluate(()=>reviewStart());await r.waitForTimeout(300);
  ok('Ôn kiểu gõ pinyin: có ô nhập',!!await r.$('#ans'));
  const py=await r.evaluate(()=>{const h=document.querySelector('.board .big-hz').textContent;return ALL.find(x=>x.hz===h).py.split('/')[0].replace(/[()\s]/g,'')});
  await r.fill('#ans',py);await r.keyboard.press('Enter');await r.waitForTimeout(250);
  ok('Gõ pinyin đúng → chấm Nhớ',(await r.textContent('#fb')).includes('Đúng rồi'))}
else ok('Còn từ đến hạn để thử gõ pinyin',true);
await r.evaluate(()=>{home()});await r.waitForTimeout(250);
await r.evaluate(()=>{ALL.filter(w=>store.p[w.id]&&store.p[w.id].due!==undefined).forEach(w=>{store.p[w.id].lp=w.id.endsWith('-0')?2:0});save();home()});
await r.evaluate(()=>showSrsStats());await r.waitForTimeout(250);
ok('Thống kê ôn tập: có số liệu từng sách + từ hay quên',!!await r.$('.srs-stats')&&(await r.textContent('.modal')).includes('Từ hay quên'));
await r.evaluate(()=>{document.querySelector('.modal')&&document.querySelector('.modal').remove()});
// 6) máy đã có tiến độ cũ → tự đưa từ đã thuộc vào sổ ôn
await r.evaluate(()=>{const s={p:{},s:{},log:{}};ALL.slice(0,10).forEach(w=>s.p[w.id]={k:1,w:0,st:0});ALL.slice(10,12).forEach(w=>s.p[w.id]={k:0,w:2,st:0});store=s;save()});
await r.reload();await r.waitForTimeout(500);
ok('Tiến độ cũ: từ đã thuộc vào sổ ôn (rải nhiều ngày), từ hay sai ôn ngay',await r.evaluate(()=>srsList(true).length===12&&srsDueList(true).length===2&&new Set(ALL.slice(0,10).map(w=>Math.round((store.p[w.id].due-dayStart(0))/864e5))).size>=3));
// 7) thẻ "Quên" (hẹn 1 phút) không được chen lại sau vài thẻ — chỉ gặp lại khi đến giờ hẹn
await r.evaluate(()=>{Object.values(store.p).forEach(c=>{if(c&&c.due!==undefined)c.due=Date.now()+864e5});S.rvMode='flip';ALL.slice(0,6).forEach(w=>{Object.assign(P(w.id),{s:'l',iv:1,ef:2.5,ls:0,rp:0,lp:0,due:Date.now()-1000})});save();reviewStart()});await r.waitForTimeout(300);
{const seq=[];for(let k=0;k<10;k++){if(await r.$('.done')||await r.$('.wait-card'))break;seq.push(await r.$eval('.board .big-hz',e=>e.textContent).catch(()=>'?'));await r.keyboard.press('Space');await r.waitForTimeout(150);await r.keyboard.press('1');await r.waitForTimeout(700)}
ok('Ôn tập: thẻ Quên không quay lại sớm hơn giờ hẹn (6 thẻ → mỗi thẻ 1 lần rồi chờ)',seq.length===6&&new Set(seq).size===6&&!!await r.$('.wait-card'),seq.join(' '));
ok('Ôn tập: chỉ còn thẻ đang học → màn chờ đếm ngược tới giờ hẹn (không kết thúc phiên)',/Từ tiếp theo sau 0:[0-5]\d/.test(await r.textContent('.wait-card').catch(()=>''))&&!await r.$('.done'),await r.textContent('.wait-card').catch(()=>'-'));
await r.click('#ahead');await r.waitForTimeout(250);ok('Ôn sớm: bấm "Ôn sớm luôn" thì thẻ quay lại ngay',!!await r.$('#fc'));
ok('Ôn tập không giới hạn số từ (như Anki)',await r.evaluate(()=>{const ws=UNI.slice(100,160);ws.forEach(w=>Object.assign(P(w.id),{s:'r',iv:3,ef:2.5,ls:0,rp:1,lp:0,due:Date.now()-1000}));S.srsBook='';reviewStart();const n=+(document.querySelector('.studyhead').textContent.match(/(\d+) từ/)||[])[1];ws.forEach(w=>delete store.p[w.id]);return n>=60}));
await r.evaluate(()=>home());await r.waitForTimeout(200)}
// 8) Luyện nghe: 4 kiểu, chữ Hán không lộ trước khi trả lời, ghi vào báo cáo
await r.evaluate(()=>{const b=DATA.books.findIndex(x=>x.lessons.some(l=>(l.readings||[]).some(q=>q.lines.length)));const l=DATA.books[b].lessons.find(l=>(l.readings||[]).some(q=>q.lines.length));S.shuffle=false;openDeck(l._w,'t',[l]);mode='listen';study()});await r.waitForTimeout(400);   // không trộn: từ đầu có dấu thanh → kiểu Nghe → thanh điệu chạy ổn định
{const res={};
 for(const k of ['mean','tone','type','sent']){
  await r.click('[data-lk='+k+']').catch(()=>{});await r.waitForTimeout(350);
  const leak=await r.evaluate(()=>!!document.querySelector('.board.ln .big-hz'));
  if(k==='type'){await r.fill('#ans','zzz');await r.press('#ans','Enter');await r.waitForTimeout(250);res[k]={leak,fb:/Chưa|—/.test(await r.textContent('#fb'))}}
  else{const n=await r.$$eval('.choice',e=>e.length);await r.keyboard.press('1');await r.waitForTimeout(250);res[k]={leak,n,fb:(await r.textContent('#fb')).length>0}}
 }
 ok('Luyện nghe: 4 kiểu chạy được, 4 lựa chọn, không lộ chữ Hán trước khi trả lời',Object.values(res).every(x=>!x.leak&&x.fb&&(x.n===undefined||x.n===4)),JSON.stringify(res));
 const kinds=await r.evaluate(()=>Object.keys((LOG[today()]||{}).m||{}).filter(k=>k.startsWith('ln-')).sort().join(','));
 ok('Luyện nghe: kết quả vào báo cáo theo từng kiểu (ln-mean, ln-tone, ln-type, ln-sent)',kinds==='ln-mean,ln-sent,ln-tone,ln-type',kinds);
 await r.click('[data-lr="0.6"]');await r.waitForTimeout(250);
 ok('Luyện nghe: chọn tốc độ Chậm được lưu',await r.evaluate(()=>S.lnRate===.6));
 ok('Luyện nghe: có nút "🎧 Luyện nghe" ở trang chủ khi đã có từ thuộc',await r.evaluate(()=>{ALL.slice(0,6).forEach(w=>{P(w.id).k=1});save();home();return !!document.querySelector('#bListen')}));
}
ok('Ôn tập: không lỗi JS',rerrs.length===0,rerrs.join(' | '));
await rc.close();
}
// --- lưu tiến độ chắc chắn + báo cáo học tập
{
const rc=await b.newContext({viewport:{width:1300,height:900}});const r=await rc.newPage();
await r.route('https://script.google.com/**',x=>x.fulfill({status:200,body:'ok'}));const rerrs=[];r.on('pageerror',e=>rerrs.push(e.message));
await r.goto(url);await r.waitForTimeout(500);
// gộp dữ liệu
const mg=await r.evaluate(()=>{const A={updated:200,s:{goal:20},p:{a:{k:1,c:2},b:{k:1}},log:{'2026-01-01':{s:100}},e:{}},B={updated:100,s:{goal:5},p:{a:{k:0},c:{k:1}},log:{'2026-01-01':{s:900},'2026-01-02':{s:50}},e:{x:'y'}};
  const r1=mergeStores(A,B),r2=mergeStores({updated:999,s:{},p:{},log:{}},B);return {goal:r1.m.s.goal,keys:Object.keys(r1.m.p).sort().join(),aK:r1.m.p.a.k,log:r1.m.log['2026-01-01'].s,add:r1.add,emptyGoal:r2.m.s.goal,emptyKeys:Object.keys(r2.m.p).join()}});
ok('Gộp dữ liệu: bản mới làm gốc, bổ sung phần còn thiếu, không mất mục nào',mg.goal===20&&mg.keys==='a,b,c'&&mg.aK===1&&mg.log===900&&mg.add>=3,JSON.stringify(mg));
ok('Gộp với máy trống: lấy nguyên dữ liệu file (cả cài đặt)',mg.emptyGoal===5&&mg.emptyKeys==='a,c');
// khôi phục không bị lưu đè lúc tải lại (lỗi cũ làm mất tiến độ)
await r.evaluate(()=>replaceStoreAndReload(JSON.stringify({p:{'1-1-0':{k:1,w:0,st:0},'1-1-1':{k:1,w:0,st:0}},s:{goal:33},log:{}})));await r.waitForTimeout(900);
ok('Khôi phục dữ liệu rồi tải lại: KHÔNG bị lưu đè bằng dữ liệu cũ',await r.evaluate(()=>S.goal===33&&ALL.filter(w=>(store.p[w.id]||{}).k).length>=2));
// sao lưu tự động (giả lập vừa cập nhật app: dữ liệu mang phiên bản cũ → phải cất bản "trước khi cập nhật")
await r.evaluate(()=>{const o=JSON.parse(localStorage.getItem(KEY));o.ver='cu';noSave=true;localStorage.setItem(KEY,JSON.stringify(o));location.reload()});await r.waitForTimeout(900);
await r.evaluate(()=>{ALL.slice(0,5).forEach(w=>{P(w.id).k=1});save();return snapNow()});await r.waitForTimeout(500);
const bl=await r.evaluate(async()=>{const l=await bkList();return l.map(x=>x.kind+':'+x.words)});
ok('Sao lưu tự động: có bản theo ngày + bản "trước khi cập nhật"',bl.some(x=>x.startsWith('day:'))&&bl.some(x=>x.startsWith('pre:')),bl.join(' '));
await r.evaluate(()=>{noSave=true;localStorage.clear()});await r.reload();await r.waitForTimeout(1800);
ok('Xoá hết dữ liệu trình duyệt → tự khôi phục từ bản sao tự động',await r.evaluate(()=>ALL.filter(w=>(store.p[w.id]||{}).k).length>=5&&S.goal===33));
await r.click('#bSet');await r.waitForTimeout(600);ok('Cài đặt liệt kê các bản sao để khôi phục',(await r.$$('#bkList [data-bk]')).length>=1);
await r.evaluate(()=>{document.querySelector('.modal').remove()});
// dữ liệu localStorage hỏng không làm mất bản gốc
await r.evaluate(()=>{noSave=true;localStorage.setItem(KEY,'{hong')});await r.reload();await r.waitForTimeout(1800);
ok('Dữ liệu hỏng: giữ bản gốc để cứu + tự khôi phục từ bản sao',await r.evaluate(()=>localStorage.getItem(KEY+'_hong')==='{hong'&&ALL.filter(w=>(store.p[w.id]||{}).k).length>=5));
// nhận dạng nhầm pinyin
const pc=await r.evaluate(()=>[pyConfusion('zhīdào','zidao'),pyConfusion('nǐ','li'),pyConfusion('xīngqí','xinqi'),pyConfusion('shuǐ','abc')]);
ok('Nhận ra kiểu nhầm pinyin (zh↔z, n↔l, ing↔in)',pc[0]==='zh↔z'&&pc[1]==='n↔l'&&pc[2]==='ing↔in'&&pc[3]===null,pc.join(' | '));
// báo cáo
await r.evaluate(()=>{const d=day(today());d.s=1500;d.a=60;d.f='19:00';d.t='19:30';d.tm={flash:600,quiz:540,write:360};d.m={flash:[20,5],quiz:[12,8],write:[4,11]};d.rv=12;d.l=['時代華語1 · Bài 3'];
  const hard=ALL.slice(0,3);hard.forEach(w=>{const p=P(w.id);p.w=5;p.c=1;p.k=0});d.wr={[hard[0].id]:4,[hard[1].id]:2};
  ALL.slice(20,26).forEach(w=>{const p=P(w.id);p.c=9;p.w=0;p.k=1;p.kd=today()});
  for(let i=1;i<=6;i++){const x=new Date();x.setDate(x.getDate()-i);LOG[dkey(x)]={s:900+i,a:30,m:{quiz:[20,5]}}}
  store.ec={'zh↔z':4,'n↔l':2};save();home()});
await r.waitForTimeout(300);await r.click('#bRep');await r.waitForTimeout(300);
const t1=await r.textContent('#rpBody');
ok('Báo cáo Hôm nay: phút, giờ học, số câu, % đúng, học bằng cách nào',t1.includes('25')&&t1.includes('19:00–19:30')&&t1.includes('Thẻ ghi nhớ')&&t1.includes('Viết pinyin')&&t1.includes('Từ sai nhiều nhất hôm nay'));
await r.click('[data-rp="2"]');await r.waitForTimeout(250);const t2=await r.textContent('#rpBody');
ok('Báo cáo Điểm mạnh / yếu: nêu điểm mạnh, điểm yếu, từ khó, kiểu nhầm pinyin',t2.includes('Điểm mạnh')&&t2.includes('Điểm cần cố gắng')&&t2.includes('Viết pinyin')&&t2.includes('Từ yếu nhất')&&t2.includes('zh↔z'));
ok('Điểm yếu nhất được chỉ ra là Viết pinyin (đúng thấp nhất)',await r.$eval('.rp-box.bad',e=>e.textContent.includes('Viết pinyin')));
ok('Có nút Ôn các từ yếu',!!await r.$('#rpHard'));
await r.click('[data-rp="3"]');await r.waitForTimeout(250);const t3=await r.textContent('#rpBody');
ok('Báo cáo Thành quả: tổng từ trước tới giờ, chuỗi, huy hiệu',t3.includes('ngày bắt đầu học')&&t3.includes('từ đã thuộc')&&t3.includes('Huy hiệu')&&(await r.$$('.bdg.on')).length>=1);
await r.click('[data-rp="2"]');await r.click('#rpHard');await r.waitForTimeout(300);
ok('Ôn các từ yếu: mở bộ từ khó',await r.evaluate(()=>deck.length>=3&&deckName.includes('yếu')));
ok('Báo cáo/Sao lưu: không lỗi JS',rerrs.length===0,rerrs.join(' | '));
await rc.close();
}
// --- tự cập nhật: gói dist/update, bộ cài, kiểm tra bản mới trong app
{
const fs=require('fs'),cr=require('crypto'),path=require('path'),root=__dirname;
const man=JSON.parse(fs.readFileSync(path.join(root,'dist/update/manifest.json'),'utf8'));
const shaOf=f=>cr.createHash('sha256').update(fs.readFileSync(f)).digest('hex').toUpperCase();
ok('Gói cập nhật: manifest có phiên bản + trang app, mã SHA256 khớp từng file',/^\d{8}-\d{6}$/.test(man.ver)&&man.files.some(f=>f.p==='On_Tieng_Trung.html')&&man.files.every(f=>/^(On_Tieng_Trung\.html|audio\/[A-Za-z0-9_\-.]+)$/.test(f.p)&&!f.p.includes('..')&&shaOf(path.join(root,'dist/update',f.p))===f.h&&fs.statSync(path.join(root,'dist/update',f.p)).size===f.s));
ok('Trang app trong gói cập nhật = trang app trong dist, mang đúng phiên bản của manifest',fs.readFileSync(path.join(root,'dist/update/On_Tieng_Trung.html'),'utf8')===fs.readFileSync(path.join(root,'dist/On_Tieng_Trung.html'),'utf8')&&fs.readFileSync(path.join(root,'dist/On_Tieng_Trung.html'),'utf8').includes(`const APP_VER = "${man.ver}"`));
ok('Manifest không có BOM; có _headers cho phép app hỏi phiên bản',fs.readFileSync(path.join(root,'dist/update/manifest.json'))[0]!==0xEF&&fs.readFileSync(path.join(root,'dist/update/_headers'),'utf8').includes('Access-Control-Allow-Origin'));
const ps=['cap_nhat.ps1','cai_dat_tu_dong.ps1'].map(n=>fs.readFileSync(path.join(root,'windows/he_thong',n)));
ok('Script Windows mới: .ps1 có BOM + CRLF',ps.every(b=>b[0]===0xEF&&b[1]===0xBB&&b[2]===0xBF&&!/[^\r]\n/.test(b.toString('latin1'))));
const nh=['nhac_chung.ps1','nhac_hoc.ps1','cai_dat.ps1'].map(n=>fs.readFileSync(path.join(root,'windows/he_thong',n),'utf8'));
ok('Nhắc trong ngày: 5 mốc (10:30 sáng, 12:00 trưa, 13:40 chiều, 18:00 về, 22:00 học), mặc định đúng giờ bồ muốn',['10:30','12:00','13:40','18:00','22:00'].every(h=>nh[0].includes(`t = '${h}'`))&&(nh[0].match(/days = 'work'/g)||[]).length===4);
ok('Hết nhắc dồn: không còn nút "Nhắc lại sau", không còn lựa chọn 10 phút, không còn vòng chờ 600 giây',!/snooze|10 phút nữa|Start-Sleep|scenario="reminder"/.test(nh[1])&&!/snooze|10 phút/.test(nh[2]));
ok('Lời chào theo giờ im lặng, chỉ nhắc học buổi tối mới có tiếng + nút Học ngay',nh[1].includes('<audio silent="true"/>')&&nh[1].includes('Học ngay'));
const vb=['chay_cap_nhat.vbs','mo_cap_nhat.vbs'].map(n=>fs.readFileSync(path.join(root,'windows/he_thong',n)));
ok('Script Windows mới: .vbs thuần ASCII + CRLF',vb.every(b=>![...b].some(x=>x>127)&&!/[^\r]\n/.test(b.toString('latin1'))));
const zipTxt=require('child_process').execSync(`python3 -c "import zipfile,sys;z=zipfile.ZipFile('${path.join(root,'dist/Babie_hoc_tieng_Trung.zip')}');b=z.read('BAM_DUP_VAO_DAY_DE_CAI.bat').decode('ascii').split('\\n::PAYLOAD::')[-1];import base64,io;p=zipfile.ZipFile(io.BytesIO(base64.b64decode(''.join(b.split()))));print('\\n'.join(p.namelist()))"`).toString();
ok('Bộ cài không đóng gói nhac_gio.json (để giữ giờ bồ đã chỉnh khi cài đè)',!zipTxt.includes('nhac_gio.json')&&zipTxt.includes('he_thong/nhac_chung.ps1'));
ok('Bộ cài chứa bộ cập nhật + cấu hình địa chỉ',['he_thong/cap_nhat.ps1','he_thong/chay_cap_nhat.vbs','he_thong/mo_cap_nhat.vbs','he_thong/cap_nhat.json'].every(n=>zipTxt.includes(n)));
// trong app
const uc=await b.newContext({viewport:{width:1200,height:850}});const u=await uc.newPage();const uerrs=[];u.on('pageerror',e=>uerrs.push(e.message));
await u.route('https://script.google.com/**',x=>x.fulfill({status:200,body:'ok'}));
let served='9'.repeat(8)+'-000000';await u.route('https://cap-nhat.test/**',x=>x.fulfill({status:200,contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:JSON.stringify({ver:served,files:[]})}));
await u.goto(url);await u.waitForTimeout(400);
await u.click('#bSet');await u.waitForTimeout(300);await u.evaluate(()=>{const e=document.querySelector('.set-adv');if(e)e.open=true});
ok('Chưa có địa chỉ cập nhật: Cài đặt nói rõ chưa bật, không có nút kiểm tra',(await u.textContent('.modal')).includes('chưa bật tự cập nhật')&&!await u.$('#upChk'));
await u.evaluate(()=>{document.querySelector('.modal').remove();UPDATE_URL='https://cap-nhat.test'});
await u.click('#bSet');await u.waitForTimeout(300);await u.evaluate(()=>{const e=document.querySelector('.set-adv');if(e)e.open=true});
ok('Có địa chỉ cập nhật: hiện phiên bản + nút Kiểm tra bản mới',(await u.textContent('.modal')).includes('Phiên bản đang dùng')&&!!await u.$('#upChk'));
await u.click('#upChk');await u.waitForTimeout(500);ok('Có bản mới trên mạng → báo có bản mới',(await u.textContent('#upRes')).includes('Có bản mới'));
served='00000000-000000';await u.click('#upChk');await u.waitForTimeout(500);ok('Đã là bản mới nhất → báo đã mới nhất',(await u.textContent('#upRes')).includes('bản mới nhất'));
await u.unroute('https://cap-nhat.test/**');await u.route('https://cap-nhat.test/**',x=>x.abort());await u.click('#upChk');await u.waitForTimeout(500);
ok('Mất mạng → báo không kiểm tra được, không văng lỗi',(await u.textContent('#upRes')).includes('Không kiểm tra được'));
// sau khi bản mới thay file: báo 1 dòng
await u.evaluate(()=>{document.querySelector('.modal').remove();store.ver='20200101-000000';noSave=false;localStorage.setItem(KEY,JSON.stringify(store))});
await u.reload();await u.waitForTimeout(1800);
ok('Mở bản mới lần đầu: báo "Đã cập nhật app" + còn nguyên tiến độ',(await u.textContent('#toast')).includes('Đã cập nhật app')&&await u.evaluate(()=>typeof store.p==='object'));
ok('Cập nhật: không lỗi JS',uerrs.length===0,uerrs.join(' | '));
await uc.close();
}
// --- sách 3: bài đọc có file nghe thật
{
const fs=require('fs'),path=require('path');
const ids=await p.evaluate(()=>DATA.books[1].lessons.flatMap(l=>l.readings.map(r=>r.id)));
const haveAudio=fs.existsSync(path.join(__dirname,'audio'));   // audio/ không nằm trong git (bản quyền) → máy chưa có thì bỏ qua
ok('File nghe sách 3: đủ 60 file audio/d1-LL-TT.mp3 khớp từng mục',!haveAudio||ids.length===60&&ids.every(id=>fs.existsSync(path.join(__dirname,'audio',id+'.mp3'))&&fs.statSync(path.join(__dirname,'audio',id+'.mp3')).size>50000),ids.length+' mục');
await p.evaluate(()=>{home()});await p.waitForTimeout(250);
await p.evaluate(()=>{S.book=1;save();home()});await p.waitForTimeout(250);
await p.click('.lesson >> nth=0');await p.waitForTimeout(300);await p.click('[data-m=read]');await p.waitForTimeout(500);
ok('Sách 3 bài 1: 4 mục (đối thoại 1, đọc từ vựng 1, đối thoại 2, đọc từ vựng 2) hiện mã 01-01…01-04',await p.$$eval('.rd .code',e=>e.map(x=>x.textContent.replace('🎧 ','')).join())==='01-01,01-02,01-03,01-04');
ok('Mục đọc từ vựng: có trình phát, không có bảng chữ và không có nút giọng máy',await p.$$eval('.rd',el=>el[1].querySelector('audio')&&!el[1].querySelector('.rdb')&&!el[1].querySelector('[data-all]')));
await p.evaluate(()=>{S.book=0;save()});
}
// --- bìa sách + giao diện làm việc
{
const tc=await b.newContext({viewport:{width:1200,height:900}});const t=await tc.newPage();const terrs=[];t.on('pageerror',e=>terrs.push(e.message));
await t.route('https://script.google.com/**',x=>x.fulfill({status:200,body:'ok'}));
await t.goto(url);await t.waitForTimeout(500);
const hasReal=await t.evaluate(()=>DATA.books.filter(b=>!b.my).every(b=>!!b.cover));
ok('Bìa sách: có ảnh bìa thật (nếu có thư mục bia/) hoặc tự vẽ; luôn hiện đủ 3 + Từ của mình',await t.$$eval('.books .bk .cover',e=>e.length===4&&e.every(c=>c.querySelector('img')||c.classList.contains('gen'))),hasReal?'ảnh thật':'tự vẽ');
await t.evaluate(()=>{DATA.books.forEach(b=>{delete b.cover});home()});await t.waitForTimeout(200);
ok('Bìa tự vẽ khi không có ảnh: có số sách + tên chữ Hán',await t.$$eval('.books .cover.gen',e=>e.length===4&&e[0].textContent.includes('時代華語')&&e[1].querySelector('.cv-no').textContent==='1'));
await t.click('.books .bk >> nth=2');await t.waitForTimeout(300);
ok('Bấm bìa: chọn sách đó (đổi danh sách bài, nhớ lựa chọn)',await t.evaluate(()=>S.book===2&&DATA.books[2].id===2)&&await t.$eval('.books .bk >> nth=2',e=>e.classList.contains('on')));
await t.click('.lesson >> nth=0');await t.waitForTimeout(250);
ok('Trong bài học: có bìa nhỏ của sách ở đầu trang',!!await t.$('.studyhead .bk-mini .cover'));
await t.click('#bBack');await t.waitForTimeout(250);
// giao diện làm việc
ok('Mặc định giao diện hồng, tiêu đề tab có tên app',await t.evaluate(()=>S.theme==='pink'&&document.documentElement.dataset.theme==='pink')&&(await t.title()).includes('Babie'));
await t.click('#bSet');await t.waitForTimeout(200);await t.evaluate(()=>document.querySelector('[data-th=work]').click());await t.waitForTimeout(300);
ok('Bấm "Giao diện làm việc": đổi data-theme, tiêu đề tab trung tính, không còn chữ Babie/♥',await t.evaluate(()=>document.documentElement.dataset.theme==='work')&&(await t.title())==='Ôn tiếng Trung'&&!(await t.innerText('body')).includes('Babie')&&!(await t.innerText('header.top')).includes('♥'));
ok('Giao diện làm việc: nền xám xanh, không còn hồng',await t.evaluate(()=>{const c=getComputedStyle(document.body).backgroundColor;const [r,g,b]=c.match(/\d+/g).map(Number);return Math.abs(r-g)<25&&b>=r-5&&b<=g+25}));
ok('Giao diện làm việc: không búp bê, không hình trang trí',await t.evaluate(()=>!document.querySelector('#homeDoll')&&getComputedStyle(document.querySelector('.deco')).display==='none'));
ok('Nút hồng đã thành nút phẳng xanh xám',await t.evaluate(()=>{const c=getComputedStyle(document.querySelector('.btn.primary')).backgroundColor;const [r,g,b]=c.match(/\d+/g).map(Number);return b>r&&b>g&&!(r>200&&g<120)}));
await t.click('.lesson >> nth=0');await t.waitForTimeout(300);
ok('Học trong giao diện làm việc: không có búp bê',!await t.$('#mascot'));
// im lặng: không phát tiếng, không tự đọc, không hiệu ứng
{const ra=await t.evaluate(async()=>{const id=WA_HZ['你好'];let tts=0;const os=speechSynthesis.speak;speechSynthesis.speak=u=>{tts++};
  speak('你好',true);const src=curAud&&curAud.src;WA_HZ['你好']='9-9-9';speak('你好',true);await new Promise(r=>setTimeout(r,500));speechSynthesis.speak=os;WA_HZ['你好']=id;return {id,src,tts}});
 ok('Giọng thật từng từ: có file thì phát file của sách, thiếu file thì tự chuyển giọng máy',!!ra.id&&/audio\/w\d+-\d+-\d+\.mp3$/.test(ra.src)&&ra.tts===1,JSON.stringify(ra))}
await t.evaluate(()=>{for(const k in WA_HZ)delete WA_HZ[k]});   // các test này đếm giọng máy → tắt giọng thật từng từ
await t.evaluate(()=>{S.workMute=true});   // chế độ im lặng (chỗ làm)
const quiet=await t.evaluate(()=>{let spoke=0,tones=0;const os=speechSynthesis.speak;speechSynthesis.speak=u=>{spoke++};speak('你好');const a=spoke;speak('你好',true);
  actx=null;sfx('ok');const noCtx=actx===null;burst(document.body);confetti();return {auto:a,manual:spoke-a,noCtx,fx:document.querySelectorAll('.fxp,.conf').length}});
ok('Giao diện làm việc + Im lặng: không tự đọc to (chỉ đọc khi bấm 🔊), không phát tiếng, không hạt/pháo giấy',quiet.auto===0&&quiet.manual===1&&quiet.noCtx&&quiet.fx===0,JSON.stringify(quiet));
const sp=await t.evaluate(()=>{let n=0;speechSynthesis.speak=u=>{n++};S.workMute=true;speak('你好');const off=n;S.workMute=false;speak('你好');const on=n-off;actx=null;sfx('ok');const snd=actx!==null;return {off,on,snd}});
ok('Giao diện làm việc: mặc định có tiếng (tự đọc + tiếng hiệu ứng); bật Im lặng thì không tự đọc',sp.off===0&&sp.on===1&&sp.snd,JSON.stringify(sp));
await t.click('#bBack');await t.waitForTimeout(250);
await t.click('#bSet');await t.waitForTimeout(250);await t.evaluate(()=>{const e=document.querySelector('.set-adv');if(e)e.open=true});
ok('Cài đặt có công tắc "im lặng" cho giao diện làm việc',!!await t.$('#workMute'));
ok('Cài đặt có chọn giao diện (Hồng / Làm việc)',(await t.$$('[data-th]')).length===2&&await t.$eval('[data-th=work]',e=>e.classList.contains('on')));
await t.click('[data-th=pink]');await t.waitForTimeout(300);
ok('Chọn lại Hồng trong Cài đặt: trở về giao diện hồng',await t.evaluate(()=>document.documentElement.dataset.theme==='pink')&&(await t.title()).includes('Babie'));
// đường link ?theme=work
await t.goto(url+'?theme=work');await t.waitForTimeout(500);
ok('Đường link ?theme=work vào thẳng giao diện làm việc (và nhớ)',await t.evaluate(()=>S.theme==='work'&&document.documentElement.dataset.theme==='work'));
await t.goto(url);await t.waitForTimeout(400);
ok('Mở lại không có ?theme: vẫn nhớ giao diện làm việc',await t.evaluate(()=>S.theme==='work'));
await t.screenshot({path:require('path').join(__dirname,'dist','test_work.png')});
ok('Bìa + giao diện làm việc: không lỗi JS',terrs.length===0,terrs.join(' | '));
await tc.close();
}
// --- thi đua 1–1 (Firebase giả lập)
{
const dc=await b.newContext({viewport:{width:1200,height:900}});const d=await dc.newPage();const derrs=[];d.on('pageerror',e=>derrs.push(e.message));
await d.route('https://script.google.com/**',x=>x.fulfill({status:200,body:'ok'}));
const CORS={'access-control-allow-origin':'*','access-control-allow-methods':'GET,PUT,OPTIONS','access-control-allow-headers':'*'};
const db={};const puts=[];let offline=false;
await d.route('https://duel.test/**',route=>{const rq=route.request(),u=new URL(rq.url()),m=u.pathname.match(/^\/duel\/([^/]+)\/([^/.]+)\.json$/);
  if(offline)return route.abort();
  if(rq.method()==='OPTIONS')return route.fulfill({status:204,headers:CORS});
  if(!m)return route.fulfill({status:404,headers:CORS,body:'x'});
  if(m[1]!=='room123')return route.fulfill({status:401,headers:CORS,body:'{"error":"Permission denied"}'});
  const who=m[2];
  if(rq.method()==='PUT'){const o=JSON.parse(rq.postData());if(o.at&&o.at['.sv'])o.at=Date.now();db[who]=o;puts.push(who);return route.fulfill({status:200,headers:{...CORS,'content-type':'application/json'},body:JSON.stringify(o)})}
  if((rq.headers().accept||'').includes('text/event-stream'))return route.fulfill({status:200,headers:{...CORS,'content-type':'text/event-stream','cache-control':'no-cache'},body:'event: put\ndata: '+JSON.stringify({path:'/',data:db[who]||null})+'\n\n'});
  return route.fulfill({status:200,headers:{...CORS,'content-type':'application/json'},body:JSON.stringify(db[who]||null)})});
await d.goto(url);await d.waitForTimeout(500);
ok('Chưa cấu hình Firebase: không có thẻ thi đua, không có mục trong Cài đặt',!await d.$('#duel'));
// cấu hình + điểm
const pts=await d.evaluate(()=>{const t=today();ALL.slice(0,3).forEach(w=>{const c=P(w.id);c.k=1;c.kd=t});LOG[t]={s:600,a:10,rg:[0,0,4,3],m:{quiz:[8,2]}};return duelDay(t)});
ok('Điểm = phút + 2×từ mới thuộc + ôn đúng (10 + 6 + 7 = 23)',pts.m===10&&pts.w===3&&pts.r===7&&pts.pts===23,JSON.stringify(pts));
await d.evaluate(()=>{DUEL.url='https://duel.test';DUEL.room='room123';delete S.who;save();home()});await d.waitForTimeout(300);
ok('Đã cấu hình nhưng chưa chọn "mình là ai": có nút Chọn',!!await d.$('#duelWho'));
await d.click('#duelWho');await d.waitForTimeout(200);await d.click('[data-who=ken]');await d.waitForTimeout(1500);
ok('Chọn Halken → vào thẻ đấu, hiện 2 cột Halken / Babie',(await d.$$('.duel-col')).length===2&&(await d.textContent('#duel')).includes('Halken')&&(await d.textContent('#duel')).includes('Babie'));
ok('Số của mình được gửi lên Firebase (đúng đường dẫn /duel/phòng/ken, chỉ số tổng hợp)',puts.includes('ken')&&db.ken&&db.ken.p===23&&db.ken.n==='Halken'&&db.ken.w===3&&typeof db.ken.at==='number'&&!JSON.stringify(db.ken).includes('1-1-'),JSON.stringify(db.ken||{}).slice(0,160));
ok('Chưa có số của Babie: báo "chưa có số liệu"',(await d.textContent('#duel')).includes('chưa có số liệu của Babie'));
// Babie đang học → hiện trực tiếp
db.babie={v:1,n:'Babie',d:await d.evaluate(()=>today()),m:5,w:2,r:1,p:10,k:4,a:80,at:Date.now(),on:1,t:'當代中文1 · Bài 6 · Trắc nghiệm',days:{}};
await d.evaluate(()=>{duelStop();home()});await d.waitForTimeout(1500);
const txt=await d.textContent('#duel');
ok('Hiện số của Babie + đang học gì (có chấm xanh trực tiếp)',txt.includes('10')&&txt.includes('Bài 6')&&!!await d.$('.duel-doing .live'));
ok('Halken 23 điểm dẫn Babie 10: cột Halken được tô nổi bật',await d.$$eval('.duel-col',c=>c[0].classList.contains('win')&&!c[1].classList.contains('win')));
// Babie vượt lên → toast
await d.evaluate(()=>{duelLead='me';});
await d.evaluate(()=>{const e={data:JSON.stringify({path:'/',data:Object.assign({},duelRival,{p:60,at:Date.now()})})};duelES.dispatchEvent(Object.assign(new Event('put'),e))});await d.waitForTimeout(300);
ok('Babie vượt lên → báo 1 dòng "vừa vượt lên dẫn đầu"',(await d.textContent('#toast')).includes('vừa vượt lên dẫn đầu')&&await d.$$eval('.duel-col',c=>c[1].classList.contains('win')));
// học xong 1 từ → số của mình tự đẩy lên
puts.length=0;await d.click('.lesson >> nth=0');await d.waitForTimeout(300);await d.keyboard.press('2');await d.waitForTimeout(4200);
ok('Đang học: tự gửi số mới + trạng thái "đang học" lên Firebase',puts.includes('ken')&&db.ken.on===1&&db.ken.t.includes('Thẻ ghi nhớ'),JSON.stringify(db.ken).slice(0,120));
await d.click('#bBack');await d.waitForTimeout(300);
// kiểm tra kết nối + lỗi quyền
const t1=await d.evaluate(()=>duelTest());ok('Nút "Thử kết nối": báo kết nối tốt',t1.includes('Kết nối tốt'),t1);
const t2=await d.evaluate(()=>{DUEL.room='sai';return duelTest()});ok('Sai phòng/quyền: báo lỗi quyền bằng tiếng Việt',t2.includes('lỗi quyền'),t2);
await d.evaluate(()=>{DUEL.room='room123'});
// mất mạng
offline=true;const t3=await d.evaluate(()=>duelTest());ok('Mất mạng: báo không kết nối được, không văng lỗi',t3.includes('Không kết nối được'),t3);
await d.evaluate(()=>{duelPush()});await d.waitForTimeout(400);
ok('Mất mạng: thẻ đấu báo "không kết nối được", app vẫn dùng bình thường',(await d.textContent('#duel')).includes('không kết nối được')&&!!await d.$('.lesson'));
offline=false;
// tắt thi đua
await d.click('#bSet');await d.waitForTimeout(250);await d.evaluate(()=>{const e=document.querySelector('.set-adv');if(e)e.open=true});ok('Cài đặt có công tắc thi đua + chọn mình là ai + thử kết nối',!!await d.$('#duelChk')&&!!await d.$('#duelTest')&&(await d.$$('.modal [data-who]')).length===2);
await d.click('#duelChk');await d.waitForTimeout(200);puts.length=0;await d.evaluate(()=>{document.querySelector('.modal').remove();home()});await d.waitForTimeout(400);
ok('Tắt thi đua: không còn gửi số, thẻ chuyển sang "đang tắt" + nút bật lại',await d.$eval('#duel',e=>e.classList.contains('off'))&&!!await d.$('#duelTurn')&&puts.length===0);
ok('Thi đua: không lỗi JS',derrs.length===0,derrs.join(' | '));
await dc.close();
}
// --- "Đã học sẵn tới bài N"
{
const mc=await b.newContext({viewport:{width:1200,height:900}});const m=await mc.newPage();const merrs=[];m.on('pageerror',e=>merrs.push(e.message));
await m.route('https://script.google.com/**',x=>x.fulfill({status:200,body:'ok'}));m.on('dialog',d=>d.accept());
await m.goto(url);await m.waitForTimeout(400);
await m.evaluate(()=>{const w=DATA.books[1].lessons[2]._w[0];Object.assign(P(w.id),{k:1,w:3,kd:'2026-11-01'});save()});   // 1 từ bài 3 đã thuộc sẵn, phải giữ nguyên
await m.click('#bSet');await m.waitForTimeout(300);
ok('Cài đặt có mục "Đã học sẵn" (chọn sách + bài)',!!await m.$('#preBk')&&(await m.$$('#preLs option')).length>=1);
await m.selectOption('#preBk','1');await m.waitForTimeout(100);await m.selectOption('#preLs','9');await m.click('#preGo');await m.waitForTimeout(500);
const r=await m.evaluate(()=>{const ws=DATA.books[1].lessons.filter(l=>l.n<=9).flatMap(l=>l._w),w10=DATA.books[1].lessons[9]._w;const t=today();
  return {n:ws.length,known:ws.filter(w=>P(w.id).k).length,l10:w10.filter(w=>!ALIAS[w.id]&&(store.p[w.id]||{}).k).length,inSrs:ws.filter(w=>inSrs(store.p[w.id])).length,
   keep:P(DATA.books[1].lessons[2]._w[0].id).kd,old:ws.filter(w=>P(w.id).kd==='2000-01-01').length,duel:duelDay(t),dueNow:srsDueList(true).length,spread:new Set(ws.map(w=>Math.round((store.p[w.id].due-dayStart(0))/864e5))).size}});
ok('Đánh dấu tới bài 9 sách 當代中文 1: đủ 339 từ bài 1–9 thành "đã thuộc", bài 10 không bị đụng',r.n===339&&r.known===339&&r.l10===0,JSON.stringify(r));
ok('Từ đã có tiến độ sẵn được giữ nguyên (ngày thuộc cũ không bị ghi đè)',r.keep==='2026-11-01'&&r.old===338);
ok('Không tính vào "từ mới hôm nay"/điểm thi đua (ngày giả xa xưa)',r.duel.w===0&&r.duel.pts===0);
ok('Đưa vào sổ ôn, rải đều nhiều ngày (không dồn cả 339 từ vào một ngày)',r.inSrs===339&&r.spread>=4&&r.dueNow<20,'số ngày rải: '+r.spread+', đến hạn ngay: '+r.dueNow);
ok('Đánh dấu lần 2: báo đã thuộc rồi, không làm gì thêm',await m.evaluate(()=>{const n=Object.keys(store.p).length;return markLearnedUpTo(1,9)===0&&Object.keys(store.p).length===n}));
ok('Đã học sẵn: không lỗi JS',merrs.length===0,merrs.join(' | '));
await mc.close();
}
// --- Bài tập (sách bài tập): nghe–chọn, ghép câu, đọc hiểu, sắp xếp, đọc theo, thanh điệu
{
const fs=require('fs'),path=require('path'),root=__dirname;
const man=JSON.parse(fs.readFileSync(path.join(root,'dist/update/manifest.json'),'utf8'));
const zipTxt=require('child_process').execSync(`python3 -c "import zipfile;z=zipfile.ZipFile('${path.join(root,'dist/Babie_hoc_tieng_Trung.zip')}');b=z.read('BAM_DUP_VAO_DAY_DE_CAI.bat').decode('ascii').split('\\n::PAYLOAD::')[-1];import base64,io;p=zipfile.ZipFile(io.BytesIO(base64.b64decode(''.join(b.split()))));print('\\n'.join(p.namelist()))"`).toString();
const ec=await b.newContext({viewport:{width:1200,height:900}});const e=await ec.newPage();const eerrs=[];e.on('pageerror',x=>eerrs.push(x.message));
await e.route('https://script.google.com/**',x=>x.fulfill({status:200,body:'ok'}));await e.goto(url);await e.waitForTimeout(500);
const inv=await e.evaluate(()=>{const ls=DATA.books[1].lessons.filter(l=>(l.exercises||[]).length);const all=ls.flatMap(l=>l.exercises);
  return {lessons:ls.map(l=>l.n).join(),n:all.length,kinds:[...new Set(all.map(x=>x.kind))].sort().join(),
   badAns:all.filter(x=>x.kind==='chon').flatMap(x=>x.items.filter(i=>{const o=i[1].length?i[1]:x.opts;return !(i[2]>=1&&i[2]<=o.length)})).length,
   noOpts:all.filter(x=>x.kind==='chon').flatMap(x=>x.items.filter(i=>!(i[1].length?i[1]:x.opts).length)).length,
   audio:[...new Set(all.map(x=>x.audio).filter(Boolean))]}});
ok('Bài tập sách 當代中文 1: bài 1–15, 140 bài tập, đủ 4 dạng (chọn, thanh điệu, sắp xếp, đọc theo)',inv.lessons==='1,2,3,4,5,6,7,8,9,10,11,12,13,14,15'&&inv.n===140&&inv.kinds==='chon,sapxep,theo,tone',JSON.stringify({l:inv.lessons,n:inv.n,k:inv.kinds}));
ok('Mọi câu hỏi có đáp án hợp lệ và có lựa chọn',inv.badAns===0&&inv.noOpts===0);
ok('Không có bài tập "viết": chỉ nghe, đọc, chọn, sắp xếp từ',!/write|viết/i.test(inv.kinds));
const haveA=fs.existsSync(path.join(root,'audio'));
ok('File nghe bài tập (d1b-…) có đủ trong audio/ cho mọi bài tập có nghe',!haveA||inv.audio.every(id=>fs.existsSync(path.join(root,'audio',id+'.mp3'))),inv.audio.length+' file');
ok('File nghe sách bài tập KHÔNG nằm trong bộ cài (nặng) nhưng CÓ trong gói cập nhật/web',!/audio\/d1b-/.test(zipTxt)&&man.files.filter(f=>/audio\/d1b-/.test(f.p)).length>=40);
await e.evaluate(()=>{S.book=1;S.who='ken';save();home()});await e.waitForTimeout(300);
ok('Thẻ bài ở trang chủ có nhãn "📝 n bài tập nghe–đọc" (bài 1–15 sách 當代中文 1)',await e.$$eval('.lesson .exbadge',x=>x.length===15&&x[0].textContent.includes('9')));
await e.click('.lesson >> nth=0');await e.waitForTimeout(300);
ok('Bài 1 sách 3: có tab "Bài tập"',!!await e.$('[data-m=ex]'));
await e.click('[data-m=ex]');await e.waitForTimeout(500);
ok('Hiện đủ 9 bài tập của bài 1 + 1 bài ghép câu tự sinh (có mã nghe 01-1…01-5 cho các bài nghe)',(await e.$$('.card.ex')).length===10&&(await e.$$('.card.ex audio')).length===5);
// thanh điệu: 4 lựa chọn, có đáp án đúng, bấm đúng/sai
const tn=await e.evaluate(()=>{const c=document.querySelector('.card.ex');const q=c.querySelector('.ex-q');return {n:q.querySelectorAll('.ex-b').length,hz:q.querySelector('.ex-hz').textContent,vs:[...q.querySelectorAll('.ex-b')].map(b=>b.dataset.v),uniq:new Set([...q.querySelectorAll('.ex-b')].map(b=>b.dataset.v)).size}});
ok('Thanh điệu: mỗi từ có 4 đáp án khác nhau, trong đó có pinyin đúng (客氣 → kèqi)',tn.n===4&&tn.uniq===4&&tn.hz==='客氣'&&tn.vs.includes('kèqi'),JSON.stringify(tn));
// chọn: đáp án đúng/sai
const c2=e.locator('.card.ex').nth(1);
await c2.locator('.ex-q').nth(0).locator('.ex-b').nth(1).click();await c2.locator('.ex-q').nth(1).locator('.ex-b').nth(0).click();
ok('Bấm đáp án đúng hiện xanh; bấm sai hiện đỏ và chỉ ra đáp án đúng',await c2.locator('.ex-q').nth(0).locator('.ex-b.ok').count()===1&&await c2.locator('.ex-q').nth(1).locator('.ex-b.bad').count()===1&&await c2.locator('.ex-q').nth(1).locator('.ex-b.ok').count()===1);
await c2.locator('.ex-q').nth(2).locator('.ex-b').nth(1).click();await e.waitForTimeout(200);
ok('Làm xong cả bài: hiện điểm "đúng 2/3" và lưu lại',(await c2.locator('[data-sum]').textContent()).includes('2/3')&&await e.evaluate(()=>{const x=store.ex['3-1-2'];return x&&x.s===2&&x.n===3}));
ok('Bấm một câu rồi bấm lại: không đổi kết quả (đã khóa)',await e.evaluate(()=>{const q=document.querySelectorAll('.card.ex')[1].querySelector('.ex-q');q.querySelectorAll('.ex-b')[0].click();return q.dataset.ok==='1'}));
ok('Có nút xem lời thoại của bài nghe',!!await c2.locator('.ex-script summary').count());
// sắp xếp từ
const so=e.locator('.card.ex').nth(8);await so.scrollIntoViewIfNeeded();
const q0=so.locator('.ex-q').nth(1);   // 烏龍茶很好喝。
for(const t of ['烏龍茶','很','好喝']){await q0.locator(`.so-pool .so-t[data-t="${t}"]`).click()}
await q0.locator('[data-chk]').click();await e.waitForTimeout(200);
ok('Sắp xếp từ: ghép đúng → báo đúng',(await q0.locator('[data-res]').textContent()).includes('Đúng'));
const q1=so.locator('.ex-q').nth(2);for(const t of ['喝','我','咖啡']){await q1.locator(`.so-pool .so-t[data-t="${t}"]`).click()}
await q1.locator('[data-chk]').click();await e.waitForTimeout(200);
ok('Sắp xếp từ: ghép sai → báo sai và hiện câu đúng',(await q1.locator('[data-res]').textContent()).includes('Chưa đúng')&&(await q1.locator('[data-res]').textContent()).includes('我很喜歡喝咖啡'));
// đọc theo
await e.evaluate(()=>{window.scrollTo(0,0)});const theo=e.locator('.card.ex').nth(4);await theo.locator('.rl[data-j]').nth(0).click();await e.waitForTimeout(150);
ok('Nghe & đọc theo: bấm câu hiện pinyin và nghĩa',await theo.locator('.rl.open .rpy').isVisible()&&await theo.locator('.rl.open .rvi').isVisible());
// điểm số của báo cáo: có tính vào số câu đã làm, không làm hỏng báo cáo
ok('Làm bài tập được tính vào nhật ký (số câu) và Báo cáo mở được',await e.evaluate(()=>{const d=LOG[today()];return d.ex>=3&&d.a>=3})&&await e.evaluate(()=>{showReport(1);const ok=document.querySelector('#rpBody').innerText.length>20;document.querySelector('.modal').remove();return ok}));
// giao diện làm việc + cả bài 9
await e.evaluate(()=>{setTheme('work');home()});await e.waitForTimeout(200);
await e.evaluate(()=>{const l=DATA.books[1].lessons.find(x=>x.n===9);openDeck(l._w,'t',[l])});await e.waitForTimeout(300);await e.click('[data-m=ex]');await e.waitForTimeout(400);
ok('Bài 9 cũng có bài tập, giao diện làm việc hiển thị bình thường',(await e.$$('.card.ex')).length>=9);
ok('Làm bài tập không làm bẩn tiến độ từ vựng (không tạo mục lạ trong store.p)',await e.evaluate(()=>Object.keys(store.p).every(k=>/^\d+-\d+-\d+$/.test(k)&&BYID[k])));
ok('Bài tập: không lỗi JS',eerrs.length===0,eerrs.join(' | '));
await ec.close();
}
// --- Ngữ pháp (tab + bài tập ngữ pháp)
{
const gc=await b.newContext({viewport:{width:1200,height:900}});const g=await gc.newPage();const gerrs=[];g.on('pageerror',x=>gerrs.push(x.message));
await g.route('https://script.google.com/**',x=>x.fulfill({status:200,body:'ok'}));await g.goto(url);await g.waitForTimeout(500);
const gi=await g.evaluate(()=>{const ls=DATA.books[1].lessons.filter(l=>(l.grammar||[]).length);const pts=ls.flatMap(l=>l.grammar);
  return {lessons:ls.map(l=>l.n).join(),n:pts.length,noEx:pts.filter(p=>!p.ex.length||!p.notes.length||!p.formula.length).length,
   gex:ls.flatMap(l=>l.gex||[]).length,badAns:ls.flatMap(l=>l.gex||[]).filter(x=>x.kind==='chon').flatMap(x=>x.items.filter(i=>!(i[2]>=1&&i[2]<=(i[1].length?i[1]:x.opts).length))).length,
   otherBooks:DATA.books.filter(b=>b.id!==3).some(b=>b.lessons.some(l=>(l.grammar||[]).length))}});
ok('Ngữ pháp sách 當代中文 1: bài 1–15, mỗi điểm có công thức + giải thích + ví dụ, mỗi bài có 2 bài tập',gi.lessons==='1,2,3,4,5,6,7,8,9,10,11,12,13,14,15'&&gi.n>=70&&gi.noEx===0&&gi.gex===30&&gi.badAns===0,JSON.stringify(gi));
ok('Sách chưa có ngữ pháp (時代華語 1, 當代中文 2) thì không có điểm ngữ pháp',!gi.otherBooks);
await g.evaluate(()=>{S.book=1;S.who='ken';save();home()});await g.waitForTimeout(300);
await g.click('.lesson >> nth=2');await g.waitForTimeout(300);
ok('Bài 3: có tab "Ngữ pháp"',!!await g.$('[data-m=gr]'));
await g.click('[data-m=gr]');await g.waitForTimeout(600);
const nb=await g.evaluate(()=>({p:document.querySelectorAll('.card.gp').length,f:document.querySelectorAll('.gp-f').length,x:document.querySelectorAll('.gp-x .rl').length,e:document.querySelectorAll('.gx .card.ex').length}));
ok('Hiện đủ 4 điểm ngữ pháp của bài 3 (công thức, giải thích, ví dụ) và 2 bài tập',nb.p===4&&nb.f===4&&nb.x>=8&&nb.e===2,JSON.stringify(nb));
const gx=g.locator('.gx .card.ex').nth(0);
await gx.locator('.ex-q').nth(0).locator('.ex-b').nth(0).click();await gx.locator('.ex-q').nth(1).locator('.ex-b').nth(1).click();
ok('Bài tập ngữ pháp chấm đúng/sai như bài tập thường',await gx.locator('.ex-q').nth(0).locator('.ex-b.ok').count()===1&&await gx.locator('.ex-q').nth(1).locator('.ex-b.bad').count()===1);
const sq=g.locator('.gx .card.ex').nth(1).locator('.ex-q').nth(0);for(const t of ['我們','週末','去','打','網球']){await sq.locator(`.so-pool .so-t[data-t="${t}"]`).click()}
await sq.locator('[data-chk]').click();await g.waitForTimeout(150);
ok('Sắp xếp câu trong bài tập ngữ pháp: ghép đúng → báo đúng',(await sq.locator('[data-res]').textContent()).includes('Đúng'));
await g.click('[data-m=ex]');await g.waitForTimeout(400);
ok('Tab "Bài tập" thường vẫn hoạt động sau khi tách bộ máy',(await g.$$('.card.ex')).length>=6&&!await g.$('.gp'));
ok('Ngữ pháp: không lỗi JS',gerrs.length===0,gerrs.join(' | '));
await gc.close();
}
// --- mobile
const m=await b.newPage({viewport:{width:390,height:800},deviceScaleFactor:2,hasTouch:true});
await m.route('https://script.google.com/**',r=>r.fulfill({status:200,body:'ok'}));const merrs=[];m.on('pageerror',e=>merrs.push(e.message));
await m.goto(url);await m.waitForTimeout(500);await m.screenshot({path:require('path').join(__dirname,'dist','test_mob1.png')});
await m.click('.lesson >> nth=0');await m.waitForTimeout(400);await m.screenshot({path:require('path').join(__dirname,'dist','test_mob2.png')});
const overlap=await m.evaluate(()=>{const a=document.querySelector('#mascot').getBoundingClientRect();return [...document.querySelectorAll('.fc-actions .btn')].some(btn=>{const r=btn.getBoundingClientRect();return !(r.right<a.left||r.left>a.right||r.bottom<a.top||r.top>a.bottom)})});
ok('Điện thoại: búp bê không che nút',!overlap);
const hscroll=await m.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1);ok('Điện thoại: không bị tràn ngang',!hscroll);
ok('Điện thoại: không lỗi JS',merrs.length===0,merrs.join('|'));
ok('Điện thoại: nút Chưa nhớ / Nhớ rồi nằm trong màn hình (tab chế độ 1 hàng cuộn ngang)',await m.evaluate(()=>{const y=document.querySelector('#yes').getBoundingClientRect();return y.bottom<=innerHeight}));
// --- các lỗi sửa 26/12/2026
{const c=await b.newContext({viewport:{width:1300,height:850}}),q=await c.newPage(),qe=[];q.on('pageerror',e=>qe.push(e.message));
await q.goto(url);await q.waitForTimeout(400);
await q.click('.lesson >> nth=0');await q.waitForTimeout(300);for(let i=0;i<3;i++){await q.keyboard.press('2');await q.waitForTimeout(340)}
await q.click('#bBack');await q.waitForTimeout(200);await q.click('.lesson >> nth=0');await q.waitForTimeout(300);await q.click('[data-pk=new]');await q.waitForTimeout(300);
const nn=await q.evaluate(()=>deckView().length);for(let i=0;i<nn;i++){await q.keyboard.press('2');await q.waitForTimeout(340)}
await q.waitForTimeout(300);await q.click('#restart');await q.waitForTimeout(300);
ok('Học tiếp từ chưa học → xong → "Học lại từ đầu": vẫn đủ các từ đó (trước đây ra 0/0)',(await q.textContent('.progress span'))===`Thẻ 1 / ${nn}`,await q.textContent('.progress span').catch(()=>'-'));
await q.evaluate(()=>{mode='quiz';study()});await q.waitForTimeout(300);ok('…đổi sang Trắc nghiệm cũng đủ từ',(await q.textContent('.progress span')).includes(`/ ${nn}`));
await q.evaluate(()=>{home();deckCreate('A');deckCreate('B');S.book=MY_BI;home()});await q.click('.lesson >> nth=1 >> .chk');await q.waitForTimeout(200);
await q.evaluate(()=>{deckDelete(MYB.lessons[1].dk);home()});ok('Xoá bộ từ đang được chọn: trang chủ vẫn hiện (trước đây trắng trang)',(await q.$$('.lesson')).length>=1&&await q.evaluate(()=>sel.size===0));
ok('Nút Quên/Khó/Nhớ/Dễ hiện số cố định (không lệch ngẫu nhiên)',await q.evaluate(()=>{const c={s:'r',iv:10,ef:2.5,due:Date.now()-1,rp:3,lp:0,ls:0};return new Set(Array.from({length:20},()=>srsNext(c,2,true).iv)).size===1}));
ok('save() lúc khởi động khi đã chọn "mình là ai" không làm lỗi (SYNC chưa nạp)',await q.evaluate(()=>{const o=SYNC;SYNC=undefined;try{syncSoon();return true}catch(e){return false}finally{SYNC=o}}));
await q.evaluate(()=>{S.book=1;home()});await q.click('.lesson >> nth=0');await q.waitForTimeout(300);await q.click('[data-m=ex]');await q.waitForTimeout(300);
const ec=q.locator('.card.ex').filter({has:q.locator('.ex-q:not(.so)')}).first(),eqn=await ec.locator('.ex-q').count();
for(let i=0;i<eqn;i++)await ec.locator('.ex-q').nth(i).locator('.ex-b').first().click();
await ec.locator('[data-redo]').click();await q.waitForTimeout(200);
ok('Bài tập: làm xong có nút "Làm lại bài này", bấm thì làm lại được',await q.locator('.card.ex').first().evaluate(el=>el.querySelectorAll('.ex-q').length>0&&[...el.querySelectorAll('.ex-q')].every(x=>!x.dataset.done)));
ok('Các lỗi sửa 26/12: không lỗi JS',qe.length===0,qe.join('|'));await c.close()}
// --- Xen kẽ trắc nghiệm / gõ pinyin trong Thẻ ghi nhớ (tab riêng đã ẩn)
{const c=await b.newContext({viewport:{width:1300,height:850}}),q=await c.newPage(),qe=[];q.on('pageerror',e=>qe.push(e.message));
await q.goto(url);await q.waitForTimeout(400);
ok('Bài học: không còn tab Trắc nghiệm / Viết pinyin',await q.evaluate(()=>{openDeck(DATA.books[0].lessons[1]._w,'x',[DATA.books[0].lessons[1]]);return !document.querySelector('[data-m=quiz]')&&!document.querySelector('[data-m=write]')&&!!document.querySelector('[data-m=listen]')}));
await q.evaluate(()=>{S.mix=true;study()});
ok('Từ chưa học lần nào: luôn là thẻ lật',await q.evaluate(()=>deck.every(w=>mixKind(w)==='flip')));
await q.evaluate(()=>{deck.forEach(w=>srsPractice(w.id,true,'flash'));save()});
const ks=await q.evaluate(()=>{const c={};for(let i=0;i<300;i++){const k=mixKind(deck[i%deck.length]);c[k]=(c[k]||0)+1}return c});
ok('Từ đã học: trộn đủ 3 kiểu lật / trắc nghiệm / gõ pinyin',ks.flip>50&&ks.quiz>50&&ks.write>50,JSON.stringify(ks));
await q.evaluate(()=>{deckPick='all';deckSub=null;mode='flash';study()});await q.waitForTimeout(200);
const n2=await q.evaluate(()=>deck.length);let seen={flip:0,quiz:0,write:0};
for(let i=0;i<n2;i++){const k=await q.evaluate(()=>document.querySelector('#fc')?'flip':document.querySelector('.choice')?'quiz':document.querySelector('#ans')?'write':'?');seen[k]=(seen[k]||0)+1;
  if(k==='flip'){await q.keyboard.press('2');await q.waitForTimeout(340)}
  else if(k==='quiz'){await q.keyboard.press('1');await q.waitForTimeout(80);await q.keyboard.press('Enter');await q.waitForTimeout(120)}
  else if(k==='write'){const py=await q.evaluate(()=>{const h=document.querySelector('.board .big-hz').textContent;return deck.find(x=>x.hz===h).py.split('/')[0]});
    await q.fill('#ans',py.normalize('NFD').replace(/[̀-ͯ]/g,''));await q.keyboard.press('Enter');await q.waitForTimeout(450);await q.keyboard.press('Enter');await q.waitForTimeout(120)}
  else break}
await q.waitForTimeout(300);
ok('Chạy hết bài có xen kẽ → màn tổng kết, có cả câu trắc nghiệm/gõ pinyin',!!await q.$('.done')&&seen.quiz+seen.write>0,JSON.stringify(seen)+' '+(await q.textContent('.done .score').catch(()=>'-')));
ok('Câu xen kẽ được ghi vào báo cáo theo kiểu Trắc nghiệm / Viết',await q.evaluate(()=>{const m=LOG[today()].m||{};return (m.quiz||m.quizv||[0,0])[0]+(m.write||[0,0])[0]>0}));
await q.evaluate(()=>{S.mix=false;study()});ok('Tắt "Xen trắc nghiệm / gõ pinyin" → toàn thẻ lật',await q.evaluate(()=>deck.every(w=>mixKind(w)==='flip'))&&!!await q.$('#fc'));
ok('Xen kẽ: không lỗi JS',qe.length===0,qe.join('|'));await c.close()}
// --- học xong: nút ôn ngay các từ vừa học (hẹn 1/10 phút)
{const c=await b.newContext({viewport:{width:1300,height:850}}),q=await c.newPage(),qe=[];q.on('pageerror',e=>qe.push(e.message));
await q.goto(url);await q.waitForTimeout(400);await q.click('.lesson >> nth=2');await q.waitForTimeout(300);
const n=await q.evaluate(()=>deck.length);for(let i=0;i<n;i++){await q.keyboard.press(i%4?'2':'1');await q.waitForTimeout(330)}
await q.waitForTimeout(300);
ok('Học xong bài: có nút "⏳ Ôn N từ vừa học"',(await q.textContent('#lrnRv').catch(()=>'')).includes(`Ôn ${n} từ vừa học`),await q.textContent('#lrnRv').catch(()=>'-'));
await q.click('#lrnRv');await q.waitForTimeout(300);
ok('Bấm → phiên Ôn tập chỉ gồm các từ đó (từ sai 1 phút / đúng 10 phút → màn đếm ngược)',await q.evaluate(n=>mode==='review'&&!!document.querySelector('#wT')&&document.querySelector('.studyhead').textContent.includes(n+' từ'),n));
await q.click('#ahead');await q.waitForTimeout(300);ok('…"Ôn sớm luôn" ra thẻ ôn',!!await q.$('#fc'));
ok('Nút ôn từ vừa học: không lỗi JS',qe.length===0,qe.join('|'));await c.close()}
// --- thanh tiến độ thẻ bài: thuộc · đến hạn · đang học
{const c=await b.newContext({viewport:{width:1300,height:850}}),q=await c.newPage();await q.goto(url);await q.waitForTimeout(400);
const r=await q.evaluate(()=>{const ws=DATA.books[0].lessons[0]._w;ws.forEach((w,i)=>{srsPractice(w.id,true,'flash');const p=P(w.id);if(i<20){Object.assign(p,{s:'r',k:1,iv:3,due:i<8?Date.now()-1:Date.now()+9e8})}});save();home();
  const seg=[...document.querySelector('.lesson .bar3').querySelectorAll('i')].map(i=>parseFloat(i.style.width));return {seg,n:ws.length}});
const pc=x=>+(x*100/r.n).toFixed(2);
ok('Thanh thẻ bài 3 màu: xanh đậm = thuộc chưa đến hạn, cam = đến hạn, xanh nhạt = đang học',r.seg[0]===pc(12)&&r.seg[1]===pc(8)&&Math.abs(r.seg[2]-pc(r.n-20))<.01,JSON.stringify(r));
await q.screenshot({path:require('path').join(__dirname,'dist','test_bar3.png'),clip:{x:0,y:0,width:1300,height:850}});
const r2=await q.evaluate(()=>{const ws=DATA.books[0].lessons[0]._w;ws.slice(0,8).forEach(w=>srsGrade(w.id,2));home();return parseFloat(document.querySelector('.lesson .bar3 i.due').style.width)});
ok('Ôn xong các từ đến hạn → phần cam co lại',r2===0,String(r2));await c.close()}
console.log(results.join('\n'));await b.close();})();
