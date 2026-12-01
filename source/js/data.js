/* NetPulse demo data: deterministic, seeded, and shaped like real NOC telemetry. */
(function () {
  function mulberry32(a) { return function () { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  const rnd = mulberry32(20261127);
  const r = (a, b) => a + rnd() * (b - a);
  const ri = (a, b) => Math.floor(r(a, b + 1));
  const pick = (arr) => arr[Math.floor(rnd() * arr.length)];

  const regions = [
    { id: 'DEL', name: 'Delhi NCR', x: 47, y: 20, towers: 8 },
    { id: 'AMD', name: 'Ahmedabad', x: 25, y: 42, towers: 5 },
    { id: 'MUM', name: 'Mumbai', x: 24, y: 58, towers: 8 },
    { id: 'PNQ', name: 'Pune', x: 31, y: 66, towers: 5 },
    { id: 'HYD', name: 'Hyderabad', x: 49, y: 62, towers: 6 },
    { id: 'BLR', name: 'Bengaluru', x: 44, y: 80, towers: 8 },
    { id: 'MAA', name: 'Chennai', x: 60, y: 79, towers: 6 },
    { id: 'CCU', name: 'Kolkata', x: 79, y: 44, towers: 6 },
  ];

  const techs = ['5G SA', '5G NSA', '4G LTE'];
  const towers = [];
  regions.forEach((rg) => {
    for (let i = 1; i <= rg.towers; i++) {
      const roll = rnd();
      const status = roll < 0.08 ? 'offline' : roll < 0.24 ? 'degraded' : 'online';
      const tech = pick(techs);
      const load = status === 'offline' ? 0 : Math.round(r(28, status === 'degraded' ? 97 : 88));
      towers.push({
        id: rg.id + '-' + String(i * 7 + ri(1, 6)).padStart(3, '0'),
        region: rg.id,
        regionName: rg.name,
        tech,
        status,
        x: rg.x + r(-9, 9),
        y: rg.y + r(-7, 7),
        signal: status === 'offline' ? null : Math.round(r(-104, -66)),
        latency: status === 'offline' ? null : Math.round(r(9, status === 'degraded' ? 88 : 36)),
        loss: status === 'offline' ? null : +(r(0.01, status === 'degraded' ? 2.8 : 0.45)).toFixed(2),
        load,
        users: status === 'offline' ? 0 : ri(420, 5200),
        throughput: status === 'offline' ? 0 : +(r(0.6, tech === '4G LTE' ? 1.4 : 3.8)).toFixed(2),
        uptime: status === 'offline' ? +r(91, 96.5).toFixed(2) : +(status === 'degraded' ? r(97.2, 99.4) : r(99.5, 99.999)).toFixed(3),
        maint: ri(3, 70),
      });
    }
  });

  /* series builders (diurnal traffic shape) */
  function points(range) { return range === '24h' ? 24 : range === '7d' ? 28 : 30; }
  function labels(range) {
    const n = points(range), out = [];
    const now = new Date(2026, 10, 27, 1, 0, 0);
    for (let i = n - 1; i >= 0; i--) {
      const d = new Date(now);
      if (range === '24h') { d.setHours(now.getHours() - i); out.push(String(d.getHours()).padStart(2, '0') + ':00'); }
      else if (range === '7d') { d.setHours(now.getHours() - i * 6); out.push(d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short' }) + ' ' + String(d.getHours()).padStart(2, '0') + 'h'); }
      else { d.setDate(now.getDate() - i); out.push(d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short' })); }
    }
    return out;
  }
  function hourOf(range, i) {
    const n = points(range);
    if (range === '24h') return (1 - (n - 1 - i) + 24) % 24;
    if (range === '7d') return (1 - (n - 1 - i) * 6 + 240) % 24;
    return 12;
  }
  function diurnal(h) { return 0.55 + 0.45 * Math.sin(((h - 9) / 24) * Math.PI * 2) * 0.9 + (h >= 19 && h <= 23 ? 0.22 : 0) - (h >= 1 && h <= 5 ? 0.18 : 0); }
  const cache = {};
  function series(range) {
    if (cache[range]) return cache[range];
    const n = points(range), g = mulberry32(range.length * 977 + n);
    const jit = (a, b) => a + g() * (b - a);
    const s = { labels: labels(range), down: [], up: [], latency: [], loss: [], avail: [], dropRate: [], success: [], users: [] };
    for (let i = 0; i < n; i++) {
      const d = diurnal(hourOf(range, i));
      s.down.push(+(jit(0.92, 1.08) * (310 * d + 60)).toFixed(1));
      s.up.push(+(jit(0.9, 1.1) * (84 * d + 18)).toFixed(1));
      s.latency.push(+(jit(0.92, 1.1) * (19 + 13 * d)).toFixed(1));
      s.loss.push(+(jit(0.7, 1.3) * (0.08 + 0.14 * d)).toFixed(3));
      s.avail.push(+(99.99 - (g() < 0.14 ? jit(0.02, 0.19) : jit(0, 0.012))).toFixed(3));
      s.dropRate.push(+(jit(0.7, 1.3) * (0.42 + 0.28 * d)).toFixed(2));
      s.success.push(+(99.35 - jit(0, 0.3) - (1 - d) * 0.06).toFixed(2));
      s.users.push(+(jit(0.96, 1.04) * (6.1 * d + 1.3)).toFixed(2));
    }
    return (cache[range] = s);
  }

  const now = new Date(2026, 10, 27, 1, 4, 0);
  const ago = (min) => new Date(now.getTime() - min * 60000);
  const causes = ['Fibre cut on backhaul', 'Commercial power failure', 'Radio unit fault', 'Software upgrade rollback', 'Microwave link fade', 'Cooling failure at site', 'Core router restart'];
  const outages = [
    { id: 'OUT-4821', tower: towers.find(t => t.status === 'offline')?.id || 'DEL-014', cause: causes[0], sev: 'crit', status: 'ongoing', start: ago(94), customers: 18420, eta: '~45 min', owner: 'Field Team 3' },
    { id: 'OUT-4820', tower: pick(towers).id, cause: causes[1], sev: 'crit', status: 'investigating', start: ago(52), customers: 9650, eta: 'Assessing', owner: 'Power Ops' },
    { id: 'OUT-4819', tower: pick(towers).id, cause: causes[4], sev: 'warn', status: 'ongoing', start: ago(31), customers: 3120, eta: '~20 min', owner: 'Transmission' },
    { id: 'OUT-4818', tower: pick(towers).id, cause: causes[2], sev: 'warn', status: 'resolved', start: ago(260), end: ago(188), customers: 5240, owner: 'RAN Ops' },
    { id: 'OUT-4817', tower: pick(towers).id, cause: causes[3], sev: 'warn', status: 'resolved', start: ago(520), end: ago(466), customers: 2210, owner: 'Core Ops' },
    { id: 'OUT-4816', tower: pick(towers).id, cause: causes[5], sev: 'warn', status: 'resolved', start: ago(1190), end: ago(1052), customers: 4870, owner: 'Field Team 1' },
    { id: 'OUT-4815', tower: pick(towers).id, cause: causes[6], sev: 'crit', status: 'resolved', start: ago(1900), end: ago(1862), customers: 61200, owner: 'Core Ops' },
    { id: 'OUT-4814', tower: pick(towers).id, cause: causes[1], sev: 'warn', status: 'resolved', start: ago(2700), end: ago(2590), customers: 3890, owner: 'Power Ops' },
  ].map((o) => { const t = towers.find(x => x.id === o.tower); o.region = t ? t.regionName : '-'; return o; });

  const alertSeed = [
    ['crit', 'Tower offline: backhaul link lost', 'Transport', 4],
    ['crit', 'Packet loss above 2% for 10 minutes', 'RAN', 11],
    ['warn', 'PRB utilisation above 92% at cell sector B', 'RAN', 18],
    ['warn', 'Latency p95 exceeded 80 ms on edge node', 'Core', 26],
    ['crit', 'Commercial power failure, running on battery', 'Power', 33],
    ['info', 'Scheduled maintenance window started', 'Ops', 47],
    ['warn', 'Backhaul utilisation at 88% of capacity', 'Transport', 61],
    ['warn', 'Handover failure rate rising', 'RAN', 78],
    ['info', 'Firmware 7.4.2 deployed to 36 radios', 'Ops', 103],
    ['good', 'Tower recovered, service restored', 'RAN', 130],
    ['warn', 'Call drop rate above 0.8% in Pune', 'Voice', 156],
    ['crit', 'DNS resolver response time degraded', 'Core', 188],
  ];
  const alerts = alertSeed.map((a, i) => { const t = pick(towers); return { id: 'ALR-' + (9120 - i), sev: a[0], title: a[1], source: a[2], tower: t.id, region: t.regionName, time: ago(a[3]), ack: a[0] === 'good' || a[0] === 'info' || i > 7, mins: a[3] }; });

  const services = [
    { name: 'Video streaming', share: 41, color: 'var(--accent)' },
    { name: 'Social media', share: 19, color: 'var(--accent-2)' },
    { name: 'Web browsing', share: 14, color: 'var(--good)' },
    { name: 'Gaming', share: 9, color: 'var(--warn)' },
    { name: 'VoIP and video calls', share: 8, color: 'var(--crit)' },
    { name: 'Other', share: 9, color: 'var(--muted)' },
  ];
  const heat = [];
  for (let d = 0; d < 7; d++) { const row = []; for (let h = 0; h < 24; h++) { const wk = d >= 5 ? 1.08 : 1; row.push(Math.max(0.05, Math.min(1, diurnal(h) * wk * r(0.88, 1.08)))); } heat.push(row); }

  window.NP = {
    regions, towers, outages, alerts, services, heat, series, points, mulberry32, rnd, now,
    state: { range: '24h', search: '' },
    listeners: [],
    on(fn) { this.listeners.push(fn); },
    emit(k) { this.listeners.forEach((fn) => fn(k)); },
    stat() {
      const t = towers, on = t.filter(x => x.status === 'online').length, deg = t.filter(x => x.status === 'degraded').length, off = t.filter(x => x.status === 'offline').length;
      return { total: t.length, online: on, degraded: deg, offline: off, users: t.reduce((a, x) => a + x.users, 0) };
    },
  };
})();
