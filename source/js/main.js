/* App shell: router, theme, toasts, drawer, live simulation */
(function () {
  const { icon, esc } = NPC, ui = NP.ui;
  const t0 = performance.now();
  NP.live = () => new Date(NP.now.getTime() + (performance.now() - t0));
  ui.ago = function (d) { const m = Math.max(0, Math.round((NP.live() - d) / 60000)); return m < 1 ? 'just now' : m < 60 ? m + ' min ago' : m < 1440 ? Math.floor(m / 60) + ' h ' + (m % 60) + ' min ago' : Math.floor(m / 1440) + ' d ago'; };

  const $ = (s) => document.querySelector(s);
  const NAV = [
    ['overview', 'Network Overview', 'overview'], ['towers', 'Tower Performance', 'tower'], ['availability', 'Network Availability', 'uptime'],
    ['outages', 'Outage Monitoring', 'outage'], ['bandwidth', 'Bandwidth Analytics', 'bandwidth'], ['alerts', 'Network Alerts', 'alert'], ['reports', 'Performance Reports', 'report'],
  ];
  let current = null;

  /* nav */
  $('#nav').innerHTML = '<div class="nav-label">Monitor</div>' + NAV.slice(0, 5).map(navItem).join('') + '<div class="nav-label">Respond</div>' + NAV.slice(5).map(navItem).join('');
  function navItem(n) { return '<a href="#' + n[0] + '" data-v="' + n[0] + '">' + icon(n[2], 19) + '<span>' + n[1] + '</span>' + (n[0] === 'alerts' || n[0] === 'outages' ? '<span class="pill-count" data-badge="' + n[0] + '"></span>' : '') + '</a>'; }

  NP.updateBadges = function () {
    const open = NP.alerts.filter((a) => !a.ack && a.sev !== 'info' && a.sev !== 'good').length, outs = NP.outages.filter((o) => o.status !== 'resolved').length;
    $('#bellCount').textContent = open; $('#bellCount').style.display = open ? '' : 'none';
    const set = (k, v) => { const el = document.querySelector('[data-badge="' + k + '"]'); if (el) { el.textContent = v; el.style.display = v ? '' : 'none'; } };
    set('alerts', open); set('outages', outs);
  };

  /* routing */
  function route() {
    const id = (location.hash || '').slice(1), v = NP.views[id] ? id : 'overview';
    current = v;
    document.querySelectorAll('#nav a').forEach((a) => a.classList.toggle('active', a.dataset.v === v));
    render(true);
    closeMenu();
  }
  function render(top) {
    const view = NP.views[current], root = $('#view');
    $('#pageTitle').textContent = view.title; $('#pageSub').textContent = view.sub; document.title = 'NetPulse NOC | ' + view.title;
    view.render(root);
    root.querySelectorAll('[data-count]').forEach((el) => { el.dataset.v = 0; NPC.count(el, +el.dataset.count, +el.dataset.dec || 0); });
    if (top) window.scrollTo(0, 0);
  }
  NP.rerender = () => render(false);
  window.addEventListener('hashchange', route);

  /* range + search */
  $('#rangeSwitch').addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    NP.state.range = b.dataset.range; document.querySelectorAll('#rangeSwitch button').forEach((x) => x.classList.toggle('on', x === b));
    if (['overview', 'availability', 'bandwidth'].includes(current)) render(false);
    NP.toast('Time range updated', 'Showing ' + (b.dataset.range === '24h' ? 'the last 24 hours' : b.dataset.range === '7d' ? 'the last 7 days' : 'the last 30 days'), 'info');
  });
  let st; const search = $('#globalSearch');
  search.addEventListener('input', () => { clearTimeout(st); st = setTimeout(() => { NP.state.search = search.value; if (current === 'towers' || current === 'alerts') render(false); }, 180); });
  search.addEventListener('keydown', (e) => { if (e.key === 'Enter' && current !== 'towers' && current !== 'alerts') { NP.state.search = search.value; location.hash = '#towers'; } });

  /* theme */
  const root = document.documentElement;
  try { const saved = localStorage.getItem('np-theme'); if (saved) root.setAttribute('data-theme', saved); } catch (e) { /* storage unavailable */ }
  $('#themeBtn').addEventListener('click', () => {
    const cur = root.getAttribute('data-theme') || 'dark', next = cur === 'dark' ? 'light' : 'dark';
    root.setAttribute('data-theme', next); try { localStorage.setItem('np-theme', next); } catch (e) { /* ignore */ }
    render(false);
  });

  /* mobile menu */
  function closeMenu() { $('#sidebar').classList.remove('open'); $('#scrim').classList.remove('show'); }
  $('#menuBtn').addEventListener('click', () => { $('#sidebar').classList.toggle('open'); $('#scrim').classList.toggle('show'); });
  $('#scrim').addEventListener('click', closeMenu);
  $('#bellBtn').addEventListener('click', () => { location.hash = '#alerts'; });

  /* toasts */
  NP.toast = function (title, text, kind) {
    const box = $('#toasts'); while (box.children.length > 3) box.firstElementChild.remove();
    const t = document.createElement('div'); t.className = 'toast ' + (kind || 'info'); t.setAttribute('role', 'status');
    t.innerHTML = '<div><b>' + esc(title) + '</b><span>' + esc(text || '') + '</span></div>'; box.appendChild(t);
    setTimeout(() => { t.classList.add('out'); setTimeout(() => t.remove(), 320); }, 4200);
  };

  /* drawer */
  let openedAt = 0; const dr = $('#drawer');
  NP.drawer = {
    open(html) { dr.innerHTML = '<button class="icon-btn drawer-close" aria-label="Close panel">' + icon('close', 18) + '</button>' + html; dr.classList.add('open'); dr.setAttribute('aria-hidden', 'false'); openedAt = performance.now(); dr.querySelector('.drawer-close').addEventListener('click', NP.drawer.close); },
    close() { dr.classList.remove('open'); dr.setAttribute('aria-hidden', 'true'); },
  };
  document.addEventListener('click', (e) => { if (dr.classList.contains('open') && performance.now() - openedAt > 120 && !e.target.closest('#drawer')) NP.drawer.close(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') { NP.drawer.close(); closeMenu(); } });

  /* clock */
  const clk = $('#clock');
  const tickClock = () => { clk.textContent = NP.live().toLocaleTimeString('en-GB', { hour12: false }) + ' IST'; const v = NP.views[current]; if (v && v.second) v.second(); };
  setInterval(tickClock, 1000); tickClock();

  /* live simulation: a new alert arrives now and then */
  const incoming = [
    ['warn', 'Handover failure rate rising on sector C', 'RAN'], ['crit', 'Fibre signal loss detected on backhaul ring', 'Transport'],
    ['warn', 'Battery backup below 40%', 'Power'], ['info', 'Auto-healing restarted radio unit', 'Ops'], ['warn', 'Latency p95 above 70 ms', 'Core'],
  ];
  let n = 0, id = 9121;
  setInterval(() => {
    if (document.hidden) return;
    const a = incoming[n++ % incoming.length], t = NP.towers[Math.floor(NP.rnd() * NP.towers.length)];
    NP.alerts.unshift({ id: 'ALR-' + id++, sev: a[0], title: a[1], source: a[2], tower: t.id, region: t.regionName, time: NP.live(), ack: false, mins: 0 });
    NP.updateBadges();
    if (a[0] !== 'info') { NP.toast(a[0] === 'crit' ? 'Critical alert' : 'New warning', a[1] + ' (' + t.id + ')', a[0]); }
    if (current === 'overview' && NP.views.overview.tick) NP.views.overview.tick();
    if (current === 'alerts') render(false);
  }, 16000);
  setInterval(() => { const u = 99.96 + NP.rnd() * 0.02; const el = $('#sideUptime'); if (el) el.textContent = u.toFixed(2) + '%'; const b = $('#sideBar'); if (b) b.style.width = u + '%'; }, 6000);

  NP.updateBadges();
  route();
})();
