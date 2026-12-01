/* Module 5: Bandwidth Analytics */
(function () {
  const { f, esc, icon } = NPC, ui = NP.ui;
  let dir = 'down';
  const CAP = { DEL: 120, AMD: 60, MUM: 150, PNQ: 70, HYD: 90, BLR: 140, MAA: 85, CCU: 80 };

  function stacked(s) {
    const base = dir === 'down' ? s.down : s.up;
    return NP.services.map((sv, k) => ({ name: sv.name, color: sv.color, data: base.map((v, i) => +(v * (sv.share / 100) * (0.94 + ((i * 7 + k * 13) % 11) / 90)).toFixed(1)) }));
  }
  function heat() {
    const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
    let h = '<div class="heat"><div class="heat-hours"><span></span>' + Array.from({ length: 24 }, (_, i) => '<span>' + (i % 3 === 0 ? String(i).padStart(2, '0') : '') + '</span>').join('') + '</div>';
    NP.heat.forEach((row, d) => { h += '<div class="heat-row"><span class="heat-day">' + days[d] + '</span>' + row.map((v, hr) => '<i class="heat-cell" style="--v:' + (8 + v * 88).toFixed(0) + '%;--d:' + (d * 3 + hr) + '" data-tip="' + days[d] + ' ' + String(hr).padStart(2, '0') + ':00 &middot; ' + Math.round(v * 100) + '% of peak"></i>').join('') + '</div>'; });
    return h + '</div><div class="cal-tip" id="heatTip"></div>';
  }

  NP.views.bandwidth = {
    title: 'Bandwidth Analytics', sub: 'Traffic volume, capacity and demand patterns',
    render(root) {
      const s = NP.series(NP.state.range), peak = Math.max.apply(null, s.down);
      const regs = NP.regions.map((r) => { const ts = NP.towers.filter((t) => t.region === r.id && t.status !== 'offline'); const util = ui.avg(ts.map((t) => t.load)); return { r, cap: CAP[r.id], util, used: CAP[r.id] * util / 100 }; });
      const totalCap = regs.reduce((a, x) => a + x.cap, 0), totalUsed = regs.reduce((a, x) => a + x.used, 0);
      const top = NP.towers.slice().sort((a, b) => b.throughput - a.throughput).slice(0, 5), vol = ui.avg(s.down) * 3600 * 24 / 8 / 1000;
      root.innerHTML = '<section class="grid">' +
        '<div class="span-3">' + ui.kpi({ i: 0, label: 'Peak downlink', icon: 'down', value: peak, dec: 0, unit: 'Gbps', dir: 'up', delta: '6.2% vs prior', spark: s.down }) + '</div>' +
        '<div class="span-3">' + ui.kpi({ i: 1, cls: 'good', label: 'Peak uplink', icon: 'up', value: Math.max.apply(null, s.up), dec: 0, unit: 'Gbps', dir: 'up', delta: '3.8% vs prior', spark: s.up, sparkColor: 'var(--good)' }) + '</div>' +
        '<div class="span-3">' + ui.kpi({ i: 2, cls: totalUsed / totalCap > 0.7 ? 'warn' : '', label: 'Capacity utilised', icon: 'bandwidth', value: (totalUsed / totalCap) * 100, dec: 0, unit: '%', dir: 'flat', delta: f(totalUsed, 0) + ' of ' + totalCap + ' Gbps' }) + '</div>' +
        '<div class="span-3">' + ui.kpi({ i: 3, label: 'Data carried per day', icon: 'download', value: vol, dec: 0, unit: 'TB', dir: 'up', delta: 'avg daily volume', spark: s.down, sparkColor: 'var(--accent-2)' }) + '</div>' +
        '<article class="card span-8 reveal" style="--i:4">' + ui.head('Traffic by service', 'Stacked by application category', ui.seg('bwDir', [['down', 'Downlink'], ['up', 'Uplink']], dir)) + '<div id="bwStack"></div><div class="legend" style="margin-top:10px">' + NP.services.map((x) => '<span><i style="background:' + x.color + '"></i>' + x.name + '</span>').join('') + '</div></article>' +
        '<article class="card span-4 reveal" style="--i:5">' + ui.head('Service mix', 'Share of total volume') + '<div id="bwDonut"></div><ul class="mix">' + NP.services.map((x) => '<li><span><i style="background:' + x.color + '"></i>' + x.name + '</span><b class="mono">' + x.share + '%</b></li>').join('') + '</ul></article>' +
        '<article class="card span-7 reveal" style="--i:6">' + ui.head('Peak hours', 'Relative demand by weekday and hour') + heat() + '</article>' +
        '<article class="card span-5 reveal" style="--i:7">' + ui.head('Busiest towers', 'Average throughput per site') + '<ul class="rank">' + top.map((t) => '<li data-id="' + t.id + '"><div class="rank-top"><b class="mono">' + t.id + '</b><span class="mono">' + t.throughput + ' Gbps</span></div><div class="meter"><i style="width:' + (t.throughput / top[0].throughput) * 100 + '%"></i></div></li>').join('') + '</ul></article>' +
        '<article class="card span-12 reveal" style="--i:8">' + ui.head('Capacity by region', 'Backhaul utilisation, upgrade candidates flagged') + '<div class="table-wrap"><table class="tbl"><thead><tr><th>Region</th><th class="r">Capacity</th><th class="r">Used</th><th>Utilisation</th><th>Recommendation</th></tr></thead><tbody>' +
        regs.sort((a, b) => b.util - a.util).map((x) => '<tr><td><b>' + x.r.name + '</b></td><td class="mono r">' + x.cap + ' Gbps</td><td class="mono r">' + f(x.used, 1) + ' Gbps</td><td style="min-width:170px"><div class="meter-row">' + ui.meter(x.util, ui.loadCls(x.util)) + '<span class="v">' + Math.round(x.util) + '%</span></div></td><td>' + (x.util >= 80 ? ui.pill('crit', 'Add capacity') : x.util >= 65 ? ui.pill('warn', 'Plan upgrade') : ui.pill('good', 'Sufficient')) + '</td></tr>').join('') + '</tbody></table></div></article>' +
        '</section>';
      const draw = () => NPC.bars(root.querySelector('#bwStack'), { labels: s.labels, stack: true, height: 270, unit: 'Gbps', label: 'Stacked traffic by service', series: stacked(s) });
      draw();
      NPC.donut(root.querySelector('#bwDonut'), { size: 170, stroke: 20, center: { big: f(vol, 0), small: 'TB per day' }, items: NP.services.map((x) => ({ value: x.share, color: x.color })) });
      root.querySelector('#bwDir').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; dir = b.dataset.v; root.querySelectorAll('#bwDir button').forEach((x) => x.classList.toggle('on', x === b)); draw(); });
      root.querySelectorAll('.rank li[data-id]').forEach((li) => li.addEventListener('click', () => NP.openTower(li.dataset.id)));
      const tip = root.querySelector('#heatTip');
      root.querySelectorAll('.heat-cell').forEach((c) => { c.addEventListener('pointerenter', () => { tip.innerHTML = c.dataset.tip; tip.classList.add('show'); }); c.addEventListener('pointerleave', () => tip.classList.remove('show')); });
      requestAnimationFrame(() => root.querySelectorAll('.meter > i').forEach((i) => { const w = i.style.width; i.style.width = '0'; requestAnimationFrame(() => (i.style.width = w)); }));
    },
  };
})();
