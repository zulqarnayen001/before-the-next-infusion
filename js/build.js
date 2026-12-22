/* Build map, recording script and QA checklist, all drawn from data/script.js (and data/qa_results.js for results). */
(function () {
  'use strict';
  var S = window.BTNI_SCRIPT, M = window.BTNI_MEDIA || { audio: {} }, Q = window.BTNI_QA || null, B = window.BTNI, t = B.t, esc = B.esc;
  var L = S.lines, CHECK = {}; S.checks.forEach(function (c) { CHECK[c.id] = c; });
  var SK = {}; S.skills.forEach(function (s) { SK[s.id] = s.name; });
  var html = [];

  // 1. Build map
  function slFor(c, s, last) {
    if (s.sl) return s.sl;
    if (s.check) {
      var ch = CHECK[s.check], v = s.check.toLowerCase();
      return {
        scene: last.scene, slide: s.check + ' ' + (ch.kind === 'speech' ? 'What you say' : ch.kind === 'note' ? 'Visit note' : 'What you do'),
        layers: 'Prompt (3 choices), Right feedback, Miss: consequence' + (Object.keys(ch.wrong).length > 1 ? 's per choice' : '') + ' and feedback',
        states: 'Choices: normal, selected, disabled; pip ' + (ch.partOf || ch.id) + ': empty, right, missed',
        vars: (ch.partOf ? 'd4b_choice, ' : '') + v.replace('d4b', 'd4') + '_first (set once, on the first choice), score_first, skill_' + ch.skills.join(', skill_'),
        trig: ch.id === 'D4' ? 'C: jump to D4b without scoring yet. A or B: set d4_first = False, show the miss layer' :
          ch.id === 'D4b' ? 'If d4 choice was C and this reply is right: d4_first = True, add 1 to score_first and skill_teach; otherwise d4_first = False. Show feedback' :
            'If ' + v + '_first is blank, set it from this choice and add 1 to score_first and skill_' + ch.skills[0] + ' when right; show the right or miss layer',
        player: 'Pause, replay line, captions (no seek in Do)',
      };
    }
    return { scene: last.scene, slide: s.id + (s.card ? ' (' + s.card + ' card)' : '') + (s.img ? ' · ' + s.img : ''), layers: s.card ? 'Card layer: ' + s.card : '-', states: '-', vars: '-', trig: 'Timeline plays the lines; at end, jump to the next slide', player: /hidden/.test(last.player || '') ? 'Full player bar' : last.player || '-' };
  }
  var rows = [], last = {};
  S.chapters.forEach(function (c) {
    c.screens.forEach(function (s) {
      var sl = slFor(c, s, last); if (s.sl) last = s.sl;
      rows.push('<tr><th scope="row">' + esc(s.id) + '</th><td>' + t(sl.scene) + '</td><td>' + t(sl.slide) + '</td><td>' + t(sl.layers) + '</td><td>' + t(sl.states) + '</td><td><code>' + esc(sl.vars) + '</code></td><td>' + t(sl.trig) + '</td><td>' + t(sl.player) + '</td></tr>');
    });
  });
  html.push('<section class="sb-sec" id="map" aria-labelledby="h-map"><h2 id="h-map">1. Build map</h2>' +
    '<p>One row per screen of the module. Scenes follow the chapters; each scored check is a slide with its own layers; the HUD (pips and skill meters) sits on the Do master slide. Variables marked “first” are set once, from the first choice, so a replay can’t change the score.</p>' +
    '<div class="table-wrap" tabindex="0" role="region" aria-label="Build map table"><table class="data bm"><caption class="sr-only">Storyline build map</caption><thead><tr><th scope="col">Screen</th><th scope="col">Scene</th><th scope="col">Slide</th><th scope="col">Layers</th><th scope="col">States</th><th scope="col">Variables</th><th scope="col">Triggers, in plain words</th><th scope="col">Player</th></tr></thead><tbody>' + rows.join('') + '</tbody></table></div>' +
    '<h3>Reporting (SCORM 2004, 4th edition)</h3><ul>' +
    '<li>Completion: complete when both visits are done (Finish commits again).</li>' +
    '<li>Success: passed with 7 of 8 checks right on the first try, D2 among them. Score = first-try checks out of 8.</li>' +
    '<li>Objectives: one per skill (' + S.skills.map(function (s) { return esc(s.name); }).join(', ') + '), scored on the first try.</li>' +
    '<li>Interactions: one per check and attempt, type choice, with the learner’s first response, the result and a timestamp.</li>' +
    '<li>Bookmark: the chapter in <code>cmi.location</code>; answers and progress in <code>cmi.suspend_data</code>.</li></ul>' +
    '<p class="muted small">The web version does the same through its own SCORM wrapper: <a href="lesson.html">lesson.html</a> runs inside the package in <code>dist/</code>, and works as a plain page when there is no LMS.</p></section>');

  // 2. Recording script
  var total = 0, recW = S.meta.recordWpm || 155;
  var bySp = {};
  var rec = Object.keys(L).map(function (id) {
    var l = L[id], w = l.text.trim().split(/\s+/).length, sec = w / recW * 60; total += sec;
    bySp[l.sp] = (bySp[l.sp] || 0) + 1;
    var got = M.audio[id];
    return '<tr><th scope="row"><code>' + esc(id) + '</code></th><td>' + esc(S.speakers[l.sp] || l.sp) + '</td><td>' + t(l.text) + '</td><td>' + t(l.dir || '') + '</td><td class="num">' + sec.toFixed(1) + ' s</td><td class="num">' + (got ? got.toFixed(1) + ' s' : '<span class="muted">Not yet</span>') + '</td></tr>';
  }).join('');
  html.push('<section class="sb-sec" id="rec" aria-labelledby="h-rec"><h2 id="h-rec">2. Recording script</h2>' +
    '<p>' + Object.keys(L).length + ' lines, about ' + Math.round(total / 60) + ' minutes of voice at ' + recW + ' words a minute. Target durations are a guide for pace, not a limit: if a take runs long, re-record it; never speed it up.</p>' +
    '<div class="grid two"><div class="card"><h3>Voices</h3><ul>' +
    '<li><b>Narrator</b> (' + bySp.NAR + ' lines): calm, plain, never dramatic.</li>' +
    '<li><b>Claire</b> (' + bySp.CLAIRE + '): warm, clear, an educator.</li><li><b>Maya</b> (' + bySp.MAYA + '): calm, kind.</li>' +
    '<li><b>Gord</b> (' + bySp.GORD + '): an older Maritime man, dry.</li><li><b>Marie</b> (' + bySp.MARIE + '): an older woman.</li>' +
    '<li><b>Hélène</b> (' + bySp.HELENE + '): forty-ish, a little flustered.</li><li><b>Sophie</b> (' + bySp.SOPHIE + '): a teen, impatient but polite.</li></ul>' +
    '<p class="small">No accents put on as a joke. Pace about 150 to 165 words a minute; a beat after each line; at least 1 s between a character and the narrator.</p></div>' +
    '<div class="card"><h3>Pronunciation guide</h3><dl class="pron">' + S.pronunciation.map(function (p) { return '<dt>' + t(p[0]) + '</dt><dd>' + esc(p[1]) + '</dd>'; }).join('') + '</dl></div></div>' +
    '<div class="card" style="margin-top:20px"><h3>Notes for a narrator recording at home</h3><ul>' +
    '<li><b>Room:</b> a small room with soft things in it (a closet of clothes is ideal). Turn off fans, the fridge hum if you can hear it, and notifications.</li>' +
    '<li><b>Mic:</b> a hand-width from your mouth, a little off to the side, with a pop filter. Same position for every session.</li>' +
    '<li><b>Levels:</b> peaks around −6 dBFS, never clipping; 48 kHz, 24-bit WAV. We’ll level to −16 LUFS (stereo) or −19 LUFS (mono) in post.</li>' +
    '<li><b>Takes:</b> read each line twice, leave two seconds of silence before and after, and say the line id before each take.</li>' +
    '<li><b>Files:</b> one file per line, named by line id, for example <code>w3_claire_take2.wav</code>.</li>' +
    '<li><b>Pickups:</b> if a line changes after review, re-record the whole line in the same room and position, not a patch.</li></ul></div>' +
    '<div class="table-wrap" tabindex="0" role="region" aria-label="Recording script table" style="margin-top:20px"><table class="data rec"><caption>Every voice line</caption><thead><tr><th scope="col">Line id</th><th scope="col">Speaker</th><th scope="col">Words</th><th scope="col">Direction</th><th scope="col" class="num">Target at ' + recW + ' wpm</th><th scope="col" class="num">Recorded</th></tr></thead><tbody>' + rec + '</tbody></table></div></section>');

  // 3. QA checklist
  var groups = [
    ['Content against the monograph', [
      ['content-script', 'Every on-screen and spoken word matches the approved script (generated from SCRIPT.md and checked word for word by tools/make_script.py)'],
      ['content-edits', 'The six edits in the redline match the fictional monograph, with the right sentence ringed for each'],
      ['content-checks', 'Each check has one defensible answer; the right answer isn’t given away by length (longest option at most 1.18 times the shortest)'],
      ['content-labels', 'Fictional drug, people and data labelled on every page; clinical caution on the hub, in the About panel and in the documents']]],
    ['Function', [
      ['fn-best', 'Best path: 8 of 8, “You passed”, full skill meters'],
      ['fn-worst', 'Worst path: 0 of 8, “Not yet”, every consequence shown'],
      ['fn-d2', '7 of 8 with D2 missed: “Not yet”'],
      ['fn-d4', 'D4 counts only when the leaflet swap is followed by the right teach-back reply'],
      ['fn-retake', 'Retake starts attempt 2 and keeps attempt 1 on record'],
      ['fn-try', 'Try: wrong answers, Show me where, Show me the answer, the prep board and its side sheet'],
      ['fn-player', 'Player: pause freezes voice, motion and captions; replay, previous and next line; seek bar by click and arrow keys; captions on by default'],
      ['fn-modal', 'The five Your turn cards in Watch: the player is hidden while a card is open, focus moves into the card, each can be skipped, none is scored'],
      ['fn-audio', 'Voice lines play in script order with a beat after each line and at least 1 s on a speaker change; playback speed is never changed'],
      ['fn-filled', 'At most one filled button visible on every learner screen, at 1920, 1366, 1024, 1440 and 390 px'],
      ['fn-console', 'No console errors and no missing files on any page']]],
    ['Tracking', [
      ['tr-local', 'Answers kept in this browser (btni.v1) as xAPI-style statements; Clear my answers works'],
      ['tr-scorm', 'SCORM 2004 package: valid manifest; completion, success, score, objectives, interactions, location, suspend data, commit and terminate checked against a test API'],
      ['tr-dash', 'Dashboard numbers recomputed independently and matched; “Your attempt” row reads the learner’s first attempt']]],
    ['Accessibility', [
      ['ax-axe', 'axe-core: no WCAG 2.2 AA violations on every page and key module states'],
      ['ax-text', 'Every piece of text on every learner screen is at least 18 px and at least 4.5 to 1 against what is behind it, pictures included (measured at 1440 and 390 px)'],
      ['ax-keyboard', 'The whole module completed with the keyboard only, at 1440 and 390 px'],
      ['ax-focus', 'Visible focus; focus moves to each new chapter, into dialogs (trapped) and back to the opener'],
      ['ax-reflow', 'No sideways scrolling at 390 px; reduced motion keeps only crossfades'],
      ['ax-sr', 'Screen reader pass with JAWS or NVDA']]],
  ];
  function res(id) {
    var r = Q && Q.items && Q.items[id];
    if (!r) return '<span class="qa-st none">Not run</span>';
    var cls = r.status === 'pass' ? 'ok' : r.status === 'fail' ? 'miss' : 'none';
    var label = r.status === 'pass' ? 'Pass' : r.status === 'fail' ? 'Open' : 'Not done';
    return '<span class="qa-st ' + cls + '">' + (cls === 'ok' ? B.ICONS.check : cls === 'miss' ? B.ICONS.warn : B.ICONS.info) + label + '</span>' + (r.note ? '<span class="qa-note">' + t(r.note) + '</span>' : '');
  }
  html.push('<section class="sb-sec" id="qa" aria-labelledby="h-qa"><h2 id="h-qa">3. QA checklist and results</h2>' +
    (Q ? '<p>Results from the automated and hands-on checks run on ' + esc(Q.date) + '. Full logs are in the build’s QA folder.</p>' : '<p class="muted">Results not loaded.</p>') +
    groups.map(function (g) {
      return '<h3>' + esc(g[0]) + '</h3><div class="table-wrap" tabindex="0" role="region" aria-label="' + esc(g[0]) + '"><table class="data qa"><thead><tr><th scope="col">Check</th><th scope="col">Result</th></tr></thead><tbody>' +
        g[1].map(function (it) { return '<tr><td>' + t(it[1]) + '</td><td>' + res(it[0]) + '</td></tr>'; }).join('') + '</tbody></table></div>';
    }).join('') + '</section>');
  document.getElementById('bm').innerHTML = html.join('');
})();
