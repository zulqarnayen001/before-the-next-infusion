/* Shared helpers for every page: the reviewer nav and footer, typography, icons, the local record (btni.v1). */
(function () {
  'use strict';
  var KEY = 'btni.v1';

  var NAV = [
    ['index.html', 'Hub'], ['lesson.html', 'The module'], ['watch.html', 'Watch log'], ['dashboard.html', 'Dashboard'],
    ['process.html', 'Process'], ['plan.html', 'Plan'], ['storyboard.html', 'Storyboard'], ['build.html', 'Build map'], ['about.html', 'Notes'],
  ];

  // straight quotes to typographic ones, for display only (the data keeps what SCRIPT.md has)
  function typo(s) {
    if (s == null) return '';
    return String(s)
      .replace(/(^|[\s(\[{"\u2014-])'/g, '$1\u2018')
      .replace(/'/g, '\u2019')
      .replace(/(^|[\s(\[{\u2014-])"/g, '$1\u201C')
      .replace(/"/g, '\u201D');
  }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; });
  }
  function t(s) { return esc(typo(s)); }

  var ICONS = {
    check: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M4 12.5l5 5L20 6.5" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    warn: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M12 3L2 21h20L12 3z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M12 10v5" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/><circle cx="12" cy="18" r="1.3" fill="currentColor"/></svg>',
    info: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><circle cx="12" cy="12" r="9.5" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12 11v6" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/><circle cx="12" cy="7.6" r="1.3" fill="currentColor"/></svg>',
    clock: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><circle cx="12" cy="12" r="9.5" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12 7v5l3.5 2" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
    arrow: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M5 12h13M13 6l6 6-6 6" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    doc: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M6 2.5h8l4.5 4.5V21.5H6z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M14 2.5V7h4.5M9 12h6M9 15.5h6" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>',
    flag: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M5 21V4m0 0h11l-2 4 2 4H5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    dot: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><circle cx="12" cy="12" r="5" fill="currentColor"/></svg>',
    progress: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12 3a9 9 0 0 1 0 18z" fill="currentColor"/></svg>',
    download: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M12 4v11m0 0l-4.5-4.5M12 15l4.5-4.5M5 19.5h14" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    close: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M6 6l12 12M18 6L6 18" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>',
  };

  // ---- the local record: everything the learner does, plus an xAPI-style statement log
  function blank() { return { v: 1, created: new Date().toISOString(), attempts: [], cur: -1, tryState: {}, acts: {}, guess: null, introduced: [], chapter: 'start', settings: { captions: true, muted: false, voice: true }, statements: [] }; }
  function load() {
    try { var s = JSON.parse(localStorage.getItem(KEY) || 'null'); if (s && s.v === 1) return s; } catch (e) { /* storage blocked */ }
    return blank();
  }
  function save(s) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) { /* storage blocked: the module still works */ } }
  function clear() { try { localStorage.removeItem(KEY); } catch (e) { /* ignore */ } }

  // pass rule: 7 of 8 on the first try, and D2 right
  function attemptSummary(att, script) {
    if (!att) return null;
    var checks = script.checks.filter(function (c) { return !c.partOf; });
    var res = {}, n = 0, answered = 0;
    checks.forEach(function (c) { var a = att.answers[c.id]; if (a && a.done) { answered++; if (a.firstRight) n++; } res[c.id] = a || null; });
    var skills = {};
    script.skills.forEach(function (sk) {
      var m = 0, k = 0;
      checks.forEach(function (c) { if (c.skills.indexOf(sk.id) > -1) { m++; var a = att.answers[c.id]; if (a && a.done && a.firstRight) k++; } });
      skills[sk.id] = { n: k, m: m };
    });
    var d2 = att.answers.D2 && att.answers.D2.firstRight;
    return { score: n, of: checks.length, answered: answered, complete: answered === checks.length, d2: !!d2,
             passed: answered === checks.length && n >= script.meta.passRule.n && !!d2, skills: skills };
  }

  function navHTML(page) {
    var items = NAV.map(function (n) {
      return '<li><a href="' + n[0] + '"' + (n[0] === page ? ' aria-current="page"' : '') + '>' + n[1] + '</a></li>';
    }).join('');
    return '<div class="bar"><a class="brand" href="index.html">Before the next infusion</a>' +
      '<button class="btn btn-quiet menu-toggle on-dark" type="button" aria-expanded="false" aria-controls="teamnav-list">Pages</button>' +
      '<nav aria-label="The education team\u2019s pages"><ul id="teamnav-list">' + items + '</ul></nav></div>';
  }
  function mountChrome() {
    var head = document.querySelector('header.site-head[data-page]');
    if (head) {
      head.innerHTML = navHTML(head.getAttribute('data-page'));
      var tg = head.querySelector('.menu-toggle');
      tg.addEventListener('click', function () { var o = head.classList.toggle('open'); tg.setAttribute('aria-expanded', o ? 'true' : 'false'); });
    }
    var foot = document.querySelector('footer.foot[data-auto]');
    if (foot && window.BTNI_SCRIPT) foot.innerHTML = '<p>' + t(window.BTNI_SCRIPT.meta.disclaimer) + '</p>';
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mountChrome); else mountChrome();

  window.BTNI = { KEY: KEY, typo: typo, esc: esc, t: t, ICONS: ICONS, load: load, save: save, clear: clear, blank: blank, attemptSummary: attemptSummary };
})();
