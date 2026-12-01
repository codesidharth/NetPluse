/* Module 3: Network Availability */
(function () {
  const { f, esc, icon } = NPC, ui = NP.ui;
  const SLA = 99.95;
  const cellCls = (v) => (v >= 99.99 ? 'c4' : v >= 99.95 ? 'c3' : v >= 99.9 ? 'c2' : 'c1');

  NP.views.availability = {
    title: 'Network Availability', sub: 'Uptime against the 99.95% service level target',
    render(root) {
      const month = NP.series('30d'), s = NP.series(NP.state.range);
      const avail = ui.avg(month.avail), downMin = (100 - avail) / 100 * 30 * 1440, budget = (100 - SLA) / 100 * 30 * 1440;
      const used = Math.min(100, (downMin / budget) * 100);
      const regions = NP.regions.map((r) => { const ts = NP.towers.filter((t) => t.region === r.id); return { name: r.name, up: ui.avg(ts.map((t) => t.uptime)) }; }).sort((a, b) => b.up - a.up);
      const services = [['Voice (VoLTE)', 99.982, 'good'], ['Mobile data', 99.971, 'good'], ['5G standalone core', 99.948, 'warn'], ['SMS gateway', 99.994, 'good'], ['DNS and IMS', 99.934, 'warn'], ['Fixed wireless access', 99.962, 'good']];
      root.innerHTML = '<section class="grid">' +
        '<div class="span-3">' + ui.kpi({ i: 0, cls: avail >= SLA ? 'good' : 'crit', label: '30-day availability', icon: 'uptime', value: avail, dec: 3, unit: '%', dir: avail >= SLA ? 'up' : 'down', delta: (avail >= SLA ? 'Meeting' : 'Missing') + ' ' + SLA + '% SLA', spark: month.avail, sparkColor: 'var(--good)' }) + '</div>' +
        '<div class="span-3">' + ui.kpi({ i: 1, label: 'Downtime this month', icon: 'clock', value: downMin, dec: 0, unit: 'min', dir: 'flat', delta: 'budget ' + f(budget, 1) + ' min' }) + '</div>' +
        '<div class="span-3">' + ui.kpi({ i: 2, label: 'Mean time to repair', icon: 'refresh', value: 47, unit: 'min', dir: 'up', delta: '9 min faster' }) + '</div>' +
        '<div class="span-3">' + ui.kpi({ i: 3, label: 'Mean time between failures', icon: 'bolt', value: 18.6, dec: 1, unit: 'days', dir: 'up', delta: '2.1 days longer' }) + '</div>' +
        '<article class="card span-8 reveal" style="--i:4">' + ui.head('Availability trend', 'Network-wide, with SLA line', '<div class="legend"><span><i style="background:var(--good)"></i>Availability</span><span><i style="background:var(--warn)"></i>SLA ' + SLA + '%</span></div>') + '<div id="avTrend"></div></article>' +
        '<article class="card span-4 reveal" style="--i:5">' + ui.head('Downtime budget', 'Allowed: ' + f(budget, 1) + ' min per 30 days') +
        '<div class="budget"><div class="budget-num"><b data-count="' + downMin + '" data-dec="1">' + f(downMin, 1) + '</b><span>min used</span></div>' + ui.meter(used, used > 85 ? 'crit' : used > 60 ? 'warn' : 'good') + '<div class="budget-foot"><span>' + f(used, 0) + '% of budget</span><span>' + f(Math.max(0, budget - downMin), 1) + ' min left</span></div></div>' +
        '<p class="note">' + (used > 85 ? 'Budget nearly exhausted. Freeze non-essential changes.' : 'Within budget. Planned maintenance can proceed.') + '</p></article>' +
        '<article class="card span-7 reveal" style="--i:6">' + ui.head('Daily availability', 'Last 30 days, hover for detail', '<div class="legend cal-legend"><span><i class="c1"></i>below 99.90</span><span><i class="c2"></i>99.90</span><span><i class="c3"></i>99.95</span><span><i class="c4"></i>99.99</span></div>') +
        '<div class="cal" id="calGrid">' + month.avail.map((v, i) => '<div class="cal-cell ' + cellCls(v) + '" style="--d:' + i + '" tabindex="0" data-tip="' + esc(month.labels[i]) + ': ' + v.toFixed(3) + '%"></div>').join('') + '</div><div class="cal-tip" id="calTip"></div></article>' +
        '<article class="card span-5 reveal" style="--i:7">' + ui.head('By region', 'Tower uptime, 30 days') + '<ul class="rank">' + regions.map((r) => '<li><div class="rank-top"><b>' + r.name + '</b><span class="mono">' + r.up.toFixed(3) + '%</span></div>' + ui.meter(Math.max(0, (r.up - 98) / 2 * 100), r.up >= SLA ? 'good' : r.up >= 99.5 ? 'warn' : 'crit') + '</li>').join('') + '</ul></article>' +
        '<article class="card span-12 reveal" style="--i:8">' + ui.head('Service availability', 'Per service, current month') + '<div class="table-wrap"><table class="tbl"><thead><tr><th>Service</th><th>Availability</th><th>Target</th><th>Gap</th><th>Status</th></tr></thead><tbody>' +
        services.map((x) => { const gap = x[1] - SLA; return '<tr><td><b>' + x[0] + '</b></td><td class="mono">' + x[1].toFixed(3) + '%</td><td class="mono">' + SLA + '%</td><td class="mono" style="color:var(--' + (gap >= 0 ? 'good' : 'warn') + ')">' + (gap >= 0 ? '+' : '') + gap.toFixed(3) + '</td><td>' + (gap >= 0 ? ui.pill('good', 'On target') : ui.pill('warn', 'Below target')) + '</td></tr>'; }).join('') + '</tbody></table></div></article>' +
        '</section>';
      NPC.line(root.querySelector('#avTrend'), { labels: s.labels, height: 250, dec: 2, fmt: (v) => v.toFixed(2), threshold: { value: SLA, label: 'SLA ' + SLA + '%', color: 'var(--warn)' }, unit: '%', series: [{ name: 'Availability', data: s.avail, color: 'var(--good)', fmt: (v) => v.toFixed(3) }] });
      const tip = root.querySelector('#calTip');
      root.querySelectorAll('.cal-cell').forEach((c) => {
        const show = () => { tip.textContent = c.dataset.tip; tip.classList.add('show'); };
        c.addEventListener('pointerenter', show); c.addEventListener('focus', show);
        c.addEventListener('pointerleave', () => tip.classList.remove('show')); c.addEventListener('blur', () => tip.classList.remove('show'));
      });
      requestAnimationFrame(() => root.querySelectorAll('.meter > i').forEach((i) => { const w = i.style.width; i.style.width = '0'; requestAnimationFrame(() => (i.style.width = w)); }));
    },
  };
})();
