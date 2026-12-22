/* plan.html: one section at a time with an unlocked Continue, a quiet "Show all", and the objectives table from the script data. */
(function () {
  'use strict';
  var S = window.BTNI_SCRIPT || null;
  var B = window.BTNI || { t: function (s) { return String(s == null ? '' : s); }, typo: function (s) { return s; } };
  var each = function (list, fn) { Array.prototype.forEach.call(list, fn); };

  // ---- words that come from the script data (the HTML holds the same words as a fallback)
  function fillFromScript() {
    if (!S) return;
    var m = S.meta || {};
    each(document.querySelectorAll('.js-goal'), function (el) { if (m.goal) el.textContent = B.typo(m.goal); });
    each(document.querySelectorAll('.js-terminal'), function (el) { if (m.terminal) el.textContent = B.typo(m.terminal); });
    each(document.querySelectorAll('.js-code'), function (el) { if (m.moduleCode) el.textContent = m.moduleCode; });
    if (m.passRule) {
      each(document.querySelectorAll('.js-pass'), function (el) {
        el.textContent = m.passRule.n + ' of ' + m.passRule.of + ' decisions right on the first try, and ' +
          m.passRule.required + ' (holding the infusion) right';
      });
    }
  }

  // ---- objectives table, grouped by the three skills
  function buildObjectives() {
    var body = document.getElementById('obj-body');
    if (!body || !S || !S.objectives || !S.skills) return;
    var table = body.parentNode;
    var html = '';
    S.skills.forEach(function (sk, i) {
      var rows = S.objectives.filter(function (o) { return o.skill === sk.id; });
      if (!rows.length) return;
      html += '<tbody>';
      html += '<tr class="lvl"><th colspan="4" scope="rowgroup"><span class="lvl-no">Skill ' + (i + 1) + '</span> ' + B.t(sk.name) + '</th></tr>';
      rows.forEach(function (o) {
        html += '<tr><th scope="row" class="eo">' + B.t(o.id) + '</th>' +
          '<td data-label="Enabling objective">' + B.t(o.text) + '</td>' +
          '<td data-label="Practised (Try)">' + B.t(o.tried) + '</td>' +
          '<td data-label="Scored (Do)">' + B.t(o.scored) + '</td></tr>';
      });
      html += '</tbody>';
    });
    // swap the placeholder tbody for one tbody per skill
    var holder = document.createElement('table');
    holder.innerHTML = html;
    table.removeChild(body);
    while (holder.firstChild) {
      if (holder.firstChild.nodeType === 1 && holder.firstChild.tagName === 'TBODY') table.appendChild(holder.firstChild);
      else holder.removeChild(holder.firstChild);
    }
  }

  // ---- keep table semantics when the phone layout turns rows into blocks
  function keepTableRoles(table) {
    table.setAttribute('role', 'table');
    each(table.querySelectorAll('thead, tbody'), function (g) { g.setAttribute('role', 'rowgroup'); });
    each(table.querySelectorAll('tr'), function (r) { r.setAttribute('role', 'row'); });
    each(table.querySelectorAll('th'), function (c) {
      var sc = c.getAttribute('scope');
      c.setAttribute('role', sc === 'col' ? 'columnheader' : 'rowheader');
    });
    each(table.querySelectorAll('td'), function (c) { c.setAttribute('role', 'cell'); });
    var cap = table.querySelector('caption');
    if (cap) { if (!cap.id) cap.id = table.id + '-cap'; table.setAttribute('aria-labelledby', cap.id); }
  }

  // ---- reveal: one section at a time; Continue is never locked; Show all opens everything
  var secs = [], shown = 0, showAllRow = null, showAllBtn = null;

  function render() {
    secs.forEach(function (s, i) {
      s.hidden = i > shown;
      var nx = s.querySelector('.reveal-next');
      // only the Continue under the last visible section shows, so there's one filled button at a time
      if (nx) nx.hidden = !(i === shown && i < secs.length - 1);
    });
    if (showAllRow) showAllRow.hidden = shown >= secs.length - 1;
  }

  function focusHeading(sec) {
    var h = sec && sec.querySelector('h2');
    if (!h) return;
    h.focus({ preventScroll: true });
    h.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
  }

  function revealTo(i, focus) {
    var prev = shown;
    shown = Math.max(shown, Math.min(i, secs.length - 1));
    render();
    if (focus && shown > prev) focusHeading(secs[focus === 'first-new' ? prev + 1 : shown]);
  }

  function showAll() {
    var prev = shown;
    revealTo(secs.length - 1, false);
    if (secs[prev + 1]) focusHeading(secs[prev + 1]);
  }

  function fromHash() {
    var id = (location.hash || '').slice(1);
    if (!id) return;
    var target = document.getElementById(id);
    if (!target) return;
    for (var i = 0; i < secs.length; i++) {
      if (secs[i] === target || secs[i].contains(target)) {
        revealTo(i, false);
        window.requestAnimationFrame(function () { target.scrollIntoView({ block: 'start' }); });
        return;
      }
    }
  }

  function initReveal() {
    secs = Array.prototype.slice.call(document.querySelectorAll('main .reveal-section'));
    if (!secs.length) return;
    showAllRow = document.querySelector('.show-all-row');
    showAllBtn = document.getElementById('show-all');
    secs.forEach(function (s, i) {
      var btn = s.querySelector('.js-continue');
      if (btn) btn.addEventListener('click', function () { revealTo(i + 1, true); });
    });
    if (showAllBtn) showAllBtn.addEventListener('click', showAll);
    render();
    fromHash();
    window.addEventListener('hashchange', fromHash);
    // printing gives the whole plan
    window.addEventListener('beforeprint', function () { revealTo(secs.length - 1, false); });
  }

  function init() {
    fillFromScript();
    buildObjectives();
    each(document.querySelectorAll('table.stack'), keepTableRoles);
    initReveal();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
