/* SCORM 2004 (4th edition) runtime for "Before the next infusion".
   Looks for API_1484_11 in parent frames and the opener. Without an LMS every call is a quiet no-op, so the page
   works on its own. Exposes window.SCORM for lesson.js. */
(function () {
  'use strict';
  function findAPI(win) {
    for (var i = 0; win && i < 12; i++) {
      try { if (win.API_1484_11) return win.API_1484_11; } catch (e) { return null; }
      if (win.parent && win.parent !== win) win = win.parent; else break;
    }
    return null;
  }
  var api = findAPI(window);
  if (!api) { try { if (window.opener) api = findAPI(window.opener); } catch (e) { api = null; } }
  var live = false, ended = false, nInter = 0, saved = null, objIndex = {}, started = Date.now();
  var SKILLS = ['read', 'act', 'teach'];

  function set(k, v) { if (!live || ended) return false; try { return String(api.SetValue(k, String(v))) === 'true'; } catch (e) { return false; } }
  function get(k) { if (!live) return ''; try { return String(api.GetValue(k)); } catch (e) { return ''; } }
  function dur(ms) { var s = Math.max(0, ms) / 1000, h = Math.floor(s / 3600); s -= h * 3600; var m = Math.floor(s / 60); s -= m * 60;
    return 'PT' + (h ? h + 'H' : '') + (m ? m + 'M' : '') + (Math.round(s * 100) / 100) + 'S'; }
  function stamp() { return new Date().toISOString().replace(/\.\d+Z$/, ''); }

  if (api) { try { live = String(api.Initialize('')) === 'true'; } catch (e) { live = false; } }
  if (live) {
    var cs = get('cmi.completion_status');
    if (!cs || cs === 'not attempted' || cs === 'unknown') set('cmi.completion_status', 'incomplete');
    if (get('cmi.entry') === 'resume') { try { saved = JSON.parse(get('cmi.suspend_data') || 'null'); } catch (e) { saved = null; } }
    var nObj = parseInt(get('cmi.objectives._count') || '0', 10) || 0;
    for (var i = 0; i < nObj; i++) objIndex[get('cmi.objectives.' + i + '.id')] = i;
    SKILLS.forEach(function (id) {
      if (!(id in objIndex)) { var n = Object.keys(objIndex).length; if (set('cmi.objectives.' + n + '.id', id)) objIndex[id] = n; }
    });
    nInter = parseInt(get('cmi.interactions._count') || '0', 10) || 0;
    set('cmi.exit', 'suspend');
    try { api.Commit(''); } catch (e) { /* ignore */ }
  }

  function commit() { if (live && !ended) { try { api.Commit(''); } catch (e) { /* ignore */ } } }
  function terminate() {
    if (!live || ended) return;
    set('cmi.session_time', dur(Date.now() - started));
    try { api.Commit(''); api.Terminate(''); } catch (e) { /* ignore */ }
    ended = true;
  }
  window.addEventListener('pagehide', terminate);

  function score(raw, max) { set('cmi.score.raw', raw); set('cmi.score.min', 0); set('cmi.score.max', max); set('cmi.score.scaled', (raw / max).toFixed(4)); }

  window.SCORM = {
    get live() { return live; },
    resume: function () { return saved; },
    location: function (loc) { set('cmi.location', String(loc).slice(0, 1000)); commit(); },
    suspend: function (obj) {
      var s = JSON.stringify(obj);
      if (s.length > 60000) { obj = JSON.parse(s); obj.statements = []; s = JSON.stringify(obj); }
      set('cmi.suspend_data', s);
    },
    // one entry per scored answer: id, type choice, learner_response, result, timestamp, objective (skill)
    interaction: function (it) {
      var p = 'cmi.interactions.' + nInter + '.';
      if (!set(p + 'id', it.id)) return;
      set(p + 'type', 'choice');
      if (it.objective) set(p + 'objectives.0.id', it.objective);
      set(p + 'timestamp', stamp());
      if (it.description) set(p + 'description', String(it.description).slice(0, 250));
      set(p + 'correct_responses.0.pattern', it.correct);
      set(p + 'learner_response', it.response);
      set(p + 'result', it.result);
      set(p + 'weighting', 1);
      if (it.latencyMs != null) set(p + 'latency', dur(it.latencyMs));
      nInter++;
      commit();
    },
    objective: function (id, o) {
      var i = objIndex[id]; if (i == null) return;
      var p = 'cmi.objectives.' + i + '.';
      set(p + 'score.raw', o.n); set(p + 'score.min', 0); set(p + 'score.max', o.m); set(p + 'score.scaled', o.m ? (o.n / o.m).toFixed(4) : '0');
      set(p + 'completion_status', o.complete ? 'completed' : 'incomplete');
      set(p + 'success_status', 'unknown');
    },
    progress: function (raw, max) { score(raw, max); set('cmi.success_status', 'unknown'); commit(); },
    finish: function (r) {
      score(r.raw, r.max);
      set('cmi.success_status', r.passed ? 'passed' : 'failed');
      set('cmi.completion_status', 'completed');
      commit();
    },
    commit: commit,
    terminate: terminate,
  };
})();
