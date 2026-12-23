/* ================= Ftn (fabric) — واجهة ================= */
var MODE = '', NAME = '', HOST = {}, CLI = {}, BT = {}, INVITES = [], MEMBERS = [];
/* حالة القراءة + بيكتب… + مين متصل */
var PRES = {};      // id -> ثواني من آخر ظهور
var REC = {};       // id الرسالة -> {d:0/1, r:0/1}
var TYP = {};       // chat -> {id: وقت آخر إشارة}
var OPENCHAT = '';
var TYPE_LAST = 0, TYPE_OFF = null, TYPE_RT = null, PRES_SIG = '', PRES_AT = 0, PRES_STALE = false;
var DRAFTS = {};      // نص كل شات محفوظ — الكيبورد يقفل والشاشة تتعاد والنص يفضل
var NEED_RENDER = false;
var MS = {}, UNREAD = {}, CHAT = 'public', DM_WITH = 0, TRANSPORT = 'auto';
var PENDING = {};   // رسايل بتتبعت دلوقتي
var ROOMS = [];
var OLDER_DONE = {};
var OLDER_LOADING = {};
var CHATVIEW = { chat:'', ids:{}, lastTs:0 };
var LAST_CHAT = '';   /* اللي متعرض في القايمة دلوقتي */
var FASTP = { timer:0, busy:false, lastId:0, lastAct:0 };
function markAct(){ FASTP.lastAct = Date.now(); }   /* بولينج سريع للرسايل الجديدة */
/* ---------- الثيم ---------- */
var THEME = 'light';
try { THEME = localStorage.getItem('lumma_theme') || 'light'; } catch(e){}
function setTheme(t){
  THEME = (t === 'dark') ? 'dark' : 'light';
  try { localStorage.setItem('lumma_theme', THEME); } catch(e){}
  document.body.classList.remove('dark'); if (THEME === 'dark') document.body.classList.add('dark');
  render();
}
/* ---------- نافذة الخاص العائمة ---------- */
var DMWIN = { open:false, min:false, max:false, x:0, y:0, drag:null };
var DM_DRAFT = '';
var REPLY = null;   /* {id, name, text} */
var REC = { on:false, t0:0, up:-1, lid:'' };   /* تسجيل صوتي */
var VAUD = null, VPLAY = 0;                    /* مشغل الرسايل الصوتية */
function dmChatId(){ return dmId(myId(), DM_WITH); }
function openDm(id){
  if (!id) return;
  DM_WITH = id; DMWIN.open = true; DMWIN.min = false;
  UNREAD[dmId(myId(), id)] = 0;
  try { native('setOpenChat', dmId(myId(), id)); } catch(e){}
  render();
}
function closeDm(){
  DMWIN.open = false; DMWIN.min = false; DMWIN.max = false; DM_WITH = 0; DM_DRAFT = '';
  try { native('setOpenChat', CHAT === 'public' ? 'public' : curChat()); } catch(e){}
  render();
}
var BC = { playing:false, kind:'audio', url:'', title:'', started_at:0, offset_ms:0 };
var BCMEDIA = '';
var BCMEDIA_KIND = 'audio';
var BCPROG = 0, BCSIZE = 0;
var DENY_MSG = '';
var WELCOME_MODE = 'code';
var VER = '';
function verTxt(){ return String(VER || '').replace(/\s*\([^)]*\)\s*$/, '').trim(); }
var WELCOME = { text:'', show:false };

function $(id){ return document.getElementById(id); }
function el(t, cls, txt){ var e = document.createElement(t); if (cls) e.className = cls; if (txt !== undefined && txt !== null) e.textContent = txt; return e; }
function native(fn){ var a = [].slice.call(arguments, 1); try { return window.Native[fn].apply(window.Native, a); } catch(e){ return ''; } }
function jparse(s, d){ try { return JSON.parse(s); } catch(e){ return d; } }
function hhmm(ts){ var d = new Date(ts || Date.now()); var h = d.getHours(), m = d.getMinutes(); return (h<10?'0':'')+h+':'+(m<10?'0':'')+m; }
function myId(){ return MODE === 'host' ? 0 : (CLI.me || 0); }
function dmId(a, b){ return 'dm:' + Math.min(a,b) + '-' + Math.max(a,b); }
function curChat(){
  if (CHAT === 'public') return 'public';
  if (CHAT.indexOf('room:') === 0) return CHAT;
  return dmId(myId(), DM_WITH);
}
function otherName(id){ for (var i=0;i<MEMBERS.length;i++) if (MEMBERS[i].id === id) return MEMBERS[i].name; return 'عضو'; }

/* ---------- الراديو ---------- */
var RADIO = {
  i:-1, playing:false, el:null, loading:false, err:'', open:false,
  list:[
    { n:'إذاعة القرآن الكريم',      s:'القاهرة',  u:'https://stream.radiojar.com/8s5u5tpdtwzuv', c:'#1FB980' },
    { n:'إذاعة القرآن من القاهرة',  s:'بث تاني',  u:'https://stream.radiojar.com/0tpy1h0kxtzuv', c:'#12996A' },
    { n:'إذاعة مصطفى إسماعيل',      s:'تلاوات',   u:'https://qurango.net/radio/mustafa_ismail', c:'#0E7C66' },
    { n:'قرآن — مشاري العفاسي',     s:'تلاوات',   u:'https://qurango.net/radio/mishary_alafasi', c:'#8E9AAF' },
    { n:'قرآن — ياسر الدوسري',      s:'تلاوات',   u:'https://qurango.net/radio/yasser_aldosari', c:'#5B8DEF' },
    { n:'نجوم إف إم',               s:'موسيقى',   u:'https://stream.zeno.fm/qb1zvsykm98uv', c:'#E4572E' },
    { n:'نجوم كايرو',               s:'موسيقى',   u:'https://stream.zeno.fm/z803g250uchvv', c:'#F2994A' },
    { n:'راديو ٩٠٩٠',               s:'موسيقى',   u:'https://9090streaming.mobtada.com/9090FMEGYPT', c:'#9B51E0' },
    { n:'راديو هيتس ٨٨.٢',          s:'موسيقى',   u:'https://radiohits882.radioca.st/stream', c:'#2F80ED' },
    { n:'ميكس إف إم ٨٧.٨',          s:'موسيقى',   u:'https://stream.zeno.fm/na3vpvn10qruv', c:'#00A3A3' },
    { n:'أم كلثوم',                 s:'طرب',      u:'https://stream.zeno.fm/zsgrfxg71s8uv', c:'#C0392B' },
    { n:'عرب ميكس',                 s:'منوعات',   u:'https://stream.zeno.fm/0ms1g2tgr18uv', c:'#6C5CE7' },
    { n:'راديو وياك',               s:'منوعات',   u:'https://work.radiowayak.org/listen/live/live.mp3', c:'#8E44AD' },
    { n:'تسعينات إف إم',            s:'موسيقى',   u:'http://178.33.135.244:20095/;', c:'#EB5757' }
  ]
};
function radioAudio(){
  if (RADIO.el) return RADIO.el;
  var a = document.createElement('audio');
  a.id = 'radioAudio'; a.preload = 'none';
  a.addEventListener('playing', function(){ RADIO.playing = true; RADIO.loading = false; RADIO.err = ''; render(); });
  a.addEventListener('pause', function(){ RADIO.playing = false; render(); });
  a.addEventListener('waiting', function(){ RADIO.loading = true; renderRadioBar(); });
  a.addEventListener('error', function(){ RADIO.playing = false; RADIO.loading = false; RADIO.err = 'net'; render(); });
  a.addEventListener('stalled', function(){ RADIO.loading = true; renderRadioBar(); });
  document.body.appendChild(a);
  RADIO.el = a;
  return a;
}
function radioPlay(i){
  var st = RADIO.list[i];
  if (!st) return;
  RADIO.err = '';
  if (RADIO.i === i && (RADIO.playing || RADIO.loading)){ radioStop(); return; }
  if (hasNative('radioPlay')){
    RADIO.i = i; RADIO.loading = true; RADIO.playing = false;
    try { native('radioPlay', st.u, st.n); } catch(e){}
    render();
    return;
  }
  var a = radioAudio();
  RADIO.i = i; RADIO.loading = true;
  try { a.pause(); } catch(e){}
  a.src = st.u;
  var pr = a.play();
  if (pr && pr.catch) pr.catch(function(){ RADIO.playing = false; RADIO.loading = false; RADIO.err = 'net'; render(); });
  setTimeout(function(){ if (RADIO.loading && RADIO.i === i && !RADIO.playing){ RADIO.err = 'net'; RADIO.loading = false; render(); } }, 9000);
  render();
}
function radioStop(){
  if (hasNative('radioStop')){ try { native('radioStop'); } catch(e){} }
  if (RADIO.el){ try { RADIO.el.pause(); RADIO.el.removeAttribute('src'); RADIO.el.load(); } catch(e){} }
  RADIO.playing = false; RADIO.loading = false; RADIO.err = ''; RADIO.i = -1; render();
}
function radioBarFix(){
  var bar = document.getElementById('radioBar'); if (!bar) return;
  var h = window.innerHeight, barH = bar.offsetHeight || 46, bottom = 66;   /* 66 = 8px فوق الشريط السفلي */
  var dockOn = false;
  var d = document.getElementById('rvdock');
  if (d){                                                                   /* 10px فوق صندوق اليوتيوب */
    var r = d.getBoundingClientRect();
    if (r.height > 4 && r.top > 60){ bottom = Math.max(bottom, Math.round(h - r.top) + 10); dockOn = true; }
  }
  bar.style.bottom = bottom + 'px';
  try {
    document.body.classList.add('radio-on');
    var bb = document.getElementById('bottombar');
    var bbH = bb ? Math.round(bb.getBoundingClientRect().height) : 58;
    /* مربع الكتابة بيترفع فوق الشريط بس لما يبقى في نفس الصف (شاشة ضيقة أو من غير صندوق) */
    var need = (dockOn && window.innerWidth >= 560) ? 0 : (bottom + barH - bbH + 8);
    document.body.style.setProperty('--rbar', Math.max(0, need) + 'px');
  } catch(e){}
}
/* ارتفاع صندوق اليوتيوب + فاصل 10px — بيستخدمه مربع الكتابة عشان يقف فوقه */
function rvDockSpace(){
  var d = document.getElementById('rvdock'), h = 0;
  if (d){ var r = d.getBoundingClientRect(); if (r.height > 4) h = Math.round(r.height) + 10; }
  try { document.body.style.setProperty('--rvh', h + 'px'); } catch(e){}
}
try { window.addEventListener('scroll', function(){ try { radioBarFix(); } catch(e){} }, {passive:true}); } catch(e){}
try { window.addEventListener('resize', function(){ try { radioBarFix(); rvDockSpace(); } catch(e){} }); } catch(e){}

function renderRadioBar(){
  var old = document.getElementById('radioBar');
  if (old && old.parentNode) old.parentNode.removeChild(old);
  if (RADIO.i < 0 || (!RADIO.playing && !RADIO.loading)){
    try { document.body.classList.remove('radio-on'); document.body.style.setProperty('--rbar','0px'); } catch(e){}
    return;
  }
  var st = RADIO.list[RADIO.i];
  var bar = el('div','radiobar'); bar.id = 'radioBar';
  bar.appendChild(el('span','rdot' + (RADIO.playing ? ' on' : '')));
  bar.appendChild(el('div','rname', st.n + (RADIO.loading && !RADIO.playing ? ' · بيحمّل…' : '')));
  var b = el('button','rstop','■');
  b.onclick = function(ev){ if (ev && ev.stopPropagation) ev.stopPropagation(); radioStop(); };
  bar.appendChild(b);
  bar.onclick = function(){ radioPanel(); };
  document.body.appendChild(bar);
  try { radioBarFix(); } catch(e){}
}
/* قايمة المحطات: بوب-أب واحد بس، بتفتح وتقفل بنفس الزرار */
function radioPanelEl(){ return document.getElementById('radioPanel'); }
function closeRadio(){
  var p = radioPanelEl(); if (p && p.parentNode) p.parentNode.removeChild(p);
  RADIO.open = false;
  try { document.body.classList.remove('rpanel-open'); } catch(e){}
  try { renderRadioBar(); } catch(e){}
}
function toggleRadio(){
  if (RADIO.open && radioPanelEl()) closeRadio();
  else radioPanel();
}
function radioPanel(){
  if (RADIO.open && radioPanelEl()) return;
  try { closeMembers(); } catch(e){}          /* مفيش نسختين فوق بعض */
  closeRadio();
  RADIO.open = true;
  try { document.body.classList.add('rpanel-open'); } catch(e){}
  var ov = el('div','ov rpov'); ov.id = 'radioPanel';
  ov.onclick = function(e){ if (e.target === ov) closeRadio(); };   /* دوس بره = اقفل */
  var pan = el('div','rpanel');
  var head = el('div','rpanel-head');
  head.appendChild(el('div','rpanel-title','قايمة المحطات'));
  var x = el('button','rpanel-x','▾');
  x.setAttribute('aria-label','اقفل القايمة');
  x.onclick = function(ev){ if (ev && ev.stopPropagation) ev.stopPropagation(); closeRadio(); };
  head.appendChild(x);
  pan.appendChild(head);
  var body = el('div','rpanel-body'); body.id = 'rpanelBody';
  pan.appendChild(body);
  ov.appendChild(pan);
  document.body.appendChild(ov);
  radioPanelFill();
}
function radioPanelFill(){
  var body = document.getElementById('rpanelBody'); if (!body) return;
  body.innerHTML = '';
  if (RADIO.err === 'net'){
    var bad = (RADIO.i >= 0 && RADIO.list[RADIO.i]) ? RADIO.list[RADIO.i].n : 'المحطة';
    body.appendChild(el('div','radioerr','«' + bad + '» مش بتفتح دلوقتي — جرّب تاني أو اختار محطة تانية.'));
  }
  var lst = el('div','rlist');
  RADIO.list.forEach(function(st, i){
    var row = el('div','rrow' + (RADIO.i === i ? ' on' : ''));
    row.onclick = function(){ radioPlay(i); closeRadio(); };        /* اختيار محطة = اقفل */
    var av = el('div','ravatar', st.n.charAt(0));
    av.style.background = st.c;
    row.appendChild(av);
    var m = el('div','li-main');
    m.appendChild(el('div','li-title', st.n));
    var sub = st.s;
    if (RADIO.i === i && RADIO.playing) sub = 'شغال دلوقتي';
    else if (RADIO.i === i && RADIO.loading) sub = 'بيحمّل…';
    m.appendChild(el('div','li-sub', sub));
    row.appendChild(m);
    var b = el('button','rplay', (RADIO.i === i && RADIO.playing) ? '⏸' : '▶');
    b.onclick = function(ev){ if (ev && ev.stopPropagation) ev.stopPropagation(); radioPlay(i); };
    row.appendChild(b);
    lst.appendChild(row);
  });
  body.appendChild(lst);
  if (RADIO.i >= 0 && (RADIO.playing || RADIO.loading)){
    var stop = el('button','btn ghost wide','إيقاف الراديو');
    stop.onclick = function(){ radioStop(); };
    body.appendChild(stop);
  }
}
/* الراديو بيكمّل في الخلفية عن طريق خدمة mediaPlayback — مفيش إيقاف لما التطبيق يتقفل */

/* ---------- حالة الاتصال ---------- */
function onlineOf(id){
  if (id === myId()) return true;
  if (PRES_STALE) return false;              // مفيش تحديث من السيرفر: مفيش نقطة خضرا قديمة عالقة
  var s = PRES[id];
  return (s >= 0 && s < 45);
}
function onlineCount(){
  var n = 0;
  for (var i=0;i<MEMBERS.length;i++) if (MEMBERS[i].id !== myId() && onlineOf(MEMBERS[i].id)) n++;
  return n;
}
function pdot(on, big, mid){
  var d = el('span','pdot' + (on ? ' on' : '') + (big ? ' big' : ''));
  d.title = on ? 'متصل' : 'مش متصل';
  if (mid !== undefined && mid !== null) d.setAttribute('data-pmid', String(mid));
  return d;
}

/* ---------- تحديث حي من غير إعادة رسم (عشان الكتابة متتهزش) ---------- */
function composerFocused(){
  var a = document.activeElement;
  return !!(a && a.classList && a.classList.contains('cinp'));
}
function applyLive(){
  var c = curChat();
  /* «بيكتب…» */
  var tl = document.getElementById('typingline');
  if (tl){
    var ids = typingNames(c).filter(function(id){ return id !== myId(); });
    var txt = '';
    if (ids.length){
      var names = ids.map(otherName);
      txt = names.length === 1 ? (names[0] + ' بيكتب…') : (names.length === 2 ? (names[0] + ' و' + names[1] + ' بيكتبوا…') : (names.length + ' بيكتبوا…'));
    }
    if (tl.textContent !== txt) tl.textContent = txt;
    tl.style.display = txt ? 'block' : 'none';
  }
  /* النقط */
  var dots = document.querySelectorAll('[data-pmid]');
  for (var i=0;i<dots.length;i++){
    var id = +dots[i].getAttribute('data-pmid');
    var on = onlineOf(id);
    if (dots[i].classList.contains('on') !== on) dots[i].classList.toggle('on', on);
    dots[i].title = on ? 'متصل' : 'مش متصل';
  }
  /* سطر الحالة في الهيدر */
  var ps = document.getElementById('psubtxt');
  if (ps){
    var tn = typingNames(c).filter(function(x){ return x !== myId(); });
    var t2 = tn.length ? (tn.length === 1 ? (otherName(tn[0]) + ' بيكتب…') : (tn.length + ' بيكتبوا…'))
                       : (onlineCount() + ' متصل دلوقتي');
    if (ps.textContent !== t2) ps.textContent = t2;
  }
  /* علامات القراءة */
  var ticks = document.querySelectorAll('[data-tick]');
  for (var j=0;j<ticks.length;j++){
    var mid = ticks[j].getAttribute('data-tick');
    var rc = REC[mid];
    var cls = 'tick' + (rc && rc.r ? ' read' : (rc && rc.d ? ' deliv' : ''));
    var tx = (rc && (rc.d || rc.r)) ? '✓✓' : '✓';
    if (ticks[j].className !== cls) ticks[j].className = cls;
    if (ticks[j].textContent !== tx) ticks[j].textContent = tx;
  }
}
/* ---------- بيكتب… ---------- */
function typingNames(chat){
  var t = TYP[chat] || {}, now = Date.now(), out = [];
  for (var k in t){ if (t[k] && now - t[k] < 2200) out.push(+k); }
  return out;
}
function typingLine(chat){
  var ids = typingNames(chat).filter(function(id){ return id !== myId(); });
  if (!ids.length) return null;
  var names = ids.map(otherName);
  var txt = names.length === 1 ? (names[0] + ' بيكتب…') : (names.length === 2 ? (names[0] + ' و' + names[1] + ' بيكتبوا…') : (names.length + ' بيكتبوا…'));
  return el('div','typingline', txt);
}
function typingPing(chat){
  var now = Date.now();
  if (now - TYPE_LAST < 1500) { armTypeOff(chat); return; }
  TYPE_LAST = now;
  try { native('typing', chat, true); } catch(e){}
  armTypeOff(chat);
}
function armTypeOff(chat){
  if (TYPE_OFF) clearTimeout(TYPE_OFF);
  TYPE_OFF = setTimeout(function(){
    TYPE_OFF = null;
    try { native('typing', chat, false); } catch(e){}
  }, 2500);
}
/* كل ٣ ثواني: لو السيرفر بطل يبعت، النقط الخضرا تقلب رمادي والـ«بيكتب…» تختفي */
setInterval(function(){
  if (MODE !== 'member') return;
  var stale = (PRES_AT > 0 && (Date.now() - PRES_AT) > 20000);
  var dropped = false, now = Date.now(), c, k;
  for (c in TYP){ for (k in TYP[c]){ if (TYP[c][k] && (now - TYP[c][k]) > 2400){ delete TYP[c][k]; dropped = true; } } }
  if (stale !== PRES_STALE){ PRES_STALE = stale; applyLive(); return; }
  if (dropped) applyLive();
}, 3000);

function armTypingRender(){
  if (TYPE_RT) return;
  TYPE_RT = setTimeout(function(){ TYPE_RT = null; applyLive(); }, 2300);
}

/* ---------- الصلاحيات ---------- */
function isAdminU(){ return native('isAdmin') === true || native('isAdmin') === 'true'; }
function myRoleU(){ try { return native('myRole') || ''; } catch(e){ return ''; } }
function myPerms(){ var p = jparse(native('myPerms'), null); return (p && typeof p === 'object') ? p : {}; }
function can(p){ if (isAdminU()) return true; return myPerms()[p] === true; }
function isStaff(){ return isAdminU() || myRoleU() === 'moderator'; }
function hasNative(fn){ try { return !!(window.Native && window.Native[fn]); } catch(e){ return false; } }
function needUpdate(){ native('toast','حدّث التطبيق لآخر إصدار عشان الخاصية دي تشتغل'); }
var PERM_LIST = [
  { k:'mute',      t:'كتم' },
  { k:'ban',       t:'حظر' },
  { k:'remove',    t:'طرد' },
  { k:'rooms',     t:'إنشاء وإدارة الغرف' },
  { k:'messages',  t:'إدارة الرسايل (مسح)' },
  { k:'broadcast', t:'بدء/إيقاف البث' },
  { k:'stats',     t:'عرض الأرقام والإحصاءات' }
];

function jsLog(m){ try { if (window.Native && window.Native.jsLog) window.Native.jsLog(String(m)); } catch(e){} }
function showErr(msg){
  jsLog(msg);
  var d = document.getElementById('boot'); var t = document.getElementById('boottxt');
  if (d){ d.style.display = 'flex'; d.className = 'err'; }
  if (t) t.textContent = 'مشكلة: ' + msg;
}
function boot(){
  try {
    var st = jparse(native('init'), {});
    MODE = st.mode || ''; NAME = st.name || ''; HOST = st.host || {}; CLI = st.cli || {};
    // النسخة دي سحابة بس: أي وضع محلي قديم (هوست/بلوتوث/واي فاي) بيتصفّر وبنروح لشاشة الدخول
    if (MODE !== 'member'){ MODE = ''; try { native('resetMode'); native('setMode',''); } catch(e){} }
    cacheLoad();
    TRANSPORT = native('hostTransport') || 'wifi';
    bcPollStart();
    try { VER = native('version') || ''; } catch(e){ VER = ''; }
    try { applyTheme(); } catch(e){}
    try { checkUpd(); } catch(e){}
    try { coinRefresh(); giftsLoad(); } catch(e){}
    try { ytCanRefresh(); } catch(e){}
    try { annPoll(); if (!window.__annTimer){ window.__annTimer = setInterval(function(){ try { annPoll(); } catch(e){} }, 7000); } } catch(e){}
    try { if (!window.__watchTimer){ window.__watchTimer = setInterval(function(){ try { watchPoll(); } catch(e){} }, 5000); } } catch(e){}
    try { watchPoll(); } catch(e){}
    try {
      if (hasNative('radioState')){
        var rs = jparse(native('radioState'), {}) || {};
        if (rs.state === 'playing' || rs.state === 'loading'){
          for (var rj = 0; rj < RADIO.list.length; rj++){ if (RADIO.list[rj].u === rs.url){ RADIO.i = rj; break; } }
          RADIO.playing = (rs.state === 'playing'); RADIO.loading = (rs.state === 'loading');
        }
      }
    } catch(e){}
    try { if (!window.__giftTimer){ window.__giftTimer = setInterval(function(){ try { giftPoll(); } catch(e){} }, 8000); } } catch(e){}
    var hsub = document.getElementById('hdr');
    if (hsub) hsub.textContent = 'شات الفريق · الإصدار ' + verTxt();
    render();
    try { native('replay'); } catch(e){}
    var b = document.getElementById('boot');
    if (b && document.getElementById('view') && document.getElementById('view').children.length > 0) b.style.display = 'none';
  } catch(e){ showErr((e && e.message ? e.message : e) + ' @boot'); }
}

/* ---------- التحديث من جوه التطبيق ---------- */
var UPD = null;
function checkUpd(force){
  try {
    var raw = native(force ? 'checkUpdate' : 'updateInfo');
    var u = jparse(raw, {}) || {};
    if (u && u.latest && u.current && u.latest > u.current){ u.pct = -1; UPD = u; }
    else UPD = null;
  } catch(e){ UPD = null; }
  return UPD;
}
function updPaint(pct, label){
  if (UPD && typeof pct === 'number') UPD.pct = pct;
  var fs = document.querySelectorAll('.upfill');
  for (var i = 0; i < fs.length; i++) fs[i].style.width = pct + '%';
  var bs = document.querySelectorAll('.upbar');
  for (var j = 0; j < bs.length; j++) bs[j].style.display = 'block';
  var ss = document.querySelectorAll('.updst');
  for (var k = 0; k < ss.length; k++) ss[k].textContent = label;
  var bts = document.querySelectorAll('.upbtn');
  for (var m = 0; m < bts.length; m++){ bts[m].textContent = label; }
}
function updCard(){
  if (!UPD) return null;
  var c = el('div','card updcard');
  c.appendChild(el('div','pname','فيه نسخة جديدة ' + (UPD.versionName || UPD.latest)));
  c.appendChild(el('div','note','إنت على ' + (UPD.current || '—') + '. دوس تحديث والتطبيق هينزّل النسخة الجديدة ويثبتها لوحده.'));
  var bar = el('div','upbar'); bar.style.display = 'none';
  var fill = el('div','upfill'); bar.appendChild(fill);
  var st = el('div','note updst','');
  var url0 = UPD.url || '';
  if (!url0 && UPD.latest){
    url0 = 'https://ljzybbtplcuuswkgksfi.supabase.co/storage/v1/object/public/chat/app/lumma-' + UPD.latest + '.apk';
  }
  var bt = el('button','btn primary updbtn','حدّث');
  bt.onclick = function(){
    bt.disabled = true;
    bar.style.display = 'block'; fill.style.width = '0%';
    st.textContent = 'بننزل… 0%'; bt.textContent = 'بننزل…';
    try { native('installUpdate'); } catch(e){}
  };
  if (UPD.sig){
    bt.style.display = 'none';
    c.appendChild(el('div','note','النسخة الجديدة موقّعة بمفتاح مختلف، فالتطبيق مش هيعرف يثبتها فوق القديمة. لازم تمسح التطبيق مرة وتثبّت النسخة الجديدة من اللينك، وبعدها التحديث هيرجع يشتغل لوحده.'));
    if (url0){
      var ob = el('button','btn primary wide','نزّل النسخة الجديدة');
      ob.onclick = function(){ try { native('openUrl', url0); } catch(e){} };
      c.appendChild(ob);
    }
    return c;
  }
  c.appendChild(bt); c.appendChild(bar); c.appendChild(st);
  if (!UPD.url && url0){
    c.appendChild(el('div','note','لو التحميل مكملش من جوه التطبيق، انسخ اللينك ده وافتحه في Chrome:'));
    var lk = el('div','updlink', url0);
    c.appendChild(lk);
    var cp = el('button','btn ghost','انسخ اللينك');
    cp.onclick = function(){ try { native('copyText', url0); native('toast','اتنسخ'); } catch(e){} };
    c.appendChild(cp);
  }
  return c;
}

/* ---------- الكوينز والهدايا والستيكرات ---------- */
var COIN = { balance: 0, can_daily: false, next: 0, loaded: false };
var GIFTS = [];
var MYGIFTS = [];
var GIFT_LAST = 0;
var STICKERS = ['😂','🥰','😎','🤩','😭','🔥','💪','🎉','🌹','👏','😴','🤔'];

function jrpc(fn, body){
  try { return jparse(native('rpc', fn, body || '{}'), null); } catch(e){ return null; }
}
function coinRefresh(){
  var s = jrpc('coin_state');
  if (s && s.ok){ COIN.balance = s.balance | 0; COIN.can_daily = !!s.can_daily; COIN.next = s.next_daily_s | 0; COIN.loaded = true; }
  return COIN;
}
function giftsLoad(){
  var g = jrpc('gifts_list');
  if (g && g.length) GIFTS = g;
  var m = jrpc('my_gifts');
  if (m) MYGIFTS = m;
}
function coinTick(){
  setTimeout(function(){
    var r = jrpc('coin_award', '{"p_reason":"msg"}');
    if (r && r.ok){ COIN.balance = r.balance | 0; COIN.loaded = true; }
  }, 900);
}
function themeGet(){ try { return localStorage.getItem('ftn_theme') || 'light'; } catch(e){ return 'light'; } }
function themeResolved(){
  var t = themeGet();
  if (t === 'auto'){
    try { return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'; } catch(e){ return 'light'; }
  }
  return (t === 'dark' || t === 'night') ? 'dark' : 'light';
}
function applyTheme(){
  var r = themeResolved();
  document.body.classList.remove('night'); document.body.classList.remove('day'); document.body.classList.remove('light');
  document.body.classList.add(r === 'dark' ? 'night' : 'light');
}
function setTheme(t){
  try { localStorage.setItem('ftn_theme', t); } catch(e){}
  applyTheme();
  render();
}
function roleOf(id){
  for (var i = 0; i < MEMBERS.length; i++){ if (MEMBERS[i].id === id) return MEMBERS[i].role; }
  return '';
}
function roleColor(role){
  if (role === 'admin') return '#F2B544';
  if (role === 'moderator') return '#00C2B2';
  if (role === 'bot') return '#A78BFA';
  return '';
}
function roleBadge(role){
  if (role === 'admin'){ var a = el('span','badge admin','أدمن'); return a; }
  if (role === 'moderator'){ var m = el('span','badge mod','مشرف'); return m; }
  if (role === 'bot'){ var b = el('span','badge bot','آلي'); b.title = 'حساب آلي'; return b; }
  return null;
}
function coinChip(){
  var c = el('div','coinchip');
  c.appendChild(el('span','coinico','🪙'));
  c.appendChild(el('span','coinnum', String(COIN.balance)));
  return c;
}
function coinsCard(){
  coinRefresh();
  var c = el('div','card coincard');
  var head = el('div','coinhead');
  head.appendChild(el('div','pname','الكوينز'));
  head.appendChild(coinChip());
  c.appendChild(head);
  if (COIN.can_daily){
    var b = el('button','btn primary','خد مكافأة اليوم +25 🪙');
    b.onclick = function(){
      var r = jrpc('coin_daily');
      if (r && r.ok){ native('toast','اتضافلك ' + r.amount + ' كوين'); COIN.balance = r.balance | 0; COIN.can_daily = false; render(); }
      else native('toast','المكافأة جاية بعد شوية');
    };
    c.appendChild(b);
  } else {
    var h = Math.max(0, Math.round((COIN.next || 0) / 3600));
    c.appendChild(el('div','note','مكافأة اليوم اتاخدت — اللي جاية بعد ' + h + ' ساعة.'));
  }
  c.appendChild(el('div','note','بتكسب كوين مع كل رسالة بتكتبها (حد أقصى ٦٠ في اليوم)، ومكافأة يومية ٢٥.'));
  var gb = el('button','btn','هداياي 🎁');
  gb.onclick = function(){ myGiftsSheet(); };
  c.appendChild(gb);
  return c;
}
function giftSheet(){
  coinRefresh(); giftsLoad();
  var ov = el('div','ov');
  var sh = el('div','sheet');
  var head = el('div','coinhead');
  head.appendChild(el('div','sheet-title','ابعت هدية'));
  head.appendChild(coinChip());
  sh.appendChild(head);
  if (!GIFTS.length) sh.appendChild(el('div','note center','مفيش هدايا متاحة دلوقتي.'));
  var grid = el('div','giftgrid');
  GIFTS.forEach(function(g){
    var can = COIN.balance >= g.price;
    var b = el('button','giftbtn' + (can ? '' : ' off'));
    b.appendChild(el('div','giftemoji', g.emoji));
    b.appendChild(el('div','giftname', g.name));
    b.appendChild(el('div','giftprice', String(g.price) + ' 🪙'));
    b.onclick = function(){ if (!can){ native('toast','كوينزك مش كفاية'); return; } sendGift(g, ov); };
    grid.appendChild(b);
  });
  sh.appendChild(grid);
  var cl = el('button','sheet-row cancel','إغلاق');
  cl.onclick = function(){ if (ov.parentNode) ov.parentNode.removeChild(ov); };
  sh.appendChild(cl);
  ov.appendChild(sh);
  ov.onclick = function(e){ if (e.target === ov && ov.parentNode) ov.parentNode.removeChild(ov); };
  document.body.appendChild(ov);
}
function sendGift(g, ov){
  var chat = curChat();
  var r = jrpc('gift_send', JSON.stringify({ p_chat: chat, p_gift: g.id }));
  if (!r || !r.ok){
    native('toast', r && r.reason === 'coins' ? 'كوينزك مش كفاية' : 'مقدرتش أبعت الهدية');
    return;
  }
  COIN.balance = r.balance | 0;
  if (ov && ov.parentNode) ov.parentNode.removeChild(ov);
  giftAnim(g.emoji, g.name, NAME || 'إنت');
  native('toast','اتبعتت ' + g.name + ' ' + g.emoji);
  render();
}
function giftAnim(emoji, name, who){
  var box = el('div','giftanim');
  box.appendChild(el('div','giftanim-emoji', emoji));
  box.appendChild(el('div','giftanim-txt', (who || '') + ' بعت ' + (name || 'هدية')));
  document.body.appendChild(box);
  setTimeout(function(){ if (box.parentNode) box.parentNode.removeChild(box); }, 2600);
}
function giftPoll(){
  if (MODE !== 'member' || CLI.state !== 'active') return;
  var chat = curChat();
  var arr = jrpc('gift_feed', JSON.stringify({ p_chat: chat, p_after: GIFT_LAST }));
  if (!arr || !arr.length) return;
  arr.forEach(function(e){
    if (e.id > GIFT_LAST) GIFT_LAST = e.id;
    if (e.from === myId()) return;
    giftAnim(e.emoji, e.gift === 3 ? 'كيكة' : (e.gift === 1 ? 'وردة' : 'هدية'), e.name);
  });
}
function myGiftsSheet(){
  giftsLoad();
  var ov = el('div','ov');
  var sh = el('div','sheet');
  sh.appendChild(el('div','sheet-title','هداياي'));
  if (!MYGIFTS.length) sh.appendChild(el('div','note center','لسه مبعتتش هدايا.'));
  MYGIFTS.forEach(function(g){
    var row = el('div','lrow');
    row.appendChild(el('div','giftemoji sm', g.emoji));
    var mid = el('div','li-main');
    mid.appendChild(el('div','li-title', g.name));
    mid.appendChild(el('div','li-sub', '×' + g.count + ' · ' + g.total + ' كوين'));
    row.appendChild(mid);
    sh.appendChild(row);
  });
  var cl = el('button','sheet-row cancel','إغلاق');
  cl.onclick = function(){ if (ov.parentNode) ov.parentNode.removeChild(ov); };
  sh.appendChild(cl);
  ov.appendChild(sh);
  ov.onclick = function(e){ if (e.target === ov && ov.parentNode) ov.parentNode.removeChild(ov); };
  document.body.appendChild(ov);
}
function stickerSheet(){
  var ov = el('div','ov');
  var sh = el('div','sheet');
  sh.appendChild(el('div','sheet-title','ستيكرات'));
  var grid = el('div','stickgrid');
  STICKERS.forEach(function(st){
    var b = el('button','stickbtn', st);
    b.onclick = function(){
      if (ov.parentNode) ov.parentNode.removeChild(ov);
      var chat = curChat();
      var lid = 'l' + Date.now() + Math.floor(Math.random() * 1000);
      if (!PENDING[chat]) PENDING[chat] = [];
      PENDING[chat].push({ lid: lid, text: st, ts: Date.now() });
      native('sendText', st, chat, lid);
      coinTick();
      render();
    };
    grid.appendChild(b);
  });
  sh.appendChild(grid);
  var cl = el('button','sheet-row cancel','إغلاق');
  cl.onclick = function(){ if (ov.parentNode) ov.parentNode.removeChild(ov); };
  sh.appendChild(cl);
  ov.appendChild(sh);
  ov.onclick = function(e){ if (e.target === ov && ov.parentNode) ov.parentNode.removeChild(ov); };
  document.body.appendChild(ov);
}
function isSticker(t){ return !!t && STICKERS.indexOf(String(t).trim()) >= 0; }

/* ---------- إعلان الإدارة (شغال من الواجهة اللي على السيرفر — مش محتاج تحديث APK) ---------- */
var ANN = { active: false, text: '', id: 0, left: 0, can: false, timer: null };
var SUPA_URL = 'https://ljzybbtplcuuswkgksfi.supabase.co';
var SUPA_KEY = 'sb_publishable_I5hINusIMJnrQph_ZAb-tA_VE9PRLy6';

function annApply(o){
  if (!o || o.ok === false) return;
  if (typeof o.can === 'boolean') ANN.can = o.can;
  if (o.active && o.text){
    if (ANN.id !== o.id){
      ANN.id = o.id; ANN.text = o.text; ANN.left = o.left_s || 0; ANN.active = true;
      if (ANN.timer) clearTimeout(ANN.timer);
      ANN.timer = setTimeout(function(){ ANN.active = false; ANN.id = 0; renderAnn(); }, Math.max(1, ANN.left) * 1000 + 400);
      renderAnn();
    } else {
      ANN.left = o.left_s || 0;
    }
  } else if (ANN.active){
    ANN.active = false; ANN.id = 0;
    if (ANN.timer) clearTimeout(ANN.timer);
    renderAnn();
  }
}
function annPoll(){
  if (hasNative('rpc')){
    try { annApply(jrpc('ann_current')); } catch(e){}
    return;
  }
  try {
    fetch(SUPA_URL + '/rest/v1/rpc/ann_public', {
      method: 'POST',
      headers: { 'apikey': SUPA_KEY, 'Authorization': 'Bearer ' + SUPA_KEY, 'Content-Type': 'application/json' },
      body: '{}'
    }).then(function(r){ return r.json(); }).then(annApply).catch(function(){});
  } catch(e){}
}
function renderAnn(){
  var old = document.getElementById('annbar');
  if (old && old.parentNode) old.parentNode.removeChild(old);
  if (!ANN.active || !ANN.text) return;
  var bar = el('div','annbar'); bar.id = 'annbar';
  bar.appendChild(el('span','annico','📢'));
  var run = el('div','annrun', ANN.text);
  bar.appendChild(run);
  if (ANN.can){
    var x = el('button','annx','✕');
    x.onclick = function(){ annCancel(); };
    bar.appendChild(x);
  }
  var tb = document.getElementById('topbar');
  if (tb) tb.appendChild(bar); else document.body.appendChild(bar);
}
function annCancel(){
  var r = jrpc('ann_cancel');
  if (r && r.ok){ ANN.active = false; ANN.id = 0; renderAnn(); native('toast','اتلغى الإعلان'); render(); }
  else native('toast','مش قادر ألغي الإعلان');
}
function annSend(text, secs){
  var r = jrpc('ann_send', JSON.stringify({ p_text: text, p_seconds: secs }));
  if (r && r.ok){ native('toast','الإعلان اتبعت'); ANN.id = 0; annPoll(); }
  else native('toast', (r && r.reason === 'owner') ? 'الإعلان لسيد بس' : 'مش قادر أبعت الإعلان');
}
function annCard(){
  if (!ANN.can || !hasNative('rpc')) return null;
  var c = el('div','card anncard');
  c.appendChild(el('div','pname','إعلان لكل الأعضاء'));
  c.appendChild(el('div','note','النص بيظهر شريط متحرك في الهيدر عند الكل، ويختفي لوحده بعد المدة. ليك وحدك.'));
  var ta = el('textarea','annin'); ta.placeholder = 'اكتب الإعلان هنا…'; ta.rows = 2;
  c.appendChild(ta);
  var row = el('div','li-actions');
  var sec = el('input','annsec'); sec.type = 'number'; sec.value = '20'; sec.min = '5'; sec.max = '300';
  sec.placeholder = 'ثواني';
  row.appendChild(sec);
  var b = el('button','chip ok','ابعت');
  b.onclick = function(){
    var t = (ta.value || '').trim();
    if (!t){ native('toast','اكتب نص الإعلان'); return; }
    var n = parseInt(sec.value || '20', 10); if (!(n >= 5)) n = 20; if (n > 300) n = 300;
    annSend(t, n);
  };
  row.appendChild(b);
  if (ANN.active){
    var cx = el('button','chip warn','ألغي الإعلان الحالي');
    cx.onclick = function(){ annCancel(); };
    row.appendChild(cx);
  }
  c.appendChild(row);
  var log = jrpc('ann_log');
  if (log && log.length){
    c.appendChild(el('div','li-sub','آخر الإعلانات'));
    log.slice(0, 5).forEach(function(a){
      var r2 = el('div','annrow');
      r2.appendChild(el('div','li-title', String(a.text).slice(0, 40)));
      r2.appendChild(el('div','li-sub', a.by + ' · ' + a.seconds + ' ثانية' + (a.active ? ' · شغال' : '')));
      c.appendChild(r2);
    });
  }
  return c;
}

/* ---------- يوتيوب: كارت + مشاهدة جماعية ---------- */
var YT_CAN = null;
var YTHINT = '';
var WATCH = { active: false, video: '', by: '', pos: 0, can_stop: false, me: null, t0: 0, start: 0, chat: '', mx: null, my: null };

function ytId(t){
  if (!t) return '';
  var s2 = String(t);
  var m = s2.match(/(?:youtube\.com\/(?:watch\?(?:[^\s]*&)?v=|embed\/|shorts\/|live\/|v\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/);
  return m ? m[1] : '';
}
function ytLogCard(){
  if (!can('rooms') && !ytAllowed()) return null;
  var rows = jrpc('admin_yt_log');
  if (!rows || !rows.length) return null;
  var c = el('div','card');
  c.appendChild(el('div','pname','محاولات لينك يوتيوب مرفوضة'));
  c.appendChild(el('div','note','لينك يوتيوب للإدارة بس — دي آخر المحاولات من الأعضاء.'));
  rows.slice(0, 8).forEach(function(r){
    var row = el('div','annrow');
    row.appendChild(el('div','li-title', r.name));
    row.appendChild(el('div','li-sub', String(r.body || '').slice(0, 50) + ' · ' + hhmm(r.ts)));
    c.appendChild(row);
  });
  return c;
}
function ytCanRefresh(){
  var r = jrpc('yt_can');
  YT_CAN = !!(r && r.ok && r.can);
  return YT_CAN;
}
function ytAllowed(){
  if (YT_CAN === null) ytCanRefresh();
  return YT_CAN === true;
}
function ytCard(id, title){
  var c = el('div','ytcard');
  var th = el('div','ytthumb');
  var im = el('img','ytimg');
  im.src = 'https://i.ytimg.com/vi/' + id + '/hqdefault.jpg';
  th.appendChild(im);
  th.appendChild(el('div','ytplay','▶'));
  c.appendChild(th);
  c.appendChild(el('div','yttitle', title || 'فيديو يوتيوب'));
  c.appendChild(el('div','ytsub','دوس تشغيل — كل اللي في الغرفة هيشوفوه معاك'));
  c.onclick = function(){ rvOpenExternal(id); };
  return c;
}
function ytOpen(id, startSec, claim){
  var old = document.getElementById('ytmini');
  if (old && old.parentNode) old.parentNode.removeChild(old);
  var box = el('div','ytmini'); box.id = 'ytmini';
  var head = el('div','ytmhead');
  var who = el('div','ytmwho', (claim ? 'إنت' : (WATCH.by || 'عضو')) + ' شغّل الفيديو');
  head.appendChild(who);
  var ex = el('button','ytmbtn','⤢');
  ex.onclick = function(ev){ if (ev && ev.stopPropagation) ev.stopPropagation(); var st = ytPos(); ytFull(id, st); };
  head.appendChild(ex);
  var x = el('button','ytmbtn','✕');
  x.onclick = function(ev){
    if (ev && ev.stopPropagation) ev.stopPropagation();
    var r = jrpc('watch_stop', JSON.stringify({ p_chat: curChat() }));
    if (r && r.ok){ WATCH.active = false; WATCH.me = null; ytClose(); renderWatch(); }
    else { ytClose(); }
  };
  head.appendChild(x);
  box.appendChild(head);
  var wrap = el('div','ytmwrap');
  var fr = document.createElement('iframe');
  fr.className = 'ytframe';
  fr.setAttribute('allow', 'autoplay; encrypted-media; picture-in-picture');
  fr.setAttribute('allowfullscreen', 'true');
  fr.src = 'https://www.youtube.com/embed/' + id + '?autoplay=1&rel=0&playsinline=1' + (startSec > 0 ? ('&start=' + Math.max(0, Math.round(startSec))) : '');
  wrap.appendChild(fr);
  box.appendChild(wrap);
  // مكان محفوظ في الجلسة
  if (WATCH.mx !== null && WATCH.mx !== undefined){
    box.style.right = WATCH.mx + 'px';
    box.style.bottom = WATCH.my + 'px';
  }
  // سحب الصندوق
  var drag = null;
  head.addEventListener('pointerdown', function(ev){
    drag = { x: ev.clientX, y: ev.clientY, r: parseInt(box.style.right || '8', 10), b: parseInt(box.style.bottom || '150', 10) };
    try { head.setPointerCapture(ev.pointerId); } catch(e){}
  });
  head.addEventListener('pointermove', function(ev){
    if (!drag) return;
    var nr = Math.max(4, drag.r + (ev.clientX - drag.x));
    var nb = Math.max(60, drag.b - (ev.clientY - drag.y));
    box.style.right = nr + 'px'; box.style.bottom = nb + 'px';
    WATCH.mx = nr; WATCH.my = nb;
  });
  head.addEventListener('pointerup', function(){ drag = null; });
  head.addEventListener('pointercancel', function(){ drag = null; });
  document.body.appendChild(box);
  if (claim){
    WATCH.me = id; WATCH.start = startSec || 0; WATCH.t0 = Date.now();
    jrpc('watch_set', JSON.stringify({ p_chat: curChat(), p_video: id, p_title: '', p_pos: WATCH.start, p_playing: true }));
  }
}
function ytPos(){ return WATCH.me ? Math.round(WATCH.start + (Date.now() - WATCH.t0) / 1000) : (WATCH.pos || 0); }
function ytFull(id, startSec){
  var old = document.getElementById('ytov');
  if (old && old.parentNode) old.parentNode.removeChild(old);
  var ov = el('div','ytov'); ov.id = 'ytov';
  var head = el('div','ytovhead');
  head.appendChild(el('div','ytovtitle','يوتيوب'));
  var x = el('button','ytx','✕');
  x.onclick = function(){ if (ov.parentNode) ov.parentNode.removeChild(ov); };
  head.appendChild(x);
  ov.appendChild(head);
  var wrap = el('div','ytwrap');
  var fr = document.createElement('iframe');
  fr.className = 'ytframe';
  fr.setAttribute('allow', 'autoplay; encrypted-media; picture-in-picture');
  fr.setAttribute('allowfullscreen', 'true');
  fr.src = 'https://www.youtube.com/embed/' + id + '?autoplay=1&rel=0&playsinline=1' + (startSec > 0 ? ('&start=' + Math.max(0, Math.round(startSec))) : '');
  wrap.appendChild(fr);
  ov.appendChild(wrap);
  document.body.appendChild(ov);
}
function ytClose(){
  var a = document.getElementById('ytov'); if (a && a.parentNode) a.parentNode.removeChild(a);
  var b = document.getElementById('ytmini'); if (b && b.parentNode) b.parentNode.removeChild(b);
  WATCH.me = null;
}
function watchPos(){ return WATCH.me ? (WATCH.start + (Date.now() - WATCH.t0) / 1000) : 0; }
function watchPoll(){
  if (MODE !== 'member' || CLI.state !== 'active') return;
  var chat = curChat();
  if (!chat) return;
  if (WATCH.me){
    jrpc('watch_set', JSON.stringify({ p_chat: chat, p_video: WATCH.me, p_title: '', p_pos: Math.round(watchPos()), p_playing: true }));
  }
  var w = jrpc('watch_get', JSON.stringify({ p_chat: chat }));
  if (!w || !w.ok) return;
  var was = WATCH.active;
  WATCH.active = !!w.active; WATCH.video = w.video || ''; WATCH.by = w.by || '';
  WATCH.pos = w.pos || 0; WATCH.can_stop = !!w.can_stop; WATCH.chat = chat;
  if (was !== WATCH.active) renderWatch();
  try { rvFetch(); } catch(e){}
}
function watchBar(){
  var old = document.getElementById('ytbar');
  if (old && old.parentNode) old.parentNode.removeChild(old);
  if (!WATCH.active || !WATCH.video) return;
  if (WATCH.me === WATCH.video) return;
  var bar = el('div','ytbar'); bar.id = 'ytbar';
  bar.appendChild(el('span','ytbico','▶'));
  var t = el('div','ytbtxt');
  t.appendChild(el('div','ytbname', WATCH.by + ' بيشغّل فيديو'));
  t.appendChild(el('div','ytbsub','دوس التحق تتفرج معاه من نفس اللحظة'));
  bar.appendChild(t);
  var j = el('button','chip ok','التحق');
  j.onclick = function(){ ytOpen(WATCH.video, WATCH.pos, false); };
  bar.appendChild(j);
  if (WATCH.can_stop){
    var st = el('button','chip warn','إيقاف');
    st.onclick = function(){
      var r = jrpc('watch_stop', JSON.stringify({ p_chat: curChat() }));
      if (r && r.ok){ WATCH.active = false; ytClose(); renderWatch(); }
      else native('toast','مش قادر أوقف');
    };
    bar.appendChild(st);
  }
  document.body.appendChild(bar);
}
/* ---------- فيديو الغرفة (1.46): منطقة جوه جسم الغرفة ---------- */
var RV = { chat:'', active:false, video:'', title:'', thumb:'', by:'', can_close:false, err:0, hidden:false, internal:false };
var RV_PROBE = false;
function rvFetch(){
  var chat = curChat();
  if (!chat) return;
  var r = jrpc('room_video_get', JSON.stringify({ p_chat: chat }));
  if (!r || !r.ok) return;
  var changed = (RV.active !== !!r.active) || (RV.video !== (r.video || '')) || (RV.chat !== chat);
  RV.chat = chat; RV.active = !!r.active; RV.video = r.video || ''; RV.title = r.title || '';
  RV.thumb = r.thumb || ''; RV.by = r.by || ''; RV.can_close = !!r.can_close;
  if (changed){ RV.err = 0; RV.hidden = false; RV.internal = false; render(); }
}
function rvThumb(id){ return 'https://i.ytimg.com/vi/' + id + '/hqdefault.jpg'; }
function rvOpenExternal(id){
  var u = 'https://www.youtube.com/watch?v=' + id;
  if (hasNative('openUrl')) { native('openUrl', u); return; }
  try { window.open(u, '_blank'); } catch(e){ native('toast', u); }
}
function rvWatchMsg(ev){
  var d = ev && ev.data;
  if (!d || d.src !== 'ftnplayer' || d.type !== 'error') return;
  rvOnEmbedError(d.code || -1);
}
function rvOnEmbedError(code){
  if (RV.err) return;
  jsLog('room_video embed error code=' + code + ' video=' + RV.video);
  var sec = Math.max(0, Math.round(WATCH.pos || 0));
  var r = '';
  try { r = native('playInternal', RV.video, sec) || ''; } catch(e){ r = ''; }
  if (r === 'ok'){ RV.internal = true; RV.err = 0; rvRepaint(); return; }
  RV.err = code;
  rvRepaint();
}
try { window.addEventListener('message', rvWatchMsg); } catch(e){}
function rvFallback(body){
  var box = el('div','rvfb');
  var im = el('img','rvthumb'); im.src = RV.thumb || rvThumb(RV.video);
  box.appendChild(im);
  var meta = el('div','rvmeta');
  meta.appendChild(el('div','rvtitle', RV.title || 'فيديو يوتيوب'));
  meta.appendChild(el('div','rvnote','الفيديو ده مش بيشتغل جوه التطبيقات.'));
  if (isAdminU()){
    var op = el('button','rvalk','افتح في يوتيوب');
    op.onclick = function(){ rvOpenExternal(RV.video); };
    meta.appendChild(op);
  }
  box.appendChild(meta);
  body.appendChild(box);
}
function rvStage(){
  if (MODE !== 'member') return null;
  if (CHAT !== 'public' && CHAT.indexOf('room:') !== 0) return null;
  if (!RV.active || !RV.video) return null;
  if (RV.hidden) return null;
  var st = el('div','rvmini'); st.id = 'rvstage';
  var head = el('div','rvmhead');
  head.appendChild(el('div','rvmwho', (RV.by || 'الإدارة') + ' شغّل فيديو'));
  var ex = el('button','rvmbtn','⤢');
  ex.onclick = function(ev){ if (ev && ev.stopPropagation) ev.stopPropagation(); rvFull(RV.video, Math.round(WATCH.pos || 0)); };
  head.appendChild(ex);
  var x = el('button','rvmbtn','✕');
  x.onclick = function(ev){
    if (ev && ev.stopPropagation) ev.stopPropagation();
    if (RV.can_close){
      var r = jrpc('room_video_clear', JSON.stringify({ p_chat: curChat() }));
      if (r && r.ok){ RV.active = false; RV.video = ''; RV.err = 0; render(); }
      else native('toast','مش قادر أقفل الفيديو');
    } else { RV.hidden = true; render(); }
  };
  head.appendChild(x);
  st.appendChild(head);
  var body = el('div','rvmwrap');
  if (RV.err) rvFallback(body);
  else {
    var fr = document.createElement('iframe');
    fr.className = 'rvframe';
    fr.setAttribute('allow', 'autoplay; encrypted-media; picture-in-picture; fullscreen');
    fr.setAttribute('allowfullscreen', 'true');
    fr.src = 'https://ftn.local/player.html?v=' + encodeURIComponent(RV.video)
           + '&t=' + Math.max(0, Math.round(WATCH.pos || 0));
    body.appendChild(fr);
  }
  st.appendChild(body);
  return st;
}
function rvFull(id, startSec){
  var old = document.getElementById('rvov');
  if (old && old.parentNode) old.parentNode.removeChild(old);
  var ov = el('div','rvov'); ov.id = 'rvov';
  var head = el('div','rvovhead');
  head.appendChild(el('div','rvovtitle','يوتيوب'));
  var x = el('button','rvovx','✕');
  x.onclick = function(){ if (ov.parentNode) ov.parentNode.removeChild(ov); };
  head.appendChild(x);
  ov.appendChild(head);
  var wrap = el('div','rvovwrap');
  var fr = document.createElement('iframe');
  fr.className = 'rvframe';
  fr.setAttribute('allow', 'autoplay; encrypted-media; picture-in-picture; fullscreen');
  fr.setAttribute('allowfullscreen', 'true');
  fr.src = 'https://www.youtube.com/embed/' + encodeURIComponent(id)
         + '?autoplay=1&playsinline=1&rel=0&modestbranding=1&origin=https%3A%2F%2Fftn.local'
         + '&start=' + Math.max(0, Math.round(startSec || 0));
  wrap.appendChild(fr);
  ov.appendChild(wrap);
  document.body.appendChild(ov);
}
function rvRepaint(){
  var old = document.getElementById('rvdock');
  if (old && old.parentNode) old.parentNode.removeChild(old);
  var st = rvStage();
  if (st){
    var dock = el('div','rvdock'); dock.id = 'rvdock';
    dock.appendChild(st);
    document.body.appendChild(dock);
  }
  try { document.body.classList[st ? 'add' : 'remove']('rv-on'); } catch(e){}
  try { rvDockSpace(); } catch(e){}
}
function rvProbe(id, cb){
  var done = false;
  function finish(code){ if (done) return; done = true; cb(code); }
  try {
    var x = new XMLHttpRequest();
    x.open('GET', 'https://www.youtube.com/oembed?format=json&url=https://www.youtube.com/watch?v=' + encodeURIComponent(id), true);
    x.timeout = 8000;
    x.onload = function(){
      if (x.status === 200) finish(0);
      else if (x.status === 401 || x.status === 403 || x.status === 404) finish(x.status);
      else finish(0);
    };
    x.onerror = function(){ finish(0); };
    x.ontimeout = function(){ finish(0); };
    x.send();
  } catch(e){ finish(0); }
  setTimeout(function(){ finish(0); }, 9000);
}
function inviteCard(){
  if (!isAdminU()) return null;
  var info = jparse(native('checkUpdate'), {}) || {};
  var link = info.url || '';
  if (!link) return null;
  var c = el('div','card');
  c.appendChild(el('div','pname','رابط الدعوة'));
  c.appendChild(el('div','note','ابعت اللينك ده لأي حد. بيفتح تحميل التطبيق على طول، وبعد ما يسجّل باسمه وباسورد بيوصلك طلبه في «طلبات انضمام» — مفيش دخول غير بموافقتك.'));
  var lk = el('div','note');
  lk.style.cssText = 'direction:ltr;text-align:left;font-size:11px;word-break:break-all;background:#F1F4F9;border-radius:8px;padding:8px';
  lk.textContent = link;
  c.appendChild(lk);
  var row = el('div','sel');
  var cp = el('button','btn','انسخ اللينك');
  cp.onclick = function(){ try { native('copyText', link); native('toast','اتنسخ'); } catch(e){} };
  var sh = el('button','btn primary','شارك');
  sh.onclick = function(){
    var msg = 'نزّل تطبيق Ftn من هنا: ' + link + '\nافتح الملف واسمح بالتثبيت، وبعدها سجّل باسمك وباسورد (٦ حروف على الأقل) — والموافقة من الإدارة.';
    try { native('shareText', msg); } catch(e){ try { native('copyText', link); native('toast','اتنسخ'); } catch(x){} }
  };
  row.appendChild(cp); row.appendChild(sh); c.appendChild(row);
  try {
    var q = native('qr', link);
    if (q && String(q).length > 100){
      var im = el('img');
      im.src = 'data:image/png;base64,' + q;
      im.style.cssText = 'width:150px;height:150px;display:block;margin:12px auto 0;border-radius:8px;background:#fff';
      c.appendChild(im);
      c.appendChild(el('div','note center','امسح الكود من موبايل تاني'));
    }
  } catch(e){}
  return c;
}
function signupCard(){
  if (!isAdminU()) return null;
  var r = jrpc('signup_open');
  if (!r || !r.admin) return null;
  var c = el('div','card');
  c.appendChild(el('div','pname','السماح بالتسجيل'));
  c.appendChild(el('div','note', r.open ? 'التسجيل مفتوح — أي حد يقدر يبعت طلب انضمام بالاسم والباسورد، وأنت اللي بتوافق.' : 'التسجيل مقفول — أي طلب انضمام جديد بيترفض تلقائيًا.'));
  var b = el('button', r.open ? 'btn warn wide' : 'btn primary wide', r.open ? 'اقفل التسجيل' : 'افتح التسجيل');
  b.onclick = function(){
    var rr = jrpc('admin_set_signup', JSON.stringify({ p_on: !r.open }));
    if (rr && rr.ok){ native('toast', rr.open ? 'التسجيل مفتوح' : 'التسجيل مقفول'); render(); }
    else native('toast', 'مش قادر أغيّر الإعداد');
  };
  c.appendChild(b);
  return c;
}
function rvAdminCard(){
  if (!isAdminU()) return null;
  var c = el('div','card');
  c.appendChild(el('div','pname','فيديو الغرفة'));
  c.appendChild(el('div','note','اختار الغرفة وحط لينك يوتيوب. الفيديو بيظهر لكل الأعضاء جوه جسم الغرفة، من غير أي لينك في الشات.'));
  var sel = document.createElement('select'); sel.className = 'sel';
  var o0 = el('option'); o0.value = 'public'; o0.textContent = 'الغرفة العامة'; sel.appendChild(o0);
  ROOMS.forEach(function(r){ var o = el('option'); o.value = 'room:' + r.id; o.textContent = r.name; sel.appendChild(o); });
  c.appendChild(sel);
  var inp = el('input'); inp.placeholder = 'لينك يوتيوب'; c.appendChild(inp);
  var st = el('div','note'); c.appendChild(st);
  var run = el('button','btn primary wide','شغّل');
  run.onclick = function(){
    var id = ytId(inp.value);
    if (!id){ native('toast','لينك يوتيوب مش صح'); return; }
    var r = jrpc('room_video_set', JSON.stringify({ p_chat: sel.value, p_video: id, p_title: '', p_thumb: rvThumb(id) }));
    if (!r || !r.ok){ native('toast','مش قادر أشغّل — ' + ((r && r.reason) || 'خطأ')); return; }
    st.textContent = 'اتشغّل — بجرّب التضمين…';
    rvProbe(id, function(code){
      if (code){ st.textContent = 'الفيديو ده مش بيسمح بالتشغيل جوه تطبيقات — اختار غيره'; jsLog('admin probe error ' + code + ' ' + id); }
      else st.textContent = 'تمام — الفيديو شغال في ' + (sel.value === 'public' ? 'الغرفة العامة' : 'الغرفة');
    });
  };
  c.appendChild(run);
  var stop = el('button','btn ghost wide','اقفل');
  stop.onclick = function(){
    var r = jrpc('room_video_clear', JSON.stringify({ p_chat: sel.value }));
    if (r && r.ok){ st.textContent = 'اتقفل'; if (RV.chat === sel.value){ RV.active = false; RV.video = ''; RV.err = 0; } render(); }
    else native('toast','مش قادر أقفل');
  };
  c.appendChild(stop);
  return c;
}
function renderWatch(){ try { rvRepaint(); } catch(e){} }

function render(){
  if (!(MODE === 'member' && (CLI.state === 'active' || CLI.state === 'offline'))){ try { fastPollStop(); } catch(e){} } else { try { fastPollStart(); } catch(e){} }
  if (RADIO.open && !(MODE === 'member' && (CLI.state === 'active' || CLI.state === 'offline'))){ try { closeRadio(); } catch(e){} }
  if (MEMD.open && !(MODE === 'member' && (CLI.state === 'active' || CLI.state === 'offline'))){ try { closeMembers(); } catch(e){} }
  var _act = document.activeElement, _foc = !!(_act && _act.classList && _act.classList.contains('cinp')), _sel = _foc ? _act.selectionStart : 0;
  try {
    var ob = document.querySelector('.bcbar'); if (ob && ob.parentNode) ob.parentNode.removeChild(ob);
    renderInner(); renderChrome();
    var bcb = bcBar();
    if (bcb) document.body.appendChild(bcb);
    try { renderRadioBar(); } catch(e){}
    try { if (RADIO.open) radioPanelFill(); } catch(e){}
    try { if (MEMD.open) memDropFill(); } catch(e){}
    try { renderAnn(); } catch(e){}
    try { renderWatch(); } catch(e){}
    renderDmWindow();
    NEED_RENDER = false;
    if (_foc){ var ni = document.querySelector('.composer .cinp'); if (ni){ try { ni.focus(); ni.setSelectionRange(_sel, _sel); } catch(e){} } }
    var ocNow = '';
    if (MODE === 'member' && (CHAT === 'public' || CHAT.indexOf('room:') === 0 || (CHAT === 'dm' && DM_WITH))) ocNow = curChat();
    if (ocNow !== OPENCHAT){ OPENCHAT = ocNow; try { native('openChat', ocNow); } catch(e){} }
  } catch(e){ showErr((e && e.message ? e.message : e) + ' @render'); }
}

/* ---------- الهيدر والبار السفلي ---------- */
var RULES_CLOSED = false;

function curTitle(){
  if (CHAT === 'admin') return 'الإدارة';
  if (CHAT === 'settings') return 'الإعدادات';
  if (CHAT === 'dm') return DM_WITH ? ('خاص · ' + otherName(DM_WITH)) : 'الخاص';
  if (CHAT.indexOf('room:') === 0){
    for (var i=0;i<ROOMS.length;i++) if ('room:' + ROOMS[i].id === CHAT) return '# ' + ROOMS[i].name;
    return 'غرفة';
  }
  return 'العامة';
}

var AV_PAL = ['#2F80ED','#F2994A','#EB5757','#27AE60','#9B51E0','#00A3A3','#E91E63','#6C5CE7'];
function avatarColor(name){
  var s = String(name || '؟'), h = 0;
  for (var i=0;i<s.length;i++) h = (h*31 + s.charCodeAt(i)) % 100000;
  return AV_PAL[h % AV_PAL.length];
}
function initials(name){ return String(name || '؟').trim().charAt(0); }

function unreadTotal(){
  var n = 0;
  Object.keys(UNREAD).forEach(function(k){ n += (UNREAD[k] || 0); });
  return n;
}

/* ---------- أيقونات SVG ---------- */
var SVGNS = 'http://www.w3.org/2000/svg';
var ICON = {
  mic: ['M12 15a3 3 0 003-3V6a3 3 0 00-6 0v6a3 3 0 003 3z','M19 12a7 7 0 01-14 0','M12 19v3'],
  play: ['M8 5l11 7-11 7V5z'],
  gear: ['M12 15a3 3 0 100-6 3 3 0 000 6z','M19.4 15a1.65 1.65 0 00.33 1.82l.06.06a2 2 0 11-2.83 2.83l-.06-.06a1.65 1.65 0 00-1.82-.33 1.65 1.65 0 00-1 1.51V21a2 2 0 11-4 0v-.09A1.65 1.65 0 008 19.4a1.65 1.65 0 00-1.82.33l-.06.06a2 2 0 11-2.83-2.83l.06-.06a1.65 1.65 0 00.33-1.82 1.65 1.65 0 00-1.51-1H2a2 2 0 110-4h.09A1.65 1.65 0 004.6 8a1.65 1.65 0 00-.33-1.82l-.06-.06a2 2 0 112.83-2.83l.06.06a1.65 1.65 0 001.82.33H9a1.65 1.65 0 001-1.51V2a2 2 0 114 0v.09a1.65 1.65 0 001 1.51 1.65 1.65 0 001.82-.33l.06-.06a2 2 0 112.83 2.83l-.06.06a1.65 1.65 0 00-.33 1.82V9a1.65 1.65 0 001.51 1H22a2 2 0 110 4h-.09a1.65 1.65 0 00-1.51 1z'],
  bell: ['M18 8A6 6 0 006 8c0 7-3 9-3 9h18s-3-2-3-9','M13.73 21a2 2 0 01-3.46 0'],
  inbox: ['M22 12h-6l-2 3h-4l-2-3H2','M5.45 5.11L2 12v6a2 2 0 002 2h16a2 2 0 002-2v-6l-3.45-6.89A2 2 0 0016.76 4H7.24a2 2 0 00-1.79 1.11z'],
  mail: ['M4 4h16a2 2 0 012 2v12a2 2 0 01-2 2H4a2 2 0 01-2-2V6a2 2 0 012-2z','M22 6l-10 7L2 6'],
  users: ['M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2','M9 11a4 4 0 100-8 4 4 0 000 8z','M23 21v-2a4 4 0 00-3-3.87','M16 3.13a4 4 0 010 7.75'],
  hash: ['M4 9h16','M4 15h16','M10 3L8 21','M16 3l-2 18'],
  sliders: ['M4 21v-7','M4 10V3','M12 21v-9','M12 8V3','M20 21v-5','M20 12V3','M1 14h6','M9 8h6','M17 16h6'],
  play: ['fM8 5v14l11-7z'],
  pause: ['fM7 5h3.2v14H7z','fM13.8 5H17v14h-3.2z'],
  send: ['M22 2L11 13','M22 2l-7 20-4-9-9-4 20-7z']
};
function svgEl(paths, size, width){
  var s = document.createElementNS(SVGNS, 'svg');
  s.setAttribute('viewBox','0 0 24 24');
  s.setAttribute('width', size || 20); s.setAttribute('height', size || 20);
  s.setAttribute('fill','none'); s.setAttribute('stroke','currentColor');
  s.setAttribute('stroke-width', width || 1.7);
  s.setAttribute('stroke-linecap','round'); s.setAttribute('stroke-linejoin','round');
  (paths || []).forEach(function(d){
    var e = document.createElementNS(SVGNS, 'path');
    if (d.charAt(0) === 'f'){ e.setAttribute('d', d.slice(1)); e.setAttribute('fill','currentColor'); e.setAttribute('stroke','none'); }
    else e.setAttribute('d', d);
    s.appendChild(e);
  });
  return s;
}


/* ---------- فلتر الصور على الجهاز (NSFWJS) ---------- */
var NSFW = { model:null, loading:false };
var NSFW_BASES = ['file:///android_asset/nsfw/', '../nsfw/', 'nsfw/'];

function nsfwXhr(url, bin){
  return new Promise(function(res, rej){
    var x = new XMLHttpRequest();
    x.open('GET', url, true);
    if (bin) x.responseType = 'arraybuffer';
    x.onload = function(){ (x.status === 200 || x.status === 0) ? res(x.response) : rej(new Error('http ' + x.status)); };
    x.onerror = function(){ rej(new Error('net')); };
    x.send();
  });
}

function nsfwHandler(base){
  return { load: async function(){
    var m = JSON.parse(await nsfwXhr(base + 'model.json'));
    var wm = m.weightsManifest[0];
    var bufs = [], total = 0, i;
    for (i = 0; i < wm.paths.length; i++){
      var b = new Uint8Array(await nsfwXhr(base + wm.paths[i], true));
      bufs.push(b); total += b.length;
    }
    var all = new Uint8Array(total), off = 0;
    bufs.forEach(function(b){ all.set(b, off); off += b.length; });
    return { modelTopology: m.modelTopology, weightSpecs: wm.weights, weightData: all.buffer };
  }};
}

async function nsfwLoad(){
  if (NSFW.model) return NSFW.model;
  if (NSFW.loading){
    for (var w = 0; w < 80 && !NSFW.model; w++) await new Promise(function(r){ setTimeout(r, 100); });
    if (NSFW.model) return NSFW.model;
    throw new Error('busy');
  }
  for (var w2 = 0; w2 < 40 && (typeof nsfwjs === 'undefined' || typeof tf === 'undefined'); w2++)
    await new Promise(function(r){ setTimeout(r, 100); });
  if (typeof nsfwjs === 'undefined' || typeof tf === 'undefined') throw new Error('lib');
  NSFW.loading = true;
  var last = null;
  var bases = (window.__NSFW_BASE ? [window.__NSFW_BASE] : []).concat(NSFW_BASES);
  for (var i = 0; i < bases.length && !NSFW.model; i++){
    try { NSFW.model = await nsfwjs.load(nsfwHandler(bases[i]), { size: 299 }); }
    catch(e){ last = e; }
  }
  NSFW.loading = false;
  if (!NSFW.model) throw (last || new Error('load'));
  return NSFW.model;
}

function nsfwCanvas(dataUrl){
  return new Promise(function(res, rej){
    var im = new Image();
    im.onload = function(){
      var c = document.createElement('canvas');
      c.width = 299; c.height = 299;
      c.getContext('2d').drawImage(im, 0, 0, 299, 299);
      res(c);
    };
    im.onerror = function(){ rej(new Error('img')); };
    im.src = dataUrl;
  });
}

async function nsfwScore(dataUrl){
  var model = await nsfwLoad();
  var canvas = await nsfwCanvas(dataUrl);
  var preds = await model.classify(canvas, 5);
  var bad = 0;
  preds.forEach(function(p){
    var n = String(p.className || '').toLowerCase();
    if (n === 'porn' || n === 'hentai' || n === 'sexy') bad += p.probability;
  });
  return bad;
}

async function nsfwGuard(data, chat){
  try {
    native('toast', 'بنتأكد من الصورة…');
    var sc = await nsfwScore(data);
    if (sc > 0.6){ native('toast', 'الصورة مرفوضة — مش مسموح بصور زي دي'); return; }
  } catch(err){
    jsLog('nsfw skip: ' + (err && err.message ? err.message : err));
  }
  native('sendImage', data, '', chat);
}

function renderChrome(){
  var activeNow = (MODE === 'member' && (CLI.state === 'active' || CLI.state === 'offline'));
  document.body.classList.remove('dark'); if (THEME === 'dark') document.body.classList.add('dark');
  var top = document.getElementById('topbar');
  var bot = document.getElementById('bottombar');
  if (!top || !bot) return;
  top.innerHTML = ''; bot.innerHTML = '';
  var active = (MODE === 'member' && (CLI.state === 'active' || CLI.state === 'offline'));
  var cst = jparse(native('cloudStatus'), {}) || {};
  var reqs = cst.pending_requests || 0;

  var bar = el('div','appbar');
  var bw = el('div','brandwrap');
  bw.appendChild(el('div','brand','Ftn'));
  bw.appendChild(el('div','brandsub','fabric'));
  bar.appendChild(bw);
  top.appendChild(bar);

  if (!active) return;

  var row = el('div','iconrow');
  function icon(label, glyph, on, badge){
    var b = el('button','ibtn');
    var g = el('div','iglyph');
    g.appendChild(svgEl(ICON[glyph] || ICON.hash, 19));
    if (badge) g.appendChild(el('span','idot', String(badge)));
    b.appendChild(g);
    b.appendChild(el('div','ilabel', label));
    b.onclick = on;
    row.appendChild(b);
  }
  icon('غرف', 'hash', function(){ roomsSheet(); });
  icon('أعضاء', 'users', function(){ toggleMembers(); });
  icon('خاص', 'mail', function(){ CHAT = 'dm'; DM_WITH = 0; render(); }, unreadTotal());
  icon('راديو', 'play', function(){ toggleRadio(); });
  icon('إعدادات', 'gear', function(){ CHAT = 'settings'; DM_WITH = 0; render(); }, (isAdminU() ? (HOST.pending || []).length : 0));
  top.appendChild(row);

  var bb = el('div','bottombar');
  var playing = !!(BC && BC.playing && BC.url);
  var pl = el('div','player');
  var pb = el('button','pbtn');
  pb.appendChild(svgEl(playing ? ICON.pause : ICON.play, 15));
  pb.onclick = function(){
    if (!playing){
      if (can('broadcast')){ CHAT = 'admin'; DM_WITH = 0; render(); native('toast','اختار ملف وابدأ البث'); }
      else native('toast','مفيش بث شغال');
      return;
    }
    if (can('broadcast')) native('stopBroadcast');
    else {
      var mm = document.getElementById('bcMedia');
      if (mm){ try { if (mm.paused) mm.play(); else mm.pause(); } catch(e){} }
    }
  };
  pl.appendChild(pb);
  var pt = el('div','ptext');
  var ptt = el('div','ptitle');
  if (playing){
    ptt.appendChild(el('span','', (BC.kind === 'video' ? '🎬 ' : '🎵 ') + (BC.title || 'بث مباشر')));
  } else {
    var hdot = null;
    if (MODE === 'member'){
      if (CHAT === 'dm' && DM_WITH) hdot = onlineOf(DM_WITH);
      else if (CHAT === 'public' || CHAT.indexOf('room:') === 0) hdot = onlineCount() > 0;
    }
    if (hdot !== null) ptt.appendChild(pdot(hdot, true, (CHAT === 'dm' && DM_WITH) ? DM_WITH : 0));
    ptt.appendChild(el('span','', 'Ftn · ' + curTitle()));
  }
  pt.appendChild(ptt);
  var psubTxt = playing ? (fmtSec(bcPos()) + ' · بث مشترك') : 'مفيش بث شغال';
  if (!playing && MODE === 'member' && (CHAT === 'public' || CHAT.indexOf('room:') === 0 || (CHAT === 'dm' && DM_WITH))){
    var tnames = typingNames(curChat()).filter(function(id){ return id !== myId(); });
    if (tnames.length) psubTxt = tnames.length === 1 ? (otherName(tnames[0]) + ' بيكتب…') : (tnames.length + ' بيكتبوا…');
    else psubTxt = onlineCount() + ' متصل دلوقتي';
    armTypingRender();
  }
  var psubEl = el('div','psub', psubTxt); psubEl.id = 'psubtxt'; pt.appendChild(psubEl);
  pl.appendChild(pt);
  bb.appendChild(pl);

  var icons = el('div','bicons');
  function bicon(label, glyph, on){
    var b = el('button','bbtn');
    var bg = el('div','bglyph');
    bg.appendChild(svgEl(ICON[glyph] || ICON.hash, 18));
    b.appendChild(bg);
    b.appendChild(el('div','blabel', label));
    b.onclick = on;
    icons.appendChild(b);
  }
  bicon('الغرف', 'hash', function(){ roomsSheet(); });
  bicon('المتصلين', 'users', function(){ membersSheet(); });
  bicon('الأصدقاء', 'mail', function(){ CHAT = 'dm'; DM_WITH = 0; render(); });
  bicon('الخيارات', 'sliders', function(){ optionsSheet(); });
  bb.appendChild(icons);
  bot.appendChild(bb);
}

var DRAWER = { tab:'rooms', q:'' };
function roomsSheet(){ DRAWER.tab = 'rooms'; drawer(); }
function membersSheet(){ DRAWER.tab = 'members'; drawer(); }
function drawer(){
  var old = document.getElementById('drawer'); if (old && old.parentNode) old.parentNode.removeChild(old);
  var ov = el('div','ov drawer-ov'); ov.id = 'drawer';
  ov.onclick = function(e){ if (e.target === ov) closeDrawer(); };
  var pan = el('div','drawer');

  var head = el('div','drawer-head');
  head.appendChild(el('div','drawer-title','التنقل'));
  var x = el('button','drawer-x','✕');
  x.onclick = closeDrawer;
  head.appendChild(x);
  pan.appendChild(head);

  var tabs = el('div','drawer-tabs');
  [['rooms','الغرف'],['members','الأعضاء']].forEach(function(t){
    var b = el('button', DRAWER.tab === t[0] ? 'dtab on' : 'dtab', t[1]);
    b.onclick = function(){ DRAWER.tab = t[0]; drawer(); };
    tabs.appendChild(b);
  });
  pan.appendChild(tabs);

  var inp = el('input','dsearch');
  inp.placeholder = DRAWER.tab === 'rooms' ? 'دوّر على غرفة…' : 'دوّر على عضو…';
  inp.value = DRAWER.q || '';
  inp.oninput = function(){ DRAWER.q = inp.value; fillDrawer(list); };
  pan.appendChild(inp);

  var list = el('div','dlist');
  fillDrawer(list);
  pan.appendChild(list);
  ov.appendChild(pan);
  document.body.appendChild(ov);

  function fillDrawer(box){
    box.innerHTML = '';
    var q = (DRAWER.q || '').trim();
    if (DRAWER.tab === 'rooms'){
      var pub = { id:0, name:'العامة', private:false, members: MEMBERS.length, isPublic:true };
      var all = [pub].concat(ROOMS);
      all.filter(function(r){ return !q || r.name.indexOf(q) >= 0; }).forEach(function(r){
        var cur = (r.isPublic && CHAT === 'public') || (!r.isPublic && CHAT === 'room:' + r.id);
        var card = el('div','roomcard' + (cur ? ' cur' : ''));
        var ic = el('div','roomicon', r.isPublic ? '#' : '#');
        card.appendChild(ic);
        var mid = el('div','roommid');
        mid.appendChild(el('div','roomname', r.name + (r.private ? ' · خاصة' : '')));
        var cnt = (r.members === undefined || r.members === null) ? '' : (' · ' + r.members + ' عضو');
        mid.appendChild(el('div','roomsub', (cur ? 'إنت هنا' : 'اضغط للدخول') + cnt));
        card.appendChild(mid);
        var go = el('button','roomgo', cur ? 'مفتوحة' : 'دخول');
        go.onclick = function(){ closeDrawer(); if (r.isPublic){ CHAT = 'public'; } else { CHAT = 'room:' + r.id; } DM_WITH = 0; render(); };
        card.appendChild(go);
        box.appendChild(card);
      });
      var lb2 = el('button','btn ghost wide','🏆 الأكثر نشاطًا');
      lb2.onclick = function(){ closeDrawer(); leaderboardSheet(); };
      box.appendChild(lb2);
      if (can('rooms')){
        var add = el('button','btn ghost wide','+ غرفة جديدة');
        add.onclick = function(){ closeDrawer(); CHAT = 'admin'; DM_WITH = 0; render(); };
        box.appendChild(add);
      }
      if (!box.children.length) box.appendChild(el('div','note center','مفيش نتايج.'));
    } else {
      MEMBERS.filter(function(m){ return !q || m.name.indexOf(q) >= 0; }).forEach(function(m){
        var row = el('div','dmem');
        var av = el('div','avatar', initials(m.name));
        av.style.background = avatarColor(m.name);
        row.appendChild(av);
        var mm = el('div','li-main');
        var tt = el('div','li-title');
        tt.appendChild(pdot(onlineOf(m.id), false, m.id));
        tt.appendChild(el('span','', m.name));
        mm.appendChild(tt);
        var tag = m.role === 'admin' ? 'أدمن' : (m.role === 'moderator' ? 'مشرف' : 'عضو');
        mm.appendChild(el('div','li-sub', tag + (m.id === myId() ? ' · إنت' : '')));
        row.appendChild(mm);
        if (m.id !== myId()){
          var ch = el('button','chip','محادثة');
          ch.onclick = function(){ closeDrawer(); openDm(m.id); };
          row.appendChild(ch);
        }
        box.appendChild(row);
      });
      if (!box.children.length) box.appendChild(el('div','note center','مفيش نتايج.'));
    }
  }
}
function closeDrawer(){
  var d = document.getElementById('drawer'); if (d && d.parentNode) d.parentNode.removeChild(d);
}

/* قايمة الأعضاء: dropdown صغيرة على اليمين — مش بتغطي صندوق اليوتيوب */
var MEMD = { open:false };
function memDropEl(){ return document.getElementById('memDrop'); }
function memDropBottom(){
  var lim = window.innerHeight - 64;                 /* فوق الشريط السفلي */
  var d = document.getElementById('rvdock');
  if (d){                                            /* صندوق اليوتيوب: القايمة تقف فوقه بالظبط */
    var r = d.getBoundingClientRect();
    if (r.height > 4 && r.top > 80) lim = Math.min(lim, r.top);
  }
  return lim;
}
function closeMembers(){
  var b = document.getElementById('memDropBd'); if (b && b.parentNode) b.parentNode.removeChild(b);
  var m = memDropEl(); if (m && m.parentNode) m.parentNode.removeChild(m);
  MEMD.open = false;
  try { document.body.classList.remove('memdrop-open'); } catch(e){}
}
function toggleMembers(){
  if (MEMD.open && memDropEl()) closeMembers();
  else memDrop();
}
function memDrop(){
  if (MEMD.open && memDropEl()) return;              /* نسخة واحدة بس */
  closeMembers();
  try { closeRadio(); } catch(e){}                   /* مفيش قايمتين مفتوحين مع بعض */
  try { closeDrawer(); } catch(e){}
  MEMD.open = true;
  try { document.body.classList.add('memdrop-open'); } catch(e){}
  var bd = el('div','memdrop-bd'); bd.id = 'memDropBd';
  bd.onclick = function(e){ if (e) e.stopPropagation(); closeMembers(); };
  document.body.appendChild(bd);
  var top = 96;
  var row = document.querySelector('#topbar .iconrow');
  if (row){ var rr = row.getBoundingClientRect(); if (rr.bottom > 40) top = Math.round(rr.bottom) + 6; }
  var box = el('div','memdrop'); box.id = 'memDrop';
  box.style.top = top + 'px';
  box.style.maxHeight = Math.max(120, Math.round(memDropBottom() - top - 8)) + 'px';
  var head = el('div','memdrop-head');
  head.appendChild(el('div','memdrop-title','الأعضاء (' + MEMBERS.length + ')'));
  var x = el('button','memdrop-x','✕');
  x.setAttribute('aria-label','اقفل القايمة');
  x.onclick = function(ev){ if (ev && ev.stopPropagation) ev.stopPropagation(); closeMembers(); };
  head.appendChild(x);
  box.appendChild(head);
  var list = el('div','memdrop-list'); list.id = 'memDropList';
  box.appendChild(list);
  document.body.appendChild(box);
  memDropFill();
}
function memDropFill(){
  var list = document.getElementById('memDropList'); if (!list) return;
  list.innerHTML = '';
  if (!MEMBERS.length){ list.appendChild(el('div','note center','لسه مفيش أعضاء.')); return; }
  MEMBERS.forEach(function(m){
    var r = el('div','mrow');
    var av = el('div','avatar', initials(m.name));
    av.style.background = avatarColor(m.name);
    r.appendChild(av);
    var nm = el('div','mname', m.name + (m.id === myId() ? ' · إنت' : ''));
    r.appendChild(nm);
    var rbb = roleBadge(m.role); if (rbb) r.appendChild(rbb);
    var on = onlineOf(m.id);
    var st = el('div','mstat' + (on ? ' on' : ''), m.role === 'admin' ? (on ? 'أدمن · متصل' : 'أدمن') : (on ? 'متصل' : 'مش متصل'));
    r.appendChild(st);
    r.onclick = function(){
      closeMembers();
      if (m.id !== myId()) openDm(m.id);
    };
    list.appendChild(r);
  });
}
function memDropFix(){
  var box = memDropEl(); if (!box) return;
  var top = parseFloat(box.style.top) || 96;
  box.style.maxHeight = Math.max(120, Math.round(memDropBottom() - top - 8)) + 'px';
}
try { window.addEventListener('resize', memDropFix); } catch(e){}

function membersSheet(){
  var rows = [];
  MEMBERS.forEach(function(m){
    if (m.id === myId()) return;
    var tag = m.role === 'admin' ? ' 👑' : (m.role === 'moderator' ? ' ⭐' : '');
    rows.push({ label: m.name + tag, dot: onlineOf(m.id), on: function(){ memberSheet(m); } });
  });
  if (!rows.length) rows.push({ label: 'لسه مفيش أعضاء تانيين', on: function(){} });
  sheet('الأعضاء (' + MEMBERS.length + ')', rows);
}

function notifSheet(){
  var rows = [];
  if (UNREAD['public']) rows.push({ label: 'العامة · ' + UNREAD['public'] + ' جديد', on: function(){ UNREAD['public'] = 0; CHAT = 'public'; render(); } });
  ROOMS.forEach(function(r){
    var k = 'room:' + r.id;
    if (UNREAD[k]) rows.push({ label: '# ' + r.name + ' · ' + UNREAD[k] + ' جديد', on: function(){ UNREAD[k] = 0; CHAT = k; render(); } });
  });
  if (!rows.length) rows.push({ label: 'مفيش إشعارات جديدة', on: function(){} });
  sheet('الإشعارات', rows);
}

function leaderboardSheet(){
  var rows = jparse(native('leaderboard'), []) || [];
  var ov = el('div','ov');
  var sh = el('div','sheet');
  sh.appendChild(el('div','sheet-title','الأكثر نشاطًا'));
  if (!rows.length){ sh.appendChild(el('div','note center','لسه مفيش بيانات.')); }
  rows.forEach(function(r, i){
    var row = el('div','lrow');
    row.appendChild(el('div','lrank', String(i + 1)));
    var av = el('div','avatar', initials(r.name));
    av.style.background = avatarColor(r.name);
    row.appendChild(av);
    var mid = el('div','li-main');
    mid.appendChild(el('div','li-title', r.name));
    mid.appendChild(el('div','li-sub', 'مستوى ' + (r.level || 1) + ' · ' + (r.points || 0) + ' نقطة'));
    row.appendChild(mid);
    sh.appendChild(row);
  });
  var c = el('button','sheet-row cancel','إغلاق');
  c.onclick = closeSheet;
  sh.appendChild(c);
  ov.appendChild(sh);
  ov.onclick = function(e){ if (e.target === ov) closeSheet(); };
  document.body.appendChild(ov);
}

function optionsSheet(){
  var rows = [];
  if (isStaff()) rows.push({ label: 'لوحة الإدارة', on: function(){ CHAT = 'admin'; DM_WITH = 0; try { native('refreshAdmin'); } catch(e){} render(); } });
  rows.push({ label: 'الإعدادات', on: function(){ CHAT = 'settings'; render(); } });
  rows.push({ label: 'الغرف', on: function(){ roomsSheet(); } });
  sheet('الخيارات', rows);
}

/* ---------- صوت الإشعارات: نغمة الاسم + ضحكة المنشن ---------- */
function normAr(s){
  return (s || '').replace(/[\u0640\u064B-\u0652\u0670\u06D6-\u06ED]/g, '')
    .replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/_/g, ' ')
    .replace(/\s+/g, ' ').trim().toLowerCase();
}
function mentionsMe(txt){
  var me = normAr(NAME);
  if (!me || !txt) return false;
  var t = normAr(txt);
  var names = [me, me.indexOf(' ') > 0 ? me.substring(0, me.indexOf(' ')) : me];
  var i = t.indexOf('@');
  while (i >= 0){
    var rest = t.substring(i + 1).replace(/^\s+/, '');
    for (var k = 0; k < names.length; k++){
      var n = names[k];
      if (!n || rest.indexOf(n) !== 0) continue;
      var after = rest.charAt(n.length);
      if (!after || !/[A-Za-z\u0621-\u064A0-9]/.test(after)) return true;
    }
    i = t.indexOf('@', i + 1);
  }
  return false;
}
function mtextEl(txt){
  var d = el('div','mtext');
  var s = txt || '';
  var re = /(@[\u0621-\u064Aa-zA-Z0-9_]+)/g, last = 0, m;
  while ((m = re.exec(s))){
    if (m.index > last) d.appendChild(document.createTextNode(s.slice(last, m.index)));
    d.appendChild(el('span','mn', m[0]));
    last = m.index + m[0].length;
  }
  if (last < s.length) d.appendChild(document.createTextNode(s.slice(last)));
  if (!d.childNodes.length) d.textContent = s;
  return d;
}
function soundCard(){
  var c = el('div','card');
  c.appendChild(el('div','pname','صوت الإشعارات'));
  if (!hasNative('ttsState')){ c.appendChild(el('div','note','حدّث التطبيق عشان الخصائص دي تشتغل.')); return c; }
  var st = jparse(native('ttsState'), {}) || {};
  var noAr = (st.failed === true) || (st.ready === true && !st.arabic);
  var ss = jparse(native('soundState'), {}) || {};
  [['chat','أصوات الدردشة'],['dm','أصوات الرسايل الخاصة'],['notif','أصوات الإشعارات'],['name','صوت اسمك في الخاص'],['mention','ضحكة المنشن']].forEach(function(o){
    var on = (o[0] === 'name') ? (st.on === true) : (ss[o[0]] === true);
    var b = el('button','btn' + (on ? ' primary' : ''), o[1] + ': ' + (on ? 'مفعّل' : 'مقفول'));
    b.onclick = function(){
      if (o[0] === 'name'){ native('ttsSet', !on, st.voice || ''); }
      else native('soundSet', o[0], !on);
      setTimeout(function(){ render(); }, 400);
    };
    c.appendChild(b);
  });
  c.appendChild(el('div','note','لما تيجي رسالة خاصة، بينطق «عندك رسالة يا ' + (st.name || '—') + '» بدل الرنة، والإشعار يبقى صامت.'));
  if (noAr){
    c.appendChild(el('div','note','مفيش صوت عربي على الجهاز — الإشعار هيرن عادي. تقدر تنزّل صوت عربي من إعدادات الجهاز (النطق).'));
  } else if (st.voices && st.voices.length){
    c.appendChild(el('div','note','الصوت:'));
    st.voices.forEach(function(v){
      var lbl = v.label + (v.gender ? ' (' + v.gender + ')' : '') + (v.name === st.voice ? ' ✓' : '');
      var vb = el('button','btn ghost', lbl);
      vb.onclick = function(){ native('ttsSet', true, v.name); native('ttsTry'); setTimeout(function(){ render(); }, 700); };
      c.appendChild(vb);
    });
  }
  var tryb = el('button','btn', 'جرّب الصوت');
  tryb.onclick = function(){ native('ttsTry'); native('toast','بيجرّب الصوت…'); };
  c.appendChild(tryb);

  c.appendChild(el('div','note','لو حد كتب @' + (st.name || 'اسمك') + ' في الشات، بتسمع ضحكة كرتونية قصيرة.'));
  var mtry = el('button','btn ghost', 'جرّب الضحكة');
  mtry.onclick = function(){ native('mentionTry'); };
  c.appendChild(mtry);
  return c;
}

/* الإعدادات */
function renderSettings(v){
  v.appendChild(coinsCard());
  var th = el('div','card');
  th.appendChild(el('div','pname','الشكل'));
  th.appendChild(el('div','note','اختار ثيم التطبيق.'));
  var row = el('div','li-actions');
  var cur = themeGet();
  var bl = el('button','chip' + (cur === 'light' ? ' ok' : ''), 'فاتح');
  bl.onclick = function(){ setTheme('light'); };
  var bn = el('button','chip' + (cur === 'dark' ? ' ok' : ''), 'غامق');
  bn.onclick = function(){ setTheme('dark'); };
  var ba = el('button','chip' + (cur === 'auto' ? ' ok' : ''), 'تلقائي');
  ba.onclick = function(){ setTheme('auto'); };
  row.appendChild(bl); row.appendChild(bn); row.appendChild(ba);
  th.appendChild(row);
  v.appendChild(th);
  var c = el('div','card');
  c.appendChild(el('div','pname','الإعدادات'));
  c.appendChild(el('div','note','الاسم: ' + (NAME || '—')));
  c.appendChild(svcLine());
  var dbtn = el('button','btn ghost','التشخيص');
  var dbox2 = el('div','note');
  dbox2.style.display = 'none'; dbox2.style.direction = 'ltr'; dbox2.style.textAlign = 'left'; dbox2.style.fontSize = '11px';
  dbtn.onclick = function(){
    if (dbox2.style.display === 'none'){
      dbox2.textContent = membersDiag().textContent;
      dbox2.style.display = 'block';
    } else dbox2.style.display = 'none';
  };
  c.appendChild(dbtn); c.appendChild(dbox2);
  var tb = el('button','btn','اختبر الاتصال بالسيرفر');
  var out = el('div','note'); out.style.whiteSpace = 'pre-wrap'; out.style.direction = 'ltr'; out.style.textAlign = 'left';
  tb.onclick = function(){ out.textContent = 'بختبر…'; native('cloudTest'); };
  c.appendChild(tb); c.appendChild(out);
  var dg = el('button','btn ghost','اعرض آخر المحاولات');
  var dbox = el('div','note'); dbox.style.whiteSpace = 'pre-wrap'; dbox.style.direction = 'ltr'; dbox.style.textAlign = 'left';
  dg.onclick = function(){ var t = native('diagText'); dbox.textContent = (t && t.length) ? t : 'فاضي'; };
  c.appendChild(dg); c.appendChild(dbox);

  var nn = el('input'); nn.placeholder = 'اسم جديد';
  var nb = el('button','btn primary','غيّر الاسم');
  nb.onclick = function(){
    var v2 = cleanName(nn.value);
    if (!v2 || v2.length < 2){ native('toast','اكتب اسم من حرفين على الأقل'); return; }
    native('changeName', v2);
  };
  c.appendChild(nn); c.appendChild(nb);

  var po = el('input'); po.type = 'password'; po.placeholder = 'الباسورد الحالي';
  var pn = el('input'); pn.type = 'password'; pn.placeholder = 'الباسورد الجديد (٦ حروف على الأقل)';
  var pb = el('button','btn primary','غيّر الباسورد');
  pb.onclick = function(){
    if ((pn.value || '').length < 6){ native('toast','الباسورد الجديد ٦ حروف على الأقل'); return; }
    native('changePassword', po.value || '', pn.value || '');
  };
  c.appendChild(po); c.appendChild(pn); c.appendChild(pb);
  var chg = el('div','note'); chg.id = 'chgstatus'; c.appendChild(chg);
  var thc = el('div','card');
  thc.appendChild(el('div','pname','المظهر'));
  var thRow = el('div','sel');
  [['light','فاتح'],['dark','داكن']].forEach(function(o){
    var b = el('button', THEME === o[0] ? 'btn primary' : 'btn', o[1]);
    b.onclick = function(){ setTheme(o[0]); };
    thRow.appendChild(b);
  });
  thc.appendChild(thRow);
  thc.appendChild(el('div','note','الثيم بيتحفظ على الجهاز.'));
  c.appendChild(thc);
  c.appendChild(soundCard());

  var isAdmin2 = native('isAdmin') === true || native('isAdmin') === 'true';
  if (isAdmin2){
    var hid = native('isHidden') === true || native('isHidden') === 'true';
    var hb = el('button','btn', hid ? 'الوضع المخفي: مفعّل (مش ببان للأعضاء)' : 'الوضع المخفي: مقفول');
    hb.onclick = function(){ native('setHidden', !hid); setTimeout(function(){ render(); }, 400); };
    c.appendChild(hb);

    var wc = el('div','card');
    wc.appendChild(el('div','pname','رسالة الترحيب'));
    wc.appendChild(el('div','note','النص ده بيظهر للعضو أول ما يدخل، وكمان كرسالة نظام في الشات العام.'));
    var wt = el('textarea'); wt.rows = 6;
    wt.value = WELCOME.text || (native('welcomeText') || '') || WELCOME_DEFAULT;
    wc.appendChild(wt);
    var wsv = el('button','btn primary','حفظ نص الترحيب');
    wsv.onclick = function(){
      var v2 = (wt.value || '').trim();
      if (!v2){ native('toast','اكتب نص الترحيب'); return; }
      if (!hasNative('setWelcome')){ needUpdate(); return; }
      native('setWelcome', wt.value);
      native('toast','بيتحفظ…');
    };
    wc.appendChild(wsv);
    var wsend = el('button','btn','ابعت الترحيب في الشات دلوقتي');
    wsend.onclick = function(){
      if (!hasNative('sendWelcome')){ needUpdate(); return; }
      native('sendWelcome');
      native('toast','بيبعت…');
    };
    wc.appendChild(wsend);
    c.appendChild(wc);
  }
  var ui = jparse(native('updateInfo'), {}) || {};
  c.appendChild(el('div','note','الإصدار الحالي: ' + (verTxt() || '—')));
  var uii = jparse(native('uiInfo'), {}) || {};
  c.appendChild(el('div','note','الواجهة: نسخة ' + (uii.version || 0) + ' — ' + (uii.source === 'server' ? 'من السيرفر' : 'من داخل التطبيق')));
  if (ui.latest && ui.latest > ui.current){
    var upc = el('div','card');
    upc.appendChild(el('div','pname','تحديث جديد (' + (ui.versionName || ui.latest) + ')'));
    var ub = el('button','btn primary','نزّل وثبّت');
    var ustatus = el('div','note','');
    var ubar = el('div','upbar'); ubar.style.display = 'none';
    var ufill = el('div','upfill'); ubar.appendChild(ufill);
    var uactions = el('div','li-actions'); uactions.style.display = 'none';
    ub.onclick = function(){
      ustatus.textContent = 'بننزل… 0%';
      ubar.style.display = 'block'; ufill.style.width = '0%';
      uactions.style.display = 'none';
      native('installUpdate');
    };
    upc.appendChild(ub); upc.appendChild(ubar); upc.appendChild(ustatus); upc.appendChild(uactions);
    c.appendChild(upc);
  } else {
    c.appendChild(el('div','note','مفيش تحديث — إنت على آخر نسخة.'));
  }
  var uchk = el('button','btn ghost','اتأكد من التحديث');
  uchk.onclick = function(){ checkUpd(true); render(); };
  c.appendChild(uchk);
  var ru = el('button','btn ghost','حمّل الواجهة من السيرفر من الأول');
  ru.onclick = function(){ native('resetUi'); };
  c.appendChild(ru);

  var out2 = el('button','btn warn','اقفل الجلسة واخرج');
  out2.onclick = function(){ native('leave'); CLI.state = 'left'; CHAT = 'public'; render(); };
  c.appendChild(out2);
  v.appendChild(c);
}

/* زرار الرجوع بتاع الأندرويد */
window.hardwareBack = function(){
  if (MEMD.open || memDropEl()){ closeMembers(); return true; }
  if (RADIO.open || radioPanelEl()){ closeRadio(); return true; }
  if (MODE === 'member' && CLI.state === 'active'){
    if (CHAT === 'settings' || CHAT === 'admin' || (CHAT === 'dm' && DM_WITH)){ CHAT = 'public'; DM_WITH = 0; render(); return true; }
  }
  if (MODE === 'member' && CLI.state !== 'active'){ CLI.state = 'idle'; native('leave'); MODE = ''; render(); return true; }
  return false;
};
function renderInner(){
  var prevY = window.scrollY || document.documentElement.scrollTop || 0;
  var prevH = document.body.scrollHeight;
  var atBottom = (window.innerHeight + prevY) >= (prevH - 160);
  var isChat = (MODE === 'member' && CHAT !== 'settings' && CHAT !== 'admin');
  var opened = (curChat() !== LAST_CHAT);
  renderInner0();
  if (isChat){
    var h = document.body.scrollHeight;
    if (opened){ LAST_CHAT = curChat(); try { window.scrollTo(0, h); } catch(e){} }
    else if (atBottom || prevH <= 1){ try { window.scrollTo(0, h); } catch(e){} }
    else { try { window.scrollTo(0, Math.max(0, prevY + (h - prevH))); } catch(e){} }
  }
}
function renderInner0(){
  var right = '';
  if (MODE === 'host') right = HOST.running ? 'السيرفر شغال' : 'السيرفر مقفول';
  else if (MODE === 'member') right = ({active:'متصل', connecting:'بيتصل', pending:'مستني موافقة', offline:'النت فصل', denied:'مرفوض', kicked:'اتشلت', left:'خرجت', idle:'مش متصل'})[CLI.state] || 'مش متصل';
  var hr0 = $('hdrRight'); if (hr0) hr0.textContent = right;
  var v = $('view'); v.innerHTML = '';
  if (!(MODE === 'member' && (CHAT === 'public' || CHAT.indexOf('room:') === 0 || (CHAT === 'dm' && DM_WITH)))){ var oldC0 = document.querySelector('.composer'); if (oldC0) oldC0.remove(); }
  if (!MODE) return renderWelcome(v);
  if (MODE !== 'member') return renderWelcome(v);   // مفيش وضع هوست في النسخة دي
  return renderMember(v);
}

/* ---------- أول تشغيل ---------- */
function renderWelcome(v){
  var cloud = true;   // النسخة دي سحابة بس
  var c = el('div','card');
  c.appendChild(el('div','pname','Ftn'));
  c.appendChild(el('div','pnamesub','fabric'));
  c.appendChild(el('div','note','الإصدار ' + (verTxt() || '—')));
  var inp = el('input'); inp.className = 'fld'; inp.placeholder = 'اسمك'; inp.value = NAME;
  var fName = el('div','field'); fName.appendChild(inp); c.appendChild(fName);

  if (cloud){
    var wm = WELCOME_MODE || 'login';
    var pass = el('input'); pass.className = 'fld'; pass.type = 'password'; pass.placeholder = 'الباسورد (٦ حروف على الأقل)';
    var fPass = el('div','field has-eye');
    fPass.appendChild(pass);
    var eye = el('button','eyebtn','👁');
    eye.type = 'button';
    eye.onclick = function(ev){ if (ev && ev.preventDefault) ev.preventDefault(); var sh = pass.type === 'password'; pass.type = sh ? 'text' : 'password'; eye.textContent = sh ? '🙈' : '👁'; try { pass.focus(); } catch(e){} };
    fPass.appendChild(eye);
    c.appendChild(fPass);
    try {
      inp.addEventListener('focus', function(){ setTimeout(function(){ try { inp.scrollIntoView({ block:'center', behavior:'smooth' }); } catch(e){} }, 320); });
      pass.addEventListener('focus', function(){ setTimeout(function(){ try { pass.scrollIntoView({ block:'center', behavior:'smooth' }); } catch(e){} }, 320); });
    } catch(e){}
    c.appendChild(el('div','note','اكتب اسمك وباسورد ٦ حروف على الأقل. الباسورد بيتخزن مشفّر، ومحتاجه عشان تدخل من أي جهاز تاني.'));

    var st = el('div','note'); st.id = 'joinstatus';

    function say(msg){
      var el2 = document.getElementById('joinstatus');
      if (el2){ el2.textContent = msg; el2.style.fontSize = '15px'; el2.style.fontWeight = '700'; el2.style.color = '#FFCC66'; }
      native('toast', msg);
    }
    function grab(){
      var n = inp.value.trim();
      var pw = pass.value || '';
      if (!n){ say('اكتب اسمك الأول في الخانة اللي فوق'); try { inp.focus(); } catch(e){} return null; }
      if (pw.length < 6){ say('الباسورد لازم ٦ حروف على الأقل'); try { pass.focus(); } catch(e){} return null; }
      native('setName', n); NAME = n; MODE = 'member'; native('setMode','member');
      CLI.state = 'connecting';
      return { n:n, pw:pw };
    }

    if (wm === 'request'){
      var note = el('textarea');
      note.placeholder = 'رسالة قصيرة (اختياري) — مثلاً: أنا مع سيد في الشغل';
      note.rows = 2;
      c.appendChild(note);
      var rq = el('button','btn primary wide','ابعت طلب الانضمام');
      rq.onclick = function(){
        var v2 = grab(); if (!v2) return;
        st.textContent = 'بنبعت الطلب…';
        native('requestJoin', v2.n, note.value.trim(), v2.pw);
        render();
      };
      c.appendChild(rq);
      c.appendChild(el('div','note','الطلب بيروح لسيد وهو اللي بيوافق. مفيش دخول من غير موافقته.'));
      var back = el('button','textlink','عندك حساب؟ سجل وادخل');
      back.onclick = function(){ WELCOME_MODE = 'login'; render(); };
      c.appendChild(back);
    } else {
      var lg = el('button','btn primary wide','سجل وادخل');
      lg.onclick = function(){
        var v2 = grab(); if (!v2) return;
        st.textContent = 'بندخل…';
        native('login', v2.n, v2.pw);
        render();
      };
      c.appendChild(lg);
      var nj = el('button','btn ghost wide','تسجيل جديد');
      nj.onclick = function(){ WELCOME_MODE = 'request'; render(); };
      c.appendChild(nj);
      c.appendChild(el('div','note','ده للدخول بحساب موجود. لو معندكش حساب، دوس «تسجيل جديد».'));
    }

    c.appendChild(st);
    var tb = el('button','btn ghost','اختبر الاتصال بالسيرفر');
    tb.onclick = function(){ st.textContent = 'بختبر…'; native('cloudTest'); };
    c.appendChild(tb);
    v.appendChild(c);
    return;
  }

  var b1 = el('button','btn primary','أنا الهوست — الموبايل اللي هيشغّل السيرفر');
  b1.onclick = function(){ var n = inp.value.trim() || 'سيد'; native('setName', n); NAME = n; MODE = 'host'; native('setMode','host'); render(); };
  var b2 = el('button','btn','أنا عضو — تسجيل جديد');
  b2.onclick = function(){
    var n = inp.value.trim();
    if (!n){ native('toast','اكتب اسمك الأول'); return; }
    native('setName', n); NAME = n; MODE = 'member'; native('setMode','member'); render();
  };
  c.appendChild(b1); c.appendChild(b2);
  v.appendChild(c);
}

/* ---------- الهوست ---------- */
function renderHost(v){   // مش مستخدمة — النسخة سحابة بس
  return renderWelcome(v);
}
function refreshHost(){
  HOST = jparse(native('hostState'), {});
  INVITES = HOST.invites || jparse(native('invites'), []);
  MEMBERS = (HOST.members || []).filter(function(m){ return m.status === 'active'; });
  render();
}

/* ---------- العضو ---------- */
function renderMember(v){
  if (CLI.state === 'active' || CLI.state === 'offline'){
    renderChat(v);
    var uc = updCard();
    if (uc) v.insertBefore(uc, v.firstChild);
    return;
  }
  if (CLI.state === 'pending' || CLI.state === 'connecting'){
    var c = el('div','card');
    c.appendChild(el('div','wait','⏳'));
    c.appendChild(el('div','pname center', CLI.state === 'pending' ? 'حسابك مستني موافقة سيد' : 'بيتصل بالسيرفر…'));
    c.appendChild(el('div','note center', CLI.state === 'pending'
      ? 'سيد هو اللي بيوافق على الانضمام. أول ما يقبل، هتلاقي رسالة منه هنا وهتدخل على طول. دوس «حدّث الحالة» لو لسه مستني.'
      : 'بنكمل جلستك بالتوكن المحفوظ. لو وقفت هنا كتير، دوس «حدّث الحالة».'));
    var rf = el('button','btn primary','حدّث الحالة');
    rf.onclick = function(){ try { native('refresh'); } catch(e){} render(); };
    c.appendChild(rf);
    var bk2 = el('button','btn','رجوع لشاشة الدخول');
    bk2.onclick = function(){ native('leave'); CLI.state = 'idle'; MODE = ''; try { native('resetMode'); } catch(e){} render(); };
    c.appendChild(bk2);
    v.appendChild(c);
    return;
  }
  if (CLI.state === 'denied' || CLI.state === 'kicked'){
    var d = el('div','card');
    d.appendChild(el('div','pname', CLI.state === 'kicked' ? 'اتشلت من الشات' : 'مش قادر أدخل'));
    d.appendChild(el('div','note', CLI.state === 'kicked' ? 'الهوست شالك. كلّم سيد لو ده مش مقصود.' : (DENY_MSG || 'الكود مش صح أو مستخدم قبل كده.')));
    var b = el('button','btn primary','رجوع');
    b.onclick = function(){ CLI.state = 'idle'; render(); };
    d.appendChild(b);
    v.appendChild(d);
    return;
  }

  var c = el('div','card');
  c.appendChild(el('div','pname','مش متصل'));
  c.appendChild(el('div','note','مفيش جلسة مفتوحة. ارجع لشاشة الدخول واكتب اسمك والباسورد.'));
  var back = el('button','btn primary','رجوع لشاشة الدخول');
  back.onclick = function(){ try { native('leave'); } catch(e){} CLI.state = 'idle'; MODE = ''; try { native('resetMode'); } catch(e){} render(); };
  c.appendChild(back);
  v.appendChild(c);
}

/* ---------- الشات (عام + خاص) ---------- */
/* كاش محلي للرسايل: الشات يفضل زي ما هو لو الشبكة قطعت أو الرد رجع فاضي */
var MS_CACHE_KEY = 'lumma_msgs_v2';
var MS_CACHE_MAX = 400;
function cacheSave(){
  try {
    var out = {};
    Object.keys(MS).forEach(function(k){
      out[k] = (MS[k] || []).slice(-MS_CACHE_MAX).map(function(m){
        var c = { id:m.id, chat:m.chat, member_id:m.member_id, name:m.name, kind:m.kind, text:m.text, ts:m.ts };
        if (m.img && (m.img.indexOf('http') === 0)) c.img = m.img;
        return c;
      });
    });
    localStorage.setItem(MS_CACHE_KEY, JSON.stringify(out));
  } catch(e){ jsLog('cache save: ' + e); }
}
function cacheLoad(){
  try {
    var raw = localStorage.getItem(MS_CACHE_KEY);
    if (!raw) return;
    var o = jparse(raw, {});
    Object.keys(o || {}).forEach(function(k){
      if (!MS[k]) MS[k] = [];
      mergeMsgs(k, (o[k] || []).slice(-50));      /* آخر 50 من الكاش — الباقي بالتمرير لفوق */
    });
  } catch(e){ jsLog('cache load: ' + e); }
}
/* الدمج بالإيدي: الجديد بيتضاف، والقديم مايتمسحش أبدًا */
function mergeMsgs(chat, arr){
  if (!chat) chat = 'public';
  if (!MS[chat]) MS[chat] = [];
  var seen = {};
  MS[chat].forEach(function(m){ seen[m.id] = true; });
  var added = 0;
  (arr || []).forEach(function(m){
    if (!m || m.id === undefined || m.id === null) return;
    if (seen[m.id]) return;
    seen[m.id] = true; MS[chat].push(m); added++;
  });
  if (added) MS[chat].sort(function(a,b){ return a.id - b.id; });
  if (MS[chat].length > MS_CACHE_MAX) MS[chat] = MS[chat].slice(-MS_CACHE_MAX);
  return added;
}
function groupByChat(arr){
  var out = {};
  (arr || []).forEach(function(m){ var c = (m && m.chat) ? m.chat : 'public'; (out[c] = out[c] || []).push(m); });
  return out;
}
function loadChat(chat){
  if (chat.indexOf('room:') === 0) return MS[chat] || [];
  if (MS[chat]) return MS[chat];
  var arr;
  if (MODE === 'host') arr = jparse(native('history', chat), []);
  else arr = jparse(native('localMessages', chat), []);
  MS[chat] = arr || [];
  return MS[chat];
}

function membersDiag(){
  var st = jparse(native('cloudStatus'), {}) || {};
  var txt = 'state=' + (st.state || '؟') + ' | token=' + (st.token ? 'نعم' : 'لا')
    + ' | members=' + (st.members || 0) + ' | آخر رد: ' + (st.last_members || '—');
  var d = el('div','note', txt);
  d.style.direction = 'ltr'; d.style.textAlign = 'left'; d.style.fontSize = '11px'; d.style.opacity = '0.8';
  return d;
}

function bcPos(){
  if (!BC || !BC.playing) return 0;
  var nowSrv = (BC.now_ms && BC.recv_ms) ? BC.now_ms + (Date.now() - BC.recv_ms) : Date.now();
  return Math.max(0, Math.floor(((nowSrv - (BC.started_at || 0)) / 1000) + ((BC.offset_ms || 0) / 1000)));
}

function bcBar(){
  if (!BC || !BC.playing || !BC.url) return null;
  var bar = el('div','bcbar');
  var t = el('div','bc-title');
  t.appendChild(el('div','bc-name', (BC.kind === 'video' ? '🎬 ' : '🎵 ') + (BC.title || 'بث مباشر')));
  t.appendChild(el('div','bc-sub','مشترك مع الكل — ' + fmtSec(bcPos())));
  bar.appendChild(t);
  var isAdmin = native('isAdmin') === true || native('isAdmin') === 'true';
  var pb = el('button','icon-btn', (VPLAY === -1) ? '⏸' : '▶');
  pb.onclick = function(){
    var m = document.getElementById('bcMedia');
    if (m){ try { if (m.paused){ m.play(); VPLAY = -1; pb.textContent = '⏸'; } else { m.pause(); VPLAY = 0; pb.textContent = '▶'; } } catch(e){} }
    else { playAt(BC); }
  };
  bar.appendChild(pb);
  if (isAdmin){
    var b1 = el('button','icon-btn','⏪');
    b1.onclick = function(){ native('seekBroadcast', Math.max(0, bcPos() - 15) * 1000); };
    var b2 = el('button','icon-btn','⏩');
    b2.onclick = function(){ native('seekBroadcast', (bcPos() + 15) * 1000); };
    var b3 = el('button','chip warn','إيقاف');
    b3.onclick = function(){ native('stopBroadcast'); };
    bar.appendChild(b1); bar.appendChild(b2); bar.appendChild(b3);
  }
  return bar;
}

function fmtSec(s){ s = Math.max(0, Math.floor(s)); var m = Math.floor(s/60); var r = s%60; return m + ':' + (r<10?'0':'') + r; }

function bcSync(){
  try {
    var raw = native('broadcastState');
    var st = jparse(raw, {});
    if (!st || !st.playing || !st.url){ 
      if (BC.playing){ BC = { playing:false }; stopMedia(); render(); }
      return;
    }
    var changed = (st.url !== BC.url) || (!BC.playing) || (st.started_at !== BC.started_at);
    st.recv_ms = Date.now();
    BC = st;
    if (changed) playAt(st);
    render();
  } catch(e){}
}

/* تمرير لفوق = بنجيب رسايل أقدم، من غير أي مسح */
function maybeLoadOlder(){
  try {
    var y = window.scrollY || document.documentElement.scrollTop || 0;
    if (y > 70) return;
    if (MODE !== 'member' || CLI.state !== 'active') return;
    if (CHAT === 'settings' || CHAT === 'admin') return;
    if (CHAT === 'dm' && !DM_WITH) return;
    var chat = curChat();
    if (OLDER_DONE[chat] || OLDER_LOADING[chat]) return;
    var msgs = MS[chat] || [];
    if (!msgs.length || !hasNative('fetchOlder')) return;
    OLDER_LOADING[chat] = true;
    native('fetchOlder', chat, msgs[0].id);
  } catch(e){}
}
window.addEventListener('scroll', function(){
  try { markAct(); } catch(e){}
  var now = Date.now();
  if (now - (window.__lastOlder || 0) < 700) return;
  window.__lastOlder = now;
  maybeLoadOlder();
}, {passive:true});

/* البث بيتشاف بالبولينج: كل الأعضاء لازم يعرفوا إن الأدمن بدأ، مش بس جهازه */
/* البث بقى بييجي من الخدمة كحدث bc_state — مفيش بولينج من خيط الجافاسكريبت */
function bcPollStart(){ /* لا شيء */ }

function bcApply(st){
  try {
    st = st || {};
    if (!st.playing || !st.url){
      if (BC && BC.playing){ BC = { playing:false }; stopMedia(); render(); }
      return;
    }
    var changed = (st.url !== BC.url) || (!BC.playing) || (st.started_at !== BC.started_at);
    st.recv_ms = Date.now();
    BC = st;
    if (changed) playAt(st);
    render();
  } catch(e){}
}

function stopMedia(){
  var a = document.getElementById('bcMedia');
  if (a){ try { a.pause(); } catch(e){} if (a.parentNode) a.parentNode.removeChild(a); }
}

function playAt(st){
  stopMedia();
  var m = document.createElement(st.kind === 'video' ? 'video' : 'audio');
  m.id = 'bcMedia';
  m.src = st.url;
  m.preload = 'auto';
  m.controls = true;
  m.style.display = st.kind === 'video' ? 'block' : 'none';
  if (st.kind === 'video'){ m.style.width = '100%'; m.style.maxHeight = '220px'; m.style.borderRadius = '12px'; }
  document.body.appendChild(m);
  m.addEventListener('loadedmetadata', function(){
    try { m.currentTime = Math.max(0, bcPos()); } catch(e){}
  });
  m.addEventListener('error', function(){
    if (window.__BCERR !== st.url){ window.__BCERR = st.url; native('toast','الملف مش بيتشغل على الجهاز ده — جرّب mp3 أو mp4'); }
  });
  var p = null;
  try { p = m.play(); } catch(e){ p = null; }
  if (p && p.catch){
    p.catch(function(){
      /* المتصفح منع التشغيل التلقائي: بنحط زرار يشغّله بلمسة */
      if (document.getElementById('bcPlayBtn')) return;
      var btn = el('button','btn primary','▶ شغّل البث');
      btn.id = 'bcPlayBtn';
      btn.style.position = 'fixed'; btn.style.bottom = '64px'; btn.style.right = '16px'; btn.style.zIndex = '60';
      btn.onclick = function(){ try { m.play(); } catch(e){} btn.parentNode.removeChild(btn); };
      document.body.appendChild(btn);
    });
  }
}

function svcLine(){
  var st = jparse(native('cloudStatus'), {}) || {};
  var txt = 'الخدمة: ';
  if (!st.running) txt += 'مقفولة';
  else {
    txt += (st.state === 'active' ? 'شغالة' : (st.state === 'pending' ? 'مستنية موافقة' : (st.state === 'offline' ? 'مفيش نت' : st.state || '—')));
    if (st.ago_s >= 0) txt += ' · آخر فحص قبل ' + st.ago_s + ' ثانية';
    txt += ' · الفحص الجاي كل ' + (st.interval_s || 0) + ' ثانية (' + (st.battery || '—') + ')';
    if (st.pending) txt += ' · ' + st.pending + ' رسالة مستنية الإرسال';
  }
  return el('div','note', txt);
}

function dayKey(ts){
  var d = new Date(ts || Date.now());
  return d.getFullYear() + '-' + d.getMonth() + '-' + d.getDate();
}
function dayLabel(ts){
  var d = new Date(ts || Date.now()), n = new Date();
  var same = dayKey(ts) === dayKey(n.getTime());
  var y = new Date(n.getTime() - 86400000);
  if (same) return 'النهارده';
  if (dayKey(ts) === dayKey(y.getTime())) return 'امبارح';
  try { return d.toLocaleDateString('ar-EG', {day:'numeric', month:'long'}); } catch(e){ return dayKey(ts); }
}
function msgList(chat){
  var out = [];
  var msgs = MS[chat] || [];
  var lastDay = '';
  for (var i=0;i<msgs.length;i++){
    var dk = dayKey(msgs[i].ts);
    if (dk !== lastDay){ lastDay = dk; out.push({ sep: dayLabel(msgs[i].ts) }); }
    out.push({ m: msgs[i] });
  }
  (PENDING[chat] || []).forEach(function(p){ out.push({ p: p }); });
  return out;
}

function renderDmWindow(){
  var o1 = document.getElementById('dmwin'); if (o1 && o1.parentNode) o1.parentNode.removeChild(o1);
  var o2 = document.getElementById('dmmin'); if (o2 && o2.parentNode) o2.parentNode.removeChild(o2);
  var o3 = document.getElementById('dmbackdrop'); if (o3 && o3.parentNode) o3.parentNode.removeChild(o3);
  if (!DMWIN.open || !DM_WITH || MODE !== 'member') return;
  var chat = dmChatId();

  if (DMWIN.min){
    var bar = el('div','dmmin'); bar.id = 'dmmin';
    var av = el('div','dmmin-av', initials(otherName(DM_WITH)));
    av.style.background = avatarColor(otherName(DM_WITH));
    bar.appendChild(av);
    bar.appendChild(el('div','dmmin-name', otherName(DM_WITH)));
    var un = UNREAD[chat] || 0;
    if (un) bar.appendChild(el('div','dmmin-badge', String(un)));
    var x0 = el('button','dmmin-x','✕');
    x0.onclick = function(ev){ if (ev && ev.stopPropagation) ev.stopPropagation(); closeDm(); };
    bar.appendChild(x0);
    bar.onclick = function(){ DMWIN.min = false; UNREAD[chat] = 0; render(); };
    document.body.appendChild(bar);
    return;
  }

  var bd = el('div','dmbackdrop'); bd.id = 'dmbackdrop';
  bd.onclick = function(){ DMWIN.min = true; render(); };
  document.body.appendChild(bd);

  var win = el('div','dmwin' + (DMWIN.max ? ' max' : '')); win.id = 'dmwin';
  if (!DMWIN.max && (DMWIN.x || DMWIN.y)){
    win.style.right = 'auto'; win.style.bottom = 'auto';
    win.style.left = DMWIN.x + 'px'; win.style.top = DMWIN.y + 'px';
  }
  var head = el('div','dmwin-head');
  var av2 = el('div','dmwin-av', initials(otherName(DM_WITH)));
  av2.style.background = avatarColor(otherName(DM_WITH));
  head.appendChild(av2);
  head.appendChild(el('div','dmwin-name', otherName(DM_WITH)));
  var bMax = el('button','dmwin-btn','⤢');
  bMax.title = 'تكبير';
  bMax.onclick = function(ev){ if (ev && ev.stopPropagation) ev.stopPropagation(); DMWIN.max = !DMWIN.max; render(); };
  var bMin = el('button','dmwin-btn','−');
  bMin.title = 'تصغير';
  bMin.onclick = function(ev){ if (ev && ev.stopPropagation) ev.stopPropagation(); DMWIN.min = true; render(); };
  var bX = el('button','dmwin-btn x','✕');
  bX.title = 'إغلاق';
  bX.onclick = function(ev){ if (ev && ev.stopPropagation) ev.stopPropagation(); closeDm(); };
  head.appendChild(bMax); head.appendChild(bMin); head.appendChild(bX);
  win.appendChild(head);

  var body = el('div','dmwin-body'); body.id = 'dmwin-body';
  var rows = msgList(chat);
  if (!rows.length) body.appendChild(el('div','chatempty','ابدأ الكلام — الرسايل دي خاصة بينكم.'));
  rows.forEach(function(r){
    if (r.sep){ var ds2 = el('div','daysep'); ds2.appendChild(el('span','', r.sep)); body.appendChild(ds2); }
    else if (r.m) body.appendChild(msgRow(r.m));
    else if (r.p) body.appendChild(pendingRow(r.p));
  });
  win.appendChild(body);

  var comp = composerEl(chat);
  comp.className = 'composer dmcomp';
  win.appendChild(comp);
  document.body.appendChild(win);

  try { body.scrollTop = body.scrollHeight; } catch(e){}
  var inp = comp.querySelector('input');
  if (inp){
    if (DM_DRAFT) inp.value = DM_DRAFT;
    inp.addEventListener('input', function(){ DM_DRAFT = inp.value; if (inp.value && inp.value.trim()) typingPing(chat); });
    inp.addEventListener('focus', function(){ UNREAD[chat] = 0; });
  }
  makeDraggable(win, head);
}

function makeDraggable(win, handle){
  if (DMWIN.max) return;
  var startX = 0, startY = 0, baseL = 0, baseT = 0, dragging = false;
  handle.style.touchAction = 'none';
  handle.addEventListener('pointerdown', function(ev){
    if (ev.target && ev.target.classList && ev.target.classList.contains('dmwin-btn')) return;
    dragging = true;
    var r = win.getBoundingClientRect();
    baseL = r.left; baseT = r.top;
    startX = ev.clientX; startY = ev.clientY;
    win.style.right = 'auto'; win.style.bottom = 'auto';
    win.style.left = baseL + 'px'; win.style.top = baseT + 'px';
    try { handle.setPointerCapture(ev.pointerId); } catch(e){}
  });
  handle.addEventListener('pointermove', function(ev){
    if (!dragging) return;
    var nx = Math.max(4, Math.min(window.innerWidth - 80, baseL + (ev.clientX - startX)));
    var ny = Math.max(4, Math.min(window.innerHeight - 80, baseT + (ev.clientY - startY)));
    win.style.left = nx + 'px'; win.style.top = ny + 'px';
    DMWIN.x = nx; DMWIN.y = ny;
  });
  handle.addEventListener('pointerup', function(){ dragging = false; });
  handle.addEventListener('pointercancel', function(){ dragging = false; });
}

function atEnd(){
  try { return (window.innerHeight + (window.scrollY || 0)) >= (document.body.scrollHeight - 140); } catch(e){ return true; }
}
function scrollEnd(smooth){
  try {
    var h = document.body.scrollHeight;
    if (smooth && window.scrollTo) window.scrollTo({ top: h, behavior: 'smooth' });
    else window.scrollTo(0, h);
  } catch(e){ try { window.scrollTo(0, document.body.scrollHeight); } catch(x){} }
}
function daySepEl(ts){
  var ds = el('div','daysep'); ds.appendChild(el('span','', dayLabel(ts))); return ds;
}
function removePendingNodes(text){
  var box = document.querySelector('#view .chatlist'); if (!box) return;
  var nodes = box.querySelectorAll('.mrow.pend');
  for (var i=0;i<nodes.length;i++){
    var n = nodes[i];
    if (String(n.getAttribute('data-txt') || '').trim() === String(text || '').trim()) n.parentNode.removeChild(n);
  }
}
/* بيضيف الرسايل الجديدة في مكانها من غير ما يعيد بناء الشات (مفيش هزة ومفيش فقدان فوكس) */
function appendMsgs(chat, list){
  var box = document.querySelector('#view .chatlist');
  if (!box || CHATVIEW.chat !== chat || curChat() !== chat) return false;
  var wasEnd = atEnd(), added = 0;
  (list || []).forEach(function(m){
    if (!m || !m.id || CHATVIEW.ids[m.id]) return;
    if (!CHATVIEW.lastTs || dayKey(m.ts) !== dayKey(CHATVIEW.lastTs)) box.appendChild(daySepEl(m.ts));
    box.appendChild(msgRow(m));
    CHATVIEW.ids[m.id] = 1;
    if ((m.ts || 0) > CHATVIEW.lastTs) CHATVIEW.lastTs = m.ts || 0;
    added++;
  });
  if (added && wasEnd) scrollEnd(false);
  return added > 0;
}
/* بولينج سريع: نداء واحد بس كل ٨٠٠ms للشات المفتوح — الرسايل تظهر في أقل من ثانية */
function fastPollStart(){
  if (FASTP.timer || !hasNative('rpc')) return;
  FASTP.timer = setInterval(function(){ try { fastPollTick(); } catch(e){} }, 800);
}
function fastPollStop(){ if (FASTP.timer){ try { clearInterval(FASTP.timer); } catch(e){} FASTP.timer = 0; } }
function fastPollTick(){
  if (FASTP.busy) return;
  if (Date.now() - (FASTP.lastAct || 0) < 1200) return;   /* سايبه يكتب — مفيش نداء بيوقف الواجهة */
  if (!(MODE === 'member' && (CLI.state === 'active' || CLI.state === 'offline'))) return;
  if (typeof document.hidden !== 'undefined' && document.hidden) return;
  var last = FASTP.lastId;
  Object.keys(MS).forEach(function(k){
    var a = MS[k] || [];
    for (var i=a.length-1;i>=0;i--){ if ((a[i].id || 0) > last){ last = a[i].id; break; } }
  });
  if (!last) return;
  FASTP.busy = true;
  var r = null;
  try { r = jrpc('fetch_messages', JSON.stringify({ p_after: last, p_limit: 50 })); } catch(e){}
  FASTP.busy = false;
  if (!r || !r.length) return;
  var by = {}, added = 0;
  r.forEach(function(m){
    if (!m || !m.id || m.id <= last) return;
    var c = m.chat || 'public';
    if (!by[c]) by[c] = [];
    by[c].push(m);
    if (m.id > FASTP.lastId) FASTP.lastId = m.id;
  });
  Object.keys(by).forEach(function(c){ added += mergeMsgs(c, by[c]); });
  if (!added) return;
  cacheSave();
  var open = curChat();
  if (by[open]){ if (!appendMsgs(open, by[open])) render(); }
}
try { document.addEventListener('visibilitychange', function(){ try { if (!document.hidden) fastPollTick(); } catch(e){} }); } catch(e){}

/* إعادة مزامنة كاملة: كل 45 ثانية + أول ما التطبيق يرجع للشاشة.
   لو البولينج التزايدي فاته أي رسالة (نت قطع، التطبيق كان في الخلفية، id اتخطى)،
   دي بترجع آخر 60 رسالة وتدمجهم — يعني الرسايل بتظهر في مدة أقصاها 45 ثانية. */
function fullResync(){
  try {
    if (!hasNative('rpc')) return;
    if (typeof document.hidden !== 'undefined' && document.hidden) return;
    if (!(CLI.state === 'active' || CLI.state === 'offline')) return;
    var r = null;
    try { r = jrpc('fetch_messages', JSON.stringify({ p_after: 0, p_limit: 60 })); } catch(e){ return; }
    if (!r || !r.length) return;
    var by = groupByChat(r), added = 0;
    Object.keys(by).forEach(function(c){ added += mergeMsgs(c, by[c]); });
    if (!added) return;
    cacheSave();
    var open = curChat();
    if (by[open]){ if (!appendMsgs(open, by[open])) render(); }
  } catch(e){}
}
try { setInterval(function(){ try { fullResync(); } catch(e){} }, 45000); } catch(e){}
try { document.addEventListener('visibilitychange', function(){ try { if (!document.hidden) setTimeout(fullResync, 400); } catch(e){} }); } catch(e){}
try { window.addEventListener('focus', function(){ try { fullResync(); } catch(e){} }); } catch(e){}

function renderChat(v){
  if (CHAT === 'settings'){ renderSettings(v); return; }
  if (CHAT === 'admin'){ renderAdmin(v, el('div','card')); return; }

  var chat = curChat();

  if (CHAT === 'dm' && !DM_WITH){
    var lc = el('div','card');
    lc.appendChild(el('div','pname','المحادثات الخاصة'));
    var lst = el('div','list');
    MEMBERS.filter(function(m){ return m.id !== myId(); }).forEach(function(m){
      var li = el('div','li tap');
      var av = el('div','avatar', initials(m.name));
      av.style.background = avatarColor(m.name);
      li.appendChild(av);
      var lm = el('div','li-main');
      var lt2 = el('div','li-title');
      lt2.appendChild(pdot(onlineOf(m.id), false, m.id));
      lt2.appendChild(el('span','', m.name));
      lm.appendChild(lt2);
      var un = UNREAD[dmId(myId(), m.id)] || 0;
      lm.appendChild(el('div','li-sub', un ? (un + ' رسالة جديدة') : (onlineOf(m.id) ? 'متصل' : 'ابدأ محادثة')));
      li.appendChild(lm);
      li.appendChild(el('div','chev','›'));
      li.onclick = function(){ openDm(m.id); };
      lst.appendChild(li);
    });
    if (!MEMBERS.length) lst.appendChild(el('div','li-sub','مفيش أعضاء موافق عليهم لسه.'));
    lc.appendChild(lst);
    v.appendChild(lc);
    return;
  }

  var box = el('div','chatlist');
  var msgs = loadChat(chat);
  var hasSys = false;
  for (var si=0; si<msgs.length; si++){ if (msgs[si].kind === 'system'){ hasSys = true; break; } }
  if (CHAT === 'public' && WELCOME.show && !RULES_CLOSED && !hasSys){
    var rc = rulesCard();
    var rx = el('button','rulex','✕');
    rx.onclick = function(){ RULES_CLOSED = true; try { native('welcomeSeen'); } catch(e){} render(); };
    rc.appendChild(rx);
    box.appendChild(rc);
  } else if (CHAT === 'public' && WELCOME.show && hasSys){
    WELCOME.show = false;
    try { native('welcomeSeen'); } catch(e){}
  }
  if (msgs.length && !OLDER_DONE[chat] && chat.indexOf('room:') !== 0){
    var ob = el('button','btn ghost','تحميل رسايل أقدم');
    ob.onclick = function(){
      if (!hasNative('fetchOlder')){ needUpdate(); return; }
      ob.textContent = 'بيحمّل…';
      OLDER_LOADING[chat] = true;
      native('fetchOlder', chat, msgs[0].id);
    };
    box.appendChild(ob);
  }
  if (!msgs.length && !(PENDING[chat] || []).length){
    if (CLI.state === 'connecting'){
      for (var sk=0; sk<4; sk++){ var skl = el('div','skel' + (sk%2 ? ' skel-r' : '')); box.appendChild(skl); }
    } else {
      var es = el('div','emptybox');
      es.appendChild(el('div','emptyicon','💬'));
      es.appendChild(el('div','emptytitle','مفيش رسايل لسه'));
      es.appendChild(el('div','emptysub','اكتب أول رسالة وابدأ الكلام.'));
      box.appendChild(es);
    }
  }
  msgList(chat).forEach(function(r){
    if (r.sep){ var ds = el('div','daysep'); ds.appendChild(el('span','', r.sep)); box.appendChild(ds); }
    else if (r.m) box.appendChild(msgRow(r.m));
    else if (r.p) box.appendChild(pendingRow(r.p));
  });
  CHATVIEW.chat = chat; CHATVIEW.ids = {}; CHATVIEW.lastTs = 0;
  msgs.forEach(function(m){ if (m && m.id){ CHATVIEW.ids[m.id] = 1; if ((m.ts || 0) > CHATVIEW.lastTs) CHATVIEW.lastTs = m.ts || 0; } });
  var stg = null; try { stg = rvStage(); } catch(e){}
  v.appendChild(box);
  var oldDock = document.getElementById('rvdock');
  if (oldDock && oldDock.parentNode) oldDock.parentNode.removeChild(oldDock);
  if (stg){
    var dock = el('div','rvdock'); dock.id = 'rvdock';
    dock.appendChild(stg);
    document.body.appendChild(dock);
  }
  try { document.body.classList[stg ? 'add' : 'remove']('rv-on'); } catch(e){}
  /* نفس الشات: مربع الكتابة يفضل زي ما هو — مفيش فقدان فوكس ولا قفزة */
  var oldC = document.querySelector('.composer');
  if (!(oldC && oldC.getAttribute('data-chat') === String(chat))){
    if (oldC && oldC.parentNode) oldC.parentNode.removeChild(oldC);
    var nc = composerEl(chat); nc.setAttribute('data-chat', String(chat));
    document.body.appendChild(nc);
  }
}

var WELCOME_DEFAULT = 'أهلاً بيك في Ftn — شات فريق العمل.\n\n• اتكلم باحترام، وممنوع أي إساءة أو تجريح.\n• ممنوع نشر دعاية أو محتوى خارج الشغل.\n• الرسايل محفوظة، وكل عضو جديد بيوافق عليه الأدمن.';

function rulesCard(){
  var c = el('div','syscard');
  var x = el('button','sysx','×');
  x.onclick = function(){
    RULES_CLOSED = true; WELCOME.show = false;
    try { native('welcomeSeen'); } catch(e){}
    render();
  };
  c.appendChild(x);
  c.appendChild(el('div','systitle','نظام Ftn'));
  c.appendChild(el('div','systext', WELCOME.text || WELCOME_DEFAULT));
  return c;
}

function systemCard(m){
  var c = el('div','syscard');
  c.appendChild(el('div','systitle', m.name || 'نظام Ftn'));
  c.appendChild(el('div','systext', m.text || ''));
  if (m.ts) c.appendChild(el('div','systime', hhmm(m.ts)));
  return c;
}

function msgRow(m){
  if (m.kind === 'system') return systemCard(m);
  var mine = m.member_id === myId();
  var row = el('div','mrow' + (mine ? ' mine' : ''));
  var av = el('div','mavatar', initials(m.name));
  av.style.background = avatarColor(m.name);
  row.appendChild(av);
  var body = el('div','mbody');
  var head = el('div','mhead');
  var nm = el('span','mname', m.name || 'عضو');
  var rl = roleOf(m.member_id);
  nm.style.color = roleColor(rl) || avatarColor(m.name);
  nm.onclick = function(){ insertMention(m.name); };
  head.appendChild(nm);
  var bg2 = roleBadge(rl);
  if (bg2) head.appendChild(bg2);
  head.appendChild(el('span','mtime', hhmm(m.ts)));
  if (mine){
    var rc = REC[m.id];
    var tks = el('span','tick' + (rc && rc.r ? ' read' : (rc && rc.d ? ' deliv' : '')));
    tks.textContent = (rc && (rc.d || rc.r)) ? '✓✓' : '✓';
    tks.setAttribute('data-tick', String(m.id));
    head.appendChild(tks);
  }
  body.appendChild(head);
  if (m.reply_to){
    var q = el('div','quoteline');
    var orig = null;
    var pool = MS[m.chat || 'public'] || [];
    for (var qi=0; qi<pool.length; qi++){ if (pool[qi].id === m.reply_to){ orig = pool[qi]; break; } }
    q.appendChild(el('span','quotename', orig ? orig.name : 'رسالة'));
    q.appendChild(el('span','quotetx', orig ? String(orig.text || '').slice(0, 70) : ('#' + m.reply_to)));
    body.appendChild(q);
  }
  if (m.kind === 'voice'){
    body.appendChild(voicePill(m));
  } else if (m.kind === 'image'){
    var im = el('img','mimg');
    var src = m.img || '';
    im.src = (src.indexOf('http') === 0) ? src : ('data:image/jpeg;base64,' + src);
    if (src.indexOf('http') === 0 && hasNative('downloadFile')){
      im.onclick = function(){ try { native('downloadFile', src, 'ftn-' + m.id + '.jpg'); } catch(e){} };
    }
    body.appendChild(im);
    if (m.text) body.appendChild(el('div','mtext', m.text));
  } else if (isSticker(m.text)){
    body.appendChild(el('div','msticker', String(m.text).trim()));
  } else if (ytId(m.text)){
    body.appendChild(ytCard(ytId(m.text), ''));
    var rest = String(m.text || '').replace(/\S*youtu\S*/g, '').trim();
    if (rest) body.appendChild(mtextEl(rest));
  } else {
    body.appendChild(mtextEl(m.text || ''));
  }
  row.appendChild(body);
  if (can('messages')){
    var lt = null;
    row.addEventListener('touchstart', function(){ lt = setTimeout(function(){ msgSheet(m); }, 600); });
    row.addEventListener('touchend', function(){ if (lt) clearTimeout(lt); });
    row.addEventListener('touchmove', function(){ if (lt) clearTimeout(lt); });
    row.oncontextmenu = function(ev){ ev.preventDefault(); msgSheet(m); return false; };
  }
  return row;
}

function pendingRow(p){
  var _pr = p;
  var row = el('div','mrow mine pend');
  row.setAttribute('data-txt', p.text || '');
  var av = el('div','mavatar', initials(NAME));
  av.style.background = avatarColor(NAME);
  row.appendChild(av);
  var body = el('div','mbody');
  var head = el('div','mhead');
  var nm = el('span','mname', NAME || 'أنا');
  nm.style.color = avatarColor(NAME);
  head.appendChild(nm);
  head.appendChild(el('span','mtime','بيوصل…'));
  body.appendChild(head);
  body.appendChild(el('div','mtext', p.text));
  row.appendChild(body);
  return row;
}

var NAME_MAX = 24;
function cleanName(v){
  var t = String(v || '').replace(/\s+/g, ' ').trim();
  if (t.length > NAME_MAX) t = t.substring(0, NAME_MAX).trim();
  /* نمنع الرموز الزايدة: حروف عربي/إنجليزي وأرقام ومسافة و_ و- بس */
  t = t.replace(/[^\u0621-\u064Aa-zA-Z0-9 _\-]/g, '');
  t = t.replace(/\s+/g, ' ').trim();
  return t;
}

function insertMention(name){
  var inp = document.querySelector('.dmwin input') || document.querySelector('.composer input');
  if (!inp){ native('toast','افتح الشات الأول'); return; }
  var tag = '@' + String(name || '').replace(/\s+/g, ' ');
  inp.value = (inp.value ? inp.value.replace(/\s+$/, '') + ' ' : '') + tag + ' ';
  try { inp.focus(); } catch(e){}
  DM_DRAFT = inp.value;
  native('toast','اتكتب في مربع الكتابة — كمّل رسالتك');
}

function vdurTxt(sec){
  sec = Math.max(0, Math.round(sec || 0));
  var m = Math.floor(sec / 60), r = sec % 60;
  return m + ':' + (r < 10 ? '0' : '') + r;
}
function voicePlay(url, id, btn){
  try {
    if (VAUD && VPLAY === id){ VAUD.pause(); VAUD = null; VPLAY = 0; btn.textContent = '▶'; return; }
    if (VAUD){ try { VAUD.pause(); } catch(e){} VAUD = null; VPLAY = 0; }
    VAUD = new Audio(url); VPLAY = id;
    VAUD.onended = function(){ VPLAY = 0; btn.textContent = '▶'; };
    VAUD.onerror = function(){ VPLAY = 0; btn.textContent = '▶'; native('toast','الصوت مش بيتشغل — جرّب تاني'); };
    btn.textContent = '⏸';
    var pr = VAUD.play();
    if (pr && pr.catch) pr.catch(function(){ VPLAY = 0; btn.textContent = '▶'; native('toast','الصوت مش بيتشغل — جرّب تاني'); });
  } catch(e){ native('toast','الصوت مش بيتشغل'); }
}
function recTick(){
  var t = document.getElementById('rectime');
  if (!t || !REC.on) return;
  t.textContent = vdurTxt((Date.now() - REC.t0) / 1000);
}
function recTimerStart(){
  if (window.__RECT) clearInterval(window.__RECT);
  window.__RECT = setInterval(recTick, 500);
}
function voicePill(m){
  var pill = el('div','vmsg');
  var b = el('button','vplay','▶');
  var url = m.text || '';
  b.onclick = function(ev){ if (ev) ev.stopPropagation(); voicePlay(url, m.id, b); };
  pill.appendChild(b);
  var w = el('div','vwave');
  for (var i=0;i<16;i++) w.appendChild(el('i',''));
  pill.appendChild(w);
  pill.appendChild(el('span','vdur', vdurTxt(m.dur || 0)));
  return pill;
}

function composerEl(chatId){
  var comp = el('div','composer');
  var tl = el('div','typingline'); tl.id = 'typingline';
  comp.appendChild(tl);
  setTimeout(applyLive, 0);
  var plus = el('button','plusbtn','+');
  plus.onclick = function(){ attachSheet(); };
  var inp = el('input','cinp'); inp.placeholder = 'اكتب هنا…';
  inp.value = DRAFTS[chatId] || '';
  var send = el('button','sendbtn');
  send.appendChild(svgEl(ICON.send, 17));
  var mic = el('button','micbtn');
  mic.appendChild(svgEl(ICON.mic, 19));
  mic.onclick = function(){
    if (REC.on){ native('recStop', chatId, REC.lid); return; }
    REC.lid = 'v' + Date.now();
    REC.up = -1;
    native('recStart');
  };
  if (REC.on){
    var rb2 = el('div','recbar');
    rb2.appendChild(el('span','recdot'));
    rb2.appendChild(el('span','rectime', vdurTxt((Date.now() - REC.t0) / 1000)));
    rb2.appendChild(el('span','rechint', REC.up >= 0 ? ('بيرفع… ' + REC.up + '%') : 'بيتسجل…'));
    var rxk = el('button','recx','✕');
    rxk.onclick = function(){ native('recCancel'); };
    var rok = el('button','recok','✓');
    rok.onclick = function(){ native('recStop', chatId, REC.lid); };
    rb2.appendChild(rxk);
    rb2.appendChild(rok);
    comp.appendChild(rb2);
  }
  if (REPLY){
    var rb = el('div','replybar');
    rb.appendChild(el('div','replytx', 'رد على ' + (REPLY.name || '') + ': ' + String(REPLY.text || '').slice(0, 60)));
    var rx = el('button','replyx','✕');
    rx.onclick = function(){ REPLY = null; render(); };
    rb.appendChild(rx);
    comp.appendChild(rb);
  }
  function doSend(){
    var t = inp.value.trim();
    if (!t) return;
    if (ytId(t) && !ytAllowed()){
      YTHINT = 'اللينكات دي للإدارة بس — مش مسموح تبعت لينك يوتيوب.';
      native('toast','اللينكات دي للإدارة بس');
      render();
      return;
    }
    var lid = 'l' + Date.now() + Math.floor(Math.random() * 1000);
    if (!PENDING[chatId]) PENDING[chatId] = [];
    PENDING[chatId].push({ lid: lid, text: t, ts: Date.now(), reply: REPLY ? REPLY.id : 0, rname: REPLY ? REPLY.name : '', rtext: REPLY ? REPLY.text : '' });
    if (REPLY) native('sendText', t, chatId, lid, REPLY.id);
    else native('sendText', t, chatId, lid);
    coinTick();
    REPLY = null;
    inp.value = ''; DRAFTS[chatId] = '';
    var wasEnd = atEnd();
    var box2 = document.querySelector('#view .chatlist');
    if (box2 && CHATVIEW.chat === chatId){
      box2.appendChild(pendingRow(PENDING[chatId][PENDING[chatId].length-1]));
      if (wasEnd) scrollEnd(true);          /* مرة واحدة بنعومة، ومش بيعمل حاجة لو بيقرأ فوق */
    } else render();
  }
  send.onclick = doSend;
  inp.addEventListener('input', function(){
    try { markAct(); } catch(e){}
    DRAFTS[chatId] = inp.value;
    if (YTHINT && (!ytId(inp.value) || ytAllowed())){ YTHINT = ''; render(); }
    if (inp.value && inp.value.trim()) typingPing(chatId);
  });
  inp.addEventListener('blur', function(){ DRAFTS[chatId] = inp.value; if (NEED_RENDER) setTimeout(function(){ NEED_RENDER = false; render(); }, 120); });
  inp.addEventListener('keydown', function(ev){ if (ev.key === 'Enter') doSend(); });
  if (YTHINT){
    var hb = el('div','ythint', YTHINT);
    comp.insertBefore(hb, comp.firstChild);
  }
  comp.appendChild(send); comp.appendChild(inp); comp.appendChild(plus); comp.appendChild(mic);
  return comp;
}

function attachSheet(){
  sheet('إضافة', [
    { label: 'صورة 📷', on: function(){ try { native('pickImage'); } catch(e){} } },
    { label: 'هدية 🎁', on: function(){ giftSheet(); } },
    { label: 'ستيكر ✨', on: function(){ stickerSheet(); } }
  ]);
}

/* ---------- لوحة الإدارة (سحابي أو محلي) ---------- */
function sheet(title, rows){
  var ov = el('div','ov');
  var sh = el('div','sheet');
  if (title) sh.appendChild(el('div','sheet-title', title));
  rows.forEach(function(r){
    var b = el('button','sheet-row' + (r.danger ? ' danger' : ''), r.label);
    if (r.dot !== undefined && r.dot !== null){
      var sp = pdot(!!r.dot, true);
      b.insertBefore(sp, b.firstChild);
      b.style.display = 'flex'; b.style.alignItems = 'center';
    }
    b.onclick = function(){ closeSheet(); try { r.on(); } catch(e){} };
    sh.appendChild(b);
  });
  var c = el('button','sheet-row cancel','إلغاء');
  c.onclick = closeSheet;
  sh.appendChild(c);
  ov.appendChild(sh);
  ov.onclick = function(e){ if (e.target === ov) closeSheet(); };
  document.body.appendChild(ov);
}
function closeSheet(){
  var o = document.querySelector('.ov');
  if (o && o.parentNode) o.parentNode.removeChild(o);
}

function initial(name){ return (name || '؟').trim().charAt(0); }

/* مسح رسالة (صلاحية messages) */
function msgSheet(m){
  var rows = [{ label: 'رد على الرسالة', on: function(){ REPLY = { id: m.id, name: m.name, text: m.text || '' }; render(); } }];
  if (can('messages') && hasNative('delMsg')) rows.push({ label: 'مسح الرسالة', danger: true, on: function(){ native('delMsg', m.id); } });
  sheet('الرسالة', rows);
}

/* منع أعضاء من غرفة معينة */
function roomBansSheet(r){
  var banned = jparse(native('roomBans', r.id), []) || [];
  var bannedIds = {};
  banned.forEach(function(b){ bannedIds[b.id] = true; });
  var ov = el('div','ov');
  var sh = el('div','sheet');
  sh.appendChild(el('div','sheet-title','ممنوعين من # ' + r.name));
  if (!banned.length) sh.appendChild(el('div','note center','مفيش حد ممنوع.'));
  banned.forEach(function(b){
    var row = el('div','li');
    var av = el('div','avatar', initials(b.name));
    av.style.background = avatarColor(b.name);
    row.appendChild(av);
    var lm = el('div','li-main');
    lm.appendChild(el('div','li-title', b.name));
    lm.appendChild(el('div','li-sub','ممنوع من الغرفة'));
    row.appendChild(lm);
    var x = el('button','icon-btn','✕');
    x.onclick = function(){ closeSheet(); native('roomUnban', r.id, b.id); };
    row.appendChild(x);
    sh.appendChild(row);
  });
  sh.appendChild(el('div','sheet-title','امنع عضو'));
  var others = (HOST.members || []).filter(function(m){
    return m.status === 'active' && m.role === 'member' && !bannedIds[m.id];
  });
  if (!others.length) sh.appendChild(el('div','note center','مفيش أعضاء تانيين تمنعهم.'));
  others.forEach(function(m){
    var row = el('div','li');
    var av = el('div','avatar', initials(m.name));
    av.style.background = avatarColor(m.name);
    row.appendChild(av);
    var lm = el('div','li-main');
    lm.appendChild(el('div','li-title', m.name));
    row.appendChild(lm);
    var b = el('button','chip warn','امنع');
    b.onclick = function(){ closeSheet(); native('roomBan', r.id, m.id); };
    row.appendChild(b);
    sh.appendChild(row);
  });
  var c = el('button','sheet-row cancel','إلغاء');
  c.onclick = closeSheet;
  sh.appendChild(c);
  ov.appendChild(sh);
  ov.onclick = function(e){ if (e.target === ov) closeSheet(); };
  document.body.appendChild(ov);
}

function memberSheet(m){
  var rows = [];
  var adm = isAdminU();
  var isBot = (m.role === 'bot');
  rows.push({ label: 'إرسال رسالة خاصة', on: function(){ openDm(m.id); } });
  if (m.status === 'banned'){
    if (can('ban')) rows.push({ label: 'فك الحظر', on: function(){ native('unban', m.id); setTimeout(refreshHost, 500); } });
  } else {
    if (can('mute')){
      if (m.muted){
        rows.push({ label: 'فك الكتم', on: function(){ native('mute', m.id, -1); setTimeout(refreshHost, 500); } });
      } else {
        rows.push({ label: 'كتم ساعة', on: function(){ native('mute', m.id, 60); setTimeout(refreshHost, 500); } });
        rows.push({ label: 'كتم يوم', on: function(){ native('mute', m.id, 1440); setTimeout(refreshHost, 500); } });
        rows.push({ label: 'كتم أسبوع', on: function(){ native('mute', m.id, 10080); setTimeout(refreshHost, 500); } });
        rows.push({ label: 'كتم دائم', on: function(){ native('mute', m.id, 0); setTimeout(refreshHost, 500); } });
      }
    }
    if (adm){
      if (m.role !== 'moderator') rows.push({ label: 'تعيين مشرف', on: function(){ native('setRole', m.id, 'moderator'); } });
      if (m.role === 'moderator'){
        rows.push({ label: 'إزالة دور المشرف', on: function(){ native('setRole', m.id, 'member'); } });
        rows.push({ label: 'الصلاحيات', on: function(){ permsSheet(m); } });
      }
      rows.push({ label: 'تعيين أدمن', on: function(){ native('setRole', m.id, 'admin'); } });
      rows.push({ label: 'باسورد مؤقت', on: function(){ native('resetPass', m.id); } });
    }
    if (can('ban')){
      rows.push({ label: 'حظر', danger: true, on: function(){ native('ban', m.id, ''); setTimeout(refreshHost, 500); } });
      rows.push({ label: (m.shadow ? 'إلغاء الحظر الخفي' : 'حظر خفي (يكتب ومحدش يشوفه)'), on: function(){ native('shadowBan', m.id, !m.shadow); setTimeout(refreshHost, 600); } });
    }
    if (can('remove')) rows.push({ label: 'طرد', danger: true, on: function(){ native('remove', m.id); setTimeout(refreshHost, 500); } });
  }
  if (isBot) rows.unshift({ label: 'حساب آلي — بيرد تلقائيًا', on: function(){} });
  sheet(m.name + (isBot ? ' · آلي' : ''), rows);
}

/* شيت الصلاحيات: الأدمن بس (شيك بوكس + حفظ) */
function permsSheet(m){
  var cur = m.permissions || {};
  var picked = {};
  PERM_LIST.forEach(function(p){ picked[p.k] = (cur[p.k] === true); });
  var ov = el('div','ov');
  var sh = el('div','sheet');
  sh.appendChild(el('div','sheet-title','صلاحيات ' + m.name));
  PERM_LIST.forEach(function(p){
    var row = el('label','perm-row');
    row.style.cssText = 'display:flex;align-items:center;gap:10px;padding:12px 8px;color:#E8F5F1;font-size:15px;direction:rtl;';
    var cb = el('input');
    cb.type = 'checkbox'; cb.checked = picked[p.k];
    cb.style.cssText = 'width:20px;height:20px;accent-color:#22C6A0;';
    cb.onchange = function(){ picked[p.k] = cb.checked; };
    row.appendChild(cb);
    row.appendChild(el('span', null, p.t));
    sh.appendChild(row);
  });
  var save = el('button','sheet-row','حفظ الصلاحيات');
  save.style.cssText = 'background:linear-gradient(90deg,#7CE7C4,#22C6A0);color:#04120F;font-weight:700;text-align:center;margin-top:8px;';
  save.onclick = function(){
    closeSheet();
    if (!hasNative('setPerms')){ needUpdate(); return; }
    native('setPerms', m.id, JSON.stringify(picked));
    native('toast','بيتحفظ…');
  };
  sh.appendChild(save);
  var c = el('button','sheet-row cancel','إلغاء');
  c.onclick = closeSheet;
  sh.appendChild(c);
  ov.appendChild(sh);
  ov.onclick = function(e){ if (e.target === ov) closeSheet(); };
  document.body.appendChild(ov);
}

function renderAdmin(v, wrap){
  HOST = jparse(native('hostState'), {}) || HOST;
  INVITES = HOST.invites || [];
  try { var ac = annCard(); if (ac) v.appendChild(ac); } catch(e){}
  try { var yl = ytLogCard(); if (yl) v.appendChild(yl); } catch(e){}
  try { var rvc = rvAdminCard(); if (rvc) v.appendChild(rvc); } catch(e){}
  try { var sgc = signupCard(); if (sgc) v.appendChild(sgc); } catch(e){}
  try { var ivc = inviteCard(); if (ivc) v.appendChild(ivc); } catch(e){}

  if (can('rooms')){
  var rc = el('div','card');
  rc.appendChild(el('div','pname','غرفة جديدة'));
  rc.appendChild(el('div','li-sub','كل الأعضاء بيشوفوا كل الغرف ويتنقلوا بينها من غير إضافة.'));
  var rn = el('input'); rn.placeholder = 'اسم الغرفة';
  rc.appendChild(rn);
  var privRow = el('label','perm-row');
  privRow.style.cssText = 'display:flex;align-items:center;gap:10px;padding:10px 4px;color:#7E9A93;font-size:14px;direction:rtl;';
  var privCb = el('input'); privCb.type = 'checkbox'; privCb.disabled = true;
  privCb.style.cssText = 'width:20px;height:20px;';
  privRow.appendChild(privCb);
  privRow.appendChild(el('span', null, 'غرفة خاصة (قريبًا)'));
  rc.appendChild(privRow);
  var rcBtn = el('button','btn primary wide','اعمل الغرفة');
  rcBtn.onclick = function(){
    if (!rn.value.trim()){ native('toast','اكتب اسم الغرفة'); return; }
    native('createRoom', rn.value.trim(), '', '');
  };
  rc.appendChild(rcBtn);
  wrap.appendChild(rc);

  var rmc = el('div','card');
  rmc.appendChild(el('div','pname','الغرف (' + ROOMS.length + ')'));
  if (!ROOMS.length) rmc.appendChild(el('div','li-sub','لسه مفيش غرف.'));
  ROOMS.forEach(function(r){
    var li = el('div','li');
    var tag = el('div','roomtag');
    tag.appendChild(svgEl(ICON.hash, 15));
    li.appendChild(tag);
    var nm = el('input'); nm.value = r.name; nm.placeholder = 'اسم الغرفة';
    nm.className = 'roomname';
    li.appendChild(nm);
    if (r.private) li.appendChild(el('span','chip','خاصة'));
    var acts = el('div','li-actions');
    var bn = el('button','chip','ممنوعين');
    bn.onclick = function(){ roomBansSheet(r); };
    acts.appendChild(bn);
    var sv = el('button','chip ok','حفظ');
    sv.onclick = function(){
      var v = nm.value.trim();
      if (!v){ native('toast','اكتب الاسم'); return; }
      if (!hasNative('roomRename')){ needUpdate(); return; }
      native('roomRename', r.id, v);
    };
    var dl = el('button','icon-btn','✕');
    dl.onclick = function(){
      if (!hasNative('roomDelete')){ needUpdate(); return; }
      sheet('مسح الغرفة ' + r.name + '؟', [
        { label: 'امسح الغرفة وكل رسايلها', danger: true, on: function(){ native('roomDelete', r.id); } }
      ]);
    };
    acts.appendChild(sv); acts.appendChild(dl);
    li.appendChild(acts);
    rmc.appendChild(li);
  });
  wrap.appendChild(rmc);
  }

  if (can('broadcast')){
  var bcc = el('div','card');
  bcc.appendChild(el('div','pname','بث مشترك'));
  bcc.appendChild(el('div','li-sub','اختار ملف صوت أو فيديو، وكل الأعضاء هيسمعوا نفس اللحظة.'));
  var bti = el('input'); bti.placeholder = 'اسم المقطوعة (اختياري)';
  bcc.appendChild(bti);
  var bRow = el('div','li-actions');
  var bA = el('button','chip','🎵 صوت'); bA.onclick = function(){ native('pickBroadcastMedia','audio'); };
  var bV = el('button','chip','🎬 فيديو'); bV.onclick = function(){ native('pickBroadcastMedia','video'); };
  bRow.appendChild(bA); bRow.appendChild(bV);
  bcc.appendChild(bRow);
  bcc.appendChild(el('div','li-sub','مسموح لحد ٥٠ ميجا. لو الملف مش بيتشغل عند الأعضاء جرّب mp3 للصوت أو mp4 للفيديو.'));
  if (BCPROG > 0 && BCPROG < 100){
    var pr = el('div','li-sub','بيرفع… ' + BCPROG + '%');
    bcc.appendChild(pr);
  }
  if (BCMEDIA) bcc.appendChild(el('div','li-sub','الملف جاهز — ' + BCMEDIA_KIND + (BCSIZE ? (' · ' + Math.round(BCSIZE/1024/1024*10)/10 + ' ميجا') : '')));
  var bStart = el('button','btn primary wide','ابدأ البث');
  bStart.onclick = function(){
    if (!BCMEDIA){ native('toast','اختار ملف الأول'); return; }
    native('startBroadcast', BCMEDIA, bti.value.trim(), BCMEDIA_KIND);
    native('toast','بدأ البث');
  };
  bcc.appendChild(bStart);
  if (BC && BC.playing){
    var bStop = el('button','btn warn wide','إيقاف البث');
    bStop.onclick = function(){ native('stopBroadcast'); };
    bcc.appendChild(bStop);
  }
  wrap.appendChild(bcc);
  }

  if (isAdminU()){
  var pc = el('div','card');
  pc.appendChild(el('div','pname','طلبات انضمام (' + (HOST.pending || []).length + ')'));
  if (!(HOST.pending || []).length) pc.appendChild(el('div','li-sub','مفيش طلبات دلوقتي.'));
  (HOST.pending || []).forEach(function(p){
    var li = el('div','li');
    var l = el('div','li-main');
    l.appendChild(el('div','li-title', p.name));
    if (p.note) l.appendChild(el('div','li-sub', p.note));
    if (p.created) l.appendChild(el('div','li-sub', hhmm(p.created)));
    li.appendChild(l);
    var r = el('div','li-actions');
    var ok = el('button','chip ok','موافقة');
    ok.onclick = function(){ native('approve', p.id); setTimeout(refreshHost, 600); };
    var no = el('button','chip warn','رفض');
    no.onclick = function(){ native('deny', p.id); setTimeout(refreshHost, 600); };
    r.appendChild(ok); r.appendChild(no); li.appendChild(r);
    pc.appendChild(li);
  });
  wrap.appendChild(pc);
  }

  if (can('messages')){
    var pim = jparse(native('pendingImages'), []) || [];
    var pcm = el('div','card');
    pcm.appendChild(el('div','pname','مراجعة الصور (' + pim.length + ')'));
    if (!pim.length) pcm.appendChild(el('div','note','مفيش صور مستنية مراجعة.'));
    pim.forEach(function(im){
      var row = el('div','li');
      var th = el('img'); th.className = 'modthumb'; th.src = im.url || '';
      row.appendChild(th);
      var lm = el('div','li-main');
      lm.appendChild(el('div','li-title', im.name || 'عضو'));
      lm.appendChild(el('div','li-sub', hhmm(im.ts)));
      row.appendChild(lm);
      var acts = el('div','li-actions');
      var okb = el('button','chip ok','موافقة');
      okb.onclick = function(){ native('approveImage', im.id); };
      var nob = el('button','chip warn','رفض');
      nob.onclick = function(){ native('rejectImage', im.id); };
      acts.appendChild(okb); acts.appendChild(nob); row.appendChild(acts);
      pcm.appendChild(row);
    });
    wrap.appendChild(pcm);

    var wl = jparse(native('bannedWords'), []) || [];
    var wcm = el('div','card');
    wcm.appendChild(el('div','pname','كلمات ممنوعة (' + wl.length + ')'));
    wcm.appendChild(el('div','note','بتتفحص على السيرفر قبل ما الرسالة تتبعت — مش في الواجهة.'));
    var wi = el('input'); wi.placeholder = 'كلمة جديدة';
    var wb = el('button','btn primary','أضف كلمة');
    wb.onclick = function(){
      var v2 = wi.value.trim();
      if (!v2){ native('toast','اكتب الكلمة'); return; }
      native('addBannedWord', v2); wi.value = '';
    };
    wcm.appendChild(wi); wcm.appendChild(wb);
    var wch = el('div','members');
    wl.forEach(function(w){
      var c2 = el('span','chip wordchip', w);
      var x2 = el('span','wx','✕');
      x2.onclick = function(){ native('delBannedWord', w); };
      c2.appendChild(x2);
      wch.appendChild(c2);
    });
    wcm.appendChild(wch);
    wrap.appendChild(wcm);
  }

  if (can('stats')){
    var sc = el('div','card');
    sc.appendChild(el('div','pname','أرقام وإحصاءات'));
    var sOut = el('div','note','—');
    var sb = el('button','btn wide','اعرض الأرقام');
    sb.onclick = function(){
      if (!hasNative('stats')){ needUpdate(); return; }
      var s = jparse(native('stats'), null) || {};
      if (s.ok === false){ sOut.textContent = 'مش مسموح'; return; }
      sOut.textContent = 'أعضاء: ' + (s.members || 0) + ' · مشرفين: ' + (s.moderators || 0)
        + ' · محظورين: ' + (s.banned || 0) + ' · طلبات: ' + (s.pending || 0)
        + ' · رسايل: ' + (s.messages || 0) + ' · غرف: ' + (s.rooms || 0);
    };
    sc.appendChild(sb); sc.appendChild(sOut);
    wrap.appendChild(sc);
  }

  var mc = el('div','card');
  var all = (HOST.members || []).filter(function(m){ return m.status === 'active' || m.status === 'banned'; });
  mc.appendChild(el('div','pname','الأعضاء (' + all.filter(function(m){ return m.status === 'active'; }).length + ')'));
  if (!all.length) mc.appendChild(el('div','li-sub','لسه مفيش حد انضم.'));
  all.forEach(function(m){
    var li = el('div','li tap');
    var av = el('div','avatar', initial(m.name));
    li.appendChild(av);
    var l = el('div','li-main');
    l.appendChild(el('div','li-title', m.name + (m.role === 'admin' ? ' (أدمن)' : (m.role === 'moderator' ? ' (مشرف)' : ''))));
    var sub = m.status === 'banned' ? 'محظور' : (m.muted ? (m.mute_forever ? 'مكتوم دايمًا' : 'مكتوم') : 'متاح');
    l.appendChild(el('div','li-sub', sub));
    li.appendChild(l);
    var arrow = el('div','chev','›');
    li.appendChild(arrow);
    li.onclick = function(){
      if (m.role === 'admin') { sheet(m.name, [{ label: 'إرسال رسالة خاصة', on: function(){ CHAT='dm'; DM_WITH=m.id; native('setOpenChat', dmId(myId(), m.id)); render(); } }]); return; }
      memberSheet(m);
    };
    mc.appendChild(li);
  });
  wrap.appendChild(mc);

  v.appendChild(wrap);
}

/* ---------- أحداث ---------- */
var REASONS = {
  bad_code:'الكود غلط — اتأكد إنك كتبته صح (حروف وأرقام إنجليزي).',
  used:'الكود ده اتستخدم قبل كده — كل كود لشخص واحد.',
  canceled:'الكود ده ملغي.', rejected:'الأدمن رفض الطلب.',
  removed:'مش مسموح لك تدخل تاني.', no_code:'أكواد الدعوة اتلغت — استخدم رابط الدعوة أو اطلب انضمام.', bad_code:'رابط الدعوة مش صح أو ملغي.', weak_pass:'الباسورد لازم ٦ حروف على الأقل.',
  unknown:'الجهاز مش معروف — جرّب تدخل تاني.',
  signup_closed:'التسجيل مقفول دلوقتي — كلّم الأدمن.',
  net:'مفيش اتصال بالسيرفر — اتأكد من النت وجرّب تاني.',
  offline:'مفيش نت — جرّب تاني لما النت يرجع.',
  name:'اكتب اسمك الأول.', name_taken:'الاسم ده محجوز عندنا — جرّب اسم تاني أو كلّم الأدمن.',
  request:'الطلب مابعتش — جرّب تاني.',
  muted:'إنت مكتوم — الأدمن قافل الإرسال عنك مؤقتًا.',
  banned:'إنت محظور — مش مسموح لك تدخل أو تبعت.',
  weak_pass:'الباسورد لازم ٦ حروف على الأقل.',
  bad_login:'الاسم أو الباسورد غلط.',
  too_many:'محاولات كتير — استنى ساعة وجرّب تاني.',
  not_active:'حسابك مش مفعّل — كلّم الأدمن.'
};

window.onEvent = function(raw){
  try { onEventInner(raw); } catch(e){ showErr('onEvent: ' + (e && e.message ? e.message : e)); }
};
function onEventInner(raw){
  var e = jparse(raw, {});
  var t = e.t || '';
  if (t === 'host_state'){ HOST = e; INVITES = jparse(native('invites'), []); MEMBERS = (e.members || []).filter(function(m){ return m.status === 'active'; }); render(); return; }
  if (t === 'host_started' || t === 'host_stopped' || t === 'host_error'){ if (e.msg) native('toast', e.msg); setTimeout(refreshHost, 500); return; }
  if (t === 'cli_state'){ CLI.state = e.state; if (e.me) CLI.me = e.me; render(); return; }
  if (t === 'welcome'){
    MEMBERS = e.members || []; ROOMS = e.rooms || []; CLI.me = e.me ? e.me.id : CLI.me;
    if (typeof e.wtext === 'string' && e.wtext.length) WELCOME.text = e.wtext;
    WELCOME.show = (e.wshow === true);
    /* بندمج مش بنستبدل: لو الرد فاضي أو ناقص، الرسايل القديمة بتفضل مكانها */
    if (e.ok !== false){
      var byc = groupByChat(e.messages || []);
      Object.keys(byc).forEach(function(c){
        var arr = byc[c] || [];
        if (arr.length > 50){ OLDER_DONE[c] = false; arr = arr.slice(-50); }   /* آخر 50 بس — الأقدم بالتمرير */
        mergeMsgs(c, arr);
      });
      cacheSave();
    }
    CLI.state = 'active'; native('setOpenChat', CHAT === 'public' ? 'public' : curChat());
    render();
    setTimeout(function(){ try { scrollEnd(false); } catch(e){} }, 30);
    setTimeout(function(){ try { scrollEnd(false); } catch(e){} }, 300);
    try { fastPollStart(); } catch(e){}
    return;
  }
  if (t === 'denied'){
    DENY_MSG = REASONS[e.reason] || ('مش قادر أدخل (' + (e.reason || '؟') + ')');
    if (e.detail) DENY_MSG = DENY_MSG + '\n' + e.detail;
    native('toast', DENY_MSG);
    CLI.state = 'denied'; render();
    var jd = document.getElementById('joinstatus');
    if (jd){ jd.textContent = DENY_MSG; jd.style.fontSize = '15px'; jd.style.fontWeight = '600'; jd.style.whiteSpace = 'pre-wrap'; jd.style.textAlign = 'left'; jd.style.direction = 'ltr'; }
    return;
  }
  if (t === 'kicked'){ CLI.state = 'kicked'; render(); return; }
  if (t === 'older'){
    var oc = e.chat || 'public';
    var om = e.messages || [];
    OLDER_LOADING[oc] = false;
    mergeMsgs(oc, om);
    if (e.failed !== true && om.length < 100){ OLDER_DONE[oc] = true; }
    cacheSave(); render(); return;
  }
  if (t === 'msg'){
    var chat = e.chat || 'public';
    if (!MS[chat]) MS[chat] = [];
    if (MS[chat].some(function(x){ return x.id === e.id; })) return;      /* مفيش تكرار */
    if (e.member_id === myId() && PENDING[chat] && PENDING[chat].length){
      var txt = (e.text || '').trim();
      PENDING[chat] = PENDING[chat].filter(function(p){ return p.text.trim() !== txt; });
      try { removePendingNodes(txt); } catch(x){}
    }
    mergeMsgs(chat, [e]);
    if (e.id > FASTP.lastId) FASTP.lastId = e.id;
    cacheSave();
    if (e.member_id !== myId() && mentionsMe(e.text || '') && native('mentionOn') === true) native('mentionTry');
    var dmOpen = (DMWIN.open && !DMWIN.min && DM_WITH && chat === dmId(myId(), DM_WITH));
    if (!dmOpen && (chat !== curChat() || CHAT === 'dm' && !DM_WITH)) UNREAD[chat] = (UNREAD[chat] || 0) + 1;
    if (appendMsgs(chat, [e])) return;                                    /* اتضافت في مكانها */
    render(); return;
  }

  if (t === 'presence'){
    PRES_AT = Date.now(); PRES_STALE = false;
    var plist = e.list || [], i2, sig = '';
    for (i2=0; i2<plist.length; i2++){
      var pp = plist[i2];
      PRES[pp.id] = pp.seen_s;
      var tc = pp.typing || '';
      if (tc){ if (!TYP[tc]) TYP[tc] = {}; TYP[tc][pp.id] = Date.now(); }
      else { for (var c2 in TYP){ if (TYP[c2][pp.id]) delete TYP[c2][pp.id]; } }
      sig += pp.id + ':' + ((pp.seen_s >= 0 && pp.seen_s < 60) ? 1 : 0) + ':' + tc + '|';
    }
    var anyT = false;
    for (var c3 in TYP){ for (var k3 in TYP[c3]){ if (TYP[c3][k3]) anyT = true; } }
    if (sig !== PRES_SIG){ PRES_SIG = sig; applyLive(); }
    if (anyT) armTypingRender();
    return;
  }
  if (t === 'receipts'){
    var rr = e.r || [], chg = false, i3;
    for (i3=0; i3<rr.length; i3++){
      var it = rr[i3], old = REC[it[0]];
      if (!old || old.d !== it[1] || old.r !== it[2]) chg = true;
      REC[it[0]] = { d: it[1], r: it[2] };
    }
    if (chg && (e.chat || '') === curChat()) applyLive();
    return;
  }
  if (t === 'rec_perm'){ native('toast','اسمح للميكروفون عشان تسجل صوت'); return; }
  if (t === 'rec_denied'){ REC.on = false; native('toast','لازم تسمح بالميكروفون من إعدادات التطبيق'); render(); return; }
  if (t === 'rec_started'){ REC.on = true; REC.t0 = Date.now(); REC.up = -1; render(); recTimerStart(); return; }
  if (t === 'rec_cancel'){ REC.on = false; REC.up = -1; render(); return; }
  if (t === 'rec_up'){ REC.up = e.p || 0; var rh = document.querySelector('.rechint'); if (rh) rh.textContent = 'بيرفع… ' + REC.up + '%'; return; }
  if (t === 'rec_sent'){ REC.on = false; REC.up = -1; native('toast','الرسالة الصوتية اتبعتت'); return; }
  if (t === 'rec_error'){
    REC.on = false; REC.up = -1;
    native('toast', e.reason === 'upload' ? 'الصوت مرفوعش — جرّب تاني'
      : (e.reason === 'short' ? 'التسجيل قصير جدًا' : (e.reason === 'busy' ? 'فيه تسجيل شغال' : 'مش قادر أسجل — جرّب تاني')));
    render(); return;
  }
  if (t === 'sent'){
    var ch = curChat();
    Object.keys(PENDING).forEach(function(k){
      PENDING[k] = (PENDING[k] || []).filter(function(p){ return p.lid !== e.lid; });
    });
    render(); return;
  }
  if (t === 'room_created'){
    var r6 = e.result || {};
    native('toast', r6.ok ? ('الغرفة اتعملت: ' + (r6.name || '')) : (r6.reason === 'not_allowed' ? 'مش معاك صلاحية الغرف' : 'مش قادر أعمل الغرفة'));
    if (r6.ok) setTimeout(function(){ try { native('refresh'); } catch(err){} }, 300);
    return;
  }
  if (t === 'room_edit'){
    var re = e.result || {};
    native('toast', re.ok ? 'اتحفظ' : (re.reason === 'not_allowed' ? 'مش معاك صلاحية الغرف' : 'مش قادر'));
    setTimeout(function(){ try { native('refresh'); } catch(err){} }, 300);
    return;
  }
  if (t === 'room_ban'){
    var rb = e.result || {};
    native('toast', rb.ok ? 'اتنفذ' : (rb.reason === 'not_allowed' ? 'مش مسموح' : (rb.reason === 'self' ? 'مش تمنع نفسك' : 'مش قادر')));
    setTimeout(function(){ try { native('refresh'); } catch(err){} }, 300);
    return;
  }
  if (t === 'img_mod'){
    native('toast', e.ok ? 'اتنفذ' : 'مش قادر');
    render(); return;
  }
  if (t === 'words_changed'){
    var rwc = e.result || {};
    native('toast', rwc.ok ? 'اتحفظ' : (rwc.reason === 'short' ? 'الكلمة قصيرة' : 'مش قادر'));
    render(); return;
  }
  if (t === 'welcome_set'){
    var rw = e.result || {};
    if (rw.ok){ WELCOME.text = rw.text || WELCOME.text; native('toast','نص الترحيب اتحفظ'); }
    else native('toast', rw.reason === 'not_admin' ? 'الأدمن بس' : 'مش قادر أحفظ');
    render(); return;
  }
  if (t === 'welcome_sent'){
    var rws = e.result || {};
    native('toast', rws.ok ? 'الترحيب اتبعت في الشات' : 'مش قادر أبعت');
    if (rws.ok) setTimeout(function(){ try { native('refresh'); } catch(err){} }, 400);
    return;
  }
  if (t === 'perms_set'){
    var rp = e.result || {};
    native('toast', rp.ok ? 'الصلاحيات اتحفظت' : (rp.reason === 'not_admin' ? 'الأدمن بس' : 'مش قادر أحفظ'));
    setTimeout(refreshHost, 500); return;
  }
  if (t === 'msg_del'){
    var rd = e.result || {};
    if (rd.ok){
      Object.keys(MS).forEach(function(k){ MS[k] = (MS[k] || []).filter(function(x){ return x.id !== e.id; }); });
    }
    native('toast', rd.ok ? 'الرسالة اتمسحت' : (rd.reason === 'not_allowed' ? 'مش معاك صلاحية المسح' : 'مش قادر'));
    render(); return;
  }
  if (t === 'role_set'){
    var r7 = e.result || {};
    native('toast', r7.ok ? 'الدور اتغير' : (r7.reason === 'last_admin' ? 'مينفعش تشيل آخر أدمن' : 'مش قادر أغيّر الدور'));
    setTimeout(refreshHost, 500); return;
  }
  if (t === 'radio_state'){
    var ridx = -1;
    for (var ri = 0; ri < RADIO.list.length; ri++){ if (RADIO.list[ri].u === e.url){ ridx = ri; break; } }
    if (e.state === 'playing'){ RADIO.playing = true; RADIO.loading = false; RADIO.err = ''; if (ridx >= 0) RADIO.i = ridx; }
    else if (e.state === 'loading'){ RADIO.loading = true; RADIO.playing = false; if (ridx >= 0) RADIO.i = ridx; }
    else if (e.state === 'error'){ RADIO.playing = false; RADIO.loading = false; RADIO.err = 'net'; }
    else { RADIO.playing = false; RADIO.loading = false; RADIO.i = -1; }
    render();
    return;
  }
  if (t === 'upd_total'){ updPaint(0, 'بننزل…'); return; }
  if (t === 'upd_progress'){ updPaint(e.pct || 0, 'بننزل… ' + (e.pct || 0) + '%'); return; }
  if (t === 'upd_retry'){ updPaint((UPD && UPD.pct > 0) ? UPD.pct : 0, 'التنزيل اتقطع — بنكمّل…'); return; }
  if (t === 'upd_done'){
    updPaint(100, 'اتحمّل — بيفتح المثبّت');
    native('toast','الملف اتحمّل (' + Math.round((e.size || 0)/1024/1024*10)/10 + ' ميجا)');
    return;
  }
  if (t === 'upd_installer'){ native('toast','بيفتح المثبّت…'); return; }
  if (t === 'upd_need_perm'){
    native('toast','لازم تسمح للتطبيق يثبّت تطبيقات');
    var acts = document.querySelectorAll('.li-actions');
    var box2 = acts.length ? acts[acts.length-1] : null;
    if (box2){
      box2.style.display = 'flex';
      box2.innerHTML = '';
      var b1 = el('button','chip ok','افتح إعدادات التثبيت');
      b1.onclick = function(){ native('openInstallSettings'); };
      var b2 = el('button','chip','بعد ما تسمح — ثبّت');
      b2.onclick = function(){ native('installApkNow'); };
      var b3 = el('button','chip','افتح في المتصفح');
      b3.onclick = function(){ native('openUpdateInBrowser'); };
      box2.appendChild(b1); box2.appendChild(b2); box2.appendChild(b3);
    }
    return;
  }
  if (t === 'upd_sig_mismatch'){ UPD.sig = true; try { native('toast','النسخة الجديدة موقّعة بمفتاح مختلف'); } catch(e){} render(); return; }
  if (t === 'upd_error'){
    var map = {net:'التحميل فشل — اتأكد من النت وجرّب تاني', no_url:'مفيش لينك تحديث', incomplete:'التحميل مكملش — جرّب تاني', bad_file:'الملف اللي اتحمّل مش سليم — جرّب تاني', no_installer:'مفيش مثبّت على الجهاز', settings:'مش قادر أفتح الإعدادات', browser:'مش قادر أفتح المتصفح'};
    native('toast', map[e.reason] || ('التحميل فشل (' + (e.reason || '') + ')'));
    var acts2 = document.querySelectorAll('.li-actions');
    var box3 = acts2.length ? acts2[acts2.length-1] : null;
    if (box3){
      box3.style.display = 'flex';
      box3.innerHTML = '';
      var r1 = el('button','chip ok','جرّب تاني');
      r1.onclick = function(){ native('installUpdate'); };
      var r2 = el('button','chip','افتح في المتصفح');
      r2.onclick = function(){ native('openUpdateInBrowser'); };
      box3.appendChild(r1); box3.appendChild(r2);
    }
    return;
  }
  if (t === 'bc_progress'){
    BCPROG = e.pct || 0;
    if (CHAT === 'admin') render();
    return;
  }
  if (t === 'bc_media_error'){
    BCPROG = 0;
    var rs = e.reason === 'size' ? 'الملف أكبر من ٥٠ ميجا' : (e.reason === 'upload' ? 'الرفع فشل — جرّب تاني' : 'مش قادر أقرا الملف');
    native('toast', rs);
    if (CHAT === 'admin') render();
    return;
  }
  if (t === 'bc_media'){
    if (e.url){ BCMEDIA = e.url; BCMEDIA_KIND = e.kind || 'audio'; BCPROG = 100; BCSIZE = e.size || 0; native('toast','الملف اترفع'); if (CHAT === 'admin') render(); }
    else native('toast','الملف مارفعش — جرّب تاني');
    render(); return;
  }
  if (t === 'bc_state'){ bcApply(e.st); return; }
  if (t === 'bc_changed'){ bcSync(); return; }
  if (t === 'hidden_set'){
    var r5 = e.result || {};
    native('toast', r5.ok ? (r5.hidden ? 'الوضع المخفي اتفعّل' : 'الوضع المخفي اتقفل') : 'مش قادر أغيّر الوضع');
    render(); return;
  }
  if (t === 'toast'){ native('toast', e.text || ''); return; }
  if (t === 'name_changed'){
    var r1 = e.result || {};
    if (r1.ok){ NAME = r1.name || NAME; native('toast','الاسم اتغير'); } else native('toast', r1.reason === 'name_taken' ? 'الاسم ده محجوز' : 'مش قادر أغيّر الاسم');
    render(); return;
  }
  if (t === 'pass_changed'){
    var r2 = e.result || {};
    native('toast', r2.ok ? 'الباسورد اتغير' : (r2.reason === 'bad_old' ? 'الباسورد القديم غلط' : (r2.reason === 'weak_pass' ? 'الباسورد الجديد قصير' : 'مش قادر أغيّر الباسورد')));
    var cs = document.getElementById('chgstatus');
    if (cs) cs.textContent = r2.ok ? 'تم تغيير الباسورد ✓' : 'فشل: ' + (r2.reason || '؟');
    return;
  }
  if (t === 'pass_reset'){
    var r3 = e.result || {};
    if (r3.ok) native('toast','الباسورد المؤقت: ' + r3.password);
    else native('toast','مش قادر أعمل باسورد مؤقت');
    return;
  }
  if (t === 'copied'){ native('toast','النتيجة اتنسخت'); return; }
  if (t === 'cloud_test'){
    var r = e.result || {};
    var s2 = document.getElementById('joinstatus');
    var msg = (r.code === 200 ? 'الاتصال تمام ✓' : 'مشكلة في الاتصال ✗') + '\nHTTP ' + r.code
      + (r.body ? ('\n' + r.body) : '') + (r.url ? ('\n' + r.url) : '');
    if (s2){
      s2.textContent = msg;
      s2.style.fontSize = '15px'; s2.style.fontWeight = '600';
      s2.style.whiteSpace = 'pre-wrap'; s2.style.textAlign = 'left'; s2.style.direction = 'ltr';
    } else native('toast', msg);
    native('copyText', msg);
    return;
  }
  if (t === 'picked'){ nsfwGuard(e.data, curChat()); return; }
  if (t === 'pick_error'){ native('toast','مش قادر أفتح الصورة'); return; }
  if (t === 'refresh'){ if (MODE === 'host') refreshHost(); return; }
}

boot();
