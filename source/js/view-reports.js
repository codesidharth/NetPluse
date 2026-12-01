/* Module 7: Performance Reports */
(function () {
  const { f, esc, icon } = NPC, ui = NP.ui;
  const TYPES = { performance: 'Network performance', sla: 'SLA compliance', outage: 'Outage analysis', capacity: 'Capacity planning', tower: 'Tower health' };
  const PERIODS = { '24h': 'Last 24 hours', '7d': 'Last 7 days', '30d': 'Last 30 days', q: 'This quarter' };
  const B = { type: 'performance', period: '7d', fmt: 'csv', busy: false };
  const recent = [
    { name: 'Weekly network performance', type: 'performance', period: '7d', fmt: 'csv', by: 'Scheduled', when: 'Mon 23 Nov, 06:00', size: '184 KB' },
    { name: 'November SLA compliance', type: 'sla', period: '30d', fmt: 'pdf', by: 'Priya N.', when: 'Fri 20 Nov, 17:42', size: '1.2 MB' },
    { name: 'Outage analysis, October', type: 'outage', period: '30d', fmt: 'pdf', by: 'Arjun K.', when: 'Mon 02 Nov, 10:15', size: '860 KB' },
    { name: 'Capacity planning Q4', type: 'capacity', period: 'q', fmt: 'csv', by: 'Scheduled', when: 'Mon 26 Oct, 06:00', size: '96 KB' },
  ];
  const sched = [['Weekly network performance', 'Mondays 06:00', true], ['Monthly SLA compliance', '1st of month, 08:00', true], ['Daily outage digest', 'Every day 07:30', false]];

  function dataset(type) {
    const s = NP.series(B.period === 'q' ? '30d' : B.period), avg = ui.avg;
    if (type === 'performance') return { head: ['Region', 'Uptime %', 'Latency ms', 'Packet loss %', 'Throughput Gbps'], rows: NP.regions.map((r) => { const ts = NP.towers.filter((t) => t.region === r.id), lv = ts.filter((t) => t.status !== 'offline'); return [r.name, avg(ts.map((t) => t.uptime)).toFixed(3), avg(lv.map((t) => t.latency)).toFixed(1), avg(lv.map((t) => t.loss)).toFixed(2), ts.reduce((a, t) => a + t.throughput, 0).toFixed(1)]; }) };
    if (type === 'sla') return { head: ['Service', 'Availability %', 'Target %', 'Result'], rows: [['Voice (VoLTE)', 99.982], ['Mobile data', 99.971], ['5G standalone core', 99.948], ['SMS gateway', 99.994], ['DNS and IMS', 99.934]].map((x) => [x[0], x[1].toFixed(3), '99.950', x[1] >= 99.95 ? 'Met' : 'Missed']) };
    if (type === 'outage') return { head: ['ID', 'Tower', 'Cause', 'Customers', 'Status'], rows: NP.outages.map((o) => [o.id, o.tower, o.cause, o.customers, o.status]) };
    if (type === 'capacity') return { head: ['Region', 'Towers', 'Avg load %', 'Peak load %', 'Action'], rows: NP.regions.map((r) => { const ts = NP.towers.filter((t) => t.region === r.id && t.status !== 'offline'), l = avg(ts.map((t) => t.load)), p = Math.max.apply(null, ts.map((t) => t.load)); return [r.name, ts.length, l.toFixed(0), p, l >= 80 ? 'Add capacity' : l >= 65 ? 'Plan upgrade' : 'Sufficient']; }) };
    return { head: ['Tower', 'Region', 'Tech', 'Status', 'Load %', 'Uptime %'], rows: NP.towers.slice().sort((a, b) => a.uptime - b.uptime).slice(0, 12).map((t) => [t.id, t.regionName, t.tech, t.status, t.load, t.uptime]) };
  }
  function csv(type) { const d = dataset(type); return [d.head].concat(d.rows).map((r) => r.map((c) => '"' + String(c).replace(/"/g, '""') + '"').join(',')).join('\n'); }
  function download(type, fmt) {
    if (fmt === 'pdf') { try { window.print(); } catch (e) { /* print is blocked in some viewers */ } return; }
    try { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv(type)], { type: 'text/csv' })); a.download = 'netpulse-' + type + '.csv'; document.body.appendChild(a); a.click(); a.remove(); } catch (e) { /* ignore */ }
  }
  function preview() {
    const d = dataset(B.type);
    return '<div class="table-wrap"><table class="tbl"><thead><tr>' + d.head.map((h) => '<th>' + h + '</th>').join('') + '</tr></thead><tbody>' + d.rows.map((r) => '<tr>' + r.map((c, i) => '<td' + (i && !isNaN(parseFloat(c)) ? ' class="mono"' : '') + '>' + esc(c) + '</td>').join('') + '</tr>').join('') + '</tbody></table></div>';
  }
  const typeBtn = (k) => '<button class="rt ' + (B.type === k ? 'on' : '') + '" data-k="' + k + '"><span>' + icon(k === 'performance' ? 'uptime' : k === 'sla' ? 'check' : k === 'outage' ? 'outage' : k === 'capacity' ? 'bandwidth' : 'tower', 18) + '</span><b>' + TYPES[k] + '</b></button>';

  NP.views.reports = {
    title: 'Performance Reports', sub: 'Build, schedule and export operational reports',
    render(root) {
      root.innerHTML = '<section class="grid">' +
        '<article class="card span-5 reveal" style="--i:0">' + ui.head('Report builder', 'Pick a template, period and format') +
        '<div class="rt-grid" id="rtGrid">' + Object.keys(TYPES).map(typeBtn).join('') + '</div>' +
        '<div class="form-row"><label for="rpPeriod">Period</label><select class="select" id="rpPeriod">' + Object.keys(PERIODS).map((k) => '<option value="' + k + '">' + PERIODS[k] + '</option>').join('') + '</select></div>' +
        '<div class="form-row"><label>Format</label>' + ui.seg('rpFmt', [['csv', 'CSV'], ['pdf', 'PDF']], B.fmt) + '</div>' +
        '<div class="gen"><button class="btn primary" id="rpGen">' + icon('report', 16) + ' Generate report</button><div class="gen-bar" id="genBar"><i></i></div></div></article>' +
        '<article class="card span-7 reveal" style="--i:1">' + ui.head('Preview', 'Live data for the selected template', '<button class="btn sm" id="rpDl">' + icon('download', 14) + ' Export now</button>') +
        '<div class="rp-title"><b id="rpName">' + TYPES[B.type] + '</b><span id="rpSub">' + PERIODS[B.period] + ' &middot; generated 27 Nov 2026, 01:04 IST</span></div><div id="rpPrev">' + preview() + '</div></article>' +
        '<article class="card span-8 reveal" style="--i:2">' + ui.head('Recent reports', 'Generated by your team') + '<div class="table-wrap"><table class="tbl"><thead><tr><th>Report</th><th>Period</th><th>Format</th><th>Created by</th><th>When</th><th class="r">Size</th><th></th></tr></thead><tbody id="rpRecent"></tbody></table></div></article>' +
        '<article class="card span-4 reveal" style="--i:3">' + ui.head('Scheduled delivery', 'Sent to the operations mailing list') + '<ul class="rules">' + sched.map((x, i) => '<li><div><b>' + x[0] + '</b><span>' + icon('calendar', 12) + ' ' + x[1] + '</span></div><label class="switch"><input type="checkbox" data-s="' + i + '"' + (x[2] ? ' checked' : '') + ' aria-label="' + esc(x[0]) + '"><i></i></label></li>').join('') + '</ul></article>' +
        '</section>';
      const list = () => { root.querySelector('#rpRecent').innerHTML = recent.map((r, i) => '<tr><td><div class="cell-main"><b>' + esc(r.name) + '</b><span>' + TYPES[r.type] + '</span></div></td><td>' + PERIODS[r.period] + '</td><td>' + ui.pill('info', r.fmt.toUpperCase()) + '</td><td>' + r.by + '</td><td>' + r.when + '</td><td class="mono r">' + r.size + '</td><td class="r"><button class="btn sm ghost" data-dl="' + i + '" aria-label="Download ' + esc(r.name) + '">' + icon('download', 15) + '</button></td></tr>').join(''); };
      list();
      const sync = () => { root.querySelector('#rpName').textContent = TYPES[B.type]; root.querySelector('#rpSub').innerHTML = PERIODS[B.period] + ' &middot; generated 27 Nov 2026, 01:04 IST'; root.querySelector('#rpPrev').innerHTML = preview(); };
      root.querySelector('#rpPeriod').value = B.period;
      root.querySelector('#rtGrid').addEventListener('click', (e) => { const b = e.target.closest('.rt'); if (!b) return; B.type = b.dataset.k; root.querySelectorAll('.rt').forEach((x) => x.classList.toggle('on', x === b)); sync(); });
      root.querySelector('#rpPeriod').addEventListener('change', (e) => { B.period = e.target.value; sync(); });
      root.querySelector('#rpFmt').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; B.fmt = b.dataset.v; root.querySelectorAll('#rpFmt button').forEach((x) => x.classList.toggle('on', x === b)); });
      root.querySelector('#rpDl').addEventListener('click', () => { download(B.type, B.fmt); NP.toast('Export started', TYPES[B.type] + ' as ' + B.fmt.toUpperCase(), 'info'); });
      root.querySelector('#rpRecent').addEventListener('click', (e) => { const b = e.target.closest('[data-dl]'); if (!b) return; const r = recent[+b.dataset.dl]; download(r.type, r.fmt); NP.toast('Download started', r.name, 'info'); });
      root.querySelectorAll('.rules input').forEach((i) => i.addEventListener('change', () => NP.toast(i.checked ? 'Schedule enabled' : 'Schedule paused', sched[+i.dataset.s][0], i.checked ? 'good' : 'warn')));
      root.querySelector('#rpGen').addEventListener('click', () => {
        if (B.busy) return; B.busy = true;
        const bar = root.querySelector('#genBar'), btn = root.querySelector('#rpGen'); bar.classList.add('run'); btn.disabled = true; btn.lastChild.textContent = ' Generating...';
        setTimeout(() => {
          B.busy = false; bar.classList.remove('run'); btn.disabled = false; btn.lastChild.textContent = ' Generate report';
          recent.unshift({ name: TYPES[B.type] + ' report', type: B.type, period: B.period, fmt: B.fmt, by: 'You', when: 'Today, 01:04', size: B.fmt === 'pdf' ? '1.0 MB' : '112 KB' });
          list(); NP.toast('Report ready', TYPES[B.type] + ' is in Recent reports', 'good');
        }, 1700);
      });
    },
  };
})();
