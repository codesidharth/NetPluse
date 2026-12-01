/* NetPulse chart kit: small SVG charts with draw-in animation and hover tooltips. No dependencies. */
(function () {
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const f = (n, d = 0) => Number(n).toLocaleString('en-IN', { minimumFractionDigits: d, maximumFractionDigits: d });
  let uid = 0;

  function nice(min, max, ticks) {
    const span = max - min || 1, raw = span / ticks, mag = Math.pow(10, Math.floor(Math.log10(raw))), norm = raw / mag;
    const step = (norm < 1.5 ? 1 : norm < 3 ? 2 : norm < 7 ? 5 : 10) * mag;
    const lo = Math.floor(min / step) * step, hi = Math.ceil(max / step) * step, out = [];
    for (let v = lo; v <= hi + step / 2; v += step) out.push(+v.toFixed(8));
    return out;
  }
  function smooth(p) {
    if (p.length < 2) return '';
    let d = 'M' + p[0][0].toFixed(1) + ' ' + p[0][1].toFixed(1);
    for (let i = 1; i < p.length; i++) {
      const a = p[i - 1], b = p[i], cx = (a[0] + b[0]) / 2;
      d += 'C' + cx.toFixed(1) + ' ' + a[1].toFixed(1) + ' ' + cx.toFixed(1) + ' ' + b[1].toFixed(1) + ' ' + b[0].toFixed(1) + ' ' + b[1].toFixed(1);
    }
    return d;
  }
  function tipEl(el) { let t = el.querySelector('.tip'); if (!t) { t = document.createElement('div'); t.className = 'tip'; el.appendChild(t); } return t; }
  function placeTip(el, tip, px, py, html) {
    tip.innerHTML = html; tip.classList.add('show');
    const w = tip.offsetWidth, W = el.clientWidth;
    tip.style.left = Math.max(4, Math.min(W - w - 4, px + 14)) + 'px';
    tip.style.top = Math.max(0, py - 12) + 'px';
  }
  function observe(el, draw) {
    let w = el.clientWidth;
    draw(true);
    if (!window.ResizeObserver) return;
    const ro = new ResizeObserver(() => { if (!el.isConnected) { ro.disconnect(); return; } if (Math.abs(el.clientWidth - w) > 4) { w = el.clientWidth; draw(false); } });
    ro.observe(el);
  }

  /* ---------- line / area ---------- */
  function line(el, o) {
    el.classList.add('chart');
    observe(el, function (anim) {
      const W = Math.max(260, el.clientWidth), H = o.height || 260, m = { t: 14, r: 14, b: 28, l: o.left || 46 }, n = o.labels.length, id = 'g' + ++uid;
      const all = o.series.flatMap((s) => s.data);
      let lo = o.min != null ? o.min : Math.min.apply(null, all), hi = o.max != null ? o.max : Math.max.apply(null, all);
      if (o.min == null) { const pad = (hi - lo) * 0.14 || 1; lo -= pad; hi += pad; if (o.zero) lo = 0; }
      if (o.threshold) { lo = Math.min(lo, o.threshold.value); hi = Math.max(hi, o.threshold.value); }
      const ticks = nice(lo, hi, o.ticks || 4); lo = ticks[0]; hi = ticks[ticks.length - 1];
      const x = (i) => m.l + (W - m.l - m.r) * (n === 1 ? 0.5 : i / (n - 1));
      const y = (v) => m.t + (H - m.t - m.b) * (1 - (v - lo) / (hi - lo || 1));
      const fmt = o.fmt || ((v) => f(v, o.dec || 0));
      let s = '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(o.label || 'Line chart') + '"><defs>';
      o.series.forEach((se, k) => { s += '<linearGradient id="' + id + k + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:' + se.color + ';stop-opacity:.34"/><stop offset="1" style="stop-color:' + se.color + ';stop-opacity:0"/></linearGradient>'; });
      s += '</defs>';
      ticks.forEach((t) => { s += '<line class="gridline" x1="' + m.l + '" x2="' + (W - m.r) + '" y1="' + y(t) + '" y2="' + y(t) + '"/><text class="axis-label" x="' + (m.l - 8) + '" y="' + (y(t) + 4) + '" text-anchor="end">' + fmt(t) + '</text>'; });
      const step = Math.ceil(n / (W < 480 ? 4 : 7));
      o.labels.forEach((l, i) => { if (i % step === 0 || i === n - 1 && n % step === 1) s += '<text x="' + x(i) + '" y="' + (H - 6) + '" text-anchor="' + (i === 0 ? 'start' : 'middle') + '">' + esc(l) + '</text>'; });
      if (o.threshold) { const ty = y(o.threshold.value); s += '<line x1="' + m.l + '" x2="' + (W - m.r) + '" y1="' + ty + '" y2="' + ty + '" style="stroke:' + (o.threshold.color || 'var(--warn)') + '" stroke-dasharray="5 5" stroke-width="1.2"/><text x="' + (W - m.r) + '" y="' + (ty - 5) + '" text-anchor="end" style="fill:' + (o.threshold.color || 'var(--warn)') + '">' + esc(o.threshold.label) + '</text>'; }
      o.series.forEach((se, k) => {
        const pts = se.data.map((v, i) => [x(i), y(v)]), d = smooth(pts);
        if (se.area !== false && o.area !== false) s += '<path class="' + (anim ? 'fade-in' : '') + '" d="' + d + 'L' + x(n - 1) + ' ' + (H - m.b) + 'L' + x(0) + ' ' + (H - m.b) + 'Z" fill="url(#' + id + k + ')"/>';
        s += '<path class="' + (anim ? 'draw' : '') + '" d="' + d + '" fill="none" style="stroke:' + se.color + '" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>';
        const lp = pts[n - 1]; s += '<circle cx="' + lp[0] + '" cy="' + lp[1] + '" r="4" style="fill:' + se.color + '"/><circle cx="' + lp[0] + '" cy="' + lp[1] + '" r="8" style="fill:' + se.color + '" opacity=".22"/>';
        s += '<circle class="hov" data-k="' + k + '" r="4.5" cx="-20" cy="-20" opacity="0" style="fill:var(--surface);stroke:' + se.color + '" stroke-width="2"/>';
      });
      s += '<line class="cursor" x1="-5" x2="-5" y1="' + m.t + '" y2="' + (H - m.b) + '" opacity="0"/><rect class="hit" x="' + m.l + '" y="0" width="' + (W - m.l - m.r) + '" height="' + H + '"/></svg>';
      const tip = el.querySelector('.tip'); el.innerHTML = s; if (tip) el.appendChild(tip);
      el.querySelectorAll('.draw').forEach((p) => { p.style.setProperty('--len', Math.ceil(p.getTotalLength())); });
      const svg = el.querySelector('svg'), cur = svg.querySelector('.cursor'), hov = svg.querySelectorAll('.hov'), t = tipEl(el);
      svg.addEventListener('pointermove', (e) => {
        const rc = svg.getBoundingClientRect(), px = (e.clientX - rc.left) * (W / rc.width);
        const i = Math.max(0, Math.min(n - 1, Math.round(((px - m.l) / (W - m.l - m.r)) * (n - 1))));
        cur.setAttribute('x1', x(i)); cur.setAttribute('x2', x(i)); cur.setAttribute('opacity', 1);
        hov.forEach((h) => { const se = o.series[+h.dataset.k]; h.setAttribute('cx', x(i)); h.setAttribute('cy', y(se.data[i])); h.setAttribute('opacity', 1); });
        let h = '<b>' + esc(o.labels[i]) + '</b>';
        o.series.forEach((se) => { h += '<div class="row"><span><i class="sw" style="background:' + se.color + '"></i>' + esc(se.name) + '</span><strong>' + (se.fmt || fmt)(se.data[i]) + (o.unit ? ' ' + o.unit : '') + '</strong></div>'; });
        placeTip(el, t, x(i) * (rc.width / W), e.clientY - rc.top, h);
      });
      svg.addEventListener('pointerleave', () => { cur.setAttribute('opacity', 0); hov.forEach((h) => h.setAttribute('opacity', 0)); t.classList.remove('show'); });
    });
  }

  /* ---------- bars (grouped or stacked) ---------- */
  function bars(el, o) {
    el.classList.add('chart');
    observe(el, function (anim) {
      const W = Math.max(260, el.clientWidth), H = o.height || 240, m = { t: 10, r: 8, b: 28, l: o.left || 44 }, n = o.labels.length;
      const stack = !!o.stack, tot = o.labels.map((_, i) => o.series.reduce((a, se) => a + se.data[i], 0));
      const hiRaw = stack ? Math.max.apply(null, tot) : Math.max.apply(null, o.series.flatMap((se) => se.data));
      const ticks = nice(0, o.max != null ? o.max : hiRaw * 1.06, o.ticks || 4), hi = ticks[ticks.length - 1];
      const y = (v) => m.t + (H - m.t - m.b) * (1 - v / hi), bw = (W - m.l - m.r) / n, gap = Math.min(10, bw * 0.28);
      const fmt = o.fmt || ((v) => f(v, o.dec || 0));
      let s = '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(o.label || 'Bar chart') + '">';
      ticks.forEach((t) => { s += '<line class="gridline" x1="' + m.l + '" x2="' + (W - m.r) + '" y1="' + y(t) + '" y2="' + y(t) + '"/><text x="' + (m.l - 8) + '" y="' + (y(t) + 4) + '" text-anchor="end">' + fmt(t) + '</text>'; });
      const step = Math.ceil(n / (W < 480 ? 6 : 12));
      o.labels.forEach((l, i) => {
        const bx = m.l + i * bw + gap / 2, w = bw - gap, k = o.series.length;
        if (i % step === 0) s += '<text x="' + (bx + w / 2) + '" y="' + (H - 8) + '" text-anchor="middle">' + esc(l) + '</text>';
        let acc = 0;
        o.series.forEach((se, j) => {
          const v = se.data[i], col = (se.colors && se.colors[i]) || se.color;
          const sw = stack ? w : w / k - 2, sx = stack ? bx : bx + j * (w / k), y0 = stack ? y(acc + v) : y(v), hh = stack ? y(acc) - y(acc + v) : H - m.b - y(v);
          s += '<rect class="bar' + (anim ? '' : '') + '" style="--d:' + i + ';fill:' + col + '" x="' + sx.toFixed(1) + '" y="' + y0.toFixed(1) + '" width="' + Math.max(2, sw).toFixed(1) + '" height="' + Math.max(0, hh).toFixed(1) + '" rx="' + (stack ? 0 : 3) + '"/>';
          acc += v;
        });
        s += '<rect class="hit" data-i="' + i + '" x="' + (m.l + i * bw) + '" y="0" width="' + bw + '" height="' + H + '"/>';
      });
      s += '</svg>';
      const tip = el.querySelector('.tip'); el.innerHTML = s; if (tip) el.appendChild(tip);
      const t = tipEl(el), svg = el.querySelector('svg');
      svg.querySelectorAll('.hit').forEach((r) => {
        r.addEventListener('pointermove', (e) => {
          const i = +r.dataset.i, rc = svg.getBoundingClientRect();
          let h = '<b>' + esc(o.labels[i]) + '</b>';
          o.series.forEach((se) => { h += '<div class="row"><span><i class="sw" style="background:' + ((se.colors && se.colors[i]) || se.color) + '"></i>' + esc(se.name) + '</span><strong>' + (se.fmt || fmt)(se.data[i]) + (o.unit ? ' ' + o.unit : '') + '</strong></div>'; });
          placeTip(el, t, e.clientX - rc.left, e.clientY - rc.top, h);
        });
        r.addEventListener('pointerleave', () => t.classList.remove('show'));
      });
    });
  }

  /* ---------- donut ---------- */
  function donut(el, o) {
    el.classList.add('chart');
    const size = o.size || 180, sw = o.stroke || 20, rad = (size - sw) / 2, C = 2 * Math.PI * rad, total = o.items.reduce((a, b) => a + b.value, 0);
    let s = '<svg viewBox="0 0 ' + size + ' ' + size + '" style="max-width:' + size + 'px;margin:0 auto" role="img" aria-label="' + esc(o.label || 'Donut chart') + '"><g transform="rotate(-90 ' + size / 2 + ' ' + size / 2 + ')"><circle cx="' + size / 2 + '" cy="' + size / 2 + '" r="' + rad + '" fill="none" style="stroke:var(--surface-3)" stroke-width="' + sw + '"/>';
    let off = 0;
    o.items.forEach((it, i) => {
      const len = (it.value / total) * C, gap = o.items.length > 1 ? 3 : 0;
      s += '<circle class="seg-c" data-i="' + i + '" data-len="' + Math.max(0, len - gap) + '" cx="' + size / 2 + '" cy="' + size / 2 + '" r="' + rad + '" fill="none" style="stroke:' + it.color + ';transition:stroke-dasharray 1.1s cubic-bezier(.2,.8,.2,1) ' + i * 90 + 'ms" stroke-width="' + sw + '" stroke-dasharray="0 ' + C + '" stroke-dashoffset="' + -off + '"/>';
      off += len;
    });
    s += '</g><text x="50%" y="' + (o.center && o.center.small ? '47%' : '53%') + '" text-anchor="middle" style="font-family:var(--font-display);font-size:' + size * 0.17 + 'px;font-weight:600;fill:var(--fg)">' + esc(o.center ? o.center.big : '') + '</text>' + (o.center && o.center.small ? '<text x="50%" y="62%" text-anchor="middle" style="font-size:11px">' + esc(o.center.small) + '</text>' : '') + '</svg>';
    el.innerHTML = s;
    requestAnimationFrame(() => requestAnimationFrame(() => el.querySelectorAll('.seg-c').forEach((c) => c.setAttribute('stroke-dasharray', c.dataset.len + ' ' + C))));
  }

  /* ---------- sparkline (returns markup) ---------- */
  function spark(data, color, w, h) {
    w = w || 96; h = h || 34;
    const lo = Math.min.apply(null, data), hi = Math.max.apply(null, data), n = data.length;
    const p = data.map((v, i) => [(i / (n - 1)) * (w - 6) + 3, h - 4 - ((v - lo) / (hi - lo || 1)) * (h - 10)]);
    const d = smooth(p), id = 's' + ++uid;
    return '<svg class="spark" viewBox="0 0 ' + w + ' ' + h + '" aria-hidden="true"><defs><linearGradient id="' + id + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:' + color + ';stop-opacity:.35"/><stop offset="1" style="stop-color:' + color + ';stop-opacity:0"/></linearGradient></defs><path d="' + d + 'L' + p[n - 1][0] + ' ' + h + 'L' + p[0][0] + ' ' + h + 'Z" fill="url(#' + id + ')"/><path d="' + d + '" fill="none" style="stroke:' + color + '" stroke-width="1.8" stroke-linecap="round"/><circle cx="' + p[n - 1][0] + '" cy="' + p[n - 1][1] + '" r="2.6" style="fill:' + color + '"/></svg>';
  }

  function count(el, to, dec, dur) {
    dec = dec || 0; dur = dur || 1100;
    const from = parseFloat(el.dataset.v || 0) || 0, t0 = performance.now();
    el.dataset.v = to;
    (function tick(t) {
      const k = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - k, 3);
      el.textContent = f(from + (to - from) * e, dec);
      if (k < 1 && el.isConnected) requestAnimationFrame(tick);
    })(t0);
  }

  const P = {
    overview: '<rect x="3" y="3" width="7" height="9" rx="2"/><rect x="14" y="3" width="7" height="5" rx="2"/><rect x="14" y="12" width="7" height="9" rx="2"/><rect x="3" y="16" width="7" height="5" rx="2"/>',
    tower: '<path d="M12 12v9M8 21l4-9 4 9M9 8a4.2 4.2 0 0 1 6 0M6.5 5.5a8 8 0 0 1 11 0"/><circle cx="12" cy="10.5" r="1.2"/>',
    uptime: '<path d="M3 12h4l2-6 4 12 2-6h6"/>',
    outage: '<path d="M12 3 2.5 20h19L12 3Z"/><path d="M12 10v4.5M12 17.4v.1"/>',
    bandwidth: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
    alert: '<path d="M6 16V11a6 6 0 1 1 12 0v5l1.5 2h-15L6 16ZM10 20a2 2 0 0 0 4 0"/>',
    report: '<path d="M7 3h7l5 5v13H7z"/><path d="M14 3v5h5M10 13h6M10 17h6"/>',
    users: '<circle cx="9" cy="8" r="3.2"/><path d="M3 20a6 6 0 0 1 12 0M16 5.2a3.2 3.2 0 0 1 0 5.6M18 14.5a6 6 0 0 1 3 5.5"/>',
    latency: '<circle cx="12" cy="13" r="8"/><path d="M12 8v5l3 2M9 2.5h6"/>',
    loss: '<path d="M4 8h5m6 0h5M4 16h3m5 0h8M12 5v14" stroke-dasharray="1 0"/>',
    signal: '<path d="M4 20v-3M9 20v-7M14 20V9M19 20V4"/>',
    down: '<path d="M12 4v13M6 12l6 6 6-6"/>',
    up: '<path d="M12 20V7M6 12l6-6 6 6"/>',
    check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
    close: '<path d="M6 6l12 12M18 6 6 18"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.5 2"/>',
    bolt: '<path d="M13 2 4 14h7l-1 8 9-12h-7l1-8Z"/>',
    pin: '<path d="M12 21s7-6.2 7-11.5A7 7 0 0 0 5 9.5C5 14.8 12 21 12 21Z"/><circle cx="12" cy="9.5" r="2.5"/>',
    download: '<path d="M12 4v11M7 11l5 5 5-5M5 20h14"/>',
    refresh: '<path d="M20 11a8 8 0 0 0-14.5-3.5M4 4v4h4M4 13a8 8 0 0 0 14.5 3.5M20 20v-4h-4"/>',
    wifi: '<path d="M2.5 9a14 14 0 0 1 19 0M5.5 12.5a9.5 9.5 0 0 1 13 0M8.6 16a5 5 0 0 1 6.8 0"/><circle cx="12" cy="19.2" r=".8"/>',
    calendar: '<rect x="3.5" y="5" width="17" height="15.5" rx="2.5"/><path d="M8 3v4M16 3v4M3.5 10h17"/>',
    eye: '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>',
  };
  function icon(n, size) { size = size || 18; return '<svg viewBox="0 0 24 24" width="' + size + '" height="' + size + '" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (P[n] || '') + '</svg>'; }

  window.NPC = { esc, f, line, bars, donut, spark, count, icon, nice };
})();
