/* Module 4: Outage Monitoring */
(function () {
  const { f, esc, icon } = NPC, ui = NP.ui;
  let filter = 'all';
  const isOpen = (o) => o.status !== 'resolved';
  const mins = (o) => ((o.end || NP.live()) - o.start) / 60000;
  const stLabel = { ongoing: ['crit', 'Ongoing'], investigating: ['warn', 'Investigating'], resolved: ['good', 'Resolved'] };

  function card(o) {
    return '<article class="incident ' + o.sev + ' reveal" data-id="' + o.id + '"><div class="inc-top"><span class="mono inc-id">' + o.id + '</span>' + ui.pill(stLabel[o.status][0], stLabel[o.status][1], o.status === 'ongoing' ? 'pulse' : '') + '</div>' +
      '<h4>' + esc(o.cause) + '</h4><p class="inc-sub">' + o.tower + ' &middot; ' + o.region + '</p>' +
      '<div class="inc-stats"><div><small>Elapsed</small><b class="mono elapsed" data-id="' + o.id + '">' + ui.dur(mins(o)) + '</b></div><div><small>Customers</small><b class="num">' + f(o.customers) + '</b></div><div><small>ETA</small><b>' + esc(o.eta) + '</b></div></div>' +
      '<div class="inc-foot"><span>' + icon('users', 14) + ' ' + esc(o.owner) + '</span><div><button class="btn sm" data-act="esc" data-id="' + o.id + '">Escalate</button> <button class="btn sm primary" data-act="res" data-id="' + o.id + '">Mark resolved</button></div></div></article>';
  }

  function timeline() {
    const span = 2880, open = NP.outages.slice().sort((a, b) => b.start - a.start);
    const ticks = [48, 36, 24, 12, 0].map((h) => '<span style="left:' + (100 - (h / 48) * 100) + '%">' + (h === 0 ? 'now' : '-' + h + 'h') + '</span>').join('');
    return '<div class="tl"><div class="tl-axis">' + ticks + '</div>' + open.map((o) => {
      const a = Math.max(0, span - (NP.live() - o.start) / 60000), b = span - (o.end ? (NP.live() - o.end) / 60000 : 0);
      return '<div class="tl-row"><span class="tl-lab mono">' + o.id.slice(4) + '</span><div class="tl-track"><i class="tl-bar ' + o.sev + (isOpen(o) ? ' open' : '') + '" style="left:' + (a / span) * 100 + '%;width:' + Math.max(1.2, ((b - a) / span) * 100) + '%" title="' + esc(o.cause) + '"></i></div></div>';
    }).join('') + '</div>';
  }

  function history() {
    const a = NP.outages.filter((o) => filter === 'all' || (filter === 'open' ? isOpen(o) : !isOpen(o))).sort((x, y) => y.start - x.start);
    if (!a.length) return '<tr><td colspan="7"><div class="empty">Nothing to show for this filter.</div></td></tr>';
    return a.map((o) => '<tr><td class="mono">' + o.id + '</td><td><div class="cell-main"><b class="mono">' + o.tower + '</b><span>' + o.region + '</span></div></td><td>' + esc(o.cause) + '</td><td>' + ui.clock(o.start) + '</td><td class="mono">' + ui.dur(mins(o)) + '</td><td class="num r">' + f(o.customers) + '</td><td>' + ui.pill(stLabel[o.status][0], stLabel[o.status][1]) + '</td></tr>').join('');
  }

  NP.views.outages = {
    title: 'Outage Monitoring', sub: 'Active incidents, impact and restoration progress',
    render(root) {
      const open = NP.outages.filter(isOpen), done = NP.outages.filter((o) => !isOpen(o));
      const impacted = open.reduce((a, o) => a + o.customers, 0), mttr = ui.avg(done.map(mins));
      const causeMap = {}; NP.outages.forEach((o) => { causeMap[o.cause] = (causeMap[o.cause] || 0) + 1; });
      const causes = Object.entries(causeMap).sort((a, b) => b[1] - a[1]), max = causes[0][1];
      root.innerHTML = '<section class="grid">' +
        '<div class="span-3">' + ui.kpi({ i: 0, cls: open.length ? 'crit' : 'good', label: 'Active outages', icon: 'outage', value: open.length, unit: '', dir: open.length ? 'down' : 'up', delta: open.filter((o) => o.sev === 'crit').length + ' critical' }) + '</div>' +
        '<div class="span-3">' + ui.kpi({ i: 1, cls: 'warn', label: 'Customers affected', icon: 'users', value: impacted, unit: '', dir: 'down', delta: 'across ' + new Set(open.map((o) => o.region)).size + ' regions' }) + '</div>' +
        '<div class="span-3">' + ui.kpi({ i: 2, label: 'Mean time to restore', icon: 'clock', value: mttr, dec: 0, unit: 'min', dir: 'up', delta: 'last 7 incidents' }) + '</div>' +
        '<div class="span-3">' + ui.kpi({ i: 3, label: 'Outages in 7 days', icon: 'bolt', value: NP.outages.length, unit: '', dir: 'up', delta: '12% fewer than last week' }) + '</div>' +
        '<div class="span-12"><div class="card-head" style="margin:4px 0 0"><div><h3>Active incidents</h3><p class="sub">Updates live while you watch</p></div></div></div>' +
        (open.length ? open.map((o, i) => '<div class="span-4" style="--i:' + i + '">' + card(o) + '</div>').join('') : '<div class="span-12"><article class="card all-clear">' + icon('check', 22) + '<div><b>All clear</b><span>No active outages right now.</span></div></article></div>') +
        '<article class="card span-8 reveal" style="--i:5">' + ui.head('Outage timeline', 'Last 48 hours, bars show duration') + timeline() + '</article>' +
        '<article class="card span-4 reveal" style="--i:6">' + ui.head('Root causes', 'Count by category') + '<ul class="rank">' + causes.map((c) => '<li><div class="rank-top"><b>' + esc(c[0]) + '</b><span>' + c[1] + '</span></div><div class="meter"><i style="width:' + (c[1] / max) * 100 + '%"></i></div></li>').join('') + '</ul></article>' +
        '<article class="card span-12 reveal" style="--i:7">' + ui.head('Incident history', 'All incidents in the selected window', ui.seg('outFilter', [['all', 'All'], ['open', 'Open'], ['done', 'Resolved']], filter)) + '<div class="table-wrap"><table class="tbl"><thead><tr><th>ID</th><th>Tower</th><th>Cause</th><th>Started</th><th>Duration</th><th class="r">Customers</th><th>Status</th></tr></thead><tbody id="outBody">' + history() + '</tbody></table></div></article>' +
        '</section>';
      root.querySelector('#outFilter').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; filter = b.dataset.v; root.querySelectorAll('#outFilter button').forEach((x) => x.classList.toggle('on', x === b)); root.querySelector('#outBody').innerHTML = history(); });
      root.querySelectorAll('.incident [data-act]').forEach((b) => b.addEventListener('click', () => {
        const o = NP.outages.find((x) => x.id === b.dataset.id);
        if (b.dataset.act === 'esc') { NP.toast('Escalated to duty manager', o.id + ' is now priority 1', 'warn'); b.disabled = true; b.textContent = 'Escalated'; }
        else { o.status = 'resolved'; o.end = NP.live(); NP.toast('Incident resolved', o.id + ' restored for ' + f(o.customers) + ' customers', 'good'); NP.rerender(); NP.updateBadges(); }
      }));
      requestAnimationFrame(() => root.querySelectorAll('.meter > i').forEach((i) => { const w = i.style.width; i.style.width = '0'; requestAnimationFrame(() => (i.style.width = w)); }));
    },
    second() { document.querySelectorAll('.elapsed').forEach((el) => { const o = NP.outages.find((x) => x.id === el.dataset.id); if (o) el.textContent = ui.dur(mins(o)); }); },
  };
})();
