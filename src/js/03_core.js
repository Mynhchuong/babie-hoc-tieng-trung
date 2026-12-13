const S=store.s; // settings
if(S.front===undefined)S.front='hz'; if(!S.py2){S.showPy=false;S.py2=1}
store.e=store.e||{};const EDIT=store.e;
if(S.auto===undefined)S.auto=false; if(S.shuffle===undefined)S.shuffle=true;
if(!S.shuf2){S.shuffle=true;S.shuf2=1}   // bật lại 'Trộn thẻ' một lần cho máy từng lưu trạng thái tắt
if(S.book===undefined)S.book=0;

/* ---------- giao diện: 'pink' (mặc định) | 'work' (trung tính khi đi làm: không hồng, không tiếng, không hiệu ứng) ----------
   Mở bằng đường link ...?theme=work (hoặc ?theme=pink) để chọn ngay không cần vào Cài đặt. */
try{const q=new URLSearchParams(location.search).get('theme');if(q==='work'||q==='pink')S.theme=q}catch(e){}
if(S.theme!=='work')S.theme='pink';
const isWork=()=>S.theme==='work';
const PINK_ICON=(document.querySelector('link[rel=icon]')||{}).href||'';
const WORK_ICON="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'%3E%3Crect width='100' height='100' rx='18' fill='%23364b63'/%3E%3Ctext x='50' y='72' font-size='66' text-anchor='middle' fill='white' font-family='sans-serif'%3E文%3C/text%3E%3C/svg%3E";
function applyTheme(){document.documentElement.dataset.theme=S.theme;document.title=isWork()?'Ôn tiếng Trung':'Halken nhắc Babie học tiếng Trung ♥';
  const l=document.querySelector('link[rel=icon]');if(l)l.href=isWork()?WORK_ICON:PINK_ICON}
function setTheme(t){S.theme=t;save();applyTheme()}
const plain=s=>isWork()?String(s).replace(/\s*[♥♡🎀🎉💌🧋]+/g,''):s;   // bỏ trái tim/nơ khỏi câu chữ ở giao diện làm việc
applyTheme();

/* ---------- bìa sách: ảnh bìa thật nếu có (build nhúng từ bia/bia_<ID sách>.jpg), không thì tự vẽ ---------- */
const COVER_COL={1:['#e0567a','#b3305a'],2:['#7c6bd1','#4d3fa6'],3:['#2f93c4','#1c6a94']};
function coverHTML(b){
  if(b.cover)return `<span class="cover"><img src="${b.cover}" alt="" draggable="false"></span>`;
  const m=String(b.name).match(/^(.*?)\s*(\d+)$/),hz=m?m[1]:b.name,no=m?m[2]:'',c=COVER_COL[b.id]||['#6b7785','#3e4856'];
  return `<span class="cover gen${b.my?' my':''}" style="background:linear-gradient(160deg,${c[0]},${c[1]})"><span class="cv-hz">${esc(hz)}</span><span class="cv-no">${esc(no)}</span><span class="cv-sub">${esc(b.short||'')}</span></span>`;
}

/* ---------- flatten words ---------- */
const ALL=[];
DATA.books.forEach((b,bi)=>b.lessons.forEach(l=>l.words.forEach((w,i)=>{
  if(w[4])return;   // cột "Ẩn" trong du_lieu.xlsx: bỏ từ nhưng giữ chỗ (ID các từ sau không đổi)
  const id=`${b.id}-${l.n}-${i}`;const o={id,hz:w[0],py:w[1],vi:EDIT[id]||w[2],orig:w[2],en:w[3]||'',book:bi,lesson:l.n};
  ALL.push(o);(l._w=l._w||[]).push(o);l._bi=bi;
})));
// TỪ TRÙNG (cùng chữ + pinyin + nghĩa ở bài/sách khác, DATA.alias = {id trùng: id gốc}): các id cùng nhóm trỏ CHUNG 1 object tiến độ
// → học ở bài trước rồi thì bài sau hiện đã thuộc, chỉ ôn. Đếm/ôn tập dùng UNI (mỗi từ 1 lần). Lưu file thì object bị chép ra từng id, tải lại thì nối lại.
const ALIAS=DATA.alias||{},SIB={};
for(const d in ALIAS){const c=ALIAS[d];(SIB[c]=SIB[c]||[c]).push(d)}for(const c in SIB)SIB[c].forEach(x=>{SIB[x]=SIB[c]});
const UNI=ALL.filter(w=>!ALIAS[w.id]);
const linkP=(id,o)=>{(SIB[id]||[id]).forEach(x=>{store.p[x]=o});return o};
const P=id=>store.p[id]||linkP(id,{k:0,w:0,st:0});
{const seen=new Set();for(const c in SIB){if(seen.has(SIB[c]))continue;seen.add(SIB[c]);   // nối tiến độ cũ: lấy bản nhiều lịch sử nhất, giữ ★ nếu bản nào có
  const os=SIB[c].map(x=>store.p[x]).filter(Boolean);if(!os.length)continue;const best=os.reduce((a,b)=>cardWt(b)>cardWt(a)?b:a);
  if(os.some(o=>o.st))best.st=1;best.w=Math.max(...os.map(o=>o.w||0));linkP(c,best)}}

/* ---------- helpers ---------- */
const $=s=>document.querySelector(s);
const ic=(n,c='',st='')=>`<svg class="ic ${c}" style="${st}" aria-hidden="true"><use href="#i-${n}"/></svg>`;
const LESSON_IC=['crown','heel','butterfly','dress','cupcake','balloon','gift','teddy','lipstick','rainbow','icecream','diamond','lollipop','wand','carriage','tiara','flower','glasses','perfume','star','envelope'];
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const shuffle=a=>{a=a.slice();for(let i=a.length-1;i>0;i--){const j=Math.random()*(i+1)|0;[a[i],a[j]]=[a[j],a[i]]}return a};
function toast(m){m=plain(m);const t=$('#toast');t.textContent=m;t.classList.add('show');clearTimeout(t._t);t._t=setTimeout(()=>t.classList.remove('show'),1800)}
function normPy(s){return s.replace(/[üǖǘǚǜ]/gi,'v').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/ü|u:/g,'v').replace(/[^a-z]/g,'')}
function normVi(s){return s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/gi,'d').toLowerCase().replace(/[^a-z0-9 ]/g,' ').replace(/\s+/g,' ').trim()}

/* ---------- đọc to (giọng Đài Loan nếu máy có) ---------- */
let voice=null;
// giọng nam ưu tiên (Windows: Zhiwei, Edge: YunJhe; macOS: Eddy, Reed, Rocko, Grandpa); Web Speech không có thông tin giới tính nên dò theo tên
const MALE_VOICES=['YunJhe','Yun-Jhe','Zhiwei','Eddy','Reed','Rocko','Grandpa'];
const zhVoices=()=>'speechSynthesis' in window?speechSynthesis.getVoices().filter(v=>/^zh/i.test(v.lang)):[];
function pickVoice(){
  if(!('speechSynthesis' in window))return;
  const vs=speechSynthesis.getVoices(),tw=vs.filter(v=>/zh[-_]TW/i.test(v.lang));
  voice=(S.voice&&vs.find(v=>v.name===S.voice))
    ||MALE_VOICES.map(n=>tw.find(v=>v.name.toLowerCase().includes(n.toLowerCase()))).find(Boolean)
    ||tw[0]||vs.find(v=>/zh[-_]HK/i.test(v.lang))||vs.find(v=>/^zh/i.test(v.lang))||null;
}
if('speechSynthesis' in window){pickVoice();speechSynthesis.onvoiceschanged=pickVoice}
// giọng thật của sách cho từng từ (DATA.wa = id có file audio/w<id>.mp3) — tra theo chữ Hán nên từ trùng ở sách khác cũng dùng được
const WA_HZ={};{const wa=new Set(DATA.wa||[]);ALL.forEach(w=>{if(wa.has(w.id)&&!WA_HZ[w.hz])WA_HZ[w.hz]=w.id})}
let curAud=null;
// NGHĨA: S.lang = 'both' (Anh + Việt, mặc định — tiếng Anh đứng trước theo ý Ken) · 'vi' · 'en'; từ chưa có nghĩa Anh thì luôn hiện Việt
const LANG=()=>S.lang||'both';
const meanTxt=w=>LANG()==='en'&&w.en?w.en:w.vi;
const meanBlock=w=>{const L=LANG();if(!w.en||L==='vi')return `<div class="vi">${esc(w.vi)}</div>`;if(L==='en')return `<div class="vi en">${esc(w.en)}</div>`;
  return `<div class="vi en">${esc(w.en)}</div><div class="vi vi2">${esc(w.vi)}</div>`};
const meanInline=w=>{const L=LANG();if(!w.en||L==='vi')return esc(w.vi);if(L==='en')return esc(w.en);return `${esc(w.en)} <span class="mi-vi">· ${esc(w.vi)}</span>`};
const meanOpt=w=>{const L=LANG();if(!w.en||L==='vi')return esc(w.vi);if(L==='en')return esc(w.en);return `${esc(w.vi)}<small class="en-o">${esc(w.en)}</small>`};
function speak(t,manual,rate){
  if(isWork()&&S.workMute&&manual!==true)return;   // giao diện làm việc + "Im lặng (chỗ làm)": không tự đọc, chỉ đọc khi bấm 🔊. Mặc định (12/2026, Ken học ở nhà): có tiếng
  const id=WA_HZ[t];
  if(id){
    if('speechSynthesis' in window)speechSynthesis.cancel();if(curAud)curAud.pause();
    const a=curAud=new Audio(`audio/w${id}.mp3`);a.playbackRate=rate&&rate<.8?.75:1;let fb=false;
    const tts=()=>{if(fb||curAud!==a)return;fb=true;speakTTS(t,rate)};   // máy chưa có file (chưa cập nhật) → giọng máy
    a.onerror=tts;a.play().catch(e=>{if(e&&e.name!=='AbortError')tts()});return;
  }
  if(navigator.onLine&&(store.cw||[]).some(c=>c.hz===t)){   // từ tự thêm: giọng Google Dịch khi có mạng
    if('speechSynthesis' in window)speechSynthesis.cancel();if(curAud)curAud.pause();
    const a=curAud=new Audio(gTTS(t));a.playbackRate=rate&&rate<.8?.75:1;a.onerror=()=>{if(curAud===a)speakTTS(t,rate)};a.play().catch(()=>{if(curAud===a)speakTTS(t,rate)});return;
  }
  speakTTS(t,rate);
}
function speakTTS(t,rate){
  if(!('speechSynthesis' in window)){toast('Trình duyệt không hỗ trợ đọc');return}
  speechSynthesis.cancel();const u=new SpeechSynthesisUtterance(t);
  u.lang=voice?voice.lang:'zh-TW';if(voice)u.voice=voice;u.rate=rate||.85;speechSynthesis.speak(u);
}

/* ---------- state ---------- */
let gen=0;
let view='home', sel=new Set(), deck=[], deckLessons=[], deckName='', mode='flash', search='';

