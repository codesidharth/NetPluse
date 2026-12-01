/* Module 6: Network Alerts */
(function () {
  const { f, esc, icon } = NPC, ui = NP.ui;
  const F = { sev: 'all', state: 'all', source: 'all' };
  const rules = [
    ['Packet loss above 2%', 'RAN', 'crit', true], ['Tower offline for 2 minutes', 'Transport', 'crit', true], ['PRB utilisation above 90%', 'RAN', 'warn', true],
    ['Latency p95 above 80 ms', 'Core', 'warn', true], ['Backhaul utilisation above 85%', 'Transport', 'warn', false], ['Battery below 30%', 'Power', 'crit', true],
  ];
  const visible = () => {
    const q = NP.state.search.trim().toLowerCase();
    return NP.alerts.filter((a) => (F.sev === 'all' || a.sev === F.sev) && (F.state === 'all' || (F.state === 'open' ? !a.ack : a.ack)) && (F.source === 'all' || a.source === F.source) && (!q || (a.title + a.tower + a.region + a.source).toLowerCase().includes(q))).sort((x, y) => y.time - x.time);
  };
  function item(a) {
    return '<li class="al ' + a.sev + (a.ack ? ' acked' : '') + '" data-id="' + a.id + '"><span class="al-bar"></span><div class="al-main"><div class="al-top">' + ui.sev(a.sev) + '<span class="mono al-id">' + a.id + '</span><span class="al-src">' + esc(a.source) + '</span></div><b>' + esc(a.title) + '</b><span class="al-meta">' + a.tower + ' &middot; ' + a.region + ' &middot; ' + ui.ago(a.time) + '</span></div>' +
      '<div class="al-act">' + (a.ack ? '<span class="al-ok">' + icon('check', 15) + ' Acknowledged</span>' : '<button class="btn sm" data-act="ack" data-id="' + a.id + '">Acknowledge</button>') + '<button class="btn sm ghost" data-act="open" data-id="' + a.tower + '">Tower</button></div></li>';
  }
  function body() { const a = visible(); return a.length ? a.map(item).join('') : '<li><div class="empty">No alerts match your filters.</div></li>'; }

  NP.views.alerts = {
    title: 'Network Alerts', sub: 'Prioritised notifications and alert rules',
    render(root) {
      const c = (k) => NP.alerts.filter((a) => a.sev === k && !a.ack).length, open = NP.alerts.filter((a) => !a.ack).length;
      const bySrc = {}; NP.alerts.forEach((a) => (bySrc[a.source] = (bySrc[a.source] || 0) + 1));
      const sources = Object.keys(bySrc);
      const hours = Array.from({ length: 12 }, (_, i) => NP.alerts.filter((a) => Math.floor(a.mins / 60) === i).length + (i % 3 === 0 ? 1 : 0));
      root.innerHTML = '<section class="grid">' +
        '<div class="span-3">' + ui.kpi({ i: 0, cls: 'crit', label: 'Critical open', icon: 'outage', value: c('crit'), unit: '', dir: 'down', delta: 'needs action now' }) + '</div>' +
        '<div class="span-3">' + ui.kpi({ i: 1, cls: 'warn', label: 'Warnings open', icon: 'alert', value: c('warn'), unit: '', dir: 'flat', delta: 'review this shift' }) + '</div>' +
        '<div class="span-3">' + ui.kpi({ i: 2, label: 'Open in total', icon: 'bolt', value: open, unit: 'of ' + NP.alerts.length, dir: 'flat', delta: 'last 24 hours' }) + '</div>' +
        '<div class="span-3">' + ui.kpi({ i: 3, cls: 'good', label: 'Mean time to acknowledge', icon: 'clock', value: 6.4, dec: 1, unit: 'min', dir: 'up', delta: '1.8 min faster' }) + '</div>' +
        '<article class="card span-8 reveal" style="--i:4">' + ui.head('Alert feed', 'Newest first', '<select class="select" id="alSrc"><option value="all">All sources</option>' + sources.map((s) => '<option>' + s + '</option>').join('') + '</select>' + ui.seg('alSev', [['all', 'All'], ['crit', 'Critical'], ['warn', 'Warning'], ['info', 'Info']], F.sev) + ui.seg('alState', [['all', 'Any'], ['open', 'Open'], ['ack', 'Acked']], F.state)) +
        '<ul class="alerts" id="alList">' + body() + '</ul><div class="al-bulk"><button class="btn sm" id="ackAll">' + icon('check', 14) + ' Acknowledge all visible</button></div></article>' +
        '<div class="span-4 stack">' +
        '<article class="card reveal" style="--i:5">' + ui.head('Alert volume', 'Per hour, last 12 hours') + '<div id="alVol"></div></article>' +
        '<article class="card reveal" style="--i:6">' + ui.head('Alert rules', 'Toggle thresholds') + '<ul class="rules">' + rules.map((r, i) => '<li><div><b>' + r[0] + '</b><span>' + r[1] + ' &middot; ' + (r[2] === 'crit' ? 'Critical' : 'Warning') + '</span></div><label class="switch"><input type="checkbox" data-r="' + i + '"' + (r[3] ? ' checked' : '') + ' aria-label="' + esc(r[0]) + '"><i></i></label></li>').join('') + '</ul></article></div>' +
        '</section>';
      NPC.bars(root.querySelector('#alVol'), { labels: hours.map((_, i) => (i === 0 ? 'now' : '-' + i + 'h')).reverse(), height: 150, left: 28, ticks: 3, series: [{ name: 'Alerts', data: hours.slice().reverse(), color: 'var(--accent)' }] });
      const list = root.querySelector('#alList'), redraw = () => { list.innerHTML = body(); NP.updateBadges(); };
      root.querySelector('#alSrc').value = F.source;
      root.querySelector('#alSrc').addEventListener('change', (e) => { F.source = e.target.value; redraw(); });
      root.querySelector('#alSev').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; F.sev = b.dataset.v; root.querySelectorAll('#alSev button').forEach((x) => x.classList.toggle('on', x === b)); redraw(); });
      root.querySelector('#alState').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; F.state = b.dataset.v; root.querySelectorAll('#alState button').forEach((x) => x.classList.toggle('on', x === b)); redraw(); });
      list.addEventListener('click', (e) => {
        const b = e.target.closest('button[data-act]'); if (!b) return;
        if (b.dataset.act === 'open') return NP.openTower(b.dataset.id);
        const a = NP.alerts.find((x) => x.id === b.dataset.id); a.ack = true; redraw(); NP.toast('Alert acknowledged', a.id + ' assigned to you', 'good');
      });
      root.querySelector('#ackAll').addEventListener('click', () => { const v = visible().filter((a) => !a.ack); v.forEach((a) => (a.ack = true)); redraw(); NP.toast(v.length + ' alerts acknowledged', 'Visible alerts marked as handled', 'good'); });
      root.querySelectorAll('.rules input').forEach((i) => i.addEventListener('change', () => NP.toast(i.checked ? 'Rule enabled' : 'Rule paused', rules[+i.dataset.r][0], i.checked ? 'good' : 'warn')));
    },
  };
})();
