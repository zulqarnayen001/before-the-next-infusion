/* Monograph watch log: the sheet, its filters and the detail / triage card. Illustrative data only. */
(function () {
  'use strict';
  var B = window.BTNI, S = window.BTNI_SCRIPT;
  var ICON = B.ICONS;

  var MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  function fmt(iso) { var p = iso.split('-'); return MONTHS[+p[1] - 1] + ' ' + (+p[2]) + ', ' + p[0]; }

  var STATUS = {
    triage: { label: 'Revised: triage', icon: 'flag', cls: 'st-triage' },
    update: { label: 'In update', icon: 'progress', cls: 'st-update' },
    released: { label: 'Released to field', icon: 'arrow', cls: 'st-released' },
    current: { label: 'Current', icon: 'check', cls: 'st-current' },
  };

  // 12 fictional products. Dates are ISO; "found" is the date the Monday check saw on Health Canada.
  var PRODUCTS = [
    { id: 'ostravel', brand: 'Ostravel', generic: 'fenzoximab', program: 'Neurology', route: 'IV', onFile: '2024-06-12', found: '2026-12-18',
      status: 'triage', leaflet: ['2', '2024-07-02'], rne: 'Étienne', next: '2026-12-22' },
    { id: 'quellara', brand: 'Quellara', generic: 'renvitamab', program: 'Immunology', route: 'IV', onFile: '2025-03-03', found: '2026-12-15',
      status: 'update', leaflet: ['4', '2026-12-15'], rne: 'Claire', next: '2027-01-12' },
    { id: 'merivane', brand: 'Merivane', generic: 'sepritumab', program: 'Oncology support', route: 'IV', onFile: '2026-11-09', found: '2026-11-09',
      status: 'released', leaflet: ['6', '2026-11-23'], rne: 'Nadia', next: '2027-01-25' },
    { id: 'tirvolen', brand: 'Tirvolen', generic: 'brovacept', program: 'Rheumatology', route: 'SC', onFile: '2026-10-20', found: '2026-10-20',
      status: 'released', leaflet: ['3', '2026-11-03'], rne: 'Owen', next: '2027-01-11' },
    { id: 'brennoxa', brand: 'Brennoxa', generic: 'dalsotimab', program: 'Dermatology', route: 'SC', onFile: '2025-08-14', found: '2025-08-14',
      status: 'current', leaflet: ['5', '2025-09-02'], rne: 'Grace', next: '2027-08-16' },
    { id: 'caldrevi', brand: 'Caldrevi', generic: 'isparnimab', program: 'Gastroenterology', route: 'IV', onFile: '2026-01-22', found: '2026-01-22',
      status: 'current', leaflet: ['3', '2026-02-09'], rne: 'Claire', next: '2027-01-22' },
    { id: 'daxomira', brand: 'Daxomira', generic: 'kelfuvimab', program: 'Hematology', route: 'SC', onFile: '2026-05-05', found: '2026-05-05',
      status: 'current', leaflet: ['2', '2026-05-25'], rne: 'Samir', next: '2027-05-05' },
    { id: 'feltravo', brand: 'Feltravo', generic: 'glanacept', program: 'Immunology', route: 'SC', onFile: '2025-09-30', found: '2025-09-30',
      status: 'current', leaflet: ['4', '2025-10-20'], rne: 'Nadia', next: '2027-03-30' },
    { id: 'lumbresse', brand: 'Lumbresse', generic: 'tavoximab', program: 'Neurology', route: 'IV', onFile: '2026-04-17', found: '2026-04-17',
      status: 'current', leaflet: ['2', '2026-05-04'], rne: 'Étienne', next: '2027-04-16' },
    { id: 'pellodyn', brand: 'Pellodyn', generic: 'amrevase', program: 'Rare disease', route: 'IV', onFile: '2025-07-08', found: '2025-07-08',
      status: 'current', leaflet: ['3', '2025-07-28'], rne: 'Grace', next: '2027-07-08' },
    { id: 'skarvia', brand: 'Skarvia', generic: 'lotemizumab', program: 'Dermatology', route: 'SC', onFile: '2026-02-26', found: '2026-02-26',
      status: 'current', leaflet: ['2', '2026-03-16'], rne: 'Owen', next: '2027-02-26' },
    { id: 'varnolis', brand: 'Varnolis', generic: 'paltrizumab', program: 'Respiratory', route: 'SC', onFile: '2025-12-01', found: '2025-12-01',
      status: 'current', leaflet: ['3', '2025-12-15'], rne: 'Samir', next: '2027-02-01' },
  ];

  var RATING = {
    every: { label: 'Every patient', icon: 'warn', cls: 'rt-every' },
    first2: { label: 'Infusions 1–2', icon: 'clock', cls: 'rt-first2' },
    edu: { label: 'Patient education', icon: 'doc', cls: 'rt-edu' },
    none: { label: 'None', icon: 'dot', cls: 'rt-none' },
  };

  var ACT_STATUS = {
    done: { label: 'Done', icon: 'check', cls: 'as-done' },
    booked: { label: 'Booked', icon: 'clock', cls: 'as-booked' },
    open: { label: 'Open', icon: 'warn', cls: 'as-open' },
    planned: { label: 'Planned', icon: 'dot', cls: 'as-planned' },
  };

  // Quellara: what was done, by whom and when (Tue Dec 15 is release day; Thursday visits are Dec 17)
  var ACTIONS = [
    { s: 'done', what: 'Revision confirmed on the Drug Product Database and the row flagged', who: 'Specialist, L&D', when: 'Tue, Dec 15, 2026, 9:40 am' },
    { s: 'done', what: 'Six edits rated for bedside change, and the ratings checked by the RNE', who: 'Specialist, L&D, with Claire (RNE)', when: 'Tue, Dec 15, 11:30 am' },
    { s: 'done', what: 'Update module approved for release', who: 'Senior Manager of Education', when: 'Tue, Dec 15, 2:00 pm' },
    { s: 'done', what: 'Module assigned to every nurse with a Quellara patient, due before their next Quellara visit', who: 'Specialist, L&D', when: 'Tue, Dec 15, 4:45 pm' },
    { s: 'done', what: 'Leaflet version 4 posted to the Field Nurse Drive, and version 3 moved to the archive', who: 'Specialist, L&D', when: 'Tue, Dec 15, 4:45 pm' },
    { s: 'open', what: 'Preparation label template flagged: it still prints “Use within 24 h”', who: 'Specialist, L&D, with the pharmacy team', when: 'Flagged Dec 15, fix due Wed, Dec 23' },
    { s: 'booked', what: 'RNE huddle, 30 minutes online, using the most-missed decision from the dashboard', who: 'Claire and the regional RNEs', when: 'Tue, Dec 22, 2026 (booked Dec 16)' },
    { s: 'planned', what: 'The core Quellara course updated in the next review cycle; this module expires then', who: 'Senior Manager of Education', when: 'March 2027' },
  ];

  var els = {
    body: document.getElementById('sheet-body'), count: document.getElementById('sheet-count'),
    status: document.getElementById('f-status'), route: document.getElementById('f-route'), text: document.getElementById('f-text'),
    detail: document.getElementById('detail'), banner: document.getElementById('banner'),
  };
  var selected = null;

  function pill(def, extraCls) {
    return '<span class="pill ' + def.cls + (extraCls ? ' ' + extraCls : '') + '">' + ICON[def.icon] + '<span>' + B.esc(def.label) + '</span></span>';
  }

  function rowHTML(p, i) {
    var st = STATUS[p.status];
    var newer = p.found !== p.onFile;
    return '<tr data-id="' + p.id + '" class="' + (newer ? 'is-flagged' : '') + '">' +
      '<th scope="row" class="c-num">' + (i + 1) + '</th>' +
      '<td class="c-prod"><button type="button" class="prod-btn" aria-expanded="false" aria-controls="detail" data-id="' + p.id + '">' +
        '<span class="brand">' + B.esc(p.brand) + '</span> <span class="generic">(' + B.esc(p.generic) + ')</span></button></td>' +
      '<td class="c-prog">' + B.esc(p.program) + '</td>' +
      '<td class="c-route">' + p.route + '</td>' +
      '<td class="c-date">' + fmt(p.onFile) + '</td>' +
      '<td class="c-found">' + fmt(p.found) + (newer ? '<span class="newer">' + ICON.flag + 'Newer than file</span>' : '') + '</td>' +
      '<td class="c-status">' + pill(st) + '</td>' +
      '<td class="c-leaf">Version ' + p.leaflet[0] + '<span class="sub">' + fmt(p.leaflet[1]) + '</span></td>' +
      '<td class="c-rne">' + B.esc(p.rne) + '</td>' +
      '<td class="c-next">' + fmt(p.next) + '</td>' +
      '</tr>';
  }

  function render() {
    var fs = els.status.value, fr = els.route.value, ft = els.text.value.trim().toLowerCase();
    var shown = 0, html = '';
    PRODUCTS.forEach(function (p, i) {
      var hay = (p.brand + ' ' + p.generic + ' ' + p.rne + ' ' + p.program).toLowerCase();
      if (fs && p.status !== fs) return;
      if (fr && p.route !== fr) return;
      if (ft && hay.indexOf(ft) < 0) return;
      shown++;
      html += rowHTML(p, i);
    });
    if (!shown) {
      html = '<tr class="empty"><td colspan="10"><span>No products match these filters.</span> ' +
        '<button type="button" class="btn btn-quiet" id="clear-filters">Clear the filters</button></td></tr>';
    }
    els.body.innerHTML = html;
    els.count.textContent = 'Showing ' + shown + ' of ' + PRODUCTS.length + ' products';
    markSelected();
    var cl = document.getElementById('clear-filters');
    if (cl) cl.addEventListener('click', function () { els.status.value = ''; els.route.value = ''; els.text.value = ''; render(); els.status.focus(); });
  }

  function markSelected() {
    Array.prototype.forEach.call(els.body.querySelectorAll('tr[data-id]'), function (tr) {
      var on = tr.getAttribute('data-id') === selected;
      tr.classList.toggle('is-selected', on);
      var b = tr.querySelector('.prod-btn');
      if (b) b.setAttribute('aria-expanded', on ? 'true' : 'false');
    });
  }

  // keep a deep link to the open product (watch.html#quellara); quiet if the browser refuses (some file:// set-ups)
  function setHash(h) {
    try { history.replaceState(null, '', h || (location.pathname + location.search)); } catch (err) { /* ignore */ }
  }

  // ---- detail panels
  function head(p, title) {
    return '<div class="detail-head">' +
      '<h2 id="detail-title" tabindex="-1">' + title + '</h2>' +
      '<button type="button" class="btn btn-quiet detail-close" data-close>' + ICON.close + 'Close</button></div>' +
      '<dl class="facts">' +
        '<div><dt>Status</dt><dd>' + pill(STATUS[p.status]) + '</dd></div>' +
        '<div><dt>Monograph date on file</dt><dd>' + fmt(p.onFile) + '</dd></div>' +
        '<div><dt>Date on Health Canada</dt><dd>' + fmt(p.found) + '</dd></div>' +
        '<div><dt>Leaflet on the Field Nurse Drive</dt><dd>Version ' + p.leaflet[0] + ', ' + fmt(p.leaflet[1]) + '</dd></div>' +
        '<div><dt>RNE owner</dt><dd>' + B.esc(p.rne) + '</dd></div>' +
        '<div><dt>Next review</dt><dd>' + fmt(p.next) + '</dd></div>' +
      '</dl>';
  }

  function quellaraHTML(p) {
    var edits = S.edits;
    var changing = edits.filter(function (e) { return e.rating !== 'none'; }).length;
    var h = head(p, 'Quellara (renvitamab): triage card');
    h += '<p class="detail-lead">Revised Dec 15, 2026. Each edit is rated by what it changes at the bedside. ' +
      (changing === 4 ? 'Four' : changing) + ' of the ' + (edits.length === 6 ? 'six' : edits.length) + ' change what nurses do; the rest don’t.</p>';
    h += '<p class="detail-note">The manufacturer sent the approved text ahead of the posting, so the module and the new leaflet were ready to go out the day the revision appeared. The row stays “In update” until Jan 12, 2027, when every nurse’s next Quellara visit has passed.</p>';

    h += '<h3 id="edits-title">The six edits, rated</h3><ol class="edits" aria-labelledby="edits-title">';
    edits.forEach(function (e) {
      var r = RATING[e.rating] || RATING.none;
      h += '<li class="edit"><div class="edit-main"><p class="edit-sec"><span class="edit-n">Edit ' + e.n + '</span> ' + B.t(e.section) + '</p>' +
        '<p class="edit-what">' + B.t(e.short) + '</p></div>' +
        '<p class="edit-rate"><span class="rate-label">Bedside change:</span> ' + pill(r, 'rate') + '</p></li>';
    });
    h += '</ol>';

    h += '<h3 id="act-title">Actions, owners and dates</h3><ol class="actions" aria-labelledby="act-title">';
    ACTIONS.forEach(function (a) {
      h += '<li class="action">' + pill(ACT_STATUS[a.s], 'act-pill') +
        '<div class="action-body"><p class="action-what">' + B.t(a.what) + '</p>' +
        '<p class="action-meta"><span><span class="k">Owner:</span> ' + B.esc(a.who) + '</span>' +
        '<span><span class="k">Date:</span> ' + B.esc(a.when) + '</span></p></div></li>';
    });
    h += '</ol>';
    h += '<p class="detail-link">Who was ready before their Thursday visits, and the decision most people missed, is on the <a href="dashboard.html">readiness dashboard</a>.</p>';
    return h;
  }

  function otherHTML(p) {
    var h = head(p, B.esc(p.brand) + ' (' + B.esc(p.generic) + ')');
    var txt;
    if (p.status === 'triage') {
      txt = '<p>Monday’s check found a monograph dated ' + fmt(p.found) + ' on Health Canada. The sheet still has ' + fmt(p.onFile) + '.</p>' +
        '<p>Next step: read the revision and rate each edit for bedside change by ' + fmt(p.next) + ' (one business day, an illustrative target). Then ' + B.esc(p.rne) + ' checks the ratings.</p>';
    } else if (p.status === 'released') {
      txt = '<p>Revised ' + fmt(p.onFile) + '. The update went out to nurses with leaflet version ' + p.leaflet[0] + ' on ' + fmt(p.leaflet[1]) + '.</p>' +
        '<p>“Released to field” means it’s out and completion is still being checked. The row goes back to Current at the review on ' + fmt(p.next) + '.</p>';
    } else {
      txt = '<p>The date on file matched Health Canada at Monday’s check. Nothing to do until the next annual review on ' + fmt(p.next) + ', with ' + B.esc(p.rne) + '.</p>';
    }
    return h + '<div class="detail-text">' + txt + '</div>';
  }

  function open(id, fromBtn) {
    var p = PRODUCTS.filter(function (x) { return x.id === id; })[0];
    if (!p) return;
    selected = id;
    els.detail.innerHTML = id === 'quellara' ? quellaraHTML(p) : otherHTML(p);
    els.detail.classList.toggle('is-triage', id === 'quellara');
    els.detail.hidden = false;
    markSelected();
    var t = document.getElementById('detail-title');
    if (t && fromBtn) {
      t.focus({ preventScroll: true });
      els.detail.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
    }
    if (fromBtn) setHash('#' + id);
  }

  function close() {
    var id = selected;
    selected = null;
    els.detail.hidden = true;
    els.detail.innerHTML = '';
    markSelected();
    setHash('');
    var b = els.body.querySelector('.prod-btn[data-id="' + id + '"]');
    if (b) b.focus(); else els.status.focus();
  }

  // ---- wire up
  els.banner.innerHTML = ICON.warn + '<span>' + B.t(S.meta.illustrative) + '</span>';
  Array.prototype.forEach.call(document.querySelectorAll('[data-icon]'), function (n) { n.innerHTML = ICON[n.getAttribute('data-icon')] || ''; });
  [els.status, els.route].forEach(function (s) { s.addEventListener('change', render); });
  els.text.addEventListener('input', render);
  els.body.addEventListener('click', function (e) {
    var b = e.target.closest('.prod-btn');
    if (!b) return;
    var id = b.getAttribute('data-id');
    if (id === selected) close(); else open(id, true);
  });
  els.detail.addEventListener('click', function (e) { if (e.target.closest('[data-close]')) close(); });
  els.detail.addEventListener('keydown', function (e) { if (e.key === 'Escape') close(); });

  render();
  var start = (location.hash || '').slice(1);
  if (start && PRODUCTS.some(function (p) { return p.id === start; })) open(start, false);
})();
