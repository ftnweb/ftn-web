/* =========================================================================
   Ftn Web Bridge — نفس واجهة التطبيق بالحرف، بس بدل جسر أندرويد:
   نداءات مباشرة على Supabase REST بنفس المشروع ونفس الحسابات والرسايل.
   ملف واحد بس زيادة على ملفات الواجهة (app.js / style.css / player.html).
   ========================================================================= */
(function(){
  var BASE = 'https://ljzybbtplcuuswkgksfi.supabase.co';
  var KEY  = 'sb_publishable_I5hINusIMJnrQph_ZAb-tA_VE9PRLy6';
  var LS = window.localStorage;

  function ls(k, v){
    try {
      if (v === undefined) return LS.getItem(k) || '';
      if (v === null || v === '') LS.removeItem(k); else LS.setItem(k, v);
    } catch(e){}
    return '';
  }
  function token(){ return ls('ftn_token'); }
  function setToken(t){ ls('ftn_token', t || ''); }
  function myId(){ return parseInt(ls('ftn_id') || '0', 10) || 0; }
  function myName(){ return ls('ftn_name'); }
  function myRole(){ return ls('ftn_role'); }
  function myPerms(){ return ls('ftn_perms') || '{}'; }

  /* ---------- نداء سيرفر متزامن (زي الجسر الأصلي بالظبط) ---------- */
  function rpcSync(fn, body){
    var b = body || {};
    if (typeof b === 'string'){ try { b = JSON.parse(b || '{}'); } catch(e){ b = {}; } }
    var t = token();
    if (t && !b.p_token) b.p_token = t;
    try {
      var x = new XMLHttpRequest();
      x.open('POST', BASE + '/rest/v1/rpc/' + fn, false);
      x.setRequestHeader('apikey', KEY);
      x.setRequestHeader('Authorization', 'Bearer ' + KEY);
      x.setRequestHeader('Content-Type', 'application/json');
      x.send(JSON.stringify(b));
      if (x.status < 200 || x.status >= 300){ console.warn('rpc', fn, x.status, x.responseText); return ''; }
      return x.responseText || '';
    } catch(e){ console.warn('rpc', fn, e); return ''; }
  }
  function rpcJson(fn, body){
    var r = rpcSync(fn, body);
    if (!r) return null;
    try { return JSON.parse(r); } catch(e){ return null; }
  }

  /* ---------- الأحداث للواجهة ---------- */
  var QUEUE = [];
  function emit(obj){
    var raw = typeof obj === 'string' ? obj : JSON.stringify(obj);
    if (typeof window.onEvent === 'function'){
      try { window.onEvent(raw); return; } catch(e){ console.warn('onEvent', e); }
    }
    QUEUE.push(raw);
    if (QUEUE.length > 200) QUEUE.shift();
  }
  function flush(){
    if (typeof window.onEvent !== 'function') return;
    var q = QUEUE; QUEUE = [];
    for (var i=0;i<q.length;i++){ try { window.onEvent(q[i]); } catch(e){} }
  }
  setInterval(flush, 120);

  /* ---------- الجلسة ---------- */
  var ST = { state: 'idle', lastId: 0, openChat: 'public', timer: 0, busy: false,
             lastPres: 0, lastRec: 0, lastSeen: 0, me: 0, name: '', role: '', started: false };

  function state(s){ ST.state = s; emit({ t:'cli_state', state: s }); }

  function startSession(){
    if (ST.started) return;
    var t = token();
    if (!t){ state('idle'); return; }
    ST.started = true;
    state('connecting');
    var ms = rpcJson('my_state', {});
    if (!ms || !ms.ok){
      setToken(''); ST.started = false; state('idle'); return;
    }
    if (ms.status === 'pending'){ state('pending'); ST.started = false; return; }
    if (ms.status === 'removed' || ms.status === 'rejected'){
      setToken(''); ST.started = false;
      emit({ t:'denied', reason: ms.status });
      return;
    }
    ST.me = ms.id || 0; ST.name = ms.name || ''; ST.role = ms.role || 'member';
    ls('ftn_id', String(ST.me)); ls('ftn_name', ST.name); ls('ftn_role', ST.role);
    var perms = rpcSync('my_perms', {});
    if (perms) ls('ftn_perms', perms);

    var members = rpcSync('list_members', {}) || '[]';
    var msgs = rpcSync('fetch_messages', { p_after: 0, p_limit: 300 }) || '[]';
    var rooms = rpcSync('rooms_list', {}) || '[]';
    var wst = rpcJson('welcome_state', {}) || {};

    var arr = [];
    try { arr = JSON.parse(msgs) || []; } catch(e){ arr = []; }
    for (var i=0;i<arr.length;i++){ if (arr[i] && arr[i].id > ST.lastId) ST.lastId = arr[i].id; }

    emit({ t:'welcome', ok: msgs.trim().charAt(0) === '[', me:{ id: ST.me, name: ST.name },
           members: JSON.parse(members || '[]'), messages: arr, rooms: JSON.parse(rooms || '[]'),
           wtext: wst.text || '', wshow: !!wst.show });
    state('active');
    pollStart();
  }

  function pollStart(){
    if (ST.timer) return;
    ST.timer = setInterval(pollTick, 1000);
  }
  function pollStop(){ if (ST.timer){ clearInterval(ST.timer); ST.timer = 0; } }

  function pollTick(){
    if (ST.busy || ST.state !== 'active' || !token()) return;
    if (document.hidden){ if (Date.now() - (ST.hid || 0) < 8000) return; ST.hid = Date.now(); }
    ST.busy = true;
    var done = function(){ ST.busy = false; };

    var arr = rpcJson('fetch_messages', { p_after: ST.lastId, p_limit: 100 });
    if (arr && arr.length){
      var byChat = {};
      for (var i=0;i<arr.length;i++){
        var m = arr[i];
        if (!m || !m.id) continue;
        if (m.id > ST.lastId) ST.lastId = m.id;
        emit({ t:'msg', id: m.id, chat: m.chat, member_id: m.member_id, name: m.name,
               kind: m.kind, text: m.text, img: m.img || '', ts: m.ts, reply_to: m.reply_to || 0, dur: m.dur || 0 });
        if (m.member_id !== ST.me){ ntfShow(m); if (document.hidden) ntfTitle(NTF.unread + 1); }
        if (m.member_id !== ST.me){
          var c = m.chat || 'public';
          if (!byChat[c]) byChat[c] = [];
          byChat[c].push(m.id);
        }
      }
      var now = Date.now();
      for (var c2 in byChat){
        var ids = '[' + byChat[c2].join(',') + ']';
        rpcSync('mark_delivered', { p_ids: ids });
        if (c2 === ST.openChat && now - ST.lastSeen > 1200){ ST.lastSeen = now; rpcSync('mark_read', { p_ids: ids }); }
      }
    }

    var now2 = Date.now();
    if (now2 - ST.lastPres > 2000){
      ST.lastPres = now2;
      rpcSync('seen', {});
      var pj = rpcJson('presence', {});
      if (pj) emit({ t:'presence', list: pj });
    }
    if (now2 - ST.lastRec > 1500 && ST.openChat){
      ST.lastRec = now2;
      var rj = rpcJson('receipts', { p_chat: ST.openChat, p_since: 0 });
      if (rj) emit({ t:'receipts', chat: ST.openChat, r: rj });
    }
    done();
  }

  /* ---------- أدوات صغيرة ---------- */
  function toast(text){
    var d = document.getElementById('webt');
    if (!d){
      d = document.createElement('div'); d.id = 'webt';
      d.style.cssText = 'position:fixed;left:50%;transform:translateX(-50%);bottom:84px;z-index:99999;' +
        'background:#12172B;color:#fff;font:600 13px system-ui;padding:10px 16px;border-radius:12px;' +
        'box-shadow:0 10px 26px #0006;opacity:0;transition:opacity .18s;max-width:86vw;text-align:center';
      document.body.appendChild(d);
    }
    d.textContent = text;
    d.style.opacity = '1';
    clearTimeout(d._t);
    d._t = setTimeout(function(){ d.style.opacity = '0'; }, 2200);
  }
  function copyText(t){
    try { navigator.clipboard.writeText(t).then(function(){ toast('اتنسخ'); }); }
    catch(e){
      var a = document.createElement('textarea'); a.value = t; document.body.appendChild(a);
      a.select(); try { document.execCommand('copy'); toast('اتنسخ'); } catch(x){}
      a.remove();
    }
  }
  function shareText(t){
    if (navigator.share){ navigator.share({ text: t }).catch(function(){}); return; }
    copyText(t);
  }

  /* ---------- الجسر نفسه ---------- */
  var N = {
    /* --- الحالة --- */
    init: function(){
      var t = token();
      var mode = t ? 'member' : '';
      return JSON.stringify({ mode: mode, name: myName() || ls('ftn_pending_name'),
        host: { running:false, port:0, addr:'', pending:[] },
        cli: { state: t ? 'connecting' : 'idle', me: myId() || 0 } });
    },
    version: function(){ return 'web'; },
    uiInfo: function(){ return JSON.stringify({ version: 0, source: 'server', bytes: 0 }); },
    hostTransport: function(){ return 'cloud'; },
    setName: function(n){ ls('ftn_name', n || ''); },
    setMode: function(m){ ls('ftn_mode', m || ''); },
    resetMode: function(){ ls('ftn_mode', ''); },
    isHidden: function(){ return false; },
    setHidden: function(){},
    replay: function(){ setTimeout(function(){ try { startSession(); } catch(e){} }, 60); },
    refresh: function(){ ST.started = false; pollStop(); startSession(); },
    leave: function(){
      setToken(''); ST.started = false; pollStop(); ST.state = 'idle';
      emit({ t:'cli_state', state: 'idle' });
    },

    /* --- دخول --- */
    login: function(name, pass){
      var r = rpcJson('login_with_password', { p_name: name, p_pass: pass }) || {};
      if (r.ok && r.token){
        setToken(r.token); ls('ftn_name', name || '');
        ST.started = false;
        startSession();
      } else {
        var why = r.reason || '';
        var msg = why === 'bad_login' ? 'الاسم أو الباسورد غلط'
          : why === 'weak_pass' ? 'الباسورد لازم ٦ حروف على الأقل'
          : why === 'not_active' ? (r.status === 'pending' ? 'حسابك لسه مستني موافقة سيد' : 'الحساب مش مفعّل')
          : why === 'too_many' ? 'محاولات كتير — استنى شوية وجرب تاني'
          : ('مش قادر أدخل' + (why ? ' (' + why + ')' : ''));
        toast(msg);
        emit({ t:'cli_state', state: 'idle' });
        emit({ t:'toast', text: msg });
      }
    },
    requestJoin: function(name, note, pass){
      var r = rpcJson('request_join', { p_name: name, p_note: note || '', p_pass: pass }) || {};
      if (r.ok){
        if (r.token) setToken(r.token);
        ls('ftn_name', name || '');
        if (r.status === 'active'){ ST.started = false; startSession(); }
        else { ST.state = 'pending'; emit({ t:'cli_state', state: 'pending' }); }
      } else {
        var why = r.reason || '';
        var msg = why === 'name_taken' ? 'الاسم ده مستخدم — جرّب اسم تاني'
          : why === 'weak_pass' ? 'الباسورد لازم ٦ حروف على الأقل'
          : why === 'signup_closed' ? 'التسجيل مقفول دلوقتي — كلم سيد'
          : ('مش قادر أبعت الطلب' + (why ? ' (' + why + ')' : ''));
        toast(msg);
        emit({ t:'cli_state', state: 'idle' });
      }
    },
    changeName: function(n){
      var r = rpcJson('change_name', { p_name: n }) || {};
      emit({ t:'name_changed', ok: !!r.ok, name: r.name || n });
    },
    changePassword: function(oldP, newP){
      var r = rpcJson('change_password', { p_old: oldP, p_new: newP }) || {};
      emit({ t:'pass_changed', ok: !!r.ok, reason: r.reason || '' });
    },
    resetPass: function(id){
      var r = rpcJson('admin_reset_password', { p_id: id }) || {};
      emit({ t:'pass_reset', ok: !!r.ok, pass: r.pass || r.temp || '', reason: r.reason || '' });
    },

    /* --- حالة السيرفر --- */
    cloudStatus: function(){
      var s = rpcJson('my_state', {}) || {};
      return JSON.stringify({ ok: !!s.ok, state: ST.state, pending_requests: 0, me: ST.me });
    },
    isAdmin: function(){ return myRole() === 'admin'; },
    myRole: function(){ return myRole(); },
    myPerms: function(){ return myPerms(); },
    stats: function(){ return rpcSync('stats', {}); },
    diagText: function(){ return 'web'; },
    cloudTest: function(){ return rpcSync('my_state', {}); },
    localMessages: function(){ return '[]'; },
    history: function(){ return '[]'; },

    /* --- رسايل --- */
    setOpenChat: function(chat){ ST.openChat = chat || 'public'; },
    openChat: function(chat){ ST.openChat = chat || 'public'; },
    sendText: function(text, chat, lid, replyTo){
      var body = { p_chat: chat || 'public', p_kind: 'text', p_text: text };
      if (replyTo) body.p_reply = replyTo;
      var r = rpcJson('send_message', body) || {};
      if (r.ok){ emit({ t:'sent', lid: lid, id: r.id || 0 }); }
      else {
        emit({ t:'sent', lid: lid });
        emit({ t:'toast', text: r.reason === 'muted' ? 'إنت مكتوم — مش قادر تبعت دلوقتي'
          : r.reason === 'blocked' ? 'الرسالة فيها كلام ممنوع' : 'الرسالة مابعتتش — جرّب تاني' });
      }
    },
    sendImage: function(b64, caption, chat){
      var name = 'web/' + Date.now() + '-' + Math.floor(Math.random() * 1e6) + '.jpg';
      var bin = atob(String(b64 || '').split(',').pop() || '');
      var bytes = new Uint8Array(bin.length);
      for (var i=0;i<bin.length;i++) bytes[i] = bin.charCodeAt(i);
      fetch(BASE + '/storage/v1/object/chat/' + name, {
        method: 'POST',
        headers: { apikey: KEY, Authorization: 'Bearer ' + KEY, 'Content-Type': 'image/jpeg' },
        body: bytes
      }).then(function(r){
        if (!r.ok) throw new Error('upload');
        var url = BASE + '/storage/v1/object/public/chat/' + name;
        var rr = rpcJson('send_message', { p_chat: chat || 'public', p_kind: 'image', p_text: url }) || {};
        if (!rr.ok) toast('الصورة مابعتتش — جرّب تاني');
      }).catch(function(){ toast('الصورة مابعتتش — جرّب تاني'); });
    },
    delMsg: function(id){
      var r = rpcJson('admin_delete_message', { p_id: id }) || {};
      emit({ t:'msg_del', ok: !!r.ok, id: id });
    },
    typing: function(chat, on){ rpcSync('typing', { p_chat: chat || 'public', p_on: !!on }); },
    welcomeSeen: function(){ rpcSync('welcome_seen', {}); },
    fetchOlder: function(chat, beforeId){
      var arr = rpcJson('fetch_chat', { p_chat: chat || 'public', p_before: beforeId, p_limit: 100 });
      emit({ t:'older', chat: chat || 'public', failed: !arr, messages: arr || [] });
    },

    /* --- إدارة --- */
    invites: function(){ return rpcSync('admin_invites', {}) || '[]'; },
    leaderboard: function(){ return rpcSync('leaderboard', {}) || '[]'; },
    welcomeText: function(){ return rpcSync('welcome_text', {}) || ''; },
    setWelcome: function(t){ var r = rpcJson('admin_set_welcome', { p_text: t }) || {}; emit({ t:'welcome_set', ok: !!r.ok }); },
    sendWelcome: function(){ var r = rpcJson('admin_send_welcome', {}) || {}; emit({ t:'welcome_sent', ok: !!r.ok }); },
    approve: function(id){ var r = rpcJson('admin_approve', { p_id: id }) || {}; emit({ t:'toast', text: r.ok ? 'اتقبل' : 'مش قادر' }); refreshAdmin(); },
    deny: function(id){ var r = rpcJson('admin_reject', { p_id: id }) || {}; emit({ t:'toast', text: r.ok ? 'اترفض' : 'مش قادر' }); refreshAdmin(); },
    remove: function(id){ var r = rpcJson('admin_remove', { p_id: id }) || {}; emit({ t:'toast', text: r.ok ? 'اتشال' : 'مش قادر' }); refreshAdmin(); },
    ban: function(id, reason){ rpcSync('admin_ban', { p_id: id, p_reason: reason || '' }); refreshAdmin(); },
    unban: function(id){ rpcSync('admin_unban', { p_id: id }); refreshAdmin(); },
    mute: function(id, mins){ rpcSync('admin_mute', { p_id: id, p_minutes: mins || 0 }); refreshAdmin(); },
    setRole: function(id, role){ var r = rpcJson('admin_set_role', { p_id: id, p_role: role }) || {}; emit({ t:'role_set', result: r }); refreshAdmin(); },
    setPerms: function(id, json){ var r = rpcJson('admin_set_perms', { p_id: id, p_json: json }) || {}; emit({ t:'perms_set', ok: !!r.ok }); },
    shadowBan: function(id, on){ rpcSync('admin_shadow', { p_id: id, p_on: !!on }); },
    createRoom: function(name, idsCsv, priv){
      var ids = '[' + String(idsCsv || '').split(',').filter(function(s){ return s.trim(); }).join(',') + ']';
      var r = rpcJson('admin_create_room', { p_name: name, p_ids: JSON.parse(ids), p_private: (priv === '1' || priv === 'true') }) || {};
      emit({ t:'room_created', result: r });
    },
    roomRename: function(id, name){ var r = rpcJson('admin_room_rename', { p_id: id, p_name: name }) || {}; emit({ t:'room_edit', result: r }); },
    roomDelete: function(id){ var r = rpcJson('admin_room_delete', { p_id: id }) || {}; emit({ t:'room_edit', result: r }); },
    roomBan: function(room, member){ rpcSync('admin_room_ban', { p_room: room, p_member: member }); emit({ t:'room_ban', ok: true }); },
    roomUnban: function(room, member){ rpcSync('admin_room_unban', { p_room: room, p_member: member }); },
    roomBans: function(room){ return rpcSync('admin_room_bans', { p_room: room }) || '[]'; },
    refreshAdmin: function(){ refreshAdmin(); },
    pendingImages: function(){ return '[]'; },
    approveImage: function(){}, rejectImage: function(){},
    bannedWords: function(){ return '[]'; },
    addBannedWord: function(){}, delBannedWord: function(){},
    grantCoins: function(){}, gifts: function(){ return '[]'; },

    /* --- وسائط / واجهة --- */
    toast: toast,
    copyText: copyText,
    shareText: shareText,
    qr: function(){ return ''; },
    openUrl: function(u){ window.open(u, '_blank', 'noopener'); },
    openUpdateInBrowser: function(){},
    downloadFile: function(u, n){
      var a = document.createElement('a'); a.href = u; a.download = n || 'ftn'; a.target = '_blank';
      document.body.appendChild(a); a.click(); a.remove();
    },
    pickImage: function(){
      var inp = document.getElementById('webfile');
      if (!inp){
        inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'image/*';
        inp.id = 'webfile'; inp.style.display = 'none';
        document.body.appendChild(inp);
        inp.addEventListener('change', function(){
          var f = inp.files && inp.files[0];
          if (!f) return;
          var fr = new FileReader();
          fr.onload = function(){ emit({ t:'picked', data: String(fr.result || '') }); inp.value = ''; };
          fr.onerror = function(){ emit({ t:'pick_error' }); };
          fr.readAsDataURL(f);
        });
      }
      inp.click();
    },
    playInternal: function(){ return ''; },
    stopInternal: function(){},
    radioPlay: function(){ return ''; },
    radioStop: function(){}, radioState: function(){ return '{}'; },
    recStart: recStart,
    recStop: function(chat, lid){ recStop(chat, lid); },
    recCancel: function(){ recCancel(); },
    ttsState: function(){ return '{}'; }, ttsSet: function(){}, ttsTry: function(){},
    soundState: function(){ return '{}'; }, soundSet: function(){},
    mentionOn: function(){ return false; }, mentionSet: function(){}, mentionTry: function(){},
    mentionsMe: function(){ return false; },
    nsfwBase: function(){ return ''; },
    broadcastState: function(){ return '{}'; },
    startBroadcast: function(){}, stopBroadcast: function(){}, seekBroadcast: function(){}, pickBroadcastMedia: function(){},
    hostState: function(){ return '{}'; },
    updateInfo: function(){ return JSON.stringify({ current: 99, latest: 99, versionName: 'web', url: '', notes: '' }); },
    checkUpdate: function(){ return JSON.stringify({ current: 99, latest: 99, versionName: 'web', url: '', notes: '' }); },
    installUpdate: function(){}, installApkNow: function(){}, openInstallSettings: function(){},
    resetUi: function(){ location.reload(); },
    rpc: function(fn, body){ return rpcSync(fn, body); }
  };

  /* ---------- تسجيل الصوت (MediaRecorder) ---------- */
  var REC = { on:false, mr:null, chunks:[], t0:0, stream:null, mime:'' };
  function recMime(){
    if (!window.MediaRecorder || !MediaRecorder.isTypeSupported) return '';
    var list = ['audio/webm;codecs=opus','audio/webm','audio/mp4','audio/ogg;codecs=opus'];
    for (var i=0;i<list.length;i++){ try { if (MediaRecorder.isTypeSupported(list[i])) return list[i]; } catch(e){} }
    return '';
  }
  function recKill(){
    try { if (REC.stream) REC.stream.getTracks().forEach(function(t){ t.stop(); }); } catch(e){}
    REC.on = false; REC.mr = null; REC.chunks = []; REC.stream = null;
  }
  function recStart(){
    if (REC.on){ emit({ t:'rec_error', reason:'busy' }); return; }
    if (!window.MediaRecorder || !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia){ emit({ t:'rec_denied' }); return; }
    navigator.mediaDevices.getUserMedia({ audio:true }).then(function(st){
      try {
        var mime = recMime();
        var mr = mime ? new MediaRecorder(st, { mimeType: mime }) : new MediaRecorder(st);
        REC.on = true; REC.mr = mr; REC.chunks = []; REC.t0 = Date.now(); REC.stream = st;
        REC.mime = mr.mimeType || mime || 'audio/webm';
        mr.ondataavailable = function(e){ if (e.data && e.data.size) REC.chunks.push(e.data); };
        mr.onerror = function(){ recKill(); emit({ t:'rec_error', reason:'fail' }); };
        mr.start(250);
        emit({ t:'rec_started' });
      } catch(e){ recKill(); emit({ t:'rec_error', reason:'fail' }); }
    }).catch(function(){ emit({ t:'rec_denied' }); });
  }
  function recStop(chat, lid){
    if (!REC.on || !REC.mr){ emit({ t:'rec_error', reason:'busy' }); return; }
    var mr = REC.mr, dur = Math.max(1, Math.round((Date.now() - REC.t0) / 1000));
    var mime = REC.mime, chunks = REC.chunks;
    mr.onstop = function(){
      var blob = new Blob(chunks, { type: mime });
      recKill();
      if (!blob.size || dur < 1){ emit({ t:'rec_error', reason:'short' }); return; }
      uploadVoice(blob, chat || 'public', lid, dur);
    };
    try { mr.stop(); } catch(e){ recKill(); emit({ t:'rec_error', reason:'busy' }); }
  }
  function recCancel(){
    if (REC.mr){ var mr = REC.mr; mr.onstop = function(){ recKill(); }; try { mr.stop(); } catch(e){ recKill(); } }
    else recKill();
    emit({ t:'rec_cancel' });
  }
  function uploadVoice(blob, chat, lid, dur){
    var t = String(blob.type || '');
    var ext = t.indexOf('mp4') >= 0 ? 'm4a' : (t.indexOf('ogg') >= 0 ? 'ogg' : 'webm');
    var name = 'web/v' + Date.now() + '-' + Math.floor(Math.random() * 1e6) + '.' + ext;
    var xhr = new XMLHttpRequest();
    xhr.open('POST', BASE + '/storage/v1/object/chat/' + name, true);
    xhr.setRequestHeader('apikey', KEY);
    xhr.setRequestHeader('Authorization', 'Bearer ' + KEY);
    xhr.setRequestHeader('Content-Type', blob.type || 'audio/webm');
    xhr.upload.onprogress = function(e){ if (e.lengthComputable) emit({ t:'rec_up', p: Math.round(e.loaded * 100 / e.total) }); };
    xhr.onerror = function(){ emit({ t:'rec_error', reason:'upload' }); };
    xhr.onload = function(){
      if (xhr.status < 200 || xhr.status >= 300){ emit({ t:'rec_error', reason:'upload' }); return; }
      var url = BASE + '/storage/v1/object/public/chat/' + name;
      var body = { p_chat: chat, p_kind: 'voice', p_text: url, p_dur: dur };
      if (lid) body.p_local_id = lid;
      var r = rpcJson('send_message', body) || {};
      if (r.ok){ emit({ t:'rec_sent' }); emit({ t:'sent', lid: lid, id: r.id || 0 }); }
      else { emit({ t:'rec_error', reason:'upload' }); emit({ t:'toast', text:'الرسالة الصوتية مابعتتش — جرّب تاني' }); }
    };
    xhr.send(blob);
  }

  /* ---------- إشعارات المتصفح ---------- */
  var NTF = { asked:false, unread:0 };
  function ntfAsk(){
    if (!('Notification' in window)) return;
    if (Notification.permission !== 'default') return;
    if (NTF.asked) return;
    NTF.asked = true;
    try { Notification.requestPermission(); } catch(e){}
  }
  function ntfBody(m){
    if (m.kind === 'voice') return '🎤 رسالة صوتية';
    if (m.kind === 'image') return '📷 صورة';
    return String(m.text || '').slice(0, 140);
  }
  function ntfShow(m){
    if (!('Notification' in window) || Notification.permission !== 'granted') return;
    if (!document.hidden && (m.chat || 'public') === ST.openChat) return;
    var n;
    try { n = new Notification(m.name || 'لمّة', { body: ntfBody(m), tag: 'ftn-' + (m.chat || 'public') }); } catch(e){ return; }
    n.onclick = function(){ try { window.focus(); } catch(e){} try { n.close(); } catch(e){} };
    setTimeout(function(){ try { n.close(); } catch(e){} }, 15000);
  }
  function ntfTitle(n){
    NTF.unread = Math.max(0, n | 0);
    try { document.title = (NTF.unread ? '(' + NTF.unread + ') ' : '') + 'لمّة'; } catch(e){}
  }
  ['click','keydown','touchstart'].forEach(function(ev){
    window.addEventListener(ev, function(){ ntfAsk(); }, { once:true, passive:true });
  });
  document.addEventListener('visibilitychange', function(){ if (!document.hidden) ntfTitle(0); });

  function refreshAdmin(){ N.refresh(); }

  window.Native = N;

  /* حلقة قصيرة لتحديث الحالة لما التطبيق يرجع للتاب */
  document.addEventListener('visibilitychange', function(){
    if (!document.hidden && ST.state === 'active'){ ST.lastPres = 0; ST.lastRec = 0; }
  });
})();
