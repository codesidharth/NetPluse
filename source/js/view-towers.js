/* Module 2: Tower Performance */
(function () {
  const { f, esc, icon } = NPC, ui = NP.ui;
  const F = { region: 'all', tech: 'all', status: 'all', sort: 'load', dir: -1 };
  const sigCls = (s) => (s === null ? 'mute' : s > -80 ? 'good' : s > -95 ? 'warn' : 'crit');
  const sigText = (s) => (s === null ? 'No signal' : s > -80 ? 'Strong' : s > -95 ? 'Fair' : 'Weak');

  function hash(str) { let h = 7; for (let i = 0; i < str.length; i++) h = (h * 31 + str.charCodeAt(i)) >>> 0; return h; }
  function history(t) {
    const g = NP.mulberry32(hash(t.id)), out = [];
    for (let i = 0; i < 24; i++) { const d = 0.55 + 0.4 * Math.sin(((i - 9) / 24) * Math.PI * 2); out.push(t.status === 'offline' && i > 21 ? 0 : Math.max(4, Math.min(100, Math.round(t.load * (0.62 + d * 0.5) + g() * 8)))); }
    return out;
  }

  NP.openTower = function (id) {
    const t = NP.towers.find((x) => x.id === id); if (!t) return;
    const hist = history(t);
    NP.drawer.open(
      '<div class="eyebrow">' + t.regionName + ' &middot; ' + t.tech + '</div><h2 class="dr-title">' + t.id + '</h2><div style="margin:6px 0 4px">' + ui.status(t.status) + '</div>' +
      '<div class="kv"><div><small>Signal</small><b>' + (t.signal === null ? '--' : t.signal + ' dBm') + '</b></div><div><small>Latency</small><b>' + (t.latency === null ? '--' : t.latency + ' ms') + '</b></div><div><small>Packet loss</small><b>' + (t.loss === null ? '--' : t.loss + '%') + '</b></div><div><small>Load</small><b>' + t.load + '%</b></div><div><small>Users</small><b>' + f(t.users) + '</b></div><div><small>Uptime</small><b>' + t.uptime + '%</b></div></div>' +
      '<h3 class="dr-h">Load, last 24 hours</h3><div id="drLoad"></div>' +
      '<h3 class="dr-h">Site details</h3><div class="dl"><div><span>Throughput</span><b>' + t.throughput + ' Gbps</b></div><div><span>Last maintenance</span><b>' + t.maint + ' days ago</b></div><div><span>Backhaul</span><b>' + (t.tech === '4G LTE' ? 'Microwave 1 Gbps' : 'Fibre 10 Gbps') + '</b></div><div><span>Power</span><b>' + (t.status === 'offline' ? 'Battery 31%' : 'Mains') + '</b></div></div>' +
      '<div class="dr-actions"><button class="btn primary" data-act="diag">' + icon('refresh', 15) + 'Run diagnostics</button><button class="btn" data-act="crew">' + icon('pin', 15) + 'Dispatch crew</button></div>'
    );
    NPC.line(document.getElementById('drLoad'), { labels: hist.map((_, i) => String(i).padStart(2, '0') + ':00'), height: 150, left: 36, min: 0, max: 100, ticks: 2, unit: '%', series: [{ name: 'Load', data: hist, color: t.status === 'offline' ? 'var(--crit)' : 'var(--accent)' }] });
    document.querySelectorAll('#drawer [data-act]').forEach((b) => b.addEventListener('click', () => {
      NP.toast(b.dataset.act === 'diag' ? 'Diagnostics running' : 'Crew dispatched', b.dataset.act === 'diag' ? t.id + ': checking radio, transport and power' : t.id + ': field team notified, ETA 40 min', b.dataset.act === 'diag' ? 'info' : 'good');
    }));
  };

  function list() {
    const q = NP.state.search.trim().toLowerCase();
    let a = NP.towers.filter((t) => (F.region === 'all' || t.region === F.region) && (F.tech === 'all' || t.tech === F.tech) && (F.status === 'all' || t.status === F.status) && (!q || (t.id + ' ' + t.regionName + ' ' + t.tech + ' ' + t.status).toLowerCase().includes(q)));
    const k = F.sort; a.sort((x, y) => { const vx = x[k] === null ? -999 : x[k], vy = y[k] === null ? -999 : y[k]; return (typeof vx === 'string' ? vx.localeCompare(vy) : vx - vy) * F.dir; });
    return a;
  }
  function rows(a) {
    if (!a.length) return '<tr><td colspan="9"><div class="empty">No towers match these filters.</div></td></tr>';
    return a.map((t) => '<tr class="click" data-id="' + t.id + '"><td><div class="cell-main"><b class="mono">' + t.id + '</b><span>' + t.regionName + '</span></div></td><td>' + t.tech + '</td><td>' + ui.status(t.status) + '</td>' +
      '<td>' + (t.signal === null ? '<span style="color:var(--muted)">--</span>' : '<span class="mono">' + t.signal + ' dBm</span> ' + ui.pill(sigCls(t.signal), sigText(t.signal))) + '</td><td class="mono r">' + (t.latency === null ? '--' : t.latency + ' ms') + '</td><td class="mono r">' + (t.loss === null ? '--' : t.loss + '%') + '</td>' +
      '<td style="min-width:130px"><div class="meter-row">' + ui.meter(t.load, ui.loadCls(t.load)) + '<span class="v">' + t.load + '%</span></div></td><td class="num r">' + f(t.users) + '</td><td class="r" style="color:var(--muted)">' + icon('eye', 16) + '</td></tr>').join('');
  }
  const th = (k, l, cls) => '<th class="sortable ' + (cls || '') + '" data-k="' + k + '">' + l + '<span class="arr">' + (F.sort === k ? (F.dir > 0 ? '&#9650;' : '&#9660;') : '') + '</span></th>';

  NP.views.towers = {
    title: 'Tower Performance', sub: 'Signal strength, latency and load for every site',
    render(root) {
      const live = NP.towers.filter((t) => t.status !== 'offline'), st = NP.stat(), avg = ui.avg;
      const worst = NP.towers.filter((t) => t.status !== 'offline').sort((a, b) => b.load - a.load).slice(0, 6);
      const mix = ['5G SA', '5G NSA', '4G LTE'].map((x) => NP.towers.filter((t) => t.tech === x).length);
      root.innerHTML = '<section class="grid">' +
        '<div class="span-3">' + ui.kpi({ i: 0, cls: 'good', label: 'Towers online', icon: 'tower', value: st.online, unit: '/ ' + st.total, dir: 'up', delta: st.degraded + ' degraded', spark: [41, 42, 42, 43, 42, 44, st.online], sparkColor: 'var(--good)' }) + '</div>' +
        '<div class="span-3">' + ui.kpi({ i: 1, label: 'Average signal', icon: 'signal', value: Math.abs(avg(live.map((t) => t.signal))), dec: 0, unit: '-dBm', dir: 'flat', delta: 'RSRP fair to strong' }) + '</div>' +
        '<div class="span-3">' + ui.kpi({ i: 2, cls: 'warn', label: 'Average load', icon: 'bandwidth', value: avg(live.map((t) => t.load)), dec: 0, unit: '%', dir: 'down', delta: NP.towers.filter((t) => t.load >= 90).length + ' sites above 90%' }) + '</div>' +
        '<div class="span-3">' + ui.kpi({ i: 3, label: 'Mean packet loss', icon: 'loss', value: avg(live.map((t) => t.loss)), dec: 2, unit: '%', dir: 'up', delta: 'within 0.5% SLA' }) + '</div>' +
        '<article class="card span-8 reveal" style="--i:4">' + ui.head('Tower fleet', 'Click a row for site detail', '<select class="select" id="fRegion"><option value="all">All regions</option>' + NP.regions.map((r) => '<option value="' + r.id + '">' + r.name + '</option>').join('') + '</select><select class="select" id="fTech"><option value="all">All technologies</option><option>5G SA</option><option>5G NSA</option><option>4G LTE</option></select>' + ui.seg('fStatus', [['all', 'All'], ['online', 'Online'], ['degraded', 'Degraded'], ['offline', 'Offline']], F.status)) +
        '<div class="table-wrap tall"><table class="tbl"><thead><tr>' + th('id', 'Tower') + th('tech', 'Tech') + th('status', 'Status') + th('signal', 'Signal') + th('latency', 'Latency', 'r') + th('loss', 'Loss', 'r') + th('load', 'Load') + th('users', 'Users', 'r') + '<th></th></tr></thead><tbody id="twBody">' + rows(list()) + '</tbody></table></div><p class="foot-note" id="twCount"></p></article>' +
        '<div class="span-4 stack">' +
        '<article class="card reveal" style="--i:5">' + ui.head('Most congested', 'Highest load right now') + '<ul class="rank">' + worst.map((t) => '<li data-id="' + t.id + '"><div class="rank-top"><b class="mono">' + t.id + '</b><span>' + t.load + '%</span></div>' + ui.meter(t.load, ui.loadCls(t.load)) + '</li>').join('') + '</ul></article>' +
        '<article class="card reveal" style="--i:6">' + ui.head('Technology mix', 'Towers by radio generation') + '<div id="twMix"></div><div class="legend donut-legend"><span><i style="background:var(--accent)"></i>5G SA ' + mix[0] + '</span><span><i style="background:var(--accent-2)"></i>5G NSA ' + mix[1] + '</span><span><i style="background:var(--warn)"></i>4G ' + mix[2] + '</span></div></article></div>' +
        '</section>';
      root.querySelector('#fRegion').value = F.region; root.querySelector('#fTech').value = F.tech;
      NPC.donut(root.querySelector('#twMix'), { size: 160, stroke: 18, center: { big: String(NP.towers.length), small: 'towers' }, items: [{ value: mix[0], color: 'var(--accent)' }, { value: mix[1], color: 'var(--accent-2)' }, { value: mix[2], color: 'var(--warn)' }] });
      const refresh = () => { const a = list(); root.querySelector('#twBody').innerHTML = rows(a); root.querySelector('#twCount').textContent = 'Showing ' + a.length + ' of ' + NP.towers.length + ' towers'; };
      refresh();
      root.querySelector('#fRegion').addEventListener('change', (e) => { F.region = e.target.value; refresh(); });
      root.querySelector('#fTech').addEventListener('change', (e) => { F.tech = e.target.value; refresh(); });
      root.querySelector('#fStatus').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; F.status = b.dataset.v; root.querySelectorAll('#fStatus button').forEach((x) => x.classList.toggle('on', x === b)); refresh(); });
      root.querySelector('thead').addEventListener('click', (e) => { const h = e.target.closest('th.sortable'); if (!h) return; F.dir = F.sort === h.dataset.k ? -F.dir : -1; F.sort = h.dataset.k; root.querySelectorAll('th .arr').forEach((a) => (a.innerHTML = '')); h.querySelector('.arr').innerHTML = F.dir > 0 ? '&#9650;' : '&#9660;'; refresh(); });
      root.querySelector('#twBody').addEventListener('click', (e) => { const tr = e.target.closest('tr[data-id]'); if (tr) NP.openTower(tr.dataset.id); });
      root.querySelectorAll('.rank li').forEach((li) => li.addEventListener('click', () => NP.openTower(li.dataset.id)));
      requestAnimationFrame(() => root.querySelectorAll('.meter > i').forEach((i) => { const w = i.style.width; i.style.width = '0'; requestAnimationFrame(() => (i.style.width = w)); }));
    },
  };
})();
