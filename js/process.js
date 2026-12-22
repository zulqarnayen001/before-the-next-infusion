/* process.html: goal sentence from the script data, the sticky lane header offset, table roles for the phone layout. */
(function () {
  'use strict';

  // keep table semantics when the phone layout turns rows into blocks
  function keepTableRoles(table) {
    table.setAttribute('role', 'table');
    Array.prototype.forEach.call(table.querySelectorAll('thead, tbody'), function (g) { g.setAttribute('role', 'rowgroup'); });
    Array.prototype.forEach.call(table.querySelectorAll('tr'), function (r) { r.setAttribute('role', 'row'); });
    Array.prototype.forEach.call(table.querySelectorAll('th'), function (c) {
      c.setAttribute('role', c.getAttribute('scope') === 'row' ? 'rowheader' : 'columnheader');
    });
    Array.prototype.forEach.call(table.querySelectorAll('td'), function (c) { c.setAttribute('role', 'cell'); });
    var cap = table.querySelector('caption');
    if (cap) { if (!cap.id) cap.id = (table.id || 'tbl') + '-cap'; table.setAttribute('aria-labelledby', cap.id); }
  }

  // the lane header sticks just under the site nav, whatever height the nav has
  function setHeadOffset() {
    var head = document.querySelector('.site-head');
    if (head) document.documentElement.style.setProperty('--head-h', head.offsetHeight + 'px');
  }

  function init() {
    var S = window.BTNI_SCRIPT, B = window.BTNI;
    var goal = document.getElementById('goal');
    if (goal && S && S.meta && S.meta.goal && B) goal.textContent = B.typo(S.meta.goal);
    Array.prototype.forEach.call(document.querySelectorAll('table.stack'), keepTableRoles);
    setHeadOffset();
    window.addEventListener('resize', setHeadOffset);
    window.addEventListener('load', setHeadOffset);
    var tg = document.querySelector('.site-head .menu-toggle');
    if (tg) tg.addEventListener('click', function () { window.setTimeout(setHeadOffset, 0); });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
