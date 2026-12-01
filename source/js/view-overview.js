/* Shared UI helpers + Module 1: Network Overview */
(function () {
  const { f, esc, icon } = NPC;
  NP.views = {};
  const avg = (a) => a.reduce((x, y) => x + y, 0) / a.length;
  const SC = { online: 'good', degraded: 'warn', offline: 'crit' };
  const SL = { online: 'Online', degraded: 'Degraded', offline: 'Offline' };

  const ui = {
    avg,
    pill: (cls, text, extra) => '<span class="pill ' + cls + (extra ? ' ' + extra : '') + '">' + esc(text) + '</span>',
    status: (s) => ui.pill(SC[s], SL[s], s === 'offline' ? 'pulse' : ''),
    sev: (s) => ui.pill(s === 'crit' ? 'crit' : s === 'warn' ? 'warn' : s === 'good' ? 'good' : 'info', s === 'crit' ? 'Critical' : s === 'warn' ? 'Warning' : s === 'good' ? 'Resolved' : 'Info'),
    ago(d) { const m = Math.max(0, Math.round((NP.now - d) / 60000)); return m < 1 ? 'just now' : m < 60 ? m + ' min ago' : m < 1440 ? Math.floor(m / 60) + ' h ' + (m % 60) + ' min ago' : Math.floor(m / 1440) + ' d ago'; },
    clock: (d) => d.toLocaleString('en-GB', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit', hour12: false }),
    dur(min) { return min < 60 ? Math.round(min) + ' min' : Math.floor(min / 60) + ' h ' + String(Math.round(min % 60)).padStart(2, '0') + ' min'; },
    meter: (v, cls) => '<div class="meter ' + cls + '"><i style="width:' + Math.min(100, v) + '%"></i></div>',
    loadCls: (v) => (v >= 90 ? 'crit' : v >= 75 ? 'warn' : 'good'),
    kpi(o) {
      return '<article class="card kpi reveal ' + (o.cls || '') + '" style="--i:' + (o.i || 0) + '"><div class="kpi-top"><span class="kpi-lab">' + esc(o.label) + '</span><span class="kpi-ico">' + icon(o.icon, 17) + '</span></div>' +
        '<div class="kpi-val"><span data-count="' + o.value + '" data-dec="' + (o.dec || 0) + '">' + f(o.value, o.dec || 0) + '</span><small>' + esc(o.unit || '') + '</small></div>' +
        '<div class="kpi-foot"><span class="delta ' + (o.dir || 'flat') + '">' + (o.dir === 'up' ? icon('up', 12) : o.dir === 'down' ? icon('down', 12) : icon('check', 12)) + ' ' + esc(o.delta) + '</span>' + (o.spark ? NPC.spark(o.spark, o.sparkColor || 'var(--accent)') : '') + '</div></article>';
    },
    empty: (t) => '<div class="empty">' + esc(t) + '</div>',
    head(title, sub, tools) { return '<div class="card-head"><div><h3>' + esc(title) + '</h3>' + (sub ? '<p class="sub">' + esc(sub) + '</p>' : '') + '</div>' + (tools ? '<div class="tools">' + tools + '</div>' : '') + '</div>'; },
    seg(id, opts, cur) { return '<div class="seg" id="' + id + '">' + opts.map((o) => '<button data-v="' + o[0] + '" class="' + (o[0] === cur ? 'on' : '') + '">' + esc(o[1]) + '</button>').join('') + '</div>'; },
  };
  NP.ui = ui;

  /* geo-schematic map shared by overview and towers */
  NP.mapHtml = function (towers, opts) {
    opts = opts || {};
    const links = [['DEL', 'AMD'], ['DEL', 'CCU'], ['DEL', 'HYD'], ['AMD', 'MUM'], ['MUM', 'PNQ'], ['PNQ', 'HYD'], ['HYD', 'BLR'], ['BLR', 'MAA'], ['MAA', 'HYD'], ['HYD', 'CCU']];
    const rg = (id) => NP.regions.find((r) => r.id === id);
    let s = '<svg viewBox="0 0 100 92" role="img" aria-label="Tower map"><defs><pattern id="dots" width="3" height="3" patternUnits="userSpaceOnUse"><circle cx="1.5" cy="1.5" r=".28" style="fill:var(--grid)"/></pattern>' +
      '<radialGradient id="halo"><stop offset="0" style="stop-color:var(--accent);stop-opacity:.28"/><stop offset="1" style="stop-color:var(--accent);stop-opacity:0"/></radialGradient></defs>' +
      '<rect width="100" height="92" fill="url(#dots)" rx="3"/>';
    links.forEach((l) => { const a = rg(l[0]), b = rg(l[1]); s += '<line class="backbone" x1="' + a.x + '" y1="' + a.y + '" x2="' + b.x + '" y2="' + b.y + '"/>'; });
    NP.regions.forEach((r) => { s += '<circle cx="' + r.x + '" cy="' + r.y + '" r="12" fill="url(#halo)"/><text class="map-label" x="' + r.x + '" y="' + (r.y - 11) + '" text-anchor="middle">' + esc(r.name) + '</text>'; });
    towers.forEach((t) => {
      if (t.status === 'offline') s += '<circle class="ring" cx="' + t.x + '" cy="' + t.y + '" r="1.4" style="stroke:var(--crit)"/>';
      s += '<circle class="tw ' + t.status + (opts.sel === t.id ? ' sel' : '') + '" data-id="' + t.id + '" cx="' + t.x + '" cy="' + t.y + '" r="' + (t.status === 'online' ? 1.25 : 1.6) + '"/>';
    });
    return s + '</svg>';
  };
  NP.bindMap = function (wrap, onPick) {
    let tip = wrap.querySelector('.tip'); if (!tip) { tip = document.createElement('div'); tip.className = 'tip'; wrap.appendChild(tip); }
    wrap.querySelectorAll('.tw').forEach((c) => {
      c.addEventListener('pointerenter', () => {
        const t = NP.towers.find((x) => x.id === c.dataset.id), rc = wrap.getBoundingClientRect(), cr = c.getBoundingClientRect();
        tip.innerHTML = '<b>' + t.regionName + ' &middot; ' + t.tech + '</b><div class="row"><span>' + t.id + '</span>' + ui.status(t.status) + '</div>' + (t.status === 'offline' ? '' : '<div class="row"><span>Load</span><strong>' + t.load + '%</strong></div><div class="row"><span>Latency</span><strong>' + t.latency + ' ms</strong></div>');
        tip.classList.add('show'); tip.style.left = Math.min(rc.width - tip.offsetWidth - 4, cr.left - rc.left + 16) + 'px'; tip.style.top = (cr.top - rc.top - 10) + 'px';
      });
      c.addEventListener('pointerleave', () => tip.classList.remove('show'));
      c.addEventListener('click', () => onPick && onPick(c.dataset.id));
    });
  };

  function regionStats() {
    return NP.regions.map((r) => {
      const ts = NP.towers.filter((t) => t.region === r.id), live = ts.filter((t) => t.status !== 'offline');
      return { r, n: ts.length, on: ts.filter((t) => t.status === 'online').length, off: ts.filter((t) => t.status === 'offline').length, deg: ts.filter((t) => t.status === 'degraded').length, up: avg(ts.map((t) => t.uptime)), lat: live.length ? avg(live.map((t) => t.latency)) : 0, load: live.length ? avg(live.map((t) => t.load)) : 0 };
    });
  }

  NP.views.overview = {
    title: 'Network Overview', sub: 'Real-time health across the national network',
    render(root) {
      const s = NP.series(NP.state.range), st = NP.stat(), h = Math.floor(s.avail.length / 2);
      const dAv = avg(s.avail.slice(h)) - avg(s.avail.slice(0, h)), dLat = avg(s.latency.slice(h)) - avg(s.latency.slice(0, h));
      const peak = Math.max.apply(null, s.down), cur = s.down[s.down.length - 1];
      const rs = regionStats(), feed = NP.alerts.slice().sort((a, b) => b.time - a.time).slice(0, 6);
      root.innerHTML =
        '<section class="grid">' +
        '<div class="span-3">' + ui.kpi({ i: 0, cls: 'good', label: 'Network availability', icon: 'uptime', value: avg(s.avail), dec: 3, unit: '%', dir: dAv >= 0 ? 'up' : 'down', delta: Math.abs(dAv).toFixed(3) + ' pts', spark: s.avail, sparkColor: 'var(--good)' }) + '</div>' +
        '<div class="span-3">' + ui.kpi({ i: 1, label: 'Active subscribers', icon: 'users', value: s.users[s.users.length - 1], dec: 2, unit: 'M', dir: 'up', delta: '3.4% vs prior', spark: s.users }) + '</div>' +
        '<div class="span-3">' + ui.kpi({ i: 2, cls: 'warn', label: 'Average latency', icon: 'latency', value: avg(s.latency), dec: 1, unit: 'ms', dir: dLat <= 0 ? 'up' : 'down', delta: Math.abs(dLat).toFixed(1) + ' ms', spark: s.latency, sparkColor: 'var(--warn)' }) + '</div>' +
        '<div class="span-3">' + ui.kpi({ i: 3, label: 'Downlink traffic', icon: 'bandwidth', value: cur, dec: 0, unit: 'Gbps', dir: 'flat', delta: 'peak ' + f(peak) + ' Gbps', spark: s.down, sparkColor: 'var(--accent-2)' }) + '</div>' +
        '<article class="card span-8 reveal" style="--i:4">' + ui.head('Network traffic', 'Downlink and uplink throughput, all regions', '<div class="legend"><span><i style="background:var(--accent)"></i>Downlink</span><span><i style="background:var(--accent-2)"></i>Uplink</span></div>') + '<div id="ovTraffic"></div></article>' +
        '<article class="card span-4 reveal" style="--i:5">' + ui.head('Tower status', st.total + ' towers monitored') + '<div id="ovDonut"></div><div class="legend donut-legend"><span><i style="background:var(--good)"></i>Online ' + st.online + '</span><span><i style="background:var(--warn)"></i>Degraded ' + st.degraded + '</span><span><i style="background:var(--crit)"></i>Offline ' + st.offline + '</span></div></article>' +
        '<article class="card span-7 reveal" style="--i:6">' + ui.head('Coverage map', 'Backbone links and tower health by region', '<a class="btn sm" href="#towers">Open towers</a>') + '<div class="map" id="ovMap">' + NP.mapHtml(NP.towers) + '</div></article>' +
        '<article class="card span-5 reveal" style="--i:7">' + ui.head('Live activity', 'Newest alerts', '<a class="btn sm" href="#alerts">All alerts</a>') + '<ul class="feed" id="liveFeed">' + feed.map(feedItem).join('') + '</ul></article>' +
        '<article class="card span-5 reveal" style="--i:8">' + ui.head('Service quality', 'Subscriber experience indicators') + quality(s) + '</article>' +
        '<article class="card span-7 reveal" style="--i:9">' + ui.head('Regional health', 'Sorted by availability, lowest first') + '<div class="table-wrap"><table class="tbl"><thead><tr><th>Region</th><th>Towers</th><th>Uptime</th><th>Latency</th><th>Load</th><th>State</th></tr></thead><tbody>' +
        rs.sort((a, b) => a.up - b.up).map((x) => '<tr><td><div class="cell-main"><b>' + x.r.name + '</b><span>' + x.r.id + '</span></div></td><td class="num">' + x.on + '<span style="color:var(--muted)"> / ' + x.n + '</span></td><td class="mono">' + x.up.toFixed(2) + '%</td><td class="mono">' + x.lat.toFixed(0) + ' ms</td><td style="min-width:120px"><div class="meter-row">' + ui.meter(x.load, ui.loadCls(x.load)) + '<span class="v">' + Math.round(x.load) + '%</span></div></td><td>' + (x.off ? ui.pill('crit', x.off + ' down') : x.deg ? ui.pill('warn', x.deg + ' degraded') : ui.pill('good', 'Healthy')) + '</td></tr>').join('') + '</tbody></table></div></article>' +
        '</section>';

      NPC.line(root.querySelector('#ovTraffic'), { labels: s.labels, height: 270, zero: true, unit: 'Gbps', label: 'Traffic over time', series: [{ name: 'Downlink', data: s.down, color: 'var(--accent)' }, { name: 'Uplink', data: s.up, color: 'var(--accent-2)' }] });
      NPC.donut(root.querySelector('#ovDonut'), { size: 190, stroke: 22, center: { big: f((st.online / st.total) * 100, 0) + '%', small: 'towers healthy' }, label: 'Tower status', items: [{ name: 'Online', value: st.online, color: 'var(--good)' }, { name: 'Degraded', value: st.degraded, color: 'var(--warn)' }, { name: 'Offline', value: st.offline, color: 'var(--crit)' }] });
      const mw = root.querySelector('#ovMap'); NP.bindMap(mw, (id) => NP.openTower(id));
      requestAnimationFrame(() => root.querySelectorAll('.meter > i').forEach((i) => { const w = i.style.width; i.style.width = '0'; requestAnimationFrame(() => (i.style.width = w)); }));
    },
    tick() {
      const feed = document.getElementById('liveFeed'); if (!feed) return;
      const items = NP.alerts.slice().sort((a, b) => b.time - a.time).slice(0, 6);
      feed.innerHTML = items.map(feedItem).join('');
      const first = feed.firstElementChild; if (first) first.classList.add('flash');
    },
  };

  function feedItem(a) {
    return '<li class="feed-item ' + a.sev + '"><span class="feed-ico">' + icon(a.sev === 'crit' ? 'outage' : a.sev === 'warn' ? 'bolt' : a.sev === 'good' ? 'check' : 'signal', 16) + '</span><div><b>' + esc(a.title) + '</b><span>' + a.tower + ' &middot; ' + a.region + ' &middot; ' + ui.ago(a.time) + '</span></div></li>';
  }
  function quality(s) {
    const rows = [['Call success rate', avg(s.success), 100, 'good', '%', 2, 98], ['Packet loss', avg(s.loss), 1, 'good', '%', 3, 0], ['Call drop rate', avg(s.dropRate), 1.5, 'warn', '%', 2, 0], ['Handover success', 98.4, 100, 'good', '%', 1, 95]];
    return '<div class="q-list">' + rows.map((x) => { const pct = x[6] === 0 ? (x[1] / x[2]) * 100 : x[1]; return '<div class="q-row"><div class="q-top"><span>' + x[0] + '</span><b class="mono">' + f(x[1], x[5]) + x[4] + '</b></div><div class="meter ' + x[3] + '"><i style="width:' + Math.min(100, pct) + '%"></i></div></div>'; }).join('') + '</div>';
  }
})();
