/* Before the next infusion: the learner module.
   Every word comes from data/script.js (generated from SCRIPT.md). Media comes from data/media.js: a painting or a
   clip that isn't there yet becomes a calm placeholder or a timed caption, never a 404.
   Audio is never time-stretched: playbackRate is never set. */
(function () {
  'use strict';
  var S = window.BTNI_SCRIPT, M = window.BTNI_MEDIA || { img: [], audio: {}, rects: {} }, B = window.BTNI, SC = window.SCORM;
  var QA = /[?&]qa=1(&|$)/.test(location.search);
  var QA_AUDIO = /[?&]audio=1(&|$)/.test(location.search);   // QA runs use timed captions unless audio=1
  var SPEED = QA ? 0.02 : 1;            // QA runs only: shortens timed captions and waits (audio is untouched)
  var IS_SCO = document.body.hasAttribute('data-sco');
  var I = B.ICONS, t = B.t, esc = B.esc, typo = B.typo;

  var st = B.load();
  if (SC && SC.live && SC.resume() && !st.attempts.length) { var r0 = SC.resume(); if (r0 && r0.v === 1) st = r0; }
  st.acts = st.acts || {};
  st.settings = st.settings || { captions: true, muted: false, voice: true };
  function persist() { B.save(st); if (SC) SC.suspend(st); }

  var $ = function (s, el) { return (el || document).querySelector(s); };
  var $$ = function (s, el) { return Array.prototype.slice.call((el || document).querySelectorAll(s)); };
  function h(html) { var tp = document.createElement('template'); tp.innerHTML = html.trim(); return tp.content.firstElementChild; }
  var stage = $('#stage'), topbar = $('#topbar'), hudEl = $('#hud'), liveEl = $('#live'), app = $('#app'), modals = $('#modals');
  function say(msg) { liveEl.textContent = ''; setTimeout(function () { liveEl.textContent = msg; }, 60); }

  var LINES = S.lines;
  var PEOPLE = {}; S.cast.forEach(function (p) { PEOPLE[p.id] = p; });
  var SP2P = { CLAIRE: 'claire', MAYA: 'maya', GORD: 'gord', MARIE: 'marie', HELENE: 'helene', SOPHIE: 'sophie' };
  var CH = {}; S.chapters.forEach(function (c) { CH[c.id] = c; });
  var CHECK = {}; S.checks.forEach(function (c) { CHECK[c.id] = c; });
  var SCORED = S.checks.filter(function (c) { return !c.partOf; });
  var ACT = {}; S.acts.forEach(function (a) { ACT[a.id] = a; });
  var IMGS = {}; S.images.forEach(function (i) { IMGS[i.id] = i; });
  var ORDER = ['film', 'goals', 'watch', 'try-redline', 'try-prep', 'do-gord', 'do-helene', 'results', 'wrap'];
  var MENU_NAMES = { film: 'Tuesday evening (film)', goals: 'A first guess, then the plan', watch: 'Watch: ride along with Claire', 'try-redline': 'Try: read the update',
    'try-prep': 'Try: prepare Thursday', 'do-gord': 'Do: Gord, at home', 'do-helene': 'Do: Hélène, at the clinic', results: 'Your results', wrap: 'Take it with you' };

  // ---------------------------------------------------------------- media helpers
  function hasImg(id) { return M.img.indexOf(id) > -1; }
  function pictureHTML(id) {
    var info = IMGS[id] || { alt: '', tint: '#3a4658' };
    if (hasImg(id)) return '<img src="assets/img/' + id + '.webp" srcset="assets/img/' + id + '-960.webp 960w, assets/img/' + id + '.webp 1920w" sizes="100vw" alt="' + esc(info.alt) + '" decoding="async">';
    return '<div class="ph" role="img" aria-label="' + esc(info.alt) + '" style="background:' + info.tint + '">' + id + '</div>';
  }
  function faceHTML(pid, cls) {
    var p = PEOPLE[pid]; if (!p) return '';
    if (hasImg(p.face)) return '<img class="' + (cls || '') + '" src="assets/img/' + p.face + '.webp" alt="" width="128" height="128">';
    var ini = p.short.split(' ').map(function (w) { return w[0]; }).join('').slice(0, 2);
    return '<span class="face-ph ' + (cls || '') + '" aria-hidden="true">' + esc(ini) + '</span>';
  }
  function spName(sp) { return S.speakers[sp] || sp; }
  function words(s) { return String(s).trim().split(/\s+/).length; }
  function estSec(id) { var d = M.audio[id]; return d && d > 0 ? d : Math.max(1.6, words(LINES[id].text) / S.meta.wpm * 60); }

  // ---------------------------------------------------------------- a pausable clock (pause freezes every wait)
  var Clock = { paused: false, list: [], last: performance.now() };
  setInterval(function () {
    var now = performance.now(), dt = now - Clock.last; Clock.last = now;
    if (Clock.paused) return;
    for (var i = Clock.list.length - 1; i >= 0; i--) { var w = Clock.list[i]; w.left -= dt; if (w.left <= 0) { Clock.list.splice(i, 1); w.res(true); } }
  }, 30);
  function Token() { this.dead = false; this.cbs = []; }
  Token.prototype.kill = function () { if (this.dead) return; this.dead = true; this.cbs.splice(0).forEach(function (f) { try { f(); } catch (e) { /* ignore */ } }); };
  Token.prototype.on = function (f) { if (this.dead) f(); else this.cbs.push(f); };
  function wait(ms, tok) {
    return new Promise(function (res) {
      if (tok && tok.dead) return res(false);
      var w = { left: ms * SPEED, res: res }; Clock.list.push(w);
      if (tok) tok.on(function () { var i = Clock.list.indexOf(w); if (i > -1) Clock.list.splice(i, 1); res(false); });
    });
  }
  var run = new Token();
  function newRun() { run.kill(); stopAudio(); Clock.paused = false; stage.classList.remove('paused'); run = new Token(); return run; }

  // ---------------------------------------------------------------- sound
  var Snd = { el: new Audio(), ctx: null, wasPlaying: false };
  Snd.el.preload = 'auto';
  function prime() {
    try {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!Snd.ctx && AC) Snd.ctx = new AC();
      if (Snd.ctx) {
        if (Snd.ctx.state !== 'running') Snd.ctx.resume();
        var b = Snd.ctx.createBuffer(1, 1, 22050), s = Snd.ctx.createBufferSource(); s.buffer = b; s.connect(Snd.ctx.destination); s.start(0);
      }
    } catch (e) { /* no Web Audio: clips still play through the media element */ }
  }
  function checkBlocked() {
    setTimeout(function () { if (Snd.ctx && Snd.ctx.state !== 'running') showBlocked(); }, 600);
  }
  var blockedBtn = $('#soundBlocked');
  function showBlocked() { blockedBtn.hidden = false; }
  blockedBtn.addEventListener('click', function () {
    prime(); blockedBtn.hidden = true;
    if (Now && Now.restart) Now.restart();
  });
  function cue() { // a soft two-note cue for a right first try (synthesised, so it needs no file)
    if (!Snd.ctx || st.settings.muted || Snd.ctx.state !== 'running') return;
    try {
      var c = Snd.ctx, t0 = c.currentTime;
      [[659.25, 0], [880, 0.12]].forEach(function (n) {
        var o = c.createOscillator(), g = c.createGain(); o.type = 'sine'; o.frequency.value = n[0];
        g.gain.setValueAtTime(0.0001, t0 + n[1]); g.gain.exponentialRampToValueAtTime(0.07, t0 + n[1] + 0.03); g.gain.exponentialRampToValueAtTime(0.0001, t0 + n[1] + 0.6);
        o.connect(g); g.connect(c.destination); o.start(t0 + n[1]); o.stop(t0 + n[1] + 0.65);
      });
    } catch (e) { /* ignore */ }
  }
  function stopAudio() { try { Snd.el.pause(); } catch (e) { /* ignore */ } Snd.wasPlaying = false; }
  function pauseAll() { Clock.paused = true; if (!Snd.el.paused) { Snd.el.pause(); Snd.wasPlaying = true; } stage.classList.add('paused'); syncPlay(); }
  function resumeAll() { Clock.paused = false; if (Snd.wasPlaying) { Snd.wasPlaying = false; var p = Snd.el.play(); if (p && p.catch) p.catch(function () { /* ignore */ }); } stage.classList.remove('paused'); syncPlay(); }

  // captions: whole sentences, grouped into chunks of about two lines
  function chunks(text) {
    var safe = typo(text).replace(/\b(Mr|Dr|Mrs|Ms)\. /g, '$1.\u00a0');
    var sents = safe.match(/[^.?!]+[.?!]+[\u2019\u201D')"]*\s*|[^.?!]+$/g) || [safe];
    var out = [], cur = '';
    sents.forEach(function (s) { s = s.trim(); if (!s) return; if (cur && (cur + ' ' + s).length > 150) { out.push(cur); cur = s; } else cur = cur ? cur + ' ' + s : s; });
    if (cur) out.push(cur);
    var total = out.reduce(function (a, c) { return a + c.length; }, 0), acc = 0;
    return out.map(function (c) { var o = { text: c, a: acc / total }; acc += c.length; o.b = acc / total; return o; });
  }

  var Cap = null;            // {who, txt, el} where captions go
  var Now = null;            // the line playing now: {id, frac, restart}
  var onProgress = null;
  function showCap(sp, text) {
    if (!Cap) return;
    if (Cap.who) Cap.who.textContent = sp ? spName(sp) : '';
    Cap.txt.textContent = text;
    if (Cap.el) Cap.el.classList.toggle('off', !Cap.always && !st.settings.captions);
  }
  function clearCap() { if (Cap) { if (Cap.who) Cap.who.textContent = ''; Cap.txt.textContent = ''; } }

  // play one voice line: the clip if it exists (at its natural speed), otherwise a timed caption at 150 wpm
  var PLAYED = [];             // QA log: every line started, every beat requested (virtual ms)
  function playLine(id, tok, o) {
    o = o || {};
    lastLine = id;
    PLAYED.push({ line: id, sp: LINES[id].sp, audio: (id in M.audio) && (!QA || QA_AUDIO), at: Date.now() });
    var L = LINES[id], ch = chunks(L.text), useAudio = (id in M.audio) && !o.silent && (!QA || QA_AUDIO);
    var ci = -1;
    function setChunk(frac) {
      var k = 0; for (var i = 0; i < ch.length; i++) if (frac >= ch[i].a) k = i;
      if (k !== ci) { ci = k; showCap(L.sp, ch[k].text); }
      if (onProgress) onProgress(id, frac);
    }
    setChunk(0);
    return new Promise(function (resolve) {
      if (tok.dead) return resolve(false);
      var done = false, el = Snd.el;
      function fin(ok) { if (done) return; done = true; el.onended = el.ontimeupdate = el.onerror = null; if (Now && Now.id === id) Now = null; resolve(ok); }
      tok.on(function () { if (useAudio) el.pause(); fin(false); });
      function timed() {
        useAudio = false;
        var total = estSec(id) * 1000, elapsed = 0;
        Now = { id: id, restart: function () { elapsed = 0; } };
        var stepMs = QA ? 1000 : 100;
        (function step() {
          if (done || tok.dead) return;
          if (elapsed >= total) { setChunk(1); fin(true); return; }
          wait(stepMs, tok).then(function (ok) { if (!ok) return; elapsed += stepMs; setChunk(elapsed / total); step(); });
        })();
      }
      if (!useAudio) return timed();
      el.src = 'assets/audio/' + id + '.mp3';
      el.muted = !!st.settings.muted;
      Now = { id: id, restart: function () { try { el.currentTime = 0; var p = el.play(); if (p && p.catch) p.catch(function () {}); } catch (e) { /* ignore */ } } };
      el.ontimeupdate = function () { var d = el.duration || estSec(id); setChunk(Math.min(1, el.currentTime / d)); };
      el.onended = function () { setChunk(1); fin(true); };
      el.onerror = function () { if (!done) timed(); };
      if (Clock.paused) { Snd.wasPlaying = true; return; }
      var p = el.play();
      if (p && p.catch) p.catch(function (err) { if (done) return; if (err && err.name === 'NotAllowedError') { showBlocked(); el.onended = el.ontimeupdate = el.onerror = null; timed(); } });
    });
  }
  // a beat after every line, at least a second when the speaker changes; numbers in the list are extra pauses
  async function playSeq(items, tok, o) {
    for (var i = 0; i < items.length; i++) {
      var it = items[i];
      if (typeof it === 'number') continue;
      if (!(await playLine(it, tok, o))) return false;
      var gap = 800, extra = 0, j = i + 1;
      while (j < items.length && typeof items[j] === 'number') { extra = Math.max(extra, items[j]); j++; }
      if (j < items.length) gap = LINES[items[j]].sp === LINES[it].sp ? 800 : 1100;
      PLAYED.push({ gap: Math.max(gap, extra), after: it });
      if (!(await wait(Math.max(gap, extra), tok))) return false;
    }
    return true;
  }

  // ---------------------------------------------------------------- the picture frame (painting + overlays, push-ins)
  function frameHTML() {
    return '<div class="picture vignette"><div class="frame"><div class="shot sa"></div><div class="shot sb"></div></div></div>';
  }
  var Pic = null;
  function mountPicture(root) { Pic = { root: root, pic: $('.picture', root), frame: $('.frame', root), a: $('.sa', root), b: $('.sb', root), cur: null, front: null, fx: 0.5, fy: 0.5 }; fitFrame(); }
  // cover the picture area with a 16:9 frame, centred on the painting's focus point but never leaving a gap
  function fitFrame() {
    if (!Pic) return;
    var W = Pic.pic.clientWidth, H = Pic.pic.clientHeight; if (!W || !H) return;
    var w = Math.max(W, H * 16 / 9), hh = w * 9 / 16;
    var x = Math.min(0, Math.max(W - w, W / 2 - Pic.fx * w)), y = Math.min(0, Math.max(H - hh, H / 2 - Pic.fy * hh));
    var f = Pic.frame.style; f.width = w + 'px'; f.height = hh + 'px'; f.left = x + 'px'; f.top = y + 'px';
  }
  window.addEventListener('resize', function () { fitFrame(); placeGuide(); placeDecide(); });
  function setPicture(id, opts) {
    opts = opts || {};
    if (!Pic) return;
    var info = IMGS[id] || { focus: '50% 50%' };
    var f = (info.focus || '50% 50%').split(' ');
    Pic.fx = parseFloat(f[0]) / 100; Pic.fy = parseFloat(f[1]) / 100; fitFrame();
    if (Pic.cur === id && !opts.again) { if (opts.push === 'close' && Pic.front) { Pic.front.classList.remove('push'); void Pic.front.offsetWidth; Pic.front.classList.add('push', 'close'); } return; }
    var next = Pic.front === Pic.a ? Pic.b : Pic.a, prev = Pic.front;
    next.innerHTML = pictureHTML(id);
    next.classList.remove('push', 'close', 'on');
    next.style.setProperty('--ox', f[0]); next.style.setProperty('--oy', f[1]);
    next.style.setProperty('--pdur', (opts.dur || 12) + 's');
    void next.offsetWidth;
    next.classList.add('on');
    if (opts.push !== false) next.classList.add('push');
    if (opts.push === 'close') next.classList.add('close');
    if (prev) prev.classList.remove('on');
    $$('.ov-flat', Pic.pic).forEach(function (x) { x.remove(); });
    Pic.front = next; Pic.cur = id;
    Pic.root.setAttribute('data-img', id);   // lets captions step aside on pictures whose subject reaches the bottom
  }
  function rectStyle(img) { var r = M.rects[img]; if (!r) return null; return 'left:' + r.x * 100 + '%;top:' + r.y * 100 + '%;width:' + r.w * 100 + '%;height:' + r.h * 100 + '%;'; }
  function isSmall() { return window.matchMedia('(max-width: 760px), (max-aspect-ratio: 1/1)').matches; }
  function showOverlay(kind, img) {
    if (!Pic) return;
    var U = S.ui, html = '', style = rectStyle(img), small = isSmall();
    if (!style && !small) return;
    if (small) style = '';
    var cls = small ? ' ov-flat' : '';
    if (kind === 'notification') {
      html = '<div class="ov ov-phone' + cls + '" style="' + style + '"><p class="clock">' + t(U.notification.time.replace(' PM', '')) + '</p><p class="date">Tuesday, December 15</p>' +
        '<div class="notif" role="note" aria-label="Notification"><p class="app">' + t(U.notification.app) + '</p><p>' + t(U.notification.text) + '</p></div></div>';
    } else if (kind === 'visitList') {
      html = '<div class="ov ov-tablet' + cls + '" style="' + style + '"><h3>' + t(U.visitList.title) + '</h3><ol>' +
        U.visitList.rows.map(function (r) { var p = r.split(', '); return '<li><b>' + t(p[2]) + '</b><span>' + t(p[0]) + '<small>' + t(p[1].charAt(0).toUpperCase() + p[1].slice(1)) + '</small></span><span class="q">' + t(p[3].charAt(0).toUpperCase() + p[3].slice(1)) + '</span></li>'; }).join('') + '</ol></div>';
    } else if (kind === 'leafletV3') {
      html = '<div class="ov ov-leaf' + cls + '" style="' + style + '"><span class="ver">' + t(U.leafletV3.version) + '</span><span class="lt">' + t(U.leafletV3.title) + '</span><span class="lines" aria-hidden="true"><i></i><i></i><i></i><i></i></span></div>';
    } else if (kind === 'thermo') {
      html = '<div class="ov ov-thermo' + cls + '" style="' + style + '"><span>' + t(U.thermo) + '</span></div>';
    } else if (kind === 'label') {
      html = '<div class="ov ov-label" style="' + style + '">' + labelHTML() + '</div>';
      if (small) return;            // phones get the label as a card under the picture instead
    }
    var el = h(html); if (kind !== 'thermo') el.innerHTML = '<div class="ov-in">' + el.innerHTML + '</div>';
    (small ? Pic.pic : Pic.front).appendChild(el);   // inside the shot, so it moves with the push-in
    requestAnimationFrame(function () { requestAnimationFrame(function () { el.classList.add('on'); }); });
  }
  function showIntros(ids, root) {
    var box = $('.intros', root); if (!box) return;
    ids.forEach(function (pid) {
      if (st.introduced.indexOf(pid) > -1) return;
      st.introduced.push(pid); persist();
      var p = PEOPLE[pid];
      var el = h('<div class="intro">' + faceHTML(pid) + '<p><b>' + t(p.name) + '</b>' + t(p.intro) + '</p></div>');
      box.appendChild(el);
      requestAnimationFrame(function () { requestAnimationFrame(function () { el.classList.add('on'); }); });
      wait(7000, run).then(function () { el.classList.remove('on'); setTimeout(function () { el.remove(); }, 600); });
    });
  }

  // ---------------------------------------------------------------- modal dialogs: focus moves in, background inert, Tab trapped
  function openModal(inner, o) {
    o = o || {};
    var opener = document.activeElement;
    var root = h('<div class="modal-root"><div class="scrim"></div><div class="dialog ' + (o.cls || '') + '" role="dialog" aria-modal="true" aria-labelledby="dlgTitle">' + inner + '</div></div>');
    modals.appendChild(root);
    app.setAttribute('inert', ''); app.setAttribute('aria-hidden', 'true');
    var dlg = $('.dialog', root);
    function close() {
      root.remove();
      if (!modals.children.length) { app.removeAttribute('inert'); app.removeAttribute('aria-hidden'); }
      if (o.onClose) o.onClose();
      if (opener && opener.focus && document.contains(opener)) opener.focus();
    }
    root.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && o.closable !== false) { e.preventDefault(); close(); }
      if (e.key === 'Tab') {
        var f = $$('a[href],button:not([disabled]),input,select,[tabindex]:not([tabindex="-1"])', dlg).filter(function (x) { return x.offsetParent !== null; });
        if (!f.length) return;
        if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
        else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
      }
    });
    if (o.closable !== false) $('.scrim', root).addEventListener('click', close);
    var head = $('#dlgTitle', root); if (head) { head.setAttribute('tabindex', '-1'); head.focus(); }
    return { root: root, dlg: dlg, close: close };
  }
  function closeAllModals() { $$('.modal-root, .sheet-wrap').forEach(function (m) { m.remove(); }); app.removeAttribute('inert'); app.removeAttribute('aria-hidden'); }

  // ---------------------------------------------------------------- menu, about, transcript
  $('#menuBtn').addEventListener('click', openMenu);
  function openMenu() {
    var cur = parse().ch;
    var list = ORDER.map(function (id, i) {
      return '<li><a href="#' + id + '"' + (id === cur ? ' aria-current="true"' : '') + '><span class="n">' + (i + 1) + '</span>' + t(MENU_NAMES[id]) + '</a></li>';
    }).join('');
    var m = openModal('<button class="icon-btn x" type="button" aria-label="Close the menu">' + I.close + '</button><h2 id="dlgTitle">Chapters</h2><p class="muted small">You can jump to any chapter. Your answers are kept.</p><ol class="menu-list">' + list + '</ol>' +
      '<div class="menu-extra"><button class="btn btn-quiet" type="button" data-a="transcript">Transcript of the film and Claire\u2019s visit</button><button class="btn btn-quiet" type="button" data-a="about" aria-expanded="false">About this sample</button></div><div class="about-box" hidden><p>' + t(S.about) + '</p><p class="small muted" style="margin:0">' + t(S.meta.caution) + '</p></div>');
    $('.x', m.dlg).addEventListener('click', m.close);
    $$('.menu-list a', m.dlg).forEach(function (a) { a.addEventListener('click', function () { m.close(); }); });
    $('[data-a="about"]', m.dlg).addEventListener('click', function (e) { var b = $('.about-box', m.dlg); b.hidden = !b.hidden; e.currentTarget.setAttribute('aria-expanded', String(!b.hidden)); });
    $('[data-a="transcript"]', m.dlg).addEventListener('click', function () { m.close(); openTranscript(); });
  }
  function actTranscript(a) {
    var out = '<dt>Your turn</dt><dd>' + t(a.title) + (a.note ? '<br>\u201C' + t(a.note) + '\u201D' : '') + '</dd>';
    function ln(id) { return '<dt>' + esc(spName(LINES[id].sp)) + '</dt><dd>' + t(LINES[id].text) + '</dd>'; }
    if (a.before) out += ln(a.before);
    (a.items || []).forEach(function (it) { out += '<dt>You ask</dt><dd>' + t(it.text) + '</dd>' + it.lines.map(ln).join(''); });
    if (a.options) out += '<dd>' + a.options.map(function (o) { return t(o.text) + (o.key === a.correct ? ' (the answer)' : ''); }).join('<br>') + '</dd>';
    if (a.steps) out += '<dd>' + a.steps.map(function (x, i) { return (i + 1) * 10 + ' minutes: ' + t(x); }).join('<br>') + '</dd>';
    (a.lines || []).forEach(function (l) { out += ln(l); });
    if (a.right) out += ln(a.right);
    return out;
  }
  function openTranscript() {
    var html = ['film', 'watch'].map(function (cid) {
      var c = CH[cid], items = [];
      c.screens.forEach(function (s) {
        if (s.act) items.push(actTranscript(ACT[s.act]));
        (s.lines || []).forEach(function (l) { if (typeof l === 'string') items.push('<dt>' + esc(spName(LINES[l].sp)) + '</dt><dd>' + t(LINES[l].text) + '</dd>'); });
      });
      return '<h3>' + t(MENU_NAMES[cid]) + '</h3><dl class="transcript">' + items.join('') + '</dl>';
    }).join('');
    var m = openModal('<button class="icon-btn x" type="button" aria-label="Close the transcript">' + I.close + '</button><h2 id="dlgTitle">Transcript</h2>' + html + '<p class="small muted">' + t(S.ui.reportingNote) + '</p>');
    $('.x', m.dlg).addEventListener('click', m.close);
  }

  // ---------------------------------------------------------------- record keeping (localStorage btni.v1, xAPI-style log, SCORM)
  function stmt(verb, obj, result) {
    st.statements.push({ actor: { name: 'you' }, verb: verb, object: obj, result: result || null, timestamp: new Date().toISOString() });
    if (st.statements.length > 400) st.statements.splice(0, st.statements.length - 400);
  }
  function curAtt() { return st.attempts[st.cur] || null; }
  function newAttempt() {
    var n = st.attempts.length + 1;
    st.attempts.push({ n: n, started: new Date().toISOString(), finished: null, order: {}, answers: {} });
    st.cur = st.attempts.length - 1;
    stmt('attempted', { id: 'thursday-visits', name: 'Do: Thursday' }, { attempt: n });
    persist(); if (SC) SC.progress(0, SCORED.length);
    return curAtt();
  }
  function ensureAttempt() { var a = curAtt(); if (!a || a.finished) a = newAttempt(); return a; }
  function hash32(s) { var x = 2166136261; for (var i = 0; i < s.length; i++) { x ^= s.charCodeAt(i); x = Math.imul(x, 16777619); } return x >>> 0; }
  function rng(seed) { return function () { seed |= 0; seed = seed + 0x6D2B79F5 | 0; var r = Math.imul(seed ^ seed >>> 15, 1 | seed); r = r + Math.imul(r ^ r >>> 7, 61 | r) ^ r; return ((r ^ r >>> 14) >>> 0) / 4294967296; }; }
  function orderFor(c, att) {
    if (att.order[c.id]) return att.order[c.id];
    var keys = c.options.map(function (o) { return o.key; }), r = rng(hash32(c.id + ':attempt' + att.n + ':btni'));
    for (var i = keys.length - 1; i > 0; i--) { var j = Math.floor(r() * (i + 1)); var x = keys[i]; keys[i] = keys[j]; keys[j] = x; }
    att.order[c.id] = keys; persist();
    return keys;
  }
  function summary(att) { return B.attemptSummary(att, S); }
  function recordScored(c, key, firstRight, response) {
    var att = curAtt();
    var a = att.answers[c.id] || (att.answers[c.id] = {});
    a.first = a.first || key; a.firstRight = firstRight; a.done = true; a.at = new Date().toISOString();
    if (response) a.d4b = response;
    stmt('answered', { id: c.id, name: c.prompt }, { success: firstRight, firstTry: true, response: key + (response ? '+' + response : ''), skill: c.skills, attempt: att.n });
    persist();
    if (SC) {
      SC.interaction({ id: c.id + '_a' + att.n, objective: c.skills[c.skills.length - 1], description: c.prompt, response: key + (response ? '_' + response : ''),
        correct: c.correct + (c.id === 'D4' ? '_B' : ''), result: firstRight ? 'correct' : 'incorrect' });
      var sm = summary(att); SC.progress(sm.score, sm.of);
      S.skills.forEach(function (sk) { var o = sm.skills[sk.id]; SC.objective(sk.id, { n: o.n, m: o.m, complete: sm.complete }); });
    }
    updateHUD();
    say(c.id + ': ' + (firstRight ? 'right on the first try.' : 'missed on the first try.') + ' ' + summary(att).score + ' of 8 so far.');
  }

  // ---------------------------------------------------------------- routing
  function parse() { var p = location.hash.replace(/^#/, '').split('/'); return { ch: p[0] || 'start', arg: p[1] ? decodeURIComponent(p[1]) : null }; }
  function go(ch, arg) { var hsh = '#' + ch + (arg ? '/' + arg : ''); if (location.hash === hsh) route(); else location.hash = hsh; }
  window.addEventListener('hashchange', route);
  var idleTimer = null;
  function cleanup() {
    newRun(); closeAllModals(); clearTimeout(idleTimer); window.__placeDecide = null; Pic = null; Cap = null; onProgress = null; Player = null; Guide = null;
    document.body.classList.remove('in-do'); hudEl.hidden = true; topbar.classList.remove('has-hud');
    blockedBtn.hidden = true;
  }
  function route() {
    var r = parse();
    cleanup();
    var fn = { start: renderStart, film: renderPlayer, goals: renderGoals, watch: renderPlayer, 'try-redline': renderRedline, 'try-prep': renderPrep,
      'do-gord': renderDo, 'do-helene': renderDo, results: renderResults, wrap: renderWrap }[r.ch] || renderStart;
    $('#tbChapter').textContent = r.ch === 'start' ? '' : typo(MENU_NAMES[r.ch] || '');
    if (r.ch !== 'start') { st.chapter = r.ch; persist(); if (SC) SC.location(r.ch); }
    window.scrollTo(0, 0);
    fn(r.ch, r.arg);
    document.documentElement.style.setProperty('--tbh', topbar.offsetHeight + 'px');
    var f = $('[data-focus]', stage) || stage; f.focus({ preventScroll: true });
  }

  // ---------------------------------------------------------------- start screen
  function renderStart() {
    var resume = st.chapter && st.chapter !== 'start' && ORDER.indexOf(st.chapter) > -1;
    stage.innerHTML = '<section class="panel-screen">' + frameHTML() + '<div class="panel start-hero">' +
      '<p class="kicker" style="color:var(--teal-d);font-weight:700;letter-spacing:.08em;text-transform:uppercase;font-size:18px;margin:0 0 8px">Quellara update, December 2026</p>' +
      '<h1 data-focus tabindex="-1">' + t(S.meta.title) + '</h1><p class="lead">' + t(S.meta.start.lead) + '</p><p class="meta">' + t(S.meta.start.time) + '</p>' +
      '<div class="actions"><button class="btn btn-primary" id="startBtn" type="button">' + t(S.meta.start.button) + I.arrow + '</button>' +
      (resume ? '<button class="btn btn-quiet" id="resumeBtn" type="button">Pick up where you left off: ' + t(MENU_NAMES[st.chapter]) + '</button>' : '') + '</div>' +
      '<p class="disclaimer">' + t(S.meta.disclaimer) + '</p></div></section>';
    mountPicture(stage); Pic.pic.classList.remove('vignette'); Pic.pic.classList.add('darken'); setPicture('car_evening', { push: false });
    $('#startBtn').addEventListener('click', function () { prime(); checkBlocked(); go('film'); });
    if (resume) $('#resumeBtn').addEventListener('click', function () { prime(); checkBlocked(); go(st.chapter); });
  }

  // ---------------------------------------------------------------- player chapters (film, Watch)
  var Player = null;
  var PB = {
    play: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4.5v15l12.5-7.5z" fill="currentColor"/></svg>',
    pause: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.5 4.5h4v15h-4zM13.5 4.5h4v15h-4z" fill="currentColor"/></svg>',
    replay: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4.5 12a7.5 7.5 0 1 0 2.2-5.3" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/><path d="M4 3.5v4.5h4.5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    prev: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 5v14" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/><path d="M19 5L9 12l10 7z" fill="currentColor"/></svg>',
    next: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M18 5v14" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/><path d="M5 5l10 7-10 7z" fill="currentColor"/></svg>',
    cc: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="2.5" y="5" width="19" height="14" rx="3" fill="none" stroke="currentColor" stroke-width="2"/><path d="M10.5 10.2a2.6 2.6 0 1 0 0 3.6M17.5 10.2a2.6 2.6 0 1 0 0 3.6" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/></svg>',
    vol: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.5h4l5-4v13l-5-4H4z" fill="currentColor"/><path d="M16 9a4 4 0 0 1 0 6M18.5 6.5a7.5 7.5 0 0 1 0 11" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
    muted: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.5h4l5-4v13l-5-4H4z" fill="currentColor"/><path d="M16.5 9.5l5 5M21.5 9.5l-5 5" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
  };
  function controlsHTML(full) {
    return '<div class="playerbar" role="group" aria-label="Player controls">' +
      '<button class="pb-btn" type="button" data-pb="play" aria-label="Pause" title="Pause (space)">' + PB.pause + '</button>' +
      '<button class="pb-btn" type="button" data-pb="replay" aria-label="Replay this line" title="Replay this line">' + PB.replay + '</button>' +
      (full ? '<button class="pb-btn" type="button" data-pb="prev" aria-label="Previous line" title="Previous line">' + PB.prev + '</button>' +
        '<button class="pb-btn" type="button" data-pb="next" aria-label="Next line" title="Next line">' + PB.next + '</button>' +
        '<div class="seek" role="slider" tabindex="0" aria-label="Chapter position, one step per line" aria-valuemin="1"><div class="track"></div><div class="fill"></div><div class="ticks"></div><div class="knob"></div></div><span class="pb-pos"></span>'
        : '<span style="flex:1"></span>') +
      '<button class="pb-btn" type="button" data-pb="cc" aria-label="Captions" title="Captions" aria-pressed="' + st.settings.captions + '">' + PB.cc + '</button>' +
      '<button class="pb-btn" type="button" data-pb="mute" aria-label="Mute" title="Mute" aria-pressed="' + st.settings.muted + '">' + (st.settings.muted ? PB.muted : PB.vol) + '</button>' +
      (full ? '<button class="pb-btn text" type="button" data-pb="tr">Transcript</button>' : '') + '</div>';
  }
  function bindCommon(root) {
    root.addEventListener('click', function (e) {
      var b = e.target.closest('[data-pb]'); if (!b) return;
      var k = b.getAttribute('data-pb');
      if (k === 'play') togglePlay();
      else if (k === 'replay') replayLine();
      else if (k === 'prev' && Player) Player.seek(Math.max(0, Player.lineIdx() - 1));
      else if (k === 'next' && Player) Player.seek(Math.min(Player.E.length - 1, Player.lineIdx() + 1));
      else if (k === 'cc') { st.settings.captions = !st.settings.captions; persist(); b.setAttribute('aria-pressed', String(st.settings.captions)); if (Cap && Cap.el) Cap.el.classList.toggle('off', !st.settings.captions); say(st.settings.captions ? 'Captions on' : 'Captions off'); }
      else if (k === 'mute') { st.settings.muted = !st.settings.muted; persist(); Snd.el.muted = st.settings.muted; b.setAttribute('aria-pressed', String(st.settings.muted)); b.innerHTML = st.settings.muted ? PB.muted : PB.vol; say(st.settings.muted ? 'Sound off' : 'Sound on'); }
      else if (k === 'tr') openTranscript();
    });
  }
  function syncPlay() {
    var b = $('[data-pb="play"]', stage); if (!b) return;
    var playing = !Clock.paused && !(Player && Player.ended);
    b.innerHTML = playing ? PB.pause : PB.play; b.setAttribute('aria-label', playing ? 'Pause' : 'Play'); b.title = playing ? 'Pause (space)' : 'Play (space)';
  }
  function togglePlay() {
    if (Player && Player.ended) { Player.seek(0); return; }
    if (Clock.paused) resumeAll(); else pauseAll();
  }
  function replayLine() {
    if (Player) { Player.seek(Player.lineIdx()); return; }
    if (Now && Now.restart) { Now.restart(); return; }
    if (lastLine) { var tok = run; playLine(lastLine, tok); }
  }
  var lastLine = null;
  function replayBtn(kind, label) { return '<button class="btn btn-quiet replay-btn" type="button" data-replay="' + (kind || 'line') + '" aria-label="' + (label || 'Replay this line') + '">' + PB.replay + 'Replay</button>'; }
  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-replay]'); if (!b) return;
    if (b.getAttribute('data-replay') === 'guide' && Guide && Guide.cur) { guideSay(Guide.cur, true); return; }
    if (Now && Now.restart) { Now.restart(); return; }
    if (lastLine) { var tk = new Token(); run.on(function () { tk.kill(); }); playLine(lastLine, tk); }
  });
  document.addEventListener('keydown', function (e) {
    if (e.key !== ' ' || modals.children.length) return;
    var tg = e.target; if (tg.closest && tg.closest('button,a,input,select,textarea,[role="slider"],[role="radio"]')) return;
    if ($('[data-pb="play"]', stage)) { e.preventDefault(); togglePlay(); }
  });

  function buildEntries(ch) {
    var E = [];
    ch.screens.forEach(function (s, si) {
      if (s.act) E.push({ type: 'act', si: si, id: s.act });
      var pre = 0;
      (s.lines || []).forEach(function (it) { if (typeof it === 'number') { pre = it; return; } E.push({ type: 'line', si: si, id: it, pre: pre }); pre = 0; });
    });
    var acc = 0; E.forEach(function (e) { e.t0 = acc; e.d = e.type === 'act' ? 6 : estSec(e.id) + 0.9; acc += e.d; });
    E.total = acc;
    return E;
  }
  function renderPlayer(chId, arg) {
    var ch = CH[chId], E = buildEntries(ch);
    stage.innerHTML = '<section class="player-screen" aria-labelledby="plH"><h1 class="sr-only" id="plH" tabindex="-1" data-focus>' + t(ch.long || ch.title) + '</h1>' + frameHTML() +
      '<div class="intros"></div>' + '<div class="slot"></div>' +
      (chId === 'watch' ? '<ol class="chips" aria-label="Changes found so far"></ol>' : '') + '<div class="lower"><div class="end-actions" hidden></div><div class="caption" aria-live="off"><p class="who"></p><p class="txt"></p></div>' + (chId === 'watch' ? '<p class="note-under" hidden>' + t(S.ui.reportingNote) + '</p>' : '') + controlsHTML(true) +
      '</div></section>';
    var root = $('.player-screen', stage);
    mountPicture(root);
    Cap = { el: $('.caption', root), who: $('.who', root), txt: $('.txt', root) };
    Cap.el.classList.toggle('off', !st.settings.captions);
    bindCommon(root);
    var seek = $('.seek', root), fill = $('.fill', root), knob = $('.knob', root), pos = $('.pb-pos', root);
    $('.ticks', root).innerHTML = E.map(function (e) { return '<span class="tick' + (e.type === 'act' ? ' q' : '') + '" style="left:' + (e.t0 / E.total * 100) + '%"></span>'; }).join('');
    seek.setAttribute('aria-valuemax', String(E.length));
    var P = Player = { E: E, idx: 0, frac: 0, ended: false, si: -1, ch: ch };
    P.lineIdx = function () { return P.idx; };
    function paint() {
      var e = E[P.idx]; if (!e) return;
      var x = (e.t0 + e.d * P.frac) / E.total * 100;
      fill.style.width = x + '%'; knob.style.left = x + '%';
      seek.setAttribute('aria-valuenow', String(P.idx + 1));
      var vt = e.type === 'act' ? 'Your turn: ' + typo(ACT[e.id].title) : spName(LINES[e.id].sp) + ': ' + typo(LINES[e.id].text).slice(0, 60);
      seek.setAttribute('aria-valuetext', 'Line ' + (P.idx + 1) + ' of ' + E.length + '. ' + vt);
      pos.textContent = (P.idx + 1) + ' of ' + E.length;
    }
    onProgress = function (id, f) { if (E[P.idx] && E[P.idx].id === id) { P.frac = f; paint(); } };
    function apply(si) {
      if (P.si === si) return;
      P.si = si;
      var s = ch.screens[si];
      if (s.img) setPicture(s.img, { push: s.push === 'close' ? 'close' : true, dur: s.push === 'close' ? 10 : 13 });
      if (s.overlay) showOverlay(s.overlay, s.img);
      if (s.intro) showIntros(s.intro, root);
      var sop = $('.note-under', root); if (sop) sop.hidden = !s.sop;
    }
    // the four changes, filled in as each one turns up in the visit
    function chips(upTo, fresh) {
      var box = $('.chips', root); if (!box) return;
      var got = 0; ch.screens.forEach(function (s, si) { if (s.chip && si < upTo) got = Math.max(got, s.chip); });
      box.innerHTML = S.changes.map(function (c, i) { var on = i < got; return '<li class="' + (on ? 'on' : '') + (on && fresh && i === got - 1 ? ' new' : '') + '"><span class="n" aria-hidden="true">' + (on ? I.check : i + 1) + '</span><span class="tx">' + (on ? t(c) : 'Change ' + (i + 1)) + '</span></li>'; }).join('');
      if (fresh && got) say('Change ' + got + ' found: ' + typo(S.changes[got - 1]));
    }
    async function runFrom(i) {
      var tok = newRun(); P.ended = false; $('.slot', root).innerHTML = ''; $('.lower', root).hidden = false;
      Cap = { el: $('.caption', root), who: $('.who', root), txt: $('.txt', root) }; clearCap(); $('.end-actions', root).hidden = true; syncPlay();
      for (var k = i; k < E.length; k++) {
        P.idx = k; P.frac = 0; var e = E[k]; apply(e.si); paint(); if (k === i) chips(E[k].type === 'act' ? e.si : (ch.screens[e.si].act ? e.si + 1 : e.si));
        if (e.type === 'line') {
          if (e.pre && !(await wait(e.pre, tok))) return;
          lastLine = e.id;
          if (!(await playLine(e.id, tok))) return;
          var n = E[k + 1], gap = n && n.type === 'line' ? (LINES[n.id].sp === LINES[e.id].sp ? 800 : 1100) : 900;
          PLAYED.push({ gap: gap, after: e.id });
          if (!(await wait(gap, tok))) return;
        } else {
          clearCap();
          if (!(await runAct({ root: root, slot: $('.slot', root), lower: $('.lower', root), tok: tok }, ACT[e.id]))) return;
          chips(e.si + 1, true);
          if (!(await wait(500, tok))) return;
        }
      }
      P.ended = true; P.frac = 1; paint(); syncPlay(); clearCap();
      var nextCh = chId === 'film' ? 'goals' : 'try-redline';
      var ea = $('.end-actions', root);
      ea.innerHTML = '<button class="btn btn-primary pulse-once" type="button">' + (chId === 'film' ? 'Make a first guess' : 'Find the other two') + I.arrow + '</button>';
      ea.hidden = false; $('button', ea).addEventListener('click', function () { go(nextCh); }); $('button', ea).focus();
      if (chId === 'watch') stmt('completed', { id: 'watch', name: 'Ride along with Claire' });
    }
    P.seek = function (i) { P.si = -1; runFrom(Math.max(0, Math.min(E.length - 1, i))); };
    function seekToX(clientX) {
      var r = seek.getBoundingClientRect(), tt = (clientX - r.left) / r.width * E.total, best = 0;
      E.forEach(function (e, i) { if (e.t0 <= tt) best = i; });
      P.seek(best);
    }
    seek.addEventListener('click', function (e) { seekToX(e.clientX); });
    seek.addEventListener('keydown', function (e) {
      var k = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key];
      if (k) { e.preventDefault(); P.seek(P.idx + k); }
      else if (e.key === 'Home') { e.preventDefault(); P.seek(0); }
      else if (e.key === 'End') { e.preventDefault(); P.seek(E.length - 1); }
    });
    var start = 0;
    if (arg) E.forEach(function (e, i) { if (e.id === arg) start = i; });
    paint();
    runFrom(start);
  }

  // ---------------------------------------------------------------- "Your turn" cards: the learner acts inside the scene.
  // While a card is open the player bar is gone, so there is one thing to do on the screen.
  function actShell(D, title, kicker, body, o) {
    o = o || {};
    var card = h('<section class="prompt-card act ' + (o.cls || '') + '" aria-labelledby="actH"><p class="kind-label">' + esc(kicker) + '</p><h2 id="actH" tabindex="-1">' + t(title) + '</h2>' + body +
      '<p class="act-say" aria-live="polite"><b class="who"></b><span class="txt"></span></p><div class="act-foot">' + (o.skip ? '<button class="btn btn-quiet" type="button" data-a="skip">Skip</button>' : '') +
      '<button class="btn btn-quiet replay-btn" type="button" data-replay="line" hidden>' + PB.replay + 'Replay</button><button class="btn btn-primary" type="button" data-a="go" hidden>' + esc(o.go || 'Continue') + I.arrow + '</button></div></section>');
    D.slot.innerHTML = ''; D.slot.appendChild(card); D.lower.hidden = true;
    D.root.classList.add('acting');
    Cap = { el: $('.act-say', card), who: $('.who', card), txt: $('.txt', card), always: true };
    $('#actH', card).focus({ preventScroll: true }); phoneScroll(D, card);
    var X = { card: card, tok: new Token(), go: $('[data-a="go"]', card), rep: $('.replay-btn', card) };
    D.tok.on(function () { X.tok.kill(); });
    X.line = function (id) { X.tok.kill(); X.tok = new Token(); X.rep.hidden = false; return playSeq([].concat(id), X.tok); };
    X.ready = function () { var sk = $('[data-a="skip"]', card); if (sk) sk.hidden = true; if (X.go.hidden) { X.go.hidden = false; X.go.classList.add('pulse-once'); } };
    X.end = new Promise(function (res) {
      function done(v) { X.tok.kill(); stopAudio(); card.remove(); D.root.classList.remove('acting'); if (v) D.lower.hidden = false; res(v); }
      X.go.addEventListener('click', function () { done(true); });
      var sk = $('[data-a="skip"]', card); if (sk) sk.addEventListener('click', function () { X.skipped = true; done(true); });
      D.tok.on(function () { res(false); });
    });
    return X;
  }
  function fmtTime(x) { var hh = Math.floor(x) % 24, m = Math.round((x - Math.floor(x)) * 60); return (hh % 12 || 12) + ':' + ('0' + m).slice(-2) + (hh < 12 ? ' AM' : ' PM'); }
  function dial(x) {
    var ha = (x % 12) * 30, ma = (x - Math.floor(x)) * 360, ticks = '';
    for (var k = 0; k < 12; k++) ticks += '<line x1="50" y1="8" x2="50" y2="' + (k % 3 ? 13 : 17) + '" transform="rotate(' + k * 30 + ' 50 50)"/>';
    return '<svg class="dial" viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="46"/><g class="tk">' + ticks + '</g><line class="hh" x1="50" y1="50" x2="50" y2="28" style="transform:rotate(' + ha + 'deg)"/><line class="mm" x1="50" y1="50" x2="50" y2="17" style="transform:rotate(' + ma + 'deg)"/><circle class="pin" cx="50" cy="50" r="3.4"/></svg>';
  }
  function setDial(el, hours) { $('.hh', el).style.transform = 'rotate(' + hours * 30 + 'deg)'; $('.mm', el).style.transform = 'rotate(' + hours * 360 + 'deg)'; }
  function actDone(a, D, X, right) {
    st.acts[a.id] = { done: true, skipped: !!X.skipped, right: right }; persist();
    if (!X.skipped) stmt('answered', { id: a.id, name: a.title }, { success: right !== false, firstTry: right !== false, scored: false });
  }
  async function runAct(D, a) {
    var kick = 'Your turn', X, right = true;
    if (a.kind === 'ask') {
      X = actShell(D, a.title, kick, '<div class="ask-row">' + a.items.map(function (it) { return '<button class="opt ask" type="button" data-k="' + it.id + '"><span>' + t(it.text) + '</span></button>'; }).join('') + '</div>', { skip: true });
      askWire(X, a.items);
    } else if (a.kind === 'label') {
      var cur = a.start, tries = 0;
      X = actShell(D, a.title, kick, '<div class="lab-set">' + dial(a.start) + '<div class="lab-mid"><p class="lab-line">Mixed <b>' + fmtTime(a.start) + '</b></p><p class="lab-line">Discard by <b class="lab-t" aria-live="polite">' + fmtTime(cur) + '</b> <span class="lab-d">today</span></p></div>' +
        '<div class="lab-btns"><button class="btn btn-outline" type="button" data-s="-1">1 hour earlier</button><button class="btn btn-outline" type="button" data-s="1">1 hour later</button></div>' +
        '<button class="btn btn-primary lab-write" type="button">' + t(a.button) + '</button></div>', { skip: true });
      var write = $('.lab-write', X.card);
      $$('[data-s]', X.card).forEach(function (b) { b.addEventListener('click', function () {
        cur = Math.max(a.start, Math.min(a.start + 24, cur + +b.getAttribute('data-s')));
        setDial(X.card, cur); $('.lab-t', X.card).textContent = fmtTime(cur); $('.lab-d', X.card).textContent = cur >= 24 ? 'tomorrow' : 'today';
      }); });
      write.addEventListener('click', function () {
        if (cur === a.answer) {
          cue(); right = tries === 0; $$('[data-s]', X.card).forEach(function (b) { b.disabled = true; }); write.hidden = true;
          $('.lab-set', X.card).classList.add('ok'); X.ready(); X.go.focus({ preventScroll: true }); X.line(a.right);
        } else { tries++; X.line(a.wrong); }
      });
    } else if (a.kind === 'wait') {
      var min = 0, base = 11.5;
      X = actShell(D, a.title, kick, '<div class="lab-set">' + dial(base) + '<div class="lab-mid"><p class="lab-line"><b class="lab-t" aria-live="polite">0 minutes</b> <span class="lab-d">since the infusion ended</span></p>' +
        '<div class="wbar" aria-hidden="true"><i></i><span class="old">30</span><span class="end">60</span></div><p class="wait-say" aria-live="polite"></p></div><button class="btn btn-primary lab-write" type="button">' + t(a.button) + '</button></div>', { skip: true });
      var wb = $('.lab-write', X.card);
      wb.addEventListener('click', function () {
        min += 10; setDial(X.card, base + min / 60); $('.lab-t', X.card).textContent = min + ' minutes'; $('.wbar i', X.card).style.width = min / 60 * 100 + '%';
        if (min <= a.steps.length * 10) { $('.wait-say', X.card).textContent = typo(a.steps[min / 10 - 1]); return; }
        $('.wait-say', X.card).textContent = ''; wb.hidden = true; $('.lab-set', X.card).classList.add('alert');
        X.card.classList.add('compact');                        // the card steps down so the hives can be seen
        setPicture(a.img, { push: true, dur: 12 });
        X.ready(); X.go.focus({ preventScroll: true }); X.line(a.lines);
      });
    } else {
      X = actShell(D, a.title, kick, (a.note ? '<p class="act-note"><b>Visit note</b>' + t(a.note) + '</p>' : '') + (a.quote ? '<p class="who-says">' + faceHTML('doucet') + '<span><b>Mr. Doucet:</b> \u201C' + t(LINES[a.before].text) + '\u201D</span></p>' : '') +
        '<div class="ask-row n' + a.options.length + '">' + a.options.map(function (o) { return '<button class="opt ask" type="button" data-k="' + o.key + '"><span>' + t(o.text) + '</span></button>'; }).join('') + '</div>', { skip: true });
      Cap = { txt: h('<span></span>') };                       // his words are already on the card
      if (a.before) X.line(a.before);
      $$('.ask', X.card).forEach(function (b) { b.addEventListener('click', function () {
        if (X.answered) return; X.answered = true; var k = b.getAttribute('data-k'); right = k === a.correct; if (right) cue();
        $$('.ask', X.card).forEach(function (x) {
          var xk = x.getAttribute('data-k'); x.setAttribute('aria-disabled', 'true');
          if (xk === a.correct) { x.classList.add('is-right'); x.insertAdjacentHTML('afterbegin', I.check); x.insertAdjacentHTML('beforeend', '<span class="sr-only"> (the answer)</span>'); }
          else if (xk === k) { x.classList.add('is-wrong'); x.insertAdjacentHTML('afterbegin', I.warn); x.insertAdjacentHTML('beforeend', '<span class="sr-only"> (your answer)</span>'); }
        });
        say(right ? 'That\u2019s it.' : 'Not this one. The answer is marked.');
        X.ready(); X.go.focus({ preventScroll: true });
      }); });
    }
    var ok = await X.end; if (!ok) return false;
    actDone(a, D, X, right);
    if (a.img && Pic) setPicture(a.img, { push: true, dur: 14 });
    return true;
  }
  // questions the learner asks: the answer is voiced and shown; every question can be asked again
  function askWire(X, items, onAsk) {
    var asked = {};
    $$('.ask', X.card).forEach(function (b) { b.addEventListener('click', function () {
      var it = items.filter(function (x) { return x.id === b.getAttribute('data-k'); })[0];
      $$('.ask', X.card).forEach(function (x) { x.classList.toggle('live', x === b); });
      if (!asked[it.id]) { asked[it.id] = true; b.classList.add('asked'); b.insertAdjacentHTML('afterbegin', I.check); b.insertAdjacentHTML('beforeend', '<span class="sr-only"> (done)</span>'); }
      if (onAsk) onAsk(it);
      X.line(it.lines);
      if (Object.keys(asked).length === items.length) X.ready();
    }); });
  }
  // the learner checks Gord: nothing is told, the findings are pinned as they turn up
  async function runFind(D, f) {
    var got = [];
    D.cards.innerHTML = '<div class="ui-card found on"><h3>' + t(f.found) + '</h3><ul></ul></div>'; D.cards.classList.remove('right');
    D.cards.hidden = true;
    var X = actShell(D, f.title, 'Check him', '<div class="ask-row n4">' + f.items.map(function (it) { return '<button class="opt ask" type="button" data-k="' + it.id + '"><span>' + t(it.text) + '</span></button>'; }).join('') + '</div>', { go: 'Decide' });
    askWire(X, f.items, function (it) {
      if (it.img) { setPicture(it.img, { push: false }); if (it.overlay) showOverlay(it.overlay, it.img); } else setPicture('gord_cough', { push: true, dur: 12 });
      if (got.indexOf(it.id) < 0) { got.push(it.id); D.cards.hidden = false; $('ul', D.cards).insertAdjacentHTML('beforeend', '<li class="' + (it.hot ? 'hot' : '') + '">' + t(it.found) + '</li>'); }
    });
    var ok = await X.end; if (!ok) return false;
    setPicture('gord_cough', { push: true, dur: 14 });
    stmt('completed', { id: f.id, name: f.title }, { scored: false });
    return true;
  }

  // ---------------------------------------------------------------- chapter 1: a first guess, then the plan
  function renderGoals(chId, arg) {
    var ch = CH.goals, a = ch.screens[0], b = ch.screens[1], G = S.guess;
    stage.innerHTML = '<section class="panel-screen">' + frameHTML() + '<div class="panel wide" id="goalsPanel"></div></section>';
    mountPicture(stage); Pic.pic.classList.remove('vignette'); Pic.pic.classList.add('darken'); setPicture('car_evening', { push: false });
    var panel = $('#goalsPanel');
    function showGuess() {
      var tok = newRun(), sel = (st.guess || []).slice();
      panel.innerHTML = '<h1 data-focus tabindex="-1">' + t(G.heading) + '</h1><p>' + t(G.sub) + '</p><ul class="cast guess">' + G.people.map(function (id) {
        var p = PEOPLE[id], on = sel.indexOf(id) > -1;
        return '<li><button type="button" class="guess-card" data-p="' + id + '" aria-pressed="' + on + '">' + faceHTML(id) + '<span class="gx"><b>' + t(p.name) + '</b><span>' + t(p.intro) + '</span></span><span class="tickbox" aria-hidden="true">' + I.check + '</span></button></li>';
      }).join('') + '</ul><div class="actions end">' + replayBtn() + '<button class="btn btn-primary" type="button" id="keepGuess">' + t(G.button) + I.arrow + '</button></div>';
      Cap = null;
      $$('.guess-card', panel).forEach(function (c) { c.addEventListener('click', function () {
        var id = c.getAttribute('data-p'), i = sel.indexOf(id); if (i > -1) sel.splice(i, 1); else sel.push(id);
        c.setAttribute('aria-pressed', String(i < 0)); st.guess = sel.slice(); persist();
      }); });
      $('#keepGuess').addEventListener('click', function () {
        if (sel.length) stmt('answered', { id: 'GUESS', name: G.heading }, { response: sel.join('+'), scored: false });
        showPlan(true);
      });
      playSeq(a.lines, tok);
    }
    function showPlan(focus) {
      var tok = newRun();
      panel.innerHTML = '<h1 tabindex="-1" id="planH"' + (focus ? '' : ' data-focus') + '>' + t(b.heading) + '</h1><ul class="goals">' + b.bullets.map(function (x) { return '<li>' + t(x) + '</li>'; }).join('') + '</ul>' +
        '<p>' + t(b.body) + '</p><div class="actions end">' + replayBtn() + '<button class="btn btn-primary" type="button" id="toWatch">' + t(b.button) + I.arrow + '</button></div>';
      Cap = null;
      $('#toWatch').addEventListener('click', function () { go('watch'); });
      if (focus) $('#planH').focus();
      playSeq(b.lines, tok).then(function (ok) { if (ok) $('#toWatch').classList.add('pulse-once'); });
    }
    if (arg === 'plan') showPlan(false); else showGuess();
  }

  // ---------------------------------------------------------------- Try: the guide layer (Claire) shared by both Try screens
  var Guide = null;
  function guideHTML() {
    return '<aside class="guide on-dark" aria-label="Claire, your guide">' + faceHTML('claire', 'gface') +
      '<p class="gname"><span>Claire</span></p><p class="gtext" aria-live="polite"></p>' +
      '<div class="gctl">' + replayBtn('guide', 'Replay what Claire said') + '<button class="voice-toggle" type="button" aria-pressed="' + st.settings.voice + '"><span class="sw" aria-hidden="true"></span>Claire\u2019s voice</button><span class="gextra"></span></div></aside>';
  }
  function mountGuide(root) {
    var g = $('.guide', root);
    Guide = { el: g, text: $('.gtext', g), extra: $('.gextra', g), tok: null };
    $('.voice-toggle', g).addEventListener('click', function (e) {
      st.settings.voice = !st.settings.voice; persist(); e.currentTarget.setAttribute('aria-pressed', String(st.settings.voice));
      if (!st.settings.voice && Guide.tok) { Guide.tok.kill(); stopAudio(); }
    });
    placeGuide();
  }
  function placeGuide() {
    if (!Guide || !document.contains(Guide.el)) return;
    var w = window.innerWidth, target;
    if (w >= 1260) target = $('.try-left', stage);
    else if (w > 760) target = $('.try-right .rc', stage) || $('.try-right', stage);
    else target = $('.dock', stage);
    if (target && Guide.el.parentNode !== target) { if (target.classList.contains('dock')) target.insertBefore(Guide.el, target.firstChild); else target.appendChild(Guide.el); }
  }
  // Claire says a line: the text always, her voice if the toggle is on (and the clip exists)
  function guideSay(id, force) {
    if (!Guide) return Promise.resolve(true);
    Guide.cur = id;
    if (Guide.tok) Guide.tok.kill();
    var tok = Guide.tok = new Token(); run.on(function () { tok.kill(); });
    Guide.text.textContent = typo(LINES[id].text);
    lastLine = id;
    if ((st.settings.voice || force) && (id in M.audio)) return playLine(id, tok);   // the card already shows the whole line
    PLAYED.push({ line: id, sp: LINES[id].sp, audio: false, at: Date.now() });
    return wait(900 + LINES[id].text.length * 55, tok);                              // voice off: time to read it
  }

  // the monograph document (used by the redline viewer and the side sheet)
  function docHTML(interactive) {
    var Mo = S.monograph, U = S.redlineUi;
    var tb = '<header class="tblock"><p class="t1">' + t(Mo.titleParts[0]) + '</p><p class="t2">' + t(Mo.titleParts[1]) + '</p><p class="t3"><span>' + t(Mo.titleParts[2]) + '</span><span class="fict">' + t(Mo.titleParts[3]) + '</span></p>' +
      '<p class="t3"><span>' + t(Mo.sub) + '</span></p></header>';
    var lastPart = null;
    var body = Mo.sections.map(function (sec) {
      var e = sec.edit;
      var part = sec.part && sec.part !== lastPart ? '<p class="part">' + t(sec.part) + '</p>' : ''; if (sec.part) lastPart = sec.part;
      var paras = sec.paras.map(function (p) {
        return '<p>' + p.map(function (sg, i) {
          var id = 'e' + e + 's' + i, cls = sg.ring ? ' data-ring="' + e + '"' : '';
          if (sg.k === 'ins') return '<span class="seg-ins"' + cls + '><span class="tag ins">' + t(U.added) + '</span>' + t(sg.t) + '</span> ';
          if (sg.k === 'del') return '<span class="seg-del"' + cls + '><span class="tag del">' + t(U.removed) + '</span>' + t(sg.t) + '</span> ';
          return '<span' + cls + '>' + t(sg.t) + '</span> ';
        }).join('') + '</p>';
      }).join('');
      return part + '<div class="edit-block" id="' + (interactive ? 'edit' : 'sedit') + e + '" data-edit="' + e + '">' +
        (interactive ? '<button class="marker" type="button" data-open="' + e + '" aria-expanded="false" aria-controls="decide"><span>Edit ' + e + ' of 6</span><span class="st"></span></button>' : '') +
        '<h3>' + t(sec.heading) + '</h3>' + paras + '</div>';
    }).join('');
    return '<article class="doc" aria-label="' + esc(typo(Mo.title)) + '">' + tb + body + '</article>';
  }
  // bring a ringed sentence into the part of the screen the learner can see (above the phone dock)
  function showRing(tg) {
    if (!tg) return;
    var dock = $('.dock', stage), dh = window.innerWidth <= 760 && dock ? dock.offsetHeight : 0;
    var top = (window.innerWidth <= 760 ? (parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--tbh')) || 60) : 70);
    var r = tg.getBoundingClientRect(), room = window.innerHeight - dh - top;
    window.scrollBy({ top: r.top - top - Math.max(8, (room - r.height) / 2), behavior: 'smooth' });
  }
  function ringEdit(root, n) {
    $$('.ring', root).forEach(function (x) { x.classList.remove('ring'); });
    $$('.ring-label', root).forEach(function (x) { x.remove(); });
    if (!n) return;
    var tg = $('[data-ring="' + n + '"]', $('[data-edit="' + n + '"]', root));
    if (tg) { tg.classList.add('ring'); tg.insertAdjacentHTML('afterend', '<span class="ring-label">' + I.arrow.replace('<svg', '<svg style="transform:rotate(180deg)"') + 'This sentence</span>'); }
    return tg;
  }

  // ---------------------------------------------------------------- Try 3a: the redline viewer
  function renderRedline(chId, arg) {
    var tok = newRun(), U = S.redlineUi;
    var R = st.tryState.redline || (st.tryState.redline = {});
    stage.innerHTML = '<section class="try"><div class="try-head"><h1 data-focus tabindex="-1">' + t(CH['try-redline'].title) + '</h1>' +
      '<div class="progress-strip" role="status"><ol aria-hidden="true">' + S.edits.map(function () { return '<li></li>'; }).join('') + '</ol><span id="prog"></span></div>' +
      '<p class="sub">Two of these six edits don\u2019t touch your visit. Open each one in the margin and find them.</p></div>' +
      '<div class="try-grid"><div class="try-left"></div><div class="try-main">' + docHTML(true) + '</div><div class="try-right"><div class="rc"><div class="decide-slot"></div></div></div></div>' +
      '<div class="dock"></div><div class="next-bar"><button class="btn btn-quiet" type="button" id="nextBtn">Next: prepare Thursday' + I.arrow + '</button></div></section>';
    var root = $('.try', stage);
    $('.dock', root).innerHTML = guideHTML();
    mountGuide(root);
    var cur = null, decideEl = null, nudged = {};
    function status(n) { return R['e' + n] || (R['e' + n] = { status: 'open', tries: 0 }); }
    function sortedCount() { return S.edits.filter(function (e) { var s = R['e' + e.n]; return s && s.status !== 'open'; }).length; }
    function paintProgress() {
      $$('.progress-strip li', root).forEach(function (li, i) { var s = R['e' + (i + 1)]; li.className = s && s.status === 'right' ? 'done' : s && s.status === 'shown' ? 'shown' : ''; });
      $('#prog').textContent = U.progress.replace(/^\d+/, sortedCount());
      S.edits.forEach(function (e) {
        var mk = $('[data-open="' + e.n + '"]', root), s = R['e' + e.n], stEl = $('.st', mk);
        mk.classList.toggle('right', !!s && s.status === 'right'); mk.classList.toggle('shown', !!s && s.status === 'shown');
        stEl.innerHTML = s && s.status === 'right' ? I.check + 'Sorted' : s && s.status === 'shown' ? I.info + t(U.shownTag) : '';
      });
      var nb = $('#nextBtn');
      if (sortedCount() === 6 && !nb.classList.contains('btn-primary')) { nb.classList.remove('btn-quiet'); nb.classList.add('btn-primary', 'pulse-once'); }
    }
    function resetIdle() {
      clearTimeout(idleTimer);
      if (sortedCount() === 6) return;
      idleTimer = setTimeout(function () {
        var key = cur ? 'open' + cur + '_' + status(cur).tries : 'none' + sortedCount();
        if (nudged[key]) return; nudged[key] = true;
        if (cur && status(cur).status === 'open') guideSay('t3a_nudge2_claire'); else if (!cur) guideSay('t3a_nudge_claire');
      }, 12000 * (QA ? 0.05 : 1));
    }
    root.addEventListener('click', resetIdle); root.addEventListener('keydown', resetIdle);
    function nextOpen(n) { for (var k = 1; k <= 6; k++) { var m = ((n + k - 1) % 6) + 1; if (status(m).status === 'open') return m; } return null; }
    function open(n, opts) {
      opts = opts || {};
      cur = n; var e = S.edits[n - 1], s = status(n);
      $$('.marker', root).forEach(function (mk) { mk.setAttribute('aria-expanded', String(mk.getAttribute('data-open') === String(n))); });
      $$('.edit-block', root).forEach(function (b) { b.classList.toggle('active', b.getAttribute('data-edit') === String(n)); });
      ringEdit(root, null);                       // the ring never carries over to the next edit
      var slot = window.innerWidth <= 760 ? $('.dock', root) : $('.decide-slot', root);
      if (decideEl) decideEl.remove();
      decideEl = h('<section class="decide" id="decide" aria-labelledby="decH"><button class="icon-btn x" type="button" aria-label="Close this edit">' + I.close + '</button>' +
        '<h2 id="decH" tabindex="-1">Edit ' + n + ' of 6 \u00b7 ' + t(e.section) + '</h2>' +
        '<fieldset class="q1"><legend>' + t(U.q1) + '</legend><div class="choice-row"><button class="choice" type="button" data-q1="yes" aria-pressed="false">' + U.yes + '</button><button class="choice" type="button" data-q1="no" aria-pressed="false">' + U.no + '</button></div></fieldset>' +
        '<fieldset class="q2" hidden><legend>' + t(U.q2) + '</legend><div class="col">' + U.q2opts.map(function (o) { return '<button class="choice" type="button" data-q2="' + o.key + '" aria-pressed="false">' + t(o.text) + '</button>'; }).join('') + '</div></fieldset>' +
        '<p class="status" role="status"></p><div class="links"><button class="btn btn-quiet" type="button" data-a="where">' + t(U.showWhere) + '</button><button class="btn btn-quiet" type="button" data-a="answer" hidden>' + t(U.showAnswer) + '</button><button class="btn btn-quiet" type="button" data-a="next" hidden></button></div></section>');
      slot.appendChild(decideEl);
      $('.x', decideEl).addEventListener('click', function () { close(true); });
      decideEl.addEventListener('click', onDecide);
      if (s.status !== 'open') showResolved(n);
      else if (s.tries >= 2) $('[data-a="answer"]', decideEl).hidden = false;
      var block = $('#edit' + n, root);
      if (window.innerWidth > 760) block.scrollIntoView({ block: 'start', behavior: opts.instant ? 'auto' : 'smooth' });
      else { padDock(); block.scrollIntoView({ block: 'start', behavior: 'auto' }); }
      placeDecide();
      if (opts.ring) { var rg = ringEdit(root, n); setTimeout(function () { showRing(rg); }, 60); }
      $('#decH', decideEl).focus({ preventScroll: true });
      resetIdle();
    }
    function close(focusMarker) {
      if (decideEl) decideEl.remove(); decideEl = null;
      var n = cur; cur = null;
      $$('.marker', root).forEach(function (mk) { mk.setAttribute('aria-expanded', 'false'); });
      $$('.edit-block', root).forEach(function (b) { b.classList.remove('active'); });
      ringEdit(root, null); padDock();
      if (focusMarker && n) $('[data-open="' + n + '"]', root).focus();
    }
    function showResolved(n) {
      var e = S.edits[n - 1], s = status(n);
      $$('.choice', decideEl).forEach(function (b) { b.setAttribute('aria-disabled', 'true'); });
      var q1b = $('[data-q1="' + e.q1 + '"]', decideEl); q1b.classList.add('is-right'); q1b.setAttribute('aria-pressed', 'true'); q1b.insertAdjacentHTML('afterbegin', I.check);
      if (e.q2) { $('.q2', decideEl).hidden = false; var q2b = $('[data-q2="' + e.q2 + '"]', decideEl); q2b.classList.add('is-right'); q2b.setAttribute('aria-pressed', 'true'); q2b.insertAdjacentHTML('afterbegin', I.check); }
      var stx = $('.status', decideEl); stx.className = 'status ok'; stx.innerHTML = I.check + '<span>' + (s.status === 'shown' ? t(U.shownTag) : 'Sorted') + '</span>';
      $('[data-a="answer"]', decideEl).hidden = true;
      var nx = nextOpen(n), nb = $('[data-a="next"]', decideEl);
      if (nx) { nb.hidden = false; nb.textContent = 'Open edit ' + nx; nb.setAttribute('data-n', nx); }
    }
    async function settle(n, how) {
      var e = S.edits[n - 1], s = status(n); s.status = how; persist();
      stmt('answered', { id: 'try-edit-' + n, name: 'Redline edit ' + n }, { success: how === 'right', firstTry: s.tries === 0, scored: false, shown: how === 'shown' });
      showResolved(n); ringEdit(root, null); paintProgress();
      say('Edit ' + n + ' sorted. ' + sortedCount() + ' of 6 sorted.');
      await guideSay(e.right);
      if (sortedCount() === 6) {
        if (!(await wait(900, run))) return;
        await guideSay('t3a_done_claire');
        clearTimeout(idleTimer);
      }
    }
    function wrong(n) {
      var e = S.edits[n - 1], s = status(n); s.tries++; persist();
      var stx = $('.status', decideEl); stx.className = 'status miss'; stx.innerHTML = I.warn + '<span>Not quite. Have another look.</span>';
      showRing(ringEdit(root, n));                         // after a wrong try, ring exactly the sentence that answers it
      if (s.tries >= 2) $('[data-a="answer"]', decideEl).hidden = false;
      guideSay(e.wrong);
    }
    function onDecide(ev) {
      var b = ev.target.closest('button'); if (!b || b.getAttribute('aria-disabled') === 'true') return;
      var n = cur, e = S.edits[n - 1], s = status(n);
      if (b.hasAttribute('data-q1')) {
        var v = b.getAttribute('data-q1');
        $$('[data-q1]', decideEl).forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); x.classList.remove('is-wrong'); });
        if (v !== e.q1) { b.classList.add('is-wrong'); $('.q2', decideEl).hidden = true; wrong(n); return; }
        if (v === 'no') { settle(n, 'right'); return; }
        $('.q2', decideEl).hidden = false; $('.status', decideEl).innerHTML = ''; $('.status', decideEl).className = 'status';
        say(typo(U.q2) + ' Three choices.');
        placeDecide();
      } else if (b.hasAttribute('data-q2')) {
        var v2 = b.getAttribute('data-q2');
        $$('[data-q2]', decideEl).forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); x.classList.remove('is-wrong'); });
        if (v2 !== e.q2) { b.classList.add('is-wrong'); wrong(n); return; }
        settle(n, 'right');
      } else if (b.getAttribute('data-a') === 'where') {
        showRing(ringEdit(root, n));
        stmt('requested', { id: 'try-edit-' + n, name: 'Show me where' });
      } else if (b.getAttribute('data-a') === 'answer') {
        settle(n, 'shown');
      } else if (b.getAttribute('data-a') === 'next') {
        open(+b.getAttribute('data-n'));
      }
    }
    function padDock() { var d = $('.dock', root); if (window.innerWidth <= 760) $('.try-grid', root).style.paddingBottom = (d.offsetHeight + 30) + 'px'; else $('.try-grid', root).style.paddingBottom = ''; }
    $$('.marker', root).forEach(function (mk) { mk.addEventListener('click', function () { var n = +mk.getAttribute('data-open'); if (cur === n) close(true); else open(n); }); });
    $('#nextBtn').addEventListener('click', function () { go('try-prep'); });
    window.__placeDecide = function () {
      if (!decideEl || !cur) return;
      var w = window.innerWidth, want = w <= 760 ? $('.dock', root) : $('.decide-slot', root);
      if (decideEl.parentNode !== want) want.appendChild(decideEl);
      padDock();
    };
    paintProgress(); padDock();
    (async function () {
      if (arg) { open(+arg, { ring: true, instant: true }); return; }
      await guideSay('t3a_intro_claire'); resetIdle();
    })();
  }
  function placeDecide() { if (window.__placeDecide) window.__placeDecide(); }

  // ---------------------------------------------------------------- Try 3b: the Thursday prep board, then the transition card
  function renderPrep(chId, arg) {
    newRun();
    if (arg === 'thursday') return renderTransition();
    var P = S.prep, saved = st.tryState.prep || (st.tryState.prep = { v: {}, done: false });
    var rows = P.rows.map(function (r) {
      var v = saved.v[r.id] || {};
      function seg(kind, opts, vals) {
        return '<div class="seg" role="radiogroup" aria-label="' + esc((kind === 'obs' ? P.obsLabel : P.leafLabel) + ' for ' + typo(PEOPLE[r.id] ? PEOPLE[r.id].short : r.name)) + '">' +
          opts.map(function (o, i) { var on = v[kind] === vals[i]; return '<button type="button" role="radio" aria-checked="' + on + '" tabindex="' + (on || (!v[kind] && i === 0) ? 0 : -1) + '" data-row="' + r.id + '" data-kind="' + kind + '" data-val="' + vals[i] + '">' + t(o) + '</button>'; }).join('') +
          '</div><div class="fmark" data-mark="' + r.id + '-' + kind + '"></div>';
      }
      var who = '<span>Infusion ' + r.infusion + '</span>';
      var face = PEOPLE[r.id] ? faceHTML(r.id) : '<span class="face-ph" aria-hidden="true">AL</span>';
      return '<tr><td data-l=""><div class="sw-pt">' + face + '<div><b>' + t(r.name) + '</b>' + who + '</div></div></td><td data-l="' + esc(P.obsLabel) + '">' + seg('obs', P.obsOpts, [30, 60]) + '</td><td data-l="' + esc(P.leafLabel) + '">' + seg('leaf', P.leafOpts, [3, 4]) + '</td></tr>';
    }).join('');
    stage.innerHTML = '<section class="try"><div class="try-head"><h1 data-focus tabindex="-1">' + t(CH['try-prep'].title) + '</h1><p class="sub">Book each patient\u2019s observation time and pick the leaflet you\u2019ll bring.</p></div>' +
      '<div class="try-grid prep"><div class="try-left"></div><div class="try-main"><div class="sw-app" role="region" aria-label="' + esc(typo(P.title)) + '"><div class="sw-title"><span class="dots" aria-hidden="true"><i></i><i></i><i></i></span>' + t(P.title) + '</div>' +
      '<div class="sw-body"><table class="sw-table"><caption class="sr-only">Thursday\u2019s Quellara patients</caption><thead><tr><th scope="col">Patient</th><th scope="col">' + t(P.obsLabel) + '</th><th scope="col">' + t(P.leafLabel) + '</th></tr></thead><tbody>' + rows + '</tbody></table>' +
      '<div class="sw-foot"><button class="btn btn-primary sw-btn" type="button" id="checkBtn">' + t(P.check) + '</button></div></div></div></div><div class="try-right"><div class="rc"></div></div></div>' +
      '<div class="dock"></div><div class="next-bar"><button class="btn btn-quiet" type="button" id="nextBtn">Next' + I.arrow + '</button></div></section>';
    var root = $('.try', stage);
    $('.dock', root).innerHTML = guideHTML();
    // phones: leave room under the board for Claire's panel, whatever its height
    if (window.ResizeObserver) new ResizeObserver(function () { var g = $('.try-grid', root), d = $('.dock', root); if (g && d) g.style.paddingBottom = window.innerWidth <= 760 ? (d.offsetHeight + 90) + 'px' : ''; }).observe($('.dock', root));
    mountGuide(root);
    var whereEdit = null;
    root.addEventListener('click', function (e) {
      var b = e.target.closest('[role="radio"]'); if (!b) return;
      pick(b);
    });
    root.addEventListener('keydown', function (e) {
      var b = e.target.closest('[role="radio"]'); if (!b) return;
      var d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (!d) return;
      e.preventDefault(); var sib = $$('[role="radio"]', b.parentNode), i = (sib.indexOf(b) + d + sib.length) % sib.length; pick(sib[i]); sib[i].focus();
    });
    function pick(b) {
      if (saved.done) return;
      var row = b.getAttribute('data-row'), kind = b.getAttribute('data-kind');
      $$('[role="radio"]', b.parentNode).forEach(function (x) { x.setAttribute('aria-checked', String(x === b)); x.tabIndex = x === b ? 0 : -1; });
      (saved.v[row] = saved.v[row] || {})[kind] = +b.getAttribute('data-val'); persist();
      var mk = $('[data-mark="' + row + '-' + kind + '"]', root); mk.innerHTML = ''; mk.className = 'fmark';
    }
    $('#checkBtn').addEventListener('click', check);
    $('#nextBtn').addEventListener('click', function () { go('try-prep', 'thursday'); });
    async function check() {
      if (saved.done) return;
      var v = saved.v, rowsD = P.rows, unset = rowsD.some(function (r) { return !v[r.id] || !v[r.id].obs || !v[r.id].leaf; });
      if (unset) { guideSay('t3b_unset_claire'); return; }
      var wrongObs = [], wrongLeaf = [];
      rowsD.forEach(function (r) {
        var okO = v[r.id].obs === r.obs, okL = v[r.id].leaf === r.leaflet;
        if (!okO) wrongObs.push(r.id); if (!okL) wrongLeaf.push(r.id);
        [['obs', okO], ['leaf', okL]].forEach(function (p) { var mk = $('[data-mark="' + r.id + '-' + p[0] + '"]', root); mk.className = 'fmark ' + (p[1] ? 'ok' : 'miss'); mk.innerHTML = (p[1] ? I.check + t(P.okMark) : I.warn + t(P.fixMark)); });
      });
      var tries = saved.tries = (saved.tries || 0) + 1; persist();
      var line = null;
      if (wrongObs.indexOf('helene') > -1) { line = 't3b_helene30_claire'; whereEdit = 3; }
      else if (wrongObs.length) { line = 't3b_sixty_claire'; whereEdit = 3; }
      else if (wrongLeaf.length) { line = 't3b_v3_claire'; whereEdit = 4; }
      stmt('answered', { id: 'try-prep', name: 'Thursday prep board' }, { success: !line, firstTry: tries === 1, scored: false });
      if (line) {
        say('Some fields need another look.');
        Guide.extra.innerHTML = '<button class="btn btn-quiet" type="button" id="whereBtn">' + t(S.redlineUi.showWhere) + '</button>';
        $('#whereBtn').addEventListener('click', function () { openSheet(whereEdit, $('#whereBtn')); });
        guideSay(line);
        return;
      }
      saved.done = true; persist();
      Guide.extra.innerHTML = '';
      var cb = $('#checkBtn'); cb.classList.remove('btn-primary', 'sw-btn'); cb.classList.add('btn', 'sw-done'); cb.innerHTML = I.check + 'Checked'; cb.setAttribute('aria-disabled', 'true');
      say('All three patients are set.');
      var nb = $('#nextBtn'); nb.classList.remove('btn-quiet'); nb.classList.add('btn-primary', 'pulse-once');
      if (!(await guideSay('t3b_right_claire'))) return;
      if (!(await wait(900, run))) return;
      if (st.guess && st.guess.length) {
        Guide.extra.innerHTML = '<span class="g-guess">Your guess on Tuesday: ' + S.guess.people.filter(function (x) { return st.guess.indexOf(x) > -1; }).map(function (x) { return t(PEOPLE[x].short); }).join(', ') + '</span>';
        if (!(await guideSay(st.guess.length === 3 ? S.guess.yes : S.guess.no))) return;
        if (!(await wait(900, run))) return;
      }
      await guideSay('t3b_end_claire');
    }
    if (saved.done) {
      P.rows.forEach(function (r) { ['obs', 'leaf'].forEach(function (k) { var mk = $('[data-mark="' + r.id + '-' + k + '"]', root); mk.className = 'fmark ok'; mk.innerHTML = I.check + t(P.okMark); }); });
      var cb = $('#checkBtn'); cb.classList.remove('btn-primary', 'sw-btn'); cb.classList.add('sw-done'); cb.innerHTML = I.check + 'Checked'; cb.setAttribute('aria-disabled', 'true');
      var nb = $('#nextBtn'); nb.classList.remove('btn-quiet'); nb.classList.add('btn-primary');
      Guide.text.textContent = typo(LINES.t3b_end_claire.text);
    } else guideSay('t3b_intro_claire');
  }
  // "Show me where" from the prep board: the redline in a side sheet, scrolled to the edit, the sentence ringed
  function openSheet(n, opener) {
    var wrap = h('<div class="sheet-wrap"><div class="scrim"></div><div class="sheet" role="dialog" aria-modal="true" aria-labelledby="sheetH"><div class="sheet-head on-dark"><h2 id="sheetH" tabindex="-1">' + t(S.prep.sheetTitle) + ': edit ' + n + '</h2>' +
      '<button class="icon-btn" type="button" aria-label="Close and go back to the prep board">' + I.close + '</button></div>' + docHTML(false) + '</div></div>');
    modals.appendChild(wrap); app.setAttribute('inert', ''); app.setAttribute('aria-hidden', 'true');
    function close() { wrap.remove(); app.removeAttribute('inert'); app.removeAttribute('aria-hidden'); if (opener && document.contains(opener)) opener.focus(); }
    $('.icon-btn', wrap).addEventListener('click', close); $('.scrim', wrap).addEventListener('click', close);
    wrap.addEventListener('keydown', function (e) { if (e.key === 'Escape') close(); if (e.key === 'Tab') { e.preventDefault(); $('.icon-btn', wrap).focus(); } });
    var tg = ringEdit(wrap, n);
    $('#sheetH', wrap).focus();
    setTimeout(function () { if (tg) tg.scrollIntoView({ block: 'center' }); }, 30);
    stmt('requested', { id: 'try-prep', name: 'Show me where (edit ' + n + ')' });
  }
  function renderTransition() {
    stage.innerHTML = '<section class="panel-screen">' + frameHTML() + '<div class="panel"><p class="kicker" style="font-weight:700;letter-spacing:.08em;text-transform:uppercase;font-size:18px;color:var(--amber-t);margin:0 0 8px;display:flex;gap:8px;align-items:center">' + I.flag + 'Scored from here</p>' +
      '<h1 data-focus tabindex="-1">' + t(S.prep.transition) + '</h1><p>' + t(S.prep.transitionBody) + '</p><div class="actions end"><button class="btn btn-primary pulse-once" type="button" id="toDo">Start Thursday' + I.arrow + '</button></div></div></section>';
    mountPicture(stage); Pic.pic.classList.remove('vignette'); Pic.pic.classList.add('darken'); setPicture('gord_kitchen_establishing', { push: false });
    $('#toDo').addEventListener('click', function () { go('do-gord'); });
  }

  // ---------------------------------------------------------------- Do: the HUD
  function updateHUD() {
    var att = curAtt(); if (!att) return;
    var sm = summary(att);
    var visit = parse().ch === 'do-helene' ? 'Visit 2 of 2 \u00b7 H\u00e9l\u00e8ne' : 'Visit 1 of 2 \u00b7 Gord';
    hudEl.innerHTML = '<span class="hud-visit">' + visit + '</span><ol class="pips" aria-label="Scored checks">' + SCORED.map(function (c) {
      var a = att.answers[c.id], cls = a && a.done ? (a.firstRight ? 'ok' : 'miss') : (c.id === 'D4' && a && a.first && a.first !== 'C' ? 'miss' : '');
      var txt = cls === 'ok' ? 'right first try' : cls === 'miss' ? 'missed' : 'not yet answered';
      return '<li class="pip ' + cls + (HUD_NOW === c.id ? ' now' : '') + '" title="' + c.id + ': ' + txt + '">' + (cls === 'ok' ? '\u2713' : cls === 'miss' ? '!' : '') + '<span class="sr-only">' + c.id + ': ' + txt + '</span></li>';
    }).join('') + '</ol><ul class="meters" aria-label="Skills, first try">' + S.skills.map(function (sk) {
      var o = sm.skills[sk.id]; return '<li class="meter"><b>' + t(sk.name) + '</b>' + o.n + ' of ' + o.m + '<span class="bar" aria-hidden="true"><i style="width:' + (o.n / o.m * 100) + '%"></i></span></li>';
    }).join('') + '</ul>';
    document.documentElement.style.setProperty('--tbh', topbar.offsetHeight + 'px');
  }
  var HUD_NOW = null;

  // ---------------------------------------------------------------- Do: Thursday's visits (scored, unguided)
  function renderDo(chId) {
    var tok = newRun(), ch = CH[chId];
    var att = ensureAttempt();
    document.body.classList.add('in-do'); hudEl.hidden = false; topbar.classList.add('has-hud'); updateHUD();
    stage.innerHTML = '<section class="scene" aria-labelledby="scH"><h1 class="sr-only" id="scH" tabindex="-1" data-focus>' + t(ch.long) + '</h1>' + frameHTML() +
      '<div class="intros"></div><p class="cons-tag" hidden></p><div class="scene-cards" aria-live="polite"></div>' +
      '<div class="lower"><div class="caption"><p class="who"></p><p class="txt"></p></div>' + controlsHTML(false) + '</div><div class="slot"></div></section>';
    var root = $('.scene', stage);
    mountPicture(root); bindCommon(root);
    Cap = { el: $('.caption', root), who: $('.who', root), txt: $('.txt', root) };
    Cap.el.classList.toggle('off', !st.settings.captions);
    syncPlay();
    var D = { root: root, tok: tok, att: att, cards: $('.scene-cards', root), lower: $('.lower', root), slot: $('.slot', root), cons: $('.cons-tag', root) };
    (async function () {
      for (var i = 0; i < ch.screens.length; i++) {
        var s = ch.screens[i];
        if (tok.dead) return;
        if (s.transition) { visitTransition(s, tok); return; }
        if (s.find) { setPicture(s.img, { push: true, dur: 14 }); if (!(await runFind(D, S.find))) return; continue; }
        if (s.check) {
          if (s.img && s.check !== 'D4b' && s.img !== Pic.cur) { D.cards.innerHTML = ''; D.cons.hidden = true; setPicture(s.img, { push: true, dur: 14 }); if (!(await wait(900, tok))) return; }
          if (!(await runCheck(D, s.check, s))) return; continue;
        }
        if (s.img && s.img !== Pic.cur) { D.cards.innerHTML = ''; D.cons.hidden = true; }
        if (s.img) setPicture(s.img, { push: s.img !== 'clinic_label', dur: 14 });
        D.cons.hidden = !s.tag; if (s.tag) D.cons.textContent = typo(s.tag);
        if (s.overlay) showOverlay(s.overlay, s.img);
        if (s.card) showCard(D, s.card);
        if (s.intro) showIntros(s.intro, root);
        if (s.lines && s.lines.length) { lastLine = null; if (!(await playSeq(s.lines, tok))) return; lastLine = s.lines[s.lines.length - 1]; }
        else if (s.card) { if (!(await continueBtn(D, tok, 'Continue'))) return; }
      }
      clearCap();
      if (chId === 'do-helene') { finishAttempt(); go('results'); }
    })();
  }
  function continueBtn(D, tok, label) {
    return new Promise(function (res) {
      var w = h('<div class="fb-card" style="width:auto;padding:12px 14px;border-top:0"><div class="actions" style="margin:0"><button class="btn btn-primary" type="button">' + esc(label) + I.arrow + '</button></div></div>');
      D.slot.appendChild(w); D.lower.hidden = true;
      var b = $('button', w); b.focus({ preventScroll: true });
      b.addEventListener('click', function () { w.remove(); D.lower.hidden = false; res(true); });
      tok.on(function () { res(false); });
    });
  }
  function showCard(D, kind) {
    var U = S.ui, html = '';
    D.cards.classList.toggle('right', kind === 'label' || kind === 'call' || kind === 'email'); D.cards.hidden = false;
    if (kind === 'none') { html = '';
    } else if (kind === 'call') {
      html = '<div class="ui-card"><h3>' + I.clock + t(U.call.title) + '</h3><p>' + t(U.call.text) + '</p></div>';
    } else if (kind === 'email') {
      var txt = U.email.text.replace(/^Drug safety: /, '');
      html = '<div class="ui-card email"><h3>' + I.doc + 'Email</h3><div class="meta"><span>From: ' + t(U.email.from_) + '</span><span>' + t(U.email.when) + '</span></div><p class="subj">' + t(U.email.subject) + '</p><p>' + t(txt.charAt(0).toUpperCase() + txt.slice(1)) + '</p></div>';
    } else if (kind === 'label') {
      html = '<div class="label-wrap"><div class="label-tools"><span class="clock-chip">' + clockSVG() + '<span><small>' + t(U.label.clock) + '</small>4:05</span></span>' +
        '<button class="btn btn-outline" type="button" id="zoomLabel">' + t(U.label.zoom) + '</button></div>' + (M.rects.clinic_label && Pic.cur === 'clinic_label' && !isSmall() ? '' : labelHTML()) + '</div>';
      showOverlay('label', 'clinic_label');
    }
    D.cards.innerHTML = '';
    var el = h(html); D.cards.appendChild(el);
    var card = el.classList.contains('ui-card') ? el : $('.label-card', el);
    requestAnimationFrame(function () { requestAnimationFrame(function () { (el.classList.contains('label-wrap') ? el : card).classList.add('on'); $$('.ui-card', el).forEach(function (c) { c.classList.add('on'); }); }); });
    if (kind === 'label') {
      el.classList.add('ui-card'); el.style.background = 'transparent'; el.style.boxShadow = 'none'; el.style.padding = '0';
      $('#zoomLabel').addEventListener('click', function () {
        var m = openModal('<button class="icon-btn x" type="button" aria-label="Close the label">' + I.close + '</button><h2 id="dlgTitle">The preparation label</h2><div class="zoom-label">' + labelHTML() + '</div>', { cls: 'zoom' });
        $('.x', m.dlg).addEventListener('click', m.close);
      });
    }
  }
  function labelHTML() {
    var L = S.ui.label.lines;
    return '<div class="label-card" role="img" aria-label="Preparation label: ' + esc(L.join(', ')) + '"><div class="lh"><span>' + t(S.ui.label.pharmacy) + '</span><span>Rx</span></div>' +
      '<div class="l1">' + t(L[0]) + '</div><div class="ln">' + t(L[1]) + '</div><div class="ln">' + t(L[2]) + '</div><div class="ln">' + t(L[3]) + '</div><div class="ln use">' + t(L[4]) + '</div></div>';
  }
  function clockSVG() {
    // 4:05: hour hand just past 4, minute hand on 1
    return '<svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="18" fill="#fff" stroke="#1b2a41" stroke-width="2"/>' +
      [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map(function (k) { var a = k * Math.PI / 6; return '<line x1="' + (20 + 14.5 * Math.sin(a)) + '" y1="' + (20 - 14.5 * Math.cos(a)) + '" x2="' + (20 + 16.5 * Math.sin(a)) + '" y2="' + (20 - 16.5 * Math.cos(a)) + '" stroke="#1b2a41" stroke-width="1.4"/>'; }).join('') +
      '<line x1="20" y1="20" x2="' + (20 + 8 * Math.sin(122.5 * Math.PI / 180)) + '" y2="' + (20 - 8 * Math.cos(122.5 * Math.PI / 180)) + '" stroke="#1b2a41" stroke-width="2.6" stroke-linecap="round"/>' +
      '<line x1="20" y1="20" x2="' + (20 + 13 * Math.sin(Math.PI / 6)) + '" y2="' + (20 - 13 * Math.cos(Math.PI / 6)) + '" stroke="#1b2a41" stroke-width="1.8" stroke-linecap="round"/><circle cx="20" cy="20" r="1.8" fill="#1b2a41"/></svg>';
  }

  // one scored check: prompt card low on the scene, options in a fixed per-attempt order
  function showPrompt(D, c, order) {
    return new Promise(function (resolve) {
      var kindLabel = c.kind === 'speech' ? 'What you say' : c.kind === 'note' ? 'Visit note' : 'What you do';
      var head = c.promptSpeaker ? '<p class="who-says">' + faceHTML('gord') + '<span><b>Gord:</b> \u201C' + t(c.prompt) + '\u201D</span></p><h2 id="prH" tabindex="-1">How do you answer Gord?</h2>'
        : '<h2 id="prH" tabindex="-1">' + t(c.prompt) + '</h2>';
      var letters = ['A', 'B', 'C', 'D'];
      var opts = order.map(function (k, i) {
        var o = c.options.filter(function (x) { return x.key === k; })[0];
        var body = c.kind === 'note' ? '<span><span class="nt">Visit note</span>' + t(o.text) + '</span>' : c.kind === 'speech' ? '<span>\u201C' + t(o.text) + '\u201D</span>' : '<span>' + t(o.text) + '</span>';
        return '<li><button class="opt ' + c.kind + '" type="button" data-k="' + k + '"><span class="k" aria-hidden="true">' + letters[i] + '</span>' + body + '</button></li>';
      }).join('');
      var card = h('<section class="prompt-card" data-check="' + c.id + '" aria-labelledby="prH"><p class="kind-label">' + c.id.replace('D4b', 'D4, part 2') + ' \u00b7 ' + kindLabel + '</p>' + head + '<ul class="opts">' + opts + '</ul></section>');
      D.slot.innerHTML = ''; D.slot.appendChild(card); D.lower.hidden = true;
      HUD_NOW = c.partOf || c.id; updateHUD();
      $('#prH', card).focus({ preventScroll: true });
      phoneScroll(D, card);
      var t0 = performance.now();
      $$('.opt', card).forEach(function (b) {
        b.addEventListener('click', function () {
          $$('.opt', card).forEach(function (x) { x.disabled = true; }); b.classList.add('chosen');
          var k = b.getAttribute('data-k'), o = c.options.filter(function (x) { return x.key === k; })[0];
          setTimeout(function () { card.remove(); D.lower.hidden = false; resolve({ key: k, text: o.text, line: o.line, ms: performance.now() - t0 }); }, 450);
        });
      });
      D.tok.on(function () { resolve(null); });
    });
  }
  function phoneScroll(D, card) {
    if (window.innerWidth > 760 && window.innerWidth > window.innerHeight) return;
    var cards = D.cards && !D.cards.hidden && D.cards.children.length ? D.cards : null;
    (cards || card).scrollIntoView({ block: 'start' });
  }
  function feedbackCard(D, o) {
    return new Promise(function (resolve) {
      var ok = o.ok;
      var card = h('<section class="fb-card ' + (ok ? 'ok' : 'miss') + '" aria-labelledby="fbH"><p class="verdict" id="fbH" tabindex="-1">' + (ok ? I.check : I.warn) + '<span>' + esc(o.verdict) + '</span></p>' +
        (o.chose ? '<p class="chose">You chose: \u201C' + t(o.chose) + '\u201D</p>' : '') + (o.texts || []).filter(Boolean).map(function (x) { return '<p>' + t(x) + '</p>'; }).join('') +
        (o.flag ? '<p class="flag-card">' + I.flag + '<span>' + t(S.ui.flag) + '</span></p>' : '') +
        '<div class="actions"><button class="btn btn-primary" type="button">Continue' + I.arrow + '</button></div></section>');
      D.slot.innerHTML = ''; D.slot.appendChild(card); D.lower.hidden = true;
      $('#fbH', card).focus({ preventScroll: true });
      phoneScroll(D, card);
      say((ok ? '' : '') + o.verdict + '. ' + (o.texts || []).filter(Boolean).map(typo).join(' '));
      $('.btn-primary', card).addEventListener('click', function () { card.remove(); D.lower.hidden = false; HUD_NOW = null; updateHUD(); resolve(true); });
      D.tok.on(function () { resolve(false); });
    });
  }
  async function consequence(D, w, tok) {
    if (w.img) {
      setPicture(w.img, { push: true, dur: 12, again: true }); D.cards.innerHTML = '';
      if (w.img === 'fridge_leaflet') showOverlay('leafletV3', 'fridge_leaflet');
      if (w.imgNote) { D.cons.textContent = typo(w.imgNote); D.cons.hidden = false; }
    }
    if (w.card) { D.cards.innerHTML = ''; showCard(D, w.card); }
    if (w.lines && w.lines.length) { if (!(await wait(700, tok))) return false; if (!(await playSeq(w.lines, tok))) return false; }
    else if (!(await wait(1200, tok))) return false;
    return true;
  }
  async function runCheck(D, id, scr) {
    var c = CHECK[id], tok = D.tok, att = D.att;
    if (c.id === 'D4b') {
      if (scr.img) { setPicture(scr.img, { push: true, dur: 14 }); D.cards.innerHTML = ''; D.cons.hidden = true; }
      if (!(await playSeq([c.promptLine], tok))) return false;
      if (!(await wait(500, tok))) return false;
    }
    var order = orderFor(c, att);
    var replay = att.answers[c.partOf || c.id] && att.answers[c.partOf || c.id].done && c.id !== 'D4b';
    var pick = await showPrompt(D, c, order); if (!pick) return false;
    var right = pick.key === c.correct;
    if (c.kind === 'speech' && pick.line) { if (!(await playSeq([pick.line], tok))) return false; if (!(await wait(300, tok))) return false; }

    // D4 and D4b: D4 counts as right only if C and then B
    if (c.id === 'D4') {
      var a4 = att.answers.D4 || (att.answers.D4 = {});
      if (!a4.first) { a4.first = pick.key; persist(); }
      if (pick.key === 'C') return true;                         // straight on to the teach-back (D4b)
      if (!a4.done) recordScored(c, a4.first, false);            // B or A: already a miss
      if (pick.key === 'A') {
        var wA = c.wrong.A;
        if (!(await consequence(D, wA, tok))) return false;
        if (!(await feedbackCard(D, { ok: false, verdict: 'Missed first try', chose: pick.text, texts: [wA.feedback] }))) return false;
      }
      return true;                                               // B: the teach-back still plays; the D4 feedback comes after it
    }
    if (c.id === 'D4b') {
      var d4 = att.answers.D4 || {}, scored = d4.first === 'C' && !d4.done;
      var b4 = att.answers.D4b || (att.answers.D4b = {});
      if (!b4.first) { b4.first = pick.key; b4.practice = !scored; persist(); }
      if (right) { cue(); if (!(await playSeq(c.right.lines, tok))) return false; }
      else { if (!(await wait(600, tok))) return false; if (!(await playSeq(c.wrong['*'].lines, tok))) return false; }
      if (scored) recordScored(CHECK.D4, 'C', right, pick.key);
      var texts = [], ok = right;
      if (d4.first === 'B') { texts.push(CHECK.D4.wrong.B.feedbackAfterD4b); ok = false; }
      if (!right) texts.push(c.wrong['*'].feedback);
      if (right && d4.first === 'C') texts.push('You swapped the leaflet and asked Gord to say it back, then corrected what he got wrong.');
      var verdict = scored ? (right ? 'Right first try' : 'Missed first try') : (d4.first === 'B' ? 'D4 missed first try' : (right ? 'Right reply' : 'Not the best reply'));
      if (!scored && d4.first === 'A') texts.unshift('This reply is practice. D4 was already missed.');
      if (!(await feedbackCard(D, { ok: ok, verdict: verdict, chose: null, texts: texts }))) return false;
      return true;
    }

    if (!replay) recordScored(c, pick.key, right);
    var verdictR = replay ? 'Right' : 'Right first try', verdictW = replay ? 'Not the best choice' : 'Missed first try';
    var note = replay ? 'Your first answer stays on record.' : null;
    if (right) {
      cue();
      if (c.right.img) { D.cards.innerHTML = ''; setPicture(c.right.img, { push: true, dur: 14 }); }
      if (c.right.lines) { if (!(await wait(400, tok))) return false; if (!(await playSeq(c.right.lines, tok))) return false; }
      return await feedbackCard(D, { ok: true, verdict: verdictR, texts: [c.right.feedback, note], flag: c.right.card === 'flag' });
    }
    var w = c.wrong[pick.key] || c.wrong['*'];
    if (!(await consequence(D, w, tok))) return false;
    if (!(await feedbackCard(D, { ok: false, verdict: verdictW, chose: pick.text, texts: [w.feedback, note] }))) return false;
    if (w.back) {                                                // the miss was a look ahead: the story goes back so it stays true
      D.cards.innerHTML = ''; D.cons.hidden = true; setPicture(w.back.img, { push: true, dur: 12 });
      if (!(await playSeq(w.back.lines, tok))) return false;
      if (!(await wait(400, tok))) return false;
    }
    return true;
  }
  function visitTransition(s, tok) {
    var root = $('.scene', stage);
    Pic.pic.classList.add('darken');
    var D = $('.slot', root);
    D.innerHTML = '<section class="fb-card center" aria-labelledby="vtH"><h2 id="vtH" tabindex="-1" style="font-size:clamp(28px,3vw,40px)">' + t(s.body) + '</h2>' +
      '<p class="cap-line muted" style="font-style:italic;min-height:1.5em"></p><div class="actions">' + replayBtn() + '<button class="btn btn-primary" type="button">Continue' + I.arrow + '</button></div></section>';
    $('.lower', root).hidden = true;
    var cap = $('.cap-line', D); Cap = { el: cap, txt: cap, always: true };
    $('#vtH', D).focus();
    $('.btn-primary', D).addEventListener('click', function () { go('do-helene'); });
    playSeq(s.lines, tok).then(function (ok) { if (ok) $('.btn-primary', D).classList.add('pulse-once'); });
  }
  function finishAttempt() {
    var att = curAtt(); if (!att) return;
    var sm = summary(att);
    if (!sm.complete) return;
    if (!att.finished) {
      att.finished = new Date().toISOString(); att.passed = sm.passed; att.score = sm.score;
      stmt('completed', { id: 'thursday-visits', name: 'Do: Thursday' }, { success: sm.passed, score: { raw: sm.score, max: sm.of }, attempt: att.n });
      persist();
      if (SC) {
        var anyPass = st.attempts.some(function (a) { return a.passed; });
        SC.finish({ raw: sm.score, max: sm.of, passed: anyPass });
      }
    }
  }

  // ---------------------------------------------------------------- results
  function renderResults() {
    var tok = newRun(), att = curAtt();
    if (att && !att.finished) finishAttempt();
    var sm = att ? summary(att) : null;
    var html;
    if (!sm || !sm.complete) {
      html = '<h1 data-focus tabindex="-1">' + t(CH.results.title) + '</h1><p>You haven\u2019t finished Thursday\u2019s visits yet' + (sm ? ' (' + sm.answered + ' of 8 answered)' : '') + '. Your results show here when both visits are done.</p>' +
        '<div class="actions end"><button class="btn btn-primary" type="button" data-go="do-gord">Go to the visits' + I.arrow + '</button></div>';
    } else {
      var first = st.attempts[0], fsm = summary(first);
      var rows = SCORED.map(function (c) {
        var a = att.answers[c.id], o = c.options.filter(function (x) { return x.key === a.first; })[0];
        var chose = o ? o.text : '';
        return '<tr><th scope="row">' + c.id + '</th><td><span class="mk ' + (a.firstRight ? 'ok' : 'miss') + '">' + (a.firstRight ? I.check + 'Right first try' : I.warn + 'Missed') + '</span></td>' +
          '<td><span class="small">\u201C' + t(chose) + '\u201D' + (c.id === 'D4' && a.d4b ? ' Then: \u201C' + t(CHECK.D4b.options.filter(function (x) { return x.key === a.d4b; })[0].text) + '\u201D' : '') + '</span></td>' +
          '<td class="why">' + t(c.why) + '</td><td><a href="' + c.taught.href + '">' + t(c.taught.label) + '</a></td></tr>';
      }).join('');
      html = '<p class="kicker" style="font-weight:700;letter-spacing:.08em;text-transform:uppercase;font-size:18px;color:var(--teal-d);margin:0 0 6px">Attempt ' + att.n + ' \u00b7 ' + sm.score + ' of 8 on the first try</p>' +
        '<h1 class="result-big ' + (sm.passed ? 'pass' : 'notyet') + '" data-focus tabindex="-1">' + (sm.passed ? I.check : I.warn) + t(sm.passed ? S.results.passed : S.results.notYet) + '</h1>' +
        '<p>' + t(S.results.ruleLong) + (sm.passed ? '' : (!sm.d2 ? ' D2 wasn\u2019t right on the first try this time.' : ' You had ' + sm.score + ' of 8.')) + '</p>' +
        (att.n > 1 ? '<p class="small muted">Your first attempt stays on record: ' + fsm.score + ' of 8, ' + (fsm.passed ? 'passed' : 'not yet') + '.</p>' : '') +
        '<p class="cap-line" aria-hidden="true"></p>' + replayBtn() +
        '<ul class="skill-meters">' + S.skills.map(function (sk) { var o = sm.skills[sk.id]; return '<li><b>' + t(sk.name) + '</b><span class="bar" aria-hidden="true"><i style="width:' + (o.n / o.m * 100) + '%"></i></span>' + 'first try: ' + o.n + ' of ' + o.m + '</li>'; }).join('') + '</ul>' +
        '<h2 style="font-size:24px;margin-top:24px">Each check</h2><div style="overflow-x:auto"><table class="res-table"><caption class="sr-only">Your first answer to each check, why, and where it was taught</caption><thead><tr><th scope="col">Check</th><th scope="col">First try</th><th scope="col">What you chose first</th><th scope="col">Why</th><th scope="col">Where it was taught</th></tr></thead><tbody>' + rows + '</tbody></table></div>' +
        '<div class="actions end"><button class="btn btn-quiet" type="button" id="retake">' + t(S.results.retake) + '</button><button class="btn btn-primary" type="button" data-go="wrap">Continue' + I.arrow + '</button></div>';
    }
    stage.innerHTML = '<section class="panel-screen" style="background:var(--paper-2)"><div class="panel wide">' + html + '</div></section>';
    $$('[data-go]', stage).forEach(function (b) { b.addEventListener('click', function () { go(b.getAttribute('data-go')); }); });
    var rt = $('#retake'); if (rt) rt.addEventListener('click', retake);
    if (sm && sm.complete) {
      var cl = $('.cap-line', stage); Cap = { el: cl, txt: cl };
      playSeq([sm.passed ? 'r_pass_nar' : 'r_notyet_nar'], tok).then(function () { /* the line stays on screen */ });
    }
  }
  function retake() { newAttempt(); go('do-gord'); }

  // ---------------------------------------------------------------- wrap
  function renderWrap() {
    newRun();
    var sm = curAtt() ? summary(curAtt()) : null;
    stage.innerHTML = '<section class="panel-screen" style="background:var(--paper-2)"><div class="panel wide"><h1 data-focus tabindex="-1">' + t(CH.wrap.title) + '</h1>' +
      '<p>Three things to keep from today. Each one opens in a new tab.</p><ul class="takeaways">' + S.takeaways.map(function (k) {
        return '<li><p>' + t(k.text) + '</p><a class="btn btn-outline" href="' + k.href + '" target="_blank" rel="noopener">' + I.doc + t(k.button) + '<span class="sr-only"> (PDF, opens in a new tab)</span></a></li>'; }).join('') + '</ul>' +
      '<div class="actions end"><button class="btn btn-quiet" type="button" id="retake">' + t(S.results.retake) + '</button><button class="btn btn-primary" type="button" id="finish">' + t(S.results.finish) + '</button></div>' +
      '<div class="done-note" id="doneNote" hidden tabindex="-1"><p style="margin:0 0 6px"><b>You\u2019ve finished.</b> Your answers are saved in this browser' + (SC && SC.live ? ' and sent to your learning record' : '') + '. You can close this tab.</p>' +
      '<button class="btn btn-quiet" type="button" id="clearBtn" style="padding-left:0">Clear my answers</button>' + (IS_SCO ? '' : ' <a class="btn btn-quiet" href="index.html">Back to the sample\u2019s hub</a>') + '</div>' +
      '<p class="disclaimer">' + t(S.meta.disclaimer) + '</p></div></section>';
    $('#retake').addEventListener('click', retake);
    $('#finish').addEventListener('click', function () {
      st.finishedAt = new Date().toISOString();
      stmt('completed', { id: 'module', name: S.meta.title }, sm ? { success: sm.passed, score: { raw: sm.score, max: sm.of } } : null);
      persist();
      if (SC) { if (sm && sm.complete) SC.finish({ raw: sm.score, max: sm.of, passed: st.attempts.some(function (a) { return a.passed; }) }); SC.commit(); }
      var f = $('#finish'); f.classList.remove('btn-primary'); f.classList.add('btn-outline'); f.setAttribute('aria-disabled', 'true'); f.innerHTML = I.check + 'Finished';
      var dn = $('#doneNote'); dn.hidden = false; dn.focus();
    });
    $('#clearBtn').addEventListener('click', function () { B.clear(); st = B.blank(); persist(); say('Your answers are cleared.'); location.hash = ''; route(); });
  }

  // ---------------------------------------------------------------- QA hook (read-only view of the state)
  window.__btni = { state: function () { return st; }, go: go, script: S, media: M, speed: SPEED, summary: function () { return curAtt() ? summary(curAtt()) : null; },
    clock: Clock, audioEl: Snd.el, played: PLAYED, playerIdx: function () { return Player ? Player.idx : null; } };

  route();
})();
