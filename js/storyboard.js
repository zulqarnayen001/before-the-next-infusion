/* Storyboard: rendered from data/script.js (generated from SCRIPT.md), so the board and the module can't drift. */
(function () {
  'use strict';
  var S = window.BTNI_SCRIPT, M = window.BTNI_MEDIA || { img: [] }, B = window.BTNI, t = B.t, esc = B.esc;
  var L = S.lines, CHECK = {}; S.checks.forEach(function (c) { CHECK[c.id] = c; });
  var IMG = {}; S.images.forEach(function (i) { IMG[i.id] = i; });
  var SK = {}; S.skills.forEach(function (s) { SK[s.id] = s.name; });
  var CAST = {}; S.cast.concat(S.extraPeople || []).forEach(function (p) { CAST[p.id] = p; });
  var ACT = {}; (S.acts || []).forEach(function (a) { ACT[a.id] = a; });

  function thumb(id) {
    if (!id) return '<span class="thumb none">No picture</span>';
    var i = IMG[id] || { alt: id };
    if (M.img.indexOf(id) > -1) return '<img class="thumb" src="assets/img/' + id + '-960.webp" alt="' + esc(i.alt) + '" loading="lazy" width="160" height="90"><span class="tid">' + esc(id) + '</span>';
    return '<span class="thumb none">' + esc(id) + '</span>';
  }
  function voice(items) {
    if (!items || !items.length) return '<span class="muted">None</span>';
    var out = [];
    items.forEach(function (it) {
      if (typeof it === 'number') { out.push('<p class="pause">[pause ' + (it / 1000) + ' s]</p>'); return; }
      it.split('|').forEach(function (id, k) {
        var l = L[id]; if (!l) return;
        out.push('<p>' + (k ? '<span class="muted">or </span>' : '') + '<b>' + esc(S.speakers[l.sp] || l.sp) + ':</b> ' + t(l.text) + ' <span class="lid">' + id + '</span></p>');
      });
    });
    return out.join('');
  }
  function gagne(list) { return (list || []).map(function (n) { return n + '. ' + esc(S.gagne[n]); }).join('<br>'); }
  function onScreen(s) {
    var o = [];
    if (s.heading) o.push('<p><b>' + t(s.heading) + '</b></p>');
    if (s.bullets) o.push('<ul>' + s.bullets.map(function (b) { return '<li>' + t(b) + '</li>'; }).join('') + '</ul>');
    if (s.body) o.push('<p>' + t(s.body) + '</p>');
    if (s.button) o.push('<p>Button: “' + t(s.button.replace(/\.$/, '')) + '”</p>');
    if (s.overlay === 'notification') o.push('<p>Phone notification: “' + t(S.ui.notification.text) + '”</p>');
    if (s.overlay === 'visitList') o.push('<p>Tablet: ' + t(S.ui.visitList.title) + '<br>' + S.ui.visitList.rows.map(t).join('<br>') + '</p>');
    if (s.overlay === 'leafletV3') o.push('<p>Leaflet on the fridge: “' + t(S.ui.leafletV3.title) + ', ' + t(S.ui.leafletV3.version) + '”</p>');
    if (s.intro) o.push('<p>Intro card' + (s.intro.length > 1 ? 's' : '') + ': ' + s.intro.map(function (p) { return t(CAST[p].name) + ', ' + t(CAST[p].intro); }).join('; ') + '</p>');
    if (s.card === 'call') o.push('<p>' + t(S.ui.call.title) + ': ' + t(S.ui.call.text) + '</p>');
    if (s.card === 'label') o.push('<p>Preparation label: ' + S.ui.label.lines.map(t).join(' · ') + ' (zoom available; wall clock 4:05)</p>');
    if (s.act) o.push(actCell(ACT[s.act]));
    if (s.chip) o.push('<p>Change ' + s.chip + ' fills in: “' + t(S.changes[s.chip - 1]) + '”</p>');
    if (s.tag) o.push('<p>Time tag: “' + t(s.tag) + '”</p>');
    if (s.find) o.push('<p><b>' + t(S.find.title) + '</b> (not scored)</p><ul>' + S.find.items.map(function (i) { return '<li>' + t(i.text) + ' → card “' + t(S.find.found) + '”: ' + t(i.found) + voice(i.lines) + '</li>'; }).join('') + '</ul>');
    if (s.transition) o.push('<p>' + t(s.body || '') + '</p>');
    return o.join('') || '<span class="muted">Picture and captions only</span>';
  }
  function actCell(a) {
    var o = '<p><b>Your turn: ' + t(a.title) + '</b> (not scored, can be skipped)</p>';
    if (a.note) o += '<p>Visit note: “' + t(a.note) + '”</p>';
    if (a.before) o += voice([a.before]);
    if (a.items) o += '<ul>' + a.items.map(function (i) { return '<li>' + t(i.text) + voice(i.lines) + '</li>'; }).join('') + '</ul>';
    if (a.steps) o += '<p>Button “' + t(a.button) + '”, each click moves the clock ten minutes:</p><ol>' + a.steps.map(function (x) { return '<li>' + t(x) + '</li>'; }).join('') + '<li>Picture changes to ' + esc(a.img) + voice(a.lines) + '</li></ol>';
    if (a.kind === 'label') o += '<p>Clock and two buttons, 1 hour earlier and 1 hour later. Right: 6:15 PM.</p><p><span class="tag-ok">Right</span></p>' + voice([a.right]) + '<p><span class="tag-miss">Any other time</span></p>' + voice([a.wrong]);
    if (a.options) o += '<ol class="opts">' + a.options.map(function (op) { return '<li' + (op.key === a.correct ? ' class="right"' : '') + '>' + t(op.text) + (op.key === a.correct ? ' <span class="tag-ok">answer</span>' : '') + '</li>'; }).join('') + '</ol>';
    return o;
  }
  function checkRow(c, s) {
    var opts = '<p><b>' + c.id + (c.required ? ' (must be right to pass)' : '') + ':</b> ' + t(c.prompt) + '</p><ol class="opts" type="A">' + c.options.map(function (o) {
      return '<li' + (o.key === c.correct ? ' class="right"' : '') + '>' + (c.kind === 'speech' ? '“' + t(o.text) + '”' : t(o.text)) + (o.key === c.correct ? ' <span class="tag-ok">right</span>' : '') + '</li>';
    }).join('') + '</ol><p class="muted small">Shown in a fixed shuffled order per attempt. Skill: ' + c.skills.map(function (k) { return esc(SK[k]); }).join(', ') + ' · ' + c.eos.join(', ') + '</p>';
    var fb = [];
    if (c.right) {
      fb.push('<p><span class="tag-ok">Right</span> ' + (c.right.lines ? voice(c.right.lines) : '') + (c.right.feedback ? '<p>' + t(c.right.feedback) + '</p>' : '') + '</p>');
    }
    Object.keys(c.wrong || {}).forEach(function (k) {
      var w = c.wrong[k];
      fb.push('<div class="miss"><span class="tag-miss">' + (k === '*' ? 'Either miss' : 'Miss ' + k) + '</span>' + (w.img ? '<p>Consequence picture: ' + esc(w.img) + (w.imgNote ? ' (“' + t(w.imgNote) + '”)' : '') + '</p>' : '') +
        (w.card ? '<p>Card: ' + esc(w.card) + '</p>' : '') + (w.lines ? voice(w.lines) : '') + (w.feedback ? '<p>' + t(w.feedback) + '</p>' : '') + (w.back ? '<p>Then the story goes back (' + esc(w.back.img) + '):</p>' + voice(w.back.lines) : '') + (w.feedbackAfterD4b ? '<p>After the teach-back: ' + t(w.feedbackAfterD4b) + '</p>' : '') + '</div>');
    });
    if (c.id === 'D4') fb.push('<p class="muted small">D4 counts as right only when C is followed by the right teach-back reply (D4b).</p>');
    if (c.partOf) fb.push('<p class="muted small">Part of ' + c.partOf + '. Gord’s line first: ' + voice([c.promptLine]) + '</p>');
    if (c.taught) fb.push('<p class="muted small">Taught in: <a href="lesson.html' + esc(c.taught.href) + '">' + t(c.taught.label) + '</a></p>');
    return '<tr id="s-' + esc(c.id) + '"><th scope="row">' + esc(c.id) + '</th><td>' + thumb(s.img) + '</td><td>' + opts + '</td><td>' + (c.kind === 'speech' ? voice(c.options.map(function (o) { return o.line; }).filter(Boolean)) : '<span class="muted">None (no voice on the choice)</span>') +
      '</td><td>Choose one (' + esc(c.kind === 'speech' ? 'what you say' : c.kind === 'note' ? 'visit note' : 'what you do') + '). No hints.</td><td class="fb">' + fb.join('') + '</td><td>' + esc(s.merrill || '') + '</td><td>' + gagne(s.gagne) + '</td></tr>';
  }
  function screenRow(s) {
    var fb = s.feedback ? t(s.feedback) : '<span class="muted">None</span>';
    return '<tr id="s-' + esc(s.id) + '"><th scope="row">' + esc(s.id) + '</th><td>' + thumb(s.img) + '</td><td>' + onScreen(s) + '</td><td>' + voice(s.lines) + '</td><td>' + t(s.action || '') + '</td><td>' + fb + '</td><td>' + esc(s.merrill || '') + '</td><td>' + gagne(s.gagne) + '</td></tr>';
  }

  var html = [];
  // design summary
  html.push('<section class="sb-sec" aria-labelledby="h-sum"><h2 id="h-sum">Design summary</h2><div class="grid two">' +
    '<div class="card"><h3>The program goal</h3><p>' + t(S.meta.goal) + '</p><h3>Terminal objective</h3><p>' + t(S.meta.terminal) + '</p></div>' +
    '<div class="card"><h3>Audiences</h3><ul><li><b>Learners:</b> field nurses (RNs and RPNs/LPNs) in homes and clinics, experienced and short on time.</li><li><b>Facilitators:</b> Regional Nurse Educators, who run a short huddle after the module.</li><li><b>Data users:</b> the Senior Manager of Education and the national nursing leadership team.</li></ul>' +
    '<h3>Pass rule</h3><p>' + t(S.results.ruleLong) + '</p><p class="muted small">About 20 minutes · ' + S.meta.moduleCode + ' · SCORM 2004 in the real build</p></div></div>');
  html.push('<h3>Objectives</h3><div class="table-wrap" tabindex="0" role="region" aria-label="Objectives"><table class="data"><caption class="sr-only">Enabling objectives, skills, where they are tried and scored</caption><thead><tr><th scope="col">Objective</th><th scope="col">The nurse can</th><th scope="col">Skill</th><th scope="col">Tried in</th><th scope="col">Scored in</th></tr></thead><tbody>' +
    S.objectives.map(function (o) { return '<tr><th scope="row">' + o.id + '</th><td>' + t(o.text) + '</td><td>' + esc(SK[o.skill]) + '</td><td>' + t(o.tried) + '</td><td>' + t(o.scored) + '</td></tr>'; }).join('') + '</tbody></table></div>');
  html.push('<h3>Curriculum map</h3><ol class="cmap">' +
    '<li><b>Onboarding</b><span>The manufacturer’s product training for Quellara (existing)</span></li>' +
    '<li class="this"><b>This module</b><span>Quellara update, December 2026. Assigned to every nurse with a Quellara patient, due before the next Quellara visit.</span></li>' +
    '<li><b>RNE huddle</b><span>30 minutes, the week of release, built on the most-missed decision</span></li>' +
    '<li><b>Annual product review</b><span>The update folds into the next version of the core course</span></li></ol>');
  html.push('<h3>Structure</h3><div class="table-wrap" tabindex="0" role="region" aria-label="Structure"><table class="data"><thead><tr><th scope="col">Chapter</th><th scope="col">Merrill</th><th scope="col">Gagné events</th><th scope="col">Screens</th></tr></thead><tbody>' +
    S.chapters.map(function (c) { return '<tr><th scope="row"><a href="#ch-' + c.id + '">' + t(c.long || c.title) + '</a></th><td>' + esc(c.merrill) + '</td><td>' + gagne(c.gagne) + '</td><td>' + c.screens.length + '</td></tr>'; }).join('') + '</tbody></table></div></section>');

  S.chapters.forEach(function (c) {
    html.push('<section class="sb-sec" id="ch-' + c.id + '" aria-labelledby="h-' + c.id + '"><h2 id="h-' + c.id + '">' + t(c.long || c.title) + '</h2><p class="muted">' + esc(c.merrill) + ' · <a href="lesson.html#' + c.id + '" class="no-print">Open this chapter in the module</a></p>' +
      '<div class="table-wrap" tabindex="0" role="region" aria-label="' + esc(c.title) + ', screen by screen">' + '<table class="data sb"><caption class="sr-only">' + t(c.title) + ', screen by screen</caption><thead><tr><th scope="col">Screen</th><th scope="col">Picture</th><th scope="col">On screen</th><th scope="col">Voice</th><th scope="col">Learner action</th><th scope="col">Feedback and branches</th><th scope="col">Merrill</th><th scope="col">Gagné</th></tr></thead><tbody>' +
      c.screens.map(function (s) { return s.check ? checkRow(CHECK[s.check], s) : screenRow(s); }).join('') + '</tbody></table></div></section>');
  });
  html.push('<p class="byline">Design, script and storyboard: Zulqar Nayen. Generated from data/script.json.</p>');
  document.getElementById('sb').innerHTML = html.join('');
})();
