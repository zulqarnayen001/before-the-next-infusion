/* Readiness dashboard: filters, KPI tiles, first-try chart, your attempt, regional table, CSV and monthly summary.
   All numbers come from data/nurses.js (illustrative, made by tools/make_data.py). The same sums are redone in
   _qa/check_dashboard_numbers.py; window.__dash exposes what this page computed for the current filters. */
(function () {
  'use strict';
  var B = window.BTNI, S = window.BTNI_SCRIPT, D = window.BTNI_NURSES;
  var ICON = B.ICONS;
  var META = D.meta, DEC = META.decisions;
  var MIN_MM = META.minForMostMissed || 5;

  var MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  var DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  function parts(iso) { var p = iso.split('-'); return { y: +p[0], m: +p[1], d: +p[2] }; }
  function fmt(iso) { var p = parts(iso); return MONTHS[p.m - 1] + ' ' + p.d + ', ' + p.y; }
  function fmtDay(iso) { var p = parts(iso); var wd = new Date(Date.UTC(p.y, p.m - 1, p.d)).getUTCDay(); return DAYS[wd] + ', ' + fmt(iso); }
  function shortDay(iso) { var p = parts(iso); return MONTHS[p.m - 1] + ' ' + p.d; }

  // same rounding as the Python check: Math.round on a non-negative number
  function pct(n, d) { return d ? Math.round(n * 100 / d) : null; }
  function avg1(total, count) { return count ? Math.round(total / count * 10) / 10 : null; }

  var els = {};
  ['banner', 'asof', 'f-region', 'f-program', 'f-next7', 'f-next7-label', 'shown', 'csv-btn', 'csv-status', 'summary-btn', 'summary',
    'summary-text', 'kpis', 'chart-intro', 'bars', 'most', 'you', 'reg-body', 'reg-foot'].forEach(function (id) { els[id] = document.getElementById(id); });

  var Q = D.nurses.filter(function (n) { return n.quellara_patients > 0; });

  function filters() {
    return { region: els['f-region'].value, program: els['f-program'].value, next7: !!els['f-next7'].checked };
  }
  function select(f) {
    var lo = META.next7[0], hi = META.next7[1];
    return Q.filter(function (n) {
      if (f.region && n.region !== f.region) return false;
      if (f.program && n.program !== f.program) return false;
      if (f.next7 && !(n.next_visit >= lo && n.next_visit <= hi)) return false;
      return true;
    });
  }
  function count(arr, fn) { var k = 0; arr.forEach(function (x) { if (fn(x)) k++; }); return k; }
  function sum(arr, key) { var t = 0; arr.forEach(function (x) { t += x[key]; }); return t; }

  function mostMissed(group) {
    var done = group.filter(function (n) { return n.completed; });
    if (done.length < MIN_MM) return null;   // too few results to name one
    var best = null;
    DEC.forEach(function (d) {
      var right = count(done, function (n) { return n.first_try[d.id]; });
      var p = pct(right, done.length);
      if (!best || p < best.pct) best = { id: d.id, name: d.name, long: d.long, pct: p, right: right, of: done.length };
    });
    return best;
  }

  function summaryText(k, mm, f) {
    var s = [];
    if (f.region || f.program || f.next7) {
      s.push('This covers ' + (f.program ? f.program.toLowerCase() + ' ' : '') + 'nurses' +
        (f.region ? ' in the ' + f.region + ' region' : '') +
        (f.next7 ? ' with a Quellara visit between Dec 21 and Dec 28' : '') + '.');
    }
    var r = k.ready, a = k.ahead;
    if (r.N) s.push('In December, ' + r.pct + '% of nurses with a Quellara visit since the update finished it before that visit (' + r.n + ' of ' + r.N + ').');
    else s.push('None of these nurses has had a Quellara visit since the update yet, and ' + a.n + ' of ' + a.N + ' already finished it.');
    var v = k.v4, h = k.holds;
    if (v.N) {
      var tail;
      if (h.N === 0) tail = 'and no screen was positive';
      else if (h.N === 1) tail = 'and the one positive screen ' + (h.n ? 'led to a held infusion' : 'did not lead to a held infusion');
      else tail = 'and ' + h.n + ' of the ' + h.N + ' positive screens led to a held infusion';
      s.push(v.pct + '% of the Quellara patients seen so far have leaflet version 4 on file, ' + tail + '.');
    }
    var e = k.aes;
    if (e.N) s.push(e.pct + '% of possible adverse events were reported within 1 business day (an example timeline).');
    var done = k.completed.n;
    if (mm) s.push('The most-missed decision on the first try was ' + mm.id + ', ' + mm.long + ' (' + mm.pct + '% right), so it goes to the RNE huddle as the case to talk through.');
    else if (done === 0) s.push('Nobody in this group has finished the module yet, so there are no first-try results.');
    else if (done === 1) s.push('Only 1 nurse in this group has finished the module, too few to name a most-missed decision.');
    else s.push('Only ' + done + ' nurses in this group have finished the module, too few to name a most-missed decision.');
    return s.join(' ');
  }

  function compute(f) {
    var g = select(f);
    var happened = g.filter(function (n) { return n.visit_happened; });
    var ahead = g.filter(function (n) { return !n.visit_happened; });
    var done = g.filter(function (n) { return n.completed; });
    var rn = count(happened, function (n) { return n.ready_before_visit === true; });
    var an = count(ahead, function (n) { return !!n.completed; });
    var pn = count(done, function (n) { return n.passed; });
    var kpis = {
      ready: { n: rn, N: happened.length, pct: pct(rn, happened.length) },
      ahead: { n: an, N: ahead.length, pct: pct(an, ahead.length) },
      v4: { n: sum(g, 'patients_v4'), N: sum(g, 'patients_visited'), pct: pct(sum(g, 'patients_v4'), sum(g, 'patients_visited')) },
      holds: { n: sum(g, 'holds'), N: sum(g, 'positive_screens'), pct: pct(sum(g, 'holds'), sum(g, 'positive_screens')) },
      aes: { n: sum(g, 'aes_on_time'), N: sum(g, 'possible_aes'), pct: pct(sum(g, 'aes_on_time'), sum(g, 'possible_aes')) },
      completed: { n: done.length, N: g.length, pct: pct(done.length, g.length) },
      passed: { n: pn, N: done.length, pct: pct(pn, done.length) },
      avgScore: avg1(sum(done, 'score'), done.length),
    };
    var per = DEC.map(function (d) {
      var right = count(done, function (n) { return n.first_try[d.id]; });
      return { id: d.id, name: d.name, right: right, of: done.length, pct: pct(right, done.length) };
    });
    var mm = mostMissed(g);
    var regions = [];
    META.regions.forEach(function (reg) {
      if (f.region && reg !== f.region) return;
      var rg = g.filter(function (n) { return n.region === reg; });
      var rh = rg.filter(function (n) { return n.visit_happened; });
      var rd = rg.filter(function (n) { return n.completed; });
      var rr = count(rh, function (n) { return n.ready_before_visit === true; });
      var rp = count(rd, function (n) { return n.passed; });
      var rm = mostMissed(rg);
      regions.push({ region: reg, nurses: rg.length, completed: rd.length,
        ready: { n: rr, N: rh.length, pct: pct(rr, rh.length) },
        avgScore: avg1(sum(rd, 'score'), rd.length),
        passed: { n: rp, N: rd.length, pct: pct(rp, rd.length) },
        mostMissed: rm ? rm.id : null });
    });
    return {
      filters: { region: f.region, program: f.program, next7: f.next7 },
      shown: g.length, totalNurses: D.nurses.length,
      kpis: kpis, perDecision: per,
      mostMissed: mm ? { id: mm.id, name: mm.name, long: mm.long, pct: mm.pct } : null,
      regions: regions, csvRows: g.length, summaryText: summaryText(kpis, mm, f),
      _group: g,
    };
  }

  function decName(id) { var d = DEC.filter(function (x) { return x.id === id; })[0]; return d ? d.id + ' ' + d.name : id; }

  // ---- rendering
  function tile(label, big, sub, note, extra) {
    return '<div class="kpi"><p class="kpi-label">' + label + '</p><p class="kpi-value">' + big + '</p>' +
      (sub ? '<p class="kpi-sub">' + sub + '</p>' : '') + (extra || '') + '<p class="kpi-note">' + note + '</p></div>';
  }
  var NONE = '<span class="kpi-none">No visits yet</span>';

  function renderKpis(k) {
    var r = k.ready, a = k.ahead, v = k.v4, h = k.holds, e = k.aes;
    var aheadLine = a.N ? '<p class="kpi-extra">' + ICON.clock + '<span>Visit still ahead: ' + a.n + ' of ' + a.N + ' already finished.</span></p>' : '';
    var html = '';
    html += tile('Ready before their next Quellara visit',
      r.N ? r.pct + '%' : NONE, r.N ? r.n + ' of ' + r.N + ' nurses' : 'in this group',
      'N is nurses whose first Quellara visit since the update has already happened (Dec 16 to 18).', aheadLine);
    html += tile('Quellara patients with leaflet v4 on file',
      v.N ? v.pct + '%' : NONE, v.N ? v.n + ' of ' + v.N + ' patients seen since the update' : 'in this group',
      'Version 3 is swapped for version 4 at each patient’s next visit.');
    html += tile('Infusions held after a positive screen',
      h.N ? h.n + '<span class="of"> of ' + h.N + '</span>' : (v.N ? 'None' : NONE), h.N ? 'positive screens' : (v.N ? 'no positive screens in this group' : 'in this group'),
      'Positive means a fever of 38.0 °C or higher, or other signs of infection.');
    html += tile('Possible AEs reported within 1 business day',
      e.N ? e.pct + '%' : (v.N ? 'None' : NONE), e.N ? e.n + ' of ' + e.N + ' possible adverse events' : (v.N ? 'no possible adverse events in this group' : 'in this group'),
      'Example timeline. The program’s SOP sets the real one.');
    els.kpis.innerHTML = html;
  }

  function renderBars(d) {
    var done = d.kpis.completed.n;
    els['chart-intro'].textContent = done
      ? 'Share of nurses who got each decision right on the first try, out of the ' + done + ' who finished the module in this view.'
      : 'No one in this view has finished the module yet.';
    var mmId = d.mostMissed ? d.mostMissed.id : null;
    els.bars.innerHTML = done ? d.perDecision.map(function (p) {
      var most = p.id === mmId;
      return '<li class="bar-row' + (most ? ' is-most' : '') + '">' +
        '<span class="bar-label">' + B.esc(decName(p.id)) + '</span>' +
        '<span class="bar-track" aria-hidden="true"><span class="bar-fill" style="width:' + p.pct + '%"></span></span>' +
        '<span class="bar-value"><strong>' + p.pct + '%</strong> <span class="bar-n">(' + p.right + ' of ' + p.of + ')</span>' +
        (most ? ' <span class="most-tag">' + ICON.warn + 'Most missed</span>' : '') + '</span></li>';
    }).join('') : '';
    els.most.innerHTML = d.mostMissed
      ? ICON.warn + '<span><strong>Most missed: ' + d.mostMissed.id + ', ' + B.esc(d.mostMissed.long) + '</strong> (' + d.mostMissed.pct +
        '% right on the first try). It’s the case for this week’s RNE huddle.</span>'
      : done ? ICON.info + '<span>Only ' + done + ' nurse' + (done === 1 ? ' has' : 's have') + ' finished in this view, too few to name a most-missed decision (it takes ' + MIN_MM + ').</span>' : '';
    els.most.classList.toggle('is-info', !d.mostMissed);
    els.most.hidden = !d.mostMissed && !done;
  }

  function renderRegions(d) {
    function readyCell(r) { return r.N ? r.pct + '% <span class="cell-n">(' + r.n + ' of ' + r.N + ')</span>' : '<span class="cell-none">No visits yet</span>'; }
    function passCell(r) { return r.N ? r.pct + '% <span class="cell-n">(' + r.n + ' of ' + r.N + ')</span>' : '<span class="cell-none">None yet</span>'; }
    function compCell(c, n) { return n ? c + ' <span class="cell-n">(' + pct(c, n) + '%)</span>' : '0'; }
    function avgCell(a) { return a == null ? '<span class="cell-none">None yet</span>' : a.toFixed(1) + ' of 8'; }
    function mmCell(id, done) { return id ? B.esc(decName(id)) : '<span class="cell-none">' + (done ? 'Too few to say' : 'None yet') + '</span>'; }
    els['reg-body'].innerHTML = d.regions.map(function (r) {
      return '<tr><th scope="row">' + r.region + '</th><td class="num">' + r.nurses + '</td><td class="num">' + compCell(r.completed, r.nurses) + '</td>' +
        '<td class="num">' + readyCell(r.ready) + '</td><td class="num">' + avgCell(r.avgScore) + '</td><td class="num">' + passCell(r.passed) + '</td>' +
        '<td>' + mmCell(r.mostMissed, r.completed) + '</td></tr>';
    }).join('');
    var k = d.kpis;
    els['reg-foot'].innerHTML = d.regions.length > 1
      ? '<tr><th scope="row">All shown</th><td class="num">' + d.shown + '</td><td class="num">' + compCell(k.completed.n, d.shown) + '</td>' +
        '<td class="num">' + readyCell(k.ready) + '</td><td class="num">' + avgCell(k.avgScore) + '</td><td class="num">' + passCell(k.passed) + '</td>' +
        '<td>' + mmCell(d.mostMissed && d.mostMissed.id, k.completed.n) + '</td></tr>'
      : '';
  }

  function renderYou(d) {
    var rec = B.load();
    var atts = (rec && rec.attempts) || [];
    var first = atts[0] || null;
    var sm = null;
    try { sm = first && first.answers ? B.attemptSummary(first, S) : null; } catch (err) { sm = null; }
    if (!sm || !(first.finished || sm.complete)) {
      els.you.innerHTML = '<div class="you-empty"><p>Do the visits to see your own row here.</p>' +
        '<p><a href="lesson.html#do-gord">Go to the visits in the module</a> <span class="muted">(Gord at home, then Hélène at the clinic, about 10 minutes)</span></p></div>';
      return;
    }
    var k = d.kpis, done = k.completed.n;
    var status = sm.passed
      ? '<span class="pill you-pass">' + ICON.check + '<span>Passed</span></span>'
      : '<span class="pill you-notyet">' + ICON.warn + '<span>Not yet</span></span>';
    var cmp;
    if (!done) cmp = 'No one in this view has finished yet, so there’s nothing to compare with.';
    else {
      var rel = sm.score > k.avgScore ? 'above' : sm.score < k.avgScore ? 'below' : 'the same as';
      cmp = 'Nurses in this view averaged ' + k.avgScore.toFixed(1) + ' of 8, and ' + k.passed.pct + '% passed on the first try. Your score is ' + rel + ' that average.';
    }
    var later = '';
    if (atts.length > 1) {
      var last = atts[atts.length - 1], num = last.n || atts.length, ls = null;
      try { ls = last.answers ? B.attemptSummary(last, S) : null; } catch (err) { ls = null; }
      later = '<p class="you-later">' + ICON.info + '<span>Attempt 1 is the one on record. ' +
        (ls && ls.complete ? 'Your latest, attempt ' + num + ', scored ' + ls.score + ' of ' + ls.of + (ls.passed ? ' and passed.' : '.')
          : 'You’re partway through attempt ' + num + '.') + '</span></p>';
    }
    var rows = DEC.map(function (dd, i) {
      var a = first.answers && first.answers[dd.id];
      var you = !a || !a.done ? '<span class="you-mark none">Not answered</span>'
        : a.firstRight ? '<span class="you-mark ok">' + ICON.check + 'Right first try</span>'
          : '<span class="you-mark miss">' + ICON.warn + 'Missed first try</span>';
      var g = d.perDecision[i];
      return '<tr><th scope="row">' + B.esc(dd.id + ' ' + dd.name) + '</th><td>' + you + '</td><td class="num">' +
        (g.of ? g.pct + '% right first try' : '<span class="cell-none">None yet</span>') + '</td></tr>';
    }).join('');
    var skills = S.skills.map(function (s) { var v = sm.skills[s.id]; return '<li><span class="sk-name">' + B.esc(s.name) + '</span> ' + v.n + ' of ' + v.m + '</li>'; }).join('');
    els.you.innerHTML = '<div class="you-card">' +
      '<div class="you-head"><p class="you-score"><span class="big">' + sm.score + '</span> of ' + sm.of + ' on the first try</p>' + status + '</div>' +
      '<p class="you-rule">Pass is 7 of 8 on the first try, with D2 right.</p>' +
      '<p class="you-compare">' + cmp + '</p>' + later +
      '<div class="table-wrap"><table class="data you-table"><caption>Your first try on each decision, next to the nurses in this view</caption>' +
      '<thead><tr><th scope="col">Decision</th><th scope="col">You</th><th scope="col" class="num">Nurses in this view</th></tr></thead><tbody>' + rows + '</tbody></table></div>' +
      '<p class="you-skills-h">By skill, first try:</p><ul class="you-skills">' + skills + '</ul>' +
      '<p class="you-note">Read from this browser’s own record. Nothing is sent anywhere.</p></div>';
  }

  function scopeWords(f) {
    var w = [];
    if (f.region) w.push(f.region);
    if (f.program) w.push(f.program.toLowerCase());
    if (f.next7) w.push('visit in the next 7 days');
    return w;
  }

  var current = null;
  function render() {
    var f = filters();
    var d = compute(f);
    current = d;
    var w = scopeWords(f);
    els.shown.textContent = 'Showing ' + d.shown + ' nurse' + (d.shown === 1 ? '' : 's') + ' with a Quellara patient' + (w.length ? ': ' + w.join(', ') + '.' : ' (all of them).');
    renderKpis(d.kpis);
    renderBars(d);
    renderYou(d);
    renderRegions(d);
    els['summary-text'].textContent = d.summaryText;
    els['csv-status'].textContent = '';
    var pub = {};
    Object.keys(d).forEach(function (key) { if (key.charAt(0) !== '_') pub[key] = d[key]; });
    window.__dash = pub;
  }

  // ---- CSV, built in the browser
  function csvCell(v) { var s = v == null ? '' : String(v); return /[",\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; }
  function csvFor(d) {
    var head = ['Nurse ID', 'Region', 'Assigned', 'Due', 'Completed', 'First-try score', 'Passed', 'Next Quellara visit', 'Ready before visit'];
    var lines = [head.map(csvCell).join(',')];
    d._group.forEach(function (n) {
      var ready = n.ready_before_visit === true ? 'Y' : n.visit_happened ? 'N' : 'Pending';
      lines.push([n.id, n.region, n.assigned, n.due, n.completed || '', n.score == null ? '' : n.score,
        n.passed == null ? '' : (n.passed ? 'Y' : 'N'), n.next_visit, ready].map(csvCell).join(','));
    });
    return lines.join('\r\n') + '\r\n';
  }
  function fileName(f) {
    var w = ['illustrative-quellara-audit', META.asOf];
    if (f.region) w.push(f.region.toLowerCase());
    if (f.program) w.push(f.program.toLowerCase().replace(/\s+/g, '-'));
    if (f.next7) w.push('next-7-days');
    return w.join('_') + '.csv';
  }
  function download() {
    if (!current) return;
    var name = fileName(current.filters);
    var blob = new Blob([csvFor(current)], { type: 'text/csv;charset=utf-8' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url; a.download = name; a.style.display = 'none';
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
    els['csv-status'].textContent = 'Downloaded ' + name + ', ' + current.csvRows + ' row' + (current.csvRows === 1 ? '' : 's') + '.';
  }

  // ---- set up
  els.banner.innerHTML = ICON.warn + '<span>' + B.t(S.meta.illustrative) + '</span>';
  els.asof.innerHTML = '<span>Report date: ' + fmtDay(META.asOf) + '</span><span>Module released and assigned: ' + fmtDay(META.released) + '</span>' +
    '<span>' + D.nurses.length + ' nurses in the file, ' + Q.length + ' with a Quellara patient</span>';
  els['f-next7-label'].textContent = 'Show only nurses with a visit in the next 7 days (' + shortDay(META.next7[0]) + ' to ' + parts(META.next7[1]).d + ')';
  META.regions.forEach(function (r) { var o = document.createElement('option'); o.value = r; o.textContent = r; els['f-region'].appendChild(o); });
  META.programs.forEach(function (p) { var o = document.createElement('option'); o.value = p; o.textContent = p; els['f-program'].appendChild(o); });
  Array.prototype.forEach.call(document.querySelectorAll('[data-icon]'), function (n) { n.innerHTML = ICON[n.getAttribute('data-icon')] || ''; });

  ['f-region', 'f-program', 'f-next7'].forEach(function (id) { els[id].addEventListener('change', render); });
  els['csv-btn'].addEventListener('click', download);
  els['summary-btn'].addEventListener('click', function () {
    var open = els.summary.hidden;
    els.summary.hidden = !open;
    els['summary-btn'].setAttribute('aria-expanded', open ? 'true' : 'false');
    els['summary-btn'].textContent = open ? 'Hide the monthly summary' : 'Monthly summary';
  });
  window.addEventListener('storage', function (e) { if (e.key === B.KEY && current) renderYou(current); });

  render();
})();
